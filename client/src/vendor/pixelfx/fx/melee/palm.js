// An open-handed push for 포켓몬 타워's 시공의 미궁 (발경), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HIT, out, sparks, speed } from "./_blow.js";

export const meta = {
  name: "Palm strike",
  desc: "A flat hand is thrust out and stops dead: a white print where it lands, and the push goes on without it as three bowed waves of force, each wider and fainter.",
  tags: ["melee", "palm", "push", "shockwave", "hit", "combat", "directional", "one-shot"],
  size: [136, 88],
  origin: [36, 44],
  duration: 0.42,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#4a1712", "#a8321c", "#e0561d", "#ff8a2a", "#ffc24a", "#fff0a6", "#ffffff"], reach: 36, power: 1, seed: 5 },
};

// the hand seen edge on: a tall slab, fingers a little apart at its top
function hand(p, x, y, h, C, a = 1) {
  for (let dy = -h; dy <= h; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (Math.abs(dy) === h && dx !== 0) continue;
    p.dot(x + dx, y + dy, dx === 1 ? C[6] : dx === 0 ? C[5] : C[3], a);
  }
  p.dot(x - 2, y + h - 1, C[4], a); p.dot(x - 2, y + h - 2, C[4], a); // the thumb
}

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach, K = o.power, H = Math.round(3 + 2 * K);
  if (t < HIT) {
    const u = t / HIT, x = X * (0.3 + 0.7 * u * u) - 2;
    speed(p, x - 3, 0, 3, H * 0.7, (6 + 6 * K) * (0.4 + u), C);
    hand(p, x, 0, H, C);
    return;
  }
  const a = t - HIT;
  // the push: three bowed fronts running on ahead of the hand
  for (let i = 0; i < 3; i++) {
    const age = a - i * 0.045, life = 0.24;
    if (age < 0 || age >= life) continue;
    const u = age / life, d = (3 + i * 2) + (9 + 6 * K) * out(u), half = 0.55 + 0.25 * u, R = 9 + 5 * K + d * 0.5, cx = X + d - R, n = Math.round(R * half * 3);
    for (let k = -n; k <= n; k++) {
      const g = (k / n) * half, e = Math.abs(k) / n;
      p.dot(cx + Math.cos(g) * R, Math.sin(g) * R, u < 0.25 && e < 0.5 ? WHITE : e > 0.75 ? C[3] : i === 0 ? C[5] : C[4], (1 - u) * (1 - e * 0.5));
      if (i === 0 && u < 0.5 && e < 0.6) p.dot(cx + Math.cos(g) * R - 1, Math.sin(g) * R, C[5], 1 - u * 2);
    }
  }
  if (a < 0.1) { hand(p, X - 2, 0, H, C, 1 - a / 0.1); for (let dy = -H - 1; dy <= H + 1; dy++) p.dot(X, dy, WHITE, 1 - a / 0.1); }
  sparks(p, a, X + 2, 0, Math.round(2 + 2 * K), o.seed, 0, 0.7, 70, 150, 0.18, C);
  if (a < 0.14) p.glow(X + 2, 0, (10 + 6 * K) * (1 - a / 0.14) + 4, a < 0.04 ? WHITE : C[5], 0.45 * (1 - a / 0.14));
}
