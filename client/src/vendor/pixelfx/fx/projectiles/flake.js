// A snowflake for 포켓몬 타워's 시공의 미궁 (프리즈드라이, 눈싸라기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, TAU, WHITE } from "../../core/index.js";
import { HEAD, wakeBits } from "./_shot.js";

export const meta = { name: "Snowflake", desc: "A six-armed crystal of frost turning as it flies, each arm barbed near its tip, a cold glint at its heart and a dust of ice left behind.",
  tags: ["projectile", "snowflake", "ice", "frost", "crystal", "directional", "loop"], ...HEAD,
  options: { palette: ["#1c3a5c", "#2c64a0", "#4c94d0", "#84c0ec", "#b8e0f8", "#e4f6ff", "#ffffff"], size: 6, seed: 10 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, rot = (TAU * t) / 0.5 / 6;
  wakeBits(t, 7, o.seed, R, (x, y, k) => { p.dot(x, y, k < 0.4 ? WHITE : C[4], 1 - k); if (k < 0.3) p.dot(x + 1, y, C[5], 1); });
  for (let i = 0; i < 6; i++) { const a = rot + (i * TAU) / 6, c = Math.cos(a), s = Math.sin(a);
    for (let d = 1; d <= R; d += 0.5) p.dot(c * d, s * d, d < R * 0.5 ? WHITE : C[5], 1);
    for (const e of [-1, 1]) { const b = a + e * 0.9, bx = c * R * 0.6, by = s * R * 0.6; for (let d = 0.5; d <= R * 0.34; d += 0.5) p.dot(bx + Math.cos(b) * d, by + Math.sin(b) * d, C[4], 1); } }
  p.px(0, 0, WHITE); p.glow(0, 0, R * 2.2, C[3], 0.4);
}
