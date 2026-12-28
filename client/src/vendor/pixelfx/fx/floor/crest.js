// A piece of a wave's front on the floor, for 포켓몬 타워's 시공의 미궁, written the pixelfx way (docs/AUTHORING.md). The game sets these side by side along the ring, so the band is exactly as thick as the wave hurts.
import { fit, hex, WHITE } from "../../core/index.js";
import { md, h2 } from "./_floor.js";

export const meta = {
  name: "Wave crest",
  desc: "A short piece of a wave running over the floor; pieces set side by side make a ring of any size.",
  tags: ["wave", "shockwave", "floor", "ring", "tile", "loop"],
  size: [64, 48],
  origin: [32, 24],
  duration: 0.6,
  loop: true,
  fps: 10,
  bg: "ground",
  options: { palette: ["#0e2e5a", "#14508c", "#1c76bc", "#36a2e0", "#78ccf4", "#c4ecff", "#ffffff"], edge: "#9be8ff", hot: "#ffffff", w: 16, span: 9, back: false },
};

export function draw(p, t, o) {
  const ph = md(t / meta.duration, 1), C = fit(o.palette, 7), EDGE = hex(o.edge), HOT = hex(o.hot), w = o.w / 2, n = o.span, dir = o.back ? -1 : 1;
  p.each(-w, -n / 2, w, n / 2, (x0, y, sx, sy) => { const x = x0 * dir; if (Math.abs(x) > w || Math.abs(y) > n / 2) return; const v = (x + w) / (2 * w);
    if (x > w - 1.4) { p.put(sx, sy, WHITE, 1); return; } if (x > w - 2.8) { p.put(sx, sy, HOT, 1); return; } if (x < -w + 1.2) { p.put(sx, sy, EDGE, 1); return; }
    if (h2(Math.floor(x + ph * 6), Math.floor(md(y + n, n)), 4) > 0.9) { p.blendPx(sx, sy, HOT, 0.8); return; }
    p.blendPx(sx, sy, C[2 + Math.min(3, Math.floor(v * 4))], 0.12 + 0.5 * v * v); });
}
