// A straight ray of any length for 포켓몬 타워's 시공의 미궁 (the beam moves), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, clamp, TAU, WHITE } from "../../core/index.js";

export const meta = {
  name: "Ray",
  desc: "A ray of any length: a white core in a coloured sheath, twisting strands, pulses running down it, a flaring mouth. Knobs: needle, cannon, jagged bolt, fan.",
  tags: ["beam", "ray", "laser", "cannon", "energy", "directional", "loop"],
  size: [400, 72],
  origin: [20, 36],
  duration: 0.6,
  loop: true,
  fps: 30,
  bg: "sky",
  options: { palette: ["#1a0b3a", "#3a1a80", "#6a30d0", "#9a5cf0", "#c8a0ff", "#ecd8ff", "#ffffff"], length: 220, width: 9, strands: 2, pulses: 3, jag: 0, fan: 0, rings: 0, seed: 3 },
};

const D = meta.duration, frac = (x) => x - Math.floor(x);

export function draw(p, t, o) {
  const C = fit(o.palette, 7), L = o.length, W = o.width, S = o.seed, ph = t / D, fr = Math.floor(t * 30 + 1e-6);
  const breathe = 1 + 0.12 * Math.sin(ph * TAU * 2);
  // the path: straight, or a bolt that jumps anew every other frame
  const pts = [[0, 0]];
  if (o.jag > 0) { const n = Math.max(3, Math.round(L / 22)), g = rng(S, fr >> 1); for (let i = 1; i < n; i++) pts.push([(L * i) / n + g.range(-4, 4), g.range(-1, 1) * o.jag]); }
  pts.push([L, 0]);
  const seg = (fn) => { for (let i = 0; i < pts.length - 1; i++) fn(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); };
  // a fan of thin rays beside the main one
  for (let j = 1; j <= o.fan; j++) for (const s of [-1, 1]) { const a = s * j * 0.055, x = Math.cos(a) * L, y = Math.sin(a) * L; p.beam(0, 0, x, y, Math.max(1.2, W * 0.28), (u, v) => (v < 0.4 ? C[6] : C[(j + (s > 0 ? 3 : 2)) % 5 + 1]), 1); p.glowLine(0, 0, x, y, W, C[3], 0.25); }
  // the sheath and the core
  seg((x0, y0, x1, y1) => p.beam(x0, y0, x1, y1, W * breathe, (u, v) => (v < 0.34 ? WHITE : v < 0.62 ? C[5] : v < 0.86 ? C[4] : C[2]), 1));
  seg((x0, y0, x1, y1) => p.glowLine(x0, y0, x1, y1, W * 2.2, C[3], 0.5));
  // strands twisting round it
  for (let j = 0; j < o.strands; j++) { let px = null, py = 0; for (let x = 2; x < L - 2; x += 2) { const y = Math.sin(x * 0.085 - ph * TAU * 3 + (j * TAU) / o.strands) * (W * 0.5 + 2.5), k = Math.cos(x * 0.085 - ph * TAU * 3 + (j * TAU) / o.strands); if (px !== null && k > -0.2) p.line(px, py, x, y, k > 0.5 ? C[6] : C[5]); px = x; py = y; } }
  // pulses running down it
  for (let i = 0; i < o.pulses; i++) { const x = L * frac(ph + i / o.pulses), r = W * 0.5 + 1.5; p.ellipse(x, 0, r * 1.5, r, WHITE); p.glow(x, 0, W * 2, C[5], 0.5); }
  // rings it passes through, widening as they are left behind
  for (let i = 0; i < o.rings; i++) { const u = frac(ph * 2 + i / o.rings), x = L * (0.12 + 0.8 * (i + 0.5) / o.rings), r = W * (0.7 + u * 1.5); p.ellipse(x, 0, r * 0.38, r, C[5], 0); p.arc(x, 0, r, 1.2, -1.2, 1.2, u < 0.5 ? C[6] : C[4], 1 - u); p.arc(x, 0, r, 1.2, Math.PI - 1.2, Math.PI + 1.2, C[3], (1 - u) * 0.7); }
  // the mouth flares, the end sprays
  p.circle(0, 0, W * 0.62 * breathe, WHITE); p.ring(0, 0, W * 0.8 * breathe, 1, C[5]); p.glow(0, 0, W * 3.2, C[4], 0.6);
  p.circle(L, 0, W * 0.5, WHITE); p.glow(L, 0, W * 3, C[5], 0.6);
  for (let i = 0; i < 9; i++) { const g = rng(S + 9, i, Math.floor(ph * 6 + i / 9)), u = frac(ph * 6 + i / 9), a = Math.PI + g.range(-1.25, 1.25), d = 3 + u * g.range(8, 18); p.dot(L + Math.cos(a) * d, Math.sin(a) * d, u < 0.4 ? WHITE : u < 0.7 ? C[5] : C[3], clamp(1.4 - u * 1.4)); }
}
