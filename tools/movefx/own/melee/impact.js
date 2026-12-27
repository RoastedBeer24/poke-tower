// The mark of something hitting hard, for 포켓몬 타워's 시공의 미궁 (the end of a charge, the extra weight of a big blow), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { pop, ring, sparks, dust, chips } from "./_blow.js";

export const meta = {
  name: "Impact",
  desc: "A hit and nothing else: a star of rays round a white core, a ring knocked outward, sparks thrown off; on the ground it also raises dust and a few chips.",
  tags: ["melee", "impact", "hit", "burst", "combat", "one-shot"],
  size: [112, 96],
  origin: [56, 52],
  duration: 0.42,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#4a1712", "#a8321c", "#e0561d", "#ff8a2a", "#ffc24a", "#fff0a6", "#ffffff"], power: 1, rays: 6, ground: false, dust: "#cbbfa8", stone: ["#d8cdb8", "#a89a84", "#6e6456"], seed: 23 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), K = o.power, y = o.ground ? 6 : 0;
  pop(p, 0, o.ground ? 2 : 0, 5 + 5 * K, o.rays, 0.3, C, t / (0.2 + 0.05 * K));
  ring(p, 0, y, 3, 9 + 8 * K, o.ground ? 0.38 : 1, C, t / (0.24 + 0.06 * K));
  if (K > 1.05) ring(p, 0, y, 2, 6 + 5 * K, o.ground ? 0.38 : 1, C, (t - 0.05) / 0.24);
  sparks(p, t, 0, o.ground ? 2 : 0, Math.round(3 + 3 * K), o.seed, o.ground ? -Math.PI / 2 : 0, o.ground ? 1.3 : Math.PI, 80, 170 + 50 * K, 0.22, C);
  if (o.ground) { dust(p, t, 0, y, 4 + Math.round(2 * K), o.seed + 2, 2.6 + K, 10 + 6 * K, 0.4, fit([o.dust], 1)[0]); chips(p, t, 0, y - 1, 2 + Math.round(K), o.seed + 5, -Math.PI / 2, 1, 80, 150, 430, 0.36, fit(o.stone, 3), 1); }
  if (t < 0.16) p.glow(0, 0, (12 + 9 * K) * (1 - t / 0.16) + 4, t < 0.04 ? WHITE : C[5], 0.5 * (1 - t / 0.16));
}
