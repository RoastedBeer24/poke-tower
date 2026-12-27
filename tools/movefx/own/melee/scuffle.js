// A scuffle for 포켓몬 타워's 시공의 미궁 (치근거리기, 바둥바둥, 난동부리기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Scuffle",
  desc: "A tumble at close quarters: a small cloud that churns in place, limbs poking out of it as quick strokes, little stars knocked loose one after another.",
  tags: ["melee", "scuffle", "brawl", "cloud", "combat", "directional", "one-shot"],
  size: [128, 96],
  origin: [36, 52],
  duration: 0.6,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#6a2848", "#a83c6c", "#dc5c94", "#f48cb8", "#fcbcd8", "#ffe4f0", "#ffffff"], reach: 36, power: 1, cloud: "#efe9e0", seed: 18 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.8, K = o.power, R = 6 + 4 * K, D = 0.42, u = t / D, cl = fit([o.cloud], 1)[0];
  if (u < 1) {
    const grow = Math.min(1, u * 5), thin = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3, beat = Math.floor(t * 20);
    for (let i = 0; i < 6; i++) { const r = rng(o.seed, i, beat), g = (i / 6) * TAU + r.range(-0.4, 0.4), d = R * 0.5 * grow * r.range(0.4, 1); p.disc(X + Math.cos(g) * d, Math.sin(g) * d * 0.8, R * 0.5 * grow * r.range(0.7, 1.1), cl, 0.6 * thin); }
    // limbs: two strokes a beat, out of the cloud and back
    for (let i = 0; i < 2; i++) { const r = rng(o.seed + 3, i, beat), g = r.range(0, TAU), L = R * r.range(1, 1.5) * grow, c = Math.cos(g), s = Math.sin(g) * 0.8; p.line(X + c * R * 0.5, s * R * 0.5, X + c * L, s * L, (v) => (v > 0.7 ? WHITE : C[4]), thin); }
  }
  // stars knocked loose: each pops, hops away and blinks out
  for (let i = 0; i < 3 + Math.round(K); i++) { const born = 0.04 + i * 0.09, a = t - born, life = 0.26; if (a < 0 || a >= life) continue; const r = rng(o.seed + 7, i), g = r.range(-2.6, -0.5), v = a / life, x = X + Math.cos(g) * (R + 10 * v), y = Math.sin(g) * (R + 10 * v) * 0.8 + 14 * v * v, arm = v < 0.6 ? 2 : 1;
    p.px(x, y, WHITE); for (let d = 1; d <= arm; d++) { p.dot(x + d, y, C[5], 1 - v); p.dot(x - d, y, C[5], 1 - v); p.dot(x, y + d, C[5], 1 - v); p.dot(x, y - d, C[5], 1 - v); } }
  if (u < 1) p.glow(X, 0, R + 6, C[4], 0.22 * (1 - u));
}
