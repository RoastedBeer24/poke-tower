import { C, H, W, X0, Y0, type Paint } from '../../../../game/games/party/mini/paint';
import { hdSky } from '../../../scene/hdSky';
import { SEAT } from '../look';
import type { View } from '../stage';
const LIGHT = hdSky(11, { dull: 0.3, glow: 0.4 });
const RGB = SEAT.map(q => [1, 3, 5].map(i => parseInt(q.c.slice(i, i + 2), 16))), hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
/** soft wobble of the edges, px */ const WOB = (() => { const n = 64, g = Array.from({ length: n * n }, (_, i) => hash(i, 3)), at = (x: number, y: number) => g[((y % n) + n) % n * n + ((x % n) + n) % n]!; return (x: number, y: number, k: number) => { const X = Math.floor(x / 5), Y = Math.floor(y / 5), u = x / 5 - X, v = y / 5 - Y; const a = at(X + k * 17, Y), b = at(X + 1 + k * 17, Y), c = at(X + k * 17, Y + 1), d = at(X + 1 + k * 17, Y + 1); return ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v - 0.5) * 9; }; })();
let cv: HTMLCanvasElement | null = null, shown: string[] = [], due: number[] = [], last = 1e9;
/** the cells round (cx, cy) painted anew, px by px: wet dye with a darker rim, brush marks and a few light specks */
function redo(cx: number, cy: number) { const g = cv!.getContext('2d')!, x0 = Math.max(0, (cx - 1) * C), y0 = Math.max(0, (cy - 1) * C), x1 = Math.min(W * C, (cx + 2) * C), y1 = Math.min(H * C, (cy + 2) * C), im = g.createImageData(x1 - x0, y1 - y0), own = (x: number, y: number) => { const X = Math.floor((x + WOB(x, y, 0)) / C), Y = Math.floor((y + WOB(x, y, 1)) / C); return X < 0 || Y < 0 || X >= W || Y >= H ? shown[Math.max(0, Math.min(H - 1, Y)) * W + Math.max(0, Math.min(W - 1, X))]! : shown[Y * W + X]!; };
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = own(x, y); if (k === '0') continue; const c = RGB[+k - 1]!, rim = own(x - 1, y) !== k || own(x + 1, y) !== k || own(x, y - 1) !== k || own(x, y + 1) !== k, sh = !rim && (own(x, y - 2) !== k || own(x - 2, y) !== k), v = WOB(x * 0.5, y * 2.2, 5), f = rim ? 0.72 : sh ? 1.1 : v > 1.6 ? 1.07 : v < -1.8 ? 0.93 : 1, i = ((y - y0) * (x1 - x0) + x - x0) * 4, w = hash(x, y) > 0.993 ? 40 : 0; for (let q = 0; q < 3; q++) im.data[i + q] = Math.min(255, c[q]! * f + (sh ? 14 : 0) + w); im.data[i + 3] = 255; } g.putImageData(im, x0, y0); }
const view: View<Paint> = {
  stage: 'paint', light: () => LIGHT, calm: true, cam: () => ({ x: 0, y: 0, w: 356, h: 292 }),
  draw: (d, s) => {
    if (!cv || s.n < last - 30 || shown.length !== W * H) { cv = document.createElement('canvas'); cv.width = W * C; cv.height = H * C; shown = Array(W * H).fill('0'); due = Array(W * H).fill(0); } last = s.n;
    // what changed: at once under the feet, as a wave from where it was closed when a ring fills
    let n = 0; for (let i = 0; i < W * H; i++) if (s.c[i] !== shown[i]) n++; if (n) { for (let i = 0; i < W * H; i++) { const c = s.c[i]!; if (c === shown[i]) { due[i] = 0; continue; } const X = i % W, Y = Math.floor(i / W), g = s.g[+c - 1]; if (!due[i]) due[i] = d.t + (n > 5 && g ? Math.min(0.5, Math.hypot(X0 + (X + 0.5) * C - g.x, Y0 + (Y + 0.5) * C - g.y) / 420) : 0); if (d.t >= due[i]!) { shown[i] = c; due[i] = 0; redo(X, Y); if (n > 5 && (X + Y) % 3 === 0) d.burst('puff', X0 + (X + 0.5) * C, Y0 + (Y + 0.5) * C, 1, 0.35); } } }
    d.mark(g => { g.imageSmoothingEnabled = false; g.drawImage(cv!, X0, Y0); });
    for (const [x, y] of s.p) { d.thing('tub', x, y, 1 + Math.abs(Math.sin(d.t * 3.4)) * 4, { turn: d.t * 1.6 }); d.mark(g => { g.globalAlpha = 0.6; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 15 + (d.t * 14) % 9, 0, 7); g.stroke(); g.globalAlpha = 1; }); }
    d.guys(s); s.g.forEach((g, k) => { if (s.n < s.ds[k]!) d.flame('dash' + k, 'wake', g.x, g.y + 1, 0, 0.8); else if (s.n < s.wd[k]!) d.flame('wide' + k, 'ripple', g.x, g.y, 0, 0.6); });
  },
  on: (d, e, s, me) => { const [, k, a, b, c, n] = e as [number, string, number, number, number, number];
    if (k === 'fill') { const w = Math.round(n / (W * H) * 100); d.sound(n > 30 ? 'fanfare' : 'fill', n > 30 ? 0.7 : a === me ? 0.8 : 0.4); if (w >= 1) d.word(`+${w}%`, b, c, 14, SEAT[a]!.c, 15 + Math.min(16, n * 0.35), 1.1); if (n > 8) d.burst(['lose', 'getblue', 'coin', 'getgreen'][a] ?? 'get', b, c, 2, 0.7 + Math.min(1, n / 60)); if (n > 40 && a === me) d.shake(2); return true; }
    if (k === 'tub') { d.sound('pop', 0.6); d.burst('puff', a, b, 0, 1); return true; } if (k === 'splat') { d.sound('splash', 0.8); d.sound('paint'); d.burst('splash', b, c, 2, 1); return true; } if (k === 'dash') { d.sound('paint', a === me ? 0.8 : 0.4); d.burst('puff', b, c, 0, 0.8); return true; } void s; return; },
};
export default view;
