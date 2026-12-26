// 찌리리공 골프, one hole on the screen: the real map's pictures, the ball rolling (it turns as it rolls), aiming by pulling back like a
// slingshot or with the keys. Rules game/games/golf.ts; the course around it Golf.tsx (alone) and screens/GolfRoom.tsx (with friends).
import { useEffect, useRef, useState } from 'react';
import { followerSprite, loadFollowers } from '../../follow';
import { mini } from '../../miniFx';
import { plLand, plThud, plBeep } from '../../plSound';
import { playCry } from '../../audio';
import type { Playing } from '../../fxKit';
import { fxOn } from '../../fxPlace';
import { howtoOpen } from '../bits';
import { Kbd } from '../Kbd';
import { GF_H, GF_STEP, GF_W, GOLF_BALLS, GROUND, golfStep, groundAt, maxStrokes, monAt, newBall, playOut, scoreName, shoot, type Ball, type GolfEvent, type Hole } from '../../../game/games/golf';

const BASE = import.meta.env.BASE_URL, K = 2, C = 16 * K, W = GF_W * C, H = GF_H * C;
const pics = new Map<string, HTMLImageElement>();
const pic = (src: string) => { let i = pics.get(src); if (!i) { i = new Image(); i.src = src; pics.set(src, i); } return i; };
export const holePic = (h: Hole, part: 'below' | 'above') => `${BASE}region/asdal/${h.map}_${part}.png`;
/** The view of a hole as a CSS background (the course cards). */
export const holeStyle = (h: Hole, w: number): React.CSSProperties => { const k = w / (GF_W * 16); return { backgroundImage: `url(${holePic(h, 'above')}), url(${holePic(h, 'below')})`, backgroundPosition: `${-h.at[0] * 16 * k}px ${-h.at[1] * 16 * k}px`, backgroundSize: 'auto', width: w, height: GF_H * 16 * k, imageRendering: 'pixelated' }; };
export interface Rival { id: string; name: string; ball: number; x: number; y: number }
const DOT = ['#ffffff', '#bfe3ff', '#ffe07a', '#ffb03a', '#ff6a3a'];

/** A ball's own picture, turned by how far it rolled. */
export function drawBall(g: CanvasRenderingContext2D, x: number, y: number, skin: number, turn: number, alpha = 1, k = K) {
  const b = GOLF_BALLS[skin] ?? GOLF_BALLS[0]!, s = followerSprite(b.sp);
  if (!s) return;
  const im = pic(s.url), f = s.frame('down', 0, !!b.shiny);
  if (!im.complete || !im.naturalWidth) return;
  g.save(); g.globalAlpha = alpha; g.translate(Math.round(x), Math.round(y)); g.rotate(Math.round(turn / (Math.PI / 4)) * (Math.PI / 4)); g.scale(k, k);
  g.drawImage(im, f.sx + 8, f.sy + 15, 15, 15, -7.5, -7.5, 15, 15); g.restore();
}

export interface GolfFieldProps {
  hole: Hole; no: number; skin: number;
  /** The hole is done: strokes. */
  onDone: (strokes: number) => void;
  /** After every shot that came to rest (and while rolling, for the friends' screens). */
  onMove?: (x: number, y: number) => void;
  rivals?: () => Rival[];
  /** Nobody may hit (the hole is over for all). */
  locked?: boolean;
}
export function GolfField({ hole, no, skin, onDone, onMove, rivals, locked }: GolfFieldProps) {
  const cv = useRef<HTMLCanvasElement>(null), lcv = useRef<HTMLCanvasElement>(null);
  const ball = useRef<Ball>(newBall(hole)), [hud, setHud] = useState({ n: 0, ground: '.' }), [say, setSay] = useState<string | null>(null);
  const aim = useRef({ ang: Math.atan2(hole.cup[1] - hole.tee[1], hole.cup[0] - hole.tee[0]), pow: 0, on: false, key: false, up: true, from: null as [number, number] | null });
  const cb = useRef({ onDone, onMove, rivals, locked, skin }); cb.current = { onDone, onMove, rivals, locked, skin };
  const keys = useRef(new Set<string>());
  useEffect(() => { void loadFollowers(); void mini.preload(); }, []);
  useEffect(() => {
    ball.current = newBall(hole); aim.current = { ang: Math.atan2(hole.cup[1] - hole.tee[1], hole.cup[0] - hole.tee[0]), pow: 0, on: false, key: false, up: true, from: null };
    setHud({ n: 0, ground: groundAt(hole, ball.current.x, ball.current.y) }); setSay(null); keys.current.clear();
    const g = cv.current!.getContext('2d')!, lg = lcv.current!.getContext('2d')!, [ox, oy] = hole.at;
    const X = (x: number) => (x - ox) * C, Y = (y: number) => (y - oy) * C;
    let raf = 0, alive = true, last = performance.now(), acc = 0, t = 0, turn = 0, sent = 0, done = 0, told = false, fx: Playing[] = [], hidden = 0;
    let ix: Record<string, { layers: Playing['layers'] }> = {}; void mini.fxIndex().then(x => { ix = x ?? {}; });
    const play = (n: string, x: number, y: number, k = 1) => { const e = ix[n]; if (e && fx.length < 16) fx.push({ layers: e.layers.slice(0, 1), start: performance.now(), x: X(x), y: fxOn(e.layers[0]!, Y(y) + 8, 24), k }); };
    const finish = (text: string) => { setSay(text); done = performance.now(); };
    const on = (ev: GolfEvent[]) => { for (const e of ev) {
      if (e.e === 'wall') { plLand(); if ((e.v ?? 0) > 8) play('dig_pick', e.x, e.y, 0.7); }
      else if (e.e === 'mon') { plLand(); play('catch_knock', e.x, e.y, 0.7); if (e.sp) playCry(e.sp); }
      else if (e.e === 'kick') { plThud(4); play('farm_punch', e.x, e.y, 1.1); if (e.sp) playCry(e.sp); }
      else if (e.e === 'warp') { play('farm_psy', e.x, e.y, 1.1); mini.sound('shine', 0.6); }
      else if (e.e === 'water') { mini.sound('splash'); play(hole.map === 'volcano' && groundAt(hole, e.x, e.y) !== '~' ? 'farm_fire' : 'sea_dive', e.x, e.y, 0.9); hidden = performance.now() + 500; }
      else if (e.e === 'cup') { const n = ball.current.strokes; mini.sound(n < hole.par ? 'jackpot' : 'find'); play(n === 1 ? 'bigwin' : 'catch_star', e.x, e.y, 1.4); playCry(GOLF_BALLS[cb.current.skin]!.sp); finish(scoreName(n, hole.par)); }
      else if (e.e === 'boom') { mini.sound('collapse'); play('dig_collapse', e.x, e.y, 1.4); finish('자폭! 이 홀은 여기까지'); }
    } };
    const draw = (now: number) => {
      const b = ball.current, a = aim.current;
      g.imageSmoothingEnabled = false; g.fillStyle = '#141828'; g.fillRect(0, 0, W, H);
      const cut = (im: HTMLImageElement) => { if (im.complete && im.naturalWidth) g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, -ox * C, -oy * C, im.naturalWidth * K, im.naturalHeight * K); };
      cut(pic(holePic(hole, 'below')));
      // the cup: a dark hole with a flag
      const kx = X(hole.cup[0] + 0.5), ky = Y(hole.cup[1] + 0.5);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(kx, ky + 1, 14, 11, 0, 0, 7); g.fill(); g.fillStyle = '#0b0d14'; g.beginPath(); g.ellipse(kx, ky, 11, 8, 0, 0, 7); g.fill();
      for (const [x, y, w, h, wx, wy] of hole.wind ?? []) {
        g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; const l = Math.hypot(wx, wy), ux = wx / l, uy = wy / l;
        for (let i = 0; i < w * h * 0.35; i++) { const px = ((i * 7.31 + (now / 1000) * ux * 5) % w + w) % w, py = ((i * 3.77 + (now / 1000) * uy * 5) % h + h) % h, q = X(x + px), r = Y(y + py); g.beginPath(); g.moveTo(q, r); g.lineTo(q + ux * 16, r + uy * 16); g.stroke(); }
      }
      const things: { y: number; f: () => void }[] = [];
      for (const [x, y, k] of hole.walls ?? []) things.push({ y: Y(y + 1), f: () => { const im = pic(`${BASE}town/chars/${k}.png`); if (im.complete && im.naturalWidth) g.drawImage(im, X(x), Y(y + 1) - im.naturalHeight * K, im.naturalWidth * K, im.naturalHeight * K); } });
      const mon = (sp: string, x: number, y: number, dir: 'down' | 'up' | 'left' | 'right', step: number) => { const s = followerSprite(sp); if (!s) return; const f = s.frame(dir, step, false), im = pic(s.url); if (!im.complete || !im.naturalWidth) return; g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y - 3, 13, 5, 0, 0, 7); g.fill(); g.save(); g.translate(Math.round(x), Math.round(y)); if (f.flip) g.scale(-1, 1); g.drawImage(im, f.sx, f.sy, s.w, s.h, -s.w, -s.h * K, s.w * K, s.h * K); g.restore(); };
      for (const m of hole.mons ?? []) { const p = monAt(m, t); things.push({ y: Y(p.y) + 12, f: () => mon(m.sp, X(p.x), Y(p.y) + 14, p.dir, Math.floor(now / (p.walking ? 180 : 420))) }); }
      for (const w of hole.warps ?? []) for (const [x, y] of [[w[0], w[1]], [w[2], w[3]]] as const) things.push({ y: Y(y) + 4, f: () => { g.fillStyle = `rgba(200,120,255,${0.25 + 0.1 * Math.sin(now / 250)})`; g.beginPath(); g.ellipse(X(x + 0.5), Y(y + 0.5) + 4, 18, 10, 0, 0, 7); g.fill(); mon('abra', X(x + 0.5), Y(y + 0.5) + 2, 'down', Math.floor(now / 500)); } });
      const orb = (x: number, y: number, s: number, tn: number, al: number, name?: string) => things.push({ y: Y(y) + 6, f: () => { g.fillStyle = `rgba(0,0,0,${0.28 * al})`; g.beginPath(); g.ellipse(X(x), Y(y) + 9, 10, 5, 0, 0, 7); g.fill(); drawBall(g, X(x), Y(y), s, tn, al, 1.5); if (name) { g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(name, X(x), Y(y) - 18); g.fillStyle = '#fff'; g.fillText(name, X(x), Y(y) - 18); } } });
      for (const r of cb.current.rivals?.() ?? []) orb(r.x, r.y, r.ball, 0, 0.6, r.name);
      if (!b.in && !(b.out && done) && now > hidden) orb(b.x, b.y, cb.current.skin, turn, 1);
      things.push({ y: ky + 2, f: () => { g.strokeStyle = '#f4f0e0'; g.lineWidth = 3; g.beginPath(); g.moveTo(kx, ky); g.lineTo(kx, ky - 46); g.stroke(); const wv = Math.sin(now / 260) * 2; g.fillStyle = '#e8402c'; g.beginPath(); g.moveTo(kx + 1, ky - 46); g.lineTo(kx + 24, ky - 38 + wv); g.lineTo(kx + 1, ky - 29); g.fill(); } });
      things.sort((p, q) => p.y - q.y).forEach(x => x.f());
      cut(pic(holePic(hole, 'above')));
      if (hole.map === 'moonwood') { g.fillStyle = 'rgba(18,22,70,0.28)'; g.fillRect(0, 0, W, H); }
      if (!b.moving && !b.in && !b.out && !cb.current.locked) {
        const show = a.on || a.key ? Math.max(0.05, a.pow) : 0.35, ghost = { ...b }, { path } = playOut(hole, ghost, a.ang, show, t, 100);
        g.fillStyle = a.on || a.key ? DOT[Math.min(4, Math.floor(a.pow * 5))]! : 'rgba(255,255,255,0.75)'; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1;
        path.forEach(([x, y], i) => { if (i < 2 || i % 3) return; g.beginPath(); g.arc(X(x), Y(y), 3.4 - i * 0.05, 0, 7); g.fill(); g.stroke(); });
        const bx = X(b.x), by = Y(b.y); // the power, a ring round the ball
        if (a.on || a.key) { g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(bx, by, 20, 0, 7); g.stroke(); g.strokeStyle = DOT[Math.min(4, Math.floor(a.pow * 5))]!; g.beginPath(); g.arc(bx, by, 20, -Math.PI / 2, -Math.PI / 2 + a.pow * Math.PI * 2); g.stroke(); }
      }
      lg.clearRect(0, 0, W, H); fx = mini.draw(g, lg, fx, now);
    };
    const loop = (now: number) => {
      if (!alive) return;
      const dt = howtoOpen() ? 0 : Math.min(120, now - last); last = now;
      const b = ball.current, a = aim.current, k = keys.current, slow = k.has('ShiftLeft') || k.has('ShiftRight') ? 0.25 : 1;
      if (!b.moving) { const r = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0); if (r) a.ang += r * (dt / 1000) * 1.9 * slow; }
      if (a.key) { a.pow += (a.up ? 1 : -1) * (dt / 1000) * 0.85; if (a.pow >= 1) { a.pow = 1; a.up = false; } if (a.pow <= 0) { a.pow = 0; a.up = true; } }
      acc += dt / 1000;
      const was = b.moving, ev: GolfEvent[] = [];
      while (acc >= GF_STEP) { acc -= GF_STEP; t += GF_STEP; if (b.moving) { turn += (b.vx >= 0 ? 1 : -1) * Math.hypot(b.vx, b.vy) * GF_STEP / 0.23; golfStep(hole, b, t, ev); } }
      if (ev.length) on(ev);
      if (b.moving || was) { if (now - sent > 80 || !b.moving) { sent = now; cb.current.onMove?.(b.x, b.y); } }
      if (was && !b.moving) setHud({ n: b.strokes, ground: groundAt(hole, b.x, b.y) });
      draw(now);
      if (done && !told && now - done > 1500) { told = true; cb.current.onDone(b.strokes); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [hole]);

  const hit = () => { const a = aim.current, b = ball.current; if (cb.current.locked || a.pow < 0.05 || !shoot(b, a.ang, a.pow)) return; plBeep(); mini.sound('snap', 0.5); setHud({ n: b.strokes, ground: '' }); };
  const free = () => !ball.current.moving && !ball.current.in && !ball.current.out && !cb.current.locked && !howtoOpen();
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || howtoOpen() || document.querySelector('.rf-ask')) return;
      const a = aim.current;
      if (/^(Arrow|Key[ADWS]$|Shift)/.test(e.code)) { keys.current.add(e.code); if (/^Shift/.test(e.code)) return; }
      else if (e.code === 'Space' || e.code === 'KeyU') { if (!e.repeat && free() && !a.on) { a.key = true; a.up = true; a.pow = 0; } }
      else if (e.code === 'Escape' && (a.on || a.key)) { a.on = a.key = false; a.pow = 0; a.from = null; }
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    const ku = (e: KeyboardEvent) => { keys.current.delete(e.code); const a = aim.current; if ((e.code === 'Space' || e.code === 'KeyU') && a.key) { a.key = false; hit(); a.pow = 0; } };
    const blur = () => { keys.current.clear(); aim.current.key = false; };
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('blur', blur); };
  }, []);
  const where = (e: React.PointerEvent): [number, number] => { const r = cv.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  const pull = (e: React.PointerEvent) => {
    const a = aim.current, [x, y] = where(e);
    if (!a.on || !a.from) { if (!e.buttons && free() && e.pointerType === 'mouse') { const b = ball.current; a.ang = Math.atan2(y - (b.y - hole.at[1]) * C, x - (b.x - hole.at[0]) * C); } return; }
    const dx = a.from[0] - x, dy = a.from[1] - y, d = Math.hypot(dx, dy);
    a.pow = d < 14 ? 0 : Math.min(1, (d - 8) / 190);
    if (d >= 14) a.ang = Math.atan2(dy, dx);
  };
  const G = GROUND[hud.ground];
  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="spread" style={{ gap: 6, flexWrap: 'wrap' }}>
        <b>{no}번 홀 · {hole.name}</b>
        <div className="row" style={{ gap: 6 }}><span className="chip">기준 타수 {hole.par}</span><span className={'chip' + (hud.n >= maxStrokes(hole) - 1 ? ' warn' : '')}>{hud.n}타</span>{G && hud.ground !== '#' && <span className="chip">{G.name}{G.drag > 20 ? ' · 잘 안 구름' : G.drag < 5 ? ' · 미끄러움' : ''}</span>}</div>
      </div>
      <div className="td-field golf-field">
        <canvas ref={cv} width={W} height={H} onContextMenu={e => e.preventDefault()}
          onPointerDown={e => { if (e.button !== 0) { aim.current.on = false; aim.current.pow = 0; aim.current.from = null; return; } if (!free()) return; e.currentTarget.setPointerCapture(e.pointerId); aim.current.on = true; aim.current.key = false; aim.current.pow = 0; aim.current.from = where(e); }}
          onPointerMove={pull}
          onPointerUp={() => { const a = aim.current; if (!a.on) return; a.on = false; a.from = null; if (a.pow >= 0.05) hit(); a.pow = 0; }}
          onPointerCancel={() => { aim.current.on = false; aim.current.pow = 0; aim.current.from = null; }} />
        <canvas ref={lcv} width={W} height={H} className="td-light" aria-hidden />
        {say && <span className="golf-say">{say}</span>}
      </div>
      <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>화면 아무 데나 누른 채 <b>뒤로 당겼다 놓으면</b> 반대쪽으로 굴러가요 (멀리 당길수록 세게, 오른쪽 클릭 = 취소) · <Kbd k="←→" />방향 <Kbd k="Space" />누르고 있다 떼기 · Shift = 천천히</span>
    </div>
  );
}

/** The scorecard. */
export function GolfCard({ holes, rows, now }: { holes: Hole[]; rows: { name: string; ball?: number; scores: (number | null)[]; me?: boolean }[]; now?: number }) {
  const par = holes.reduce((s, h) => s + h.par, 0);
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="golf-card">
        <thead><tr><th>홀</th>{holes.map((h, i) => <th key={i} className={i === now ? 'on' : ''} title={h.name}>{i + 1}</th>)}<th>합계</th></tr>
          <tr className="muted"><td>기준</td>{holes.map((h, i) => <td key={i}>{h.par}</td>)}<td>{par}</td></tr></thead>
        <tbody>{rows.map(r => { const got = r.scores.reduce<number>((s, n) => s + (n ?? 0), 0), p = holes.reduce((s, h, i) => s + (r.scores[i] != null ? h.par : 0), 0); return (
          <tr key={r.name} className={r.me ? 'me' : ''}><td>{r.name}</td>{holes.map((h, i) => { const n = r.scores[i]; return <td key={i} className={(n == null ? '' : n < h.par ? 'under' : n > h.par ? 'over' : '') + (i === now ? ' on' : '')}>{n ?? '·'}</td>; })}<td><b>{got}</b>{p ? ` (${got - p > 0 ? '+' : ''}${got - p})` : ''}</td></tr>); })}</tbody>
      </table>
    </div>
  );
}
/** Which ball to play with. */
export function BallPick({ value, onPick }: { value: number; onPick: (i: number) => void }) {
  return <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{GOLF_BALLS.map((b, i) => <button key={i} type="button" className={'btn small' + (value === i ? ' primary' : '')} onClick={() => onPick(i)}><BallPic i={i} /> {b.name}</button>)}</div>;
}
export function BallPic({ i, size = 22 }: { i: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let on = true; const paint = (n = 0) => { const g = ref.current?.getContext('2d'); if (!on || !g) return; g.imageSmoothingEnabled = false; g.clearRect(0, 0, 32, 32); drawBall(g, 16, 16, i, 0, 1, 2); const s = followerSprite(GOLF_BALLS[i]!.sp); if (n < 20 && (!s || !pic(s.url).complete)) setTimeout(() => paint(n + 1), 100); }; void loadFollowers().then(() => paint()); return () => { on = false; }; }, [i]);
  return <canvas ref={ref} width={32} height={32} style={{ width: size, height: size, verticalAlign: 'middle', imageRendering: 'pixelated' }} />;
}
