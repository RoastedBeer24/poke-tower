// A pulse for 포켓몬 타워's 시공의 미궁 (물의파동, 염동력, 나이트헤드...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD } from "./_shot.js";

export const meta = { name: "Pulse ring", desc: "A pulse that travels as rings: an upright hoop seen edge on, bright on its leading side, with a smaller one inside it and two fainter ones following, all breathing in and out.",
  tags: ["projectile", "pulse", "ring", "wave", "sound", "directional", "loop"], ...HEAD,
  options: { palette: ["#0e2e5a", "#14508c", "#1c76bc", "#36a2e0", "#78ccf4", "#c4ecff", "#ffffff"], size: 7, seed: 19 } };

function hoop(p, x, ry, rx, C, a, lead) {
  const n = Math.max(12, Math.round(ry * 5)); for (let i = 0; i < n; i++) { const g = (i / n) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); p.dot(x + c * rx, s * ry, c > 0.3 ? (lead ? WHITE : C[5]) : c > -0.4 ? C[5] : C[3], a); if (lead && c > 0.5) p.dot(x + c * rx - 1, s * ry, C[5], a); }
}
export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, br = Math.sin((t / 0.5) * Math.PI * 2);
  for (let i = 2; i >= 1; i--) hoop(p, -i * (5 + br * 0.6), R * (1 - i * 0.2) * (1 - 0.06 * br), R * 0.32 * (1 - i * 0.2), C, 0.75 - i * 0.25, false);
  hoop(p, 0, R * (1 + 0.08 * br), R * 0.36, C, 1, true);
  hoop(p, 1, R * 0.5 * (1 - 0.1 * br), R * 0.18, C, 1, false);
  p.px(2, 0, WHITE); p.glow(1, 0, R * 2.2, C[4], 0.4);
}
