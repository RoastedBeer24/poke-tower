// A slap for 포켓몬 타워's 시공의 미궁 (막치기, 탁쳐서떨구기, 힘껏치기, 두번치기...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HIT, sweep, dust, sparks } from "./_blow.js";

export const meta = {
  name: "Slap",
  desc: "An open hand swatted down across the front in a thin quick arc: it lands with a crossed smack mark and a small puff.",
  tags: ["melee", "slap", "swat", "hit", "combat", "directional", "one-shot"],
  size: [128, 96],
  origin: [40, 48],
  duration: 0.36,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], reach: 36, power: 1, up: false, puff: "#e8e2d6", seed: 9 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.9, K = o.power, s = o.up ? -1 : 1, T = HIT * 1.4;
  const head = t < T ? (t / T) ** 1.4 : 1, fade = t < T ? 1 : 1 - (t - T) / 0.12;
  sweep(p, 0, 0, X, 1, -1.05 * s, 0.4 * s, head, 0.75, 1 + 0.9 * K, C, fade);
  if (t < HIT) return;
  const a = t - HIT, u = a / 0.16, L = (3 + 2.5 * K) * (0.5 + 0.5 * Math.min(1, u * 4));
  // the smack: two short strokes crossed
  if (u < 1) for (let d = -L; d <= L; d += 0.5) { const c = Math.abs(d) < L * 0.4 ? WHITE : C[5]; p.dot(X + d, d * 0.9, c, 1 - u); p.dot(X + d, -d * 0.9, c, 1 - u); }
  dust(p, a, X + 1, 1, 2 + Math.round(K), o.seed, 2.2 + K, 7, 0.26, fit([o.puff], 1)[0]);
  sparks(p, a, X, 0, 2, o.seed + 2, 0, 1.3, 60, 120, 0.15, C);
  if (a < 0.1) p.glow(X, 0, (8 + 5 * K) * (1 - a / 0.1) + 3, C[6], 0.4 * (1 - a / 0.1));
}
