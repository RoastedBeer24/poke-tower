// A throwing star for 포켓몬 타워's 시공의 미궁 (물수리검, 기습수리검), written the pixelfx way (docs/AUTHORING.md).
import { fit, TAU, WHITE } from "../../core/index.js";
import { beat, wake, spark } from "./_lib.js";

export const meta = {
  name: "Shuriken",
  desc: "A four-pointed throwing star of water spinning as it flies: hooked blades bright on their cutting edges, a ringed hub, drops flung off the tips.",
  tags: ["projectile", "shuriken", "star", "ninja", "water", "blade", "directional", "loop"],
  size: [120, 52],
  origin: [92, 26],
  duration: 0.5,
  loop: true,
  fps: 30,
  bg: "sky",
  options: { palette: ["#0e2e5a", "#14508c", "#1c76bc", "#36a2e0", "#78ccf4", "#c4ecff", "#ffffff"], size: 11, points: 4, speed: 240, seed: 7 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), R = o.size, N = o.points, V = o.speed, S = o.seed, D = meta.duration, left = -meta.origin[0] + 2;
  const rot = (TAU * 2 * t) / D, seg = TAU / N, frac = (x) => x - Math.floor(x), IN = R * 0.3, HOOK = 0.75;

  // the air it cuts: two thin lines off the top and bottom points, a soft streak behind
  beat(t, D, 6, S + 4, (r) => r.range(0.1, 0.2), (age, life, r) => {
    const k = age / life, side = r.chance(0.5) ? -1 : 1, x0 = -3 - age * r.range(170, 240), len = r.range(7, 15) * (0.5 + k), y = side * (R * 0.72 + r.range(0, 2.5));
    if (x0 - len < left) return;
    p.line(x0, y, x0 - len, y, k < 0.4 ? C[5] : k < 0.75 ? C[4] : C[3], (u) => (u < 0.6 ? 1 : (1 - u) / 0.4));
  });
  p.glowLine(-2, 0, -24, 0, 7, C[3], 0.3);

  // drops thrown off the points along the spin, left behind in the air
  const SP = [WHITE, C[5], C[4], C[3]];
  beat(t, D, 14, S, (r) => r.range(0.14, 0.3), (age, life, r, i) => {
    const a = rot + (i % N) * seg, x0 = Math.cos(a) * R, y0 = Math.sin(a) * R, v = r.range(90, 190);
    const [x, y, vx, vy] = wake(x0, y0, -Math.sin(a) * v, Math.cos(a) * v, age, V * 0.6, 2.6, 90);
    if (x > left + 8 && Math.abs(y) < 23) spark(p, x, y, vx, vy, 1 - age / life, SP, 0.4, 0.012, 6);
  });

  // where the points have just been: a faint ring, broken by the blades
  p.arc(0, 0, R - 1.5, 1, rot - seg * 0.5, rot - seg * 0.1, C[2], 0.55);
  p.arc(0, 0, R - 1.5, 1, rot + Math.PI - seg * 0.5, rot + Math.PI - seg * 0.1, C[2], 0.55);

  // the star: each blade a hooked point, dark at its back, white along the edge that cuts
  p.shade(-R - 2, -R - 2, R + 2, R + 2, (x, y) => {
    const r = Math.hypot(x, y);
    if (r > R + 1) return;
    if (r < 1.5) return C[0];
    if (r < 2.7) return C[6];
    const th = Math.atan2(y, x) - rot + HOOK * (r / R), ph = frac(th / seg), d = Math.abs(ph - 0.5) * 2;
    const lim = IN + (R - IN) * Math.pow(1 - d, 1.9);
    if (r > lim + 0.9) return;
    if (r > lim) return C[1];
    if (ph < 0.5) return d > 0.55 ? C[6] : d > 0.25 ? C[5] : C[4];
    return d > 0.6 ? C[2] : d > 0.25 ? C[3] : C[4];
  });
  // light: a cool pool, a glint riding one point
  p.glow(0, 0, 26, C[3], 0.36);
  p.glow(Math.cos(rot) * (R - 1), Math.sin(rot) * (R - 1), 5, C[6], 0.45);
}
