// A note of music for 포켓몬 타워's 시공의 미궁 (소란피기, 적들의 음표...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD } from "./_shot.js";

export const meta = { name: "Music note", desc: "A single note of music bobbing along: a round head, a stem, a flag that flutters, and small rings of sound falling behind it.",
  tags: ["projectile", "note", "music", "sound", "directional", "loop"], ...HEAD,
  options: { palette: ["#3a1c5c", "#643098", "#9050c8", "#b884e8", "#dcb8f8", "#f4e4ff", "#ffffff"], size: 6, seed: 12 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), S = o.size / 6, ph = (t / 0.5) * Math.PI * 2, y = Math.sin(ph) * 2, fl = Math.sin(ph * 2) > 0 ? 1 : 0;
  for (let i = 0; i < 2; i++) { const age = ((t / 0.5 + i * 0.5) % 1), r = 2 + age * 5, x = -6 - age * 22; for (let g = 0; g < 6.28; g += 0.35) p.dot(x + Math.cos(g) * r * 0.6, Math.sin(g) * r, C[4], 0.7 * (1 - age)); }
  const hx = -1, hy = y + 3 * S;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) { const d = (dx / (3 * S)) ** 2 + (dy / (2 * S)) ** 2; if (d <= 1) p.px(hx + dx, hy + dy, d > 0.6 ? C[1] : dy < 0 && dx < 0 ? C[6] : C[4]); }
  for (let d = 0; d <= 9 * S; d++) { p.px(hx + 3 * S, hy - d, C[5]); p.px(hx + 3 * S - 1, hy - d, C[2]); }
  for (let d = 0; d <= 3; d++) { p.px(hx + 3 * S + 1 + d, hy - 9 * S + d + fl, C[5]); p.px(hx + 3 * S + 1 + d, hy - 9 * S + d + 1 + fl, C[3]); }
  p.glow(hx, hy, 9, C[3], 0.35); p.glow(hx - 1, hy - 1, 2, WHITE, 0.4);
}
