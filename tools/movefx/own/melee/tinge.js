// What an element leaves on a blow, for 포켓몬 타워's 시공의 미궁 (a fire punch's embers, an ice punch's frost, a thunder punch's forks...), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, bolt, WHITE, TAU } from "../../core/index.js";
import { out, chips } from "./_blow.js";

export const meta = {
  name: "Element tinge",
  desc: "What an element leaves where a blow landed: rising embers, sprouting frost, forks of lightning, wisps of shade, venom bubbles, motes drawn back, streaks of aura, cracks, or a swarm.",
  tags: ["melee", "element", "accent", "ember", "frost", "spark", "one-shot"],
  size: [128, 96],
  origin: [64, 56],
  duration: 0.6,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#4a1712", "#a8321c", "#e0561d", "#ff8a2a", "#ffc24a", "#fff0a6", "#ffffff"], kind: "ember", power: 1, back: 30, seed: 24 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), K = o.power, n = Math.round(4 + 3 * K), S = o.seed;
  switch (o.kind) {
    case "ember": // tongues of flame that lick up and break into sparks
      for (let i = 0; i < n; i++) { const r = rng(S, i), b = r.range(0, 0.12), a = t - b, L = r.range(0.26, 0.42); if (a < 0 || a >= L) continue; const u = a / L, x = r.range(-6, 6) * K + Math.sin(u * 6 + i) * 1.5, y = 2 - u * r.range(12, 20) * K, h = Math.round((3 + 2 * K) * (1 - u));
        for (let d = 0; d <= h; d++) p.dot(x, y + d, d === 0 ? (u < 0.3 ? WHITE : C[5]) : d < h * 0.6 ? C[4] : C[3], 1 - u * 0.5); if (u < 0.5) p.dot(x + 1, y + h * 0.5, C[4], 1); }
      if (t < 0.25) p.glow(0, -3, 9 + 5 * K, C[4], 0.4 * (1 - t / 0.25)); break;
    case "frost": // crystals that sprout from the spot and shatter to dust
      for (let i = 0; i < n; i++) { const r = rng(S, i), g = (i / n) * TAU + r.range(-0.3, 0.3), L = (5 + 4 * K) * r.range(0.6, 1), grow = out(t / 0.12), fade = t < 0.3 ? 1 : 1 - (t - 0.3) / 0.2; if (fade <= 0) continue; const c = Math.cos(g), s = Math.sin(g) * 0.8;
        for (let d = 1; d <= L * grow; d += 0.5) { const w = d < L * 0.5 ? 1 : 0; p.dot(c * d, s * d, d > L * grow - 1.5 ? WHITE : C[5], fade); if (w) p.dot(c * d - s, s * d + c, C[4], fade); } }
      for (let i = 0; i < n; i++) { const r = rng(S + 3, i), a = t - 0.3, L = 0.25; if (a < 0 || a >= L) continue; const u = a / L, g = r.range(0, TAU); p.dot(Math.cos(g) * (6 + 6 * u) * K, Math.sin(g) * (5 + 5 * u) * K + u * 4, u < 0.4 ? WHITE : C[5], 1 - u); }
      if (t < 0.2) p.glow(0, 0, 10 + 5 * K, C[5], 0.4 * (1 - t / 0.2)); break;
    case "volt": // forks that jump out of the spot, twice
      for (let k = 0; k < 2; k++) { const a = t - k * 0.11; if (a < 0 || a >= 0.1) continue; for (let i = 0; i < 2 + Math.round(K); i++) { const r = rng(S, i, k), g = r.range(0, TAU), L = (8 + 6 * K) * r.range(0.6, 1), pts = bolt(rng(S + 9, i, k, Math.floor(a * 40)), 0, 0, Math.cos(g) * L, Math.sin(g) * L * 0.85, { jag: 0.3, depth: 3 });
        p.polyline(pts, a < 0.05 ? WHITE : C[5], 1); } p.glow(0, 0, 10 + 6 * K, a < 0.04 ? WHITE : C[5], 0.5 * (1 - a / 0.1)); }
      for (let i = 0; i < 3; i++) { const r = rng(S + 5, i), a = t - 0.2 - r.range(0, 0.15); if (a < 0 || a >= 0.08) continue; const x = r.range(-8, 8) * K, y = r.range(-8, 6) * K; p.px(x, y, WHITE); p.dot(x + 1, y, C[5], 1); p.dot(x, y - 1, C[5], 1); } break;
    case "shade": // wisps that curl up and away
      for (let i = 0; i < n; i++) { const r = rng(S, i), a = t - r.range(0, 0.1), L = r.range(0.3, 0.45); if (a < 0 || a >= L) continue; const u = a / L, x = r.range(-7, 7) * K + Math.sin(u * 5 + i * 2) * 3, y = 2 - u * 16 * K;
        p.disc(x, y, (2.4 + K) * (1 - u * 0.6), C[2], 0.5 * (1 - u)); p.dot(x, y, C[4], 1 - u); if (u < 0.3) p.dot(x, y - 1, C[5], 1); }
      break;
    case "toxic": // bubbles that swell and pop
      for (let i = 0; i < n; i++) { const r = rng(S, i), a = t - r.range(0, 0.2), L = r.range(0.2, 0.32); if (a < 0 || a >= L) continue; const u = a / L, x = r.range(-8, 8) * K, y = r.range(-2, 5) - u * 8, R = (1.5 + r.range(0, 1.5) * K) * (0.5 + u);
        if (u < 0.8) { for (let g = 0; g < TAU; g += 0.6) p.dot(x + Math.cos(g) * R, y + Math.sin(g) * R, Math.sin(g) < 0 ? C[5] : C[3], 1); p.dot(x - R * 0.4, y - R * 0.4, WHITE, 1); } else for (let g = 0; g < TAU; g += 1.05) p.dot(x + Math.cos(g) * (R + 2), y + Math.sin(g) * (R + 2), C[5], 1); }
      break;
    case "drain": // motes pulled out of the spot and drawn back along -x to the striker
      for (let i = 0; i < n + 2; i++) { const r = rng(S, i), a = t - 0.05 - r.range(0, 0.18), L = r.range(0.26, 0.36); if (a < 0 || a >= L) continue; const u = a / L, e = u * u, x = r.range(-5, 5) * (1 - e) - o.back * e, y = r.range(-7, 5) * (1 - e) - Math.sin(u * Math.PI) * r.range(3, 9);
        p.px(x, y, u > 0.7 ? WHITE : C[6]); p.dot(x + 1, y, C[5], 1); p.dot(x + 2 + e * 3, y, C[4], 0.7); p.dot(x, y + 1, C[4], 0.8); }
      if (t > 0.3 && t < 0.52) p.glow(-o.back, -2, 9 + 4 * K, C[5], 0.45 * (1 - Math.abs(t - 0.41) / 0.11)); break;
    case "aura": // streaks of force rising round the body
      for (let i = 0; i < n + 3; i++) { const r = rng(S, i), a = t - r.range(0, 0.22), L = r.range(0.2, 0.3); if (a < 0 || a >= L) continue; const u = a / L, g = r.range(0, TAU), x = Math.cos(g) * (8 + 3 * K), y = 6 + Math.sin(g) * 3 - u * (16 + 8 * K), h = 3 + 3 * K;
        for (let d = 0; d < h; d++) p.dot(x, y + d, d < 1 ? WHITE : d < h * 0.5 ? C[5] : C[4], (1 - u) * (1 - d / h * 0.6)); }
      if (t < 0.4) p.glow(0, -2, 14 + 5 * K, C[4], 0.3 * (1 - t / 0.4)); break;
    case "crack": { // cracks that split out of the spot, and the splinters they throw
      const m = 3 + Math.round(K), grow = out(t / 0.08), fade = t < 0.2 ? 1 : 1 - (t - 0.2) / 0.18;
      if (fade > 0) for (let i = 0; i < m; i++) { const r = rng(S, i), g = (i / m) * TAU + r.range(-0.35, 0.35), L = (6 + 5 * K) * r.range(0.6, 1) * grow, pts = bolt(rng(S + 9, i), 0, 0, Math.cos(g) * L, Math.sin(g) * L * 0.85, { jag: 0.4, depth: 2 });
        p.polyline(pts.map(([x, y]) => [x + 1, y + 1]), C[1], fade * 0.7); p.polyline(pts, t < 0.07 ? WHITE : C[5], fade); }
      chips(p, t, 0, 0, Math.round(3 + 2 * K), S + 4, -Math.PI / 2, 1.5, 50, 120, 320, 0.36, [WHITE, C[5], C[3]], 2);
      if (t < 0.1) p.glow(0, 0, 10 + 5 * K, t < 0.03 ? WHITE : C[5], 0.5 * (1 - t / 0.1)); break; }
    case "swarm": // specks that mill about the spot, each a body and a glint of wing
      for (let i = 0; i < n + 8; i++) { const r = rng(S, i), fade = t < 0.08 ? t / 0.08 : t > 0.42 ? 1 - (t - 0.42) / 0.18 : 1; if (fade <= 0) continue; const w = r.range(9, 15), ph = r.range(0, TAU), R = r.range(3, 10) * K, x = Math.cos(ph + t * w) * R + Math.sin(t * 23 + i) * 1.2, y = Math.sin(ph + t * w * 1.3) * R * 0.7 - 2;
        p.dot(x, y, C[5], fade); p.dot(x + 1, y, C[3], fade); if (Math.floor(t * 30 + i) % 2) p.dot(x, y - 1, WHITE, fade); }
      if (t < 0.5) p.glow(0, -2, 10 + 5 * K, C[4], 0.3 * (t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.4));
      break;
  }
}
