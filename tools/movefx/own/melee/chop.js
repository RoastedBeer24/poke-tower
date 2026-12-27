// A chop for 포켓몬 타워's 시공의 미궁 (깨트리기, 지옥찌르기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, WHITE } from "../../core/index.js";
import { HIT, pop, chips, sparks } from "./_blow.js";

export const meta = {
  name: "Chop",
  desc: "The edge of a hand comes straight down in front: one bright stroke, a crack where it stops, and what it split flies apart in a few pieces.",
  tags: ["melee", "chop", "hand", "break", "hit", "combat", "directional", "one-shot"],
  size: [128, 96],
  origin: [36, 56],
  duration: 0.42,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#4a1712", "#a8321c", "#e0561d", "#ff8a2a", "#ffc24a", "#fff0a6", "#ffffff"], reach: 36, power: 1, stone: ["#d8cdb8", "#a89a84", "#6e6456"], seed: 8 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach, K = o.power, top = -(12 + 7 * K), bot = 4;
  // the stroke: from above and a little behind down to the spot; it stays a moment as a bright line
  const u = Math.min(1, t / HIT), y1 = top + (bot - top) * u * u, fade = t < HIT ? 1 : 1 - (t - HIT) / 0.16;
  if (fade > 0) {
    const y0 = t < HIT ? Math.max(top, y1 - (10 + 6 * K)) : top + (bot - top) * Math.min(0.8, (t - HIT) / 0.2);
    for (let y = y0; y <= y1; y += 0.5) { const v = (y - y0) / Math.max(1, y1 - y0), x = X - 6 + 6 * ((y - top) / (bot - top)); p.dot(x, y, v > 0.5 ? WHITE : C[5], fade * (0.4 + 0.6 * v)); p.dot(x - 1, y, C[5], fade * (0.2 + 0.8 * v)); p.dot(x + 1, y, C[4], fade * v); p.dot(x - 2, y, C[3], fade * v * 0.8); }
  }
  if (t < HIT) return;
  const a = t - HIT;
  // the crack: a jagged line both ways from the spot
  const L = 6 + 5 * K, ca = a / 0.24;
  if (ca < 1) for (const s of [-1, 1]) { const r = rng(o.seed, s + 2); let x = X, y = bot; for (let i = 0; i < L * Math.min(1, ca * 3); i++) { x += s; if (i % 2) y += r.pick([-1, 0, 1]); p.dot(x, y, ca < 0.3 ? WHITE : C[5], 1 - ca); } }
  pop(p, X, bot, 3 + 3 * K, 4, -Math.PI / 4, C, a / 0.16);
  chips(p, a, X, bot - 1, Math.round(2 + 2 * K), o.seed + 5, -Math.PI / 2, 1.2, 70, 150, 430, 0.4, fit(o.stone, 3), 1 + Math.round(K));
  sparks(p, a, X, bot, 2, o.seed, -Math.PI / 2, 1.1, 80, 150, 0.16, C);
  if (a < 0.12) p.glow(X, bot, (9 + 6 * K) * (1 - a / 0.12) + 3, a < 0.04 ? WHITE : C[5], 0.45 * (1 - a / 0.12));
}
