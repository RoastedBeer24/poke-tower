// 포켓몬 타워 디펜스 (게임기): the roguelite run around the battles (game/games/tdRun.ts): two of four Pokemon, the branching map, one of
// three after each battle, shop / rest / events, the boss, 끝없는 물결. A run is kept on this device (`pt:td:<account>:<slot>`) after every
// step, so it can be left and gone on with; records and TP go into the save battle by battle. The field itself = DefenseField.tsx.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../store';
import { updateSlot } from '../../save';
import { playCry } from '../../audio';
import { koAbility, koItem, koMove, koSpecies, koType } from '../../../game/dex';
import { eul, iga, ro } from '../../../game/battle/josa';
import { startPlay } from '../../../game/games/common';
import { ABILITY, LIVES, STAGES, stageOf, tdMove, type TdGame } from '../../../game/games/defense';
import {
  abOf, asks, ascOpen, buy, canEvolve, choose, cleanRun, endFight, enter, equip, EVENTS, fightOf, fightPay, goEndless, goOn, ITEMS, lineOf, lose, MAX_ASC, monOf, newRun, nextCols, nodeAt, noteFight, openFight, pickRelic, pickReward,
  pickStart, RELICS, REROLL_COST, rerollRewards, rest, REST_HEAL, rowOf, SKIP_COINS, skipReward, snapOf, speciesOf, starsFor, TEAM_MAX, type NodeType, type Offer, type TdMon, type TdRun, type Took,
} from '../../../game/games/tdRun';
import { TYPE_COLOR } from '../../battleAnim';

import { mini } from '../../miniFx';
import { loadFollowers } from '../../follow';
import { ItemIcon } from '../bits';
import { Kbd } from '../Kbd';
import { DefenseField, Icon, mapPic, TypeLine, WX } from './DefenseField';
import { cornerCard, cornerResult, GameFrame, payRound, useMeta, useSeat } from './frame';
import { askYes } from '../../ask';

const BASE = import.meta.env.BASE_URL;
const NODE: Record<NodeType, { ko: string; item: string; bg: string }> = { battle: { ko: '배틀', item: 'pokeball', bg: '#a33a30' }, elite: { ko: '정예', item: 'ultraball', bg: '#6a35a0' }, shop: { ko: '상점', item: 'amuletcoin', bg: '#a8741c' }, rest: { ko: '휴식', item: 'potion', bg: '#b8467a' }, event: { ko: '이벤트', item: 'luckyegg', bg: '#2c65a8' }, boss: { ko: '우두머리', item: 'masterball', bg: '#1c1c28' } };
const MoveChip = ({ id }: { id: string }) => <span className="td-chip" style={{ borderLeftColor: TYPE_COLOR[tdMove(id)?.type ?? 'Normal'] }}>{koMove(id)}</span>;

/** One Pokemon of the run: what it is, holds and knows. */
function MonCard({ m, children, on, onClick }: { m: TdMon; children?: React.ReactNode; on?: boolean; onClick?: () => void }) {
  const sp = speciesOf(m), ab = abOf(m), next = canEvolve(m) ? lineOf(m.line)!.st[m.s + 1] : null;
  return <div className={'td-card' + (on ? ' on' : '')} role={onClick ? 'button' : undefined} onClick={onClick}>
    <span className="row" style={{ gap: 6 }}><Icon sp={sp} size={44} /><span className="col" style={{ gap: 2, alignItems: 'flex-start' }}><b>{koSpecies(sp)}{m.lv > 0 && <span className="muted"> 특훈 {m.lv}</span>}</b><TypeLine sp={sp} /></span></span>
    <span className="row wrap" style={{ gap: 3 }}>{m.moves.map(x => <MoveChip key={x} id={x} />)}</span>
    <span className="muted">{ABILITY[ab] ? `${koAbility(ab)}: ${ABILITY[ab]!.ko}` : koAbility(ab)}</span>
    {next && <span className="muted">한 마리 더 만나면 {ro(koSpecies(next))} 진화</span>}
    {children}
  </div>;
}
/** What an offer is, in words. */
function OfferBody({ r, o }: { r: TdRun; o: Offer }) {
  if (o.k === 'mon') {
    const own = r.mons.find(m => m.line === o.line), l = lineOf(o.line)!, sp = l.st[own && own.s >= o.s ? Math.min(2, own.s + 1) as 0 | 1 | 2 : o.s]!;
    return <><Icon sp={sp} size={56} /><b>{koSpecies(sp)}</b><TypeLine sp={sp} /><span className="muted">{own ? (canEvolve(own) ? `${iga(koSpecies(speciesOf(own)))} 진화한다` : `${koSpecies(speciesOf(own))}의 기술이 14% 더 세진다`) : r.mons.length >= TEAM_MAX ? '새 동료 (한 마리와 바꾼다)' : '새 동료'}</span></>;
  }
  if (o.k === 'move') { const m = r.mons.find(x => x.uid === o.uid)!, t = tdMove(o.id)!; return <><span className="row" style={{ gap: 4 }}><Icon sp={speciesOf(m)} size={40} /><ItemIcon id={`tm:${o.id}`} size={30} /></span><b>{koMove(o.id)}</b><span className="muted">{koSpecies(speciesOf(m))}의 새 기술 · {koType(t.type)} · {t.phys ? '물리' : '특수'}</span><span className="muted">세기 {Math.round(t.bp / t.cd)} (지금 {m.moves.map(x => Math.round(tdMove(x)!.bp / tdMove(x)!.cd)).join(' · ')}) · {t.contact ? '가까이' : t.phys ? '조금 멀리' : '멀리'}{t.area ? ' · 범위' : ''}</span></>; }
  if (o.k === 'item') return <><ItemIcon id={o.id} size={40} /><b>{koItem(o.id)}</b><span className="muted">지닌 도구</span><span>{ITEMS[o.id]!.ko}</span></>;
  if (o.k === 'relic') return <><ItemIcon id={o.id} size={40} /><b>{koItem(o.id)}</b><span className="muted">보물 · 등반 내내</span><span>{RELICS[o.id]!.ko}</span></>;
  if (o.k === 'heal') return <><ItemIcon id="potion" size={40} /><b>지킬 힘 +{o.n}</b><span className="muted">지금 {r.lives} / {LIVES}</span></>;
  if (o.k === 'coins') return <><ItemIcon id="amuletcoin" size={40} /><b>코인 +{o.n}</b></>;
  return <b>특훈</b>;
}

export function DefenseGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), td = meta.td ?? {}, key = useApp(s => `pt:td:${s.account?.username ?? 'offline'}:${s.slot ?? 0}`);
  const kept = useMemo(() => { try { return cleanRun(JSON.parse(localStorage.getItem(key) ?? 'null')); } catch { return null; } }, [key]);
  const R = useRef<TdRun | null>(kept), G = useRef<TdGame | null>(null), open = useRef<(x: number, y: number) => boolean>(() => false);
  const [menu, setMenu] = useState(true), [fight, setFight] = useState(false), [asc, setAsc] = useState(() => Math.min(MAX_ASC, td.top ?? 0)), [msg, setMsg] = useState(''), [, redraw] = useState(0);
  const [ask, setAsk] = useState<{ o: Offer; k: number; shop: boolean; what: 'leave' | 'forget' } | null>(null), [hold, setHold] = useState<string | null>(null), [team, setTeam] = useState(false);
  useSeat('defense', fight ? 0 : null); // only the field itself has no 닫기: everywhere else the run is kept as it stands
  useEffect(() => { void loadFollowers().then(() => redraw(n => n + 1)); void mini.preload(); }, []);
  const store = () => { try { const r = R.current; if (r && r.state !== 'lost' && !(r.state === 'won' && r.note)) localStorage.setItem(key, JSON.stringify(r)); else localStorage.removeItem(key); } catch { /* full or blocked: the run just isn't kept */ } };
  const step = (m = '') => { setMsg(m); setAsk(null); store(); redraw(n => n + 1); };
  const r = R.current;

  const begin = async () => {
    if (R.current && !['won', 'lost'].includes(R.current.state) && !(await askYes('하던 등반을 접고 새로 시작할까요?'))) return;
    updateSlot(s => startPlay(s.meta, 'defense'));
    R.current = newRun(Math.floor(Math.random() * 2 ** 31), asc); setMenu(false); step('함께 떠날 포켓몬 두 마리를 골라요.');
  };
  const goFight = async () => {
    const r = R.current!, f = fightOf(r); if (!f) return;
    let walk: string[];
    try { walk = ((await (await fetch(`${BASE}region/asdal/${stageOf(f.stage).map}.json`)).json()) as { walk: string[] }).walk; } catch { return setMsg('지도를 불러오지 못했어요. 연결을 확인하고 다시 눌러 주세요.'); }
    open.current = (x, y) => walk[y]?.[x] === '1';
    G.current = openFight(r, f, open.current); store(); setFight(true);
  };
  const go = (c: number) => { const r = R.current!; if (!enter(r, c)) return; cornerCard(); step(); if (r.state === 'fight') void goFight(); };
  const resume = () => { setMenu(false); if (r!.state === 'fight' || r!.state === 'endless') void goFight(); };
  const end = () => {
    const g = G.current!, r = R.current!, lost = (r.lastLives ?? LIVES) - Math.max(0, g.lives);
    const { paid } = payRound('defense', fightPay(g), g.fight.kind === 'boss' && g.over === 'win');
    updateSlot(s => noteFight(s.meta, g, lost));
    endFight(r, g); setFight(false); cornerResult(paid);
    const tp = paid ? ` · ${paid.toLocaleString()} TP` : '';
    if (g.fight.kind === 'endless') step(`끝없는 물결 ${Math.max(0, g.wave - 1)}개를 막아 냈다!${tp}`);
    else if (g.over === 'win') step(g.fight.kind === 'boss' ? `우두머리를 막아 내고 길 끝까지 지켜 냈다!${tp}` : `${eul(g.stage.name)} 지켜 냈다! ${'★'.repeat(starsFor(lost))} · 코인 +${r.earned}${tp}`);
    else step(`${g.stage.name}에서 길이 뚫렸다. 이번 등반은 여기까지.${tp}`);
  };
  const said = (t: Took | null, o: Offer): string => { if (!t) return ''; if (t.evolved || t.trained || (o.k === 'mon' && t.mon)) { mini.sound('jackpot', 0.5); playCry(speciesOf(t.mon!)); } else cornerCard(); const n = t.mon ? koSpecies(speciesOf(t.mon)) : ''; return t.evolved ? `${ro(n)} 진화했다!${t.move ? ` ${eul(koMove(t.move))} 배웠다!` : ''}` : t.trained ? `${n}의 기술이 더 세졌다!` : o.k === 'mon' ? `${iga(n)} 동료가 되었다!` : t.move ? `${iga(n)} ${eul(koMove(t.move))} 배웠다!` : o.k === 'item' ? `${eul(koItem(o.id))} 얻었다. 아래 도구를 누르고 포켓몬을 누르면 지니게 해요.` : o.k === 'relic' ? `${eul(koItem(o.id))} 얻었다!` : ''; };
  const takeIt = (k: number, shop: boolean, drop?: number) => {
    const r = R.current!, o = shop ? r.shop[k]!.o : r.offers[k]!, what = asks(r, o);
    if (what && drop === undefined) { if (shop && r.coins < r.shop[k]!.price) return setMsg('코인이 모자라요.'); setAsk({ o, k, shop, what }); return; }
    const t = shop ? buy(r, k, drop) : pickReward(r, k, drop);
    if (!t) return setMsg(shop ? '코인이 모자라요.' : '');
    step(said(t, o));
  };

  if (r && fight && G.current) {
    const g = G.current;
    return <GameFrame id="defense" onClose={onClose} wide><DefenseField key={g.seed} game={g} team={r.mons.map(monOf)} open={open.current}
      lost={() => { const on = lose(r, g); store(); return on; }} keep={() => { const s = snapOf(g); if (JSON.stringify(s) !== JSON.stringify(r.snap)) { r.snap = s; store(); } }} end={end} onRest={() => { store(); setFight(false); setMenu(true); }} /></GameFrame>;
  }
  const stars = Object.keys(td.normal ?? {}).length, live = r && !['won', 'lost'].includes(r.state), goes = live || (r?.state === 'won' && !r.note);
  return (
    <GameFrame id="defense" onClose={onClose} wide>
      {menu || !r ? <div className="col" style={{ gap: 12 }}>
        <div className="td-stages">{STAGES.map(s => { const n = td.normal?.[s.id] ?? 0, h = td.hard?.[s.id] ?? 0, e = td.endless?.[s.id] ?? 0; return <div key={s.id} className="td-stage"><span className="td-shot" style={{ backgroundImage: `url(${mapPic(s, 'below')})`, backgroundPosition: `-${s.at[0] * 16 + 100}px -${s.at[1] * 16 + 60}px` }} /><b>{s.name}</b><span className="muted">{'★'.repeat(n)}{'☆'.repeat(3 - n)}{h ? ` · 정예 ${'★'.repeat(h)}` : ''}{e ? ` · ${e}물결` : ''}</span></div>; })}</div>
        <span>포켓몬 두 마리로 떠나 갈림길을 따라 야외 지도를 지켜 나가요. 배틀마다 새 포켓몬, 기술, 도구, 보물 가운데 하나를 고르고, 같은 포켓몬을 다시 만나면 진화해요.</span>
        <div className="row wrap" style={{ gap: 8 }}><span className="chip">지켜 낸 지도 {stars} / {STAGES.length}</span><span className="chip">가장 멀리 {td.best ?? 0} / 11칸</span><span className="chip">완주 {td.clears ?? 0}번</span></div>
        <div className="row wrap" style={{ gap: 6 }}><b>난이도</b>{Array.from({ length: MAX_ASC + 1 }, (_, a) => <button key={a} className={'btn small' + (asc === a ? ' primary' : '')} disabled={!ascOpen(meta, a)} onClick={() => setAsc(a)}>{a}</button>)}<span className="muted" style={{ fontSize: 12 }}>{asc ? `적의 HP +${asc * 11}%, TP +${asc * 20}%${asc >= 3 ? ', 마지막에 우두머리가 둘' : ''}` : '완주하면 다음 난이도가 열려요.'}</span></div>
        {msg && <b>{msg}</b>}
        <div className="row" style={{ gap: 8 }}>{goes && <button className="btn primary" data-numkeys onClick={resume}>{live ? `이어 하기 (${Math.max(1, rowOf(r!) + 1)}번째 칸)` : '이어 하기 (완주한 팀)'}</button>}<button className={'btn' + (goes ? '' : ' primary')} onClick={begin}>새 등반</button></div>
      </div> : <div className="col" style={{ gap: 10 }}>
        <div className="spread" style={{ flexWrap: 'wrap', gap: 6 }}>
          <div className="row wrap" style={{ gap: 6 }}><span className={'chip' + (r.lives <= LIVES / 2 ? ' warn' : '')}>지킬 힘 {r.lives} / {LIVES}</span><span className="chip">코인 {r.coins}</span>{r.asc > 0 && <span className="chip">난이도 {r.asc}</span>}{r.relics.map(x => <span key={x} className="td-relic" title={`${koItem(x)}: ${RELICS[x]!.ko}`} style={{ opacity: x === 'focussash' && r.sash ? 0.4 : 1 }}><ItemIcon id={x} size={24} /></span>)}</div>
          <div className="row" style={{ gap: 6 }}>{live && <button className="btn small" onClick={async () => { if ((await askYes('등반을 포기할까요? 이번 등반은 여기서 끝나요.'))) { r.state = 'lost'; step('등반을 그만두었다.'); } }}>포기</button>}</div>
        </div>
        {msg && <b style={{ textAlign: 'center' }}>{msg}</b>}
        {ask ? <div className="col" style={{ gap: 8 }}>
          <b>{ask.what === 'leave' ? '누구와 바꿀까요? (지닌 도구는 가방으로 돌아와요)' : `${eul(koMove((ask.o as { id: string }).id))} 배우려면 어떤 기술을 잊을까요?`}</b>
          <div className="td-cards" data-numkeys>{ask.what === 'leave' ? r.mons.map((m, i) => <button key={m.uid} className="td-pick" onClick={() => takeIt(ask.k, ask.shop, i)}><MonCard m={m} /></button>) : r.mons.find(m => m.uid === (ask.o as { uid: string }).uid)!.moves.map((x, i) => { const t = tdMove(x)!; return <button key={x} className="td-pick" onClick={() => takeIt(ask.k, ask.shop, i)}><MoveChip id={x} /><span className="muted">{koType(t.type)} · 세기 {Math.round(t.bp / t.cd)} · {t.contact ? '가까이' : t.phys ? '조금 멀리' : '멀리'}</span></button>; })}</div>
          <button className="btn small" onClick={() => setAsk(null)}>다시 고르기</button>
        </div>
          : r.state === 'start' ? <div className="col" style={{ gap: 8 }}><b>남은 선택 {r.picks}마리</b><div className="td-cards" data-numkeys>{r.offers.map((o, k) => o.k === 'mon' && <button key={o.line} className="td-pick" onClick={() => { playCry(lineOf(o.line)!.st[0]); pickStart(r, k); step(r.picks > 0 ? '한 마리 더 골라요.' : '첫 길을 골라요.'); }}><OfferBody r={r} o={o} /><span className="muted">{lineOf(o.line)!.st.map(koSpecies).join(' → ')}</span></button>)}</div></div>
          : r.state === 'reward' ? (r.shop.length ? <div className="col" style={{ gap: 8 }}><b>정예를 막아 냈다! 보물을 하나 골라요.</b><div className="td-cards" data-numkeys>{r.shop.map((w, k) => <button key={k} className="td-pick" onClick={() => { pickRelic(r, k); mini.sound('jackpot', 0.5); step(); }}><OfferBody r={r} o={w.o} /></button>)}</div></div>
            : <div className="col" style={{ gap: 8 }}><b>하나를 골라요.</b><div className="td-cards" data-numkeys>{r.offers.map((o, k) => <button key={k} className="td-pick" onClick={() => takeIt(k, false)}><OfferBody r={r} o={o} /></button>)}</div><div className="row" style={{ gap: 6 }}><button className="btn small" disabled={r.rerolled || r.coins < REROLL_COST} onClick={() => { rerollRewards(r); cornerCard(); step(); }}>새로 뽑기 (코인 {REROLL_COST})</button><button className="btn small" onClick={() => { skipReward(r); step(); }}>건너뛰기 (코인 +{SKIP_COINS})</button></div></div>)
          : r.state === 'shop' ? <div className="col" style={{ gap: 8 }}><b>상점</b><div className="td-cards" data-numkeys>{r.shop.map((w, k) => <button key={k} className="td-pick" disabled={w.sold || r.coins < w.price} onClick={() => takeIt(k, true)}>{w.sold ? <span className="muted">팔렸어요</span> : <><OfferBody r={r} o={w.o} /><b>코인 {w.price}</b></>}</button>)}</div><button className="btn primary" onClick={() => { goOn(r); step(); }}>길을 떠난다</button></div>
          : r.state === 'rest' ? <div className="col" style={{ gap: 8 }}><b>쉬어 갈 만한 곳이다. 무엇을 할까요?</b><div className="td-cards" data-numkeys><button className="td-pick" onClick={() => { rest(r, 'heal'); mini.sound('coin'); step(`푹 쉬었다. 지킬 힘 ${r.lives}`); }}><ItemIcon id="potion" size={40} /><b>쉰다</b><span>지킬 힘 +{REST_HEAL}</span></button>{r.mons.map(m => <button key={m.uid} className="td-pick" onClick={() => { rest(r, 'train', m.uid); mini.sound('jackpot', 0.5); step(`${koSpecies(speciesOf(m))}의 기술이 더 세졌다!`); }}><Icon sp={speciesOf(m)} size={44} /><b>{koSpecies(speciesOf(m))} 특훈</b><span>기술 14% 더 세게</span></button>)}</div></div>
          : r.state === 'event' ? (() => { const e = EVENTS[nodeAt(r)!.ev!]!; return <div className="col td-event" style={{ gap: 8 }}><b>{e.title}</b><span>{e.text}</span>{r.note ? <><b>{r.note}</b><button className="btn primary" data-numkeys onClick={() => { goOn(r); step(); }}>계속 간다</button></> : <div className="col" style={{ gap: 6 }} data-numkeys>{e.choices.map((c, k) => <button key={k} className="btn" disabled={c.off?.(r)} onClick={() => { choose(r, k); cornerCard(); step(); }}>{c.label}<span className="muted" style={{ marginLeft: 6 }}>{c.note}</span></button>)}</div>}</div>; })()
          : r.state === 'fight' || r.state === 'endless' ? <button className="btn primary" onClick={() => void goFight()}>지키러 가기</button>
          : r.state === 'map' ? <RunMap r={r} go={go} />
          : <div className="col" style={{ gap: 8, alignItems: 'center' }}><b style={{ fontSize: 20 }}>{r.state === 'won' ? '등반 완주!' : '등반 끝'}</b><span>배틀 {r.fights}번 승리 · 포켓몬 {r.kos}마리를 막아 냈다</span><div className="row" style={{ gap: 8 }}>{r.state === 'won' && !r.note && <button className="btn primary" onClick={() => { goEndless(r); step(); void goFight(); }}>이 팀으로 끝없는 물결</button>}<button className={'btn' + (r.state === 'won' && !r.note ? '' : ' primary')} onClick={() => { R.current = null; store(); setMenu(true); setMsg(''); }}>처음 화면으로</button></div></div>}
        {r.state !== 'start' && !ask && <div className="col" style={{ gap: 6 }}>
          <div className="row wrap" style={{ gap: 6 }}><b>포켓몬 {r.mons.length} / {TEAM_MAX}</b>{r.state === 'map' && <button className="btn small" onClick={() => setTeam(t => !t)}>{team ? '작게 보기' : '자세히 보기'}</button>}
            {r.bag.length > 0 && <><span className="muted">도구</span>{r.bag.map((x, i) => <button key={x + i} className={'td-relic' + (hold === x ? ' on' : '')} title={`${koItem(x)}: ${ITEMS[x]!.ko}`} onClick={() => setHold(h => (h === x ? null : x))}><ItemIcon id={x} size={26} /></button>)}{hold && <span>{koItem(hold)}: {ITEMS[hold]!.ko} → 지닐 포켓몬을 눌러요.</span>}</>}</div>
          <div className={team || hold ? 'td-cards' : 'td-cards slim'}>{r.mons.map(m => <div key={m.uid} className="td-hold">{team || hold ? <MonCard m={m} on={!!hold} onClick={hold ? () => { equip(r, m.uid, hold); cornerCard(); setHold(null); step(`${koSpecies(speciesOf(m))}에게 ${eul(koItem(hold))} 지니게 했다.`); } : undefined}>{m.item && <span className="row" style={{ gap: 4 }}><ItemIcon id={m.item} size={22} /><span>{koItem(m.item)}: {ITEMS[m.item]!.ko}</span>{!hold && <button className="btn small" onClick={() => { equip(r, m.uid, null); step(); }}>빼기</button>}</span>}</MonCard>
            : <span className="row td-mini" style={{ gap: 4 }} title={m.moves.map(koMove).join(' · ')}><Icon sp={speciesOf(m)} size={36} /><b>{koSpecies(speciesOf(m))}</b>{m.item && <ItemIcon id={m.item} size={20} />}</span>}</div>)}</div>
        </div>}
      </div>}
    </GameFrame>
  );
}

/** The ways ahead, from left to right; the ones you may take now glow. */
function RunMap({ r, go }: { r: TdRun; go: (c: number) => void }) {
  const next = nextCols(r), at = rowOf(r), W = 76, H = 58, X = (i: number) => i * W + W / 2, Y = (i: number, c: number) => (i === r.map.length - 1 ? 1.5 : c) * H + H / 2, box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ left: Math.max(0, (at - 2) * W) }); }, [at]);
  const [over, setOver] = useState<number | null>(null), seen = over !== null ? r.map[at + 1]?.[over] : null, st = seen?.stage ? stageOf(seen.stage) : null;
  return <div className="col" style={{ gap: 4 }}>
    <div className="td-map" ref={box}><div style={{ position: 'relative', width: W * r.map.length, height: H * 4 }}>
      <svg width={W * r.map.length} height={H * 4} style={{ position: 'absolute', inset: 0 }}>{r.map.flatMap((row, i) => row.flatMap((n, c) => (n ? n.to.map(t => <line key={`${i}:${c}:${t}`} x1={X(i)} y1={Y(i, c)} x2={X(i + 1)} y2={Y(i + 1, t)} stroke={i === at && r.at?.[1] === c ? '#ffd45a' : 'rgba(255,255,255,0.35)'} strokeWidth={i === at && r.at?.[1] === c ? 4 : 2} strokeDasharray={i === at && r.at?.[1] === c ? undefined : '5 5'} />) : [])))}</svg>
      {r.map.map((row, i) => row.map((n, c) => { if (!n) return null; const can = i === at + 1 && next.includes(c), num = can ? next.indexOf(c) + 1 : 0, here = i === at && r.at?.[1] === c; return <button key={`${i}:${c}`} type="button" data-num={can ? num : undefined} disabled={!can} className={'td-node' + (can ? ' can' : '') + (here ? ' here' : '') + (i < at || (i === at && !here) ? ' past' : '')} style={{ left: X(i) - 21, top: Y(i, c) - 21, background: NODE[n.t].bg }} title={NODE[n.t].ko + (n.stage ? ` · ${stageOf(n.stage).name}` : '')} onMouseEnter={() => can && setOver(c)} onFocus={() => can && setOver(c)} onMouseLeave={() => setOver(null)} onClick={() => go(c)}><ItemIcon id={NODE[n.t].item} size={26} />{can && <span className="td-num"><Kbd k={String(num)} /></span>}</button>; }))}
    </div></div>
    <span className="row wrap" style={{ gap: 6, minHeight: 34, justifyContent: 'center' }}>{seen ? <><b>{NODE[seen.t].ko}</b>{st && <><span>{st.name}</span><span className="chip">{WX[st.weather]}</span>{[...st.small.slice(0, 2), ...st.mid.slice(0, 3), ...(seen.t !== 'battle' ? st.bosses : st.big.slice(0, 2))].map(s => <Icon key={s} sp={s} />)}</>}</> : <span className="muted">빛나는 칸 가운데 다음에 갈 곳을 골라요. {Object.values(NODE).map(n => n.ko).join(' · ')}</span>}</span>
  </div>;
}
