// A feather for 포켓몬 타워's 시공의 미궁 (깃털댄스, 적들의 깃털...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD, air } from "./_shot.js";

export const meta = { name: "Feather", desc: "A feather thrown quill first, rocking as it goes: a white spine, soft vanes either side that thin to a point, and the air it stirs in two faint lines.",
  tags: ["projectile", "feather", "quill", "wing", "directional", "loop"], ...HEAD,
  options: { palette: ["#2c3848", "#4c607c", "#7890ac", "#a4bcd4", "#ccdcec", "#eef4fa", "#ffffff"], size: 6, seed: 11 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), L = o.size + 1, W = o.size * 0.42, rot = Math.sin((t / 0.5) * Math.PI * 2) * 0.3, c = Math.cos(rot), s = Math.sin(rot);
  air(p, t, 3, o.seed, L * 0.7, C, 160);
  p.shade(-L - 2, -L - 2, L + 2, L + 2, (x, y) => {
    const u = x * c + y * s, v = -x * s + y * c + (u / L) ** 2 * 1.5 - 0.8; if (u < -L || u > L + 1) return;
    const k = (u + L) / (2 * L), lim = W * Math.sin(Math.min(1, k * 1.25) * Math.PI) ** 0.6 * (k > 0.85 ? (1 - k) / 0.15 : 1);
    if (Math.abs(v) < 0.5) return WHITE; if (Math.abs(v) > lim) return;
    return (Math.floor(u * 1.2) + (v > 0 ? 1 : 0)) % 3 === 0 ? C[3] : v < 0 ? C[5] : C[4];
  });
  p.glow(0, 0, L * 1.8, C[4], 0.25);
}
