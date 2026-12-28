// The warning of an attack on the floor, for 포켓몬 타워's 시공의 미궁, written the pixelfx way (docs/AUTHORING.md): the very shape the attack will cover, drawn so that the room shows through it.
import { hex, clamp, WHITE, INK, TAU } from "../../core/index.js";
import { shapeOf, TEX, md, inGap } from "./_floor.js";

export const meta = {
  name: "Floor warning",
  desc: "Where an attack is about to land: a crisp rim on its exact edge and a pale, see-through inside that fills up as the moment comes.",
  tags: ["telegraph", "warning", "floor", "area", "ui", "one-shot"],
  size: [192, 160],
  origin: [96, 80],
  duration: 1.15,
  loop: false,
  fps: 20,
  bg: "ground",
  options: { edge: "#ff7a2a", fill: "#c4200f", hot: "#ffd25a", shape: "disc", tex: "crack", r: 44, half: 0.7, len: 80, w: 26, across: false, friend: false, r0: 16, closing: false, live: false, gaps: [] },
};

const SAFE = hex("#b8ffd8");

export function draw(p, t, o) {
  const k = clamp(t), out = t > 1 ? (t - 1) / 0.15 : 0, EDGE = hex(o.edge), FILL = hex(o.fill), HOT = hex(o.hot);
  if (o.shape === "wave") return wave(p, k, out, o, EDGE, HOT);
  if (o.shape === "spawn") { if (out) return; const r = o.r * (1.5 - 0.5 * k); p.ring(0, 0, r, 1.6, EDGE, 0.45 + 0.5 * k); for (let d = -3; d <= 3; d++) { p.dot(d, 0, HOT, 0.3 + 0.6 * k); p.dot(0, d, HOT, 0.3 + 0.6 * k); } return; }
  const S = shapeOf(o), [x0, y0, x1, y1] = S.box, tf = TEX[o.tex] ?? TEX.crack, sh = o.shape;
  p.each(x0 - 2, y0 - 2, x1 + 2, y1 + 2, (x, y, sx, sy) => {
    const sd = S.sd(x, y); if (sd > 1.2) return; const q = S.q;
    if (sh === "aim") { if (sd <= 0 && !out && md(x - k * 64, 16) < 9) p.blendPx(sx, sy, EDGE, 0.75); return; }
    if (sh === "fan") { // where a blade will fly: fainter the farther, its two sides marked
      if (sd > 0 || out || q > 1) return; const far = 1.15 - q; if (sd > -1.6 && q < 0.995) p.blendPx(sx, sy, EDGE, 0.85 * far); else p.blendPx(sx, sy, q < k && tf(x, y, 0) ? HOT : FILL, (q < k ? 0.34 : 0.13) * far); return; }
    if (out) { if (sd <= 0 && sd > -2) p.put(sx, sy, WHITE, 1 - out); return; }
    if (sd > 0) { if (!o.friend) p.blendPx(sx, sy, INK, 0.5); return; }
    if (sd > -2) { if (!o.friend) p.put(sx, sy, EDGE, 1); else if (((sx + sy) & 3) < 2) p.put(sx, sy, EDGE, 1); return; }
    if (o.friend) return;
    if (sh === "runway") { const lit = q < k; p.blendPx(sx, sy, lit && md(x + Math.abs(y) * 0.8 - k * 52, 26) < 5 ? HOT : FILL, lit ? 0.34 : 0.13); return; }
    if (q >= k) p.blendPx(sx, sy, FILL, 0.09); else if (q > k - 0.05) p.blendPx(sx, sy, HOT, 0.6); else if (tf(x, y, 0)) p.blendPx(sx, sy, HOT, 0.42 + 0.3 * k); else p.blendPx(sx, sy, FILL, 0.16 + 0.08 * k);
  });
}
// A wave that will widen from the middle: the ring it starts as, and a dashed line where it will stop (the gaps it leaves are marked in green).
function wave(p, k, out, o, EDGE, HOT) {
  if (out) return; const R = o.r, r0 = o.r0, gaps = o.gaps ?? [], part = o.half < Math.PI;
  if (o.closing) { // the band it starts from: only the rows' two ends are walked (it can be as wide as the room)
    const w = 5 * k + 1, ro = r0 + w, ri = Math.max(0, r0 - w), band = (x0, x1, y) => { for (let x = Math.floor(x0); x <= x1; x++) { const d = Math.hypot(x, y), e = Math.abs(d - r0); if (e > w) continue; if (gaps.length && inGap(gaps, Math.atan2(y, x))) continue; p.dot(x, y, e < 1 ? HOT : EDGE, 0.7 * k); } };
    for (let y = -Math.ceil(ro); y <= ro; y++) { const xo = Math.sqrt(Math.max(0, ro * ro - y * y)), xi = Math.abs(y) < ri ? Math.sqrt(ri * ri - y * y) - 1 : 0; if (xi > 0) { band(-xo - 1, -xi, y); band(xi, xo + 1, y); } else band(-xo - 1, xo + 1, y); } }
  else if (!o.live) { const g = Math.max(6, r0 + 6 - k * 6); p.ring(0, 0, g, 2.2, k > 0.75 ? HOT : EDGE, 0.45 + 0.5 * k); }
  if (!o.closing && R >= 24) { const n = Math.ceil(TAU * R); for (let i = 0; i < n; i++) { if (md(i, 11) >= 6) continue; const a = i / R; if (part && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > o.half) continue; if (inGap(gaps, a)) continue; const c = Math.cos(a), s = Math.sin(a); p.dot(c * R, s * R, HOT, 0.75 + 0.25 * k); p.dot(c * (R + 1), s * (R + 1), EDGE, 0.75 + 0.25 * k); } }
  for (const g of gaps) for (const e of [-1, 1]) { const a = g[0] + e * g[1], far = o.closing ? r0 : R; for (let d = 20; d < far; d += 6) { p.dot(Math.cos(a) * d, Math.sin(a) * d, SAFE, 0.5 + 0.4 * k); p.dot(Math.cos(a) * (d + 1), Math.sin(a) * (d + 1), SAFE, 0.5 + 0.4 * k); } }
}
