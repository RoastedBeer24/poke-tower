// The capsule machine as a solid thing (table3d.ts draws, game/games/machineMotion.ts moves): a dome full of capsules, a knob that turns twice, one that rolls out and opens. gp.ts has already decided what is in it. The capsules
// are plain two-tone eggs in pale colours, nobody's ball; what was won is shown as its own picture over the open one.
import { useRef, useState, type ReactNode } from 'react';
import { CAP_R, CAPSULE_T, DOME_R, heap, knobAt, LIES, outAt, shakeAt } from '../../../game/games/machineMotion';
import type { V3 } from '../../../game/games/tableMotion';
import { BRASS, ease, useScene } from './Casino3d';
import { Build, cross, norm, rgb, Table3D, type Thing, type View } from './table3d';

const TONES: V3[] = ['#5fc7b4', '#f2a65a', '#8f8be0', '#f08aa8', '#7cc36a', '#5aa9e6'].map(rgb), DOME: V3 = [0, 0.36, 0.42], FLOOR = -0.95, MOUTH: V3 = [0, -0.02, -0.52], REST: V3 = [0.5, -0.72, FLOOR + CAP_R];
const BODY = rgb('#2f7f8f'), BODY2 = rgb('#246776'), CREAM = rgb('#fff3d8'), DARK = rgb('#14222e');
function put(into: Build, b: Build, at: V3, q: (p: V3) => V3 = p => p) { for (let i = 0; i < b.v.length; i += 12) { const v = b.v, p = q([v[i]!, v[i + 1]!, v[i + 2]!]), m = q([v[i + 3]!, v[i + 4]!, v[i + 5]!]); into.v.push(p[0] + at[0], p[1] + at[1], p[2] + at[2], ...m, ...v.slice(i + 6, i + 12)); } }
const front = (p: V3): V3 => [p[0], -p[2], p[1]];
/** a sheet with one soft white patch: the shine on the glass */
function shine() { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d')!, q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,.12)'); g.fillStyle = q; g.beginPath(); g.roundRect(4, 2, 56, 60, 26); g.fill(); return cv; }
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
  for (let k = 0; k < 4; k++) { const q = k * Math.PI / 2 + Math.PI / 4, w = 0.012; let last: V3 | null = null; for (let i = 0; i <= 12; i++) { const e = -0.2 + i / 12 * 1.28, p: V3 = [Math.cos(q) * Math.cos(e) * r, Math.sin(q) * Math.cos(e) * r, Math.sin(e) * r]; if (last) { const s: V3 = [-Math.sin(q) * w, Math.cos(q) * w, 0], n = norm(p); bowl.quad([[last[0] - s[0], last[1] - s[1], last[2]], [last[0] + s[0], last[1] + s[1], last[2]], [p[0] + s[0], p[1] + s[1], p[2]], [p[0] - s[0], p[1] - s[1], p[2]]], n, BRASS, 0.92); } last = p; } }
  put(b, bowl, DOME);
  const knob = new Build(), kn = new Build(); kn.lathe([[0.15, 0], [0.155, 0.03], [0.13, 0.045], [0, 0.045]], () => [rgb('#e8edf5'), 0.9], 40); kn.box(-0.125, -0.028, 0.04, 0.125, 0.028, 0.12, rgb('#d8414f'), 0.6); put(knob, kn, [0, 0, 0], front);
  const half = (r2: number, up: boolean) => { const l = Array.from({ length: 9 }, (_, i): [number, number] => { const q = i / 8 * Math.PI / 2; return up ? [Math.cos(q) * r2, Math.sin(q) * r2] : [Math.sin(q) * r2, -Math.cos(q) * r2]; }); return l; };
  const caps = TONES.map(c => { const lo = new Build(), hi = new Build(), pale = c.map(x => 0.62 + x * 0.38) as V3; lo.lathe(half(CAP_R, false), () => [c, 0.6], 28); lo.lathe([[CAP_R * 1.03, -0.008], [CAP_R * 1.03, 0.006]], () => [c, 0.5], 28); lo.lathe([[0, -0.03], [CAP_R * 0.94, 0.002]], () => [c.map(x => x * 0.55) as V3, 0.1], 28); hi.lathe(half(CAP_R, true), () => [pale, 0.75], 28); hi.lathe([[CAP_R * 0.94, 0.004], [0, 0.05]], () => [pale.map(x => x * 0.7) as V3, 0.1], 28); return { lo: t.mesh(lo), hi: t.mesh(hi) }; });
  const glass = new Build(); for (const [q0, q1, e0, e1] of [[-2.35, -2.05, 0.28, 0.85], [-1.95, -1.85, 0.34, 0.8], [-0.95, -0.82, 0.05, 0.42]] as const) for (let i = 0; i < 5; i++) { const at = (q: number, e: number): V3 => [Math.cos(q) * Math.cos(e) * r + DOME[0], Math.sin(q) * Math.cos(e) * r + DOME[1], Math.sin(e) * r + DOME[2]], a0 = e0 + (e1 - e0) * i / 5, a1 = e0 + (e1 - e0) * (i + 1) / 5; glass.quad([at(q0, a0), at(q1, a0), at(q1, a1), at(q0, a1)], [0, -1, 0], [1, 1, 1], -1, [[0, 1 - i / 5], [1, 1 - i / 5], [1, 1 - (i + 1) / 5], [0, 1 - (i + 1) / 5]]); }
  return { body: t.mesh(b), knob: t.mesh(knob), caps, glass: t.mesh(glass) };
}
/** about the axis `k` by `a` */
const spun = (k: V3, a: number): [V3, V3, V3] => { const c = Math.cos(a), s = Math.sin(a), col = (e: V3): V3 => { const x = cross(k, e), d = k[0] * e[0] + k[1] * e[1] + k[2] * e[2]; return [0, 1, 2].map(i => e[i]! * c + x[i]! * s + k[i]! * d * (1 - c)) as V3; }; return [col([1, 0, 0]), col([0, 1, 0]), col([0, 0, 1])]; };
const FAR = (d: number): View => ({ eye: [0.55, -3.3 * d, 0.62 * d], look: [0.12, 0, -0.01], fov: 0.62 }), NEAR = (d: number): View => ({ eye: [0.72, -2.55 * d, 0.05 * d], look: [0.42, -0.2, -0.55], fov: 0.62 });
const between = (a: View, b: View, k: number): View => ({ eye: a.eye.map((x, i) => x + (b.eye[i]! - x) * k) as V3, look: a.look.map((x, i) => x + (b.look[i]! - x) * k) as V3, fov: a.fov });
/** `round` goes up by one for every spin; `prize` = what is shown over the open capsule (when it has been told). */
export function CapsuleStage({ round, prize, still, fail }: { round: number; prize: ReactNode; still: boolean; fail: () => void }) {
  const now = useRef({ round, still }); now.current = { round, still }; const [asp, setAsp] = useState(1.4);
  const cv = useScene(t => {
    const M = meshes(t), H = heap(), ways = H.map((_, i) => spun(norm([Math.sin(i * 7.1), Math.cos(i * 3.7), Math.sin(i * 2.3)]), i * 2.4)); t.reach = 1.9; t.sun = norm([-0.55, -0.85, 1.1]); t.sheet(shine(), true);
    let seen = 0, tone = 0;
    return {
      free() { /* with the table */ },
      frame(time) {
        const n = now.current; if (n.round !== seen) { seen = n.round; tone = Math.floor(Math.random() * TONES.length); } const T = !seen ? -1 : n.still ? 99 : time, sh = n.still ? 0 : shakeAt(T);
        const k = knobAt(n.still ? 0 : T), c = Math.cos(k), s = Math.sin(k), th: Thing[] = [{ mesh: M.body, at: { p: [0, 0, 0] } }, { mesh: M.knob, at: { p: [0, -0.115, -0.13], m: [[c, 0, -s], [0, 1, 0], [s, 0, c]] } }];
        H.forEach((p, i) => { const f = T * 23 + i * 1.9, at: V3 = [DOME[0] + p[0] + Math.sin(f) * 0.012 * sh, DOME[1] + p[1] + Math.cos(f * 1.3) * 0.012 * sh, DOME[2] + p[2] + Math.abs(Math.sin(f * 0.8)) * 0.022 * sh], C = M.caps[i % TONES.length]!; th.push({ mesh: C.lo, at: { p: at, m: ways[i]! } }, { mesh: C.hi, at: { p: at, m: ways[i]! } }); });
        const o = outAt(T, MOUTH, REST); if (o) { const d = norm([REST[0] - MOUTH[0], REST[1] - MOUTH[1], 0]), ax: V3 = [-d[1], d[0], 0], m = spun(ax, -o.roll), C = M.caps[tone]!, lid = spun(norm([0.2, 1, 0]), -o.open * 1.9); th.push({ mesh: C.lo, at: { p: o.p, m } }, { mesh: C.hi, at: { p: [o.p[0] - o.open * 0.3, o.p[1] + o.open * 0.06, o.p[2] + Math.sin(o.open * Math.PI) * 0.16 + o.open * 0.0], m: o.open > 0 ? lid : m } }); }
        th.push({ mesh: M.glass, at: { p: [0, 0, 0] } });
        const w = t.canvas.width / t.canvas.height; if (Math.abs(w - asp) > 0.01) setAsp(w); const d = Math.max(1, 1.15 / w); t.draw(th, between(FAR(d), NEAR(d), o ? ease((T - LIES + 0.5) / 0.7) : 0));
        return !!seen && !n.still && T < CAPSULE_T + 0.2;
      },
    };
  }, round, fail);
  const d = Math.max(1, 1.15 / asp), [x, y] = Table3D.seen([REST[0], REST[1], REST[2] + 0.12], NEAR(d), asp);
  return <div className="cap-stage"><canvas ref={cv} className="cz-3d capsule" aria-hidden />{prize && <span className="cap-prize" style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>{prize}</span>}</div>;
}
