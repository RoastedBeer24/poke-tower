// A stomp for 포켓몬 타워's 시공의 미궁 (짓밟기, 분함의발구르기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HIT, ring, dust, chips } from "./_blow.js";

export const meta = {
  name: "Stomp",
  desc: "A foot comes down just ahead: a short streak from above, a flat ring running out over the floor, dust rolling away low, a pebble or two hopping.",
  tags: ["melee", "stomp", "foot", "ground", "hit", "combat", "directional", "one-shot"],
  size: [136, 88],
  origin: [36, 50],
  duration: 0.5,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a2c1c", "#6e5434", "#a07c4c", "#c8a468", "#e6cc92", "#f6ecc4", "#ffffff"], reach: 36, power: 1, dust: "#cbbfa8", stone: ["#d8cdb8", "#a89a84", "#6e6456"], seed: 11 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.72, K = o.power, Y = 7;
  if (t < HIT) { const u = t / HIT, y = -10 + (Y + 10) * u * u; for (let d = 0; d < 7 + 3 * K; d++) for (const dx of [-1, 0, 1]) p.dot(X + dx, y - d, d < 2 ? WHITE : dx ? C[4] : C[5], 1 - d / (7 + 3 * K)); return; }
  const a = t - HIT;
  ring(p, X, Y, 3, 9 + 7 * K, 0.38, C, a / (0.26 + 0.06 * K));
  if (K > 1.1) ring(p, X, Y, 2, 5 + 4 * K, 0.38, C, (a - 0.05) / 0.24);
  dust(p, a, X, Y, 4 + Math.round(2 * K), o.seed, 2.6 + K, 11 + 5 * K, 0.4, fit([o.dust], 1)[0]);
  chips(p, a, X, Y - 1, 1 + Math.round(K), o.seed + 4, -Math.PI / 2, 0.9, 70, 130, 430, 0.36, fit(o.stone, 3), 1);
  if (a < 0.05) for (let dx = -3 - K; dx <= 3 + K; dx++) p.px(X + dx, Y, WHITE);
  if (a < 0.14) p.glow(X, Y - 2, (10 + 6 * K) * (1 - a / 0.14) + 3, C[5], 0.4 * (1 - a / 0.14));
}
