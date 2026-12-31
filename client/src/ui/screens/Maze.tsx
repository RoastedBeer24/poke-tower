// 시공의 미궁 (owner's call, 2026-12: 실시간 던전 로그라이트, drawn rooms, free movement; opened from the 게임기): choose a Pokemon and a difficulty, play alone, see how it went. Rules game/games/maze, the room on screen components/maze/Play.tsx,
// two players MazeRoom.tsx. The run is kept on the device at every room and choice (`pt:maze:<account>:<slot>`), paid room by room.
import { Rich, GIcon } from '../components/RichText';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { go, toast, useApp, getState } from '../store';
import { updateSlot } from '../save';
import { jingle, music, sfx } from '../audio';
import { checkAchievementsNow } from '../handoff';
import { HowTo, ItemIcon, markHowTo, Modal, seenHowTo } from '../components/bits';
import { Kbd } from '../components/Kbd';
import { BgmButton } from '../components/BgmPicker';
import { payRound, useMeta } from '../components/games/frame';
import { MazePlay } from '../components/maze/Play';
import { BuildSheet, clock, monPic, moveExtra, moveLine, TypeTag } from '../components/maze/parts';
import { createMaze } from '../components/maze/open';
import { startPlay } from '../../game/games/common';
import { noteStat } from '../../game/stats';
import { HEROES, heroLine, lineOf, lineOk } from '../../game/games/maze/boons';
import { EASE_KO, guideOf, REACH_KO, STYLE_KO } from '../../game/games/maze/guide';
import { mmove } from '../../game/games/maze/moves';
import { DEFS, RUN_ZONES, ZONES } from '../../game/games/maze/foes';
import { BOONS, FUSIONS, ITEMS, RARES, GEM } from '../../game/games/maze/boons';
import { Solo } from '../../game/games/maze/net';
import type { SEvent } from '../../game/games/maze/session';
import { FULL, heroRec, noteStart, type HeroShown } from '../../game/games/maze/records';
import { ascOpen, cleanRun, depthOf, dexAll, EVENTS, finalIn, HP, MAX_ASC, newRun, noteDex, noteRoom, noteWin, openHeroes, STEPS, type Run } from '../../game/games/maze/run';
import { eul, iga } from '../../game/battle/josa';
import { koItem, koMove, koSpecies, species } from '../../game/dex';
import type { Meta } from '../../game/types';
import { gameId, MAZE_KO, mazeOf, setEdition, type Ed } from '../../game/games/maze/edition';
import './legend.css';
import './maze.css';
import { askYes } from '../ask';

const read = (key: string): Run | null => { try { const r = cleanRun(JSON.parse(localStorage.getItem(key) ?? 'null')); return r?.state === 'room' && r.ps.length === 1 ? r : null; } catch { return null; } };
const keep = (key: string, r: Run | null) => { try { if (r) localStorage.setItem(key, JSON.stringify(r)); else localStorage.removeItem(key); } catch { /* full or private */ } };
/** What the rooms won have paid and noted; true when the run is over. */
export function settleMaze(l: SEvent[], r: Run, i: number): boolean {
  const won = l.some(e => e.k === 'moved' && e.m.won), lost = l.some(e => e.k === 'lost');
  for (const e of l) if (e.k === 'cleared') { if (e.pay) payRound(gameId(), e.pay, won); updateSlot(s => noteRoom(s.meta, r, i, e.kills)); }
  if (l.some(e => e.k === 'moved') || won || lost) updateSlot(s => noteDex(s.meta, r, i));
  if (won) { updateSlot(s => { if (!noteWin(s.meta, r, i)) return; if (r.ps.length > 1) noteStat(s.meta, `${gameId()}:duo`); if (r.asc === MAX_ASC) noteStat(s.meta, `${gameId()}:top`); }); jingle('bw/victory_trainer'); } if (lost) music(''); if (l.some(e => e.k === 'cleared') || won) checkAchievementsNow(); return won || lost;
}
/** A run entered: counted once, for this player's own hero (a run begun anew after a reload keeps its id). */
export const enterMaze = (r: { id: number }, line: string) => updateSlot(s => { if (noteStart(s.meta, r.id, line)) startPlay(s.meta, gameId()); });
/** 숙련 기록 in words: how far, how hard, how fast. */
const reachKo = (q: HeroShown) => (q.wins ? '끝까지 통과' : q.room >= FULL ? '시공의 끝' : placeKo(q.room) || '첫 방');
const ascKo = (top: number) => (top ? (top > 1 ? `난이도 ${top - 1}` : '기본 난이도') : '-');
function HeroNote({ meta, id }: { meta: Meta; id: string }) {
  const q = heroRec(meta, id); if (!q.runs && !q.room) return <p className="mz-hrec muted">숙련 기록: 아직 이 포켓몬으로 들어간 적이 없어요.</p>;
  const l = [`들어간 횟수 ${q.runs}번`, `통과 ${q.wins}번${q.duo ? ` (둘이서 ${q.duo}번)` : ''}`, `최고 기록 ${reachKo(q)}`, ...(q.top ? [`통과한 가장 높은 난이도 ${q.top > 1 ? q.top - 1 : '기본'}`] : []), ...(q.t ? [`가장 빠른 통과 ${clock(q.t)}`] : []), ...(q.fin.length ? [`이긴 최종 보스 ${q.fin.length}마리`] : []), ...(q.deep ? [`끝없는 미궁 ${q.deep}번째 방`] : [])];
  return <p className="mz-hrec"><b>숙련 기록</b> {l.join(' · ')}</p>;
}
/** 미궁 도감's page of what has been done with each Pokemon. */
function HeroPage({ meta }: { meta: Meta }) {
  const open = new Set(openHeroes(meta).map(h => h.id));
  return <><p className="muted" style={{ fontSize: 13 }}>포켓몬마다 따로 남는 기록이에요. 능력치가 오르지는 않아요. 시간은 방에서 싸운 시간만 재고, 별은 끝까지 통과한 포켓몬이에요.</p>
    <div className="mz-htw"><table className="mz-ht"><thead><tr><th>포켓몬</th><th>들어감</th><th>통과</th><th>최고 기록</th><th>통과한 난이도</th><th>가장 빠른 통과</th><th>끝없는 미궁</th><th>이긴 최종 보스</th></tr></thead>
      <tbody>{HEROES.map(h => { const q = heroRec(meta, h.id), on = open.has(h.id) || q.runs > 0; return <tr key={h.id} className={q.runs || q.room ? '' : 'off'}><th><div><img src={monPic(h.st[0]!)} alt="" className={on ? '' : 'shut'} /><span>{on ? koSpecies(h.st[0]!) : '???'}{q.wins > 0 && <em> ★</em>}</span></div></th><td data-l="들어감">{q.runs ? `${q.runs}번` : '-'}</td><td data-l="통과">{q.wins ? `${q.wins}번` : '-'}{q.duo > 0 && <small>둘이서 {q.duo}번</small>}</td><td data-l="최고 기록">{q.runs || q.room ? reachKo(q) : '-'}</td><td data-l="통과한 난이도">{ascKo(q.top)}</td><td data-l="가장 빠른 통과">{q.t ? clock(q.t) : '-'}</td><td data-l="끝없는 미궁">{q.deep ? `${q.deep}번째 방` : '-'}</td>
        <td data-l="이긴 최종 보스">{q.fin.length ? <span className="mz-hfin" title={q.fin.map(koSpecies).join(', ')}>{q.fin.slice(-6).map(id => <img key={id} src={monPic(id)} alt={koSpecies(id)} onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />)}<b>{q.fin.length}마리</b></span> : '-'}</td></tr>; })}</tbody></table></div></>;
}
export const placeKo = (n: number) => (n ? `${Math.min(RUN_ZONES, Math.floor((n - 1) / STEPS) + 1)}번째 구역 ${((n - 1) % STEPS) + 1}번째 방` : '');

/** `pick` = a hero and its starting moves in one word (`riolu:2`). */
export function HeroPick({ meta, pick, onPick }: { meta: Meta; pick: string; onPick: (id: string) => void }) {
  const open = new Set(openHeroes(meta).map(h => h.id)), L = heroLine(pick), set = Math.min(lineOf(pick)[1], L.sets.length - 1), G = guideOf(pick);
  return <div className="box col" style={{ gap: 8 }}><h3>누구로 들어갈까요?</h3>
    <div className="mz-heroes">{HEROES.map(h => { const on = open.has(h.id), won = mazeOf(meta).heroes?.includes(h.id), q = heroRec(meta, h.id); return <button key={h.id} className={(L.id === h.id ? 'on' : '') + (on ? '' : ' shut')} title={on ? h.ab : h.open?.ko} onClick={() => { if (!on) { sfx('error'); toast(`아직 열리지 않았어요: ${h.open?.ko}`); return; } sfx('select'); onPick(h.id); }}><img src={monPic(h.st[0]!)} alt="" /><b>{on ? koSpecies(h.st[0]!) : '???'}</b>{won && <em title="이 포켓몬으로 끝까지 통과했다">★</em>}{!on ? <small>{h.open?.ko}</small> : q.runs > 0 && <small className="mz-hn">{q.wins ? `${q.wins}승 / ${q.runs}번` : `${q.runs}번 도전`}</small>}</button>; })}</div>
    <div className="mz-hinfo"><div><b>{[...new Set(L.st)].map(koSpecies).join(' → ')}</b> {species(L.st[L.st.length - 1]!).types.map(t => <TypeTag key={t} t={t} />)}<p>HP {HP[0]} · <Rich t={L.ab} g="mz" /></p></div>
      <div><div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 4 }} data-numkeys><small className="muted">시작 기술</small>{L.sets.map((q, n) => <button key={n} className={'btn small' + (set === n ? ' primary' : '')} onClick={() => { sfx('select'); onPick(n ? `${L.id}:${n}` : L.id); }}>{q.ko}<em className={'mz-ease e' + guideOf(n ? `${L.id}:${n}` : L.id).ease}>{EASE_KO[guideOf(n ? `${L.id}:${n}` : L.id).ease]}</em></button>)}</div>
        <p className="mz-guide"><b>{REACH_KO[G.reach]}</b><b>{STYLE_KO[G.style][0]}</b>{STYLE_KO[G.style][1]}</p>
        {L.sets[set]!.m.map((id, k) => { const m = mmove(id); return m && <div key={id} className="mz-li"><TypeTag t={m.type} /><b>{koMove(id)}</b><span><Rich t={moveLine(m, k)} g="mz" />{moveExtra(m) ? ` · ${moveExtra(m)}` : ''}</span></div>; })}</div></div>
    <HeroNote meta={meta} id={L.id} />
  </div>;
}
export function AscPick({ asc, top, set, off }: { asc: number; top: (a: number) => boolean; set: (a: number) => void; off?: boolean }) {
  return <div className="col" style={{ gap: 4 }}><div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><b>난이도</b>{Array.from({ length: MAX_ASC + 1 }, (_, a) => <button key={a} className={'btn small' + (asc === a ? ' primary' : '')} disabled={off || !top(a)} onClick={() => { sfx('select'); set(a); }}>{a || '기본'}</button>)}</div>
    <span className="muted" style={{ fontSize: 12 }}>{asc ? `적의 HP +${asc * 10}%, 피해 +${asc * 9}%, 공격이 더 잦아짐 · TP +${asc * 15}%` : '끝까지 통과할 때마다 한 단계 높은 난이도가 열려요.'}</span></div>;
}
export function MazeResult({ r, i, paid, best, children }: { r: Run; i: number; paid: number; best: boolean; children: React.ReactNode }) {
  const won = r.state === 'won', p = r.ps[i] ?? r.ps[0]!, fin = finalIn(r), deep = depthOf(r), zones = [...(r.far ? r.path.slice(0, -1) : r.path), ...(r.far ?? [])].map(z => ZONES[z]?.ko).filter(Boolean), gems = Object.keys(p.gems).length;
  return <div className="mz-win box col wide"><h2>{deep ? '끝없는 미궁에서 돌아왔다' : won ? '미궁을 빠져나왔다!' : '미궁이 닫혔다…'}</h2><p>{deep ? `시공의 끝 너머 ${deep}번째 방에서 쓰러졌다. 그래도 미궁은 이미 넘어선 뒤다.` : won ? `${fin ? `${iga(koSpecies(fin))} 물러나자 ` : ''}일그러진 시공이 잠잠해지고, 눈앞에 익숙한 하늘이 펼쳐졌다.` : fin ? `시공의 끝에서 ${eul(koSpecies(fin))} 넘지 못했다. 정신을 차려 보니 미궁 입구였다.` : `${placeKo(r.zone * STEPS + r.step + 1)}에서 쓰러졌다. 정신을 차려 보니 미궁 입구였다.`}{best && <b> 새 기록!</b>}</p>
    <div className="row lg-stats"><span>지나온 방 <b>{r.rooms}</b></span><span>쓰러뜨린 적 <b>{r.kills}</b></span><span>받은 피해 <b>{(p.took ?? 0).toLocaleString()}</b></span><span>싸운 시간 <b>{clock(r.time)}</b></span><span>받은 TP <b>{paid.toLocaleString()}</b></span>{deep > 0 && <span>끝없는 미궁 <b>{deep}번째 방</b></span>}</div>
    <p className="muted" style={{ fontSize: 13 }}>지나온 구역: {zones.join(' → ')}{fin ? ` → 시공의 끝 (${koSpecies(fin)})` : ''}{deep ? ' (네 번째 구역 뒤부터가 끝없는 미궁)' : ''}{r.asc ? ` · 난이도 ${r.asc}` : ''} · 주얼 {gems}개{p.fus.length ? ` · 합체 ${p.fus.length}개` : ''}{p.rare ? ` · 희귀 주얼 「${RARES[p.rare]?.ko}」` : ''} · 도구 {p.items.filter(x => ITEMS[x]).length}개</p>
    <BuildSheet p={p} /><div className="row" data-numkeys style={{ flexWrap: 'wrap' }}>{children}</div></div>;
}
/** 미궁 도감: what has been met in the maze so far, by kind. Unmet things stay dark. */
export function MazeDex({ meta, onClose }: { meta: Meta; onClose: () => void }) {
  const A = useMemo(dexAll, []), have = new Set(mazeOf(meta).dex ?? []), fin = mazeOf(meta).finals ?? [], [tab, setTab] = useState<'f' | 'b' | 'g' | 'i' | 'e' | 'h'>('f');
  const n = (k: keyof typeof A) => A[k].filter(id => have.has(`${k}:${id}`)).length, all = (Object.keys(A) as (keyof typeof A)[]).reduce((t, k) => t + A[k].length, 0), got = (Object.keys(A) as (keyof typeof A)[]).reduce((t, k) => t + n(k), 0);
  const mon = (k: 'f' | 'b', id: string) => { const on = have.has(`${k}:${id}`); return <div key={id} className={'mz-dx' + (on ? '' : ' off')} title={on ? (DEFS[id]?.title ?? koSpecies(id)) : '아직 만나지 못했다'}><img src={monPic(id)} alt="" /><small>{on ? koSpecies(id) : '???'}</small></div>; };
  const row = (key: string, on: boolean, name: string, desc: string, pic: React.ReactNode) => <div key={key} className={'mz-li mz-dxl' + (on ? '' : ' off')}>{pic}<b>{on ? name : '???'}</b><span>{on ? <Rich t={desc} g="mz" /> : '아직 만나지 못했다'}</span></div>;
  return <Modal title="📖 미궁 도감" className="wide" onClose={onClose}><div className="col" style={{ gap: 10 }}><p className="muted">미궁에서 만난 것 {got + fin.length}가지 · {Math.floor((got / all) * 100)}%. 적은 쓰러뜨리면, 주얼과 도구는 지니면, 만남은 답하면 채워져요.</p>
    <div className="row" data-numkeys style={{ gap: 6, flexWrap: 'wrap' }}>{([['f', `적 ${n('f')}/${A.f.length}`], ['b', `우두머리 ${n('b')}/${A.b.length} · 최종 보스 ${fin.length}`], ['g', `주얼 ${n('g') + n('u') + n('r')}/${A.g.length + A.u.length + A.r.length}`], ['i', `도구 ${n('i')}/${A.i.length}`], ['e', `만남 ${n('e')}/${A.e.length}`], ['h', `숙련 기록 ${HEROES.filter(h => heroRec(meta, h.id).wins).length}/${HEROES.length}`]] as const).map(([k, ko]) => <button key={k} className={'btn small' + (tab === k ? ' primary' : '')} onClick={() => { sfx('select'); setTab(k); }}>{ko}</button>)}</div>
    {tab === 'f' && ZONES.map(z => <div key={z.id}><h4>{z.ko}</h4><div className="mz-dxg">{z.foes.map(id => mon('f', id))}</div></div>)}
    {tab === 'b' && <>{ZONES.map(z => <div key={z.id}><h4>{z.ko}</h4><div className="mz-dxg">{z.bosses.map(id => mon('b', id))}</div></div>)}<div><h4>시공의 끝에서 이긴 최종 보스</h4><div className="mz-dxg">{fin.length ? fin.map(id => <div key={id} className="mz-dx"><img src={monPic(id)} alt="" onError={e => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }} /><small>{koSpecies(id)}</small></div>) : <span className="muted">아직 없어요.</span>}</div></div></>}
    {tab === 'g' && <><h4>희귀 주얼</h4>{A.r.map(id => row(id, have.has('r:' + id), RARES[id]!.ko, RARES[id]!.desc, <GIcon id="cat_rare" size={22} />))}<h4>합체</h4>{A.u.map(id => row(id, have.has('u:' + id), FUSIONS[id]!.ko, FUSIONS[id]!.desc, <GIcon id="cat_fusion" size={22} />))}<h4>주얼</h4>{A.g.map(id => row(id, have.has('g:' + id), BOONS[id]!.ko, BOONS[id]!.desc(1), <TypeTag t={GEM[BOONS[id]!.type].type} />))}</>}
    {tab === 'i' && A.i.map(id => row(id, have.has('i:' + id), koItem(id), ITEMS[id]!.ko, <ItemIcon id={id} size={22} />))}
    {tab === 'h' && <HeroPage meta={meta} />}
    {tab === 'e' && A.e.map(id => row(id, have.has('e:' + id), EVENTS[id]!.title, EVENTS[id]!.text, <ItemIcon id={EVENTS[id]!.icon} size={22} />))}
  </div></Modal>;
}

/** The two mazes are told apart by whoever is on the screen (edition.ts). */
export function useMaze(ed: Ed) { setEdition(ed); useEffect(() => { setEdition(ed); return () => setEdition(1); }, [ed]); }
export function MazeScreen({ ed = 1 }: { ed?: Ed }) {
  useMaze(ed); const id = gameId(ed), meta = useMeta(), key = useApp(s => `pt:${id}:${s.account?.username ?? 'offline'}:${s.slot ?? 0}`), [saved, setSaved] = useState(() => read(key)), [drive, setDrive] = useState<Solo | null>(null), [over, setOver] = useState<{ best: boolean } | null>(null), [how, setHow] = useState(() => !seenHowTo(id)), [busy, setBusy] = useState(false), [dex, setDex] = useState(false);
  const open = useMemo(() => openHeroes(meta), [meta]), [pick, setPick] = useState(() => (lineOk(mazeOf(meta).start) && open.some(h => h.id === lineOf(mazeOf(meta).start!)[0]) ? mazeOf(meta).start! : open[0]!.id)), [asc, setAsc] = useState(0), online = getState().account?.offline === false;
  useEffect(() => { if (!drive) music('town'); }, [drive]);
  const back = useCallback(() => { music('town'); go('lobby'); }, []);
  const start = (r: Run | null) => { sfx('confirm'); setOver(null); if (r) { setDrive(new Solo(r)); return; } keep(key, null); const n = newRun(1 + Math.floor(Math.random() * 2 ** 30), [pick], asc); enterMaze(n, pick); setDrive(new Solo(n)); };
  const quit = () => { if (drive) { keep(key, drive.r.state === 'room' ? drive.r : null); } setDrive(null); setOver(null); setSaved(read(key)); };
  if (drive) return <MazePlay key={drive.r.id} drive={drive} quitText="그만두면 이 방의 처음부터 다시 이어 할 수 있어요." onQuit={quit} onRoom={() => { if (drive.r.state === 'room') keep(key, drive.r); }}
    onEvents={l => { const was = mazeOf(meta).best ?? 0; if (settleMaze(l, drive.r, 0)) { keep(key, null); setTimeout(() => setOver({ best: drive.r.zone * STEPS + drive.r.step + 1 > was }), 1500); } else if (l.some(e => e.k === 'cleared')) keep(key, drive.r); }}>
    {over && <MazeResult r={drive.r} i={0} paid={drive.r.paid} best={over.best}>{drive.r.state === 'won' && <button className="btn primary" title="시공의 끝 너머로 계속 나아가요. 쓰러질 때까지 이어지고, 여기까지 얻은 것은 그대로예요." onClick={() => { sfx('confirm'); drive.ask({ k: 'deeper' }); setOver(null); if (drive.r.state === 'room') keep(key, drive.r); }}>끝없는 미궁으로</button>}<button className={'btn' + (drive.r.state === 'won' ? '' : ' primary')} onClick={() => start(null)}>다시 들어가기</button><button className="btn" onClick={quit}>처음 화면으로</button></MazeResult>}
  </MazePlay>;
  const m = mazeOf(meta);
  return (
    <div className="col" style={{ gap: 12, maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>{ed === 2 ? '🌌' : '🌀'} {MAZE_KO[ed]}</h1><div className="row"><BgmButton /><button className="btn" onClick={() => setDex(true)}>📖 미궁 도감</button><button className="btn" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={back}><Kbd k="Esc" />돌아가기</button></div></div>
      <div className="box mz-intro">{ed === 2 && <p><b>모든 방과 포켓몬이 입체로 펼쳐지고, 기술이 원작에서 하던 대로 움직이는 새 미궁이에요.</b> 기록은 시공의 미궁과 따로 남아요.</p>}<p>들어갈 때마다 모습이 바뀌는 미궁을 포켓몬이 되어 직접 달리는 실시간 로그라이트예요. 방을 정리하고, 문에 걸린 보상을 보고 길을 고르고, 주얼을 모아 나만의 힘을 만들어 네 구역을 빠져나가세요.</p>
        <p className="muted">{m.runs ? `들어간 횟수 ${m.runs}번 · 통과 ${m.clears ?? 0}번 · 최고 기록 ${m.clears ? '끝까지 통과' : (m.best ?? 0) > RUN_ZONES * STEPS ? '시공의 끝' : placeKo(m.best ?? 0) || '아직 없음'} · 쓰러뜨린 적 ${(m.kills ?? 0).toLocaleString()}마리${m.deep ? ` · 끝없는 미궁 ${m.deep}번째 방` : ''}` : '첫 도전이에요. 능력치가 영구히 오르는 일은 없고, 새 포켓몬과 난이도만 열려요.'}</p></div>
      {saved && <div className="box spread"><div className="row" style={{ gap: 10 }}><img src={monPic(saved.ps[0]!.sp)} alt="" className="px" width={48} /><div><b>진행 중인 미궁이 있어요</b><p style={{ fontSize: 13 }}>{koSpecies(saved.ps[0]!.sp)} · {placeKo(saved.zone * STEPS + saved.step + 1)}{saved.asc ? ` · 난이도 ${saved.asc}` : ''} · HP {Math.ceil(saved.ps[0]!.hp)}/{saved.ps[0]!.max}</p></div></div><button className="btn primary" onClick={() => start(saved)}>이어 하기</button></div>}
      <HeroPick meta={meta} pick={pick} onPick={setPick} />
      <div className="box spread" style={{ flexWrap: 'wrap', gap: 10 }}><AscPick asc={asc} top={a => ascOpen(meta, a)} set={setAsc} />
        <div className="row"><button className={'btn' + (saved ? '' : ' primary')} onClick={async () => { if (!saved || (await askYes('진행 중인 미궁을 버리고 새로 시작할까요?'))) start(null); }}>{saved ? '새로 시작' : '들어가기'}</button>{online && <button className="btn" disabled={busy} onClick={() => { setBusy(true); void createMaze(ed).finally(() => setBusy(false)); }}>친구와 함께</button>}</div></div>
      {dex && <MazeDex meta={meta} onClose={() => setDex(false)} />}
      {how && <HowTo id={id} title={MAZE_KO[ed]} onClose={() => { setHow(false); markHowTo(id); }} />}
    </div>
  );
}
