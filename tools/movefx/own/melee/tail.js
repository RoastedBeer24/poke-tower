// A tail swung round for 포켓몬 타워's 시공의 미궁 (아이언테일, 아쿠아테일, 드래곤테일, 힘껏치기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HIT, pop, sweep, sparks } from "./_blow.js";

export const meta = {
  name: "Tail swing",
  desc: "A tail whipped round the front from one side to the other: a broad band, thickest where it passes ahead, an echo of it a beat behind, a knock where its tip meets something.",
  tags: ["melee", "tail", "sweep", "hit", "combat", "directional", "one-shot"],
  size: [136, 120],
  origin: [48, 60],
  duration: 0.42,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#1c2a4a", "#2c4c8c", "#3c76c0", "#58a2e0", "#8cccf4", "#d0ecff", "#ffffff"], reach: 36, power: 1, seed: 12 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.9, K = o.power, T = HIT * 2;
  const head = t < T ? (t / T) ** 1.3 : 1, fade = t < T ? 1 : 1 - (t - T) / 0.16;
  // the echo first, so the tail itself lies over it
  if (t > 0.03) sweep(p, 0, 1, X - 4, 0.8, 1.35, -1.2, Math.min(1, ((t - 0.03) / T) ** 1.3), 0.6, 1 + K, [C[0], C[1], C[2], C[2], C[3], C[4], C[5]], fade * 0.7);
  sweep(p, 0, 1, X, 0.8, 1.35, -1.2, head, 0.9, 2.6 + 2 * K, C, fade);
  if (t < HIT) return;
  const a = t - HIT;
  pop(p, X, 1, 4 + 4 * K, 5, 0.2, C, a / (0.18 + 0.05 * K));
  sparks(p, a, X, 1, Math.round(2 + 2 * K), o.seed, -0.5, 1, 70, 150 + 40 * K, 0.2, C);
  if (a < 0.14) p.glow(X, 1, (11 + 7 * K) * (1 - a / 0.14) + 4, a < 0.04 ? WHITE : C[5], 0.45 * (1 - a / 0.14));
}
