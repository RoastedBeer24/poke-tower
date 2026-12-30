// Small icons of our own for the tower defense, the autobattle, the maze and the 배틀팩토리's rentals (owner's call, 2026-12: icons drawn the pixelfx way for now):
// 16x16, plain shapes and everyday things only, drawn with the pixelfx painter and baked to client/public/gameicons/<id>.png
// (+ sheet.png to look at them all). Nothing runs at play time: the game shows the PNGs (ui/components/RichText.tsx `GIcon`).
//   node tools/gameicons.mjs
// A new icon = one entry in ICONS (fill colours first; the dark outline and the lit top-left edge are added by `finish`).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), PFX = join(HERE, 'movefx/pixelfx'), OUT = join(HERE, '../client/public/gameicons');
const { createFrame, painterFor } = await import(pathToFileURL(join(PFX, 'src/core/fx.js')).href);
const { hex } = await import(pathToFileURL(join(PFX, 'src/core/color.js')).href);
const { encodePNG } = await import(pathToFileURL(join(PFX, 'tools/lib/png.mjs')).href);

const N = 16, INK_HEX = '#1b1c2b', INK = hex(INK_HEX);
const C0 = { red: '#e0523c', redD: '#a8321f', gold: '#f2b63a', goldD: '#b87a14', blue: '#4f8fe6', blueD: '#2c5aa8', green: '#58b85a', greenD: '#2f7d32', violet: '#9a6be0', violetD: '#63389f', steel: '#c3cbd8', steelD: '#7d889c', white: '#f6f4ea', teal: '#3fc0b8', tealD: '#1f7f7a', pink: '#ee7fae', brown: '#a8743c', brownD: '#6f4a22', paper: '#efe2bc', paperD: '#c2ae78' };
const C = Object.fromEntries(Object.entries(C0).map(([k, v]) => [k, hex(v)]));

/** p = a pixelfx painter on a 16x16 frame, (0,0) top-left */
const ICONS = {
  // the eight positions
  pos_vanguard: p => { p.rect(3, 2, 2, 13, C.brown); p.poly([[5, 2], [14, 5], [5, 9]], C.red); p.line(6, 4, 10, 5, C.white); },
  pos_guard: p => { p.poly([[11, 1], [14, 1], [14, 4], [7, 11], [4, 8]], C.steel); p.line(12, 3, 7, 8, C.white); p.line(3, 8, 7, 12, C.gold); p.line(4, 7, 8, 11, C.gold); p.line(2, 13, 4, 11, C.brown); p.rect(1, 13, 2, 2, C.goldD); },
  pos_defender: p => { p.poly([[3, 2], [12, 2], [12, 8], [8, 14], [7, 14], [3, 8]], C.blue); p.poly([[8, 3], [12, 3], [12, 8], [8, 13]], C.blueD); p.rect(7, 4, 2, 7, C.white); p.rect(5, 6, 6, 2, C.white); },
  pos_sniper: p => { p.circle(7.5, 7.5, 5.6, C.red); p.circle(7.5, 7.5, 3.9, C.white); p.rect(7, 0, 2, 5, C.redD); p.rect(7, 11, 2, 5, C.redD); p.rect(0, 7, 5, 2, C.redD); p.rect(11, 7, 5, 2, C.redD); p.rect(7, 7, 2, 2, C.red); },
  pos_caster: p => { p.poly([[8, 1], [10, 6], [15, 8], [10, 10], [8, 15], [6, 10], [1, 8], [6, 6]], C.violet); p.poly([[8, 4], [9, 7], [12, 8], [9, 9], [8, 12], [7, 9], [4, 8], [7, 7]], C.white); },
  pos_medic: p => { p.rect(6, 2, 4, 12, C.green); p.rect(2, 6, 12, 4, C.green); p.rect(7, 3, 2, 10, C.white); p.rect(3, 7, 10, 2, C.white); },
  pos_supporter: p => { p.poly([[8, 2], [14, 8], [11, 8], [8, 5], [5, 8], [2, 8]], C.teal); p.poly([[8, 8], [14, 14], [11, 14], [8, 11], [5, 14], [2, 14]], C.tealD); },
  pos_specialist: p => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.rect(Math.round(7 + Math.cos(a) * 5.5), Math.round(7 + Math.sin(a) * 5.5), 2, 2, C.steelD); } p.circle(8, 8, 4.6, C.steel); p.circle(8, 8, 1.8, INK); },
  // 배틀팩토리: what a rental is built to do
  role_setup: p => { p.rect(2, 11, 3, 4, C.goldD); p.rect(6, 8, 3, 7, C.gold); p.rect(10, 11, 1, 1, C.gold); p.poly([[12, 1], [16, 6], [13, 6], [13, 14], [11, 14], [11, 6], [8, 6]], C.red); p.line(12, 3, 12, 12, C.white); },
  role_attacker: p => { p.poly([[11, 1], [15, 1], [15, 5], [8, 12], [4, 8]], C.steel); p.line(13, 3, 7, 9, C.white); p.line(2, 7, 9, 14, C.gold); p.line(3, 7, 9, 13, C.goldD); p.line(1, 15, 4, 12, C.brown); p.line(1, 14, 3, 12, C.brown); },
  role_allout: p => { p.poly([[8, 0], [10, 5], [15, 2], [12, 7], [16, 9], [11, 10], [13, 15], [8, 12], [3, 15], [5, 10], [0, 9], [4, 7], [1, 2], [6, 5]], C.red); p.poly([[8, 4], [9, 7], [12, 8], [9, 9], [8, 12], [7, 9], [4, 8], [7, 7]], C.gold); p.rect(7, 7, 2, 2, C.white); },
  role_bulky: p => { p.rect(1, 3, 14, 12, C.steelD); for (const [y, xs] of [[3, [1, 6, 11]], [7, [-1, 4, 9, 14]], [11, [1, 6, 11]]]) for (const x of xs) p.rect(Math.max(1, x), y, Math.min(15, x + 4) - Math.max(1, x), 3, C.steel); p.rect(2, 3, 2, 1, C.white); p.rect(5, 7, 2, 1, C.white); p.rect(7, 11, 2, 1, C.white); },
  // what is counted
  res_life: p => { p.circle(5, 6, 3.2, C.red); p.circle(11, 6, 3.2, C.red); p.poly([[2, 7], [14, 7], [8, 14]], C.red); p.rect(4, 4, 2, 2, C.white); },
  res_fund: p => { for (const [y, c] of [[11, C.goldD], [8, C.gold], [5, C.goldD], [2, C.gold]]) { p.rect(3, y, 10, 3, c); p.rect(4, y, 4, 1, C.white); } },
  res_promote: p => { p.poly([[8, 1], [14, 7], [11, 7], [8, 4], [5, 7], [2, 7]], C.gold); p.poly([[8, 7], [14, 13], [11, 13], [8, 10], [5, 13], [2, 13]], C.goldD); },
  res_time: p => { p.circle(8, 8, 6.4, C.steelD); p.circle(8, 8, 5, C.white); p.rect(7, 4, 2, 5, INK); p.rect(8, 8, 4, 2, INK); },
  // 포켓몬 파티: what one gathers, the kinds of minigames, the whole board
  party_coin: p => { p.circle(8, 8, 6.6, C.goldD); p.circle(8, 8, 5.4, C.gold); p.rect(7, 4, 2, 8, C.white); p.rect(5, 5, 1, 4, C.white); },
  party_ribbon: p => { p.poly([[4, 8], [8, 9], [6, 16], [2, 15]], C.redD); p.poly([[12, 8], [8, 9], [10, 16], [14, 15]], C.redD); p.circle(8, 6, 5.8, C.red); p.circle(8, 6, 3.4, C.gold); p.rect(7, 4, 2, 4, C.white); },
  party_badge: p => { p.poly([[4, 0], [8, 0], [9, 7], [6, 8]], C.blue); p.poly([[12, 0], [8, 0], [7, 7], [10, 8]], C.white); p.circle(8, 11, 4.6, C.goldD); p.circle(8, 11, 3.5, C.gold); p.poly([[8, 8], [9, 10], [11, 11], [9, 12], [8, 14], [7, 12], [5, 11], [7, 10]], C.white); },
  party_ffa: p => { p.circle(4, 4, 2.8, C.red); p.circle(12, 4, 2.8, C.blue); p.circle(4, 12, 2.8, C.gold); p.circle(12, 12, 2.8, C.green); },
  party_2v2: p => { p.circle(4, 4, 2.8, C.red); p.circle(4, 12, 2.8, C.red); p.circle(12, 4, 2.8, C.blue); p.circle(12, 12, 2.8, C.blue); p.rect(7, 1, 2, 14, C.white); },
  party_1v3: p => { p.circle(4, 8, 4, C.red); p.circle(13, 3, 2.4, C.blue); p.circle(13, 8, 2.4, C.blue); p.circle(13, 13, 2.4, C.blue); },
  party_duel: p => { p.poly([[1, 1], [4, 1], [15, 12], [12, 15]], C.steel); p.poly([[15, 1], [12, 1], [1, 12], [4, 15]], C.white); p.rect(1, 12, 3, 3, C.brown); p.rect(12, 12, 3, 3, C.brown); },
  party_coop: p => { p.circle(4, 5, 2.4, C.red); p.circle(8, 4, 2.4, C.blue); p.circle(12, 5, 2.4, C.green); p.poly([[1, 10], [15, 10], [12, 15], [4, 15]], C.gold); p.rect(4, 11, 8, 1, C.white); },
  party_map: p => { p.poly([[1, 3], [5, 1], [5, 13], [1, 15]], C.green); p.poly([[5, 1], [10, 3], [10, 15], [5, 13]], C.white); p.poly([[10, 3], [15, 1], [15, 13], [10, 15]], C.blue); p.line(3, 11, 12, 5, C.red); },
  res_kill: p => { p.poly([[8, 1], [10, 5], [14, 3], [12, 7], [15, 9], [11, 10], [12, 14], [8, 12], [4, 14], [5, 10], [1, 9], [4, 7], [2, 3], [6, 5]], C.gold); p.circle(8, 8, 2.4, C.red); },
  // kinds of things
  cat_card: p => { p.rect(3, 1, 10, 14, C.white); p.rect(4, 2, 8, 12, C.violet); p.poly([[8, 4], [9, 7], [12, 8], [9, 9], [8, 12], [7, 9], [4, 8], [7, 7]], C.gold); },
  cat_mark: p => { p.poly([[2, 2], [9, 2], [14, 8], [8, 14], [2, 8]], C.pink); p.circle(5.5, 5.5, 1.6, C.white); },
  cat_rare: p => { p.poly([[8, 1], [14, 8], [8, 15], [2, 8]], C.violet); p.poly([[8, 1], [14, 8], [8, 8]], C.pink); p.poly([[8, 4], [9, 7], [8, 8], [7, 7]], C.white); p.rect(12, 2, 2, 2, C.gold); p.rect(2, 12, 2, 2, C.gold); },
  cat_fusion: p => { p.circle(6, 8, 4.6, C.red); p.circle(10, 8, 4.6, C.blue); for (let y = 5; y < 12; y++) p.rect(7, y, 2, 1, C.violet); p.rect(8, 4, 1, 1, C.violet); p.rect(7, 12, 1, 1, C.violet); },
  cat_item: p => { p.rect(3, 6, 10, 8, C.brown); p.rect(3, 6, 10, 2, C.brownD); p.ring(8, 5, 3, 1.4, C.brownD); p.rect(7, 9, 2, 2, C.gold); },
  // 깊은 갱도: the lamp, a bottle of oil, a jar of 호박기름, the ladder, the lift, what a Pokemon does there
  sh_lamp: p => { p.rect(6, 1, 4, 2, C.steelD); p.rect(4, 3, 8, 2, C.steel); p.rect(4, 5, 8, 7, C.gold); p.rect(6, 6, 4, 5, C.white); p.rect(7, 7, 2, 4, C.red); p.rect(3, 12, 10, 2, C.steelD); },
  sh_oil: p => { p.rect(6, 1, 4, 2, C.brown); p.rect(6, 3, 4, 3, C.white); p.poly([[4, 6], [12, 6], [13, 9], [13, 14], [3, 14], [3, 9]], C.gold); p.rect(4, 9, 2, 4, C.white); },
  sh_jar: p => { p.rect(5, 1, 6, 2, C.brownD); p.rect(4, 3, 8, 1, C.brown); p.poly([[3, 5], [13, 5], [14, 8], [13, 14], [3, 14], [2, 8]], C.red); p.rect(3, 6, 10, 7, C.gold); p.rect(4, 7, 2, 5, C.white); },
  sh_ladder: p => { p.rect(4, 1, 2, 14, C.brown); p.rect(10, 1, 2, 14, C.brown); for (const y of [3, 7, 11]) p.rect(5, y, 6, 1, C.gold); },
  sh_lift: p => { p.rect(2, 2, 12, 2, C.steelD); p.rect(2, 12, 12, 2, C.steelD); for (const x of [3, 6, 9, 12]) p.rect(x, 4, 1, 8, C.steel); p.rect(7, 0, 2, 2, C.gold); },
  sh_crush: p => { p.line(3, 14, 10, 6, C.brown); p.line(4, 14, 11, 6, C.brown); p.poly([[4, 3], [9, 2], [14, 7], [13, 11], [11, 7], [8, 5]], C.steel); },
  sh_save: p => { p.poly([[8, 1], [12, 7], [12, 11], [8, 14], [4, 11], [4, 7]], C.gold); p.poly([[8, 6], [10, 9], [8, 13], [6, 9]], C.white); },
  sh_haul: p => { p.rect(2, 6, 12, 5, C.steelD); p.rect(3, 6, 10, 2, C.gold); p.circle(5, 12.5, 2, C.steel); p.circle(11, 12.5, 2, C.steel); },
  sh_fly: p => { p.poly([[2, 3], [13, 6], [14, 9], [9, 9], [8, 12], [5, 9]], C.blue); p.poly([[2, 3], [10, 7], [6, 8]], C.white); },
  sh_sift: p => { p.circle(7, 7, 5, C.steelD); p.circle(7, 7, 3.4, C.white); p.line(11, 11, 14, 14, C.brown); p.line(10, 11, 13, 14, C.brown); },
  cat_gem: p => { p.poly([[5, 2], [11, 2], [14, 6], [8, 14], [2, 6]], C.teal); p.poly([[5, 2], [8, 6], [2, 6]], C.white); p.poly([[11, 2], [14, 6], [8, 6]], C.tealD); p.poly([[8, 6], [14, 6], [8, 14]], C.tealD); },
  cat_relic: p => { p.poly([[4, 2], [12, 2], [11, 8], [8, 10], [5, 8]], C.gold); p.rect(2, 3, 2, 4, C.goldD); p.rect(12, 3, 2, 4, C.goldD); p.rect(7, 10, 2, 3, C.goldD); p.rect(5, 13, 6, 2, C.goldD); p.rect(6, 3, 1, 4, C.white); },
};

/** dark outline round what was drawn, and nothing translucent */
function finish(f) {
  const ink = INK, src = f.color.slice(), at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : src[y * N + x] >>> 24);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (at(x, y) >= 128) { f.color[i] = (src[i] | 0xff000000) >>> 0; continue; }
    f.color[i] = at(x - 1, y) >= 128 || at(x + 1, y) >= 128 || at(x, y - 1) >= 128 || at(x, y + 1) >= 128 ? ink : 0;
  }
}
const rgba = f => { const o = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const c = f.color[i]; o[i * 4] = c & 255; o[i * 4 + 1] = (c >>> 8) & 255; o[i * 4 + 2] = (c >>> 16) & 255; o[i * 4 + 3] = c >>> 24; } return o; };

mkdirSync(OUT, { recursive: true });
const ids = Object.keys(ICONS), K = 4, COLS = 8, ROWS = Math.ceil(ids.length / COLS), SW = COLS * (N * K + 8), SH = ROWS * (N * K + 8), sheet = new Uint8Array(SW * SH * 4);
for (let i = 0; i < sheet.length; i += 4) { const light = (i / 4 % SW) < SW / 2; sheet[i] = light ? 246 : 27; sheet[i + 1] = light ? 241 : 34; sheet[i + 2] = light ? 227 : 51; sheet[i + 3] = 255; }
ids.forEach((id, n) => {
  const f = createFrame(N, N), p = painterFor(f); ICONS[id](p); finish(f);
  const px = rgba(f); writeFileSync(join(OUT, id + '.png'), encodePNG(N, N, px));
  const ox = (n % COLS) * (N * K + 8) + 4, oy = Math.floor(n / COLS) * (N * K + 8) + 4;
  for (let y = 0; y < N * K; y++) for (let x = 0; x < N * K; x++) { const s = ((y / K | 0) * N + (x / K | 0)) * 4; if (px[s + 3]) { const d = ((oy + y) * SW + ox + x) * 4; sheet[d] = px[s]; sheet[d + 1] = px[s + 1]; sheet[d + 2] = px[s + 2]; } }
});
// a farm good's picture is one of these too
writeFileSync(join(OUT, '../home/items/pumpkinoil.png'), (await import('node:fs')).readFileSync(join(OUT, 'sh_jar.png')));
writeFileSync(join(OUT, 'sheet.png'), encodePNG(SW, SH, sheet));
console.log(ids.length, 'icons ->', OUT);
