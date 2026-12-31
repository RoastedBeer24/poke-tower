// 포켓몬 카드 배틀: pictures of the 히스이팩's things that have no icon in the collections the game takes its icons from (옥돌, 공작키트, 숙달의씨, 공신의피리, 끈끈환, 눈속임환): plain things, drawn with the pixelfx painter's PNG writer, 32x32 -> client/public/tcg/<name>.png.
//   node tools/tcgicons2.mjs [enlarged sheet to look at]
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), { encodePNG } = await import(pathToFileURL(join(HERE, 'movefx/pixelfx/tools/lib/png.mjs')).href);
const N = 32, LINE = '#2a2233', hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** a picture: `on(x, y)` = which part a cell belongs to, shaded by `ramp` (dark to light) from the upper left; dark rim round everything */
class Pic {
  constructor() { this.c = Array(N * N).fill(null); }
  dot(x, y, h) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) this.c[y * N + x] = h; }
  fill(f) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = f(x + 0.5, y + 0.5); if (h) this.c[y * N + x] = h; } }
  /** a ball lit from the upper left */
  ball(cx, cy, rx, ry, ramp) { this.fill((x, y) => { const u = (x - cx) / rx, v = (y - cy) / ry, q = u * u + v * v; if (q > 1) return null; const l = 0.55 - 0.42 * u - 0.5 * v + 0.25 * Math.sqrt(1 - q); return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(l * ramp.length)))]; }); }
  poly(p, h) { this.fill((x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if ((b > y) !== (e > y) && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c ? (typeof h === 'function' ? h(x, y) : h) : null; }); }
  rim(h = LINE) { const o = [...this.c]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!this.c[y * N + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < N && y + b >= 0 && y + b < N && this.c[(y + b) * N + x + a])) o[y * N + x] = h; this.c = o; return this; }
  px() { const p = new Uint8Array(N * N * 4); this.c.forEach((h, i) => { if (h) p.set([...hex(h), 255], i * 4); }); return p; }
}
const A = {};
{ // 옥돌: a rounded red-brown stone with flat cuts
  const p = new Pic(), R = ['#6b2f2c', '#8f4038', '#b75a49', '#d9806a', '#f2ab92']; p.poly([[5, 18], [9, 9], [18, 5], [26, 10], [28, 19], [22, 26], [11, 26]], R[2]); p.poly([[5, 18], [9, 9], [15, 14], [13, 21]], R[3]); p.poly([[9, 9], [18, 5], [21, 12], [15, 14]], R[4]); p.poly([[18, 5], [26, 10], [21, 12]], R[3]); p.poly([[26, 10], [28, 19], [22, 20], [21, 12]], R[1]); p.poly([[13, 21], [22, 20], [22, 26], [11, 26]], R[1]); p.poly([[28, 19], [22, 26], [22, 20]], R[0]); p.poly([[5, 18], [13, 21], [11, 26]], R[1]); p.dot(12, 9, '#ffe3d4'); p.dot(13, 9, '#ffe3d4'); p.dot(11, 10, '#ffe3d4'); A.tumblestone = p.rim();
}
{ // 숙달의씨: a pointed seed with a pale stripe and a sprout
  const p = new Pic(); p.poly([[16, 30], [8, 22], [8, 15], [16, 9], [24, 15], [24, 22]], (x, y) => { const u = (x - 16) / 8; return u < -0.55 ? '#e9b75c' : u < 0.05 ? '#d1913c' : u < 0.6 ? '#ab6a2b' : '#7f4a22'; }); p.poly([[16, 28], [13.6, 21], [14, 14], [16, 11], [18, 14], [18.4, 21]], '#fbe6ae'); p.poly([[16, 10], [17, 4], [25, 2], [23, 7]], '#6fbf5a'); p.poly([[16, 10], [14, 6], [7, 5], [10, 9]], '#4f9a48'); p.dot(20, 5, '#b8e89a'); p.dot(21, 4, '#b8e89a'); A['mastery-seed'] = p.rim();
}
{ // 공신의피리: a slanted flute with bands and a red cord
  const p = new Pic(); p.fill((x, y) => { const t = (x - 4) * 0.7071 + (28 - y) * 0.7071, d = (x - 4) * 0.7071 - (28 - y) * 0.7071; if (t < 0 || t > 33 || Math.abs(d) > 3.1) return null; if ((t > 3 && t < 5.5) || (t > 27 && t < 29.5)) return d < 0 ? '#f2d27a' : '#b98a32'; return d < -1.4 ? '#dfeae6' : d < 1 ? '#a9c4c0' : '#6f8f92'; }); for (const t of [10, 14.5, 19, 23.5]) { const x = 4 + t * 0.7071, y = 28 - t * 0.7071; p.dot(x - 0.6, y - 0.6, LINE); p.dot(x - 1.4, y - 0.6, LINE); p.dot(x - 0.6, y - 1.4, LINE); } for (const [x, y] of [[25, 9], [26, 10], [27, 11], [27, 12], [28, 13], [28, 14], [28, 15], [27, 16], [27, 17], [28, 18], [28, 19]]) { p.dot(x, y, '#c8434a'); p.dot(x - 1, y, '#8f2c36'); } A['celestica-flute'] = p.rim();
}
{ // 끈끈환: a lump of green slime that drips
  const p = new Pic(), R = ['#3f6b35', '#5b9143', '#84b957', '#b5da7c', '#e3f5b5']; p.ball(16, 15, 11, 9.5, R); p.poly([[7, 17], [11, 17], [10.6, 26], [9, 28], [7.6, 26]], R[1]); p.poly([[14, 20], [18, 20], [17.4, 29], [16, 30.5], [14.6, 29]], R[1]); p.poly([[21, 18], [25, 17], [24.4, 24], [23, 26], [21.6, 24]], R[0]); p.dot(8, 24, R[3]); p.dot(15, 27, R[3]); for (const [x, y] of [[10, 10], [11, 9], [12, 9], [10, 11]]) p.dot(x, y, '#ffffff'); A['sticky-glob'] = p.rim();
}
{ // 눈속임환: a grey ball bound with straw rope, smoke coming out
  const p = new Pic(); p.ball(14, 20, 9.5, 9.5, ['#3b3f52', '#565c73', '#7a8198', '#a5abbd', '#d3d7e2']); p.fill((x, y) => { const u = x - 14, v = y - 20; if (u * u + v * v > 88) return null; return Math.abs(v + u * 0.25) < 1.5 ? ((Math.floor(x) % 3) ? '#d9b872' : '#a37d3f') : Math.abs(u - v * 0.2) < 1.5 ? ((Math.floor(y) % 3) ? '#d9b872' : '#a37d3f') : null; }); p.rim(); const S = ['#8e93a8', '#b9bdcc', '#e4e6ee']; const q = new Pic(); q.ball(20, 9, 4.6, 4, S); q.ball(25.5, 6, 4.2, 3.8, S); q.ball(25, 12, 3, 2.6, S); q.rim('#5d6276'); q.c.forEach((h, i) => { if (h) p.c[i] = h; }); A['smoke-bomb'] = p;
}
{ // 공작키트: an open leather roll with a small hammer and a chisel
  const p = new Pic(); p.poly([[3, 13], [29, 13], [27, 28], [5, 28]], (x, y) => (y < 16 ? '#c98b52' : y > 25 ? '#7c4a2a' : '#a5673a')); p.fill((x, y) => (y > 19 && y < 20.8 && x > 5 && x < 27 ? '#6b3d24' : null)); for (let x = 7; x < 27; x += 3) p.dot(x, 26, '#e8c08a'); p.fill((x, y) => (x > 9 && x < 12 && y > 5 && y < 19 ? (x < 10.6 ? '#e0b579' : '#a87842') : null)); p.fill((x, y) => (x > 5 && x < 16 && y > 3 && y < 8 ? (y < 5 ? '#dfe5ee' : y < 6.6 ? '#a9b2c3' : '#747e93') : null)); p.fill((x, y) => (x > 20 && x < 23.4 && y > 9 && y < 19 ? (x < 21.6 ? '#8fb0c8' : '#5a7b96') : null)); p.fill((x, y) => (x > 20 && x < 23.4 && y > 3 && y < 10 ? (x < 21.6 ? '#eef3f8' : '#aab5c6') : null)); A['crafting-kit'] = p.rim();
}
for (const k in A) writeFileSync(join(HERE, `../client/public/tcg/${k}.png`), encodePNG(N, N, A[k].px()));
if (process.argv[2]) { const K = 7, l = Object.values(A), w = N * K * l.length, big = new Uint8Array(w * N * K * 4); l.forEach((p, i) => { const s = p.px(); for (let y = 0; y < N * K; y++) for (let x = 0; x < N * K; x++) { const o = (Math.floor(y / K) * N + Math.floor(x / K)) * 4; big.set(s[o + 3] ? s.subarray(o, o + 4) : [240, 236, 224, 255], (y * w + i * N * K + x) * 4); } }); writeFileSync(process.argv[2], encodePNG(w, N * K, big)); }
