// 포켓몬 불가사의 던전: the rules (no UI). A roguelite of its own (owner's call, 2026-12): one of three heroes at Lv.5, 30 floors of rooms and
// corridors, you act once and everybody else acts once. `act(g, action)` = one turn: it changes `g` and returns what happened, in order
// (`DEvent`), for the screen to play. Everything random comes from `g.rng`, so the same presses give the same run and a reload changes
// nothing. Kept between runs: `meta.dungeon` only (heroes met, best floor, the starting item): never any strength.
import type { Meta } from '../../types';
import { Dex, defaultMoves, koAbility, koMove, koSpecies, koType, levelMoves, species, tmMoves } from '../../dex';
import { eul, eun, iga, ro } from '../../battle/josa';
import { Rng } from '../../rng';
import { baseOf, BOSSES, dmove, drawn, FIRST_HEROES, FLOORS, isTm, ITEMS, nextStage, PERK_EVERY, PERKS, STARTS, TMS, TRAPS, wildLevel, zoneOf, type DMove } from './data';
import { H, inRoom, makeFloor, roomAt, W, type Room } from './floor';

export const DIRS: [number, number][] = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]]; // the sprites' order: down, then round by the right
export const ALLIES = 3, BAG = 20, BELLY = 100, SHOPKEEPER = 'kecleon';
type Cond = 'slp' | 'par' | 'brn' | 'psn' | 'conf' | 'bind' | 'fast';
export interface Unit { id: number; sp: string; lv: number; xp: number; hp: number; max: number; side: 0 | 1 | 2; x: number; y: number; dir: number; moves: { id: string; pp: number }[]; ab: string; item?: string; c: Partial<Record<Cond, number>>; st: Record<string, number>; nap?: boolean; boss?: boolean; frac?: number; goal?: [number, number]; flinch?: boolean }
export interface Lying { x: number; y: number; id: string; n?: number; price?: number }
export interface Trap { x: number; y: number; k: string; seen?: boolean }
export interface Slot { id: string; n?: number; price?: number } // price = taken in the shop and not paid yet
export type Ask = { k: 'hero'; list: string[] } | { k: 'perk'; list: string[] } | { k: 'learn'; unit: number; move: string } | { k: 'join'; unit: Unit } | { k: 'leave' } | { k: 'boss'; sp: string; say: string };
export interface Dungeon {
  v: 1; seed: number; rng: number; id: number; floor: number; turn: number; cells: string[]; rooms: Room[]; stairs: [number, number] | null; seen: string[]; items: Lying[]; traps: Trap[]; units: Unit[]; bag: Slot[]; money: number; belly: number; bellyMax: number;
  perks: string[]; asks: Ask[]; shop?: { room: number; keeper: number; angry?: boolean }; house?: { room: number; sprung?: boolean }; bossDown?: boolean; over: '' | 'win' | 'lose'; why?: string; kos: number; joined: string[]; paid: number; start?: string; hpUp: number; floorTurn: number;
}
export type DEvent = { k: 'move'; id: number; x: number; y: number; dir: number } | { k: 'warp'; id: number; x: number; y: number } | { k: 'use'; id: number; move: string | null; dir: number; at: [number, number][] } | { k: 'hit'; id: number; dmg: number; mult: number; crit: boolean; type: string } | { k: 'miss'; id: number } | { k: 'heal'; id: number; n: number } | { k: 'ko'; id: number } | { k: 'say'; t: string; hot?: boolean } | { k: 'throw'; from: [number, number]; to: [number, number]; item: string } | { k: 'take'; item: string } | { k: 'trap'; x: number; y: number; t: string } | { k: 'cond'; id: number; c: string } | { k: 'evolve'; id: number; from: string; to: string } | { k: 'level'; id: number; lv: number } | { k: 'house' } | { k: 'thief' } | { k: 'floor'; n: number } | { k: 'spawn'; id: number } | { k: 'end' };
export type Action = { k: 'move'; dir: number } | { k: 'hit'; dir?: number } | { k: 'use'; slot: number; dir?: number } | { k: 'wait' } | { k: 'item'; i: number; to?: number } | { k: 'throw'; i: number; dir?: number } | { k: 'drop'; i: number } | { k: 'take' } | { k: 'give'; i: number; to: number } | { k: 'strip'; to: number } | { k: 'stairs' } | { k: 'pay' } | { k: 'sell'; i: number } | { k: 'part'; unit: number };

export const rand = (g: Dungeon) => { const r = new Rng(g.rng), v = r.next(); g.rng = r.state; return v; };
const pick = <T,>(g: Dungeon, a: readonly T[]) => a[Math.floor(rand(g) * a.length)]!;
const int = (g: Dungeon, a: number, b: number) => a + Math.floor(rand(g) * (b - a + 1));
const weighted = <T,>(g: Dungeon, l: [T, number][]): T => { let r = rand(g) * l.reduce((a, x) => a + x[1], 0); for (const [v, w] of l) if ((r -= w) < 0) return v; return l[l.length - 1]![0]; };

// ---------------- Pokemon ----------------
export function statOf(sp: string, k: 'hp' | 'atk' | 'def' | 'spa' | 'spd', lv: number): number { const b = species(sp).baseStats[k]; return k === 'hp' ? Math.floor(((2 * b + 31) * lv) / 100) + lv + 12 : Math.floor(((2 * b + 31) * lv) / 100) + 5; }
export const needXp = (lv: number) => 30 + 30 * lv;
export const giveXp = (foe: Unit, lv: number) => Math.round((12 + 5.2 * foe.lv) * Math.max(0.25, Math.min(1.8, 1 + (foe.lv - lv) * 0.12)) * (foe.boss ? 9 : 1));
/** Moves a Pokemon of this level comes with: the usual last ones that do something here, always one that hurts, its own type if it can. */
export function movesFor(sp: string, lv: number): string[] {
  const all = [...new Set(levelMoves(sp).filter(([l]) => l <= lv).map(x => x[1]).reverse())].filter(m => dmove(m));
  const hurt = all.filter(m => !dmove(m)!.status), own = hurt.filter(m => species(sp).types.includes(dmove(m)!.type as never));
  const out = [...new Set([...own.slice(0, 1), ...hurt.slice(0, 2), ...all.filter(m => dmove(m)!.status).slice(0, 1), ...hurt])].slice(0, 4);
  if (!own.length) { const first = levelMoves(sp).map(x => x[1]).find(m => { const d = dmove(m); return d && !d.status && species(sp).types.includes(d.type as never); }) ?? tmMoves(sp).find(m => { const d = dmove(m); return d && !d.status && d.bp <= 60 && species(sp).types.includes(d.type as never); }); if (first && !out.includes(first)) { if (out.length > 3) out.pop(); out.push(first); } }
  return out.length ? out : defaultMoves(sp, lv).filter(m => dmove(m)).slice(0, 4).concat('tackle').slice(0, 4);
}
export function newUnit(g: Dungeon, sp: string, lv: number, side: 0 | 1 | 2, x = 0, y = 0): Unit {
  const s = species(sp), abs = Object.entries(s.abilities as unknown as Record<string, string>).filter(([k]) => k !== 'S').map(x => Dex.abilities.get(x[1]).id), max = statOf(sp, 'hp', lv);
  return { id: g.id++, sp: s.id, lv, xp: 0, hp: max, max, side, x, y, dir: 0, moves: movesFor(sp, lv).map(id => ({ id, pp: dmove(id)?.pp ?? 10 })), ab: abs[abs.length > 1 && rand(g) < 0.4 ? 1 : 0]!, c: {}, st: {} };
}
export const hero = (g: Dungeon) => g.units.find(u => u.id === 1)!;
export const party = (g: Dungeon) => g.units.filter(u => u.side === 0);
export const unitAt = (g: Dungeon, x: number, y: number) => g.units.find(u => u.x === x && u.y === y);
export const nameOf = (u: Unit) => koSpecies(u.sp);
export const bagSize = (g: Dungeon) => BAG + (g.perks.includes('pack') ? 8 : 0);
export const itemName = (id: string, n?: number) => (isTm(id) ? `기술머신 ${koMove(id.slice(3))}` : ITEMS[id]!.ko) + (n && n > 1 ? ` ${n}개` : '');
export const itemPrice = (id: string) => (isTm(id) ? 260 : ITEMS[id]!.price);
const has = (g: Dungeon, p: string) => g.perks.includes(p);
const HERO_HP = 1.3;
const setMax = (g: Dungeon, u: Unit) => { const m = Math.round(statOf(u.sp, 'hp', u.lv) * (u.id === 1 ? HERO_HP + 0.1 * g.hpUp : 1) * (u.boss ? 1.6 + 0.06 * g.floor : u.side === 1 ? 0.7 + 0.01 * g.floor : 1)); u.hp = Math.max(1, Math.min(m, u.hp + Math.max(0, m - u.max))); u.max = m; };

/** What an ability does here (the rest do nothing). */
export const ABILITY: Record<string, string> = {
  overgrow: 'HP가 3분의 1 아래면 풀타입 기술 ×1.5', blaze: 'HP가 3분의 1 아래면 불꽃타입 기술 ×1.5', torrent: 'HP가 3분의 1 아래면 물타입 기술 ×1.5', swarm: 'HP가 3분의 1 아래면 벌레타입 기술 ×1.5',
  flashfire: '불꽃타입 기술이 듣지 않는다', levitate: '땅타입 기술과 함정이 듣지 않는다', lightningrod: '전기타입 기술이 듣지 않는다', dryskin: '물타입 기술을 받으면 HP를 회복한다', sapsipper: '풀타입 기술이 듣지 않는다', thickfat: '불꽃·얼음타입 피해가 절반',
  intimidate: '둘레의 적이 주는 물리 피해 ×0.8', sturdy: 'HP가 가득 차 있으면 한 번에 쓰러지지 않는다', rockhead: '반동을 받지 않는다', static: '접촉한 상대를 30%로 마비시킨다', flamebody: '접촉한 상대를 30%로 화상 입힌다', effectspore: '접촉한 상대를 30%로 독에 걸리게 한다', poisonpoint: '접촉한 상대를 30%로 독에 걸리게 한다',
  insomnia: '잠들지 않는다', vitalspirit: '잠들지 않는다', earlybird: '두 배로 빨리 깬다', innerfocus: '풀죽지 않는다', owntempo: '혼란에 빠지지 않는다', shedskin: '상태 이상이 저절로 낫는다', naturalcure: '상태 이상이 저절로 낫는다', immunity: '독에 걸리지 않는다', limber: '마비되지 않는다', magmaarmor: '얼음타입 피해 ×0.8',
  guts: '상태 이상이면 물리 기술 ×1.5', technician: '위력 60 이하 기술 ×1.4', sheerforce: '추가 효과가 있는 기술 ×1.25', superluck: '급소 확률 +12%', shellarmor: '급소에 맞지 않는다', moxie: '적을 쓰러뜨리면 공격이 오른다', multiscale: 'HP가 가득 차 있으면 받는 피해 절반', solidrock: '굉장한 피해 ×0.75', pressure: '공격해 온 상대의 PP가 하나 더 준다', ironfist: '펀치 기술 ×1.2', speedboost: '때때로 두 번 움직인다', rainDish: '', keeneye: '기술이 빗나가지 않는다', hustle: '물리 기술 ×1.3, 가끔 빗나간다', marvelscale: '상태 이상이면 받는 물리 피해 ×0.67',
};
delete ABILITY.rainDish;

// ---------------- the ground ----------------
export const wall = (g: Dungeon, x: number, y: number) => (g.cells[y]?.[x] ?? '#') === '#';
const swims = (u: Unit) => { const t = species(u.sp).types as string[]; return t.includes('Water') || t.includes('Flying') || u.ab === 'levitate'; };
export const canStand = (g: Dungeon, u: Unit, x: number, y: number) => { const c = g.cells[y]?.[x] ?? '#'; return c === '.' || c === ',' || (c === '~' && swims(u)); };
/** May a unit step from its cell that way (corners of rock can't be cut, by anyone). */
export function canStep(g: Dungeon, u: Unit, dir: number, x = u.x, y = u.y): boolean { const [dx, dy] = DIRS[dir]!; return canStand(g, u, x + dx, y + dy) && !(dx && dy && (wall(g, x + dx, y) || wall(g, x, y + dy))); }
export const canReach = (g: Dungeon, x: number, y: number, dir: number) => { const [dx, dy] = DIRS[dir]!; return !wall(g, x + dx, y + dy) && !(dx && dy && (wall(g, x + dx, y) || wall(g, x, y + dy))); };
export const roomOf = (g: Dungeon, x: number, y: number) => roomAt(g.rooms, x, y);
const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Does `a` see that cell: the same room (its rim too), or two steps away. */
export function sees(g: Dungeon, a: { x: number; y: number }, x: number, y: number): boolean { const r = roomOf(g, a.x, a.y); if (Math.max(Math.abs(a.x - x), Math.abs(a.y - y)) <= 2) return true; if (r < 0) return false; const m = g.rooms[r]!; return x >= m.x - 1 && y >= m.y - 1 && x <= m.x + m.w && y <= m.y + m.h; }
export const dirTo = (x: number, y: number, a: number, b: number) => { const dx = Math.sign(a - x), dy = Math.sign(b - y); return DIRS.findIndex(d => d[0] === dx && d[1] === dy); };
function explore(g: Dungeon) {
  const u = hero(g), r = roomOf(g, u.x, u.y), rows = g.seen.map(s => s.split('')), mark = (x: number, y: number) => { if (rows[y]?.[x] === '0') rows[y]![x] = '1'; };
  if (r >= 0) { const m = g.rooms[r]!; for (let y = m.y - 1; y <= m.y + m.h; y++) for (let x = m.x - 1; x <= m.x + m.w; x++) mark(x, y); }
  for (let y = u.y - 2; y <= u.y + 2; y++) for (let x = u.x - 2; x <= u.x + 2; x++) mark(x, y);
  g.seen = rows.map(s => s.join(''));
}
/** Steps from a cell to every other one for this Pokemon (others in the way don't count). */
export function distances(g: Dungeon, u: Unit, x: number, y: number, max = 200): Int16Array {
  const d = new Int16Array(W * H).fill(-1), q = [y * W + x]; d[q[0]!] = 0;
  for (let i = 0; i < q.length; i++) { const c = q[i]!, cx = c % W, cy = (c - cx) / W; if (d[c]! >= max) break; for (let k = 0; k < 8; k++) { if (!canStep(g, u, k, cx, cy)) continue; const n = c + DIRS[k]![0] + DIRS[k]![1] * W; if (d[n] === -1) { d[n] = d[c]! + 1; q.push(n); } } }
  return d;
}
/** The way (directions) to a cell, along explored ground for the hero's click. */
export function pathTo(g: Dungeon, x: number, y: number): number[] {
  const u = hero(g); if (!canStand(g, u, x, y) || g.seen[y]?.[x] !== '1') return [];
  const d = distances(g, u, x, y), out: number[] = []; let cx = u.x, cy = u.y;
  if (d[cy * W + cx]! < 0) return [];
  while (cx !== x || cy !== y) { const now = d[cy * W + cx]!; const k = [0, 2, 4, 6, 1, 3, 5, 7].find(q => canStep(g, u, q, cx, cy) && d[(cy + DIRS[q]![1]) * W + cx + DIRS[q]![0]] === now - 1 && g.seen[cy + DIRS[q]![1]]![cx + DIRS[q]![0]] === '1'); if (k === undefined) return []; out.push(k); cx += DIRS[k]![0]; cy += DIRS[k]![1]; }
  return out;
}
function freeCell(g: Dungeon, u: Unit, ok: (x: number, y: number) => boolean): [number, number] | null {
  const l: [number, number][] = []; for (const r of g.rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (g.cells[y]![x] === '.' && canStand(g, u, x, y) && !unitAt(g, x, y) && ok(x, y)) l.push([x, y]);
  return l.length ? pick(g, l) : null;
}
/** The nearest free cell to stand on (allies on arrival, those pushed aside). */
function beside(g: Dungeon, u: Unit, x: number, y: number): [number, number] | null { const d = distances(g, u, x, y, 6); let best: [number, number] | null = null, m = 99; for (let i = 0; i < d.length; i++) { const v = d[i]!, a = i % W, b = (i - a) / W; if (v > 0 && v < m && !unitAt(g, a, b)) { m = v; best = [a, b]; } } return best; }
const freeForItem = (g: Dungeon, x: number, y: number): [number, number] | null => { for (let r = 0; r < 4; r++) for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if ((g.cells[b]?.[a] === '.' || g.cells[b]?.[a] === ',') && !g.items.some(i => i.x === a && i.y === b) && !(g.stairs && g.stairs[0] === a && g.stairs[1] === b) && !g.traps.some(t => t.x === a && t.y === b)) return [a, b]; return null; };

// ---------------- a run and its floors ----------------
export function heroPool(meta: Meta): string[] { return [...new Set([...FIRST_HEROES, ...(meta.dungeon?.heroes ?? [])])].filter(drawn); }
export const startOpen = (meta: Meta, id: string) => (STARTS.find(s => s.id === id)?.from ?? 99) <= (meta.dungeon?.best ?? 0);
export function newDungeon(seed: number, pool: string[] = FIRST_HEROES, start?: string): Dungeon {
  const g: Dungeon = { v: 1, seed, rng: seed >>> 0, id: 1, floor: 0, turn: 0, cells: [], rooms: [], stairs: null, seen: [], items: [], traps: [], units: [], bag: [], money: 0, belly: BELLY, bellyMax: BELLY, perks: [], asks: [], over: '', kos: 0, joined: [], paid: 0, hpUp: 0, floorTurn: 0, ...(start ? { start } : {}) };
  const l = [...pool], list: string[] = []; while (list.length < 3 && l.length) list.push(l.splice(Math.floor(rand(g) * l.length), 1)[0]!);
  g.asks = [{ k: 'hero', list }];
  return g;
}
function enterFloor(g: Dungeon, ev: DEvent[]) {
  g.floor++; g.floorTurn = 0;
  const p = makeFloor(g.floor, () => rand(g)), h = hero(g), z = zoneOf(g.floor), boss = BOSSES[g.floor];
  g.cells = p.cells; g.rooms = p.rooms; g.stairs = p.stairs; g.seen = Array.from({ length: H }, () => '0'.repeat(W)); g.items = []; g.traps = []; delete g.shop; delete g.house; delete g.bossDown;
  g.bag.forEach(b => delete b.price);
  g.units = party(g); for (const u of g.units) { u.c = {}; u.st = {}; delete u.flinch; delete u.goal; u.x = u.y = -9; if (has(g, 'floor')) { u.hp = Math.min(u.max, u.hp + Math.round(u.max / 3)); u.moves.forEach(m => { const t = dmove(m.id)!.pp; m.pp = Math.min(t, m.pp + Math.ceil(t / 3)); }); } }
  [h.x, h.y] = p.start; for (const u of g.units) if (u !== h) { const c = beside(g, u, h.x, h.y); if (c) [u.x, u.y] = c; }
  const away = (x: number, y: number) => near(h, { x, y }) > 6 && roomOf(g, x, y) !== roomOf(g, h.x, h.y);
  if (boss) {
    const b = newUnit(g, boss.sp, wildLevel(g.floor) + 3, 1, 24, 12); b.boss = true; setMax(g, b); b.hp = b.max; b.dir = 0; g.units.push(b);
    boss.with.forEach((sp, i) => { const u = newUnit(g, sp, wildLevel(g.floor), 1, i ? 27 : 21, 13); setMax(g, u); g.units.push(u); });
    g.seen = g.seen.map(() => '1'.repeat(W)); g.asks.push({ k: 'boss', sp: boss.sp, say: boss.say });
  } else {
    if (p.shop !== undefined) openShop(g, p.shop);
    if (p.house !== undefined) g.house = { room: p.house };
    const inShop = (x: number, y: number) => g.shop !== undefined && roomOf(g, x, y) === g.shop.room, taken = (x: number, y: number) => (g.stairs?.[0] === x && g.stairs[1] === y) || g.items.some(i => i.x === x && i.y === y) || g.traps.some(t => t.x === x && t.y === y);
    const spot = () => freeCell(g, h, (x, y) => !taken(x, y) && !inShop(x, y));
    for (let n = int(g, 4, 6) + (has(g, 'luck') ? 2 : 0) + (g.house ? 3 : 0); n > 0; n--) { const c = g.house && n <= 3 ? freeCell(g, h, (x, y) => !taken(x, y) && roomOf(g, x, y) === g.house!.room) : spot(); if (c) g.items.push(lie(g, rollItem(g), c)); }
    for (let n = int(g, 2, 3); n > 0; n--) { const c = spot(); if (c) g.items.push({ x: c[0], y: c[1], id: 'coin', n: int(g, 14, 30) + g.floor * 3 }); }
    for (let n = int(g, 2, 4) + Math.floor(g.floor / 7); n > 0; n--) { const c = spot(); if (c) g.traps.push({ x: c[0], y: c[1], k: weighted(g, Object.entries(TRAPS).map(([k, t]) => [k, t.w] as [string, number])), ...(has(g, 'traps') ? { seen: true } : {}) }); }
    for (let n = g.floor < 4 ? int(g, 3, 4) : int(g, 4, 6) + Math.min(3, Math.floor(g.floor / 9)); n > 0; n--) { const u = wild(g); const c = freeCell(g, u, (x, y) => away(x, y) && !inShop(x, y) && roomOf(g, x, y) !== g.house?.room); if (c) { [u.x, u.y] = c; u.nap = rand(g) < 0.55; g.units.push(u); } }
    if (has(g, 'stairs') && g.stairs) reveal(g, (x, y) => near({ x, y }, { x: g.stairs![0], y: g.stairs![1] }) <= 1);
    void z;
  }
  explore(g); ev.push({ k: 'floor', n: g.floor });
}
const reveal = (g: Dungeon, ok: (x: number, y: number) => boolean) => { g.seen = g.seen.map((s, y) => s.split('').map((c, x) => (ok(x, y) ? '1' : c)).join('')); };
const lie = (g: Dungeon, id: string, [x, y]: [number, number]): Lying => ({ x, y, id, ...(id === 'stone' ? { n: int(g, 4, 8) } : {}) });
export function rollItem(g: Dungeon): string { if (rand(g) < 0.055) return `tm:${pick(g, TMS)}`; return weighted(g, Object.entries(ITEMS).map(([k, d]) => [k, d.w] as [string, number])); }
function wild(g: Dungeon): Unit { const z = zoneOf(g.floor), lv = Math.max(2, wildLevel(g.floor) + int(g, -1, 1)); const u = newUnit(g, weighted(g, z.mons), lv, 1); setMax(g, u); u.hp = u.max; return u; }
function openShop(g: Dungeon, room: number) {
  const r = g.rooms[room]!, cx = r.x + (r.w >> 1), cy = r.y + (r.h >> 1), cells: [number, number][] = [];
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) cells.push([x, y]);
  const k = newUnit(g, SHOPKEEPER, 40 + g.floor, 2, cx, cy); g.units.push(k); g.shop = { room, keeper: k.id };
  for (const [x, y] of cells) { if (x === cx && y === cy) continue; const id = rollItem(g), it = lie(g, id, [x, y]); g.items.push({ ...it, price: Math.max(5, Math.round((itemPrice(id) * (it.n ?? 1) * (has(g, 'bargain') ? 0.7 : 1) * (0.9 + rand(g) * 0.2)) / 5) * 5) }); }
}
export const debt = (g: Dungeon) => g.bag.reduce((a, b) => a + (b.price ?? 0), 0);
export const inShop = (g: Dungeon) => !!g.shop && !g.shop.angry && roomOf(g, hero(g).x, hero(g).y) === g.shop.room;
export const sellPrice = (s: Slot) => Math.floor(itemPrice(s.id) * (s.n ?? 1) * 0.4);

// ---------------- hurting and healing ----------------
const mult = (type: string, foe: Unit) => { const ty = species(foe.sp).types as string[]; return Dex.getImmunity(type, ty) ? 2 ** Dex.getEffectiveness(type, ty) : 0; };
const stage = (n = 0) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));
const IMMUNE: Record<string, string> = { flashfire: 'Fire', levitate: 'Ground', lightningrod: 'Electric', dryskin: 'Water', sapsipper: 'Grass' };
export const typeMult = (m: DMove, foe: Unit) => { const x = mult(m.type, foe); return IMMUNE[foe.ab] === m.type ? 0 : x > 1 ? 1 + (x - 1) * 0.75 : x; };
/** The plain blow (no move): weak, no type, no PP. */
export const BLOW: DMove = { id: '', type: '???', bp: 28, phys: true, status: false, acc: 96, pp: 0, reach: 'front', len: 1, contact: true, hits: 1, crit: 4, drain: 0, recoil: 0, foeP: 0, stP: 0, flinch: 0, conf: 0, heal: 0 };
export function damage(g: Dungeon, a: Unit, b: Unit, m: DMove, roll = 1, crit = false): number {
  const own = species(a.sp).types.includes(m.type as never), x = m.id ? typeMult(m, b) : 1; if (!x) return 0;
  const atk = statOf(a.sp, m.phys ? 'atk' : 'spa', a.lv) * stage(crit ? Math.max(0, a.st[m.phys ? 'atk' : 'spa'] ?? 0) : a.st[m.phys ? 'atk' : 'spa']), def = statOf(b.sp, m.phys ? 'def' : 'spd', b.lv) * stage(crit ? Math.min(0, b.st[m.phys ? 'def' : 'spd'] ?? 0) : b.st[m.phys ? 'def' : 'spd']);
  const many = m.hits > 1 ? m.hits * 0.85 : 1, ill = ['par', 'brn', 'psn'].some(k => a.c[k as Cond]), ill2 = ['par', 'brn', 'psn'].some(k => b.c[k as Cond]), mine = a.side === 0, lone = has(g, 'lone') && party(g).length === 1;
  let d = (((2 * a.lv) / 5 + 2) * m.bp * many * atk) / def / 50 + 2;
  d *= (own ? 1.5 * (mine && has(g, 'type') ? 1.15 : 1) : 1) * x * (crit ? 1.5 : 1) * roll;
  if (a.hp * 3 <= a.max && ({ overgrow: 'Grass', blaze: 'Fire', torrent: 'Water', swarm: 'Bug' } as Record<string, string>)[a.ab] === m.type) d *= 1.5;
  if (m.phys && a.ab === 'guts' && ill) d *= 1.5; else if (m.phys && a.c.brn) d *= 0.6;
  if (a.ab === 'technician' && m.bp <= 60) d *= 1.4; if (a.ab === 'sheerforce' && (m.stP || m.flinch || m.foe)) d *= 1.25; if (a.ab === 'hustle' && m.phys) d *= 1.3; if (a.ab === 'ironfist' && m.id && Dex.moves.get(m.id).flags.punch) d *= 1.2;
  if (a.item === 'muscleband' && m.phys) d *= 1.2; if (a.item === 'wiseglasses' && !m.phys) d *= 1.2; if (b.item === 'assaultvest') d *= 0.85;
  if (b.ab === 'thickfat' && (m.type === 'Fire' || m.type === 'Ice')) d *= 0.5; if (b.ab === 'magmaarmor' && m.type === 'Ice') d *= 0.8; if (b.ab === 'multiscale' && b.hp === b.max) d *= 0.5; if (b.ab === 'solidrock' && x > 1) d *= 0.75; if (b.ab === 'marvelscale' && ill2 && m.phys) d *= 0.67;
  if (m.phys && g.units.some(u => u.side !== a.side && u.ab === 'intimidate' && near(u, a) <= 1)) d *= 0.8;
  if (mine) { d *= 1.2; if (has(g, 'power')) d *= 1.12; if (has(g, 'bond')) d *= 1 + 0.06 * (party(g).length - 1); if (has(g, 'first') && b.hp === b.max) d *= 1.4; if (lone) d *= 1.3; }
  if (b.side === 0) { d *= 0.42 + 0.0125 * g.floor; // the deeper, the harder wild ones hit
    if (has(g, 'armor')) d *= 0.88; if (lone) d *= 0.8; }
  if (a.boss) d *= 0.9;
  return Math.max(1, Math.round(d));
}
function hurt(g: Dungeon, u: Unit, n: number, ev: DEvent[], by?: Unit, how: { mult?: number; crit?: boolean; type?: string; why?: string } = {}) {
  if (u.hp <= 0) return;
  if (n >= u.hp && by && ((u.ab === 'sturdy' && u.hp === u.max && u.max > 1) || (u.item === 'focusband' && rand(g) < 0.25))) n = u.hp - 1;
  u.hp = Math.max(0, u.hp - n); delete u.nap; if (u.c.slp && by) delete u.c.slp;
  ev.push({ k: 'hit', id: u.id, dmg: n, mult: how.mult ?? 1, crit: !!how.crit, type: how.type ?? '???' });
  if (u.hp <= 0) fall(g, u, ev, by, how.why);
}
function heal(u: Unit, n: number, ev: DEvent[]) { const k = Math.min(u.max - u.hp, Math.round(n)); if (k <= 0) return; u.hp += k; ev.push({ k: 'heal', id: u.id, n: k }); }
function fall(g: Dungeon, u: Unit, ev: DEvent[], by?: Unit, why?: string) {
  if (u.id === 1) {
    const i = g.bag.findIndex(b => b.id === 'revive' && !b.price);
    if (i >= 0) { g.bag.splice(i, 1); u.hp = u.max; u.c = {}; ev.push({ k: 'say', t: `부활의씨앗이 빛났다! ${iga(nameOf(u))} 다시 일어섰다!`, hot: true }, { k: 'heal', id: 1, n: u.max }); return; }
    ev.push({ k: 'ko', id: 1 }); g.over = 'lose'; g.why = why ?? (by ? `${nameOf(by)}에게 쓰러졌다` : '쓰러졌다'); ev.push({ k: 'say', t: `${eun(nameOf(u))} 쓰러졌다…`, hot: true }, { k: 'end' }); return;
  }
  ev.push({ k: 'ko', id: u.id }); g.units = g.units.filter(x => x !== u);
  if (u.side === 0) { ev.push({ k: 'say', t: `동료 ${iga(nameOf(u))} 쓰러졌다… 먼저 던전 밖으로 돌아갔다.`, hot: true }); if (u.item) drop(g, u.item, u.x, u.y); return; }
  if (!by || by.side !== 0) { if (u.boss) bossDown(g, u, ev); return; }
  g.kos++; ev.push({ k: 'say', t: `${eul(nameOf(u))} 쓰러뜨렸다!` });
  if (has(g, 'kill')) heal(by, by.max * 0.08, ev);
  if (by.ab === 'moxie') by.st.atk = Math.min(6, (by.st.atk ?? 0) + 1);
  for (const p of party(g)) gain(g, p, giveXp(u, p.lv), ev);
  if (u.boss) { bossDown(g, u, ev); return; }
  if (u.item) drop(g, u.item, u.x, u.y); else if (rand(g) < 0.09) drop(g, rollItem(g), u.x, u.y);
  if (u.side === 1 && by && party(g).length <= ALLIES && !BOSSES[g.floor] && !g.shop?.angry && rand(g) < 0.1 * (has(g, 'friend') ? 2 : 1) && !g.asks.some(a => a.k === 'join')) g.asks.push({ k: 'join', unit: { ...u, hp: Math.ceil(u.max * 0.6), side: 0, c: {}, st: {}, nap: false } }); // its own full strength from now on: `answer`
}
function bossDown(g: Dungeon, u: Unit, ev: DEvent[]) {
  g.bossDown = true; ev.push({ k: 'say', t: `${eul(nameOf(u))} 이겨 냈다!`, hot: true });
  for (const x of g.units.filter(x => x.side === 1)) { ev.push({ k: 'ko', id: x.id }); } g.units = g.units.filter(x => x.side !== 1);
  if (g.floor >= FLOORS) { g.over = 'win'; ev.push({ k: 'say', t: '하늘탑의 꼭대기에 올라섰다! 던전을 끝까지 헤쳐 냈다!', hot: true }, { k: 'end' }); return; }
  g.stairs = [24, 9]; for (const id of ['sitrus', 'leppa', 'bigapple', rollItem(g)]) drop(g, id, 24, 12);
  ev.push({ k: 'say', t: '계단이 나타났다!' });
}
function drop(g: Dungeon, id: string, x: number, y: number, n?: number, price?: number) { const c = freeForItem(g, x, y); if (c) g.items.push({ x: c[0], y: c[1], id, ...(id === 'stone' ? { n: n ?? int(g, 3, 6) } : {}), ...(price ? { price } : {}) }); }

// ---------------- growing ----------------
function gain(g: Dungeon, u: Unit, n: number, ev: DEvent[]) {
  if (u.hp <= 0) return;
  u.xp += Math.round(n * (has(g, 'exp') ? 1.25 : 1) * (u.item === 'luckyegg' ? 1.3 : 1));
  while (u.xp >= needXp(u.lv) && u.lv < 60) { u.xp -= needXp(u.lv); levelUp(g, u, ev); }
}
function levelUp(g: Dungeon, u: Unit, ev: DEvent[]) {
  u.lv++; setMax(g, u); ev.push({ k: 'level', id: u.id, lv: u.lv }, { k: 'say', t: `${eun(nameOf(u))} 레벨 ${ro(String(u.lv))} 올랐다!` });
  const learn = (sp: string, at: (l: number) => boolean) => { for (const [l, m] of levelMoves(sp)) if (at(l) && dmove(m) && !u.moves.some(x => x.id === m)) teach(g, u, m, ev); };
  learn(u.sp, l => l === u.lv);
  const to = nextStage(u.sp);
  if (to && u.lv >= to[1]) {
    const from = u.sp, slot = Object.values(species(from).abilities).findIndex(a => Dex.abilities.get(a as string).id === u.ab), abs = Object.values(species(to[0]).abilities) as string[];
    u.sp = to[0]; u.ab = Dex.abilities.get(abs[slot] ?? abs[0]!).id; setMax(g, u); ev.push({ k: 'evolve', id: u.id, from, to: u.sp }, { k: 'say', t: `${eun(koSpecies(from))} ${ro(koSpecies(u.sp))} 진화했다!`, hot: true });
    learn(u.sp, l => l === 0 || l === u.lv);
  }
}
const worth = (u: Unit, id: string) => { const m = dmove(id); return !m ? 0 : m.status ? 34 : m.bp * (species(u.sp).types.includes(m.type as never) ? 1.5 : 1) * (statOf(u.sp, m.phys ? 'atk' : 'spa', 50) / 100) * (m.reach === 'front' ? 1 : 1.12) * Math.min(1, m.acc / 100); };
/** A new move: into a free place, the hero is asked which one to forget, allies swap their weakest for a better one. */
function teach(g: Dungeon, u: Unit, id: string, ev: DEvent[]) {
  if (u.moves.length < 4) { u.moves.push({ id, pp: dmove(id)!.pp }); ev.push({ k: 'say', t: `${eun(nameOf(u))} ${eul(koMove(id))} 배웠다!` }); return; }
  if (u.id === 1) { if (!g.asks.some(a => a.k === 'learn' && a.move === id)) g.asks.push({ k: 'learn', unit: 1, move: id }); return; }
  const w = u.moves.map((m, i) => [worth(u, m.id), i] as const).sort((a, b) => a[0] - b[0])[0]!;
  if (worth(u, id) > w[0] * 1.1) { u.moves[w[1]] = { id, pp: dmove(id)!.pp }; ev.push({ k: 'say', t: `${eun(nameOf(u))} ${eul(koMove(id))} 배웠다!` }); }
}

// ---------------- using a move ----------------
/** Whom a move used that way would strike: the first on a line, everyone round about, everyone in the room. */
export function targets(g: Dungeon, a: Unit, m: DMove, dir: number, long = 0): { at: [number, number][]; hit: Unit[] } {
  const foe = (u?: Unit) => !!u && u.side !== a.side && !(u.side === 2 && (!g.shop?.angry || a.side === 1)) && !(a.side === 2 && u.side === 1) && u.hp > 0; // a calm shopkeeper is never struck: moves fly past
  if (m.reach === 'self') return { at: [[a.x, a.y]], hit: [] };
  if (m.reach === 'room') { const hit = g.units.filter(u => foe(u) && sees(g, a, u.x, u.y)); return { at: hit.map(u => [u.x, u.y]), hit }; }
  if (m.reach === 'around') { const at: [number, number][] = [], hit: Unit[] = []; for (let k = 0; k < 8; k++) if (canReach(g, a.x, a.y, k)) { const x = a.x + DIRS[k]![0], y = a.y + DIRS[k]![1], u = unitAt(g, x, y); at.push([x, y]); if (foe(u)) hit.push(u!); } return { at, hit }; }
  const len = m.reach === 'front' ? 1 : m.len + (m.len > 2 ? long : 0), at: [number, number][] = []; let x = a.x, y = a.y;
  for (let i = 0; i < len; i++) { if (!canReach(g, x, y, dir)) break; x += DIRS[dir]![0]; y += DIRS[dir]![1]; at.push([x, y]); const u = unitAt(g, x, y); if (foe(u)) return { at, hit: [u!] }; }
  return { at, hit: [] }; // moves fly past partners
}
function afflict(g: Dungeon, u: Unit, c: Cond, n: number, ev: DEvent[]): boolean {
  const t = species(u.sp).types as string[], no = { slp: ['insomnia', 'vitalspirit'], conf: ['owntempo'], psn: ['immunity'], par: ['limber'] } as Record<string, string[]>;
  if (u.hp <= 0 || u.c[c] || no[c]?.includes(u.ab) || (c === 'psn' && (t.includes('Poison') || t.includes('Steel'))) || (c === 'brn' && t.includes('Fire')) || (c === 'par' && t.includes('Electric')) || (u.id === 1 && has(g, 'status') && (c === 'slp' || c === 'conf')) || (u.boss && (c === 'slp' || c === 'bind') && rand(g) < 0.6)) return false;
  u.c[c] = c === 'slp' && u.ab === 'earlybird' ? Math.ceil(n / 2) : n; ev.push({ k: 'cond', id: u.id, c }, { k: 'say', t: `${eun(nameOf(u))} ${{ slp: '잠들었다!', par: '마비되었다!', brn: '화상을 입었다!', psn: '독에 걸렸다!', conf: '혼란에 빠졌다!', bind: '움직일 수 없게 되었다!', fast: '재빨라졌다!' }[c]}` }); return true;
}
const TURNS: Record<Cond, [number, number]> = { slp: [3, 6], par: [12, 18], brn: [25, 35], psn: [25, 35], conf: [4, 7], bind: [10, 10], fast: [10, 10] };
const shift = (u: Unit, b: Partial<Record<string, number>>, ev: DEvent[]) => { const KO: Record<string, string> = { atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어' }; for (const [k, n] of Object.entries(b)) { const was = u.st[k] ?? 0, now = Math.max(-6, Math.min(6, was + n!)); if (now === was) continue; u.st[k] = now; ev.push({ k: 'say', t: `${nameOf(u)}의 ${iga(KO[k]!)} ${n! > 1 ? '크게 올랐다' : n! > 0 ? '올랐다' : n! < -1 ? '크게 떨어졌다' : '떨어졌다'}!` }); } };
function strike(g: Dungeon, a: Unit, m: DMove, dir: number, ev: DEvent[]) {
  const mine = a.side === 0, { at, hit } = targets(g, a, m, dir, mine && has(g, 'range') ? 2 : 0);
  a.dir = dir; ev.push({ k: 'use', id: a.id, move: m.id || null, dir, at });
  if (m.id) ev.push({ k: 'say', t: `${nameOf(a)}의 ${koMove(m.id)}!` });
  if (m.reach === 'self') { if (m.self) shift(a, m.self, ev); if (m.heal) heal(a, a.max * m.heal, ev); return; }
  let dealt = 0;
  for (const b of hit) {
    const miss = m.acc <= 100 && a.ab !== 'keeneye' && !(mine && m.reach === 'line' && has(g, 'range')) && rand(g) * 100 >= Math.max(55, m.acc) * (a.ab === 'hustle' && m.phys ? 0.85 : 1);
    if (miss) { ev.push({ k: 'miss', id: b.id }); continue; }
    if (m.status) { if (m.foe) shift(b, m.foe, ev); if (m.st) afflict(g, b, m.st as Cond, int(g, ...TURNS[m.st as Cond] ?? [3, 5]), ev); if (m.conf) afflict(g, b, 'conf', int(g, 4, 7), ev); delete b.nap; continue; }
    const x = m.id ? typeMult(m, b) : 1; if (!x) { ev.push({ k: 'hit', id: b.id, dmg: 0, mult: 0, crit: false, type: m.type }); if (b.ab === 'dryskin' && m.type === 'Water') heal(b, b.max / 4, ev); delete b.nap; continue; }
    const crit = b.ab !== 'shellarmor' && rand(g) * 100 < m.crit + (a.ab === 'superluck' ? 12 : 0) + (a.item === 'scopelens' ? 15 : 0) + (mine && has(g, 'crit') ? 12 : 0);
    const d = Math.min(b.hp, damage(g, a, b, m, 0.88 + rand(g) * 0.12, crit)), touch = m.contact && a.hp > 0; dealt += d;
    hurt(g, b, d, ev, a, { mult: x, crit, type: m.type });
    if (a.item === 'shellbell') heal(a, Math.max(1, d * 0.15), ev);
    if (b.hp > 0) {
      const p = a.ab === 'sheerforce' ? 0 : 1;
      if (m.st && p && rand(g) * 100 < m.stP) afflict(g, b, m.st as Cond, int(g, ...TURNS[m.st as Cond] ?? [3, 5]), ev);
      if (m.foe && p && rand(g) * 100 < m.foeP) shift(b, m.foe, ev);
      if (m.conf && p && rand(g) * 100 < m.conf) afflict(g, b, 'conf', int(g, 4, 7), ev);
      if (m.flinch && p && b.ab !== 'innerfocus' && !b.boss && rand(g) * 100 < m.flinch) b.flinch = true;
    }
    if (touch) { const c = ({ static: 'par', flamebody: 'brn', effectspore: 'psn', poisonpoint: 'psn' } as Record<string, Cond>)[b.ab]; if (c && rand(g) < 0.3) afflict(g, a, c, int(g, ...TURNS[c]), ev); if (b.item === 'rockyhelmet') hurt(g, a, Math.max(1, Math.round(a.max / 8)), ev, undefined, { why: '울퉁불퉁멧에 다쳐 쓰러졌다' }); }
  }
  if (dealt && m.drain) heal(a, dealt * m.drain, ev);
  if (dealt && m.recoil && a.ab !== 'rockhead') hurt(g, a, Math.max(1, Math.round(dealt * m.recoil * 0.7)), ev, undefined, { why: '기술의 반동으로 쓰러졌다' });
  if (m.self && !m.status && a.hp > 0) shift(a, m.self, ev);
}
function useMove(g: Dungeon, u: Unit, slot: number, dir: number, ev: DEvent[]) {
  const s = u.moves[slot]!, m = dmove(s.id)!; if (!(u.side === 0 && has(g, 'pp') && rand(g) < 0.3)) { s.pp = Math.max(0, s.pp - 1); if (targets(g, u, m, dir).hit.some(b => b.ab === 'pressure')) s.pp = Math.max(0, s.pp - 1); }
  strike(g, u, m, dir, ev);
}

// ---------------- everybody else ----------------
/** Can this unit act this turn (sleep, paralysis, confusion turn it another way). */
function ready(g: Dungeon, u: Unit, ev: DEvent[]): 'yes' | 'no' | 'lost' {
  if (u.flinch) { delete u.flinch; ev.push({ k: 'say', t: `${eun(nameOf(u))} 풀이 죽어 움직이지 못했다!` }); return 'no'; }
  if (u.c.slp || u.c.bind) return 'no';
  if (u.c.par && rand(g) < 0.25) { ev.push({ k: 'say', t: `${eun(nameOf(u))} 몸이 저려 움직이지 못했다!` }); return 'no'; }
  return u.c.conf && rand(g) < 0.5 ? 'lost' : 'yes';
}
function stepTo(g: Dungeon, u: Unit, dir: number, ev: DEvent[]): boolean {
  if (!canStep(g, u, dir) || unitAt(g, u.x + DIRS[dir]![0], u.y + DIRS[dir]![1])) return false;
  u.x += DIRS[dir]![0]; u.y += DIRS[dir]![1]; u.dir = dir; ev.push({ k: 'move', id: u.id, x: u.x, y: u.y, dir }); return true;
}
/** One step nearer to a cell, round whoever stands in the way. */
function approach(g: Dungeon, u: Unit, x: number, y: number, ev: DEvent[]): boolean {
  const d = distances(g, u, x, y, 60), now = d[u.y * W + u.x]!; if (now < 0) return false;
  const l = DIRS.map((v, k) => ({ k, n: canStep(g, u, k) && !unitAt(g, u.x + v[0], u.y + v[1]) ? d[(u.y + v[1]) * W + u.x + v[0]]! : -1 })).filter(q => q.n >= 0 && q.n <= now).sort((a, b) => a.n - b.n || a.k % 2 - (b.k % 2));
  return l.length ? stepTo(g, u, l[0]!.k, ev) : false;
}
/** The best blow a Pokemon can deal from where it stands: [move slot or -1 for the plain blow, direction, how good]. */
export function bestAttack(g: Dungeon, u: Unit, careful = true): [number, number, number] | null {
  let best: [number, number, number] | null = null;
  const seen = g.units.filter(b => b.side !== u.side && b.side !== 2 && near(u, b) <= 10); if (g.shop?.angry) seen.push(...g.units.filter(b => b.side === 2 && u.side === 0 && near(u, b) <= 10));
  if (!seen.length) return null;
  const dirs = [...new Set(seen.filter(b => { const dx = Math.abs(b.x - u.x), dy = Math.abs(b.y - u.y); return !dx || !dy || dx === dy; }).map(b => dirTo(u.x, u.y, b.x, b.y)))], long = u.side === 0 && has(g, 'range') ? 2 : 0;
  const all = seen.some(b => near(u, b) <= 1 || sees(g, u, b.x, b.y)) && !dirs.length ? [u.dir] : dirs;
  for (let i = -1; i < u.moves.length; i++) {
    const m = i < 0 ? BLOW : dmove(u.moves[i]!.id)!; if (i >= 0 && u.moves[i]!.pp <= 0) continue; if (m.reach === 'self') continue;
    for (const d of all) {
      const { hit } = targets(g, u, m, d, long); let v = 0;
      for (const b of hit) { if (m.status) { if (careful && !(m.st && !b.c[m.st as Cond]) && !(m.conf && !b.c.conf) && !(m.foe && Object.keys(m.foe).every(k => (b.st[k] ?? 0) > -2))) continue; v += b.hp > b.max * 0.6 && !b.boss ? b.max * 0.16 : 0.5; } else { const x = Math.min(b.hp, damage(g, u, b, m, 0.94)); v += x + (x >= b.hp ? b.max * 0.25 : 0); } }
      v *= Math.min(1, m.acc / 100) * (i < 0 ? 1.02 : 1); if (v > 0 && (!best || v > best[2])) best = [i, d, v];
    }
  }
  return best;
}
function act1(g: Dungeon, u: Unit, slot: number, dir: number, ev: DEvent[]) { if (slot < 0) strike(g, u, BLOW, dir, ev); else useMove(g, u, slot, dir, ev); }
function turnOf(g: Dungeon, u: Unit, ev: DEvent[]) {
  if (u.hp <= 0 || g.over) return;
  const h = hero(g), can = ready(g, u, ev); if (can === 'no') return;
  if (can === 'lost') { const d = int(g, 0, 7); if (!stepTo(g, u, d, ev)) u.dir = d; return; }
  if (u.side === 0) {
    const a = bestAttack(g, u), hurtBadly = u.hp < u.max * 0.45, self = u.moves.findIndex(m => m.pp > 0 && dmove(m.id)?.reach === 'self' && (dmove(m.id)!.heal ? hurtBadly : false));
    if (self >= 0) return useMove(g, u, self, u.dir, ev);
    if (a && !(a[0] >= 0 && dmove(u.moves[a[0]]!.id)!.status && a[2] < 1)) return act1(g, u, a[0], a[1], ev);
    const foe = g.units.filter(b => b.side === 1 && !b.nap && near(b, h) <= 4 && sees(g, u, b.x, b.y)).sort((p, q) => near(p, u) - near(q, u))[0];
    if (foe && near(u, h) <= 5 && approach(g, u, foe.x, foe.y, ev)) return;
    if (near(u, h) > 1 || !canReach(g, u.x, u.y, Math.max(0, dirTo(u.x, u.y, h.x, h.y)))) approach(g, u, h.x, h.y, ev);
    return;
  }
  if (u.side === 2 && !g.shop?.angry) return;
  if (u.nap) { if (party(g).some(p => near(p, u) <= 2) && rand(g) < 0.24) { delete u.nap; ev.push({ k: 'cond', id: u.id, c: 'wake' }); } return; }
  const foes = party(g).filter(p => sees(g, u, p.x, p.y) || near(u, p) <= 3 || u.side === 2 || u.boss).sort((a, b) => near(a, u) - near(b, u) || a.id - b.id);
  if (foes.length) {
    u.goal = [foes[0]!.x, foes[0]!.y];
    const a = bestAttack(g, u, rand(g) < 0.6), self = u.moves.findIndex(m => m.pp > 0 && dmove(m.id)?.reach === 'self' && (dmove(m.id)!.heal ? u.hp < u.max * 0.4 : Object.keys(dmove(m.id)!.self!).every(k => (u.st[k] ?? 0) < 1)));
    if (self >= 0 && rand(g) < (u.boss ? 0.2 : 0.14)) return useMove(g, u, self, u.dir, ev);
    const close = near(foes[0]!, u) <= 1;
    if (a && (close || rand(g) < 0.55)) { // not always its best: wild Pokemon hit about, bosses less so
      if (!u.boss && u.side === 1 && rand(g) < 0.4) { const usable = u.moves.map((_, i) => i).filter(i => u.moves[i]!.pp > 0 && targets(g, u, dmove(u.moves[i]!.id)!, a[1]).hit.length); return act1(g, u, usable.length && rand(g) < 0.6 ? pick(g, usable) : close ? -1 : a[0], a[1], ev); }
      return act1(g, u, a[0], a[1], ev);
    }
    if (approach(g, u, foes[0]!.x, foes[0]!.y, ev)) return; return;
  }
  if (!u.goal || (u.goal[0] === u.x && u.goal[1] === u.y) || rand(g) < 0.02) { const r = pick(g, g.rooms); u.goal = [int(g, r.x, r.x + r.w - 1), int(g, r.y, r.y + r.h - 1)]; }
  if (!approach(g, u, u.goal[0], u.goal[1], ev)) delete u.goal;
}
function rob(g: Dungeon, ev: DEvent[], why: string) {
  if (!g.shop || g.shop.angry) return; g.shop.angry = true; g.bag.forEach(b => delete b.price); g.items.forEach(i => delete i.price); ev.push({ k: 'thief' }, { k: 'say', t: `${why} 도둑이야!! 켈리몬들이 화가 났다!`, hot: true });
  const k = g.units.find(u => u.id === g.shop!.keeper); if (k) k.c.fast = 99;
  for (let i = 0; i < 2; i++) { const u = newUnit(g, SHOPKEEPER, 34 + g.floor, 2), c = freeCell(g, u, (x, y) => near(hero(g), { x, y }) > 5); if (c) { [u.x, u.y] = c; g.units.push(u); ev.push({ k: 'spawn', id: u.id }); } }
}

// ---------------- the hero's things ----------------
/** Walking over a thing picks it up; the shop's own things only on purpose (`take`). */
function pickUp(g: Dungeon, ev: DEvent[], asked = false) {
  const h = hero(g), i = g.items.findIndex(x => x.x === h.x && x.y === h.y); if (i < 0) return;
  const it = g.items[i]!; if (it.price && !asked) return void ev.push({ k: 'say', t: `${itemName(it.id, it.n)}: ${it.price}코인` });
  if (it.id === 'coin') { const n = Math.round(it.n! * (h.item === 'amuletcoin' ? 1.5 : 1) * (has(g, 'bargain') ? 1.3 : 1)); g.money += n; g.items.splice(i, 1); ev.push({ k: 'take', item: 'coin' }, { k: 'say', t: `코인 ${n}개를 주웠다.` }); return; }
  const same = it.id === 'stone' && !it.price ? g.bag.find(b => b.id === 'stone' && !b.price) : undefined;
  if (!same && g.bag.length >= bagSize(g)) { ev.push({ k: 'say', t: `${itemName(it.id, it.n)}: 가방이 가득 차서 주울 수 없다.` }); return; }
  if (same) same.n = Math.min(40, (same.n ?? 1) + it.n!); else g.bag.push({ id: it.id, ...(it.n ? { n: it.n } : {}), ...(it.price ? { price: it.price } : {}) });
  g.items.splice(i, 1); ev.push({ k: 'take', item: it.id }, { k: 'say', t: it.price ? `${eul(itemName(it.id, it.n))} 집었다. (${it.price}코인)` : `${eul(itemName(it.id, it.n))} 주웠다.` });
}
function springTrap(g: Dungeon, ev: DEvent[]) {
  const h = hero(g), t = g.traps.find(x => x.x === h.x && x.y === h.y); if (!t || h.ab === 'levitate') return;
  t.seen = true; ev.push({ k: 'trap', x: t.x, y: t.y, t: t.k }, { k: 'say', t: `${eul(TRAPS[t.k]!.ko)} 밟았다!`, hot: true });
  if (t.k === 'pit') { hurt(g, h, Math.max(1, Math.round(h.max / 10)), ev, undefined, { why: '구덩이에 떨어져 쓰러졌다' }); if (h.hp > 0) nextFloor(g, ev); }
  else if (t.k === 'blast') { for (const u of g.units.filter(u => near(u, h) <= 1)) hurt(g, u, Math.max(1, Math.round(u.hp / 3)), ev, undefined, { why: '폭발에 휘말려 쓰러졌다', type: 'Fire' }); g.items = g.items.filter(i => near(i, h) > 1 || i.price); }
  else if (t.k === 'poison') afflict(g, h, 'psn', int(g, 25, 35), ev); else if (t.k === 'sleep') afflict(g, h, 'slp', int(g, 3, 5), ev); else if (t.k === 'spin') afflict(g, h, 'conf', int(g, 5, 8), ev);
  else if (t.k === 'warp') warp(g, h, ev); else if (t.k === 'hunger') { g.belly = Math.max(1, g.belly - 20); ev.push({ k: 'say', t: '지독한 냄새에 기운이 빠져 배가 고파졌다!' }); }
  else if (t.k === 'summon') { for (let i = 0; i < 3; i++) spawnNear(g, h.x, h.y, ev); } else if (t.k === 'seal') { const l = h.moves.filter(m => m.pp > 0); if (l.length) { const m = pick(g, l); m.pp = 0; ev.push({ k: 'say', t: `${koMove(m.id)}의 PP가 모두 사라졌다!` }); } }
}
function warp(g: Dungeon, u: Unit, ev: DEvent[]) { const c = freeCell(g, u, (x, y) => near(u, { x, y }) > 8 && !(g.shop && roomOf(g, x, y) === g.shop.room)) ?? freeCell(g, u, () => true); if (c) { const out = u.id === 1 && inShop(g) && debt(g) > 0; [u.x, u.y] = c; ev.push({ k: 'warp', id: u.id, x: u.x, y: u.y }); if (out) rob(g, ev, '값을 치르지 않고 가게에서 사라졌다!'); if (u.id === 1) explore(g); } }
function spawnNear(g: Dungeon, x: number, y: number, ev: DEvent[]) { const u = wild(g), c = beside(g, u, x, y); if (c) { [u.x, u.y] = c; g.units.push(u); ev.push({ k: 'spawn', id: u.id }); } }
/** How far along the line a thrown thing flies and whom it meets. */
function throwLine(g: Dungeon, dir: number): { x: number; y: number; hit?: Unit } { const h = hero(g); let x = h.x, y = h.y; for (let i = 0; i < 10; i++) { if (!canReach(g, x, y, dir)) break; x += DIRS[dir]![0]; y += DIRS[dir]![1]; const u = unitAt(g, x, y); if (u && u.side !== 0 && !(u.side === 2 && !g.shop?.angry)) return { x, y, hit: u }; } return { x, y }; }
const takeOne = (g: Dungeon, i: number) => { const b = g.bag[i]!; if ((b.n ?? 1) > 1) b.n!--; else g.bag.splice(i, 1); };

/** What a use from the bag would need: '' = fine, else why not. */
export function useBlock(g: Dungeon, i: number, to = 1): string {
  const b = g.bag[i], u = g.units.find(x => x.id === to); if (!b || !u) return '쓸 수 없어요.'; if (b.price) return '값을 치른 뒤에 쓸 수 있어요.';
  if (isTm(b.id)) { const m = b.id.slice(3); return u.moves.some(x => x.id === m) ? '이미 알고 있는 기술이에요.' : !tmMoves(u.sp).includes(m) || !dmove(m) ? `${eun(nameOf(u))} 배울 수 없어요.` : ''; }
  const d = ITEMS[b.id]!; if (d.kind === 'held' || d.kind === 'stone' || b.id === 'revive' || b.id === 'sleepseed' || b.id === 'blastseed') return d.kind === 'held' ? '포켓몬에게 지니게 하는 도구예요.' : b.id === 'revive' ? '쓰러질 때 저절로 쓰여요.' : '던져서 쓰는 도구예요.';
  if (b.id === 'stairorb' && BOSSES[g.floor]) return '우두머리가 있는 층에서는 듣지 않아요.';
  return '';
}
function useItem(g: Dungeon, i: number, to: number, ev: DEvent[]): boolean {
  if (useBlock(g, i, to)) return false;
  const b = g.bag[i]!, h = hero(g), u = g.units.find(x => x.id === to)!; takeOne(g, i);
  ev.push({ k: 'say', t: isTm(b.id) ? `${eul(itemName(b.id))} 썼다!` : `${eul(itemName(b.id))} 썼다.` });
  if (isTm(b.id)) { teach2(g, u, b.id.slice(3), ev); return true; }
  const room = () => g.units.filter(x => x.side !== 0 && !(x.side === 2 && !g.shop?.angry) && sees(g, h, x.x, x.y));
  switch (b.id) {
    case 'apple': g.belly = Math.min(g.bellyMax, g.belly + 50); break;
    case 'bigapple': g.bellyMax = Math.min(200, g.bellyMax + 5); g.belly = g.bellyMax; break;
    case 'oran': heal(u, u.max / 2, ev); break; case 'sitrus': heal(u, u.max, ev); break;
    case 'lum': for (const k of ['slp', 'par', 'brn', 'psn', 'conf', 'bind'] as Cond[]) delete u.c[k]; for (const k of Object.keys(u.st)) if (u.st[k]! < 0) u.st[k] = 0; ev.push({ k: 'say', t: `${iga(nameOf(u))} 말끔해졌다.` }); break;
    case 'leppa': u.moves.forEach(m => { m.pp = Math.min(dmove(m.id)!.pp, m.pp + 10); }); break;
    case 'warpseed': warp(g, u, ev); break; case 'hasteseed': u.c.fast = 10; ev.push({ k: 'cond', id: u.id, c: 'fast' }); break;
    case 'sleeporb': for (const x of room()) { delete x.nap; afflict(g, x, 'slp', int(g, 6, 9), ev); } break;
    case 'bindorb': for (const x of room()) afflict(g, x, 'bind', 10, ev); break;
    case 'blastorb': for (const x of room()) hurt(g, x, Math.round(14 + h.lv * 1.5) * (x.boss ? 2 : 1), ev, h, { type: 'Electric' }); break;
    case 'lightorb': reveal(g, () => true); g.traps.forEach(t => { t.seen = true; }); ev.push({ k: 'say', t: '층의 모습이 훤히 드러났다!' }); break;
    case 'stairorb': if (inShop(g) && debt(g)) rob(g, ev, '값을 치르지 않고 달아났다!'); nextFloor(g, ev); break;
  }
  return true;
}
/** A machine: the hero chooses what to forget, a full ally gives up its weakest. */
function teach2(g: Dungeon, u: Unit, id: string, ev: DEvent[]) { if (u.moves.length < 4 || u.id === 1) return teach(g, u, id, ev); const w = u.moves.map((m, i) => [worth(u, m.id), i] as const).sort((a, b) => a[0] - b[0])[0]![1]; u.moves[w] = { id, pp: dmove(id)!.pp }; ev.push({ k: 'say', t: `${eun(nameOf(u))} ${eul(koMove(id))} 배웠다!` }); }
function nextFloor(g: Dungeon, ev: DEvent[]) {
  if (g.over) return; const done = g.floor;
  if (done > 0 && done % PERK_EVERY === 0 && done < FLOORS) { const l = Object.keys(PERKS).filter(p => !g.perks.includes(p)), list: string[] = []; while (list.length < 3 && l.length) list.push(l.splice(Math.floor(rand(g) * l.length), 1)[0]!); g.asks.push({ k: 'perk', list }); }
  enterFloor(g, ev);
}

// ---------------- the player's turn ----------------
/** Answers to what the game asks (free: no turn passes). */
export function answer(g: Dungeon, v: number): DEvent[] {
  const a = g.asks[0], ev: DEvent[] = []; if (!a) return ev; g.asks.shift();
  if (a.k === 'hero') { const u = newUnit(g, a.list[v] ?? a.list[0]!, 5, 0); setMax(g, u); u.hp = u.max; g.units = [u]; g.bag = [{ id: 'apple' }, { id: 'oran' }]; if (g.start) g.bag.push({ id: g.start, ...(g.start === 'stone' ? { n: 8 } : {}) }); enterFloor(g, ev); }
  else if (a.k === 'perk') { const p = a.list[v]; if (p) { g.perks.push(p); if (p === 'second') { g.hpUp++; setMax(g, hero(g)); if (g.bag.length < bagSize(g)) g.bag.push({ id: 'revive' }); else drop(g, 'revive', hero(g).x, hero(g).y); } if (p === 'traps') g.traps.forEach(t => { t.seen = true; }); if (p === 'stairs' && g.stairs) reveal(g, (x, y) => near({ x, y }, { x: g.stairs![0], y: g.stairs![1] }) <= 1); ev.push({ k: 'say', t: `「${PERKS[p]!.ko}」의 힘을 얻었다!`, hot: true }); } }
  else if (a.k === 'learn') { const u = g.units.find(x => x.id === a.unit); if (u && v >= 0 && u.moves[v]) { const old = u.moves[v]!.id; u.moves[v] = { id: a.move, pp: dmove(a.move)!.pp }; ev.push({ k: 'say', t: `${eun(nameOf(u))} ${eul(koMove(old))} 잊고 ${eul(koMove(a.move))} 배웠다!` }); } }
  else if (a.k === 'join') { if (v === 0 && party(g).length <= ALLIES) { const u: Unit = { ...a.unit, id: g.id++, moves: a.unit.moves.map(m => ({ ...m, pp: dmove(m.id)?.pp ?? 10 })) }, c = unitAt(g, u.x, u.y) || !canStand(g, u, u.x, u.y) ? beside(g, u, hero(g).x, hero(g).y) : [u.x, u.y]; if (c) { [u.x, u.y] = c as [number, number]; setMax(g, u); g.units.push(u); g.joined.push(baseOf(u.sp)); ev.push({ k: 'spawn', id: u.id }, { k: 'say', t: `${iga(nameOf(u))} 동료가 되었다!`, hot: true }); } } }
  else if (a.k === 'leave') { if (v === 0) ev.push(...act(g, { k: 'pay' })); else if (v === 1) rob(g, ev, '값을 치르지 않고 나왔다!'); }
  return ev;
}
/** One turn. An action that can't be done changes nothing and returns []. */
export function act(g: Dungeon, a: Action): DEvent[] {
  const ev: DEvent[] = []; if (g.over || g.asks.length) return ev;
  const h = hero(g), floor = g.floor;
  // things done without a turn
  if (a.k === 'pay') { const n = debt(g); if (!n || g.money < n) return n ? [{ k: 'say', t: `코인이 모자라요. (${n}코인)` }] : ev; g.money -= n; g.bag.forEach(b => delete b.price); return [{ k: 'take', item: 'coin' }, { k: 'say', t: `${n}코인을 치렀다. 「고맙습니다!」` }]; }
  if (a.k === 'sell') { const b = g.bag[a.i]; if (!b || !inShop(g) || b.price) return ev; const n = sellPrice(b); g.money += n; g.bag.splice(a.i, 1); return [{ k: 'take', item: 'coin' }, { k: 'say', t: `${eul(itemName(b.id, b.n))} ${n}코인에 팔았다.` }]; }
  if (a.k === 'take') { pickUp(g, ev, true); return ev; }
  if (a.k === 'part') { const u = party(g).find(x => x.id === a.unit && x.id !== 1); if (!u) return ev; g.units = g.units.filter(x => x !== u); if (u.item) drop(g, u.item, u.x, u.y); return [{ k: 'ko', id: u.id }, { k: 'say', t: `${gwaKo(nameOf(u))} 헤어졌다.` }]; }
  if (a.k === 'strip') { const u = party(g).find(x => x.id === a.to); if (!u?.item || g.bag.length >= bagSize(g)) return ev; g.bag.push({ id: u.item }); delete u.item; return [{ k: 'say', t: `${nameOf(u)}의 도구를 가방에 넣었다.` }]; }
  if (a.k === 'give') { const b = g.bag[a.i], u = party(g).find(x => x.id === a.to); if (!b || !u || b.price || ITEMS[b.id]?.kind !== 'held') return ev; g.bag.splice(a.i, 1); if (u.item) g.bag.push({ id: u.item }); u.item = b.id; return [{ k: 'say', t: `${nameOf(u)}에게 ${eul(itemName(b.id))} 지니게 했다.` }]; }
  const can = ready(g, h, ev); // asleep or bound: the turn goes by whatever was pressed
  if (can === 'no') { if (h.c.slp || h.c.bind) ev.push({ k: 'say', t: h.c.slp ? `${eun(nameOf(h))} 쿨쿨 자고 있다.` : `${eun(nameOf(h))} 움직일 수 없다.` }); }
  else {
    const dir = can === 'lost' ? int(g, 0, 7) : 'dir' in a && a.dir !== undefined ? a.dir : h.dir;
    if (a.k === 'move') {
      const x = h.x + DIRS[dir]![0], y = h.y + DIRS[dir]![1], o = unitAt(g, x, y);
      if (can !== 'lost' && (!canStep(g, h, dir) || (o && o.side !== 0))) { h.dir = dir; return []; }
      if (canStep(g, h, dir) && !(o && o.side !== 0)) {
        if (can !== 'lost' && inShop(g) && debt(g) > 0 && roomOf(g, x, y) !== g.shop!.room) { h.dir = dir; g.asks.push({ k: 'leave' }); return []; }
        const was = roomOf(g, h.x, h.y); if (o) { o.x = h.x; o.y = h.y; }
        h.x = x; h.y = y; h.dir = dir; ev.push({ k: 'move', id: 1, x, y, dir }); if (o) ev.push({ k: 'move', id: o.id, x: o.x, y: o.y, dir: (dir + 4) % 8 });
        explore(g); pickUp(g, ev);
        const now = roomOf(g, x, y);
        if (g.house && !g.house.sprung && now === g.house.room) { g.house.sprung = true; ev.push({ k: 'house' }, { k: 'say', t: '몬스터하우스다!', hot: true }); for (let n = int(g, 5, 7) + Math.floor(g.floor / 10); n > 0; n--) { const u = wild(g), c = freeCell(g, u, (p, q) => roomOf(g, p, q) === now && near(h, { x: p, y: q }) > 1); if (c) { [u.x, u.y] = c; u.nap = rand(g) < 0.35; g.units.push(u); ev.push({ k: 'spawn', id: u.id }); } } }
        if (g.shop && !g.shop.angry && now === g.shop.room && was !== now) ev.push({ k: 'say', t: '「어서 오세요! 켈리몬 상점입니다. 천천히 둘러보세요!」' });
        springTrap(g, ev); if (g.floor !== floor || g.over) return ev;
      }
    } else if (a.k === 'hit') strike(g, h, BLOW, dir, ev);
    else if (a.k === 'use') { const s = h.moves[a.slot]; if (!s) return []; if (s.pp <= 0) return [{ k: 'say', t: `${koMove(s.id)}: PP가 없다!` }]; useMove(g, h, a.slot, dir, ev); }
    else if (a.k === 'item') { if (!useItem(g, a.i, a.to ?? 1, ev)) return []; if (g.floor !== floor) return ev; }
    else if (a.k === 'throw') {
      const b = g.bag[a.i]; if (!b || b.price) return []; const t = throwLine(g, dir), id = b.id; takeOne(g, a.i); h.dir = dir; ev.push({ k: 'throw', from: [h.x, h.y], to: [t.x, t.y], item: id });
      if (t.hit) { const x = has(g, 'throw') ? 2 : 1; if (id === 'stone') hurt(g, t.hit, Math.round((7 + h.lv * 0.85) * x), ev, h, { type: 'Rock' }); else if (id === 'blastseed') hurt(g, t.hit, Math.round((20 + h.lv * 2) * x), ev, h, { type: 'Fire' }); else if (id === 'sleepseed') { delete t.hit.nap; afflict(g, t.hit, 'slp', int(g, 7, 10), ev); } else if (id === 'warpseed') warp(g, t.hit, ev); else { hurt(g, t.hit, 2 * x, ev, h); drop(g, id, t.x, t.y, 1); } }
      else drop(g, id, t.x, t.y, 1);
    } else if (a.k === 'drop') { const b = g.bag[a.i]; if (!b || g.items.some(i => i.x === h.x && i.y === h.y)) return []; g.bag.splice(a.i, 1); g.items.push({ x: h.x, y: h.y, id: b.id, ...(b.n ? { n: b.n } : {}), ...(b.price ? { price: b.price } : {}) }); ev.push({ k: 'say', t: `${eul(itemName(b.id, b.n))} 내려놓았다.` }); }
    else if (a.k === 'stairs') { if (!g.stairs || g.stairs[0] !== h.x || g.stairs[1] !== h.y) return []; nextFloor(g, ev); return ev; }
  }
  if (g.over) return ev;
  const again = (h.c.fast && g.turn % 2 === 0) || (h.ab === 'speedboost' && rand(g) < 0.12) || (h.item === 'quickclaw' && (a.k === 'hit' || a.k === 'use') && rand(g) < 0.15);
  g.turn++; if (!again) others(g, ev);
  endTurn(g, ev);
  return ev;
}
const gwaKo = (w: string) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && (c - 0xac00) % 28 ? '과' : '와'); };
function others(g: Dungeon, ev: DEvent[]) {
  for (const u of [...party(g).filter(u => u.id !== 1), ...g.units.filter(u => u.side !== 0)]) { if (g.over) return; if (!g.units.includes(u)) continue; turnOf(g, u, ev); if (g.units.includes(u) && (u.c.fast || (u.ab === 'speedboost' && rand(g) < 0.12) || (u.boss && g.floor === FLOORS && rand(g) < 0.12))) turnOf(g, u, ev); }
}
function endTurn(g: Dungeon, ev: DEvent[]) {
  if (g.over) return; g.floorTurn++;
  const h = hero(g), rate = has(g, 'belly') ? 0.05 : 0.1, was = g.belly; g.belly = Math.max(0, Math.round((g.belly - rate) * 100) / 100);
  if (was > 20 && g.belly <= 20) ev.push({ k: 'say', t: '배가 고파졌다…', hot: true }); if (was > 0 && g.belly <= 0) ev.push({ k: 'say', t: '배가 고파 쓰러질 것 같다! 무언가 먹어야 한다!', hot: true });
  for (const u of [...g.units]) {
    if (u.hp <= 0) continue; const starve = u.id === 1 && g.belly <= 0;
    for (const k of Object.keys(u.c) as Cond[]) { if (k === 'fast' && u.c[k] === 99) continue; if (--u.c[k]! <= 0) { delete u.c[k]; if (u.side === 0 || near(u, h) <= 6) ev.push({ k: 'cond', id: u.id, c: `-${k}` }); } }
    if ((u.ab === 'shedskin' || u.ab === 'naturalcure') && rand(g) < 0.12) for (const k of ['slp', 'par', 'brn', 'psn'] as Cond[]) delete u.c[k];
    if ((u.c.psn || u.c.brn) && g.turn % 4 === 0) { hurt(g, u, Math.max(1, Math.round(u.max / (u.boss ? 60 : 22))), ev, u.side === 0 ? undefined : h, { type: u.c.psn ? 'Poison' : 'Fire', why: u.c.psn ? '독이 퍼져 쓰러졌다' : '화상으로 쓰러졌다' }); if (g.over) return; if (u.hp <= 0) continue; }
    if (starve) { hurt(g, u, 1, ev, undefined, { why: '배가 고파 쓰러졌다' }); if (g.over) return; }
    else if (u.hp < u.max && !u.c.psn && !u.boss && u.side !== 2) { u.frac = (u.frac ?? 0) + (u.max / (u.side === 0 ? 75 : 140)) * (u.item === 'leftovers' ? 2 : 1) * (u.side === 0 && has(g, 'regen') ? 2 : 1); const n = Math.floor(u.frac); if (n) { u.frac -= n; u.hp = Math.min(u.max, u.hp + n); } }
  }
  if (!BOSSES[g.floor] && g.floorTurn % (g.floorTurn > 900 ? 12 : 42) === 0 && g.units.filter(u => u.side === 1).length < 14) { const u = wild(g), c = freeCell(g, u, (x, y) => near(h, { x, y }) > 8 && !sees(g, h, x, y) && !(g.shop && roomOf(g, x, y) === g.shop.room)); if (c) { [u.x, u.y] = c; g.units.push(u); } }
  if (g.shop?.angry && g.floorTurn % 25 === 0 && g.units.filter(u => u.side === 2).length < 5) { const u = newUnit(g, SHOPKEEPER, 34 + g.floor, 2), c = freeCell(g, u, (x, y) => near(h, { x, y }) > 6); if (c) { [u.x, u.y] = c; g.units.push(u); } }
}

// ---------------- records, pay, a kept run ----------------
export interface DungeonSave { best?: number; clears?: number; runs?: number; heroes?: string[]; start?: string }
export const BOSS_PAY: Record<number, number> = { 10: 600, 20: 1000, 30: 1800 };
/** TP for a floor left behind (paid as the next one is entered, the last one at the end). */
export const floorPay = (f: number) => 60 + 9 * f + (BOSS_PAY[f] ?? 0);
export const clearedFloors = (g: Dungeon) => (g.over === 'win' ? FLOORS : Math.max(0, g.floor - 1));
/** What is owed for floors cleared and not paid yet; marks them paid. */
export function settleFloors(g: Dungeon): number { let n = 0; while (g.paid < clearedFloors(g)) n += floorPay(++g.paid); return n; }
export function noteDungeon(meta: Meta, g: Dungeon): void {
  const s = (meta.dungeon ??= {}); s.best = Math.max(s.best ?? 0, clearedFloors(g)); const met = [...new Set([...(s.heroes ?? []), ...g.joined])].filter(x => !FIRST_HEROES.includes(x)); if (met.length !== (s.heroes?.length ?? 0)) s.heroes = met;
}
export function cleanDungeon(v: unknown): Dungeon | null {
  const g = v as Dungeon | null; if (!g || g.v !== 1 || !Array.isArray(g.units) || !Array.isArray(g.bag) || !Array.isArray(g.asks) || !Array.isArray(g.items) || !Array.isArray(g.traps) || !Array.isArray(g.perks) || !Array.isArray(g.rooms) || g.over) return null;
  if (g.asks[0]?.k === 'hero') return g.asks[0].list.every(drawn) ? g : null;
  if (g.cells.length !== H || g.cells.some(c => c.length !== W) || !hero(g) || !g.units.every(u => drawn(u.sp) && u.moves.every(m => dmove(m.id)))) return null;
  if (!g.bag.every(b => (isTm(b.id) ? dmove(b.id.slice(3)) : ITEMS[b.id])) || !g.perks.every(p => PERKS[p]) || ![g.rng, g.floor, g.belly, g.money].every(Number.isFinite)) return null;
  return g;
}
export const moveNote = (m: DMove) => `${koType(m.type)} · ${m.status ? '변화' : `${m.phys ? '물리' : '특수'} ${Math.round(m.bp * (m.hits > 1 ? m.hits * 0.85 : 1))}`}`;
export { inRoom, koAbility };
