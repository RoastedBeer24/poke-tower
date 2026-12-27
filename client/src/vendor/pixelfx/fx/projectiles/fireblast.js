// A blast of fire with five arms for 포켓몬 타워's 시공의 미궁 (불대문자), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, WHITE } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Five-armed fire", desc: "A burning sign that flies upright: one arm of flame up, two out to the sides, two down and apart, each licking and flickering from a white-hot middle, embers falling away behind.",
  tags: ["projectile", "fire", "flame", "sign", "blast", "directional", "loop"], ...HEAD, size: [112, 64], origin: [84, 32],
  options: { palette: ["#4a1712", "#a8321c", "#e0561d", "#ff8a2a", "#ffc24a", "#fff0a6", "#ffffff"], size: 9, seed: 20 } };

const ARMS = [[0, -1], [-0.95, -0.25], [0.95, -0.25], [-0.62, 0.9], [0.62, 0.9]];
export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, fr = Math.floor(t * 30);
  wakeBits(t, 8, o.seed, R, (x, y, k) => { p.dot(x, y - k * 5, k < 0.3 ? C[5] : k < 0.6 ? C[4] : C[2], 1 - k); if (k < 0.3) p.dot(x, y - k * 5 - 1, C[4], 1); }, 120);
  ARMS.forEach(([ax, ay], i) => {
    const r = rng(o.seed, i, fr % 6), L = R * (1 + 0.16 * Math.sin((t / 0.5) * Math.PI * 2 * 2 + i * 1.7)) * (i === 0 ? 1.1 : 1);
    for (let d = 0; d <= L; d += 0.5) { const v = d / L, w = (2.4 * (1 - v) + 0.4) * (R / 9), wob = Math.sin(v * 5 + t * 40 + i) * v * 1.4 + r.range(-0.3, 0.3), nx = -ay, ny = ax;
      for (let k = -w; k <= w; k += 0.5) { const e = Math.abs(k) / w; p.dot(ax * d + nx * (k + wob) - v * 2, ay * d + ny * (k + wob) - v * v * 2, v < 0.25 && e < 0.6 ? WHITE : e < 0.45 ? C[5] : e < 0.8 ? C[4] : C[3], 1); } }
  });
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4) p.px(dx, dy, WHITE);
  p.glow(0, 0, R * 2.8, C[3], 0.5);
}
