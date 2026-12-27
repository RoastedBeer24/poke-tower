// A bite for 포켓몬 타워's 시공의 미궁 (물기, 깨물어부수기, the fang moves), written the pixelfx way (docs/AUTHORING.md).
import { fit, clamp, WHITE } from "../../core/index.js";
import { HIT, pop, sparks } from "./_blow.js";

export const meta = {
  name: "Bite",
  desc: "Fangs alone, no jaw: two long ones come down, two shorter ones come up between them, and they snap shut on the spot with a white clash; they shudder, draw back and fade.",
  tags: ["melee", "bite", "fang", "teeth", "snap", "combat", "directional", "one-shot"],
  size: [128, 88],
  origin: [36, 46],
  duration: 0.36,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], reach: 36, power: 1, seed: 4 },
};

const HOLD = HIT + 0.1, END = HOLD + 0.16;

// one fang: its root at (x, y), `len` long towards `side` (1 = pointing down, -1 = up), bending a little towards the middle (`bend`)
function fang(p, x, y, side, len, hw, bend, C, a) {
  if (len < 1 || a <= 0) return;
  const at = (d) => { const v = d / len; return [x + bend * v * v, hw * (1 - v) ** 0.8]; };
  for (let d = 0; d <= len; d += 0.5) { const [cx, w] = at(d); p.dot(cx - w - 1, y + side * d, C[1], a * 0.7); p.dot(cx + w + 1, y + side * d, C[1], a * 0.7); } // a dark line down each side, so it reads on any ground
  for (let d = 0; d <= len; d += 0.5) { const [cx, w] = at(d); for (let k = -w; k <= w; k += 0.5) p.dot(cx + k, y + side * d, k > w * 0.4 && d < len * 0.8 ? C[4] : k < -w * 0.2 ? WHITE : C[6], a); }
}

export function draw(p, t, o) {
  if (t >= END) return;
  const C = fit(o.palette, 7), X = o.reach, K = o.power, L = 5.5 + 3 * K, hw = 1 + 0.5 * K, far = 3.4 + 1.6 * K, near = 1.8 + 0.6 * K;
  // how far each row still is from shut: open as it appears, then it slams
  const open = 4 + 2.5 * K, gap = t >= HIT ? 0 : t < 0.02 ? open : open * (1 - ((t - 0.02) / (HIT - 0.02)) ** 2);
  const back = clamp((t - HOLD) / (END - HOLD)), a = (t < 0.02 ? 0.4 + 0.6 * (t / 0.02) : 1) * (1 - back), len = 1 - back * 0.5;
  const jig = t >= HIT && t < HIT + 0.05 ? Math.round(Math.sin(t * 110)) : 0;
  const up = -(L - 1.5) - gap - back * 2 + jig, down = L * 0.62 - 1.5 + gap + back * 2;
  fang(p, X - near, down, -1, L * 0.62 * len, hw * 0.8, 0.3, C, a); fang(p, X + near, down, -1, L * 0.62 * len, hw * 0.8, -0.3, C, a); // the lower pair comes up between
  fang(p, X - far, up, 1, L * len, hw, 0.8, C, a); fang(p, X + far, up, 1, L * len, hw, -0.8, C, a); // the upper pair comes down outside them
  if (t < HIT) return;
  const s = t - HIT, W = far + hw + 2;
  if (s < 0.05) { const k = s / 0.05; p.line(X - W * (1 + k * 0.5), 0, X + W * (1 + k * 0.5), 0, WHITE, 1 - k); }
  pop(p, X, 0, 2.5 + 2 * K, 4, Math.PI / 4, C, s / 0.11);
  sparks(p, s, X - W * 0.7, 0, Math.round(1 + K), o.seed, Math.PI, 0.7, 50, 110, 0.15, C);
  sparks(p, s, X + W * 0.7, 0, Math.round(1 + K), o.seed + 9, 0, 0.7, 50, 110, 0.15, C);
  if (s < 0.09) p.glow(X, 0, 9 + 4 * K, C[5], 0.3 * (1 - s / 0.09));
}
