// A start for 포켓몬 타워's 시공의 미궁 (놀래키기), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, WHITE, TAU } from "../../core/index.js";
import { HIT } from "./_blow.js";

export const meta = {
  name: "Boo",
  desc: "Something leaps out at you: a jagged burst thrown open in front, shaking, a mark of fright standing in the middle of it, then it snaps shut.",
  tags: ["melee", "scare", "startle", "burst", "combat", "directional", "one-shot"],
  size: [128, 96],
  origin: [36, 52],
  duration: 0.45,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#1c1430", "#3c2a64", "#5c44a0", "#8468cc", "#b49cec", "#e0d4fc", "#ffffff"], reach: 36, power: 1, seed: 21 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.85, K = o.power, R = 7 + 4 * K, D = 0.34;
  if (t < HIT * 0.5) return;
  const a = t - HIT * 0.5, u = a / D; if (u >= 1) return;
  const open = u < 0.15 ? u / 0.15 : u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1, shake = Math.floor(a * 40) % 2 ? 1 : -1, n = 9;
  // the jagged burst: long and short points by turns, its outline only
  const pt = (i) => { const r = rng(o.seed, i), g = (i / (n * 2)) * TAU, rr = (i % 2 ? R * 0.55 : R * r.range(1, 1.35)) * open; return [X + Math.cos(g) * rr + shake * 0.5, Math.sin(g) * rr * 0.85]; };
  for (let i = 0; i < n * 2; i++) { const [x0, y0] = pt(i), [x1, y1] = pt((i + 1) % (n * 2)); p.line(x0, y0, x1, y1, u < 0.2 ? WHITE : C[5], 1); p.line(x0, y0 + 1, x1, y1 + 1, C[3], 0.8); }
  // the mark of fright in it: a stroke and a dot
  if (open > 0.6) { for (let dy = -4; dy <= 0; dy++) for (const dx of [0, 1]) p.px(X + dx + shake * 0.5, dy - 1, dy < -2 ? WHITE : C[6]); p.px(X + shake * 0.5, 2, WHITE); p.px(X + 1 + shake * 0.5, 2, WHITE); p.px(X + shake * 0.5, 3, C[5]); p.px(X + 1 + shake * 0.5, 3, C[5]); }
  p.glow(X, 0, R * 1.8, u < 0.15 ? WHITE : C[4], 0.4 * (1 - u));
}
