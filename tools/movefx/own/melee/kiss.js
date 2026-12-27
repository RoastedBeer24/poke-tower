// A kiss for 포켓몬 타워's 시공의 미궁 (드레인키스, 천사의키스...), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, WHITE } from "../../core/index.js";
import { HIT, heart } from "./_blow.js";

export const meta = {
  name: "Kiss",
  desc: "A heart pops where the kiss lands, swelling past its size and settling, then two small ones float up from it and fade.",
  tags: ["melee", "kiss", "heart", "charm", "combat", "directional", "one-shot"],
  size: [128, 96],
  origin: [36, 56],
  duration: 0.6,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#6a2848", "#a83c6c", "#dc5c94", "#f48cb8", "#fcbcd8", "#ffe4f0", "#ffffff"], reach: 36, power: 1, seed: 20 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach, K = o.power, S = 3.2 + 1.6 * K;
  if (t < HIT) { const u = t / HIT; for (let i = 0; i < 3; i++) p.dot(X - 10 + 10 * u - i * 3, -2, C[5], 1 - i * 0.3); return; }
  const a = t - HIT, u = a / 0.34;
  if (u < 1) { const s = S * (u < 0.25 ? 0.5 + 2.6 * u : 1.15 - 0.15 * Math.min(1, (u - 0.25) * 3)); heart(p, X, -3 - u * 3, s, C, u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3); if (a < 0.05) p.glow(X, -3, S * 3, WHITE, 0.5); p.glow(X, -3 - u * 3, S * 2.4, C[4], 0.35 * (1 - u)); }
  for (let i = 0; i < 2; i++) { const b = a - 0.1 - i * 0.08, life = 0.34; if (b < 0 || b >= life) continue; const v = b / life, r = rng(o.seed, i); heart(p, X + (i ? 6 : -5) + Math.sin(v * 5 + i) * 2, -6 - v * 14, 1.9 + 0.5 * K, C, 1 - v); void r; }
  // a sparkle or two beside it
  for (let i = 0; i < 2 + Math.round(K); i++) { const r = rng(o.seed + 5, i), b = a - r.range(0, 0.15), life = 0.2; if (b < 0 || b >= life) continue; const x = X + r.range(-9, 9), y = -3 + r.range(-9, 5); p.px(x, y, WHITE); if (b < life * 0.6) { p.dot(x + 1, y, C[5], 1); p.dot(x - 1, y, C[5], 1); p.dot(x, y + 1, C[5], 1); p.dot(x, y - 1, C[5], 1); } }
}
