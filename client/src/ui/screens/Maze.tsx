// 시공의 미궁 (owner's call, 2026-12: 실시간 던전 로그라이트, drawn rooms, free movement; opened from the 게임기): choose a Pokemon and a difficulty, play alone, see how it went. Rules game/games/maze, the room on screen components/maze/Play.tsx,
// two players MazeRoom.tsx. The run is kept on the device at every room and choice (`pt:maze:<account>:<slot>`), paid room by room.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { go, toast, useApp, getState } from '../store';
import { updateSlot } from '../save';
import { jingle, music, sfx } from '../audio';
import { checkAchievementsNow } from '../handoff';
import { HowTo, markHowTo, seenHowTo } from '../components/bits';
import { Kbd } from '../components/Kbd';
import { BgmButton } from '../components/BgmPicker';
import { payRound, useMeta } from '../components/games/frame';
import { MazePlay } from '../components/maze/Play';
import { BuildSheet, clock, monPic, moveExtra, moveLine, TypeTag } from '../components/maze/parts';
import { createMaze } from '../components/maze/open';
import { startPlay } from '../../game/games/common';
import { noteStat } from '../../game/stats';
import { HEROES, heroLine, lineOf, lineOk } from '../../game/games/maze/boons';
import { mmove } from '../../game/games/maze/moves';
import { RUN_ZONES } from '../../game/games/maze/foes';
import { Solo } from '../../game/games/maze/net';
import type { SEvent } from '../../game/games/maze/session';
import { ascOpen, cleanRun, finalIn, HP, MAX_ASC, newRun, noteRoom, noteWin, openHeroes, STEPS, type Run } from '../../game/games/maze/run';
import { eul, iga } from '../../game/battle/josa';
import { koMove, koSpecies, species } from '../../game/dex';
import type { Meta } from '../../game/types';
import './legend.css';
import './maze.css';
import { askYes } from '../ask';

const read = (key: string): Run | null => { try { const r = cleanRun(JSON.parse(localStorage.getItem(key) ?? 'null')); return r?.state === 'room' && r.ps.length === 1 ? r : null; } catch { return null; } };
const keep = (key: string, r: Run | null) => { try { if (r) localStorage.setItem(key, JSON.stringify(r)); else localStorage.removeItem(key); } catch { /* full or private */ } };
/** What the rooms won have paid and noted; true when the run is over. */
export function settleMaze(l: SEvent[], r: Run, i: number): boolean {
  const won = l.some(e => e.k === 'moved' && e.m.won), lost = l.some(e => e.k === 'lost');
  for (const e of l) if (e.k === 'cleared') { if (e.pay) payRound('maze', e.pay, won); updateSlot(s => noteRoom(s.meta, r, i, e.kills)); }
  if (won) { updateSlot(s => { noteWin(s.meta, r, i); if (r.ps.length > 1) noteStat(s.meta, 'maze:duo'); if (r.asc === MAX_ASC) noteStat(s.meta, 'maze:top'); }); jingle('bw/victory_trainer'); } if (lost) music(''); if (l.some(e => e.k === 'cleared') || won) checkAchievementsNow(); return won || lost;
}
export const placeKo = (n: number) => (n ? `${Math.min(RUN_ZONES, Math.floor((n - 1) / STEPS) + 1)}번째 구역 ${((n - 1) % STEPS) + 1}번째 방` : '');

/** `pick` = a hero and its starting moves in one word (`riolu:2`). */
export function HeroPick({ meta, pick, onPick }: { meta: Meta; pick: string; onPick: (id: string) => void }) {
  const open = new Set(openHeroes(meta).map(h => h.id)), L = heroLine(pick), set = Math.min(lineOf(pick)[1], L.sets.length - 1);
  return <div className="box col" style={{ gap: 8 }}><h3>누구로 들어갈까요?</h3>
    <div className="mz-heroes">{HEROES.map(h => { const on = open.has(h.id), won = meta.maze?.heroes?.includes(h.id); return <button key={h.id} className={(L.id === h.id ? 'on' : '') + (on ? '' : ' shut')} title={on ? h.ab : h.open?.ko} onClick={() => { if (!on) { sfx('error'); toast(`아직 열리지 않았어요: ${h.open?.ko}`); return; } sfx('select'); onPick(h.id); }}><img src={monPic(h.st[0]!)} alt="" /><b>{on ? koSpecies(h.st[0]!) : '???'}</b>{won && <em title="이 포켓몬으로 끝까지 통과했다">★</em>}{!on && <small>{h.open?.ko}</small>}</button>; })}</div>
    <div className="mz-hinfo"><div><b>{[...new Set(L.st)].map(koSpecies).join(' → ')}</b> {species(L.st[L.st.length - 1]!).types.map(t => <TypeTag key={t} t={t} />)}<p>HP {HP[0]} · {L.ab}</p></div>
      <div><div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 4 }} data-numkeys><small className="muted">시작 기술</small>{L.sets.map((q, n) => <button key={n} className={'btn small' + (set === n ? ' primary' : '')} onClick={() => { sfx('select'); onPick(n ? `${L.id}:${n}` : L.id); }}>{q.ko}</button>)}</div>
        {L.sets[set]!.m.map((id, k) => { const m = mmove(id); return m && <div key={id} className="mz-li"><TypeTag t={m.type} /><b>{koMove(id)}</b><span>{moveLine(m, k)}{moveExtra(m) ? ` · ${moveExtra(m)}` : ''}</span></div>; })}</div></div>
  </div>;
}
export function AscPick({ asc, top, set, off }: { asc: number; top: (a: number) => boolean; set: (a: number) => void; off?: boolean }) {
  return <div className="col" style={{ gap: 4 }}><div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><b>난이도</b>{Array.from({ length: MAX_ASC + 1 }, (_, a) => <button key={a} className={'btn small' + (asc === a ? ' primary' : '')} disabled={off || !top(a)} onClick={() => { sfx('select'); set(a); }}>{a || '기본'}</button>)}</div>
    <span className="muted" style={{ fontSize: 12 }}>{asc ? `적의 HP +${asc * 10}%, 피해 +${asc * 9}%, 공격이 더 잦아짐 · TP +${asc * 15}%` : '끝까지 통과할 때마다 한 단계 높은 난이도가 열려요.'}</span></div>;
}
export function MazeResult({ r, i, paid, best, children }: { r: Run; i: number; paid: number; best: boolean; children: React.ReactNode }) {
  const won = r.state === 'won', p = r.ps[i] ?? r.ps[0]!, fin = finalIn(r);
  return <div className="mz-win box col wide"><h2>{won ? '미궁을 빠져나왔다!' : '미궁이 닫혔다…'}</h2><p>{won ? `${fin ? `${iga(koSpecies(fin))} 물러나자 ` : ''}일그러진 시공이 잠잠해지고, 눈앞에 익숙한 하늘이 펼쳐졌다.` : fin ? `시공의 끝에서 ${eul(koSpecies(fin))} 넘지 못했다. 정신을 차려 보니 미궁 입구였다.` : `${placeKo(r.zone * STEPS + r.step + 1)}에서 쓰러졌다. 정신을 차려 보니 미궁 입구였다.`}{best && <b> 새 기록!</b>}</p>
    <div className="row lg-stats"><span>지나온 방 <b>{r.rooms}</b></span><span>쓰러뜨린 적 <b>{r.kills}</b></span><span>싸운 시간 <b>{clock(r.time)}</b></span><span>받은 TP <b>{paid.toLocaleString()}</b></span></div><BuildSheet p={p} /><div className="row" data-numkeys>{children}</div></div>;
}

export function MazeScreen() {
  const meta = useMeta(), key = useApp(s => `pt:maze:${s.account?.username ?? 'offline'}:${s.slot ?? 0}`), [saved, setSaved] = useState(() => read(key)), [drive, setDrive] = useState<Solo | null>(null), [over, setOver] = useState<{ best: boolean } | null>(null), [how, setHow] = useState(() => !seenHowTo('maze')), [busy, setBusy] = useState(false);
  const open = useMemo(() => openHeroes(meta), [meta]), [pick, setPick] = useState(() => (lineOk(meta.maze?.start) && open.some(h => h.id === lineOf(meta.maze!.start!)[0]) ? meta.maze!.start! : open[0]!.id)), [asc, setAsc] = useState(0), online = getState().account?.offline === false;
  useEffect(() => { if (!drive) music('town'); }, [drive]);
  const back = useCallback(() => { music('town'); go('lobby'); }, []);
  const start = (r: Run | null) => { sfx('confirm'); setOver(null); if (r) { setDrive(new Solo(r)); return; } keep(key, null); updateSlot(s => { startPlay(s.meta, 'maze'); const m = (s.meta.maze ??= {}); m.runs = (m.runs ?? 0) + 1; m.start = pick; }); setDrive(new Solo(newRun(1 + Math.floor(Math.random() * 2 ** 30), [pick], asc))); };
  const quit = () => { if (drive) { keep(key, drive.r.state === 'room' ? drive.r : null); } setDrive(null); setOver(null); setSaved(read(key)); };
  if (drive) return <MazePlay key={drive.r.id} drive={drive} quitText="그만두면 이 방의 처음부터 다시 이어 할 수 있어요." onQuit={quit} onRoom={() => { if (drive.r.state === 'room') keep(key, drive.r); }}
    onEvents={l => { const was = meta.maze?.best ?? 0; if (settleMaze(l, drive.r, 0)) { keep(key, null); setTimeout(() => setOver({ best: drive.r.zone * STEPS + drive.r.step + 1 > was }), 1500); } else if (l.some(e => e.k === 'cleared')) keep(key, drive.r); }}>
    {over && <MazeResult r={drive.r} i={0} paid={drive.r.paid} best={over.best}><button className="btn primary" onClick={() => start(null)}>다시 들어가기</button><button className="btn" onClick={quit}>처음 화면으로</button></MazeResult>}
  </MazePlay>;
  const m = meta.maze ?? {};
  return (
    <div className="col" style={{ gap: 12, maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>🌀 시공의 미궁</h1><div className="row"><BgmButton /><button className="btn" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={back}><Kbd k="Esc" />돌아가기</button></div></div>
      <div className="box mz-intro"><p>들어갈 때마다 모습이 바뀌는 미궁을 포켓몬이 되어 직접 달리는 실시간 로그라이트예요. 방을 정리하고, 문에 걸린 보상을 보고 길을 고르고, 주얼을 모아 나만의 힘을 만들어 네 구역을 빠져나가세요.</p>
        <p className="muted">{m.runs ? `들어간 횟수 ${m.runs}번 · 통과 ${m.clears ?? 0}번 · 최고 기록 ${m.clears ? '끝까지 통과' : (m.best ?? 0) > RUN_ZONES * STEPS ? '시공의 끝' : placeKo(m.best ?? 0) || '아직 없음'} · 쓰러뜨린 적 ${(m.kills ?? 0).toLocaleString()}마리` : '첫 도전이에요. 능력치가 영구히 오르는 일은 없고, 새 포켓몬과 난이도만 열려요.'}</p></div>
      {saved && <div className="box spread"><div className="row" style={{ gap: 10 }}><img src={monPic(saved.ps[0]!.sp)} alt="" className="px" width={48} /><div><b>진행 중인 미궁이 있어요</b><p style={{ fontSize: 13 }}>{koSpecies(saved.ps[0]!.sp)} · {placeKo(saved.zone * STEPS + saved.step + 1)}{saved.asc ? ` · 난이도 ${saved.asc}` : ''} · HP {Math.ceil(saved.ps[0]!.hp)}/{saved.ps[0]!.max}</p></div></div><button className="btn primary" onClick={() => start(saved)}>이어 하기</button></div>}
      <HeroPick meta={meta} pick={pick} onPick={setPick} />
      <div className="box spread" style={{ flexWrap: 'wrap', gap: 10 }}><AscPick asc={asc} top={a => ascOpen(meta, a)} set={setAsc} />
        <div className="row"><button className={'btn' + (saved ? '' : ' primary')} onClick={async () => { if (!saved || (await askYes('진행 중인 미궁을 버리고 새로 시작할까요?'))) start(null); }}>{saved ? '새로 시작' : '들어가기'}</button>{online && <button className="btn" disabled={busy} onClick={() => { setBusy(true); void createMaze().finally(() => setBusy(false)); }}>친구와 함께</button>}</div></div>
      {how && <HowTo id="maze" title="시공의 미궁" onClose={() => { setHow(false); markHowTo('maze'); }} />}
    </div>
  );
}
