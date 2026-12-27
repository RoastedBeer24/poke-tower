// A mark over a head, for 포켓몬 타워's 시공의 미궁 (뽐내기's temper, 겁나는얼굴's eye, 나쁜음모's idea...), written the pixelfx way (docs/AUTHORING.md).
import { fit, clamp, WHITE } from "../../core/index.js";
import { RED, GOLD, BLUE, PINK, PALE, bits, vein, eye, spark, spiral, heart, drop } from "./_glyph.js";

export const meta = {
  name: "Mark",
  desc: "One small sign that pops up over a head, holds a moment and goes: a mark of temper, an opening eye, a glint, three dots, an idea, a question, a spiral, a heart, sweat, arrows.",
  tags: ["sign", "emote", "mark", "status", "anger", "eye", "one-shot"],
  size: [96, 96],
  origin: [48, 64],
  duration: 0.7,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], kind: "anger", power: 1, lift: 16, seed: 32 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), K = o.power, D = meta.duration, kind = o.kind;
  // it pops (a little too big, then settles), holds, and thins away
  const pop = t < 0.07 ? 0.5 + 0.8 * (t / 0.07) : t < 0.13 ? 1.3 - 0.3 * ((t - 0.07) / 0.06) : 1, a = t > D - 0.16 ? clamp((D - t) / 0.16) : 1, y = -o.lift - (t < 0.1 ? (t / 0.1) * 3 : 3) - Math.max(0, t - 0.5) * 8, s = (3 + 1.4 * K) * pop;
  if (t < 0.1) p.glow(0, y, 9 + 4 * K, kind === "anger" ? RED[4] : C[5], 0.5 * (1 - t / 0.1));
  switch (kind) {
    case "anger": { const j = t < 0.4 ? Math.round(Math.sin(t * 70)) : 0; vein(p, 5 + j, y, s, RED, a); break; }
    case "eye": eye(p, 0, y, 5 + 2 * K, clamp(t / 0.12), C, a); break;
    case "glint": { const g = clamp(t / 0.1), f = 1 - clamp((t - 0.25) / 0.3); spark(p, 4, y + 2, (3 + 3 * K) * g * (0.4 + 0.6 * f), GOLD, a); if (t > 0.08) spark(p, -4, y - 2, 2 * f, GOLD, a * f); break; }
    case "dots": for (let i = 0; i < 3; i++) { if (t < i * 0.09) continue; const x = (i - 1) * (3 + K), yy = y + Math.round(Math.sin(t * 9 - i) * 0.8); p.dot(x, yy, WHITE, a); p.dot(x + 1, yy, C[5], a); p.dot(x, yy + 1, C[5], a); p.dot(x + 1, yy + 1, C[3], a); } break;
    case "idea": { bits(p, "bulb", 0, y - 1, 1, GOLD[5], GOLD[1], a); if (t > 0.06 && t < 0.45) for (let g = 0; g < 5; g++) { const ang = -Math.PI * (0.1 + g * 0.2), r0 = 6, r1 = 8 + 2 * K; p.line(Math.cos(ang) * r0, y - 2 + Math.sin(ang) * r0, Math.cos(ang) * r1, y - 2 + Math.sin(ang) * r1, GOLD[4], a); } break; }
    case "quest": bits(p, "?", 0, y, 1, WHITE, BLUE[1], a); break;
    case "bang": bits(p, "!", 0, y, 1, GOLD[5], RED[1], a); break;
    case "spiral": spiral(p, 0, y, 4 + 2 * K, 2, -t * 10, C, a); break;
    case "heart": heart(p, 0, y, s * 1.1, PINK, a); break;
    case "sweat": drop(p, 6, y + 4 + t * 6, 1.6 + 0.4 * K, BLUE, a); break;
    case "up": case "down": for (let i = 0; i < 3; i++) { const b = t - i * 0.08; if (b < 0 || b >= 0.5) continue; const u = b / 0.5, dy = (kind === "up" ? -1 : 1) * (u * 12 - 4); bits(p, kind, (i - 1) * 8, Math.round(y + 8 + dy), 1, kind === "up" ? GOLD[5] : BLUE[4], kind === "up" ? RED[1] : BLUE[0], u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3); } break;
    case "blank": { bits(p, "?", 0, y, 1, PALE[5], PALE[1], a * clamp(1 - (t - 0.2) / 0.3)); for (let i = 0; i < 4; i++) { const b = t - 0.2 - i * 0.05; if (b < 0 || b > 0.35) continue; p.dot((i - 1.5) * 3, y - b * 20, PALE[5], 1 - b / 0.35); } break; }
  }
}
