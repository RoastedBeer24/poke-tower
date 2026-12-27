// A cutting leaf for 포켓몬 타워's 시공의 미궁 (잎날가르기, 매지컬리프, 나뭇잎...), written the pixelfx way (docs/AUTHORING.md).
import { fit, TAU, WHITE } from "../../core/index.js";
import { HEAD, air, wakeBits } from "./_shot.js";

export const meta = { name: "Leaf", desc: "A leaf thrown edge on, sharp at both ends, turning over and over as it flies: pale along its midrib and its cutting edge, scraps of green left in the air behind it.",
  tags: ["projectile", "leaf", "grass", "blade", "directional", "loop"], ...HEAD,
  options: { palette: ["#123818", "#1c5c24", "#2c8430", "#4cac3c", "#84d058", "#c4f08c", "#f4ffd8"], size: 6, seed: 3 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), L = o.size, W = o.size * 0.45, rot = (TAU * 1.5 * t) / 0.5 + 0.4, c = Math.cos(rot), s = Math.sin(rot);
  air(p, t, 4, o.seed, L * 0.8, C);
  wakeBits(t, 5, o.seed + 2, L, (x, y, k) => { p.dot(x, y, C[4], 1 - k); p.dot(x + 1, y, C[3], 1 - k); });
  p.shade(-L - 1, -L - 1, L + 1, L + 1, (x, y) => {
    const u = x * c + y * s, v = -x * s + y * c, lim = W * (1 - (u / L) ** 2);
    if (Math.abs(u) > L || Math.abs(v) > lim + 0.5) return;
    if (Math.abs(v) > lim - 0.6) return v < 0 ? C[6] : C[1];
    if (Math.abs(v) < 0.5) return C[5];
    return v < 0 ? C[4] : C[3];
  });
  p.glow(0, 0, L * 2.2, C[3], 0.3); p.glow(c * L * 0.8, s * L * 0.8, 3, WHITE, 0.4);
}
