// A heart for 포켓몬 타워's 시공의 미궁 (미스틱리턴, 적들의 하트...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";
import { heart } from "../melee/_blow.js";

export const meta = { name: "Heart", desc: "A heart flying upright, beating as it goes, bright on its upper lobe, tiny sparkles and a smaller heart or two left behind.",
  tags: ["projectile", "heart", "charm", "love", "directional", "loop"], ...HEAD,
  options: { palette: ["#6a2848", "#a83c6c", "#dc5c94", "#f48cb8", "#fcbcd8", "#ffe4f0", "#ffffff"], size: 5, seed: 16 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), b = 1 + 0.14 * Math.max(0, Math.sin((t / 0.5) * Math.PI * 4));
  wakeBits(t, 5, o.seed, o.size, (x, y, k, r, i) => { if (i % 2) heart(p, x, y, 1.8, C, 1 - k); else { p.px(x, y, WHITE); if (k < 0.5) { p.dot(x + 1, y, C[5], 1); p.dot(x - 1, y, C[5], 1); p.dot(x, y + 1, C[5], 1); p.dot(x, y - 1, C[5], 1); } } }, 120);
  heart(p, 0, 0, o.size * 0.8 * b, C);
  p.glow(0, 0, o.size * 2.6, C[3], 0.4);
}
