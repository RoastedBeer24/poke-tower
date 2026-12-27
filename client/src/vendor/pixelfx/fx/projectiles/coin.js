// A coin for 포켓몬 타워's 시공의 미궁 (고양이돈받기), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Coin", desc: "A coin thrown spinning on its edge: it shows its face, narrows to a line and opens again, flashing as it turns, a few glints behind it.",
  tags: ["projectile", "coin", "gold", "money", "directional", "loop"], ...HEAD,
  options: { palette: ["#5a4410", "#a47c18", "#dcb028", "#f8d848", "#fff08c", "#fffbd0", "#ffffff"], size: 4.5, seed: 17 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, ph = (t / 0.5) * Math.PI * 2, w = Math.abs(Math.cos(ph)), rx = Math.max(0.6, R * w);
  wakeBits(t, 4, o.seed, R, (x, y, k) => { p.px(x, y, WHITE); if (k < 0.5) { p.dot(x + 1, y, C[4], 1); p.dot(x - 1, y, C[4], 1); p.dot(x, y + 1, C[4], 1); p.dot(x, y - 1, C[4], 1); } });
  for (let dy = -R; dy <= R; dy++) for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) { const d = (dx / rx) ** 2 + (dy / R) ** 2; if (d > 1) continue; p.px(dx, dy, d > 0.62 ? (dy < 0 ? C[5] : C[1]) : w > 0.5 && Math.abs(dx) < 1 && Math.abs(dy) < R * 0.5 ? C[2] : dy < 0 ? C[4] : C[3]); }
  if (w < 0.25) { for (let dy = -R; dy <= R; dy++) p.px(0, dy, WHITE); p.glow(0, 0, R * 3, WHITE, 0.5); }
  p.glow(0, 0, R * 2.4, C[3], 0.35);
}
