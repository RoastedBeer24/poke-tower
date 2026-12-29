// The capsule machine as a solid thing (table3d.ts draws, game/games/machineMotion.ts moves): a glass dome full of capsules, a knob turned by hand (owner's call, 2026-12-29: with the mouse or a finger, a whole turn), one that rolls out
// and is opened by a press. The GP go in as the knob starts to turn: gp.ts decides then what is in it. The capsules are plain two-tone eggs in pale colours, nobody's ball; what was won is shown as its own picture over the open one.
import { useEffect, useRef, type PointerEvent as PE, type ReactNode } from 'react';
import { mini } from '../../miniFx';
import { CAP_R, CAPSULE_T, DOME_R, DROP, Knob, LIES, NEED, OPEN, outAt, Tumble } from '../../../game/games/machineMotion';
import type { V3 } from '../../../game/games/tableMotion';
import { BRASS, ease, useScene } from './Casino3d';
import { Build, cross, norm, rgb, Table3D, type Thing, type View } from './table3d';

const TONES: V3[] = ['#5fc7b4', '#f2a65a', '#8f8be0', '#f08aa8', '#7cc36a', '#5aa9e6'].map(rgb), DOME: V3 = [0, 0.36, 0.42], FLOOR = -0.95, MOUTH: V3 = [0, -0.02, -0.52], REST: V3 = [0.5, -0.72, FLOOR + CAP_R];
const BODY = rgb('#2f7f8f'), BODY2 = rgb('#246776'), CREAM = rgb('#fff3d8'), DARK = rgb('#14222e');
function put(into: Build, b: Build, at: V3, q: (p: V3) => V3 = p => p) { for (let i = 0; i < b.v.length; i += 12) { const v = b.v, p = q([v[i]!, v[i + 1]!, v[i + 2]!]), m = q([v[i + 3]!, v[i + 4]!, v[i + 5]!]); into.v.push(p[0] + at[0], p[1] + at[1], p[2] + at[2], ...m, ...v.slice(i + 6, i + 12)); } }
const front = (p: V3): V3 => [p[0], -p[2], p[1]];
/** the glass: above, how much it shows from clear (left) to its edge (right); below, a soft white patch: the lamp in it */
function shine() { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d')!; for (let x = 0; x < 128; x++) { const u = x / 127; g.fillStyle = `rgba(222,240,255,${(0.1 + 0.8 * u ** 2.2).toFixed(3)})`; g.fillRect(x, 0, 1, 32); } const q = g.createRadialGradient(64, 48, 2, 64, 48, 15); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.55, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(48, 33, 32, 30); return cv; }
function meshes(t: Table3D) {
  const b = new Build(); b.quad([[-9, 2.6, -3], [9, 2.6, -3], [9, 2.6, 4], [-9, 2.6, 4]], [0, -1, 0], rgb('#31456f')); b.quad([[-9, -3, FLOOR], [9, -3, FLOOR], [9, 3, FLOOR], [-9, 3, FLOOR]], [0, 0, 1], rgb('#8a6a54'));
  // the case: a front of four pieces round the mouth, its corners in brass
  const Y0 = -0.08, Y1 = 0.8, X = 0.52, Z1 = 0.16, mx = 0.2, m0 = -0.76, m1 = -0.42;
  b.box(-X, Y0, m1, X, Y1, Z1, BODY, 0.45); b.box(-X, Y0, FLOOR + 0.06, X, Y1, m0, BODY, 0.45); b.box(-X, Y0, m0, -mx, Y1, m1, BODY, 0.45); b.box(mx, Y0, m0, X, Y1, m1, BODY, 0.45); b.box(-mx, 0.3, m0, mx, 0.34, m1, DARK); b.box(-X - 0.05, Y0 - 0.05, FLOOR, X + 0.05, Y1 + 0.05, FLOOR + 0.07, BODY2, 0.4); b.box(-X - 0.04, Y0 - 0.04, Z1, X + 0.04, Y1 + 0.04, Z1 + 0.05, BRASS, 0.9);
  for (const s of [-1, 1]) b.box(s * X - 0.025, Y0 - 0.025, FLOOR + 0.07, s * X + 0.025, Y0 + 0.02, Z1, BRASS, 0.9);
  for (const [x0, z0, x1, z1] of [[-mx - 0.03, m1, mx + 0.03, m1 + 0.03], [-mx - 0.03, m0 - 0.03, mx + 0.03, m0], [-mx - 0.03, m0, -mx, m1], [mx, m0, mx + 0.03, m1]] as const) b.box(x0, Y0 - 0.03, z0, x1, Y0 + 0.01, z1, BRASS, 0.92);
  b.flat([[-mx, Y0 - 0.02, m0 + 0.005], [mx, Y0 - 0.02, m0 + 0.005], [mx, 0.3, m0 + 0.14], [-mx, 0.3, m0 + 0.14]], rgb('#c9ced8'), 0.7); // the slide
  // the plate the knob sits on
  const plate = new Build(); plate.lathe([[0.23, 0], [0.23, 0.02], [0.2, 0.035], [0, 0.035]], i => [i > 1 ? CREAM : BRASS, i > 1 ? 0.3 : 0.9], 48); put(b, plate, [0, Y0, -0.13], front); b.box(0.34, Y0 - 0.03, -0.2, 0.44, Y0, -0.06, BRASS, 0.9); b.box(0.383, Y0 - 0.034, -0.18, 0.397, Y0 - 0.028, -0.08, DARK);
  // the bowl, the ring the glass stands in, the lid
  const bowl = new Build(); bowl.lathe([[0, -0.2], [0.44, -0.2]], () => [rgb('#e9eef4'), 0.3], 48); bowl.lathe([[0.55, -0.22], [0.56, -0.14], [0.52, -0.1], [0.485, -0.11], [0.47, -0.2]], () => [BRASS, 0.92], 64); const a = 1.05, r = DOME_R + 0.015; bowl.lathe([[Math.cos(a) * r + 0.03, Math.sin(a) * r - 0.02], [Math.cos(a) * r + 0.035, Math.sin(a) * r + 0.02], [Math.cos(a) * r - 0.02, Math.sin(a) * r + 0.05], [0.09, r + 0.05], [0.07, r + 0.1], [0, r + 0.12]], i => (i < 2 ? [BRASS, 0.92] : [BODY, 0.5]), 64);
  put(b, bowl, DOME);
  const knob = new Build(), kn = new Build(); kn.lathe([[0.15, 0], [0.155, 0.03], [0.13, 0.045], [0, 0.045]], () => [rgb('#e8edf5'), 0.9], 40); kn.box(-0.125, -0.028, 0.04, 0.125, 0.028, 0.12, rgb('#d8414f'), 0.6); put(knob, kn, [0, 0, 0], front);
  const half = (r2: number, up: boolean) => { const l = Array.from({ length: 9 }, (_, i): [number, number] => { const q = i / 8 * Math.PI / 2; return up ? [Math.cos(q) * r2, Math.sin(q) * r2] : [Math.sin(q) * r2, -Math.cos(q) * r2]; }); return l; };
  const caps = TONES.map(c => { const lo = new Build(), hi = new Build(), pale = c.map(x => 0.62 + x * 0.38) as V3; lo.lathe(half(CAP_R, false), () => [c, 0.6], 28); lo.lathe([[CAP_R * 1.03, -0.008], [CAP_R * 1.03, 0.006]], () => [c, 0.5], 28); lo.lathe([[0, -0.03], [CAP_R * 0.94, 0.002]], () => [c.map(x => x * 0.55) as V3, 0.1], 28); hi.lathe(half(CAP_R, true), () => [pale, 0.75], 28); hi.lathe([[CAP_R * 0.94, 0.004], [0, 0.05]], () => [pale.map(x => x * 0.7) as V3, 0.1], 28); return { lo: t.mesh(lo), hi: t.mesh(hi) }; });
  // the glass itself: clear where one looks straight through it, white towards its edge, so that everything in it is seen to lie inside
  const glass = new Build(), E = FAR(1).eye, on = (q: number, e: number): V3 => [Math.cos(q) * Math.cos(e) * r + DOME[0], Math.sin(q) * Math.cos(e) * r + DOME[1], Math.sin(e) * r + DOME[2]], e0 = -0.33, e1 = 1.06, NQ = 48, NE = 14;
  const edge = (p: V3) => { const n = norm([p[0] - DOME[0], p[1] - DOME[1], p[2] - DOME[2]]), v = norm([E[0] - p[0], E[1] - p[1], E[2] - p[2]]), k = n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; return k; };
  for (let i = 0; i < NQ; i++) for (let j = 0; j < NE; j++) { const q0 = i / NQ * Math.PI * 2, q1 = (i + 1) / NQ * Math.PI * 2, a0 = e0 + (e1 - e0) * j / NE, a1 = e0 + (e1 - e0) * (j + 1) / NE, P = [on(q0, a0), on(q1, a0), on(q1, a1), on(q0, a1)] as [V3, V3, V3, V3], k = P.map(edge); if (Math.max(...k) < -0.02) continue; glass.quad(P, [0, -1, 0], [1, 1, 1], -1, k.map((v): [number, number] => [Math.min(0.99, Math.max(0.01, (1 - Math.max(0, v)) ** 1.35)), 0.25]) as [[number, number], [number, number], [number, number], [number, number]]); }
  for (const [q0, q1, f0, f1] of [[-2.42, -2.0, 0.3, 0.86], [-1.0, -0.8, -0.05, 0.3]] as const) { const n = 6, up = r + 0.004, at = (u: number, w: number): V3 => { const q = q0 + (q1 - q0) * u, e = f0 + (f1 - f0) * w; return [Math.cos(q) * Math.cos(e) * up + DOME[0], Math.sin(q) * Math.cos(e) * up + DOME[1], Math.sin(e) * up + DOME[2]]; }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const U = (a: number) => (49 + a * 30) / 128, V = (a: number) => (34 + (1 - a) * 28) / 64; glass.quad([at(i / n, j / n), at((i + 1) / n, j / n), at((i + 1) / n, (j + 1) / n), at(i / n, (j + 1) / n)], [0, -1, 0], [1, 1, 1], -1, [[U(i / n), V(j / n)], [U((i + 1) / n), V(j / n)], [U((i + 1) / n), V((j + 1) / n)], [U(i / n), V((j + 1) / n)]]); } }
  return { body: t.mesh(b), knob: t.mesh(knob), caps, glass: t.mesh(glass) };
}
/** about the axis `k` by `a` */
const spun = (k: V3, a: number): [V3, V3, V3] => { const c = Math.cos(a), s = Math.sin(a), col = (e: V3): V3 => { const x = cross(k, e), d = k[0] * e[0] + k[1] * e[1] + k[2] * e[2]; return [0, 1, 2].map(i => e[i]! * c + x[i]! * s + k[i]! * d * (1 - c)) as V3; }; return [col([1, 0, 0]), col([0, 1, 0]), col([0, 0, 1])]; };
const FAR = (d: number): View => ({ eye: [0.55, -3.55 * d, 0.6 * d], look: [0.14, 0, -0.14], fov: 0.62 }), NEAR = (d: number): View => ({ eye: [0.72, -2.55 * d, 0.05 * d], look: [0.42, -0.2, -0.55], fov: 0.62 });
const between = (a: View, b: View, k: number): View => ({ eye: a.eye.map((x, i) => x + (b.eye[i]! - x) * k) as V3, look: a.look.map((x, i) => x + (b.look[i]! - x) * k) as V3, fov: a.fov });
const quatM = ([x, y, z, w]: readonly number[]): [V3, V3, V3] => [[1 - 2 * (y! * y! + z! * z!), 2 * (x! * y! + z! * w!), 2 * (x! * z! - y! * w!)], [2 * (x! * y! - z! * w!), 1 - 2 * (x! * x! + z! * z!), 2 * (y! * z! + x! * w!)], [2 * (x! * z! + y! * w!), 2 * (y! * z! - x! * w!), 1 - 2 * (x! * x! + y! * y!)]];
const AXLE: V3 = [0, -0.15, -0.13], WAIT = 2.6;
/** pay = the GP go in (false = there aren't enough: the knob stays shut); told = the capsule is open; by = goes up by one when the button is to turn it; `prize` = what is shown over the open capsule. */
export function CapsuleStage({ pay, told, by, prize, still, fail }: { pay: () => boolean; told: () => void; by: number; prize: ReactNode; still: boolean; fail: () => void }) {
  const now = useRef({ pay, told, still }); now.current = { pay, told, still }; const grip = useRef<HTMLDivElement>(null), tag = useRef<HTMLSpanElement>(null), cap = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null);
  const st = useRef({ knob: new Knob(), held: false, last: 0, paid: false, refused: false, auto: false, /** seconds since the capsule began to fall (-1 = none) */ out: -1, open: false, said: false, tone: 0, seen: 0, by, go: () => { /* until it stands */ } }).current;
  const cv = useScene((t, again) => {
    const M = meshes(t), H = new Tumble(); t.reach = 1.9; t.sun = norm([-0.55, -0.85, 1.1]); t.sheet(shine(), true); let at = 0, near = 0; st.go = () => { at = performance.now(); again(); };
    return {
      free() { /* with the table */ },
      frame() {
        const n = now.current, ms = performance.now(), dt = Math.min(0.05, Math.max(0.001, (ms - (at || ms)) / 1000)), K = st.knob; at = ms;
        const free = st.out < 0 || st.said; if (st.auto && free) { if (!st.paid && !st.refused) start(); if (st.paid) K.pull(5.6 * dt); else st.auto = false; }
        const w0 = K.step(dt); if (w0.teeth && free) { mini.sound('card', 0.5); if (!st.paid && K.at > 0.3) start(); }
        if (st.paid && st.out < 0 && w0.done) { st.out = 0; st.held = false; st.auto = false; mini.sound('hammer', 0.45); }
        if (st.out >= 0) { const was = st.out; if (!(st.out >= LIES - DROP && !st.open)) st.out += dt; else { st.seen += dt; if (st.seen > WAIT) opened(); } if (was < LIES - DROP - 0.5 && st.out >= LIES - DROP - 0.5) mini.sound('card'); if (!st.said && st.open && st.out > OPEN - DROP + 0.32) { st.said = true; st.paid = false; K.again(); n.told(); } }
        H.step(dt, n.still ? 0 : K.speed);
        const c = Math.cos(K.at), s = Math.sin(K.at), th: Thing[] = [{ mesh: M.body, at: { p: [0, 0, 0] } }, { mesh: M.knob, at: { p: [0, -0.115, -0.13], m: [[c, 0, -s], [0, 1, 0], [s, 0, c]] } }];
        H.p.forEach((p, i) => { const C = M.caps[i % TONES.length]!, a = { p: [DOME[0] + p[0], DOME[1] + p[1], DOME[2] + p[2]] as V3, m: quatM(H.q[i]!) }; th.push({ mesh: C.lo, at: a }, { mesh: C.hi, at: a }); });
        const T = st.out < 0 ? -1 : st.open ? DROP + st.out : Math.min(LIES, DROP + st.out), o = st.out < 0 ? null : outAt(T, MOUTH, REST); if (o) { const d = norm([REST[0] - MOUTH[0], REST[1] - MOUTH[1], 0]), ax: V3 = [-d[1], d[0], 0], m = spun(ax, -o.roll), C = M.caps[st.tone]!, lid = spun(norm([0.2, 1, 0]), -o.open * 1.9), bob = !st.open && st.seen > 0.25 ? Math.abs(Math.sin(st.seen * 5)) * 0.018 : 0, p: V3 = [o.p[0], o.p[1], o.p[2] + bob]; th.push({ mesh: C.lo, at: { p, m } }, { mesh: C.hi, at: { p: [p[0] - o.open * 0.3, p[1] + o.open * 0.06, p[2] + Math.sin(o.open * Math.PI) * 0.16], m: o.open > 0 ? lid : m } }); }
        th.push({ mesh: M.glass, at: { p: [0, 0, 0] }, veil: true });
        const wide = t.canvas.width / t.canvas.height, d = Math.max(1, 1.15 / wide), want = st.out < 0 || (st.said && T > CAPSULE_T + 1.2) ? 0 : ease((T - LIES + 0.5) / 0.5); near += (want - near) * (n.still ? 1 : Math.min(1, dt * 6)); const V = between(FAR(d), NEAR(d), near); t.draw(th, V);
        // what lies over the picture: the ring one takes hold of, the capsule to be pressed, what was in it
        const put = (e: HTMLElement | null, p: V3, r = 0) => { if (!e) return; const [x, y] = Table3D.seen(p, V, wide); e.style.left = `${x * 100}%`; e.style.top = `${y * 100}%`; if (r) { const [x1] = Table3D.seen([p[0] + r, p[1], p[2]], V, wide); e.style.width = e.style.height = `${Math.round(Math.abs(x1 - x) * 2 * (box.current?.clientWidth ?? 0))}px`; } };
        put(grip.current, AXLE, 0.34); put(tag.current, [REST[0], REST[1], REST[2] + 0.12]); put(cap.current, REST, 0.2); grip.current?.classList.toggle('rest', !st.held && !st.auto && !st.paid && (st.out < 0 || st.said)); grip.current?.classList.toggle('half', !st.held && !st.auto && st.paid && st.out < 0); if (grip.current) grip.current.style.display = st.out < 0 || st.said ? '' : 'none'; if (cap.current) cap.current.style.display = st.out >= LIES - DROP && !st.open ? '' : 'none';
        return st.held || st.auto || K.at !== K.to || (st.out >= 0 && !(st.said && T > CAPSULE_T + 1.2)) || Math.abs(want - near) > 0.002 || !H.calm;
      },
    };
  }, 0, fail);
  /** the coin goes in: what was won last is cleared away */
  function start() { if (st.paid) return; if (!now.current.pay()) { st.refused = true; st.knob.to = 0; st.knob.at = Math.min(st.knob.at, 0.3); return; } st.paid = true; st.out = -1; st.open = false; st.said = false; st.seen = 0; st.tone = Math.floor(Math.random() * TONES.length); mini.sound('coin', 0.7); }
  function opened() { if (st.open || st.out < LIES - DROP) return; st.open = true; st.out = OPEN - DROP; mini.sound('snap', 0.6); st.go(); }
  useEffect(() => { if (by === st.by) return; st.by = by; st.refused = false; st.auto = true; st.go(); }, [by, st]);
  const way = (e: PE) => { const r = box.current!.getBoundingClientRect(), g = grip.current!, x = r.left + parseFloat(g.style.left) / 100 * r.width, y = r.top + parseFloat(g.style.top) / 100 * r.height; return Math.atan2(e.clientY - y, e.clientX - x); };
  const end = () => { if (!st.held) return; st.held = false; st.knob.free(); st.go(); };
  return <div className="cap-stage" ref={box}><canvas ref={cv} className="cz-3d capsule" aria-hidden />
    <div ref={grip} className="cap-grip" role="slider" aria-label="캡슐 머신 손잡이" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} onPointerDown={e => { if (st.auto || (st.out >= 0 && !st.said) || now.current.still) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); st.held = true; st.refused = false; st.last = way(e); st.go(); }}
      onPointerMove={e => { if (!st.held) return; const a = way(e); let d = a - st.last; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; st.last = a; if (Math.abs(d) < 1.6) st.knob.pull(d, st.refused ? 0.3 : NEED); }} onPointerUp={end} onPointerCancel={end}>
      <svg viewBox="0 0 100 100" aria-hidden><path d="M22 22 A40 40 0 0 1 86 34" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" /><path d="M94 20 L88 38 L71 31" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg></div>
    <button ref={cap} className="cap-tap" style={{ display: 'none' }} aria-label="캡슐 열기" onClick={opened} />{prize && <span ref={tag} className="cap-prize">{prize}</span>}</div>;
}
