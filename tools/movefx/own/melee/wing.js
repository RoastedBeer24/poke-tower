// Wings struck forward for 포켓몬 타워's 시공의 미궁 (강철날개, 더블윙, 날개치기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, WHITE } from "../../core/index.js";
import { HIT, pop, sweep } from "./_blow.js";

export const meta = {
  name: "Wing strike",
  desc: "Two wings clapped together in front, one from above and one from below, each a band ribbed with feathers: they meet with a small knock and let a few feathers go.",
  tags: ["melee", "wing", "feather", "hit", "combat", "directional", "one-shot"],
  size: [136, 120],
  origin: [48, 60],
  duration: 0.5,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#2c3848", "#4c607c", "#7890ac", "#a4bcd4", "#ccdcec", "#eef4fa", "#ffffff"], reach: 36, power: 1, seed: 13 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.9, K = o.power, T = HIT * 1.5;
  const head = t < T ? (t / T) ** 1.3 : 1, fade = t < T ? 1 : 1 - (t - T) / 0.18;
  for (const s of [-1, 1]) {
    sweep(p, 0, 0, X, 1, 1.5 * s, 0.12 * s, head, 0.85, 1.6 + 1.4 * K, C, fade);
    // the feathers: short strokes standing off the band behind its head
    if (fade > 0) for (let i = 1; i <= 4; i++) { const a = 1.5 * s + (0.12 * s - 1.5 * s) * head + s * i * 0.2 * Math.min(1, head * 2), c = Math.cos(a), n = Math.sin(a), L = (3 + 1.5 * K) * (1 - i * 0.12); if (Math.abs(a) > 1.5) continue;
      for (let d = 0; d < L; d += 0.5) p.dot(c * (X + 1 + d) - n * s * d * 0.6, n * (X + 1 + d) + c * s * d * 0.6, d < 1 ? C[6] : C[4], fade * (1 - d / L)); }
  }
  if (t < HIT) return;
  const a = t - HIT;
  pop(p, X, 0, 4 + 4 * K, 4, 0, C, a / 0.18);
  // feathers let go: they drift down, rocking
  for (let i = 0; i < 3 + Math.round(K); i++) { const r = rng(o.seed, i), life = r.range(0.3, 0.42); if (a >= life) continue; const u = a / life, x = X - 4 + r.range(-8, 8) + Math.sin(u * 7 + i) * 2.5, y = r.range(-10, 6) + u * 12, tilt = Math.sin(u * 7 + i) > 0 ? 1 : -1;
    p.dot(x, y, C[6], 1 - u); p.dot(x + tilt, y - 1, C[5], 1 - u); p.dot(x - tilt, y + 1, C[4], 1 - u); }
  if (a < 0.14) p.glow(X, 0, (10 + 6 * K) * (1 - a / 0.14) + 4, a < 0.04 ? WHITE : C[5], 0.4 * (1 - a / 0.14));
}
