// A shot of water for 포켓몬 타워's 시공의 미궁 (물대포, 소금물...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Water shot", desc: "A slug of water shot straight ahead: a round bright head, a body thinning to a tail that wavers, drops shaken off behind.",
  tags: ["projectile", "water", "squirt", "jet", "drop", "directional", "loop"], ...HEAD,
  options: { palette: ["#0e2e5a", "#14508c", "#1c76bc", "#36a2e0", "#78ccf4", "#c4ecff", "#ffffff"], size: 4, seed: 14 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, L = R * 4.2, ph = (t / 0.5) * Math.PI * 2;
  wakeBits(t, 6, o.seed, R, (x, y, k) => { p.dot(x - 8, y + k * 5, k < 0.4 ? C[6] : C[4], 1 - k); if (k < 0.5) p.dot(x - 7, y + k * 5, C[5], 1); }, 130);
  for (let x = -L; x <= R; x += 0.5) { const v = (x + L) / (L + R), h = x > 0 ? Math.sqrt(Math.max(0, R * R - x * x)) : R * Math.pow(v, 0.8), wob = v < 0.7 ? Math.sin(ph + v * 9) * (1 - v) * 1.6 : 0;
    for (let y = -h; y <= h; y += 0.5) { const e = Math.abs(y) / Math.max(0.5, h); p.dot(x, y + wob, e > 0.75 ? (y < 0 ? C[5] : C[2]) : v > 0.85 && y < 0 ? WHITE : y < 0 ? C[5] : C[4], 0.4 + 0.6 * v); } }
  p.glow(0, 0, R * 2.6, C[4], 0.35);
}
