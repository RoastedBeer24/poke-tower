// Sound, for 포켓몬 타워's 시공의 미궁 (울음소리, 싫은소리, 하이퍼보이스, 초음파...), written the pixelfx way (docs/AUTHORING.md).
import { fit, clamp, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Voice",
  desc: "Waves of sound leaving a body one after another, thin and soon gone: bold arcs of a roar, smooth rings of a song, jagged rings of a screech, wavering ripples, a howl's rising arcs.",
  tags: ["sound", "voice", "roar", "ring", "wave", "status", "area", "one-shot"],
  size: [256, 256],
  origin: [128, 128],
  duration: 0.8,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#3a3630", "#6e685e", "#a09a8e", "#c8c2b6", "#e6e0d4", "#f6f2ea", "#ffffff"], kind: "roar", reach: 70, power: 1, count: 3, seed: 31 },
};

const out = (x) => 1 - (1 - clamp(x)) ** 2.2;

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.reach, kind = o.kind, n = o.count, gap = kind === "ripple" ? 0.12 : 0.085, life = kind === "ripple" ? 0.55 : 0.42;
  if (t < 0.09) p.glow(0, kind === "howl" ? -8 : 0, 12 + 6 * o.power, C[5], 0.55 * (1 - t / 0.09)); // the breath it leaves on
  for (let i = 0; i < n; i++) {
    const s = t - i * gap; if (s < 0 || s >= life) continue;
    const u = s / life, r = 7 + (R * (1 - i * 0.08) - 7) * out(u), a = u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5, bold = kind === "roar" && u < 0.55, step = 1 / Math.max(6, r);
    const cy = kind === "howl" ? -8 - u * 14 : 0;
    for (let g = 0; g < TAU; g += step) {
      let rr = r;
      if (kind === "roar") { const q = ((g + TAU / 8) % (TAU / 4)) - TAU / 8; if (Math.abs(q) > 0.5) continue; }
      else if (kind === "howl") { const q = Math.atan2(Math.sin(g + Math.PI / 2), Math.cos(g + Math.PI / 2)); if (Math.abs(q) > 0.75) continue; }
      else if (kind === "jag") { const teeth = 14, f = ((g * teeth) / TAU) % 1; rr = r + (Math.abs(f - 0.5) * 4 - 1) * (2 + 1.5 * o.power) * (1 - u * 0.4); }
      else if (kind === "ripple") { rr = r + Math.sin(g * 9 + i * 2 + t * 14) * 1.6; if (Math.floor(g / step) % 3 === 2) continue; }
      else if (kind === "ring" && i % 2 && Math.floor(g / step) % 2) continue;
      const x = Math.cos(g) * rr, y = cy + Math.sin(g) * rr, c = u < 0.3 ? WHITE : u < 0.6 ? C[5] : C[4];
      p.dot(x, y, c, a); if (bold) p.dot(x - Math.cos(g), y - Math.sin(g), C[4], a);
    }
  }
}
