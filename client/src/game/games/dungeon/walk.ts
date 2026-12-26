// 불가사의 던전: walking by itself (no rules of its own): looking round the floor, running along a corridor, the best way to face.
import { ITEMS } from './data';
import { bagSize, BLOW, canStep, DIRS, dirTo, distances, hero, roomOf, sees, targets, unitAt, wall, type Action, type Dungeon, type Unit } from './engine';
import { H, W } from './floor';
import { dmove } from './data';

const near = (a: Unit, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Wild ones (awake) the hero can see right now. */
export const foesSeen = (g: Dungeon): Unit[] => { const h = hero(g); return g.units.filter(u => (u.side === 1 || (u.side === 2 && !!g.shop?.angry)) && !u.nap && sees(g, h, u.x, u.y)); };
/** One step toward a cell over ground the hero knows, round everybody standing about (partners are walked through). */
export function stepNear(g: Dungeon, x: number, y: number): number | null {
  const h = hero(g), back = distances(g, h, x, y); let best: number | null = null, v = back[h.y * W + h.x]!; if (v < 0) v = 999;
  for (const k of [0, 2, 4, 6, 1, 3, 5, 7]) { const a = h.x + DIRS[k]![0], b = h.y + DIRS[k]![1], n = canStep(g, h, k) ? back[b * W + a]! : -1; if (n < 0 || n >= v) continue; const u = unitAt(g, a, b); if (u && u.side !== 0) continue; if (n && g.traps.some(t => t.seen && t.x === a && t.y === b)) continue; v = n; best = k; }
  return best;
}
/** Where looking round goes next: the nearest thing lying about, else the nearest edge of what is known, else the stairs. */
export function exploreGoal(g: Dungeon): { x: number; y: number; stairs?: boolean } | null {
  const h = hero(g), d = distances(g, h, h.x, h.y), known = (x: number, y: number) => g.seen[y]?.[x] === '1'; let n = 999, out: { x: number; y: number; stairs?: boolean } | null = null;
  const go = (x: number, y: number) => { const v = d[y * W + x]!; if (v > 0 && v < n && !g.traps.some(t => t.seen && t.x === x && t.y === y) && !(unitAt(g, x, y)?.side ?? 0)) { n = v; out = { x, y }; } };
  for (const i of g.items) if (!i.price && known(i.x, i.y) && (i.id === 'coin' || g.bag.length < bagSize(g))) go(i.x, i.y);
  if (out) return out;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (known(x, y) && !wall(g, x, y) && g.cells[y]![x] !== '~' && DIRS.some(([a, b]) => !known(x + a, y + b))) go(x, y);
  if (out) return out;
  return g.stairs && known(...g.stairs) && !(g.stairs[0] === h.x && g.stairs[1] === h.y) ? { x: g.stairs[0], y: g.stairs[1], stairs: true } : null;
}
/** Running: straight on through a room, round the bends of a corridor, stopping where there is something to decide. */
export function runDir(g: Dungeon, dir: number, first: boolean): number | null {
  const h = hero(g), ok = (k: number) => { const u = unitAt(g, h.x + DIRS[k]![0], h.y + DIRS[k]![1]); return canStep(g, h, k) && !(u && u.side !== 0) && !g.traps.some(t => t.seen && t.x === h.x + DIRS[k]![0] && t.y === h.y + DIRS[k]![1]); };
  if (first) return ok(dir) ? dir : null;
  if (roomOf(g, h.x, h.y) >= 0) { // a room: stop beside its ways out, on its rim, next to things
    if (!ok(dir) || g.items.some(i => near(h, i) <= 1) || (g.stairs && near(h, { x: g.stairs[0], y: g.stairs[1] }) <= 1)) return null;
    return [0, 2, 4, 6].some(k => k !== dir && k !== (dir + 4) % 8 && g.cells[h.y + DIRS[k]![1]]?.[h.x + DIRS[k]![0]] === ',') ? null : dir;
  }
  const ways = [0, 2, 4, 6].filter(k => k !== (dir + 4) % 8 && ok(k)); return ways.length === 1 ? ways[0]! : null;
}
/** Which way to face for a move (slot, -1 = the plain blow): on the way it is facing if that strikes somebody, else the nearest one it can reach. */
export function aim(g: Dungeon, slot: number, at?: Unit): number {
  const h = hero(g), m = slot < 0 ? BLOW : dmove(h.moves[slot]!.id)!, long = g.perks.includes('range') ? 2 : 0; if (m.reach === 'self' || m.reach === 'around' || m.reach === 'room') return h.dir;
  const l = DIRS.map((_, k) => ({ k, u: targets(g, h, m, k, long).hit[0] })).filter(q => q.u && (!at || q.u === at)); if (!l.length) return at ? Math.max(0, dirTo(h.x, h.y, at.x, at.y)) : h.dir;
  return l.find(q => q.k === h.dir && (near(h, q.u!) <= 1 || !l.some(z => near(h, z.u!) <= 1)))?.k ?? l.sort((a, b) => near(h, a.u!) - near(h, b.u!) || a.u!.hp - b.u!.hp)[0]!.k;
}
/** Does that move strike anybody from here (whichever way it turns)? */
export function reaches(g: Dungeon, slot: number, at?: Unit): boolean { const h = hero(g), m = slot < 0 ? BLOW : dmove(h.moves[slot]!.id)!; return targets(g, h, m, aim(g, slot, at), g.perks.includes('range') ? 2 : 0).hit.some(u => !at || u === at); }
export function throwDir(g: Dungeon): number { const h = hero(g), m = { ...BLOW, reach: 'line' as const, len: 10 }, l = DIRS.map((_, k) => ({ k, u: targets(g, h, m, k).hit[0] })).filter(q => q.u); return l.find(q => q.k === h.dir)?.k ?? l.sort((a, b) => near(h, a.u!) - near(h, b.u!))[0]?.k ?? h.dir; }
export const attackWith = (slot: number, dir: number): Action => (slot < 0 ? { k: 'hit', dir } : { k: 'use', slot, dir });
export const thrown = (id: string) => ['stone', 'sleepseed', 'blastseed', 'warpseed'].includes(id) || ITEMS[id]?.kind === 'stone';
