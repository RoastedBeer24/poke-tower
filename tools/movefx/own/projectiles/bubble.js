// A bubble for 포켓몬 타워's 시공의 미궁 (정화의물방울, 적들의 거품...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Bubble", desc: "A bubble wobbling through the air: a thin bright skin, a window of light on its shoulder, a paler rim underneath, two or three small ones following.",
  tags: ["projectile", "bubble", "water", "foam", "directional", "loop"], ...HEAD,
  options: { palette: ["#0e2e5a", "#14508c", "#1c76bc", "#36a2e0", "#78ccf4", "#c4ecff", "#ffffff"], size: 5.5, seed: 13 } };

function bub(p, x, y, rx, ry, C, a = 1) {
  const n = Math.max(10, Math.round((rx + ry) * 3.2));
  for (let i = 0; i < n; i++) { const g = (i / n) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); p.dot(x + c * rx, y + s * ry, s < -0.3 ? C[6] : s > 0.5 ? C[3] : C[5], a); }
  if (rx > 2.5) { p.dot(x - rx * 0.45, y - ry * 0.45, WHITE, a); p.dot(x - rx * 0.45 + 1, y - ry * 0.45 - 1, WHITE, a); p.dot(x + rx * 0.35, y + ry * 0.4, C[4], a * 0.8); }
}
export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, w = Math.sin((t / 0.5) * Math.PI * 2);
  wakeBits(t, 4, o.seed, R, (x, y, k, r) => bub(p, x, y - k * 4, 1 + r.range(0.4, 1.4), 1 + r.range(0.4, 1.4), C, 1 - k), 110);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if ((dx / (R * (1 + 0.1 * w))) ** 2 + (dy / (R * (1 - 0.1 * w))) ** 2 < 0.85) p.blend(dx, dy, C[4], 0.22);
  bub(p, 0, 0, R * (1 + 0.1 * w), R * (1 - 0.1 * w), C);
  p.glow(0, 0, R * 2, C[4], 0.3);
}
