// A kick for 포켓몬 타워's 시공의 미궁 (로킥, 브레이즈킥, 메가톤킥, 무릎차기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HIT, pop, sweep, sparks, dust } from "./_blow.js";

export const meta = {
  name: "Kick",
  desc: "A leg swung up from below in a thick short crescent, bright on its leading edge: it lands in front with a small star and sparks; low, it sweeps in flat and close and raises dust.",
  tags: ["melee", "kick", "leg", "sweep", "hit", "combat", "directional", "one-shot"],
  size: [136, 104],
  origin: [44, 52],
  duration: 0.42,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#4a1712", "#a8321c", "#e0561d", "#ff8a2a", "#ffc24a", "#fff0a6", "#ffffff"], reach: 36, power: 1, low: false, wide: false, dust: "#cbbfa8", seed: 6 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.92, K = o.power, low = o.low;
  const a0 = o.wide ? 2.6 : low ? 1.9 : 1.25, a1 = o.wide ? -1.3 : low ? -0.5 : -0.55, sy = low ? 0.55 : 1, cy = low ? 0 : 2, T = HIT * 1.5;
  const head = t < T ? (t / T) ** 1.5 : 1, fade = t < T ? 1 : 1 - (t - T) / 0.16;
  sweep(p, 0, cy, X, sy, a0, a1, head, 0.8, 2.2 + 1.6 * K, C, fade);
  if (t < HIT) return;
  const a = t - HIT, hx = X, hy = low ? cy : 0;
  pop(p, hx, hy, 4 + 4 * K, 5, 0.4, C, a / (0.18 + 0.05 * K));
  sparks(p, a, hx, hy, Math.round(2 + 2 * K), o.seed, low ? -0.4 : -0.9, 0.8, 70, 150 + 40 * K, 0.2, C);
  if (low) dust(p, a, hx - 4, 2, 4, o.seed + 3, 3 + K, 12, 0.34, fit([o.dust], 1)[0]);
  if (a < 0.14) p.glow(hx, hy, (10 + 7 * K) * (1 - a / 0.14) + 4, a < 0.04 ? WHITE : C[5], 0.45 * (1 - a / 0.14));
}
