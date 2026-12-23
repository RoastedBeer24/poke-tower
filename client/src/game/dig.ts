// 지하 발굴장 (Pokémon Platinum's Underground mining, src/underground/mining.c): a 13x10 wall of dirt layers
// hiding 2-4 treasures and some rocks. The hammer clears more but cracks the wall twice as fast; the dig ends when every
// treasure is out or the wall collapses (integrity 196). Finds feed the smithy (ores, spheres to melt) or the guide's
// counter (treasures and fossils, sold for TP). Which walls sparkle: game/mine.ts (they grow back). State: meta.works.dig.
import type { Meta } from './types';
import { addTp } from './tp';
import { noteUse } from './stats';
import { forgeOf, ORES, type Ore } from './forge';
import { gainXp, ranksOf } from './skills';

export const DIG_W = 13, DIG_H = 10, WALL = 196;
export type Tool = 'hammer' | 'pick';
/** dig.json (tools/dig.py): each object's picture size and shape in 16px cells. */
export interface ObjMeta { w: number; h: number; shape: string[] }
export interface Buried { id: string; img: string; x: number; y: number; w: number; h: number; shape: string[]; rock?: boolean }
export interface DigWall { dirt: number[][]; objs: Buried[]; wall: number }

export type Sphere = 'red' | 'blue' | 'green' | 'pale' | 'prism';
export type Reward = { ore: [Ore, number][] } | { sell: number } | { sphere: [Sphere, number] };
/** Spheres are kept as they are (Platinum style): melt them at the smithy, or trade them at the 구슬 상인. */
export const SPHERES: Record<Sphere, { name: string; ore: Ore; per: number }> = {
  red: { name: '빨강구슬', ore: 'copper', per: 1 }, blue: { name: '파랑구슬', ore: 'iron', per: 1 }, green: { name: '초록구슬', ore: 'coal', per: 2 },
  pale: { name: '펄구슬', ore: 'silver', per: 1 }, prism: { name: '프리즘구슬', ore: 'gold', per: 1 },
};
export interface Find { id: string; name: string; weight: number; imgs: string[]; reward: Reward }
const ore = (...o: [Ore, number][]): Reward => ({ ore: o });
/** What can be buried, how often (out of the total), and what it becomes. imgs: the picture and its rotations. */
export const FINDS: Find[] = [
  { id: 'small_red_sphere', name: '작은 빨강구슬', weight: 160, imgs: ['small_red_sphere'], reward: { sphere: ['red', 1] } },
  { id: 'large_red_sphere', name: '큰 빨강구슬', weight: 70, imgs: ['large_red_sphere'], reward: { sphere: ['red', 3] } },
  { id: 'small_blue_sphere', name: '작은 파랑구슬', weight: 160, imgs: ['small_blue_sphere'], reward: { sphere: ['blue', 1] } },
  { id: 'large_blue_sphere', name: '큰 파랑구슬', weight: 70, imgs: ['large_blue_sphere'], reward: { sphere: ['blue', 3] } },
  { id: 'small_green_sphere', name: '작은 초록구슬', weight: 130, imgs: ['small_green_sphere'], reward: { sphere: ['green', 1] } },
  { id: 'large_green_sphere', name: '큰 초록구슬', weight: 60, imgs: ['large_green_sphere'], reward: { sphere: ['green', 3] } },
  { id: 'small_pale_sphere', name: '작은 펄구슬', weight: 40, imgs: ['small_pale_sphere'], reward: { sphere: ['pale', 1] } },
  { id: 'large_pale_sphere', name: '큰 펄구슬', weight: 18, imgs: ['large_pale_sphere'], reward: { sphere: ['pale', 3] } },
  { id: 'small_prism_sphere', name: '작은 프리즘구슬', weight: 30, imgs: ['small_prism_sphere'], reward: { sphere: ['prism', 1] } },
  { id: 'large_prism_sphere', name: '큰 프리즘구슬', weight: 12, imgs: ['large_prism_sphere'], reward: { sphere: ['prism', 3] } },
  { id: 'hard_stone', name: '딱딱한돌', weight: 30, imgs: ['hard_stone'], reward: ore(['iron', 2]) },
  { id: 'iron_ball', name: '검은철구', weight: 16, imgs: ['iron_ball'], reward: ore(['iron', 4]) },
  { id: 'heat_rock', name: '뜨거운바위', weight: 16, imgs: ['heat_rock'], reward: ore(['coal', 3], ['magma', 1]) },
  { id: 'icy_rock', name: '차가운바위', weight: 16, imgs: ['icy_rock'], reward: ore(['silver', 1], ['iron', 1]) },
  { id: 'smooth_rock', name: '보송보송바위', weight: 16, imgs: ['smooth_rock'], reward: ore(['copper', 2]) },
  { id: 'damp_rock', name: '축축한바위', weight: 16, imgs: ['damp_rock'], reward: ore(['iron', 1], ['copper', 1]) },
  { id: 'light_clay', name: '빛의점토', weight: 14, imgs: ['light_clay'], reward: ore(['copper', 1], ['coal', 2]) },
  { id: 'red_shard', name: '빨강조각', weight: 18, imgs: ['red_shard'], reward: ore(['gem', 1]) },
  { id: 'blue_shard', name: '파랑조각', weight: 18, imgs: ['blue_shard'], reward: ore(['gem', 1]) },
  { id: 'yellow_shard', name: '노랑조각', weight: 18, imgs: ['yellow_shard'], reward: ore(['gem', 1]) },
  { id: 'green_shard', name: '초록조각', weight: 18, imgs: ['green_shard'], reward: ore(['gem', 1]) },
  { id: 'star_piece', name: '별의조각', weight: 10, imgs: ['star_piece'], reward: ore(['gem', 2]) },
  { id: 'heart_scale', name: '하트비늘', weight: 20, imgs: ['heart_scale'], reward: { sell: 60 } },
  { id: 'everstone', name: '변함없는돌', weight: 10, imgs: ['everstone'], reward: { sell: 150 } },
  { id: 'oval_stone', name: '동글동글돌', weight: 8, imgs: ['oval_stone'], reward: { sell: 150 } },
  { id: 'revive', name: '기력의조각', weight: 10, imgs: ['revive'], reward: { sell: 150 } },
  { id: 'max_revive', name: '기력의덩어리', weight: 3, imgs: ['max_revive'], reward: { sell: 400 } },
  { id: 'fire_stone', name: '불꽃의돌', weight: 6, imgs: ['fire_stone'], reward: { sell: 250 } },
  { id: 'water_stone', name: '물의돌', weight: 6, imgs: ['water_stone'], reward: { sell: 250 } },
  { id: 'thunderstone', name: '천둥의돌', weight: 6, imgs: ['thunderstone'], reward: { sell: 250 } },
  { id: 'leaf_stone', name: '리프의돌', weight: 6, imgs: ['leaf_stone', 'leaf_stone_90'], reward: { sell: 250 } },
  { id: 'moon_stone', name: '달의돌', weight: 4, imgs: ['moon_stone', 'moon_stone_90'], reward: { sell: 350 } },
  { id: 'sun_stone', name: '태양의돌', weight: 4, imgs: ['sun_stone'], reward: { sell: 350 } },
  { id: 'rare_bone', name: '귀중한뼈', weight: 4, imgs: ['rare_bone', 'rare_bone_90'], reward: { sell: 500 } },
  { id: 'odd_keystone', name: '쐐기돌', weight: 2, imgs: ['odd_keystone'], reward: { sell: 600 } },
  { id: 'flame_plate', name: '불구슬플레이트', weight: 1, imgs: ['flame_plate'], reward: { sell: 1000 } },
  { id: 'splash_plate', name: '물방울플레이트', weight: 1, imgs: ['splash_plate'], reward: { sell: 1000 } },
  { id: 'zap_plate', name: '우뢰플레이트', weight: 1, imgs: ['zap_plate'], reward: { sell: 1000 } },
  { id: 'meadow_plate', name: '초록플레이트', weight: 1, imgs: ['meadow_plate'], reward: { sell: 1000 } },
  { id: 'icicle_plate', name: '고드름플레이트', weight: 1, imgs: ['icicle_plate'], reward: { sell: 1000 } },
  { id: 'iron_plate', name: '강철플레이트', weight: 1, imgs: ['iron_plate'], reward: { sell: 1000 } },
  { id: 'draco_plate', name: '용의플레이트', weight: 1, imgs: ['draco_plate'], reward: { sell: 1000 } },
  { id: 'dread_plate', name: '공포플레이트', weight: 1, imgs: ['dread_plate'], reward: { sell: 1000 } },
  { id: 'earth_plate', name: '대지플레이트', weight: 1, imgs: ['earth_plate'], reward: { sell: 1000 } },
  { id: 'fist_plate', name: '주먹플레이트', weight: 1, imgs: ['fist_plate'], reward: { sell: 1000 } },
  { id: 'insect_plate', name: '비단벌레플레이트', weight: 1, imgs: ['insect_plate'], reward: { sell: 1000 } },
  { id: 'mind_plate', name: '이상한플레이트', weight: 1, imgs: ['mind_plate'], reward: { sell: 1000 } },
  { id: 'sky_plate', name: '푸른하늘플레이트', weight: 1, imgs: ['sky_plate'], reward: { sell: 1000 } },
  { id: 'spooky_plate', name: '원령플레이트', weight: 1, imgs: ['spooky_plate'], reward: { sell: 1000 } },
  { id: 'stone_plate', name: '암석플레이트', weight: 1, imgs: ['stone_plate'], reward: { sell: 1000 } },
  { id: 'toxic_plate', name: '맹독플레이트', weight: 1, imgs: ['toxic_plate'], reward: { sell: 1000 } },
  { id: 'helix_fossil', name: '조개화석', weight: 4, imgs: ['helix_fossil', 'helix_fossil_90', 'helix_fossil_180', 'helix_fossil_270'], reward: { sell: 300 } },
  { id: 'dome_fossil', name: '껍질화석', weight: 4, imgs: ['dome_fossil'], reward: { sell: 300 } },
  { id: 'claw_fossil', name: '발톱화석', weight: 4, imgs: ['claw_fossil', 'claw_fossil_90', 'claw_fossil_180', 'claw_fossil_270'], reward: { sell: 300 } },
  { id: 'root_fossil', name: '뿌리화석', weight: 4, imgs: ['root_fossil', 'root_fossil_90', 'root_fossil_180', 'root_fossil_270'], reward: { sell: 300 } },
  { id: 'skull_fossil', name: '두개의화석', weight: 4, imgs: ['skull_fossil'], reward: { sell: 300 } },
  { id: 'armor_fossil', name: '방패의화석', weight: 4, imgs: ['armor_fossil'], reward: { sell: 300 } },
  { id: 'old_amber', name: '비밀의호박', weight: 3, imgs: ['old_amber', 'old_amber_90'], reward: { sell: 400 } },
];
export const find = (id: string) => FINDS.find(f => f.id === id)!;
const isPrecious = (f: Find) => ('sell' in f.reward && f.reward.sell >= 250) || ('sphere' in f.reward && (f.reward.sphere[0] === 'pale' || f.reward.sphere[0] === 'prism'))
  || ('ore' in f.reward && f.reward.ore.some(([o]) => o === 'gem'));
const ROCKS = ['rock_line', 'rock_line_90', 'rock_square', 'rock_t', 'rock_t_90', 'rock_t_180', 'rock_t_270', 'rock_z', 'rock_z_90', 'rock_s', 'rock_s_90', 'rock_big', 'rock_rect', 'rock_rect_90'];
const MAX_OBJECTS = 8;

const covers = (o: { x: number; y: number; shape: string[] }, x: number, y: number) =>
  y >= o.y && x >= o.x && o.shape[y - o.y]?.[x - o.x] === '1';
export const objectAt = (w: DigWall, x: number, y: number) => w.objs.find(o => covers(o, x, y));

/** A fresh wall (mining.c Mining_GenerateGameLayout + Mining_RandomizeDirtLayers). first: the very first dig has
 * exactly three treasures and no rocks, like the game's tutorial wall. */
/** The 채광 skills a wall reads (game/skills.ts tree 'miner'): 보물 감각 (an extra treasure), 깊은 곳의 눈, 조심스러운 손. */
export interface DigOpts { sense?: number; deep?: number; care?: number; relic?: number }
export const digSkills = (m: Meta): DigOpts => {
  const r = ranksOf(m, 'miner'), pick = m.works?.forge?.tools?.pickaxe ?? 0;
  // a better pickaxe from the smithy shakes the wall less (강철 +1, 명장 +2)
  const luck = m.works?.forge?.engrave?.pickaxe === 'p_luck' ? 1 : 0;   // 행운 각인
  return { sense: r.sense ?? 0, deep: r.deep ?? 0, relic: (r.relic ?? 0) + luck, care: (r.care ?? 0) + (pick >= 3 ? 2 : pick >= 1 ? 1 : 0) };
};
export function newWall(meta: Record<string, ObjMeta>, rnd: () => number = Math.random, first = false, rare = false, o: DigOpts = {}): DigWall {
  const r = (n: number) => Math.floor(rnd() * n);
  const dirt = Array.from({ length: DIG_H }, () => Array<number>(DIG_W).fill(2));
  const L4 = ['00444400', '04444440', '44444400', '44444400', '44444400', '44444400', '04444440', '00444400'];
  const L6 = ['06660', '66666', '66666', '66666', '06660'];
  for (let i = 0; i < 10; i++) {
    const sx = r(DIG_W + 8) - 8, sy = r(DIG_H + 8) - 5;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = +L4[y][x], X = sx + x, Y = sy + y;
      if (v && X >= 0 && X < DIG_W && Y >= 0 && Y < DIG_H) dirt[Y][X] = v;
    }
  }
  for (let i = 0; i < 15; i++) {
    const sx = r(DIG_W + 5) - 5, sy = r(DIG_H + 5) - 5;
    let ok = true;
    for (let y = 0; y < 5 && ok; y++) for (let x = 0; x < 5; x++) {
      const X = sx + x, Y = sy + y;
      if (+L4[y][x] && X >= 0 && X < DIG_W && Y >= 0 && Y < DIG_H && dirt[Y][X] < 4) { ok = false; break; }
    }
    if (!ok) continue;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      const v = +L6[y][x], X = sx + x, Y = sy + y;
      if (v && X >= 0 && X < DIG_W && Y >= 0 && Y < DIG_H) dirt[Y][X] = v;
    }
  }
  const objs: Buried[] = [];
  const tryPlace = (id: string, img: string, rock: boolean) => {
    const m = meta[img];
    if (!m) return false;
    const x = r(DIG_W), y = r(DIG_H);
    if (x + m.w > DIG_W || y + m.h > DIG_H) return false;
    const o: Buried = { id, img, x, y, w: m.w, h: m.h, shape: m.shape, ...(rock ? { rock: true } : {}) };
    for (let yy = 0; yy < m.h; yy++) for (let xx = 0; xx < m.w; xx++) if (m.shape[yy][xx] === '1' && objectAt({ dirt, objs, wall: 0 }, x + xx, y + yy)) return false;
    objs.push(o);
    return true;
  };
  // A wall deep in the mine (rare): one treasure more, and the valuable finds (treasures worth 250 TP or more, pale and
  // prism spheres, gem ores) three times as likely.
  let items = first ? 3 : 2 + r(3) + (rare ? 1 : 0) + Math.min(2, o.relic ?? 0);   // 고고학자 / 행운 각인: one treasure more each
  if (!first) for (let i = 0; i < (o.sense ?? 0); i++) if (rnd() < 0.35) items++;
  const weight = (f: Find) => f.weight * (isPrecious(f) ? (rare ? 3 : 1) * (o.deep ? 1.5 : 1) : 1);
  const total = FINDS.reduce((s, f) => s + weight(f), 0);
  for (let tries = 0; objs.length < items && tries < 500; tries++) {
    let k = r(total), f = FINDS[0];
    for (const c of FINDS) { if (k < weight(c)) { f = c; break; } k -= weight(c); }
    if (f.id.endsWith('_plate') && objs.some(o => o.id === f.id)) continue;   // never the same plate twice
    tryPlace(f.id, f.imgs[r(f.imgs.length)], false);
  }
  if (!first) for (let j = 0; j < 100 && objs.length < MAX_OBJECTS; j++) {
    const img = ROCKS[r(ROCKS.length)];
    tryPlace('rock', img, true);
  }
  return { dirt, objs, wall: WALL };
}

/** One blow at (x, y) (mining.c Mining_RemoveDirt): two layers off the cell, one off its neighbours (the hammer: two,
 * and one off the diagonals too). Striking bare rock does nothing but shake the wall. */
export function strike(w: DigWall, x: number, y: number, tool: Tool, assist = 0, rnd: () => number = Math.random, care = 0): { rock: boolean; found: boolean } {
  const d = w.dirt;
  const dig = (X: number, Y: number, n: number) => { if (X >= 0 && X < DIG_W && Y >= 0 && Y < DIG_H) d[Y][X] = Math.max(0, d[Y][X] - n); };
  const before = done(w);
  dig(x, y, 2);
  const o = objectAt(w, x, y);
  const rock = !!o?.rock && d[y][x] === 0;
  if (!rock) {
    for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) dig(x + dx, y + dy, tool === 'hammer' ? 2 : 1);
    if (tool === 'hammer') for (const [dx, dy] of [[1, 1], [-1, -1], [-1, 1], [1, -1]]) dig(x + dx, y + dy, 1);
  }
  // Friends digging alongside (같이 파기, like Platinum's nearby players): each knocks a layer off a cell next to
  // yours, and the wall takes a little less of the blow.
  for (let i = 0; i < Math.min(2, assist) && !rock; i++) {
    const [dx, dy] = [[0, 1], [0, -1], [-1, 0], [1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]][Math.floor(rnd() * 8)];
    dig(x + dx, y + dy, 1);
  }
  // 조심스러운 손: the wall takes 12% less a rank (kept as a fraction so the wall still falls in whole steps on average)
  const blow = Math.max(2, (tool === 'hammer' ? 8 : 4) - Math.min(2, assist)) * (1 - 0.12 * care);
  w.wall = Math.max(0, w.wall - (Math.floor(blow) + (rnd() < blow % 1 ? 1 : 0)));
  return { rock, found: done(w).length > before.length };
}
/** Treasures with every cell uncovered. */
export const done = (w: DigWall) => w.objs.filter(o => !o.rock && o.shape.every((row, yy) => [...row].every((c, xx) => c !== '1' || w.dirt[o.y + yy][o.x + xx] === 0)));
export const treasures = (w: DigWall) => w.objs.filter(o => !o.rock);
export const finished = (w: DigWall) => w.wall === 0 || done(w).length === treasures(w).length;
/** Crack meter columns shown (mining.c Mining_DrawWallCrack). */
export const crackCols = (wall: number) => Math.max(0, Math.floor((DIG_W * 16 - (Math.floor(wall / 4) * 4 + 8)) / 8));

export interface DigSave { spheres?: Partial<Record<Sphere, number>>; count?: number; treasure?: Record<string, number>; log?: Record<string, number> }
export function digOf(meta: Meta): DigSave { const a = (meta.works ??= {}); return (a.dig ??= {}); }
/** One more wall dug (the very first one is the tutorial wall). */
export function countDig(meta: Meta) { const d = digOf(meta); d.count = (d.count ?? 0) + 1; noteUse(meta, 'dig'); }
/** 채광 experience for a wall: 2, +1 per treasure dug out. Returns the new level if it went up (else 0). */
export const digXp = (meta: Meta, found: number) => gainXp(meta, 'miner', 2 + found);
/** Saves from before the remake: fossils (once revived by the fossil researcher, now gone) become treasures the guide
 *  buys, and the old once-a-day records go. */
export function migrateDig(meta: Meta) {
  const w = meta.works as (Meta['works'] & { oreDay?: unknown }) | undefined;
  if (!w) return;
  delete w.oreDay;
  const d = w.dig as (DigSave & { fossils?: Record<string, number>; day?: unknown }) | undefined;
  if (!d) return;
  delete d.day;
  for (const [id, n] of Object.entries(d.fossils ?? {})) if (n > 0) (d.treasure ??= {})[id] = (d.treasure[id] ?? 0) + n;
  delete d.fossils;
}

/** Bank the treasures dug out: ores straight to the smithy, spheres and treasures to the dig bag. */
export function collect(meta: Meta, ids: string[]): string[] {
  const d = digOf(meta), f = forgeOf(meta), lines: string[] = [];
  for (const id of ids) {
    const it = find(id);
    (d.log ??= {})[id] = (d.log[id] ?? 0) + 1;
    const r = it.reward;
    if ('sphere' in r) {
      const [c, n] = r.sphere;
      (d.spheres ??= {})[c] = (d.spheres[c] ?? 0) + n;
      lines.push(`${it.name} → ${SPHERES[c].name} ${n}개 (대장간에서 녹여 광석으로 쓸 수 있다)`);
    } else if ('ore' in r) {
      for (const [o, n] of r.ore) f.ore[o] = (f.ore[o] ?? 0) + n;
      lines.push(`${it.name} → ${r.ore.map(([o, n]) => `${ORES[o].name} ${n}개`).join(', ')}`);
    } else {
      (d.treasure ??= {})[id] = (d.treasure[id] ?? 0) + 1;
      lines.push(`${it.name} (발굴장 안내원에게 TP를 받고 팔 수 있다)`);
    }
  }
  return lines;
}
/** What the guide pays for every treasure held (감정사 adds 10% a rank). */
export function treasureWorth(meta: Meta): number {
  const sk = ranksOf(meta, 'miner'), appraise = 1 + 0.1 * (sk.appraise ?? 0) + (sk.relic ? 0.15 : 0);
  let sum = 0;
  for (const [id, n] of Object.entries(digOf(meta).treasure ?? {})) {
    const r = find(id).reward;
    if ('sell' in r) sum += Math.round(r.sell * appraise) * n;
  }
  return sum;
}
/** Sell every treasure to the guide. */
export function sellTreasures(meta: Meta): number {
  const d = digOf(meta), sum = treasureWorth(meta);
  d.treasure = {};
  addTp(meta, sum, 'dig');
  return sum;
}

/** Melt spheres at the smithy: each one gives its ore (green: two coal). */
export function melt(meta: Meta, c: Sphere, n: number): number {
  const d = digOf(meta), have = d.spheres?.[c] ?? 0, k = Math.min(n, have);
  if (k <= 0) return 0;
  d.spheres![c] = have - k;
  const f = forgeOf(meta), o = SPHERES[c].ore;
  const got = k * SPHERES[c].per + Math.floor(k / 2) * (ranksOf(meta, 'miner').smelt ?? 0);
  f.ore[o] = (f.ore[o] ?? 0) + got;
  return got;
}
/** Pay spheres (the 구슬 상인's prices); false if you don't have enough. */
export function paySpheres(meta: Meta, cost: Partial<Record<Sphere, number>>): boolean {
  const d = digOf(meta);
  if (Object.entries(cost).some(([c, n]) => (d.spheres?.[c as Sphere] ?? 0) < (n ?? 0))) return false;
  for (const [c, n] of Object.entries(cost)) d.spheres![c as Sphere] = (d.spheres![c as Sphere] ?? 0) - (n ?? 0);
  return true;
}
