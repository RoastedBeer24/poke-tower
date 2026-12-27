// A thrown bone for 포켓몬 타워's 시공의 미궁 (본러시, 뼈다귀부메랑...), written the pixelfx way (docs/AUTHORING.md).
import { fit, TAU, WHITE } from "../../core/index.js";
import { HEAD } from "./_shot.js";

export const meta = { name: "Bone", desc: "A bone flung end over end: a pale shaft with a knuckle at each end, whirling so fast it leaves a ghost of its last turn in the air.",
  tags: ["projectile", "bone", "club", "boomerang", "directional", "loop"], ...HEAD,
  options: { palette: ["#3c3428", "#6c6048", "#9c8e6c", "#c8bc98", "#e8e0c4", "#f8f4e4", "#ffffff"], size: 6, seed: 7 } };

function bone(p, rot, L, C, a) {
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let d = -L; d <= L; d += 0.5) for (const k of [-0.6, 0, 0.6]) p.dot(c * d - s * k, s * d + c * k, k < 0 ? C[6] : k > 0 ? C[3] : C[5], a);
  for (const e of [-1, 1]) for (const k of [-1, 1]) { const x = c * L * e - s * k * 1.4, y = s * L * e + c * k * 1.4; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) p.dot(x + dx, y + dy, dx + dy < 0 ? C[6] : dx + dy > 0 ? C[2] : C[5], a); }
}
export function draw(p, t, o) {
  const C = fit(o.palette, 7), L = o.size, rot = (TAU * 2 * t) / 0.5;
  for (let g = rot - 1.9; g < rot - 0.5; g += 0.1) { const v = (rot - g - 0.5) / 1.4; for (const e of [-1, 1]) p.dot(Math.cos(g) * L * e, Math.sin(g) * L * e, C[4], 0.6 * (1 - v)); }
  bone(p, rot - 0.45, L, [C[0], C[1], C[2], C[2], C[3], C[3], C[4]], 0.45);
  bone(p, rot, L, C, 1);
  p.glow(0, 0, L * 2, C[4], 0.25); p.glow(Math.cos(rot) * L, Math.sin(rot) * L, 3, WHITE, 0.35);
}
