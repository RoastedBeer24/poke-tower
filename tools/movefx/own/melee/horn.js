// A butt with the head or a horn for 포켓몬 타워's 시공의 미궁 (박치기, 아이언헤드, 사념의박치기, 쪼기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HIT, pop, ring, sparks, speed } from "./_blow.js";

export const meta = {
  name: "Horn thrust",
  desc: "A point driven straight in: a short wedge of light on lines of speed, a hard little star where it stops, a ring knocked off the far side.",
  tags: ["melee", "horn", "headbutt", "peck", "thrust", "combat", "directional", "one-shot"],
  size: [128, 88],
  origin: [36, 46],
  duration: 0.36,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], reach: 36, power: 1, seed: 16 },
};

// the wedge: a long thin point, white along its spine
function wedge(p, x, L, h, C, a = 1) { for (let d = 0; d <= L; d++) { const w = Math.round(h * Math.min(1, (d + 1) / (L * 0.7))); for (let k = -w; k <= w; k++) p.dot(x - d, k, k === 0 ? WHITE : Math.abs(k) === w ? C[3] : C[5], a * (1 - (d / L) * 0.5)); } }

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach, K = o.power, L = 7 + 4 * K, h = 1.5 + K;
  if (t < HIT) { const u = t / HIT, x = X * (0.35 + 0.65 * u * u); speed(p, x - L, 0, 3, h + 1, (6 + 6 * K) * (0.4 + u), C); wedge(p, x, L, h, C); return; }
  const a = t - HIT;
  if (a < 0.08) wedge(p, X, L, h, C, 1 - a / 0.08);
  pop(p, X, 0, 4 + 4 * K, 5, 0, C, a / 0.17);
  // the ring knocked off ahead: half of one, on the far side
  const u = a / 0.2; if (u < 1) for (let g = -1.1; g <= 1.1; g += 0.07) { const r = 3 + (6 + 4 * K) * (1 - (1 - u) ** 2); p.dot(X + 2 + Math.cos(g) * r, Math.sin(g) * r, u < 0.3 ? C[6] : C[4], 1 - u); }
  sparks(p, a, X, 0, Math.round(2 + 2 * K), o.seed, 0, 0.8, 80, 160, 0.17, C);
  if (a < 0.12) p.glow(X, 0, (9 + 6 * K) * (1 - a / 0.12) + 3, a < 0.04 ? WHITE : C[5], 0.45 * (1 - a / 0.12));
}
