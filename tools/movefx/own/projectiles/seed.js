// A seed for 포켓몬 타워's 시공의 미궁 (씨기관총, 씨폭탄...), written the pixelfx way (docs/AUTHORING.md).
import { fit, TAU } from "../../core/index.js";
import { HEAD } from "./_shot.js";

export const meta = { name: "Seed", desc: "A hard little seed spat out at speed: a fat oval tumbling, pale on one cheek and dark at its tip, a short blur behind.",
  tags: ["projectile", "seed", "pellet", "grass", "directional", "loop"], ...HEAD,
  options: { palette: ["#2c2410", "#584820", "#847030", "#b09848", "#d4c070", "#f0e4a8", "#fffbe0"], size: 3.4, seed: 9 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), A = o.size, B = o.size * 0.68, rot = (TAU * 2 * t) / 0.5, c = Math.cos(rot), s = Math.sin(rot);
  p.line(-A, 0, -A - 9, 0, C[4], (u) => 0.7 * (1 - u)); p.line(-A, -1, -A - 5, -1, C[3], (u) => 0.5 * (1 - u));
  p.shade(-A - 1, -A - 1, A + 1, A + 1, (x, y) => { const u = x * c + y * s, v = -x * s + y * c, d = (u / A) ** 2 + (v / B) ** 2; if (d > 1) return; if (u > A * 0.55) return C[1]; if (d > 0.7) return y < 0 ? C[4] : C[2]; return y < -0.3 ? C[6] : C[5]; });
  p.glow(0, 0, A * 2.5, C[4], 0.25);
}
