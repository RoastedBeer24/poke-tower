// A punch for 포켓몬 타워's 시공의 미궁 (불꽃펀치, 메가톤펀치, 바위깨기...), written the pixelfx way (docs/AUTHORING.md): small, for a 20 px body.
import { fit, WHITE } from "../../core/index.js";
import { HIT, pop, ring, sparks, chips, speed } from "./_blow.js";

export const meta = {
  name: "Punch",
  desc: "A fist shoots forward on lines of speed and lands: a white knock, a star of short rays, a ring, a few sparks; with chips, bits of stone fly off.",
  tags: ["melee", "punch", "fist", "hit", "combat", "directional", "one-shot"],
  size: [128, 88],
  origin: [36, 46],
  duration: 0.4,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#4a1712", "#a8321c", "#e0561d", "#ff8a2a", "#ffc24a", "#fff0a6", "#ffffff"], reach: 36, power: 1, chips: 0, stone: ["#d8cdb8", "#a89a84", "#6e6456"], seed: 3 },
};

// the fist: a knuckled knob, lit on top, dark below, two creases between the fingers on its front
function fist(p, x, y, r, C, a = 1) {
  const R = Math.round(r);
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      if (Math.abs(dx) === R && Math.abs(dy) === R) continue;
      const edge = Math.abs(dx) === R || Math.abs(dy) === R, c = dy === -R || (dx === R && dy < 0) ? C[6] : edge ? C[2] : dy < 0 ? C[5] : C[4];
      p.dot(x + dx, y + dy, dx > 0 && !edge && (dy === -1 || dy === 1) && R > 2 ? C[3] : c, a);
    }
}

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach, K = o.power, r = 2.6 + 1.6 * K;
  if (t < HIT) {
    const u = t / HIT, x = X * (0.25 + 0.75 * u * u) - r;
    speed(p, x - r, 0, 3, r * 0.9, (7 + 7 * K) * (0.4 + u), C);
    fist(p, x, 0, r, C);
    p.glow(x, 0, 8 + 4 * K, C[4], 0.25);
    return;
  }
  const a = t - HIT;
  ring(p, X, 0, 2, 6 + 5 * K, 1, C, a / (0.2 + 0.06 * K));
  pop(p, X, 0, 5 + 5 * K, K > 1.15 ? 8 : 6, -0.3, C, a / (0.18 + 0.06 * K));
  sparks(p, a, X, 0, Math.round(2 + 3 * K), o.seed, 0, 1, 80, 150 + 60 * K, 0.2, C);
  if (o.chips) chips(p, a, X, 0, o.chips, o.seed + 9, -0.7, 1.2, 60, 150, 430, 0.42, fit(o.stone, 3), Math.ceil(o.chips / 2));
  if (a < 0.13) fist(p, X - r - a * 22, 0, r, C, a < 0.05 ? 1 : 1 - (a - 0.05) / 0.08);
  if (a < 0.16) p.glow(X, 0, (12 + 8 * K) * (1 - a / 0.16) + 4, a < 0.04 ? WHITE : C[5], 0.5 * (1 - a / 0.16));
}
