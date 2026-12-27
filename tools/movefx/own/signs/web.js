// A web, for 포켓몬 타워's 시공의 미궁 (일렉트릭네트, 실뿜기), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, clamp, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Web",
  desc: "A web thrown out over the ground round a body: spokes run out from the middle, sagging threads join them ring after ring, beads glint along it, and it frays away from the rim.",
  tags: ["web", "net", "thread", "trap", "status", "area", "ground", "one-shot"],
  size: [256, 256],
  origin: [128, 128],
  duration: 0.9,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], reach: 60, spokes: 8, rings: 3, beads: true, seed: 34 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.reach, n = o.spokes, grow = 1 - (1 - clamp(t / 0.16)) ** 2, fade = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.35; if (fade <= 0) return;
  const ang = (i) => (i / n) * TAU + rng(o.seed, i).range(-0.12, 0.12), len = (i) => R * rng(o.seed + 1, i).range(0.82, 1);
  for (let i = 0; i < n; i++) { const g = ang(i), L = len(i) * grow; for (let d = 3; d <= L; d += 0.5) { if (fade < 1 && d / R > 0.35 + fade * 0.65) break; p.dot(Math.cos(g) * d, Math.sin(g) * d, d < L * 0.3 ? WHITE : C[5], 1); } }
  for (let k = 1; k <= o.rings; k++) { const f = k / (o.rings + 0.35); if (grow < f || (fade < 1 && f > 0.35 + fade * 0.65)) continue;
    for (let i = 0; i < n; i++) { const g0 = ang(i), g1 = ang((i + 1) % n) + (i === n - 1 ? TAU : 0), r0 = len(i) * f, r1 = len((i + 1) % n) * f, m = Math.max(6, Math.round(R * f * (g1 - g0)));
      for (let j = 0; j <= m; j++) { const v = j / m, g = g0 + (g1 - g0) * v, r = (r0 + (r1 - r0) * v) * (1 - 0.13 * Math.sin(v * Math.PI)); p.dot(Math.cos(g) * r, Math.sin(g) * r, C[4], j % 4 === 3 ? 0.5 : 1); }
      if (o.beads && (i + k) % 2 === 0 && Math.floor(t * 12 + i + k) % 3) { const g = (g0 + g1) / 2, r = ((r0 + r1) / 2) * 0.87; p.dot(Math.cos(g) * r, Math.sin(g) * r, WHITE, 1); } } }
  if (t < 0.1) p.glow(0, 0, 14, C[5], 0.5 * (1 - t / 0.1));
}
