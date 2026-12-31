// 포켓몬 타워 디펜스 (게임기): the run around the battles (game/games/defense): a 분대 and a 난이도, 영입 with 영입권 and 몬스터볼, three floors of forking ways (작전 · 긴급 작전 · 우연한 만남 ·
// 쉼터 · 상인 · 선물 · 맞바꾸기), 소장품, 승급, the 우두머리 at each floor's end. A run is kept on this device after every step (`pt:td2:<account>:<slot>`), so it can be left and gone on
// with; what it found and how it ended go into the save (meta.td), and each 작전 won pays its TP at once. One 작전 on screen = DefenseField.tsx.
import { Rich, GIcon } from '../RichText';
import { Bubble, RichTip } from '../Bubble';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../store';
import { updateSlot } from '../../save';
import { playCry } from '../../audio';
import { koItem, koSpecies } from '../../../game/dex';
import { eul, iga, ro } from '../../../game/battle/josa';
import { startPlay } from '../../../game/games/common';
import { MONS, POS_KO, SUBS, type Result } from '../../../game/games/front';
import {
  ballCost, ballPrice, BANK_MAX, battleCfg, buy, buyBalls, canChoose, canTrade, capOf, choose, cleanRun, deposit, DIFF_TEXT, drawOffer, endBattle, endingOf, ENDINGS, enter, EVENT, EVENTS, FINAL_BOSSES, fxOf, goOn, HIDDEN_BOSS, KIND_KO, leak, limitOf,
  lockText, lvNeed, MAX_DIFF, MAX_LV, MID_BOSSES, moveMember, newRun, nextNodes, nodeOf, noteRun, offerCost, opened, promoCost, promote, recruit, redraw, REDRAW, RELIC_LIST, RELICS, rest, REST, setOut, SETS, SQUADS, squadOf, take, takeGift, TD_MAPS, TIER_KO, trade, TWISTS,
  unlocked, withdraw, type Kind, type Node, type Offer, type Run, type TdSave, type Ticket,
} from '../../../game/games/defense';
import { mini } from '../../miniFx';
import { ItemIcon, Modal } from '../bits';
import { Kbd } from '../Kbd';
import { QtyGo } from '../QtyInput';
import { askYes } from '../../ask';
import { MonCard, MonPic, Stars } from '../front/parts';
import { TallyTable } from '../front/TallyTable';
import { useTab } from '../../remember';
import { DefenseField } from './DefenseField';
import { cornerCard, cornerResult, GameFrame, payRound, useMeta, useSeat } from './frame';
import './defense.css';

type Live = Run & { done?: boolean };
const NODE: Record<Kind, { item: string; bg: string }> = { battle: { item: 'pokeball', bg: '#a33a30' }, elite: { item: 'ultraball', bg: '#6a35a0' }, boss: { item: 'masterball', bg: '#1c1c28' }, event: { item: 'luckyegg', bg: '#2c65a8' }, rest: { item: 'freshwater', bg: '#b8467a' }, shop: { item: 'amuletcoin', bg: '#a8741c' }, gift: { item: 'starpiece', bg: '#2f8a5a' }, trade: { item: 'heartscale', bg: '#55708a' } };
const ticketKo = (t: Ticket) => `${t.high ? '고급 ' : ''}${t.pos === 'any' ? '' : POS_KO[t.pos] + ' '}영입권`;
const time = (s: number) => `${Math.floor(s / 60)}분 ${Math.floor(s % 60)}초`;
const setOf = (id: string) => SETS.find(s => s.id === RELICS[id]?.set);

function RelicIcon({ id, size = 26, dim }: { id: string; size?: number; dim?: boolean }) { const x = RELICS[id]!, s = setOf(id); return <Bubble tip={() => <RichTip title={`${koItem(id)} (${TIER_KO[x.tier]}${s ? ` · ${s.ko}` : ''})`} t={x.text} g="td" />}><span className={'tdx-relic t' + x.tier} style={{ opacity: dim ? 0.4 : 1 }}><ItemIcon id={id} size={size} /></span></Bubble>; }
/** Who did how much: in the 작전 just over, and in the whole run so far. */
function Record({ r, first }: { r: Run; first: 'last' | 'all' }) {
  const [which, setWhich] = useState(first), [open, setOpen] = useTab<'on' | 'off'>('td:record', 'on', v => v === 'on' || v === 'off'), last = r.last, all = r.tally; if (!last || !all) return null; const rows = which === 'last' ? last.team : all;
  return <div className="tdx-record"><div className="row wrap" style={{ gap: 6, alignItems: 'center' }}><b>포켓몬별 기록</b>
    {open === 'on' && <><button className={'btn small' + (which === 'last' ? ' primary' : '')} onClick={() => setWhich('last')}>{r.stage.k === 'over' ? '마지막 작전' : '이번 작전'} ({time(last.t)})</button><button className={'btn small' + (which === 'all' ? ' primary' : '')} onClick={() => setWhich('all')}>이번 도전 전체</button></>}
    <button className="btn small" style={{ marginLeft: 'auto' }} aria-expanded={open === 'on'} onClick={() => setOpen(open === 'on' ? 'off' : 'on')}>{open === 'on' ? '접기' : '펼치기'}</button></div>
    {open === 'on' && <TallyTable rows={rows} />}</div>;
}
/** What is offered: a 소장품, a 영입권, 몬스터볼, 코인 or a 목숨. */
function OfferBody({ o }: { o: Offer }) {
  if (o.k === 'relic') { const x = RELICS[o.id]!, s = setOf(o.id); return <><ItemIcon id={o.id} size={40} /><b>{koItem(o.id)}</b><span className={'tdx-tier t' + x.tier}>{TIER_KO[x.tier]}{s ? ` · ${s.ko}` : ''}</span><span className="tdx-otext"><Rich t={x.text} g="td" lines /></span></>; }
  if (o.k === 'ticket') return <><ItemIcon id={o.t.high ? 'ultraball' : 'greatball'} size={40} /><b>{ticketKo(o.t)}</b><span className="tdx-otext">{o.t.pos === 'any' ? '포지션을 가리지 않고' : `${POS_KO[o.t.pos]} 가운데`} 세 마리 중 하나를 영입해요.{o.t.high ? ' 귀한 포켓몬만 나오고 몬스터볼이 하나 덜 들어요.' : ''}</span></>;
  if (o.k === 'balls') return <><ItemIcon id="pokeball" size={40} /><b>몬스터볼 {o.n}개</b><span className="tdx-otext">영입과 승급에 써요.</span></>;
  if (o.k === 'coins') return <><ItemIcon id="nugget" size={40} /><b>코인 {o.n}</b><span className="tdx-otext">상인에게서 써요.</span></>;
  return <><ItemIcon id="sitrusberry" size={40} /><b>목숨 +{o.n}</b><span className="tdx-otext">최대치까지만 차요.</span></>;
}

export function DefenseGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), td: TdSave = meta.td ?? {}, user = useApp(s => s.account?.username ?? 'offline'), slot = useApp(s => s.slot ?? 0), key = `pt:td2:${user}:${slot}`;
  const R = useRef<Live | null>(null), [, redraw] = useState(0), [msg, setMsg] = useState(''), [menu, setMenu] = useState(true), [dex, setDex] = useState(false), [fight, setFight] = useState(0);
  const open = useMemo(() => opened(td), [td.wins, td.diff, td.seen?.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [squad, setSquad] = useState('guide'), [diff, setDiff] = useState(0);
  useEffect(() => { void mini.preload(); try { localStorage.removeItem(`pt:td:${user}:${slot}`); R.current = cleanRun(JSON.parse(localStorage.getItem(key) ?? 'null')); } catch { R.current = null; } redraw(n => n + 1); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = R.current, inFight = !!r && r.stage.k === 'battle' && !menu;
  useSeat('defense', inFight ? 0 : null); // a 작전 in play has no 닫기: everywhere else the run is kept as it stands
  const store = () => { try { const q = R.current; if (q) localStorage.setItem(key, JSON.stringify(q)); else localStorage.removeItem(key); } catch { /* full or blocked: the run just isn't kept */ } };
  /** After anything that changed the run: what it found goes into the save, the run onto the device. */
  const step = (m = '') => { const q = R.current; if (q) { const was = q.done; updateSlot(s => { s.meta.td = noteRun(s.meta.td ?? {}, q); }); if (q.done && !was && q.stage.k === 'over') mini.sound(q.stage.win ? 'jackpot' : 'lose', 0.6); } setMsg(m); store(); redraw(n => n + 1); };
  useEffect(() => { const e2e = /[?&]e2e/.test(location.search); (window as unknown as { __ptTd?: unknown }).__ptTd = e2e ? { ...((window as unknown as { __ptTd?: object }).__ptTd ?? {}), get run() { return R.current; }, step, begin: (sq: string, d: number, seed: number) => { R.current = newRun(seed, sq, d, open); setMenu(false); step(); } } : undefined; });

  const begin = async () => {
    if (r && r.stage.k !== 'over' && !(await askYes('하던 도전을 접고 새로 시작할까요?'))) return;
    updateSlot(s => startPlay(s.meta, 'defense')); R.current = newRun(Math.floor(Math.random() * 2 ** 31), squad, diff, open); setMenu(false); step('영입권으로 함께 갈 포켓몬부터 골라요.');
  };
  const go = (id: number) => { if (!R.current || !enter(R.current, id)) return; cornerCard(); setFight(f => f + 1); step(); };
  const end = (res: Result) => {
    const q = R.current!, n = nodeOf(q)!, tp = endBattle(q, res), boss = n.kind === 'boss', { paid } = payRound('defense', tp, boss && q.floor >= 3 && res.win); cornerResult(paid);
    step(res.win && q.stage.k !== 'over' ? `${eul(TD_MAPS[n.map!]!.ko)} 지켜 냈다!${paid ? ` · ${paid.toLocaleString()} TP` : ''}` : '');
  };

  if (r && inFight) {
    const cfg = battleCfg(r), n = nodeOf(r)!;
    if (cfg) return <GameFrame id="defense" onClose={onClose} wide land quit={{ text: '작전 중에 나갈까요?\n이 도전은 그대로 남아요. 다시 열면 이번 작전을 처음부터 다시 해요. 이미 잃은 목숨은 돌아오지 않아요.', on: onClose }}><DefenseField key={fight} cfg={cfg} title={`${r.floor}층 · ${KIND_KO[n.kind]}`} note={`${TD_MAPS[n.map!]!.ko}${n.boss ? ` · ${koSpecies(n.boss)}` : ''}`} onLives={l => { leak(r, l); store(); }} onEnd={end} /></GameFrame>;
  }
  if (menu || !r) {
    const live = r && r.stage.k !== 'over';
    return <GameFrame id="defense" onClose={onClose} wide land><div className="col tdx" style={{ gap: 12 }}>
      <span>분대를 꾸려 세 층을 지켜 내는 도전이에요. 영입권과 몬스터볼로 포켓몬을 영입하고, 갈림길에서 길을 고르고, 소장품을 모으며 층 끝의 우두머리를 막아요. 작전에서는 포켓몬을 지상 칸과 언덕 칸에 세우고 볼 방향을 정해요.</span>
      <div className="row wrap" style={{ gap: 8 }}><span className="chip">끝까지 간 횟수 {td.wins ?? 0}</span><span className="chip">넘은 난이도 {td.diff ? td.diff - 1 : '없음'}</span><span className="chip">소장품 {td.seen?.length ?? 0} / {RELIC_LIST.length}</span><span className="chip">우연한 만남 {td.evs?.length ?? 0} / {EVENTS.length}</span><span className="chip">결말 {(td.ends ?? []).length} / 4</span><button className="btn small" onClick={() => setDex(true)}>도감 보기</button></div>
      <b>분대</b>
      <div className="tdx-squads pc-grid2">{SQUADS.map(q => { const on = unlocked(td, q.lock); return <button key={q.id} type="button" className={'tdx-squad' + (squad === q.id ? ' on' : '')} disabled={!on} onClick={() => setSquad(q.id)}><b>{q.ko}</b><span><Rich t={on ? q.text : lockText(q.lock!)} g="td" /></span><span className="muted">{on ? `시작: ${q.tickets.map(ticketKo).join(' · ')}` : ''}</span></button>; })}</div>
      <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}><b>난이도</b>{Array.from({ length: MAX_DIFF + 1 }, (_, a) => <button key={a} className={'btn small' + (diff === a ? ' primary' : '')} disabled={a > open.diff} onClick={() => setDiff(a)}>{a}</button>)}</div>
      <span className="muted" style={{ fontSize: 12.5 }}>{diff ? `적의 HP · 공격 +${diff * 5}%, TP +${diff * 6}%. 더해지는 제약: ${DIFF_TEXT.slice(1, diff + 1).join(' / ')}` : '끝까지 가면 다음 난이도가 열려요. 난이도마다 제약이 하나씩 더해져요.'}</span>
      {msg && <b>{msg}</b>}
      <div className="row" style={{ gap: 8 }}>{r && <button className="btn primary" data-numkeys onClick={() => setMenu(false)}>{live ? `이어 하기 (${r.floor}층)` : '지난 결산 보기'}</button>}<button className={'btn' + (r ? '' : ' primary')} onClick={begin}>새 도전</button></div>
      {dex && <DexWindow td={td} onClose={() => setDex(false)} />}
    </div></GameFrame>;
  }
  const fx = fxOf(r), tw = TWISTS.find(t => t.id === r.twist)!, s = r.stage, sq = squadOf(r), sets = SETS.map(st => ({ st, n: r.relics.filter(id => RELICS[id]?.set === st.id).length })).filter(q => q.n > 0);
  return <GameFrame id="defense" onClose={onClose} wide land><div className="col tdx" style={{ gap: 10 }}>
    <div className="tdx-bar">
      <Bubble tip={() => <RichTip title={tw.ko} t={tw.text} g="td" />}><span className="chip">{r.floor > 3 ? '숨은 층' : `${r.floor}층`}{r.twist !== 'calm' ? ` · ${tw.ko}` : ''}</span></Bubble>
      <span className={'chip' + (r.lives <= 2 ? ' warn' : '')}><GIcon id="res_life" size={14} /> {r.lives} / {r.maxLives}</span><span className="chip"><ItemIcon id="nugget" size={16} /> 코인 {r.coins}{r.bank ? ` (맡긴 ${r.bank})` : ''}</span><span className="chip"><ItemIcon id="pokeball" size={16} /> 몬스터볼 {r.balls}</span>
      <Bubble tip={r.lv >= MAX_LV ? '지휘 레벨이 가장 높아요.' : `다음 레벨까지 ${lvNeed(r.lv) - r.exp}`}><span className="chip tdx-lv"><i style={{ width: `${r.lv >= MAX_LV ? 100 : (r.exp / lvNeed(r.lv)) * 100}%` }} /><b>지휘 Lv.{r.lv}</b></span></Bubble>
      <Bubble tip="작전에 데려가는 수 / 한 번에 세울 수 있는 수"><span className="chip">편성 {sq.length} / {capOf(r)} · 배치 {limitOf(r)}</span></Bubble>{r.diff > 0 && <Bubble tip={() => <RichTip t={DIFF_TEXT.slice(1, r.diff + 1).join('\n')} g="td" />}><span className="chip">난이도 {r.diff}</span></Bubble>}
      <span className="row" style={{ gap: 6, marginLeft: 'auto' }}><button className="btn small" onClick={() => setMenu(true)}>처음 화면</button>{s.k !== 'over' && <button className="btn small" onClick={async () => { if (await askYes('도전을 포기할까요? 여기서 끝나요.')) { r.stage = { k: 'over', win: false, end: 'fall' }; step(); } }}>포기</button>}</span>
    </div>
    {r.twist !== 'calm' && s.k === 'map' && <span className="tdx-twist"><b>층의 이변 · {tw.ko}</b> <Rich t={tw.text} g="td" /></span>}
    {(r.relics.length > 0 || sets.length > 0) && <div className="tdx-relics"><b>소장품 {r.relics.length}</b>{r.relics.map(id => <RelicIcon key={id} id={id} />)}{sets.map(({ st, n }) => <Bubble key={st.id} tip={() => <RichTip title={st.ko} t={st.steps.map(x => `${x.need}개: ${x.text}`).join('\n')} g="td" />}><span className="chip">{st.ko} {n}{st.steps.filter(x => n >= x.need).length ? ' ✓' : ''}</span></Bubble>)}</div>}
    {msg && <b style={{ textAlign: 'center' }}>{msg}</b>}
    {r.offer && s.k !== 'over' ? <Recruit r={r} step={step} />
      : s.k === 'map' ? <RunMap r={r} go={go} />
      : s.k === 'reward' ? <div className="col" style={{ gap: 10 }}>
        <div className="row wrap" style={{ gap: 6 }}>{s.notes.map((t, i) => <span key={i} className="chip">{t}</span>)}{s.tp > 0 && <span className="chip">{s.tp.toLocaleString()} TP</span>}</div>
        {s.picks.map((p, pi) => p.length > 0 && <div key={pi} className="col" style={{ gap: 6 }}><b>{s.picks.filter(q => q.length).length > 1 ? `보상 ${pi + 1}: 하나를 골라요.` : '하나를 골라요.'}</b><div className="tdx-cards" data-numkeys={pi === s.picks.findIndex(q => q.length) ? '' : undefined}>{p.map((o, k) => <button key={k} type="button" className="tdx-pick" onClick={() => { take(r, pi, k); cornerCard(); step(); }}><OfferBody o={o} /></button>)}</div><button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => { take(r, pi, -1); step(); }}>받지 않는다 (코인 +1)</button></div>)}
        <Record r={r} first="last" />
      </div>
      : s.k === 'event' ? (() => { const e = EVENT[nodeOf(r)!.ev!]!, mon = !!MONS[e.pic] || MID_BOSSES.includes(e.pic); return <div className="tdx-event"><div className="tdx-epic">{mon ? <MonPic sp={e.pic} size={72} /> : <ItemIcon id={e.pic} size={64} />}</div><div className="col" style={{ gap: 8, flex: 1 }}><b style={{ fontSize: 17 }}>{e.ko}</b><span><Rich t={e.text} g="td" /></span>
        {s.said ? <><div className="col" style={{ gap: 3 }}>{s.said.map((t, i) => <span key={i} className={i ? 'chip' : ''} style={i ? { alignSelf: 'flex-start' } : { fontWeight: 700 }}><Rich t={t} g="td" /></span>)}</div><button className="btn primary" style={{ alignSelf: 'flex-start' }} data-numkeys onClick={() => { goOn(r); step(); }}>길을 떠난다</button></>
          : <div className="col" style={{ gap: 6 }} data-numkeys>{e.choices.map((c, k) => { const g = c.get ?? {}, cost = [g.coins && g.coins < 0 ? `코인 ${-g.coins}` : '', g.balls && g.balls < 0 ? `몬스터볼 ${-g.balls}` : '', g.lives && g.lives < 0 ? `목숨 ${-g.lives}` : '', g.lose ? '소장품 하나' : ''].filter(Boolean).join(' · '); return <button key={k} className="btn tdx-choice" disabled={!canChoose(r, c)} onClick={() => { choose(r, k); cornerCard(); step(); }}><Rich t={c.ko} g="td" />{cost && <span className="muted"> ({cost})</span>}</button>; })}</div>}</div></div>; })()
      : s.k === 'shop' ? <div className="col" style={{ gap: 10 }}><b>상인</b>
        <div className="tdx-cards">{s.wares.map((w, k) => <button key={k} type="button" className="tdx-pick" disabled={w.sold || r.coins < w.price} onClick={() => { if (buy(r, k)) { mini.sound('coin'); step(); } }}>{w.sold ? <span className="muted">팔렸어요</span> : <><OfferBody o={w.o} /><b className={r.coins < w.price ? 'tdx-no' : ''}>코인 {w.price}</b></>}</button>)}</div>
        <div className="row wrap" style={{ gap: 14, alignItems: 'center' }}>
          <span className="row" style={{ gap: 6, alignItems: 'center' }}><ItemIcon id="pokeball" size={22} /><span>몬스터볼 (남은 {s.balls}개, 하나에 코인 {ballPrice(r)})</span><QtyGo max={Math.min(s.balls, Math.floor(r.coins / ballPrice(r)))} disabled={!s.balls || r.coins < ballPrice(r)} label={n => `사기 (코인 ${n * ballPrice(r)})`} onGo={n => { if (buyBalls(r, n)) { mini.sound('coin'); step(); } }} /></span>
          <span className="row" style={{ gap: 6, alignItems: 'center' }} title="맡긴 코인은 다음 상인을 만날 때 1.5배가 되어 있어요. 도전이 끝나면 사라져요."><span>코인 맡기기 (맡긴 {r.bank} / {BANK_MAX})</span><QtyGo max={Math.min(r.coins, BANK_MAX - r.bank)} disabled={!r.coins || r.bank >= BANK_MAX} label={n => `${n} 맡기기`} onGo={n => { if (deposit(r, n)) step(); }} />{r.bank > 0 && <button className="btn small" onClick={() => { withdraw(r); step(); }}>모두 찾기</button>}</span>
        </div>
        <button className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={() => { goOn(r); step(); }}>길을 떠난다</button></div>
      : s.k === 'rest' ? <div className="col" style={{ gap: 8 }}><b>쉼터: 하나를 골라요.</b><div className="tdx-cards" data-numkeys>
        <button type="button" className="tdx-pick" disabled={r.lives >= r.maxLives} onClick={() => { rest(r, 'heal'); mini.sound('coin'); step('푹 쉬었다.'); }}><ItemIcon id="freshwater" size={40} /><b>쉰다</b><span className="tdx-otext">목숨 +{REST.lives} (최대치까지)</span></button>
        <button type="button" className="tdx-pick" onClick={() => { rest(r, 'balls'); mini.sound('coin'); step(`몬스터볼 +${REST.balls}`); }}><ItemIcon id="pokeball" size={40} /><b>주변을 뒤진다</b><span className="tdx-otext">몬스터볼 +{REST.balls}</span></button>
        {r.team.map((m, i) => m.e < 2 && <button key={m.mon} type="button" className="tdx-pick" onClick={() => { const was = MONS[m.mon]!.stages[m.e]!; if (rest(r, 'train', i)) { const now = MONS[m.mon]!.stages[m.e]!; playCry(now); step(now !== was ? `${iga(koSpecies(was))} ${ro(koSpecies(now))} 진화했다!` : `${koSpecies(now)}의 승급 ${m.e}!`); } }}><MonPic sp={MONS[m.mon]!.stages[m.e]!} size={48} /><b>{koSpecies(MONS[m.mon]!.stages[m.e]!)} 특훈</b><span className="tdx-otext">몬스터볼 없이 승급 {m.e + 1}</span></button>)}
      </div></div>
      : s.k === 'gift' ? <div className="col" style={{ gap: 8 }}><b>선물: 하나를 가져가요.</b><div className="tdx-cards" data-numkeys>{s.offers.map((o, k) => <button key={k} type="button" className="tdx-pick" onClick={() => { takeGift(r, k); mini.sound('jackpot', 0.5); step(); }}><OfferBody o={o} /></button>)}</div></div>
      : s.k === 'trade' ? <Trade r={r} step={step} />
      : s.k === 'over' ? (() => { const e = endingOf(r)!, st = r.stats; return <div className="col tdx-over" style={{ gap: 8, alignItems: 'center' }}>
        <b style={{ fontSize: 22 }}>{s.win ? `결말 · ${e.ko}` : e.ko}</b><span><Rich t={e.text} g="td" /></span>
        <div className="row wrap" style={{ gap: 6, justifyContent: 'center' }}><span className="chip">{r.floor > 3 ? '숨은 층' : `${r.floor}층`}까지</span><span className="chip"><GIcon id="res_promote" size={14} /> 지휘 Lv.{r.lv}</span><span className="chip">이긴 작전 {st.won} (긴급 {st.elite})</span><span className="chip"><GIcon id="res_kill" size={14} /> 쓰러뜨린 적 {st.kills}</span><span className="chip">놓친 적 {st.leaked}</span><span className="chip"><GIcon id="cat_relic" size={14} /> 소장품 {r.relics.length}</span><span className="chip">영입 {st.recruits}</span><span className="chip"><GIcon id="res_time" size={14} /> 작전 시간 {time(st.t)}</span><span className="chip">받은 TP {st.tp.toLocaleString()}</span>{r.diff > 0 && <span className="chip">난이도 {r.diff}</span>}</div>
        {st.boss.length > 0 && <div className="row" style={{ gap: 6, alignItems: 'center' }}><span className="muted">막아 낸 우두머리</span>{st.boss.map(b => <MonPic key={b} sp={b} size={48} />)}</div>}
        <Record r={r} first="all" />
        <button className="btn primary" onClick={() => { R.current = null; store(); setMenu(true); setMsg(''); redraw(n => n + 1); }}>처음 화면으로</button></div>; })()
      : null}
    {s.k !== 'over' && <Team r={r} step={step} fxNote={fx.ballCut ? `영입 몬스터볼 -${fx.ballCut}` : ''} />}
  </div></GameFrame>;
}

/** The 영입권 on the table: three to choose from (and one who needs no ball), or none of them. */
function Recruit({ r, step }: { r: Run; step: (m?: string) => void }) {
  const o = r.offer!;
  return <div className="col" style={{ gap: 8 }}>
    <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}><b>{ticketKo(o.t)}: 누구를 영입할까요?</b><span className="muted">남은 영입권 {r.tickets.length}장 · 몬스터볼 {r.balls}개</span></div>
    <div className="tdx-cards wide" data-numkeys>{o.cands.map((id, k) => { const cost = offerCost(r, k), no = cost > r.balls; return <button key={id} type="button" className="tdx-pick left" disabled={no} onClick={() => { if (recruit(r, k)) { playCry(MONS[id]!.stages[0]!); step(`${iga(koSpecies(MONS[id]!.stages[0]!))} 함께하게 되었다!`); } }}>
      <MonCard id={id} e={0} /><span className="tdx-why">{MONS[id]!.why}</span>{MONS[id]!.stages[2] !== MONS[id]!.stages[0] && <span className="muted" style={{ fontSize: 11.5 }}>승급: {[...new Set(MONS[id]!.stages)].map(koSpecies).join(' → ')}{MONS[id]!.branch ? ` → ${MONS[id]!.branch!.map(b => koSpecies(MONS[b]!.stages[2]!)).join(' / ')}` : ''}</span>}
      <b className={no ? 'tdx-no' : ''}>{cost ? `몬스터볼 ${cost}개` : '몬스터볼 없이 (예비 인원)'}</b></button>; })}</div>
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><button className="btn small" onClick={() => { recruit(r, -1); step(); }}>아무도 영입하지 않는다 (몬스터볼 +1)</button><button className="btn small" disabled={!!o.re || r.balls < REDRAW} title="영입권 하나에 한 번, 후보를 새로 뽑아요." onClick={() => { if (redraw(r)) step(); }}>{o.re ? '후보를 이미 다시 뽑았어요' : `후보 다시 뽑기 (몬스터볼 -${REDRAW})`}</button></div>
  </div>;
}
function Trade({ r, step }: { r: Run; step: (m?: string) => void }) {
  const mine = canTrade(r), [give, setGive] = useState<string | null>(null), s = r.stage as Extract<Run['stage'], { k: 'trade' }>;
  return <div className="col" style={{ gap: 8 }}><b>맞바꾸기: 가진 소장품 하나를 내놓고 하나를 가져가요.</b>
    {mine.length ? <><div className="row wrap" style={{ gap: 6, alignItems: 'center' }}><span>내놓을 것</span>{mine.map(id => <Bubble key={id} tip={() => <RichTip title={koItem(id)} t={RELICS[id]!.text} g="td" />}><button type="button" className={'tdx-give' + (give === id ? ' on' : '')} onClick={() => setGive(id)}><ItemIcon id={id} size={28} /></button></Bubble>)}{give && <span>{koItem(give)}: <Rich t={RELICS[give]!.text} g="td" /></span>}</div>
      <div className="tdx-cards" data-numkeys>{s.offers.map((id, k) => <button key={id} type="button" className="tdx-pick" disabled={!give} onClick={() => { if (give && trade(r, give, k)) { mini.sound('coin'); step(`${eul(koItem(give))} 내놓고 ${eul(koItem(id))} 얻었다.`); } }}><OfferBody o={{ k: 'relic', id }} /></button>)}</div></> : <span className="muted">내놓을 소장품이 없어요.</span>}
    <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => { goOn(r); step(); }}>그냥 지나간다</button></div>;
}

/** Everybody taken along: who goes into a 작전 (the first ones, up to the 편성 상한), 승급, and what each can do. */
function Team({ r, step, fxNote }: { r: Run; step: (m?: string) => void; fxNote: string }) {
  const [openI, setOpen] = useState(-1), [way, setWay] = useState(-1), sq = squadOf(r), busy = r.stage.k === 'battle';
  const up = (i: number, pick?: string) => { const m = r.team[i]!, was = MONS[m.mon]!.stages[m.e]!; if (!promote(r, i, pick)) return; const now = MONS[m.mon]!.stages[m.e]!; playCry(now); mini.sound('jackpot', 0.5); setWay(-1); step(now !== was ? `${iga(koSpecies(was))} ${ro(koSpecies(now))} 진화했다!` : `${koSpecies(now)}: 승급 ${m.e}!`); };
  if (!r.team.length) return null;
  return <div className="col" style={{ gap: 6 }}>
    <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}><b>포켓몬 {r.team.length}</b><span className="muted" style={{ fontSize: 12.5 }}>앞에서부터 {capOf(r)}마리가 작전에 나가요. 승급은 몬스터볼로 해요.{fxNote ? ` · ${fxNote}` : ''}</span></div>
    <div className="tdx-team">{r.team.map((m, i) => { const row = MONS[m.mon]!, form = row.stages[m.e]!, sub = SUBS[row.sub]!, goes = sq.includes(m), cost = promoCost(r, i), parts = !!row.branch && m.e === 1;
      return <div key={m.mon} className={'tdx-member' + (goes ? '' : ' out') + (openI === i ? ' open' : '')}>
        <div className="tdx-mrow"><button type="button" className="tdx-mhead" onClick={() => setOpen(openI === i ? -1 : i)} title="눌러서 자세히"><MonPic sp={form} size={40} /><span className="col" style={{ gap: 0, minWidth: 0, alignItems: 'flex-start' }}><b>{koSpecies(form)} <Stars e={m.e} /></b><span className="tdx-msub"><GIcon id={`pos_${sub.pos}`} size={16} /> {POS_KO[sub.pos]} · {sub.ko}</span></span></button>
          <span className="tdx-mbtn">{cost >= 0 && !busy && (parts ? <button className="btn small" disabled={cost > r.balls} onClick={() => setWay(way === i ? -1 : i)}>승급 (볼 {cost}~)</button> : <button className="btn small" disabled={cost > r.balls} onClick={() => up(i)}>승급 (볼 {cost})</button>)}
            {!busy && <><button className="btn small" onClick={() => { if (!setOut(r, i, !m.out)) return step(m.out ? '편성이 가득 찼어요. 먼저 한 마리를 빼요.' : ''); step(); }}>{m.out ? '넣기' : '빼기'}</button><button className="btn small" disabled={i === 0} onClick={() => { moveMember(r, i, -1); setOpen(-1); step(); }}>▲</button><button className="btn small" disabled={i === r.team.length - 1} onClick={() => { moveMember(r, i, 1); setOpen(-1); step(); }}>▼</button></>}</span></div>
        {way === i && parts && <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}><button className="btn small" disabled={promoCost(r, i) > r.balls} onClick={() => up(i)}>어느 쪽이든 (볼 {promoCost(r, i)})</button>{row.branch!.map(b => <button key={b} className="btn small" disabled={promoCost(r, i, b) > r.balls} onClick={() => up(i, b)} title={`${POS_KO[SUBS[MONS[b]!.sub]!.pos]} · ${SUBS[MONS[b]!.sub]!.ko}`}><MonPic sp={MONS[b]!.stages[2]!} size={26} /> {koSpecies(MONS[b]!.stages[2]!)} (볼 {promoCost(r, i, b)})</button>)}</div>}
        {openI === i && <MonCard id={m.mon} e={m.e}><span className="tdx-why">{row.why}</span></MonCard>}
      </div>; })}</div>
  </div>;
}

/** The floor's ways, from left to right; the ones that can be gone to now glow. */
function RunMap({ r, go }: { r: Run; go: (id: number) => void }) {
  const next = nextNodes(r), cols = Math.max(...r.nodes.map(n => n.col)) + 1, W = 118, H = 70, rowsIn = (c: number) => r.nodes.filter(n => n.col === c).length, X = (n: Node) => n.col * W + W / 2, Y = (n: Node) => (n.row + (3 - rowsIn(n.col)) / 2) * H + H / 2;
  const [over, setOver] = useState<number | null>(null), seen = r.nodes.find(n => n.id === (over ?? -1)) ?? null, past = new Set<number>(); { let a = r.at; const by = (id: number) => r.nodes.find(n => n.to.includes(id) && (past.has(n.id) || true) && n.col === (nodeOf(r, id)!.col - 1)); while (a >= 0) { past.add(a); const p = by(a); if (!p) break; a = p.id; if (past.size > 12) break; } }
  const hereCol = r.at >= 0 ? nodeOf(r, r.at)!.col : -1;
  return <div className="col" style={{ gap: 4 }}>
    <div className="tdx-map"><div style={{ position: 'relative', width: W * cols, height: H * 3, margin: '0 auto' }}>
      <svg width={W * cols} height={H * 3} style={{ position: 'absolute', inset: 0 }}>{r.nodes.flatMap(n => n.to.map(t => { const m = nodeOf(r, t)!, hot = n.id === r.at; return <line key={`${n.id}:${t}`} x1={X(n)} y1={Y(n)} x2={X(m)} y2={Y(m)} stroke={hot ? '#ffd45a' : 'rgba(255,255,255,0.32)'} strokeWidth={hot ? 3.5 : 2} strokeDasharray={hot ? undefined : '5 5'} />; }))}</svg>
      {r.nodes.map(n => { const can = next.includes(n.id), num = can ? next.indexOf(n.id) + 1 : 0, here = n.id === r.at, gone = n.col <= hereCol && !here; return <button key={n.id} type="button" data-num={can ? num : undefined} disabled={!can} className={'tdx-node' + (can ? ' can' : '') + (here ? ' here' : '') + (gone ? ' past' : '')} style={{ left: X(n) - 23, top: Y(n) - 23, background: NODE[n.kind].bg }} title={KIND_KO[n.kind]} onMouseEnter={() => setOver(n.id)} onFocus={() => setOver(n.id)} onMouseLeave={() => setOver(null)} onClick={() => go(n.id)}>{n.boss ? <MonPic sp={n.boss} size={38} /> : <ItemIcon id={NODE[n.kind].item} size={26} />}{can && <span className="tdx-num"><Kbd k={String(num)} /></span>}</button>; })}
    </div></div>
    <span className="row wrap" style={{ gap: 6, minHeight: 30, justifyContent: 'center', alignItems: 'center' }}>{seen ? <><b>{KIND_KO[seen.kind]}</b>{seen.map && <span>{TD_MAPS[seen.map]!.ko}</span>}{seen.boss && <span className="chip">{koSpecies(seen.boss)}</span>}<span className="muted">{seen.kind === 'elite' ? '적이 더 거세지만 소장품을 골라요.' : seen.kind === 'battle' ? '이기면 영입권 · 몬스터볼 · 소장품 가운데 하나.' : seen.kind === 'rest' ? '목숨을 되찾거나 한 마리를 승급시켜요.' : seen.kind === 'shop' ? '코인으로 소장품 · 영입권 · 몬스터볼을 사요.' : seen.kind === 'gift' ? '소장품 셋 가운데 하나.' : seen.kind === 'trade' ? '가진 소장품 하나를 다른 것으로.' : seen.kind === 'boss' ? '층의 끝. 놓치면 목숨이 여럿 깎여요.' : '무슨 일이 있을지 몰라요.'}</span></> : <span className="muted">{r.tickets.length ? '영입권부터 써요.' : '빛나는 칸 가운데 다음에 갈 곳을 골라요.'}</span>}</span>
    <span className="tdx-legend">{(Object.keys(KIND_KO) as Kind[]).map(k => <span key={k}><i style={{ background: NODE[k].bg }}><ItemIcon id={NODE[k].item} size={14} /></i>{KIND_KO[k]}</span>)}</span>
  </div>;
}

/** What has been found over all runs. */
function DexWindow({ td, onClose }: { td: TdSave; onClose: () => void }) {
  const [tab, setTab] = useState<'relic' | 'event' | 'boss'>('relic'), seen = new Set(td.seen ?? []), evs = new Set(td.evs ?? []), boss = new Set(td.boss ?? []), ends = new Set(td.ends ?? []);
  return <Modal title="타워 디펜스 도감" onClose={onClose} className="wide"><div className="col tdx" style={{ gap: 10 }}>
    <div className="row" style={{ gap: 6 }}>{([['relic', `소장품 ${seen.size} / ${RELIC_LIST.length}`], ['event', `우연한 만남 ${evs.size} / ${EVENTS.length}`], ['boss', '우두머리 · 결말']] as const).map(([k, ko]) => <button key={k} className={'btn small' + (tab === k ? ' primary' : '')} onClick={() => setTab(k)}>{ko}</button>)}</div>
    {tab === 'relic' ? <><div className="tdx-dex">{RELIC_LIST.map(x => { const got = seen.has(x.id), shut = !unlocked(td, x.lock); return <div key={x.id} className={'tdx-dexrow' + (got ? '' : ' no')}><span className={'tdx-relic t' + x.tier}>{got ? <ItemIcon id={x.id} size={28} /> : <span className="tdx-q">?</span>}</span><span className="col" style={{ gap: 0, minWidth: 0 }}><b>{got ? koItem(x.id) : '???'} <span className={'tdx-tier t' + x.tier}>{TIER_KO[x.tier]}</span></b><span className="tdx-otext">{got ? <Rich t={x.text} g="td" /> : shut ? lockText(x.lock!) : x.key ? '어떤 만남에서만 얻을 수 있어요.' : '아직 찾지 못했어요.'}</span></span></div>; })}</div>
      <div className="col" style={{ gap: 3 }}>{SETS.map(s => <span key={s.id} className="tdx-otext"><b>{s.ko}</b> {s.steps.map((x, i) => <span key={i}>{i ? ' · ' : ''}<Rich t={`${x.need}개: ${x.text}`} g="td" /></span>)}</span>)}</div></>
      : tab === 'event' ? <div className="tdx-dex">{EVENTS.map(e => { const got = evs.has(e.id); return <div key={e.id} className={'tdx-dexrow' + (got ? '' : ' no')}><span className="tdx-relic t1">{got ? (MONS[e.pic] || MID_BOSSES.includes(e.pic) ? <MonPic sp={e.pic} size={30} /> : <ItemIcon id={e.pic} size={28} />) : <span className="tdx-q">?</span>}</span><span className="col" style={{ gap: 0, minWidth: 0 }}><b>{got ? e.ko : '???'}</b><span className="tdx-otext">{got ? <Rich t={e.text} g="td" /> : '아직 만나지 못했어요.'}</span></span></div>; })}</div>
      : <div className="col" style={{ gap: 10 }}><div className="tdx-dex">{[...MID_BOSSES, ...FINAL_BOSSES, HIDDEN_BOSS].map(b => { const got = boss.has(b); return <div key={b} className={'tdx-dexrow' + (got ? '' : ' no')}><span className="tdx-relic t3">{got ? <MonPic sp={b} size={34} /> : <span className="tdx-q">?</span>}</span><span className="col" style={{ gap: 0 }}><b>{got ? koSpecies(b) : '???'}</b><span className="tdx-otext">{MID_BOSSES.includes(b) ? '2층의 끝' : b === HIDDEN_BOSS ? '숨은 층의 끝' : '3층의 끝'}{got ? ' · 막아 냈다' : ''}</span></span></div>; })}</div>
        <div className="tdx-dex">{[...FINAL_BOSSES, HIDDEN_BOSS].map(b => { const e = ENDINGS[b]!, got = ends.has(b); return <div key={b} className={'tdx-dexrow' + (got ? '' : ' no')}><span className="col" style={{ gap: 0 }}><b>결말 · {got ? e.ko : '???'}</b><span className="tdx-otext">{got ? e.text : '아직 보지 못했어요.'}</span></span></div>; })}</div></div>}
  </div></Modal>;
}
void drawOffer; void ballCost;
