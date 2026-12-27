// A lash for 포켓몬 타워's 시공의 미궁 (덩굴채찍, 김밥말이, 파워휩...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HIT, pop, sparks } from "./_blow.js";

export const meta = {
  name: "Lash",
  desc: "A whip flicked out from the body: a thin line with a wave running down it to the tip, which cracks with a small star; it hangs a moment and is drawn back. With leaves it is a vine.",
  tags: ["melee", "whip", "lash", "vine", "crack", "combat", "directional", "one-shot"],
  size: [136, 88],
  origin: [36, 46],
  duration: 0.42,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#123818", "#1c5c24", "#2c8430", "#4cac3c", "#84d058", "#c4f08c", "#f4ffd8"], reach: 36, power: 1, leaves: true, seed: 25 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), X = o.reach * 1.05, K = o.power, T = HIT;
  // how far it is out: flicked to full length by the hit, held, then drawn back
  const len = t < T ? (t / T) ** 0.7 : t < T + 0.1 ? 1 : Math.max(0, 1 - (t - T - 0.1) / 0.16);
  if (len <= 0) return;
  const amp = (3 + 2 * K) * (t < T ? 1 : Math.max(0.25, 1 - (t - T) / 0.12)), ph = t * 60;
  const at = (v) => [4 + (X - 4) * v * len, Math.sin(v * 7 - ph) * amp * Math.sin(v * Math.PI) - Math.sin(v * Math.PI) * (2 + K)];
  let [px, py] = at(0);
  for (let v = 0.02; v <= 1; v += 0.02) { const [x, y] = at(v);
    p.line(px, py, x, y, v > 0.9 ? C[6] : v > 0.5 ? C[4] : C[3], 1); if (K > 0.85 && v < 0.6) p.line(px, py + 1, x, y + 1, C[1], 1);
    if (o.leaves && Math.round(v * 50) % 12 === 6) { const s = Math.round(v * 50) % 24 === 6 ? -1 : 1; p.dot(x, y + s * 2, C[5], 1); p.dot(x + 1, y + s * 2, C[4], 1); p.dot(x, y + s, C[4], 1); }
    px = x; py = y; }
  if (t < T) return;
  const a = t - T, [tx, ty] = at(1);
  pop(p, X, ty, 3 + 3 * K, 4, 0.78, C, a / 0.14);
  sparks(p, a, X, ty, Math.round(1 + 2 * K), o.seed, 0, 1.2, 60, 130, 0.16, C);
  if (a < 0.1) p.glow(X, ty, (8 + 5 * K) * (1 - a / 0.1) + 3, a < 0.03 ? WHITE : C[5], 0.4 * (1 - a / 0.1));
  void tx;
}
