// A bite for 포켓몬 타워's 시공의 미궁 (물기, 깨물어부수기, the fang moves), written the pixelfx way (docs/AUTHORING.md).
import { Particles, P, Rng, fit, clamp, ease, WHITE } from "../../core/index.js";

export const meta = {
  name: "Bite",
  desc: "Two rows of fangs open wide in front and snap shut: a white flash where they meet, the teeth sink in and shudder, flecks fly, then the jaws fade from the tips.",
  tags: ["melee", "bite", "fang", "jaw", "beast", "combat", "directional", "one-shot"],
  size: [112, 96],
  origin: [28, 70],
  duration: 0.7,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    palette: ["#2a0a14", "#5c1024", "#a01c30", "#e04038", "#ff8a5a", "#ffd0a0", "#fff4e0", "#ffffff"],
    size: 17,
    reach: 36,
    seed: 4,
  },
};

const SNAP = 0.1, HOLD = 0.24, D = meta.duration; // open until SNAP, shut and held until HOLD, then gone

export function create(o) {
  const C = fit(o.palette, 8), W = o.size, X = o.reach, Y = -20, R = new Rng(o.seed), ps = new Particles({ seed: o.seed });
  // the fangs of a jaw, from the outer ones to the long middle ones: [x, half-width, length]. The lower row stands in the gaps of the upper one.
  const row = (n) => { const l = []; for (let i = 0; i < n; i++) { const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; l.push([u * W * (n === 5 ? 0.84 : 0.63), W * 0.2, W * (0.62 + 0.5 * (1 - Math.abs(u)) ** 0.8)]); } return l; };
  const JAW = { [-1]: row(5), 1: row(4) }, LONG = W * 1.12;
  let t = 0, snapped = false;
  // how far each jaw still is from shut: it opens a little wider first, then slams
  const gapAt = (q) => (q >= SNAP ? 0 : q < SNAP * 0.5 ? W * (0.85 + 0.25 * ease.outQuart(q / (SNAP * 0.5))) : W * 1.1 * (1 - ease.inQuart((q - SNAP * 0.5) / (SNAP * 0.5))));
  return {
    update(dt) {
      t += dt;
      if (!snapped && t >= SNAP) { snapped = true; for (let i = 0; i < 18; i++) { const a = R.range(-0.6, 0.6) + (R.chance(0.5) ? 0 : Math.PI), v = R.range(60, 180); ps.spawn(P.SPARK, X + R.range(-W * 0.7, W * 0.7), Y + R.range(-2, 2), Math.cos(a) * v, Math.sin(a) * v * 0.5 - 20, R.range(0.16, 0.36), i % 3 ? C[6] : C[4], 1); } }
      ps.update(dt);
    },
    draw(p) {
      if (t >= D) return;
      const gap = gapAt(t), out = clamp((t - HOLD) / (D - HOLD - 0.06)), a = t < 0.03 ? t / 0.03 : 1, shut = t >= SNAP, jig = shut && t < HOLD ? Math.round(Math.sin(t * 90) * 1.2) : 0;
      for (const side of [-1, 1]) { // the upper jaw, then the lower: the gum behind, the fangs pointing at each other, their tips past the middle when shut
        const gy = Y + side * (gap + LONG * 0.86) + (side < 0 ? jig : 0);
        if (out < 0.8) { const k = a * (1 - out / 0.8), bow = side * W * 0.22, pts = [[X - W * 1.08, gy + bow], [X - W * 0.5, gy + side * 1.5], [X + W * 0.5, gy + side * 1.5], [X + W * 1.08, gy + bow]]; for (let i = 0; i < 3; i++) { p.beam(pts[i][0], pts[i][1] + side * 2, pts[i + 1][0], pts[i + 1][1] + side * 2, 5, C[1], k); p.beam(pts[i][0], pts[i][1] + side * 1.5, pts[i + 1][0], pts[i + 1][1] + side * 1.5, 3, C[2], k); } }
        for (const [tx, hw, len] of JAW[side]) {
          const L = len * (1 - out), x = X + tx, tip = gy - side * L;
          if (L < 1.4) continue;
          p.tri(x - hw - 1, gy, x + hw + 1, gy, x, tip - side, C[1], a); // its dark edge
          p.tri(x - hw, gy, x + hw, gy, x, tip, C[6], a);
          p.tri(x, gy, x + hw, gy, x, tip, C[5], a); // the shaded half
          p.line(x - hw, gy, x, tip, WHITE, a);
        }
      }
      if (shut) { const k = clamp((t - SNAP) / 0.09); if (k < 1) { p.beam(X - W * (1.1 + k * 0.6), Y, X + W * (1.1 + k * 0.6), Y, 3.4 * (1 - k) + 0.6, WHITE, 1); p.glow(X, Y, W * 2.4, C[5], 0.8 * (1 - k)); } p.glowLine(X - W, Y, X + W, Y, 9, C[3], 0.4 * (1 - out)); }
      else p.glow(X, Y, W * 1.5, C[3], 0.25 * a);
      ps.draw(p);
    },
  };
}
