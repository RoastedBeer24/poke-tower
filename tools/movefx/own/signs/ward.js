// What stands round a body while something guards it, for 포켓몬 타워's 시공의 미궁, written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Ward",
  desc: "A guard that stays up round a body: a bright barrier ring, a thin drifting veil, or the edges of plates.",
  tags: ["shield", "barrier", "buff", "status", "aura", "loop"],
  size: [64, 64],
  origin: [32, 32],
  duration: 0.8,
  loop: true,
  fps: 15,
  bg: "ground",
  options: { palette: ["#0c3a5a", "#14608c", "#1c90bc", "#36c2e0", "#8ff0ff", "#d4fbff", "#ffffff"], kind: "guard", r: 16 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), ph = t / meta.duration, R = o.r, n = Math.ceil(TAU * R * 1.3);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), g = ((a / TAU - ph) % 1 + 1) % 1;
    if (o.kind === "guard") { p.px(c * R, s * R, g < 0.08 ? WHITE : C[4]); p.dot(c * (R - 1), s * (R - 1), g < 0.14 ? C[5] : C[3], 0.8); if (g < 0.04) p.light(c * R, s * R, C[4], 0.8); }
    else if (o.kind === "veil") { if (((i + Math.floor(ph * 8)) & 3) < 2) p.dot(c * R, s * R, g < 0.1 ? WHITE : C[4], 0.85); }
    else { const seg = ((a / TAU) * 6) % 1; if (seg > 0.18 && seg < 0.82) { p.dot(c * R, s * R, seg < 0.3 ? C[5] : C[4], 0.9); if (seg > 0.66) p.dot(c * (R - 1), s * (R - 1), C[2], 0.7); } } }
  if (o.kind === "guard") p.glow(0, 0, R + 4, C[3], 0.12);
}
