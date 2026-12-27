// A ball of energy for 포켓몬 타워's 시공의 미궁 (섀도볼, 에너지볼, 일렉트릭볼, 파동탄...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Energy ball", desc: "A ball of gathered energy: a dark rim, a bright body and a white heart off-centre, two bands of light sliding round it as it turns, a few motes shed behind.",
  tags: ["projectile", "ball", "orb", "sphere", "energy", "directional", "loop"], ...HEAD,
  options: { palette: ["#1c1430", "#3c2a64", "#5c44a0", "#8468cc", "#b49cec", "#e0d4fc", "#ffffff"], size: 6, seed: 18 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, ph = (t / 0.5) * Math.PI * 2;
  wakeBits(t, 6, o.seed, R, (x, y, k) => { p.dot(x, y, k < 0.4 ? C[6] : C[4], 1 - k); if (k < 0.35) p.dot(x + 1, y, C[5], 1); });
  p.shade(-R - 1, -R - 1, R + 1, R + 1, (x, y) => {
    const d = Math.hypot(x, y) / R; if (d > 1) return; if (d > 0.84) return y < 0 ? C[2] : C[0];
    const z = Math.sqrt(1 - d * d), band = Math.sin((x / R) * 2.2 + (y / R) * 3.4 + ph);
    if (Math.hypot(x + R * 0.28, y + R * 0.3) < R * 0.3) return WHITE;
    if (Math.abs(band) < 0.22 * z + 0.05) return C[6];
    return d < 0.5 ? C[5] : y < 0 ? C[4] : C[3];
  });
  p.glow(0, 0, R * 2.6, C[4], 0.45);
}
