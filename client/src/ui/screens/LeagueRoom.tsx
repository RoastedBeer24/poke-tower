// 포켓몬 퍼즐리그 · 친구와 대전 (ui/multi/pleague.ts): your board on the left, your friend's (as it is sent) on the right.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go } from '../store';
import { music } from '../audio';
import { Kbd } from '../components/Kbd';
import { HowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { Sprite } from '../components/Sprite';
import { monStatic } from '../assets';
import { statOf } from '../../game/stats';
import { newPl, sendTo, speedAt, tickPl, viewOf, type PlBoard, type PlEvent } from '../../game/games/pleague';
import { drawPl, foeCell, plCell, usePlInput } from '../components/games/plDraw';
import { PlBoardView, PlKeys, plSounds, popsOf, type Pop } from '../components/games/PuzzleLeague';
import { plBeep } from '../plSound';
import { isLeagueHost, leagueFoe, leagueSend, leaveLeagueRoom, sendBlocks, sendView, takeBlocks, useLeagueRoom } from '../multi/pleague';
import { askYes } from '../ask';

export function LeagueRoomScreen() {
  const me = useApp(s => s.account)?.username ?? '';
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null));
  const code = useLeagueRoom(s => s.code), st = useLeagueRoom(s => s.state), members = useLeagueRoom(s => s.members), connected = useLeagueRoom(s => s.connected);
  const [how, setHow] = useState(false), [hud, setHud] = useState({ count: 0, score: 0, inbox: 0 }), [pops, setPops] = useState<Pop[]>([]), [hop, setHop] = useState(0);
  const cvMe = useRef<HTMLCanvasElement>(null), cvFoe = useRef<HTMLCanvasElement>(null), board = useRef<PlBoard | null>(null), nid = useRef(0);
  const playing = st?.phase === 'play' && st.players.includes(me), match = st?.match ?? '';
  const foe = st?.players.find(p => p !== me), mon = (p?: string) => (p && st?.mons[p]) || 'pikachu';
  const input = usePlInput(playing, cvMe, () => board.current), cell = useMemo(() => plCell(true), []);

  useEffect(() => { if (playing) music('battle_rival'); else music('town'); }, [playing]);
  useEffect(() => {
    if (!playing || !st) return;
    const b = (board.current = newPl(st.seed, { speed: 480 }));
    let raf = 0, last = performance.now(), acc = 0, alive = true, count = 180, f = 0, sent = 0, told = false;
    const dpr = Math.min(2, window.devicePixelRatio || 1), g = cvMe.current!.getContext('2d')!, gf = cvFoe.current!.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); gf.setTransform(dpr, 0, 0, dpr, 0, 0);
    const step = () => {
      if (count > 0) { count--; if (count % 60 === 0) plBeep(count === 0); input.read(); return; }
      if (b.over) return;
      f++;
      b.speed = speedAt(480, f / 60);
      for (const x of takeBlocks()) sendTo(b, x);
      const ev: PlEvent[] = tickPl(b, input.read());
      plSounds(ev, true, mon(me), () => setHop(h => h + 1));
      const l = popsOf(ev, () => ++nid.current);
      if (l.length) { setPops(p => [...p, ...l].slice(-4)); setTimeout(() => setPops(p => p.filter(x => !l.includes(x))), 900); }
      if (b.out.length) sendBlocks(b.out);
      if (b.over && !told) { told = true; leagueSend({ t: 'pz-over', m: st.match }); }
    };
    // a hidden tab gets no animation frames: the match goes on by a timer (it is live)
    const run = (now: number) => {
      acc += Math.min(1500, now - last); last = now;
      while (acc >= 1000 / 60) { acc -= 1000 / 60; step(); }
      if (now - sent > 100) { sent = now; sendView(viewOf(b)); }
    };
    const timer = setInterval(() => { if (document.hidden) run(performance.now()); }, 200);
    const loop = (now: number) => {
      if (!alive) return;
      run(now);
      const v = viewOf(b), fv = leagueFoe();
      drawPl(g, v, cell, { frame: f, mon: monStatic(mon(foe)), dim: count > 0 });
      if (fv) drawPl(gf, fv, foeCell(cell), { frame: f, mon: monStatic(mon(me)), dim: count > 0 });
      setHud(h => { const n = { count: Math.ceil(count / 60), score: b.score, inbox: Math.ceil(v.inbox) }; return n.count === h.count && n.score === h.score && n.inbox === h.inbox ? h : n; });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); clearInterval(timer); };
  }, [playing, match]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!code) go('lobby'); }, [code]);
  if (!code) return null;
  const leave = () => { leaveLeagueRoom(); music('town'); go('lobby'); };
  const name = (id?: string) => (id ? st?.names[id] ?? id : '');
  const ready = !!st && st.players.length === 2 && st.players.every(p => members.includes(p));
  const seat = (p?: string) => <div className="col" style={{ alignItems: 'center', gap: 2 }}>{p && <Sprite species={mon(p)} size={72} />}<b>{p ? name(p) : '친구를 기다리는 중…'}{p === me ? ' (나)' : ''}</b><span className="muted" style={{ fontSize: 12 }}>{p ? `${st?.wins[p] ?? 0}승${members.includes(p) ? '' : ' · 연결 끊김'}` : ''}</span></div>;
  return (
    <div className="col" style={{ gap: 10, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>🧩 포켓몬 퍼즐리그 · 친구와 대전</h1>
        <div className="row">
          <span className="chip">방 코드 {code}</span>
          {!playing && <InviteFriends code={code} kind="pleague" />}
          <button className="btn small" onClick={() => setHow(true)}>❓ 설명</button>
          {playing ? <button className="btn small dark" onClick={async () => { if ((await askYes('기권할까요? 이 시합은 진 것으로 기록돼요.'))) leagueSend({ t: 'pz-quit', m: st!.match }); }}>기권하기</button> : <button className="btn" onClick={leave}><Kbd k="Esc" />나가기</button>}
        </div>
      </div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      {playing ? <div className="pl-match box">
        <PlBoardView cv={cvMe} cell={cell} pops={pops} />
        <div className="pl-mid"><div className="pl-mon" key={hop} data-hop={hop ? 1 : 0}><Sprite species={mon(me)} size={72} /></div><b>{name(me)}</b><span className="pl-num">{hud.count > 0 ? hud.count : 'VS'}</span><span>{hud.score.toLocaleString()}점</span><span className="muted" style={{ fontSize: 12 }}>{hud.inbox ? `방해 블록이 온다! (${hud.inbox}줄)` : ' '}</span><Sprite species={mon(foe)} size={72} /><b>{name(foe)}</b>
          <button className="btn small" onPointerDown={e => { e.preventDefault(); input.setRaise(true); }} onPointerUp={() => input.setRaise(false)} onPointerLeave={() => input.setRaise(false)}>▲ 줄 올리기</button></div>
        <PlBoardView cv={cvFoe} cell={foeCell(cell)} pops={[]} small />
      </div> : <div className="box row" style={{ gap: 40, justifyContent: 'center', padding: 24 }}>{seat(st?.players[0])}<b style={{ alignSelf: 'center' }}>VS</b>{seat(st?.players[1])}</div>}
      <PlKeys />
      {st?.phase === 'end' && <b style={{ textAlign: 'center' }}>{!st.winner ? '시합이 끝났어요.' : st.winner === me ? '이겼다!' : `${name(st.winner)}의 승리…`}{st.why === 'quit' ? ' (기권)' : st.why === 'drop' ? ' (연결이 끊김)' : ''}</b>}
      {st?.phase === 'play' && !playing && <p className="muted" style={{ textAlign: 'center' }}>두 사람이 겨루는 중이에요. 끝나면 결과가 나와요.</p>}
      {st && st.phase !== 'play' && (isLeagueHost()
        ? <button className="btn primary" data-numkeys disabled={!ready} style={{ alignSelf: 'center' }} onClick={() => leagueSend({ t: 'pz-start' })}>{ready ? (st.phase === 'end' ? '한 판 더' : '시합 시작') : '친구가 들어오면 시작할 수 있어요'}</button>
        : <p className="muted" style={{ textAlign: 'center' }}>{st.players.includes(me) ? '방장이 시합을 시작하기를 기다리는 중…' : '두 자리가 모두 찼어요.'}</p>)}
      {meta && <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>친구 대전 {statOf(meta, 'pleague:online')}판 {statOf(meta, 'pleague:online:win')}승 · TP는 걸지도 받지도 않아요.</span>}
      {how && <HowTo id="pleague" title="포켓몬 퍼즐리그" onClose={() => setHow(false)} />}
    </div>
  );
}
