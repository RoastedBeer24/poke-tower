// A needle for 포켓몬 타워's 시공의 미궁 (바늘미사일, 독침...), written the pixelfx way (docs/AUTHORING.md).
import { fit, WHITE } from "../../core/index.js";
import { HEAD } from "./_shot.js";

export const meta = { name: "Needle", desc: "A needle flying point first: a hair of light with a white tip and a heavier butt, a short straight streak behind it.",
  tags: ["projectile", "needle", "sting", "pin", "dart", "directional", "loop"], ...HEAD,
  options: { palette: ["#3c1c4c", "#6c2c7c", "#9c44a8", "#c468c8", "#e49ce0", "#f8d4f4", "#ffffff"], size: 6, seed: 8 } };

export function draw(p, t, o) {
  const C = fit(o.palette, 7), L = o.size + 2, fl = Math.floor(t * 30) % 2;
  p.line(-L, 0, -L - 12 - fl * 3, 0, C[4], (u) => 0.8 * (1 - u));
  for (let x = -L; x <= L; x++) { const v = (x + L) / (2 * L); p.px(x, 0, v > 0.8 ? WHITE : v > 0.4 ? C[5] : C[4]); if (v < 0.3) { p.px(x, -1, C[3]); p.px(x, 1, C[2]); } }
  p.px(L + 1, 0, WHITE); p.glow(L, 0, 4, WHITE, 0.5); p.glow(0, 0, L * 1.5, C[3], 0.25);
}
