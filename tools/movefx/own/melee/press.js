// A body dropped on the spot for 포켓몬 타워's 시공의 미궁 (누르기, 헤비봄버, 히트스탬프, 바디프레스...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HIT, ring, dust, chips, out } from "./_blow.js";

export const meta = {
  name: "Body press",
  desc: "A heavy body comes down in front: the floor flashes flat under it, two rings run out low, dust rolls away all round and bits of the floor jump.",
  tags: ["melee", "press", "slam", "body", "ground", "combat", "directional", "one-shot"],
  size: [168, 104],
  origin: [44, 60],
  duration: 0.6,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], reach: 36, power: 1, dust: "#cbbfa8", stone: ["#d8cdb8", "#a89a84", "#6e6456"], seed: 15 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.7, K = o.power, Y = 7, W = 9 + 7 * K;
  if (t < HIT) { // the shadow of what is coming, closing in
    const u = t / HIT, w = W * (1.3 - 0.5 * u); for (let dx = -w; dx <= w; dx++) { const h = Math.sqrt(1 - (dx / w) ** 2) * w * 0.36; for (let dy = -h; dy <= h; dy++) p.blend(X + dx, Y + dy, C[0], 0.25 + 0.3 * u); }
    for (let d = 0; d < 6 + 4 * K; d++) for (let dx = -2; dx <= 2; dx++) p.dot(X + dx * 2, Y - 14 + 12 * u * u - d, C[4], (1 - d / (6 + 4 * K)) * 0.7);
    return; }
  const a = t - HIT;
  if (a < 0.06) { const w = W * 0.9; for (let dx = -w; dx <= w; dx++) { const h = Math.sqrt(1 - (dx / w) ** 2) * w * 0.3; for (let dy = -h; dy <= h; dy++) p.dot(X + dx, Y + dy, WHITE, 1 - a / 0.06); } }
  ring(p, X, Y, 4, W + 8 + 6 * K, 0.38, C, a / (0.3 + 0.08 * K));
  ring(p, X, Y, 2, W + 2, 0.38, C, (a - 0.06) / 0.28);
  dust(p, a, X, Y, 6 + Math.round(3 * K), o.seed, 3 + 1.3 * K, W + 6, 0.5, fit([o.dust], 1)[0]);
  chips(p, a, X, Y - 1, 3 + Math.round(2 * K), o.seed + 4, -Math.PI / 2, 1.1, 80, 170, 430, 0.42, fit(o.stone, 3), 2);
  if (a < 0.18) p.glow(X, Y - 3, (14 + 9 * K) * (1 - out(a / 0.18)) + 4, C[5], 0.45 * (1 - a / 0.18));
}
