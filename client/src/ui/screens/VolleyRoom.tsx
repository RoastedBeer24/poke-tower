// 피카츄 배구 · 친구와 대전 (ui/multi/volley.ts): the host is the left Pikachu, the friend the right one. The court is drawn
// with the solo game's sprites (Volley.tsx drawVolley); a demo plays behind it between matches.
import { useEffect, useRef, useState } from 'react';
import { useApp, go } from '../store';
import { music } from '../audio';
import { Kbd } from '../components/Kbd';
import { HowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { WIN_SCORE, type Input } from '../../game/games/volley';
import { newVGame, tickSky, tickVGame, type VGame } from '../../game/games/volleyMatch';
import { statOf } from '../../game/stats';
import { loadSheet, drawVolley, pv, usePikaBgm, type Frames } from '../components/games/Volley';
import { useVolleyRoom, leaveVolleyRoom, volleySend, isVolleyHost, volleyGame, onVolleySounds, setVolleyKeys } from '../multi/volley';
import { askYes } from '../ask';

export function VolleyRoomScreen() {
  const account = useApp(s => s.account);
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null));
  const code = useVolleyRoom(s => s.code);
  const st = useVolleyRoom(s => s.state);
  const members = useVolleyRoom(s => s.members);
  const connected = useVolleyRoom(s => s.connected);
  const me = account?.username ?? '';
  const [how, setHow] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const keys = useRef({ left: false, right: false, up: false, down: false, hit: false, hitEdge: false });
  const playing = st?.phase === 'play' && st.players.includes(me);
  usePikaBgm(playing);

  useEffect(() => {
    setVolleyKeys(() => {
      const k = keys.current;
      const inp: Input = { x: k.left === k.right ? 0 : k.left ? -1 : 1, y: k.up ? -1 : k.down ? 1 : 0, hit: k.hitEdge };
      k.hitEdge = false;
      return inp;
    });
    onVolleySounds(snd => { for (const s of Object.keys(snd) as (keyof typeof snd)[]) if (snd[s]) pv.sound(s); });
    void pv.preload();
    return () => { onVolleySounds(null); setVolleyKeys(() => ({ x: 0, y: 0, hit: false })); };
  }, []);

  // keyboard (as the solo game): arrows / WASD, ↑·W jump, Enter·Space·U·Z hit
  useEffect(() => {
    if (!playing) return;
    const map: Record<string, keyof typeof keys.current> = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', Enter: 'hit', ' ': 'hit', u: 'hit', z: 'hit' };
    const on = (v: boolean) => (e: KeyboardEvent) => {
      const k = map[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!k) return;
      e.preventDefault(); e.stopPropagation();
      if (k === 'hit' && v && !keys.current.hit) keys.current.hitEdge = true;
      keys.current[k] = v;
    };
    const d = on(true), u = on(false);
    const held = keys.current;
    window.addEventListener('keydown', d, true); window.addEventListener('keyup', u, true);
    return () => { window.removeEventListener('keydown', d, true); window.removeEventListener('keyup', u, true); Object.assign(held, { left: false, right: false, up: false, down: false, hit: false, hitEdge: false }); };
  }, [playing]);

  // drawing: the match being played (host's own / the snapshots' copy), else a computer demo
  useEffect(() => {
    let raf = 0, alive = true, last = performance.now(), acc = 0;
    let demo: VGame = newVGame(true);
    let art: { img: HTMLImageElement; f: Frames } | null = null;
    void loadSheet().then(a => { art = a; });
    const g = cv.current?.getContext('2d');
    if (!g) return;
    const loop = (now: number) => {
      if (!alive) return;
      acc += Math.min(250, now - last); last = now;
      const live = volleyGame();
      while (acc >= 40) {
        acc -= 40;
        if (live) tickSky(live);
        else { tickSky(demo); if (tickVGame(demo, [{ x: 0, y: 0, hit: false }, { x: 0, y: 0, hit: false }]).over) demo = newVGame(true); }
      }
      if (art) drawVolley(g, art, live ?? demo);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => { if (!code) go('lobby'); }, [code]);
  if (!code) return null;
  const leave = () => { leaveVolleyRoom(); music('town'); go('lobby'); };
  const name = (id?: string) => (id ? st?.names[id] ?? id : '');
  const [left, right] = st?.players ?? [];
  const mySide = st?.players[0] === me ? 0 : st?.players[1] === me ? 1 : -1;
  const ready = !!st && st.players.length === 2 && st.players.every(p => members.includes(p));
  const result = st?.phase === 'end' && st.winner
    ? `${st.winner === me ? '이겼다!' : `${name(st.winner)}의 승리…`} ${st.score[0]} : ${st.score[1]}${st.why === 'quit' ? ' (기권)' : st.why === 'drop' ? ' (상대의 연결이 끊김)' : ''}`
    : '';
  const pad = (k: 'left' | 'right' | 'up' | 'down' | 'hit', label: string) => (
    <button className="btn pv-key" onPointerDown={e => { e.preventDefault(); if (k === 'hit' && !keys.current.hit) keys.current.hitEdge = true; keys.current[k] = true; }}
      onPointerUp={() => { keys.current[k] = false; }} onPointerLeave={() => { keys.current[k] = false; }} onPointerCancel={() => { keys.current[k] = false; }}
      onContextMenu={e => e.preventDefault()}>{label}</button>
  );
  return (
    <div className="col" style={{ gap: 10, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>🏐 피카츄 배구 · 친구와 대전</h1>
        <div className="row">
          <span className="chip">방 코드 {code}</span>
          {!playing && <InviteFriends code={code} kind="volley" />}
          <button className="btn small" onClick={() => setHow(true)}>❓ 설명</button>
          {playing
            ? <button className="btn small dark" onClick={async () => { if ((await askYes('기권할까요? 이 경기는 진 것으로 기록돼요.'))) volleySend({ t: 'vb-quit', m: st!.match }); }}>기권하기</button>
            : <button className="btn" onClick={leave}><Kbd k="Esc" />나가기</button>}
        </div>
      </div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      <div className="box row" style={{ gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
        <span>◀ 왼쪽 <b>{left ? name(left) : '—'}</b>{left === me ? ' (나)' : ''} · 방장{left && !members.includes(left) ? ' · 연결 끊김' : ''}</span>
        <span>오른쪽 ▶ <b>{right ? name(right) : '친구를 기다리는 중…'}</b>{right === me ? ' (나)' : ''}{right && !members.includes(right) ? ' · 연결 끊김' : ''}</span>
      </div>
      <div className="pv-court" style={{ alignSelf: 'center' }}><canvas ref={cv} width={432} height={304} /></div>
      {playing && (
        <div className="pv-pad">
          <div className="row" style={{ gap: 6 }}>{pad('left', '◀')}{pad('right', '▶')}</div>
          <div className="row" style={{ gap: 6 }}>{pad('down', '▼')}{pad('up', '▲ 점프')}{pad('hit', '⚡ 때리기')}</div>
        </div>
      )}
      <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}><Kbd k="←→" /> 이동 <Kbd k="↑" /> 점프 <Kbd k="Enter" /> 때리기 · {mySide === 0 ? '나는 왼쪽 피카츄' : mySide === 1 ? '나는 오른쪽 피카츄' : '관전 중'} · 먼저 {WIN_SCORE}점</span>
      {st?.phase === 'play' && <span className="chip" style={{ alignSelf: 'center' }}>{st.score[0]} : {st.score[1]}</span>}
      {result && <b style={{ textAlign: 'center' }}>{result}</b>}
      {st && st.phase !== 'play' && (isVolleyHost()
        ? <button className="btn primary" data-numkeys disabled={!ready} style={{ alignSelf: 'center' }} onClick={() => volleySend({ t: 'vb-start' })}>{ready ? (st.phase === 'end' ? '한 판 더' : '경기 시작') : '친구가 들어오면 시작할 수 있어요'}</button>
        : <p className="muted" style={{ textAlign: 'center' }}>{mySide === 1 ? '방장이 경기를 시작하기를 기다리는 중…' : '두 자리가 모두 찼어요. 관전할 수 있어요.'}</p>)}
      {meta && <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>친구 대전 {statOf(meta, 'volley:online')}판 {statOf(meta, 'volley:online:win')}승 · TP는 걸지도 받지도 않아요.</span>}
      {how && <HowTo id="volleyonline" title="피카츄 배구 · 친구와 대전" onClose={() => setHow(false)} />}
    </div>
  );
}
