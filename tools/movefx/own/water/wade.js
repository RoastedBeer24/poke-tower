// Someone's legs in shallow water, for 포켓몬 타워's town: the ring a step sends out over the water and the drops it throws up. Written the pixelfx way (docs/AUTHORING.md),
// in the size it is shown (one pixel = one of the map's), so nothing is lost by shrinking.
import { fit, rng, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Wading",
  desc: "A step in shallow water: rings that run out from the legs and break up, or a little crown of drops that leaps up and falls back.",
  tags: ["water", "step", "ripple", "spray", "one-shot"],
  size: [64, 56],
  origin: [32, 36],
  duration: 0.9,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#2f7fa8", "#59b4cf", "#9adfe8", "#d6f6f8", "#ffffff"], kind: "ring", power: 1, seed: 4 },
};

const ease = u => 1 - (1 - u) * (1 - u);
export function draw(p, t, o) {
  const C = fit(o.palette, 5), K = o.power, S = o.seed;
  if (o.kind === "ring") {   // lies on the ground, which the camera tilts by itself: nearly round here
    for (let k = 0; k < 2; k++) {
      const a = t - k * 0.2, L = 0.68; if (a < 0 || a >= L) continue;
      const u = a / L, R = 6 + (k ? 7 : 10) * K * ease(u), n = Math.ceil(R * TAU), gap = u * u * 0.85;
      for (let i = 0; i < n; i++) {
        const g = (i / n) * TAU, seg = Math.floor(g / TAU * 14); if (rng(S + k, seg).range(0, 1) < gap) continue;   // it breaks up as it runs
        const x = Math.cos(g) * R, y = Math.sin(g) * R * 0.86;
        p.dot(x, y, u < 0.3 ? WHITE : y < 0 ? C[3] : C[4], 0.95 * (1 - u * 0.7)); if (u < 0.45) p.dot(x, y + 1, C[1], 0.5 * (1 - u));
      }
    }
    return;
  }
  const n = Math.round(5 + 7 * K);
  for (let i = 0; i < n; i++) {   // drops thrown up and out to both sides of the legs
    const r = rng(S, i), a = t - r.range(0, 0.05), side = i % 2 ? 1 : -1, vx = side * r.range(14, 40) * (0.7 + 0.3 * K), vy = -r.range(62, 104) * (0.6 + 0.4 * K), G = 300, L = (-2 * vy) / G; if (a < 0 || a >= L) continue;
    const x = side * r.range(4, 7) + vx * a, y = vy * a + (G * a * a) / 2;
    p.px(x, y, a / L < 0.6 ? WHITE : C[3]); if (r.range(0, 1) < 0.5 * K + 0.2) { p.dot(x, y + 1, C[2], 1); if (vy + G * a < 0) p.dot(x, y + 2, C[1], 0.6); }
  }
  if (t < 0.22 * (0.6 + 0.4 * K)) {   // the water heaped up round the legs
    const u = t / 0.22, h = Math.sin(Math.min(1, u) * Math.PI) * (2 + 3 * K);
    for (let x = -9; x <= 9; x++) { if (Math.abs(x) < 4) continue; const e = h * (0.55 + 0.45 * rng(S + 7, x + 20).range(0, 1)) * (1 - Math.abs(Math.abs(x) - 7) / 5); for (let y = 0; y < e; y++) p.dot(x, 1 - y, y > e - 1.5 ? WHITE : C[2], 0.95); }
  }
}
