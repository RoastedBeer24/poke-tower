// A thrown rock for 포켓몬 타워's 시공의 미궁 (돌떨구기, 떨어뜨리기, 락블레스트...), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, TAU } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Rock", desc: "A lump of rock tumbling through the air: a rough many-cornered chunk, lit on its top and dark underneath however it turns, crumbs and dust dropping off behind.",
  tags: ["projectile", "rock", "stone", "boulder", "directional", "loop"], ...HEAD,
  options: { palette: ["#2a241c", "#4c4234", "#6e6250", "#94866e", "#b8ac92", "#dcd4bc", "#f4f0e0"], size: 6, seed: 6 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, rot = (TAU * t) / 0.5, N = 8, rad = Array.from({ length: N }, (_, i) => R * rng(o.seed, i).range(0.72, 1.05));
  wakeBits(t, 6, o.seed + 3, R, (x, y, k, r, i) => { if (i % 2) p.disc(x, y, 1.5 + k * 2, C[4], 0.35 * (1 - k)); else { p.dot(x, y + k * 6, C[3], 1 - k); } }, 120);
  p.shade(-R - 1, -R - 1, R + 1, R + 1, (x, y) => {
    const r = Math.hypot(x, y), th = ((Math.atan2(y, x) - rot) % TAU + TAU) % TAU, f = (th / TAU) * N, i = Math.floor(f), w = f - i, lim = rad[i % N] * (1 - w) + rad[(i + 1) % N] * w;
    if (r > lim) return; if (r > lim - 0.9) return y < -R * 0.2 ? C[4] : C[0];
    const lightUp = -y / R + -x / R * 0.4 + ((i % 3) - 1) * 0.25;
    return lightUp > 0.5 ? C[5] : lightUp > 0 ? C[4] : lightUp > -0.5 ? C[3] : C[2];
  });
}
