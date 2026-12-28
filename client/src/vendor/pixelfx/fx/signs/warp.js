// A body that is gone and is somewhere else at once (에스퍼 주얼 「텔레포트」), for 포켓몬 타워's 시공의 미궁, written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, clamp, WHITE, TAU } from "../../core/index.js";
import { spark } from "./_glyph.js";

export const meta = {
  name: "Warp",
  desc: "Teleport: a body drawn up into a thread of light and gone (out), the thread coming down and opening into the body again (in), and the way between the two lighting up for a moment (path).",
  tags: ["teleport", "warp", "blink", "psychic", "one-shot"],
  size: [360, 120],
  origin: [60, 84],
  duration: 0.46,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a1038", "#7a1c66", "#c23a92", "#f05cb0", "#ff94cc", "#ffd0ea", "#fff4fb"], kind: "out", length: 90, seed: 11 },
};

const MID = -9; // the middle of a body that stands on y = 0
/** A body's shape made of light, `w` half wide and `h` half high about (0, y): a white heart, a coloured rim. */
function shape(p, y, w, h, C, a) {
  for (let dy = -Math.ceil(h); dy <= Math.ceil(h); dy++) { const v = dy / h; if (Math.abs(v) > 1) continue; const half = w * Math.sqrt(1 - v * v);
    for (let x = -Math.round(half); x <= Math.round(half); x++) p.dot(x, y + dy, Math.abs(x) > half - 1.4 && half > 2 ? C[4] : Math.abs(x) > half - 2.6 && half > 4 ? C[5] : WHITE, a); }
}
/** A flat ring on the floor. */
function ring(p, r, C, a, gap) { const n = Math.ceil(r * 6); for (let i = 0; i < n; i++) { if (gap && Math.floor(i / 4) % 2) continue; const g = (i / n) * TAU; p.dot(Math.cos(g) * r, Math.sin(g) * r * 0.5, Math.sin(g) > 0 ? C[5] : C[3], a); } }

export function draw(p, t, o) {
  const C = fit(o.palette, 7), S = o.seed;
  if (o.kind === "out") { // drawn in and up: wide, then a thread, then only sparks where it was
    const u = clamp(t / 0.13), e = u * u;
    if (t < 0.13) { shape(p, MID - 12 * e, 8 * (1 - e) + 0.6, 10 + 13 * e, C, 1); p.glow(0, MID, 20, C[4], 0.55 * (1 - u * 0.5)); }
    else if (t < 0.22) { const v = (t - 0.13) / 0.09; for (let y = -46 - v * 10; y < -8 - v * 34; y++) p.dot(0, y, WHITE, 1 - v); }
    if (t < 0.2) ring(p, 13 * (1 - t / 0.2) + 1, C, 1, true);
    for (let i = 0; i < 9; i++) { const r = rng(S, i), s = t - 0.05 - r.range(0, 0.12), life = r.range(0.18, 0.28); if (s < 0 || s >= life) continue; const v = s / life; const x = r.range(-8, 8) * (1 - v * 0.5), y = -2 - r.range(0, 14) - v * 20; if (i % 3 === 0) spark(p, x, y, 2 * (1 - v) + 0.5, C, 1); else { p.dot(x, y, C[5], 1 - v * 0.4); p.dot(x, y + 1, C[3], 1 - v * 0.4); } }
  } else if (o.kind === "in") { // the thread comes down, opens into the body, and lets go of what is left
    if (t < 0.08) { const v = t / 0.08, y0 = -58, y1 = y0 + v * 56; for (let y = y0 + v * 18; y < y1; y++) { p.dot(0, y, WHITE, 1); if (y > y1 - 14) { p.dot(-1, y, C[4], 0.8); p.dot(1, y, C[4], 0.8); } } p.glow(0, y1, 10, C[4], 0.6); }
    else if (t < 0.2) { const v = (t - 0.08) / 0.12, e = 1 - (1 - v) ** 3; shape(p, MID - 8 * (1 - e), 1 + 8 * e, 18 - 7 * e, C, v < 0.45 ? 1 : 1 - (v - 0.45) / 0.55); p.glow(0, MID, 24, C[4], 0.6 * (1 - v)); }
    if (t >= 0.08 && t < 0.36) { const v = (t - 0.08) / 0.28, e = 1 - (1 - v) ** 2.2; ring(p, 4 + 17 * e, C, 1 - v, v > 0.45); if (v < 0.6) ring(p, 3 + 13 * e, C, 0.6 * (1 - v), true); }
    for (let i = 0; i < 8; i++) { const r = rng(S + 5, i), s = t - 0.09, life = r.range(0.2, 0.34); if (s < 0 || s >= life) continue; const v = s / life, e = 1 - (1 - v) ** 2, g = (i / 8) * TAU + r.range(-0.3, 0.3), d = 6 + 15 * e, x = Math.cos(g) * d, y = MID + Math.sin(g) * d * 0.8; if (i % 2) spark(p, x, y, 2.2 * (1 - v) + 0.4, C, 1); else { p.dot(x, y, WHITE, 1 - v * 0.5); p.dot(x - Math.cos(g) * 2, y - Math.sin(g) * 1.6, C[4], 1 - v * 0.5); } }
  } else { // the way it went: two threads winding round each other, lit one after another, nothing solid (it passes over walls)
    const L = Math.max(8, o.length); for (let x = 0; x <= L; x += 1) { const s = t - (x / L) * 0.09; if (s < 0 || s >= 0.17) continue; const v = s / 0.17, w = Math.sin((x / L) * Math.PI) * 4.5, ph = x * 0.2;
      for (const k of [1, -1]) { const y = Math.sin(ph) * w * k; if (v > 0.5 && (x + k) % 3 === 0) continue; p.dot(x, y, v < 0.3 ? WHITE : k > 0 ? C[5] : C[3], 1 - v * 0.6); } }
    for (let i = 0; i < 4; i++) { const r = rng(S + 9, i), x = L * (0.2 + 0.2 * i), s = t - (x / L) * 0.09 - 0.03; if (s < 0 || s >= 0.24) continue; spark(p, x + r.range(-3, 3), r.range(-6, 6) - s * 16, 2.2 * (1 - s / 0.24) + 0.4, C, 1); }
  }
}
