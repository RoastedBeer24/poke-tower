// A scratch for 포켓몬 타워's 시공의 미궁 (할퀴기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, WHITE } from "../../core/index.js";
import { HIT } from "./_blow.js";

export const meta = {
  name: "Scratch",
  desc: "Three short claw marks raked down across whatever stands in front: thin slanted strokes, white where they bite, drawn one a hair after the other and gone at once.",
  tags: ["melee", "scratch", "claw", "rake", "hit", "combat", "directional", "one-shot"],
  size: [128, 88],
  origin: [36, 46],
  duration: 0.34,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], reach: 36, power: 1, marks: 3, seed: 22 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.9, K = o.power, L = 6 + 4 * K, n = o.marks;
  for (let i = 0; i < n; i++) {
    const a = t - i * 0.022; if (a < 0) continue;
    const head = Math.min(1, a / HIT) ** 0.8, fade = a < HIT + 0.05 ? 1 : 1 - (a - HIT - 0.05) / 0.14; if (fade <= 0) continue;
    const ox = X + (i - (n - 1) / 2) * (3 + K), x0 = ox + L * 0.45, y0 = -L, x1 = ox - L * 0.45, y1 = L;
    for (let v = 0; v <= head; v += 0.03) { const w = Math.sin(v * Math.PI), x = x0 + (x1 - x0) * v + Math.sin(v * 3) * 1.2, y = y0 + (y1 - y0) * v;
      p.dot(x, y, w > 0.6 ? WHITE : w > 0.3 ? C[5] : C[4], fade); if (w > 0.75 && K > 0.7) p.dot(x + 1, y, C[5], fade); }
  }
  if (t < HIT) return;
  const a = t - HIT;
  for (let i = 0; i < 2 + Math.round(K); i++) { const r = rng(o.seed, i), life = r.range(0.1, 0.18); if (a >= life) continue; const u = a / life, x = X + r.range(-5, 5) - u * r.range(2, 8), y = r.range(-4, 6) + u * r.range(4, 10); p.dot(x, y, u < 0.5 ? WHITE : C[5], 1 - u); }
  if (a < 0.1) p.glow(X, 0, 8 + 4 * K, C[5], 0.3 * (1 - a / 0.1));
}
