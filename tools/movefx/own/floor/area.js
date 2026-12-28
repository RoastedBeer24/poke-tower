// What stays on the floor and hurts, for 포켓몬 타워's 시공의 미궁, written the pixelfx way (docs/AUTHORING.md): a pool, a charged zone, a lane, a breath that goes on, a whirl that pulls. The edge is exactly where it hurts; the room shows through the inside.
import { fit, hex, clamp, WHITE, INK, TAU } from "../../core/index.js";
import { shapeOf, TEX, md, h2 } from "./_floor.js";

export const meta = {
  name: "Floor area",
  desc: "An attack that lies on the floor: a bright double rim on its exact edge, sparse moving marks of its element over a see-through inside.",
  tags: ["area", "floor", "pool", "zone", "hazard", "aoe", "loop"],
  size: [192, 160],
  origin: [96, 80],
  duration: 1.2,
  loop: true,
  fps: 10,
  bg: "ground",
  options: { palette: ["#4a1118", "#8c1d1c", "#cc3a1a", "#f2701f", "#ffae35", "#ffe27a", "#fff8d6"], edge: "#ff7a2a", fill: "#c4200f", hot: "#ffd25a", shape: "disc", kind: "pool", tex: "crack", r: 44, half: 0.7, len: 80, w: 26, pull: 0, out: false, friend: false },
};
const D = meta.duration;

export function draw(p, t, o) {
  const ph = md(t / D, 1), C = fit(o.palette, 7), EDGE = hex(o.edge), FILL = hex(o.fill), HOT = hex(o.hot), kind = o.kind;
  if (kind === "caltrop") return caltrop(p, ph, C);
  if (kind === "vortex" || kind === "well") whirl(p, ph, o, C, EDGE, HOT);
  if (kind === "well") return;
  const S = shapeOf(o), [x0, y0, x1, y1] = S.box, tf = TEX[o.tex] ?? TEX.crack, fr = o.friend, core = kind === "vortex";
  p.each(x0 - 2, y0 - 2, x1 + 2, y1 + 2, (x, y, sx, sy) => {
    const sd = S.sd(x, y); if (sd > 1.2) return; const q = S.q;
    if (sd > 0) { if (!fr) p.blendPx(sx, sy, INK, 0.55); return; }
    if (fr) { if (sd > -1.6) { if (((sx + sy) & 3) < 2) p.put(sx, sy, EDGE, 1); else p.blendPx(sx, sy, EDGE, 0.35); return; } }
    else { if (sd > -1.3) { p.put(sx, sy, HOT, 1); return; } if (sd > -2.7) { p.put(sx, sy, EDGE, 1); return; } }
    if (core) { const v = md((Math.atan2(y, x) * 3) / TAU + q * 0.9 + ph, 1); p.blendPx(sx, sy, v < 0.28 ? HOT : v < 0.55 ? C[4] : C[2], v < 0.55 ? 0.62 : 0.3); return; }
    let on = tf(x, y, ph), c = EDGE, a = 0.5;
    if (!on) switch (kind) { // how each kind moves
      case "pool": if (md(x + y * 0.5 - ph * 48, 48) < 2.2) { on = true; c = HOT; a = 0.2; } break;
      case "zone": if (md(q + ph * 0.5, 0.5) < 0.035 && q > 0.12) { on = true; c = HOT; a = 0.34; } break;
      case "lane": case "trail": { const row = Math.floor(y / 5); if (md(y, 5) < 1 && md(x - ph * 48 + h2(row, 1, 11) * 48, 48) < 13) { on = true; c = HOT; a = 0.5; } break; }
      case "breath": { const an = Math.atan2(y, x), b = Math.floor(an * 9), d = q * o.r; if (Math.abs(an * 9 - b - 0.5) * d < 5.5 && md(d - ph * 36 + h2(b, 2, 12) * 36, 36) < 11) { on = true; c = HOT; a = 0.5; } break; }
    }
    if (on) p.blendPx(sx, sy, c, fr ? a * 0.8 : a);
    else if (sd > -8) p.blendPx(sx, sy, C[3], (fr ? 0.2 : 0.36) * (1 + (sd + 2.7) / 5.3) + 0.07);
    else p.blendPx(sx, sy, FILL, fr ? 0.05 : 0.08);
  });
}
// thin arms turning towards the middle (away from it when it pushes), a dashed line where the pull ends, motes on their way in
function whirl(p, ph, o, C, EDGE, HOT) {
  const R = o.pull || o.r * 3, sg = o.out ? -1 : 1, r = o.kind === "well" ? 0 : o.r;
  p.each(-R - 1, -R - 1, R + 1, R + 1, (x, y, sx, sy) => { const d0 = Math.hypot(x, y), d = d0 / R; if (d > 1 || d0 < r) return; const v = md((Math.atan2(y, x) * 3) / TAU + Math.log(d + 0.08) * 1.5 * sg + ph, 1); if (v < 0.06) p.blendPx(sx, sy, C[5], 0.5 * (1 - d * 0.55)); else if (v < 0.15) p.blendPx(sx, sy, C[3], 0.28 * (1 - d * 0.5)); });
  const n = Math.ceil(TAU * R / 11) * 11; for (let j = 0; j < n; j++) { if (md(j - ph * 22, 11) >= 5.5) continue; const a = (j / n) * TAU; p.dot(Math.cos(a) * R, Math.sin(a) * R, EDGE, 0.9); }
  for (let j = 0; j < 9; j++) { const u = md(ph + j / 9, 1), a = j * 2.4 + u * 2.4 * sg, d = sg > 0 ? R * (1 - u * 0.92) : R * (0.08 + u * 0.92); p.dot(Math.cos(a) * d, Math.sin(a) * d, WHITE, 0.4 + 0.5 * u); p.dot(Math.cos(a) * d + 1, Math.sin(a) * d, HOT, 0.3 + 0.4 * u); }
}
// sharp stones left on the floor
function caltrop(p, ph, C) {
  for (const [dx, dy, h] of [[-5, 2, 8], [1, 3, 12], [6, 1, 7]]) { for (let yy = 0; yy < h; yy++) { const w = Math.max(0, Math.round(3 * (1 - yy / h))); for (let xx = -w; xx <= w; xx++) p.px(dx + xx, dy - yy, xx < 0 ? C[4] : xx === w ? C[1] : C[2]); } p.px(dx, dy - h, C[5]); }
  const g = Math.floor(ph * 3) % 3, s = [[-5, -6], [1, -9], [6, -6]][g], u = md(ph * 3, 1); if (u < 0.4) { p.px(s[0], s[1], WHITE); p.dot(s[0] - 1, s[1], WHITE, 0.7); p.dot(s[0] + 1, s[1], WHITE, 0.7); p.dot(s[0], s[1] - 1, WHITE, 0.7); p.dot(s[0], s[1] + 1, WHITE, 0.7); }
}
void clamp;
