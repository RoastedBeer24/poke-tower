// 시공의 미궁 · 둘이서 (ui/multi/maze.ts): both choose their Pokemon, the room's host the difficulty; then the run on both screens. Each player is paid on their own save.
import { useEffect, useRef, useState } from 'react';
import { useApp, go } from '../store';
import { music, sfx } from '../audio';
import { HowTo, markHowTo, seenHowTo } from '../components/bits';
import { Kbd } from '../components/Kbd';
import { InviteFriends } from '../components/InviteFriends';
import { useMeta } from '../components/games/frame';
import { MazePlay } from '../components/maze/Play';
import { monPic } from '../components/maze/parts';
import { koSpecies } from '../../game/dex';
import { STEPS, type Run } from '../../game/games/maze/run';
import { gameId, MAZE_KO, mazeOf, type Ed } from '../../game/games/maze/edition';
import { heroLine } from '../../game/games/maze/boons';
import { Solo, type Drive } from '../../game/games/maze/net';
import { leaveMaze, link, roomOf, watchMate } from '../multi/maze';
import { AscPick, enterMaze, HeroPick, MazeResult, settleMaze, useMaze } from './Maze';

export function MazeRoomScreen({ ed = 1 }: { ed?: Ed }) {
  useMaze(ed); const id = gameId(ed), mazeRoom = roomOf(ed);
  const me = useApp(s => s.account)?.username ?? '', meta = useMeta(), code = mazeRoom.use(s => s.code), st = mazeRoom.use(s => s.state), members = mazeRoom.use(s => s.members), connected = mazeRoom.use(s => s.connected), host = mazeRoom.use(s => s.host);
  const [how, setHow] = useState(() => !seenHowTo(id)), [over, setOver] = useState<{ r: Run; i: number; paid: number; best: boolean } | null>(null), [, tick] = useState(0), paid = useRef(0), begun = useRef('');
  useEffect(() => { if (!code && !link.drive) go('lobby'); }, [code]); useEffect(() => { const t = setInterval(() => { const l = mazeRoom.get(); watchMate(l.connected && l.members.includes(link.mate)); tick(n => n + 1); }, 250); return () => clearInterval(t); }, []);
  const d: Drive | null = link.match ? link.drive : null, solo = d instanceof Solo, live = !!d && (solo || !!st && st.phase === 'play' || !!over || d.r?.state !== undefined && d.r.state !== 'room');
  useEffect(() => { if (!live) music('town'); }, [live]);
  useEffect(() => { if (d && link.match && begun.current !== link.match) { begun.current = link.match; paid.current = 0; setOver(null); if (st) enterMaze({ id: st.seed }, st.lines[me] ?? d.r?.ps[d.me]?.line ?? 'bulbasaur'); } }, [d, st, me]);
  const leave = () => { leaveMaze(ed); music('town'); go('lobby'); }, name = (p: string) => (p === me ? `${st?.names[p] ?? p} (나)` : st?.names[p] ?? p);
  if (d && live) {
    if (d.g && !solo) (d as Drive).lag = !!link.mate && (!connected || !members.includes(link.mate)); const mate = link.mate ? st?.names[link.mate] ?? link.mate : '친구', names = d.me ? [mate, '나'] : ['나', mate];
    const shut = () => { mazeRoom.send({ t: 'mz-over', m: link.match }); link.match = ''; link.drive = null; setOver(null); };
    return <MazePlay key={`${link.match}:${d.me}`} drive={d} names={names} quitText={link.mate ? '그만두면 방에서 나가고, 친구는 혼자서 계속해요.' : '여기서 그만두면 이 도전은 끝나요.'} onQuit={leave}
      onEvents={l => { const was = mazeOf(meta).best ?? 0, r = d.r; if (l.some(e => e.k === 'moved' && e.m.endless)) setOver(null); for (const e of l) if (e.k === 'cleared') paid.current += e.pay; if (settleMaze(l, r, Math.min(d.me, r.ps.length - 1))) setTimeout(() => setOver({ r: structuredClone(d.r), i: d.me, paid: paid.current, best: d.r.zone * STEPS + d.r.step + 1 > was }), 1500); }}>
      {over && <MazeResult r={over.r} i={over.i} paid={over.paid} best={over.best}>{over.r.state === 'won' && d.me === 0 && d.r.state === 'won' && <button className="btn primary" title="시공의 끝 너머로 둘이 함께 계속 나아가요." onClick={() => { d.ask({ k: 'deeper' }); setOver(null); }}>끝없는 미궁으로</button>}{code && <button className="btn primary" onClick={shut}>방으로 돌아가기</button>}<button className="btn" onClick={leave}>나가기</button></MazeResult>}
    </MazePlay>;
  }
  if (!code) return null;
  const mine = st?.lines[me] ?? 'bulbasaur', tops = Math.max(0, ...(st?.players ?? []).map(p => st!.tops[p] ?? 0)), full = !!st && st.players.length === 2 && st.players.every(p => p === me || members.includes(p));
  return (
    <div className="col" style={{ gap: 12, maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>{ed === 2 ? '🌌' : '🌀'} {MAZE_KO[ed]} · 둘이서</h1><div className="row"><span className="chip">방 코드 {code}</span><InviteFriends code={code} kind={id} /><button className="btn small" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={leave}><Kbd k="Esc" />나가기</button></div></div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      {st && <div className="box row" style={{ gap: 18, flexWrap: 'wrap' }}>{st.players.map(p => <div key={p} className="row" style={{ gap: 8 }}><img src={monPic(heroLine(st.lines[p] ?? '').id)} alt="" className="px" width={44} /><div><b>{name(p)}</b><p style={{ fontSize: 13 }}>{koSpecies(heroLine(st.lines[p] ?? '').id)}{p !== me && !members.includes(p) ? ' · 연결 끊김' : ''}</p></div></div>)}{st.players.length < 2 && <span className="muted">친구를 기다리는 중… 「친구 초대」로 불러 보세요.</span>}</div>}
      {st && !st.players.includes(me) && <div className="box"><p>{st.phase === 'play' ? '이미 미궁에 들어간 방이에요.' : '두 자리가 모두 찼어요.'}</p></div>}
      {st?.players.includes(me) && <><HeroPick meta={meta} pick={mine} onPick={id => mazeRoom.send({ t: 'mz-line', line: id })} />
        <div className="box spread" style={{ flexWrap: 'wrap', gap: 10 }}><AscPick asc={st.asc} top={a => a <= tops} off={!host} set={n => mazeRoom.send({ t: 'mz-asc', n })} />
          {host ? <button className="btn primary" disabled={!full} onClick={() => { sfx('confirm'); mazeRoom.send({ t: 'mz-start' }); }}>{full ? '함께 들어가기' : '친구가 들어오면 시작할 수 있어요'}</button> : <p className="muted">방장이 시작하기를 기다리는 중…</p>}</div></>}
      {how && <HowTo id={id} title={MAZE_KO[ed]} onClose={() => { setHow(false); markHowTo(id); }} />}
    </div>
  );
}
