// Small signs shared by 포켓몬 타워's own status effects (시공의 미궁: sound waves, marks over a head, things scattered about):
// each a few pixels across, drawn round (x, y), lit on its upper left. Files starting with _ are helpers, not effects.
import { fit, WHITE, TAU } from "../../core/index.js";
export { heart } from "../melee/_blow.js";

/** Fixed colours for signs that mean one thing whatever the move's type: dark to bright, 7 steps. */
export const RED = fit(["#3a0a0e", "#7a1418", "#b82222", "#e23a2e", "#ff6a4e", "#ffb09a", "#ffe8e0"], 7);
export const PINK = fit(["#4a1030", "#8a1c50", "#c8306c", "#f0528c", "#ff86b0", "#ffc0d6", "#fff0f6"], 7);
export const BLUE = fit(["#101c4a", "#1c348a", "#2c58c8", "#4c88f0", "#86b8ff", "#c4dcff", "#f2f8ff"], 7);
export const GOLD = fit(["#4a3008", "#8a5c0c", "#c88c14", "#f0b820", "#ffd84c", "#ffec9c", "#fffbe6"], 7);
export const PALE = fit(["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], 7);

const BITS = {
  Z: ["#####", "...#.", "..#..", ".#...", "#####"],
  "!": ["##", "##", "##", "##", "..", "##"],
  "?": [".###.", "#...#", "...#.", "..#..", ".....", "..#.."],
  bulb: [".###.", "#####", "#####", "#####", ".###.", ".#.#.", ".###."],
  up: ["..#..", ".###.", "#####", ".###.", ".###."],
  down: [".###.", ".###.", "#####", ".###.", "..#.."],
};
/** A little picture from rows of '#': centred on (x, y), each cell `k` pixels, a dark copy one pixel down-right behind it. */
export function bits(p, name, x, y, k, col, dark, a = 1) {
  const rows = BITS[name], h = rows.length, w = rows[0].length, x0 = Math.round(x - (w * k) / 2), y0 = Math.round(y - (h * k) / 2);
  for (const [dx, dy, c, al] of [[1, 1, dark, a * 0.8], [0, 0, col, a]]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (rows[j][i] === "#") for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) p.dot(x0 + i * k + u + dx, y0 + j * k + v + dy, c, al);
}

/** A four-pointed sparkle. */
export function spark(p, x, y, r, C, a = 1) {
  for (let d = -r; d <= r; d += 0.5) { const c = Math.abs(d) < r * 0.4 ? WHITE : C[5]; p.dot(x + d, y, c, a); p.dot(x, y + d, c, a); }
  if (r > 2.5) for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p.dot(x + sx, y + sy, C[5], a * 0.8);
}

/** A five-pointed star, filled. */
export function star(p, x, y, R, C, a = 1, rot = -Math.PI / 2) {
  const ri = R * 0.46, seg = TAU / 5, s36 = Math.sin(seg / 2), c36 = Math.cos(seg / 2), n = Math.ceil(R);
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) {
    const d = Math.hypot(dx, dy); let f = ((Math.atan2(dy, dx) - rot) % seg + seg) % seg; if (f > seg / 2) f = seg - f;
    const edge = (R * ri * s36) / (ri * s36 * Math.cos(f) + (R - ri * c36) * Math.sin(f)); if (d > edge) continue;
    p.dot(x + dx, y + dy, d > edge - 1 ? C[3] : dx + dy < 0 ? WHITE : C[5], a);
  }
}

/** A musical note: one head with a flag, or (`two`) a beamed pair. */
export function note(p, x, y, s, C, a = 1, two = false) {
  const head = (hx, hy) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1.5; dx <= 1.5; dx += 0.5) if ((dx / 1.6) ** 2 + (dy / 1.1) ** 2 <= 1) p.dot(hx + dx, hy + dy, dx + dy < -0.5 ? WHITE : C[5], a); };
  if (!two) { head(x - 1, y + s * 0.6); p.line(x + 1, y + s * 0.6, x + 1, y - s, C[5], a); p.line(x + 1, y - s, x + 1 + s * 0.6, y - s * 0.4, WHITE, a); return; }
  head(x - s * 0.7, y + s * 0.7); head(x + s * 0.7, y + s * 0.45);
  p.line(x - s * 0.7 + 2, y + s * 0.7, x - s * 0.7 + 2, y - s * 0.75, C[5], a); p.line(x + s * 0.7 + 2, y + s * 0.45, x + s * 0.7 + 2, y - s, C[5], a);
  p.line(x - s * 0.7 + 2, y - s * 0.75, x + s * 0.7 + 2, y - s, WHITE, a); p.line(x - s * 0.7 + 2, y - s * 0.75 + 1, x + s * 0.7 + 2, y - s + 1, WHITE, a);
}

/** A blade along `rot`: a leaf (pointed at both ends, a midrib) or, with `quill`, a feather (rounder, a pale shaft). */
export function blade(p, x, y, s, rot, C, a = 1, quill = false) {
  const c = Math.cos(rot), n = Math.sin(rot);
  for (let d = -s; d <= s; d += 0.5) { const v = (d + s) / (2 * s), w = s * (quill ? 0.42 : 0.5) * Math.sin(v * Math.PI) ** (quill ? 0.55 : 0.85);
    for (let k = -w; k <= w; k += 0.5) p.dot(x + c * d - n * k, y + n * d + c * k, Math.abs(k) < 0.4 ? (quill ? WHITE : C[2]) : k < 0 ? C[5] : C[4], a); }
  if (quill) p.line(x - c * s, y - n * s, x - c * (s + 2), y - n * (s + 2), C[5], a);
}

/** A tongue of flame standing on (x, y): round below, a tip that leans with `ph`. */
export function flame(p, x, y, s, C, a = 1, ph = 0) {
  const H = s * 2.2;
  for (let d = 0; d <= H; d += 0.5) { const v = d / H, w = s * 0.7 * (v < 0.25 ? Math.sqrt(v / 0.25) : (1 - (v - 0.25) / 0.75) ** 0.8), lean = Math.sin(ph + v * 3) * v * s * 0.5;
    for (let k = -w; k <= w; k += 0.5) { const e = Math.abs(k) / Math.max(0.5, w); p.dot(x + k + lean, y - d, e < 0.4 && v < 0.6 ? WHITE : e < 0.75 ? C[5] : C[3], a); } }
}

/** A drop: round below, pointed above. */
export function drop(p, x, y, s, C, a = 1) {
  for (let d = -s * 1.6; d <= s; d += 0.5) { const w = d < 0 ? s * (1 + d / (s * 1.6)) ** 0.9 : Math.sqrt(Math.max(0, s * s - d * d)); for (let k = -w; k <= w; k += 0.5) p.dot(x + k, y + d, k < -w * 0.3 && d > -s * 0.5 ? WHITE : k > w * 0.5 ? C[3] : C[5], a); }
}

/** The mark of a temper: four hooked strokes about a middle. */
export function vein(p, x, y, s, C, a = 1) {
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const cx = x + sx * s, cy = y + sy * s, mid = Math.atan2(-sy, -sx);
    for (let g = -0.95; g <= 0.95; g += 0.12) { const px = cx + Math.cos(mid + g) * s * 0.72, py = cy + Math.sin(mid + g) * s * 0.72; p.dot(px + 1, py + 1, C[0], a * 0.8); p.dot(px, py, Math.abs(g) < 0.4 ? C[5] : C[3], a); if (s > 3.4) p.dot(px - sx * 0.6, py - sy * 0.6, C[3], a); } }
}

/** An eye `w` wide, `open` 0..1: a pale almond, an iris with a slit and a glint, a dark rim. */
export function eye(p, x, y, w, open, C, a = 1) {
  const h = w * 0.48 * open, n = Math.ceil(w);
  if (h < 0.6) { p.line(x - w, y, x + w, y, C[1], a); return; }
  for (let dx = -n; dx <= n; dx++) { const u = dx / w; if (Math.abs(u) > 1) continue; const lid = h * (1 - u * u);
    for (let dy = -Math.ceil(lid); dy <= Math.ceil(lid); dy++) { if (Math.abs(dy) > lid + 0.3) continue; const rim = Math.abs(dy) > lid - 0.8, ir = Math.hypot(dx, dy * 1.05), R = Math.min(w * 0.45, h * 1.05);
      p.dot(x + dx, y + dy, rim ? C[1] : ir < R ? (Math.abs(dx) < 0.8 ? C[0] : ir < R * 0.55 ? C[3] : C[4]) : WHITE, a); } }
  if (open > 0.6) p.dot(x - w * 0.22, y - h * 0.35, WHITE, a);
}

/** A spiral that turns: `ph` = its phase. */
export function spiral(p, x, y, R, turns, ph, C, a = 1) {
  const n = Math.ceil(R * turns * 5); for (let i = 0; i <= n; i++) { const v = i / n, g = ph + v * turns * TAU, r = R * v; p.dot(x + Math.cos(g) * r, y + Math.sin(g) * r, v < 0.25 ? WHITE : v < 0.7 ? C[5] : C[4], a * (0.5 + 0.5 * v)); }
}

/** A short wavy line along `rot`. */
export function squiggle(p, x, y, len, rot, ph, C, a = 1) {
  const c = Math.cos(rot), n = Math.sin(rot); for (let d = -len; d <= len; d += 0.5) { const k = Math.sin(d * 1.3 + ph) * 1.6; p.dot(x + c * d - n * k, y + n * d + c * k, Math.abs(d) < len * 0.5 ? WHITE : C[5], a); }
}
