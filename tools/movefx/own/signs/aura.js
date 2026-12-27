// What a body does to itself, for 포켓몬 타워's 시공의 미궁 (벌크업, 명상, 웅크리기, 아침햇살, 고속이동, 칼춤, 용의춤...), written the pixelfx way (docs/AUTHORING.md).
import { fit, rng, clamp, WHITE, TAU } from "../../core/index.js";
import { spark } from "./_glyph.js";

export const meta = {
  name: "Aura",
  desc: "A small change that comes over a body: streaks of force rising, rings closing to a point, a shield that flashes, light let down from above, lines of speed, crossing blades, a winding ribbon.",
  tags: ["buff", "aura", "self", "status", "shield", "focus", "one-shot"],
  size: [112, 128],
  origin: [56, 92],
  duration: 0.8,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], kind: "rise", power: 1, count: 2, plate: false, moon: false, seed: 35 },
};

const MID = -9; // the middle of a body that stands on y = 0

export function draw(p, t, o) {
  const C = fit(o.palette, 7), K = o.power, S = o.seed;
  switch (o.kind) {
    case "rise": { // streaks of force going up all round
      for (let i = 0; i < 12 + Math.round(3 * K); i++) { const r = rng(S, i), s = t - r.range(0, 0.32), life = r.range(0.26, 0.38); if (s < 0 || s >= life) continue; const u = s / life, g = r.range(0, TAU), x = Math.cos(g) * (8 + r.range(0, 3)), y = 2 + Math.sin(g) * 3 - u * (22 + 6 * K), h = (4 + 3 * K) * r.range(0.6, 1);
        for (let d = 0; d < h; d++) { const al = (1 - u * 0.6) * (1 - (d / h) * 0.5); p.dot(x, y + d, d < 1 ? WHITE : d < h * 0.5 ? C[5] : C[4], al); if (i % 3 === 0 && d > 0 && d < h * 0.6) p.dot(x + 1, y + d, C[4], al); } }
      if (t < 0.35) p.glow(0, MID, 13 + 4 * K, C[4], 0.32 * (1 - t / 0.35)); break; }
    case "close": { // rings drawn in to a point, which glints
      const n = o.count, end = (n - 1) * 0.12 + 0.3;
      for (let i = 0; i < n; i++) { const s = t - i * 0.12; if (s < 0 || s >= 0.3) continue; const u = s / 0.3, r = 5 + 21 * (1 - u) ** 1.5, step = 1 / Math.max(5, r); for (let g = 0; g < TAU; g += step) { if (u < 0.4 && Math.floor(g / step) % 2) continue; p.dot(Math.cos(g) * r, MID + Math.sin(g) * r, u > 0.65 ? WHITE : C[5], 0.45 + 0.55 * u); } }
      if (t >= end && t < end + 0.22) { const u = (t - end) / 0.22; spark(p, 0, MID, 2 + 5 * (1 - u), C, 1 - u); p.glow(0, MID, 12 + 4 * K, C[5], 0.5 * (1 - u)); } break; }
    case "shell": { // a shield that pops up before the body, a glint running across it
      const s = t < 0.08 ? 0.6 + 0.5 * (t / 0.08) : t < 0.14 ? 1.1 - 0.1 * ((t - 0.08) / 0.06) : 1, a = t > 0.5 ? clamp(1 - (t - 0.5) / 0.25) : 1; if (a <= 0) break;
      const W = (8 + K) * s, H = (10 + K) * s, rim = o.plate ? 2.4 : 1.4, band = -16 + t * 70;
      for (let y = -Math.ceil(H); y <= Math.ceil(H); y++) { const f = y < H * 0.15 ? Math.min(1, 0.72 + (y + H) / (H * 0.5)) : 1 - ((y - H * 0.15) / (H * 0.85)) ** 1.7, w = W * Math.min(1, f);
        for (let x = -Math.ceil(w); x <= Math.ceil(w); x++) { const d = w - Math.abs(x); if (d < 0) continue; const edge = d < rim || y + H < rim || (y > H * 0.15 && d < rim * 1.6);
          if (edge) p.dot(x, MID + y, x + y < -2 ? WHITE : C[5], a); else if (Math.abs(x + y - band) < 1.6) p.dot(x, MID + y, WHITE, a); else if (o.plate ? (x + y) % 2 === 0 || Math.abs(x) < 1 : (x + y) % 2 === 0) p.dot(x, MID + y, o.plate && Math.abs(x) < 1 ? C[5] : C[3], a * (o.plate ? 0.5 : 0.32)); } }
      if (t < 0.12) p.glow(0, MID, 14 + 4 * K, C[5], 0.5 * (1 - t / 0.12)); break; }
    case "halo": { // light let down on the body, sparkles sinking through it; with `moon`, a crescent above
      const a = t < 0.15 ? t / 0.15 : t > 0.55 ? clamp(1 - (t - 0.55) / 0.25) : 1; if (a <= 0) break;
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 4.5, top = -48, bot = -2 - Math.abs(i - 2) * 2; for (let y = top; y <= bot; y++) { const v = (y - top) / (bot - top), al = a * (0.2 + 0.5 * v) * (Math.floor(t * 18 + i) % 4 ? 1 : 0.55); p.dot(x, y, v > 0.6 ? C[5] : C[4], al); if (i === 2) p.dot(x + 1, y, C[5], al * 0.8); } }
      for (let i = 0; i < 6; i++) { const r = rng(S, i), s = t - r.range(0, 0.4); if (s < 0 || s >= 0.35) continue; const u = s / 0.35; spark(p, r.range(-10, 10), -34 + u * 26, 1.4 + (1 - u), C, 1 - u * 0.5); }
      if (o.moon) for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 30 && (x - 3) ** 2 + (y + 1) ** 2 > 22) p.dot(x - 1, -50 + y, x + y < -3 ? WHITE : C[5], a);
      p.glow(0, MID, 14 + 3 * K, C[5], 0.3 * a); break; }
    case "swift": { // lines of speed thrown off to either side, dust at the feet
      for (let i = 0; i < 7; i++) { const r = rng(S, i), s = t - i * 0.045; if (s < 0 || s >= 0.2) continue; const u = s / 0.2, side = i % 2 ? 1 : -1, y = -3 - r.range(0, 16), x0 = side * (9 + u * 14), len = (7 + 3 * K) * (1 - u * 0.5);
        p.line(x0, y, x0 + side * len, y, (v) => (v < 0.3 ? WHITE : C[5]), 1 - u); p.disc(side * (6 + u * 9), 0, 2.2, C[3], 0.35 * (1 - u)); }
      if (t < 0.1) p.glow(0, MID, 12, C[5], 0.4 * (1 - t / 0.1)); break; }
    case "swords": { // two blades swung in from the sides to cross over the head
      const top = -32, e = clamp(t / 0.12) ** 2, a = t > 0.42 ? clamp(1 - (t - 0.42) / 0.2) : 1, L = 6 + K; if (a <= 0) break;
      for (const side of [-1, 1]) { const th = side * (1.9 - 1.3 * e + Math.max(0, t - 0.12) * 1.2), ox = side * (1 - e) * 11, c = Math.sin(th), n = -Math.cos(th);
        for (let d = -L; d <= L; d += 0.5) { const x = ox + c * d, y = top + n * d; if (d < -L + 2.5) p.dot(x, y, C[2], a); else { p.dot(x, y, d > L * 0.2 ? WHITE : C[5], a); p.dot(x + n * 0.8, y - c * 0.8, C[4], a); } }
        const gx = ox + c * (-L + 2.5), gy = top + n * (-L + 2.5); for (let k = -2; k <= 2; k += 0.5) p.dot(gx + n * k, gy - c * k, C[3], a); }
      if (t >= 0.12 && t < 0.3) { const u = (t - 0.12) / 0.18; spark(p, 0, top, 2 + 4 * (1 - u), C, 1 - u); p.glow(0, top, 10, WHITE, 0.5 * (1 - u)); } break; }
    case "coil": { // a ribbon that winds up round the body, front and back
      const grow = clamp(t / 0.3), gone = clamp((t - 0.5) / 0.26);
      for (let k = 0; k < 2; k++) for (let v = gone; v <= grow; v += 0.012) { const ph = v * TAU * 1.6 + k * Math.PI + t * 9, x = Math.cos(ph) * (9 + 2 * K) * (1 - v * 0.25), y = 2 - v * 32, front = Math.sin(ph) > 0;
        p.dot(x, y, front ? (v > grow - 0.08 ? WHITE : C[5]) : C[3], front ? 1 : 0.5); if (front) p.dot(x, y + 1, C[4], 1); }
      if (grow >= 1 && gone < 1) spark(p, 0, -32, 2.5 * (1 - gone), C, 1 - gone);
      if (t < 0.3) p.glow(0, MID, 13 + 4 * K, C[4], 0.3 * (1 - t / 0.3)); break; }
  }
}
