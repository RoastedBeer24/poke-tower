// A snatch for 포켓몬 타워's 시공의 미궁 (도둑질, 탐내다...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HIT, out } from "./_blow.js";

export const meta = {
  name: "Snatch",
  desc: "Two hooked fingers close on something just ahead and whisk it away: the hooks snap shut, a glint is plucked out and carried back, dots trailing after it.",
  tags: ["melee", "snatch", "steal", "grab", "combat", "directional", "one-shot"],
  size: [128, 88],
  origin: [36, 46],
  duration: 0.45,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#1a1420", "#3a2848", "#5c3c70", "#84589c", "#b084c4", "#dcc0e8", "#ffffff"], reach: 36, power: 1, glint: ["#b08a20", "#f2cc4a", "#fff4b0"], seed: 14 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), G = fit(o.glint, 3), X = o.reach, K = o.power, R = 5 + 3 * K;
  // the hooks: two arcs that close like pincers, then let go
  const shut = t < HIT ? (t / HIT) ** 2 : 1, fade = t < HIT + 0.06 ? 1 : 1 - (t - HIT - 0.06) / 0.1;
  if (fade > 0) for (const s of [-1, 1]) { const open = (1 - shut) * 0.9; for (let g = 0.25 + open; g <= 2.2 + open; g += 0.08) { const v = (g - 0.25 - open) / 1.95, x = X - 3 + Math.cos(g) * R * -1 + R * 0.6, y = s * Math.sin(g) * R;
    p.dot(x, y, v < 0.2 ? WHITE : v < 0.6 ? C[5] : C[3], fade); if (v < 0.5) p.dot(x - 1, y, C[4], fade); } }
  if (t < HIT) return;
  const a = t - HIT, u = a / 0.3;
  if (a < 0.05) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) p.px(X + dx, dy, WHITE);
  // what was taken: a glint carried back to the taker, hopping a little
  if (u < 1) { const x = X - (X - 8) * out(u), y = -Math.sin(u * Math.PI) * (5 + 2 * K), tw = Math.floor(a * 30) % 2;
    p.px(x, y, WHITE); for (const d of [1, 2]) { if (d === 2 && tw) continue; p.dot(x + d, y, G[2 - (d - 1)], 1); p.dot(x - d, y, G[2 - (d - 1)], 1); p.dot(x, y + d, G[2 - (d - 1)], 1); p.dot(x, y - d, G[2 - (d - 1)], 1); }
    for (let i = 1; i <= 4; i++) { const v = Math.max(0, u - i * 0.06), xx = X - (X - 8) * out(v), yy = -Math.sin(v * Math.PI) * (5 + 2 * K); p.dot(xx, yy, G[1], 0.8 - i * 0.18); }
    p.glow(x, y, 7, G[1], 0.4 * (1 - u)); }
}
