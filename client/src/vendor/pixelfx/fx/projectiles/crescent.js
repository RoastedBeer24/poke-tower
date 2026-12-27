// A blade of air for 포켓몬 타워's 시공의 미궁 (에어슬래시, 사이코커터, 진공파, 에어컷터...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD, air } from "./_shot.js";

export const meta = { name: "Crescent blade", desc: "A cut that keeps going: a thin crescent flying bowed side first, white on its leading edge and hollow behind, its two horns trailing fine lines.",
  tags: ["projectile", "crescent", "blade", "air", "slash", "directional", "loop"], ...HEAD,
  options: { palette: ["#1c3a4a", "#2c647c", "#4494ac", "#6cc0d0", "#a4e0e8", "#dcf6f8", "#ffffff"], size: 7, seed: 4 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, shim = Math.sin((t / 0.5) * Math.PI * 4);
  // lines off the two horns
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const L = (8 + 6 * i) * (1 + 0.15 * shim * (i ? 1 : -1)), y = s * (R - 0.5 - i * 1.5), x = -R * 0.2 - i * 2; p.line(x, y, x - L, y, i ? C[3] : C[5], (u) => 1 - u); }
  air(p, t, 3, o.seed, R, C, 240);
  p.shade(-R * 0.4, -R - 1, R + 2, R + 1, (x, y) => {
    const d0 = Math.hypot(x - R * 0.05, y), d1 = Math.hypot(x + R * 0.5, y);
    if (d0 > R + 0.5 || d1 < R * 0.92 || x < -R * 0.25) return;
    if (d0 > R - 0.7) return WHITE;
    if (d1 < R * 0.92 + 0.9) return C[2];
    return d0 > R - 1.8 ? C[5] : C[4];
  });
  p.glow(R * 0.6, 0, R * 1.6, C[4], 0.35);
}
