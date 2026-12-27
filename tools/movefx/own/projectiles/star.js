// A star for 포켓몬 타워's 시공의 미궁 (스피드스타...), written the pixelfx way (docs/AUTHORING.md).
import { fit, TAU, WHITE } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Star", desc: "A five-pointed star spinning slowly as it flies, bright in the middle with a dark rim, a wake of twinkles going out one by one behind it.",
  tags: ["projectile", "star", "swift", "sparkle", "directional", "loop"], ...HEAD,
  options: { palette: ["#5a4410", "#a47c18", "#dcb028", "#f8d848", "#fff08c", "#fffbd0", "#ffffff"], size: 6, seed: 5 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, rot = (TAU * t) / 0.5 / 5 * 2, seg = TAU / 5;
  wakeBits(t, 7, o.seed, R, (x, y, k) => { const arm = k < 0.5 ? 2 : 1; p.px(x, y, WHITE); for (let d = 1; d <= arm; d++) { p.dot(x + d, y, C[4], 1 - k); p.dot(x - d, y, C[4], 1 - k); p.dot(x, y + d, C[4], 1 - k); p.dot(x, y - d, C[4], 1 - k); } });
  p.shade(-R - 1, -R - 1, R + 1, R + 1, (x, y) => {
    const r = Math.hypot(x, y); if (r > R + 0.5) return;
    const th = Math.atan2(y, x) - rot, ph = ((th / seg) % 1 + 1) % 1, d = Math.abs(ph - 0.5) * 2, lim = R * 0.42 + (R - R * 0.42) * Math.pow(d, 2.2);
    if (r > lim + 0.5) return; if (r > lim - 0.6) return C[1];
    return r < R * 0.3 ? WHITE : r < R * 0.55 ? C[5] : C[3];
  });
  p.glow(0, 0, R * 2.4, C[3], 0.4);
}
