// 레이드 존 (game/raid/dens.ts): while a raid is open, a pillar of light stands on the den's floor in the colour of the boss's type, with the shape of whoever waits hanging in it. Drawn as two of the town's stands (Scene3.stand): the shape as
// a body, the light added over it. A function of the clock only. Low graphics (가벼운 모드) = the pillar alone; 움직임 줄이기 = it holds still.
import type { Scene3 } from './scene3';
import { followerSprite } from '../follow';
type G2 = CanvasRenderingContext2D;
export const TYPE_RGB: Record<string, string> = { Normal: '232,226,206', Fire: '255,132,58', Water: '92,168,255', Electric: '255,222,72', Grass: '122,222,98', Ice: '150,234,240', Fighting: '240,100,72', Poison: '196,104,226', Ground: '230,186,106', Flying: '168,196,255', Psychic: '255,116,176', Bug: '190,212,64', Rock: '214,190,122', Ghost: '150,122,226', Dragon: '132,108,255', Dark: '150,130,150', Steel: '196,206,224', Fairy: '255,164,214' };
const W = 56, H = 168, FOOT = 8, made = new Map<string, HTMLCanvasElement>(), shapes = new Map<string, HTMLCanvasElement | null>(), pics = new Map<string, HTMLImageElement>();
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** The pillar: stepped bands (a pixel picture, no smooth blur), brightest in the middle, gone at its top. */
const pillar = (rgb: string) => { let c = made.get(rgb); if (!c) { c = canvas(W, H); const g = c.getContext('2d')!; for (let y = 0; y < H; y += 2) { const u = y / (H - FOOT), a = u < 0.4 ? (u / 0.4) ** 1.4 : u > 1 ? Math.max(0, 1 - (u - 1) * 14) : 1; for (const [half, k] of [[20, 0.14], [16, 0.12], [11, 0.12], [6, 0.12]] as const) { g.fillStyle = `rgba(${rgb},${(a * k).toFixed(3)})`; g.fillRect(W / 2 - half, y, half * 2, 2); } } made.set(rgb, c); } return c; };
/** The boss's town sprite as one dark shape with a lit edge, twice as large. */
function shape(sp: string, rgb: string): HTMLCanvasElement | null {
  const key = sp + rgb, old = shapes.get(key); if (old) return old; const s = followerSprite(sp); if (!s) return null;
  let im = pics.get(s.url); if (!im) { im = new Image(); im.src = s.url; pics.set(s.url, im); } if (!im.complete || !im.naturalWidth) return null;
  const f = s.frame('down', 0), k = Math.min(2, 60 / s.h), c = canvas(Math.ceil(s.w * k) + 4, Math.ceil(s.h * k) + 4), g = c.getContext('2d')!, solid = (style: string) => { const q = canvas(Math.ceil(s.w * k), Math.ceil(s.h * k)), d = q.getContext('2d')!; d.imageSmoothingEnabled = false; d.drawImage(im!, f.sx, f.sy, s.w, s.h, 0, 0, s.w * k, s.h * k); d.globalCompositeOperation = 'source-in'; d.fillStyle = style; d.fillRect(0, 0, q.width, q.height); return q; };
  const edge = solid(`rgb(${rgb})`), body = solid(`rgb(${rgb.split(',').map(v => Math.round(Number(v) * 0.16 + 10)).join(',')})`);
  for (const [dx, dy] of [[1, 2], [3, 2], [2, 1], [2, 3]]) g.drawImage(edge, dx!, dy!); g.drawImage(body, 2, 2); if (shapes.size > 60) shapes.clear(); shapes.set(key, c); return c;
}
/** x, y = the middle of the den's floor, in the map's px. */
export function drawDen(S: Scene3, x: number, y: number, d: { sp: string; rgb: string; hard?: boolean }, o: { low: boolean; still: boolean }) {
  const t = o.still ? 0 : performance.now() / 1000, c = o.low ? null : shape(d.sp, d.rgb);
  if (c) { const up = 10 + Math.round(Math.sin(t * 1.3) * 2); S.stand([Math.round(x - c.width / 2), y - c.height, c.width, c.height], y, g => g.drawImage(c, Math.round(x - c.width / 2), y - c.height), { lift: up }); }
  const p = pillar(d.rgb), k = 0.86 + Math.sin(t * 2.1) * 0.1, bx = Math.round(x - W / 2), by = y - H + FOOT;
  S.stand([bx, by, W, H], y + FOOT, (g: G2) => {
    g.save(); g.globalAlpha = k; g.drawImage(p, bx, by); g.globalAlpha = 1;
    if (!o.low) for (let i = 0; i < 9; i++) { const u = ((t * (0.16 + (i % 3) * 0.05) + i * 0.37) % 1), px = bx + W / 2 + Math.round(Math.sin(i * 2.4 + t * 0.7) * 15), py = y - Math.round(u * (H - 30)), a = Math.min(1, u * 6) * (1 - u); g.fillStyle = `rgba(${i % 3 ? d.rgb : '255,255,255'},${(a * 0.85).toFixed(2)})`; g.fillRect(px, py, i % 4 ? 1 : 2, i % 4 ? 5 : 3); }
    if (d.hard && !o.low) for (let i = 0; i < 4; i++) { const u = (t * 0.5 + i / 4) % 1; g.fillStyle = `rgba(255,70,60,${((1 - u) * 0.5).toFixed(2)})`; const w = Math.round(12 + u * 14); g.fillRect(bx + W / 2 - w, y - Math.round(u * 26), w * 2, 1); }
    g.restore();
  }, { add: true, dy: 2 });
}
