// Things let go all round a body, for 포켓몬 타워's 시공의 미궁 (애교의 하트, 소란피기의 음표, 하품의 Z, 수면가루...), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, clamp, WHITE, TAU } from "../../core/index.js";
import { PINK, BLUE, GOLD, bits, heart, note, star, spark, blade, flame, drop, squiggle } from "./_glyph.js";

export const meta = {
  name: "Scatter",
  desc: "A handful of small things let go round a body, drifting out and thinning away: hearts, notes, sleepy Zs, stars, sparkles, feathers, leaves, seeds, powder, wisps, tears, squiggles.",
  tags: ["sign", "scatter", "hearts", "notes", "powder", "status", "area", "one-shot"],
  size: [256, 256],
  origin: [128, 128],
  duration: 0.9,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], kind: "heart", reach: 60, power: 1, count: 7, rise: 0, seed: 33 },
};

const ease = (x) => 1 - (1 - clamp(x)) ** 2.4;

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.reach, K = o.power, kind = o.kind, n = o.count, fast = kind === "star" || kind === "leaf", slow = kind === "zed" || kind === "powder" || kind === "wisp";
  if (t < 0.08) p.glow(0, 0, 10 + 5 * K, kind === "heart" ? PINK[4] : C[5], 0.45 * (1 - t / 0.08));
  for (let i = 0; i < n; i++) {
    const r = rng(o.seed, i), born = r.range(0, slow ? 0.3 : 0.14), life = (fast ? 0.42 : slow ? 0.6 : 0.5) * r.range(0.85, 1.1), s = t - born; if (s < 0 || s >= life) continue;
    const u = s / life, g = (i / n) * TAU + r.range(-0.3, 0.3), far = R * r.range(0.55, 1) * (kind === "powder" ? 0.8 : 1), d = 6 + (far - 6) * ease(u), sway = Math.sin(u * 7 + i * 1.7) * (slow ? 3 : 1.2);
    const x = Math.cos(g) * d - Math.sin(g) * sway, y = Math.sin(g) * d * (o.rise ? 0.55 : 1) + Math.cos(g) * sway - o.rise * u * 22, a = u < 0.12 ? u / 0.12 : u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1, big = 0.7 + 0.5 * r.range(0, 1) * K;
    switch (kind) {
      case "heart": heart(p, x, y, 2.8 + 1.6 * big, PINK, a); break;
      case "note": note(p, x, y, 3.2 + 1.3 * big, C, a, i % 3 === 0); break;
      case "zed": bits(p, "Z", x, y, i % 3 === 0 ? 2 : 1, i % 2 ? BLUE[5] : WHITE, BLUE[1], a); break;
      case "star": star(p, x, y, 3.2 + 1.8 * big, GOLD, a, -Math.PI / 2 + u * 3 + i); break;
      case "spark": spark(p, x, y, (1.5 + 2 * big) * (0.6 + 0.4 * Math.abs(Math.sin(u * 9 + i))), C, a); break;
      case "feather": blade(p, x, y, 3.6 + 1.5 * big, g + Math.sin(u * 5 + i) * 0.9, C, a, true); break;
      case "leaf": blade(p, x, y, 3.2 + 1.3 * big, g + u * 6 + i, C, a); break;
      case "seed": { for (let dy = -1.5; dy <= 1.5; dy += 0.5) for (let dx = -2; dx <= 2; dx += 0.5) if ((dx / 2.1) ** 2 + (dy / 1.6) ** 2 <= 1) p.dot(x + dx, y + dy - Math.sin(u * Math.PI) * 8, dx + dy < -0.5 ? WHITE : dx + dy < 1 ? C[5] : C[3], a); break; }
      case "powder": { p.disc(x, y + u * 3, 5 + 2 * K, C[4], 0.26 * a); for (let k = 0; k < 6; k++) { const q = rng(o.seed + 7, i, k), px = x + q.range(-6, 6), py = y + q.range(-6, 6) + u * 5; p.dot(px, py, k < 2 ? WHITE : k < 4 ? C[5] : C[4], a * (Math.floor(t * 20 + k + i) % 4 ? 1 : 0.4)); if (k < 2) p.dot(px + 1, py, C[5], a); } break; }
      case "wisp": flame(p, x, y + 4, 2.6 + 1.2 * big, C, a, t * 12 + i); p.glow(x, y, 7, C[4], 0.25 * a); break;
      case "tear": drop(p, x * 0.5, y * 0.3 + u * u * 16, 1.3 + 0.5 * big, BLUE, a); break;
      case "squiggle": squiggle(p, x, y, 3 + 1.5 * big, g + Math.PI / 2, t * 22 + i, C, a); break;
    }
  }
}
