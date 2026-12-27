// A gob of sludge for 포켓몬 타워's 시공의 미궁 (오물폭탄, 오물공격, 진흙뿌리기, 더스트슈트...), written the pixelfx way (docs/AUTHORING.md).
import { fit, TAU } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Sludge glob", desc: "A heavy gob that quivers as it flies, lumpy at its edge, a dull shine on top and darker spots inside, drips let go behind and falling.",
  tags: ["projectile", "sludge", "mud", "glob", "poison", "directional", "loop"], ...HEAD,
  options: { palette: ["#241030", "#44205c", "#6c3488", "#9450b0", "#b87cd0", "#dcb4ec", "#f4e4fc"], size: 5.5, seed: 15 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, ph = (t / 0.5) * TAU;
  wakeBits(t, 6, o.seed, R, (x, y, k) => { const yy = y * 0.5 + k * k * 16; p.dot(x, yy, C[3], 1 - k * 0.5); p.dot(x, yy + 1, C[2], 1 - k * 0.5); if (k < 0.4) p.dot(x + 1, yy, C[4], 1); }, 90);
  p.shade(-R - 2, -R - 2, R + 2, R + 2, (x, y) => {
    const r = Math.hypot(x, y), th = Math.atan2(y, x), lim = R * (1 + 0.12 * Math.sin(th * 3 + ph) + 0.08 * Math.sin(th * 5 - ph * 2)) * (x < 0 ? 1 + 0.25 * Math.max(0, -x / R) * Math.cos(th * 1) ** 2 : 1);
    if (r > lim) return; if (r > lim - 0.9) return y < 0 ? C[4] : C[0];
    if (Math.hypot(x + R * 0.3, y + R * 0.35) < R * 0.28) return C[6];
    if (Math.hypot(x - R * 0.25, y - R * 0.2) < R * 0.22 || Math.hypot(x + R * 0.1, y - R * 0.5) < R * 0.14) return C[1];
    return y < -R * 0.2 ? C[4] : y < R * 0.35 ? C[3] : C[2];
  });
}
