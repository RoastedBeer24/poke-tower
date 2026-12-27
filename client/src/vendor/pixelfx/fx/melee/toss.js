// A throw for 포켓몬 타워's 시공의 미궁 (지구던지기, 뛰어오르다, 괴력...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { ring, dust, chips, pop } from "./_blow.js";

export const meta = {
  name: "Toss",
  desc: "Something is swung up and over and brought down hard: a bright arc traced over the top, then where it comes down a knock, a flat ring and dust.",
  tags: ["melee", "throw", "toss", "slam", "ground", "combat", "directional", "one-shot"],
  size: [144, 112],
  origin: [36, 70],
  duration: 0.6,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#4a1712", "#a8321c", "#e0561d", "#ff8a2a", "#ffc24a", "#fff0a6", "#ffffff"], reach: 36, power: 1, dust: "#cbbfa8", stone: ["#d8cdb8", "#a89a84", "#6e6456"], seed: 17 },
};

const DOWN = 0.14; // when it comes down

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 0.8, K = o.power, R = 8 + 5 * K, Y = 7;
  // the arc: up from the near side, over the top, down on the far side
  const head = Math.min(1, t / DOWN), fade = t < DOWN ? 1 : 1 - (t - DOWN) / 0.14;
  if (fade > 0) { const g1 = Math.PI * (1 - head ** 1.6); for (let g = Math.min(Math.PI, g1 + 1.5); g >= g1; g -= 0.05) { const v = (g - g1) / 1.5, x = X - R * 0.4 + Math.cos(g) * R, y = Y - 3 - Math.sin(g) * R * 1.5;
    p.dot(x, y, v < 0.12 ? WHITE : v < 0.5 ? C[5] : C[4], fade * (1 - v)); if (v < 0.4) p.dot(x, y + 1, C[4], fade * (1 - v)); if (v < 0.2 && K > 1) p.dot(x + 1, y, C[5], fade); } }
  if (t < DOWN) return;
  const a = t - DOWN, hx = X + R * 0.6;
  pop(p, hx, Y - 1, 4 + 3 * K, 5, -0.3, C, a / 0.17);
  ring(p, hx, Y, 3, 8 + 7 * K, 0.38, C, a / 0.28);
  dust(p, a, hx, Y, 4 + Math.round(2 * K), o.seed, 2.6 + K, 10 + 5 * K, 0.42, fit([o.dust], 1)[0]);
  chips(p, a, hx, Y - 1, 2 + Math.round(K), o.seed + 4, -Math.PI / 2, 1, 80, 150, 430, 0.38, fit(o.stone, 3), 1);
  if (a < 0.14) p.glow(hx, Y - 2, (11 + 7 * K) * (1 - a / 0.14) + 3, a < 0.04 ? WHITE : C[5], 0.45 * (1 - a / 0.14));
}
