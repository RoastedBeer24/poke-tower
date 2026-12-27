// A lick for 포켓몬 타워's 시공의 미궁 (핥기), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, WHITE } from "../../core/index.js";
import { HIT } from "./_blow.js";

export const meta = {
  name: "Lick",
  desc: "A long tongue flicked up the front of whatever is there: a thick wet stroke, pale along its top, that curls at its tip and is gone, a few drops left to fall.",
  tags: ["melee", "lick", "tongue", "wet", "combat", "directional", "one-shot"],
  size: [128, 96],
  origin: [36, 52],
  duration: 0.5,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3c1c4c", "#6c2c7c", "#9c44a8", "#c468c8", "#e49ce0", "#f8d4f4", "#ffffff"], tongue: ["#8c2850", "#d4487c", "#f484a8", "#ffc4d4"], reach: 36, power: 1, seed: 19 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), G = fit(o.tongue, 4), X = o.reach, K = o.power, T = HIT * 1.6;
  const head = Math.min(1, t / T) ** 1.2, fade = t < T + 0.05 ? 1 : 1 - (t - T - 0.05) / 0.14, w0 = 1.6 + 1.2 * K;
  // the tongue: from the mouth out and up, curling over at the tip
  if (fade > 0) for (let v = 0; v <= head; v += 0.012) { const x = 6 + (X - 4) * v, y = 4 - 9 * v * v - Math.sin(v * 3.1) * 3 + (v > 0.85 ? -(v - 0.85) * 20 : 0), w = w0 * (0.7 + 0.5 * Math.sin(v * 3.1));
    for (let k = -w; k <= w; k += 0.5) p.dot(x + (v > 0.85 ? -(v - 0.85) * 14 : 0), y + k, k < -w * 0.4 ? G[3] : k > w * 0.5 ? G[0] : v > head - 0.08 ? G[2] : G[1], fade); }
  if (t < HIT) return;
  const a = t - HIT;
  // drops: flung up from the stroke, falling
  for (let i = 0; i < 3 + Math.round(K); i++) { const r = rng(o.seed, i), life = r.range(0.24, 0.38); if (a >= life) continue; const u = a / life, x = X - 10 + r.range(0, 12) + r.range(-10, 14) * u, y = -4 + r.range(-4, 2) - 22 * u + 50 * u * u;
    p.dot(x, y, u < 0.5 ? WHITE : C[5], 1 - u * 0.6); p.dot(x, y + 1, C[4], 1 - u); }
  if (a < 0.12) p.glow(X - 2, -4, 9 + 4 * K, C[4], 0.3 * (1 - a / 0.12));
}
