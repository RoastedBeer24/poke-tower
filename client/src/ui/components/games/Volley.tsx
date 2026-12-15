import { howtoOpen } from '../bits';
// 피카츄 배구 (Smart Rotom 게임 app): the original game's court, sprites and sounds (public/pikavolley, tools/pikavolley.py),
// rules in game/games/volley.ts. You are the left Pikachu; the computer is the right one.
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { music, nowPlaying, vol } from '../../audio';
import { blockedWhy, startPlay } from '../../../game/games/common';
import { newCourt, resetRally, step, volleyPay, HALF, WIN_SCORE, type Court, type Input, type Sounds } from '../../../game/games/volley';
import { makeFxKit } from '../../fxKit';
import { Kbd } from '../Kbd';
import { GameFrame, useMeta, useSeat, cornerResult, payRound, PRACTICE } from './frame';

const BASE = import.meta.env.BASE_URL + 'pikavolley/';
const pv = makeFxKit('pikavolley', { pi: 0.8, pika: 0.8, chu: 0.8, pikachu: 0.8, pipikachu: 0.8, powerhit: 0.8, ground: 0.8 });
type Frames = Record<string, { x: number; y: number; w: number; h: number }>;
let sheet: Promise<{ img: HTMLImageElement; f: Frames }> | null = null;
const loadSheet = () => (sheet ??= Promise.all([
  fetch(BASE + 'sheet.json').then(r => r.json() as Promise<{ frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }>),
  new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = BASE + 'sheet.png'; }),
]).then(([j, img]) => ({ img, f: Object.fromEntries(Object.entries(j.frames).map(([k, v]) => [k.replace(/\.png$/, ''), v.frame])) })));

const FPS = 25;
/** A match; a demo (the computer on both sides, as the original shows before a game) runs behind the start button. */
function newGame(demo: boolean): Game {
  const rnd = Math.random;
  const court = newCourt(false, rnd);
  court.p[0].cpu = demo;
  return {
    demo, court, score: [0, 0], phase: 'ready', t: 0, rightServes: false,
    clouds: Array.from({ length: 10 }, () => ({ x: -68 + Math.floor(rnd() * 500), y: Math.floor(rnd() * 152), v: 1 + Math.floor(rnd() * 2), s: Math.floor(rnd() * 11) })),
    wave: { v: 0, dv: 2, ys: Array(27).fill(314) },
  };
}
type Phase = 'ready' | 'play' | 'slow' | 'fade' | 'end';
interface Game { demo: boolean; court: Court; score: [number, number]; phase: Phase; t: number; rightServes: boolean; clouds: { x: number; y: number; v: number; s: number }[]; wave: { v: number; dv: number; ys: number[] } }

export function VolleyGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const cv = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'idle' | 'play' | 'done'>('idle');
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [msg, setMsg] = useState('공을 땅에 떨어뜨리지 않게 받아 넘겨요. 공중에서 때리면 강스파이크!');
  const keys = useRef({ left: false, right: false, up: false, down: false, hit: false, hitEdge: false });
  const game = useRef<Game | null>(null);
  useSeat('volley', state === 'play' ? 0 : null);

  // the original's music while a match is on; the town's comes back after
  useEffect(() => {
    if (state !== 'play') return;
    const back = nowPlaying();
    music('');
    const el = new Audio(BASE + 'bgm.mp3');
    el.loop = true; el.volume = vol('bgm') * 0.7;
    void el.play().catch(() => undefined);
    return () => { el.pause(); if (back) music(back); };
  }, [state]);

  // keyboard: arrows / WASD to move, ↑·W jump, Enter·Space·U·Z hit
  useEffect(() => {
    if (state !== 'play') return;
    const map: Record<string, keyof typeof keys.current> = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', Enter: 'hit', ' ': 'hit', u: 'hit', z: 'hit' };
    const on = (v: boolean) => (e: KeyboardEvent) => {
      const k = map[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!k) return;
      e.preventDefault(); e.stopPropagation();
      if (k === 'hit' && v && !keys.current.hit) keys.current.hitEdge = true;
      keys.current[k] = v;
    };
    const d = on(true), u = on(false);
    window.addEventListener('keydown', d, true); window.addEventListener('keyup', u, true);
    return () => { window.removeEventListener('keydown', d, true); window.removeEventListener('keyup', u, true); };
  }, [state]);

  const start = () => {
    const why = blockedWhy(meta, 'volley');
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'volley'));
    void pv.preload();
    game.current = newGame(false);
    setScore([0, 0]); setState('play'); setMsg('');
  };
  const quit = () => { setState('done'); setMsg('경기를 그만뒀어요.'); };

  // the loop: fixed 25 fps steps (slow motion after a point, like the original), drawn every animation frame
  useEffect(() => {
    if (state !== 'play' || !game.current || game.current.demo) game.current = newGame(state !== 'play');
    let raf = 0, last = performance.now(), acc = 0, alive = true;
    const g = cv.current!.getContext('2d')!;
    let art: { img: HTMLImageElement; f: Frames } | null = null;
    void loadSheet().then(a => { art = a; });
    const finish = (gm: Game) => {
      const [a, b] = gm.score;
      const { paid: got, free } = payRound('volley', volleyPay(a, b), a > b);
      cornerResult(got, 0, free && a > b);
      setMsg(a > b ? `이겼다! ${a} : ${b}` + (free ? PRACTICE : ` → ${got.toLocaleString()} TP`) : `졌다… ${a} : ${b}${free ? PRACTICE : got ? ` (낸 점수만큼 ${got.toLocaleString()} TP)` : ''}`);
      setState('done');
    };
    const tick = () => {
      const gm = game.current;
      if (!gm) return;
      const k = keys.current;
      const me: Input = { x: k.left === k.right ? 0 : k.left ? -1 : 1, y: k.up ? -1 : k.down ? 1 : 0, hit: k.hitEdge };
      k.hitEdge = false;
      const cpu: Input = { x: 0, y: 0, hit: false };
      const snd: Sounds = {};
      // clouds and the wave
      for (const c of gm.clouds) { c.x += c.v; if (c.x > 432) { c.x = -68; c.y = Math.floor(Math.random() * 152); c.v = 1 + Math.floor(Math.random() * 2); } c.s = (c.s + 1) % 11; }
      const w = gm.wave; w.v += w.dv;
      if (w.v > 32) { w.v = 32; w.dv = -1; } else if (w.v < 0 && w.dv < 0) { w.dv = 2; w.v = -Math.floor(Math.random() * 40); }
      w.ys = w.ys.map(() => 314 - w.v + Math.floor(Math.random() * 3));
      gm.t++;
      const ended = gm.phase === 'end';
      const ground = step(gm.court, [me, cpu], snd, ended, gm.score[1] > gm.score[0]);
      if (gm.court.ball.punchR > 0) gm.court.ball.punchR -= 2;
      if (!gm.demo) for (const s of Object.keys(snd) as (keyof Sounds)[]) pv.sound(s);
      if (gm.phase === 'ready' && gm.t > 30) { gm.phase = 'play'; gm.t = 0; }
      if (ground && (gm.phase === 'play' || gm.phase === 'ready')) {
        const leftLost = gm.court.ball.x < HALF;
        gm.score[leftLost ? 1 : 0]++;
        gm.rightServes = leftLost;
        if (!gm.demo) setScore([gm.score[0], gm.score[1]]);
        gm.phase = 'slow'; gm.t = 0;
      } else if (gm.phase === 'slow' && gm.t > 6) {
        if (Math.max(...gm.score) >= WIN_SCORE) { gm.phase = 'end'; gm.t = 0; }
        else { gm.phase = 'fade'; gm.t = 0; }
      } else if (gm.phase === 'fade' && gm.t > 14) {
        resetRally(gm.court, gm.rightServes); gm.phase = 'ready'; gm.t = 0;
      } else if (gm.phase === 'end' && gm.t > 90) { if (gm.demo) game.current = newGame(true); else { alive = false; finish(gm); } return; } // paid once: the loop stops here
    };
    const draw = () => {
      const gm = game.current;
      if (!gm || !art) return;
      const { img, f } = art;
      const put = (name: string, x: number, y: number, flip = false, wd?: number, ht?: number) => {
        const r = f[name]; if (!r) return;
        const w = wd ?? r.w, h = ht ?? r.h;
        if (flip) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, w, h); g.restore(); }
        else g.drawImage(img, r.x, r.y, r.w, r.h, x, y, w, h);
      };
      g.imageSmoothingEnabled = false;
      for (let j = 0; j < 12; j++) for (let i = 0; i < 27; i++) put('objects/sky_blue', 16 * i, 16 * j);
      for (const c of gm.clouds) { const d = 5 - Math.abs(c.s - 5); put('objects/cloud', c.x - d, c.y - d, false, 48 + 2 * d, 24 + 2 * d); }
      put('objects/mountain', 0, 188);
      for (let i = 0; i < 27; i++) put('objects/ground_red', 16 * i, 248);
      for (let i = 1; i < 26; i++) put('objects/ground_line', 16 * i, 264);
      put('objects/ground_line_leftmost', 0, 264); put('objects/ground_line_rightmost', 416, 264);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 27; i++) put('objects/ground_yellow', 16 * i, 280 + 16 * j);
      put('objects/net_pillar_top', 213, 176);
      for (let j = 0; j < 12; j++) put('objects/net_pillar', 213, 184 + 8 * j);
      const { p, ball } = gm.court;
      for (const x of [p[0].x, p[1].x, ball.x]) put('objects/shadow', x - 16, 273 - 4);
      p.forEach((pk, i) => {
        const fr = pk.state === 4 ? 'pikachu/pikachu_4_0' : pk.state === 3 ? `pikachu/pikachu_3_${Math.min(1, pk.frame)}` : `pikachu/pikachu_${pk.state}_${Math.min(pk.frame, pk.state === 1 || pk.state === 2 ? 4 : 4)}`;
        const flip = pk.state === 3 || pk.state === 4 ? pk.dive === -1 : i === 1;
        put(fr, pk.x - 32, pk.y - 32, flip);
      });
      if (ball.power && gm.phase !== 'ready') { put('ball/ball_trail', ball.prev2X - 20, ball.prev2Y - 20); put('ball/ball_hyper', ball.prevX - 20, ball.prevY - 20); }
      put(ball.rot === 5 ? 'ball/ball_hyper' : `ball/ball_${ball.rot}`, ball.x - 20, ball.y - 20);
      if (ball.punchR > 0) put('ball/ball_punch', ball.punchX - ball.punchR, ball.punchY - ball.punchR, false, ball.punchR * 2, ball.punchR * 2);
      gm.wave.ys.forEach((y, i) => put('objects/wave', 16 * i, y));
      const num = (n: number, x: number) => { if (n >= 10) put(`number/number_${Math.floor(n / 10) % 10}`, x, 10); put(`number/number_${n % 10}`, x + 32, 10); };
      num(gm.score[0], 14); num(gm.score[1], 432 - 64 - 14);
      if (gm.phase === 'ready') put('messages/common/ready', 176, 38);
      if (gm.phase === 'end') put('messages/common/game_end', 216 - 48, 50);
      if (gm.demo) put('messages/ko/pikachu_volleyball', 78, 80);
      const fade = gm.phase === 'fade' ? gm.t / 14 : gm.phase === 'ready' && gm.t < 8 ? 1 - gm.t / 8 : 0;
      if (fade > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(1, fade)})`; g.fillRect(0, 0, 432, 304); }
    };
    const loop = (now: number) => {
      if (!alive) return;
      const gm = game.current;
      const ms = 1000 / (gm?.phase === 'slow' ? 5 : FPS);
      acc += howtoOpen() ? 0 : Math.min(250, now - last); last = now; // paused while its explanation is open
      while (acc >= ms && alive && game.current) { acc -= ms; tick(); }
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [state]);

  // touch buttons (hold to move; the hit button acts on the press)
  const pad = (k: 'left' | 'right' | 'up' | 'down' | 'hit', label: string) => (
    <button className="btn pv-key" onPointerDown={e => { e.preventDefault(); if (k === 'hit' && !keys.current.hit) keys.current.hitEdge = true; keys.current[k] = true; }}
      onPointerUp={() => { keys.current[k] = false; }} onPointerLeave={() => { keys.current[k] = false; }} onPointerCancel={() => { keys.current[k] = false; }}
      onContextMenu={e => e.preventDefault()}>{label}</button>
  );
  return (
    <GameFrame id="volley" onClose={onClose} wide>
      <div className="pv-court"><canvas ref={cv} width={432} height={304} />
      </div>
      {state === 'play' && (
        <div className="pv-pad">
          <div className="row" style={{ gap: 6 }}>{pad('left', '◀')}{pad('right', '▶')}</div>
          <div className="row" style={{ gap: 6 }}>{pad('down', '▼')}{pad('up', '▲ 점프')}{pad('hit', '⚡ 때리기')}</div>
        </div>
      )}
      <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}><Kbd k="←→" /> 이동 <Kbd k="↑" /> 점프 <Kbd k="Enter" /> 때리기 (땅에서 방향과 함께 = 다이빙, 공중 = 강스파이크, ↑↓로 방향)</span>
      {state !== 'play' && <b style={{ textAlign: 'center' }}>{msg}</b>}
      {state === 'play' && <span className="chip" style={{ alignSelf: 'center' }}>{score[0]} : {score[1]} · 먼저 {WIN_SCORE}점</span>}
      {state === 'play' && <button className="btn small" onClick={quit}>그만두기</button>}
      {state !== 'play' && <button className="btn primary" data-numkeys onClick={start}>{state === 'done' ? '한 판 더' : '경기 시작'}</button>}
    </GameFrame>
  );
}
