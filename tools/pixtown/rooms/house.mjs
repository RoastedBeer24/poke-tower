// 마이 하우스's own rooms (the cabin, the ground floor without and with its stairs, the upstairs): what they share. The player chooses their floor and wallpaper (game/home.ts SKINS, bought once, all
// rooms at once), so a room is drawn once plain and once for each wallpaper (`node rooms/<room>.mjs w<i>` → public/scenes/<key>_w<i>.bin, the map file's `variants`), and its floor once for each floor
// as a flat picture with the room's own shadows (public/region/asdal/skins/<room>_f<i>.png) that the game lays over the plain floor (ui/screens/Town.tsx). `node rooms/house.mjs` = the sheet the
// 꾸미기 tab shows them from (public/region/asdal/home_skins.png: a row of floors, under it each wallpaper's upper and lower part), in the order of client/src/data/homeskins.json.
import { mkdirSync, writeFileSync } from 'fs'; import * as H from './homehd.mjs'; import { png } from '../../legendplaces/lib.mjs'; import { sat } from '../kit.mjs';
import { blend, boards, bricks, box, build, clamp, col, flags, mix, nz, paint, pic, Pic, planksV, rand, step, tiles, wallFace } from '../indoor.mjs';
export const HD2 = process.env.HD === '2', LIT = !!process.env.HD;   // (the HD look; lit = either step of it: its floors carry no painted shadows and lie beside the others, `_hd`)
const PUB = new URL('../../../client/public/region/asdal/', import.meta.url).pathname;
const CR = col('cream'), WH = col('white'), ST = col('stone'), GD = col('gold'), RD = col('red'), SK = col('sky'), WD = col('wood');
const rock = (R, k = 0.5) => (x, y) => { const a = nz(x * 2, y * 2, 14, 3), b = nz(x * 5, y * 5, 6, 9), crack = Math.abs(nz(x * 3, y * 3, 22, 5) - 0.5) < 0.018; return crack ? R[1] : step(R, clamp(k + (a - 0.5) * 0.34 + (b - 0.5) * 0.12, 0.05, 0.95)); };
const leafy = (x, y) => { const L = col('lawn'), F = col('leaf'), a = nz(x * 3, y * 3, 9, 2), fl = rand(x >> 1, y >> 1, 4); return fl > 0.93 ? F[5] : fl < 0.05 ? F[2] : step(L, clamp(0.46 + (a - 0.5) * 0.3, 0.1, 0.9)); };
const diamonds = (R, G, n = 32) => (x, y) => { const i = x % n, j = y % n, d = Math.abs(i - n / 2) + Math.abs(j - n / 2); return d === n / 2 - 5 ? G[3] : d < 3 ? G[4] : step(R, 0.36 + (((x + y) & 1) ? 0.02 : -0.02) + (d < n / 2 - 5 ? -0.06 : 0) + (nz(x, y, 30, 4) - 0.5) * 0.05); };
const dotted = (R, D) => (x, y) => { const i = x % 16, j = y % 16, d = Math.hypot(i - 8, j - 8), e = Math.hypot(((x + 8) % 16) - 8, ((y + 8) % 16) - 8); return d < 2.2 ? D[5] : e < 1.2 ? D[6] : step(R, 0.5 + (((x + y) & 1) ? 0.025 : -0.025) + (nz(x, y, 30, 4) - 0.5) * 0.06); };
/** the floors, in the order of data/homeskins.json: 포켓몬센터 타일, 프렌들리숍 타일, 루네시티 돌바닥, 게임코너 카펫, 팬클럽 카펫, 백화점 바닥, 데본 타일, 비밀기지 푸른 / 갈색 / 붉은 동굴, 수풀, 나무 위 */
export const FLOORS = [
  tiles(blend(CR, col('pink'), 0.12), blend(CR, col('rose'), 0.3), { k: 0.74 }), tiles(WH, blend(SK, WH, 0.45), { k: 0.74 }), flags(blend(ST, SK, 0.2), { k: 0.64 }), diamonds(blend(RD, col('grape'), 0.3), GD),
  dotted(blend(col('pink'), col('rose'), 0.5), WH), tiles(blend(CR, WH, 0.4), blend(CR, col('sand'), 0.3), { n: 32, k: 0.76, gloss: 0.09 }), tiles(blend(col('teal'), ST, 0.6), blend(col('slate'), ST, 0.5), { n: 8, k: 0.62 }),
  rock(blend(col('navy'), ST, 0.45)), rock(blend(col('mud'), col('warm'), 0.4), 0.52), rock(blend(col('rust'), col('terra'), 0.5), 0.5), leafy, boards(blend(WD, col('sand'), 0.45), { bw: 11, len: 64, k: 0.66 })];
const curtain = (u, v) => { const R = blend(RD, col('plum'), 0.25), f = Math.sin((u / 9) * Math.PI * 2) * 0.5 + 0.5; return step(R, clamp(0.3 + f * 0.42 - v * 0.003 + (u % 9 === 4 ? 0.08 : 0), 0.05, 0.95)); };
const mural = (u, v) => { const c = nz(u * 1.3, v * 4, 34, 7), d = nz(u * 2.2 + 90, v * 5, 20, 3); return c > 0.6 && v > 6 && v < 30 ? mix(SK[6], 0xffffffff, c > 0.68 ? 0.85 : 0.45) : d > 0.72 && v > 16 ? mix(SK[5], 0xffffffff, 0.4) : step(SK, clamp(0.46 + v * 0.011, 0, 0.95)); };
const panels = (u, v) => { const R = blend(CR, WH, 0.5), i = u % 24; return i === 0 ? R[2] : i === 1 ? R[6] : (v === 8 || v === 30) && i > 3 && i < 21 ? GD[4] : (i === 4 || i === 20) && v > 8 && v < 30 ? GD[4] : step(R, 0.78 - v * 0.002); };
const band = (R, B) => (u, v) => (v > 10 && v < 15 ? B[v === 11 ? 6 : 4] : step(R, 0.8 - v * 0.002 + (nz(u, v, 26, 4) - 0.5) * 0.04));
/** the wallpapers: 포켓몬센터 벽, 루네시티 벽, 콘테스트 커튼, 게임코너 하늘 벽화, 백화점 벽, 검방울시티 나무 벽 */
export const WALLS = [
  { paper: band(blend(CR, WH, 0.4), blend(col('rose'), col('pink'), 0.4)), dado: blend(WH, col('pink'), 0.25), trim: WH }, { paper: bricks(blend(ST, SK, 0.25), 0.66), dado: blend(ST, col('slate'), 0.4), trim: blend(ST, WH, 0.4), split: 42 },
  { paper: curtain, dado: blend(RD, col('plum'), 0.5), trim: GD, split: 44 }, { paper: mural, dado: blend(col('navy'), SK, 0.25), trim: WH, split: 40 },
  { paper: panels, dado: blend(CR, col('sand'), 0.35), trim: GD }, { paper: planksV(blend(WD, col('sand'), 0.3), 9, 0.68), dado: blend(WD, col('timber'), 0.45), trim: blend(WD, col('sand'), 0.5), split: 40 }];
/** What a room lays on its own floor (a rug, cushions, the treads of its stairs) stays whatever floor is chosen: paint through this, never indoor.mjs paint. */
const kept = new Set();
export const laid = (S, cx, cy, cw, ch, f, dx = 0, dy = 0) => { const X = Math.round(S.px(cx) + dx), Y = Math.round(S.py(cy) + dy); paint(S, cx, cy, cw, ch, (i, j, w, h, old) => { const c = f(i, j, w, h, old); if (c) kept.add((Y + j) * S.W + X + i); return c; }, dx, dy); };
/** One of the house's rooms. T as indoor.mjs build, with `wall` = the plain wallpaper's { paper, dado, trim }; nothing may be painted on its floor (the chosen floor is laid over all of it). */
export function house(name, s, T) {
  const v = process.argv.map(a => /^w(\d+)$/.exec(a)?.[1]).find(Boolean), W = v === undefined ? T.wall : WALLS[+v]; if (!W) throw new Error('no wallpaper ' + v);
  const isFloor = (a, b) => { const c = s.rows0[b]?.[a]; return c !== undefined && c !== '#' && c !== 'P'; };
  return build(name, s, { key: 'asdal/' + name, ...T, wallF: wallFace(W), wallR: W.trim ?? W.dado, ...(v === undefined ? {} : { suffix: '_w' + v, variant: 'w' + v }), json: () => ({ ...(T.json?.() ?? {}), floors: FLOORS.length }),
    done: v !== undefined ? undefined : S => { mkdirSync(PUB + 'skins', { recursive: true }); const w = s.w * 16, h = s.h * 16, X0 = S.px(0), Y0 = S.py(0);
      FLOORS.forEach((f, k) => { const p = new Pic(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isFloor(x >> 4, y >> 4) && !kept.has((Y0 + y) * S.W + X0 + x)) p.d[y * w + x] = LIT ? f(x, y) : sat(f(x, y), S.light[(Y0 + y) * S.W + X0 + x]); writeFileSync(`${PUB}skins/${name}_f${k}${LIT ? '_hd' : ''}.png`, png(p)); }); } });
}
/** the way out: a stone step on the sill and daylight (no mat: the chosen floor lies over every floor cell) */
export const doorStep = (S, s) => { const xs = s.exits.map(e => e[0]), y = s.exits[0][1], x0 = Math.min(...xs), n = xs.length, X = S.px(x0), Y = S.py(y + 1);
  for (let j = 0; j < 10; j++) for (let i = 0; i < n * 16; i++) S.ground.d[(Y + j) * S.W + X + i] = j < 2 ? ST[5] : step(ST, 0.7 - j * 0.02 - (i === 0 || i === n * 16 - 1 ? 0.2 : 0)); S.lights.push([X + n * 8, Y - 4, LIT ? 14 : 4, LIT ? 52 : 40, LIT ? 0.42 : 0.3, LIT ? 2 : 0]); };
/** a window's daylight on the floor before it (the HD look only: the plain rooms are lit as painted) */
export const windowLight = (S, x, y, n = 1, k = 0.5) => { if (LIT) S.lights.push([S.px(x) + n * 8, S.py(y) + 38, 30, 74, k * 0.36, 2]); };
/** a window with curtains drawn back, stirring (mv 3) */
export const curtained = (w, h, R, C) => { const p = new Pic(w + 2, h + 4), I = 0xff000000 | 0x241c1a; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const e = Math.min(i, j, w - 1 - i, h - 1 - j), u = Math.min(i, w - 1 - i), fold = u < 2 + (j / h) * 1.5 + ((j >> 2) & 1) ? 1 : u < 5 - (j / h) * 3 && j < h * 0.75 ? 2 : 0;
  p.d[(j + 1) * p.w + i + 1] = e === 0 ? R[2] : e === 1 ? R[5] : fold ? C[fold === 1 ? 5 : 4 - ((i + j) & 1)] : (i === (w >> 1) || j === (h >> 1)) ? R[4] : mix(SK[6], 0xffffffff, ((i + j) % 9 < 2 ? 0.5 : 0.15)); }
  for (let i = 0; i < w + 2; i++) { p.d[(h + 1) * p.w + i] = R[6]; p.d[(h + 2) * p.w + i] = R[3]; } void I; p.mv = 3; return H.own(p.outline(0xff241c1a), H.curtained(w, h, R, C)); };
/** a bed two cells wide and two rows deep: head board, pillows, a quilt (drawn as deep as two rows look) */
export const bigBed = (R, Q, B = WH) => { const p = new Pic(30, 38), set = (x, y, c) => { p.d[y * 30 + x] = c; };
  for (let j = 0; j < 9; j++) for (let i = 0; i < 30; i++) set(i, j, j === 0 ? R[6] : i === 0 || i === 29 ? R[2] : i % 7 === 3 ? R[3] : R[4 + (j < 3 ? 1 : 0)]);                                  // the head board
  for (let j = 9; j < 30; j++) for (let i = 0; i < 30; i++) { const v = j - 9; set(i, j, i === 0 || i === 29 ? R[2] : v < 6 ? (i > 2 && i < 13) || (i > 16 && i < 27) ? B[v === 0 ? 6 : v === 5 ? 4 : 5 + ((i + v) & 1 ? 1 : 0)] : B[3] : v === 6 ? Q[6] : step(Q, clamp(0.62 - (v - 6) * 0.012 + (((i >> 2) + (v >> 2)) & 1 ? 0.07 : 0), 0, 0.95))); }
  for (let j = 30; j < 38; j++) for (let i = 0; i < 30; i++) set(i, j, j === 30 ? Q[2] : j > 35 ? R[0] : i < 2 || i > 27 ? R[3] : j < 33 ? Q[3] : R[i % 9 === 4 ? 1 : 2]); return H.own(p.outline(0xff241c1a), H.bigBed(R, Q)); };
/** stairs in a slot of the wall, one cell: treads with a runner (up: they climb into a dark doorway behind; down: they sink into the dark) */
export const stairs = (S, x, y, R, C, down = 0) => { if (!(HD2 && !down)) laid(S, x, y, 1, 1, (i, j) => { const t = j >> 2, e = j & 3, dark = down ? 1 - (3 - t) * 0.2 : 1 - t * 0.05, c = i < 2 || i > 13 ? R[e === 3 ? 1 : 3] : i > 4 && i < 11 ? C[e === 0 ? 6 : e === 3 ? 2 : 4] : R[e === 0 ? 6 : e === 3 ? 1 : 5]; return sat(c, down ? dark * (j < 3 ? 0.5 : 1) : dark); });
  if (!down) S.put(H.own(pic(14, 30, p => { box(p, 0, 0, 14, 30, (i, j) => (i < 2 || i > 11 || j < 2 ? R[i === 0 || j === 0 ? 6 : 3] : j > 22 ? (i > 4 && i < 9 ? C[(j & 3) === 3 ? 2 : 3] : R[(j & 3) === 3 ? 1 : 3]) : mix(0xff000000 | 0x1a1412, R[1], Math.max(0, (j - 10) / 26)))); }), H.stairsUp(R, C)), S.px(x) + (HD2 ? 1 : 0), S.py(y) + 4, { shade: 0, tall: 1, thin: 1, auto: false }); };
/** a flat cushion to sit on */
export const cushion = C => (i, j, w, h) => { const e = Math.min(i, j, w - 1 - i, h - 1 - j), r = (i < 2 || i > w - 3) && (j < 2 || j > h - 3) && e === 0; return r ? 0 : e === 0 ? C[2] : e === 1 ? C[j < h / 2 ? 6 : 4] : Math.abs(i - w / 2) < 1.2 && Math.abs(j - h / 2) < 1.2 ? C[2] : step(C, 0.6 - j * 0.01); };
// the sheet for the 꾸미기 tab
if (process.argv[1]?.endsWith('house.mjs')) { const p = new Pic(16 * Math.max(FLOORS.length, WALLS.length), 48); FLOORS.forEach((f, i) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.d[y * p.w + i * 16 + x] = f(x + 16, y + 16); });
  WALLS.forEach((W, i) => { const f = wallFace(W); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { p.d[(16 + y) * p.w + i * 16 + x] = f(x + 4, y + 4); p.d[(32 + y) * p.w + i * 16 + x] = f(x + 4, y + 36); } });
  writeFileSync(PUB + 'home_skins.png', png(p)); console.log('home_skins.png', p.w + 'x' + p.h); }
