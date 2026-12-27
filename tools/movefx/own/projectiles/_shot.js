// Shared by 포켓몬 타워's own flying things (시공의 미궁: leaf, crescent, star, rock, bone...): all fly right, their middle on the origin, small enough for a 20 px body.
// Files starting with _ are helpers, not effects.
import { beat } from "./_lib.js";

export const HEAD = { size: [96, 44], origin: [72, 22], duration: 0.5, loop: true, fps: 30, bg: "sky" };
const LEFT = -70;
/** Thin lines of air streaming off above and below the thing. */
export function air(p, t, n, seed, R, C, v = 200) {
  beat(t, 0.5, n, seed, (r) => r.range(0.1, 0.2), (age, life, r) => {
    const k = age / life, side = r.chance(0.5) ? -1 : 1, x0 = -2 - age * r.range(v * 0.8, v * 1.2), len = r.range(5, 11) * (0.5 + k), y = side * (R * 0.8 + r.range(0, 2));
    if (x0 - len < LEFT) return;
    p.line(x0, y, x0 - len, y, k < 0.4 ? C[5] : C[4], (u) => (1 - k) * (u < 0.6 ? 1 : (1 - u) / 0.4));
  });
}
/** Small bits left behind in the air: fn(x, y, k, r, i) draws one at age k 0..1. */
export function wakeBits(t, n, seed, R, fn, v = 150) {
  beat(t, 0.5, n, seed, (r) => r.range(0.16, 0.3), (age, life, r, i) => {
    const k = age / life, x = -R * 0.5 - age * r.range(v * 0.7, v * 1.2), y = r.range(-R, R) + age * r.range(-20, 30);
    if (x > LEFT + 4) fn(x, y, k, r, i);
  });
}
