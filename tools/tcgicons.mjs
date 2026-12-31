// 포켓몬 카드 배틀: the picture of the one card no item of the games stands for, the 스타디움 (가라르팩): an arena seen from above at a slant, drawn with the pixelfx painter, 32x32, plain shapes only -> client/public/tcg/stadium.png.
//   node tools/tcgicons.mjs [enlarged copy to look at]
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), PFX = join(HERE, 'movefx/pixelfx');
const { encodePNG } = await import(pathToFileURL(join(PFX, 'tools/lib/png.mjs')).href);
const N = 32, px = new Uint8Array(N * N * 4), hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const dot = (x, y, h) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= N || y >= N) return; px.set([...hex(h), 255], (y * N + x) * 4); };
const oval = (cx, cy, rx, ry, f) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v <= 1) dot(x, y, typeof f === 'string' ? f : f(x, y)); } };
// the outer wall (its near side shows), the stands in two rows of colour, the pitch with its white lines
oval(15.5, 19.5, 15.4, 10.2, '#1b1c2b'); oval(15.5, 19.5, 14.4, 9.2, (x, y) => (x % 4 === 1 ? '#5a6478' : y > 25 ? '#8f9ab0' : '#aeb8ca'));
oval(15.5, 15.5, 15.4, 10.2, '#1b1c2b'); oval(15.5, 15.5, 14.4, 9.2, '#e8ecf4'); oval(15.5, 15.6, 13.2, 8.2, (x, y) => ((x * 3 + y * 5) % 7 < 2 ? '#f6d977' : (x + y) % 2 ? '#c0394f' : '#a52c44'));
oval(15.5, 16, 10.4, 5.9, '#1b1c2b'); oval(15.5, 16, 9.6, 5.2, (x, y) => (Math.floor((x + 1) / 3) % 2 ? '#4fa850' : '#5fbc5c'));
for (let y = 11; y <= 21; y++) { const u = (y - 16) / 5.2; if (u * u < 0.95) dot(15, y, '#f4f8ee'); } for (let a = 0; a < 48; a++) dot(15 + Math.cos(a / 48 * 6.283) * 3, 16 + Math.sin(a / 48 * 6.283) * 2, '#f4f8ee');
// four floodlights
for (const [x, y] of [[4, 2], [26, 2]]) { for (let i = 0; i < 7; i++) dot(x + 1, y + 3 + i, '#39405a'); for (let i = -1; i < 4; i++) for (let j = 0; j < 3; j++) dot(x + i, y + j, i < 0 || i > 2 || j > 1 ? '#1b1c2b' : (i + j) % 2 ? '#fff6c8' : '#ffe27a'); }
writeFileSync(join(HERE, '../client/public/tcg/stadium.png'), encodePNG(N, N, px));
if (process.argv[2]) { const K = 10, big = new Uint8Array(N * N * K * K * 4); for (let y = 0; y < N * K; y++) for (let x = 0; x < N * K; x++) { const s = (Math.floor(y / K) * N + Math.floor(x / K)) * 4, d = (y * N * K + x) * 4; big.set(px[s + 3] ? px.subarray(s, s + 4) : [240, 236, 224, 255], d); } writeFileSync(process.argv[2], encodePNG(N * K, N * K, big)); }
