// A small flame for 포켓몬 타워's 시공의 미궁 (불꽃세례, 적들의 불씨...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Ember", desc: "A little tongue of flame flying head first: a round white-hot head, a short tail that licks and forks behind it, two or three sparks left to go out.",
  tags: ["projectile", "ember", "flame", "fire", "spark", "directional", "loop"], ...HEAD,
  options: { palette: ["#4a1712", "#a8321c", "#e0561d", "#ff8a2a", "#ffc24a", "#fff0a6", "#ffffff"], size: 4, seed: 21 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, ph = (t / 0.5) * Math.PI * 2, L = R * (2.6 + 0.5 * Math.sin(ph * 2));
  wakeBits(t, 5, o.seed, R, (x, y, k) => { p.dot(x - R, y - k * 4, k < 0.4 ? C[5] : k < 0.7 ? C[3] : C[2], 1 - k); }, 110);
  for (let d = 0; d <= L; d += 0.5) { const v = d / L, w = R * (1 - v) ** 0.8, wob = Math.sin(v * 6 - ph * 3) * v * R * 0.5;
    for (let k = -w; k <= w; k += 0.5) { const e = Math.abs(k) / Math.max(0.5, w); p.dot(-d, k + wob, e < 0.35 && v < 0.5 ? C[5] : e < 0.7 ? C[4] : v > 0.6 ? C[2] : C[3], 1); } }
  p.shade(-R, -R, R + 1, R, (x, y) => { const d = Math.hypot(x, y) / R; if (d > 1) return; return d < 0.45 ? WHITE : d < 0.75 ? C[5] : C[4]; });
  p.glow(0, 0, R * 3, C[3], 0.5);
}
