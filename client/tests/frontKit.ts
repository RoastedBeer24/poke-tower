// 전선 tests: a field, teams and a player that only uses what a player can (shared by the front, defense and autobattle tests).
import { MAPS, MONS, SUBS, cellAt, mapH, mapW, place, placeProblem, priceOf, reachCells, routeCells, useSkill, ready, type Battle, type BattleCfg, type Member, type Wave } from '../src/game/games/front';

export const team = (ids: string[], e: 0 | 1 | 2 = 1): Member[] => ids.map(mon => ({ mon, e }));
export const WAVES: Wave[] = [
  { t: 2, sp: 'rattata', n: 6, gap: 1.4, route: 0 }, { t: 12, sp: 'zubat', n: 4, gap: 1.6, route: 0 }, { t: 20, sp: 'geodude', n: 4, gap: 2.2, route: 0 }, { t: 30, sp: 'scraggy', n: 5, gap: 1.8, route: 0 },
  { t: 42, sp: 'houndour', n: 5, gap: 1.5, route: 0 }, { t: 52, sp: 'shuppet', n: 4, gap: 2, route: 0 }, { t: 60, sp: 'tauros', n: 2, gap: 5, route: 0 }, { t: 70, sp: 'raticate', n: 6, gap: 1.2, route: 0 }, { t: 82, sp: 'golem', n: 1, gap: 1, route: 0 },
];
export const cfgOf = (ids: string[], seed = 7, o: Partial<BattleCfg> = {}): BattleCfg => ({ map: MAPS.meadow!, seed, team: team(ids), waves: WAVES, lives: 3, ...o });
/** How good a cell and a facing is for a member: road cells reached, the later on the route the better for those who hold, the earlier for those who shoot. */
export function bestSpot(b: Battle, i: number): { x: number; y: number; dir: number } | null {
  const c = b.bench[i]!, sub = c.sub, road = new Map<number, number>(); let n = 0; for (const r of b.routes) for (const [x, y] of routeCells(r)) road.set(y * b.w + x, n++);
  let best: { x: number; y: number; dir: number } | null = null, top = -1;
  for (let y = 0; y < mapH(b.map); y++) for (let x = 0; x < mapW(b.map); x++) {
    const why = placeProblem(b, i, x, y, true); if (why) continue; const high = cellAt(b.map, x, y).put === 'high';
    for (let dir = 0; dir < 4; dir++) {
      const cells = reachCells(b.map, sub, c.m.e, x, y, dir); let s = 0;
      if (sub.dmg === 'heal' || sub.dmg === 'none') { for (const [cx, cy] of cells) if (b.units.some(u => u.x === cx && u.y === cy)) s += 3; }
      else for (const [cx, cy] of cells) if (road.has(cy * b.w + cx)) s += 1;
      if (!high && sub.block[c.m.e]! > 0) { if (!road.has(y * b.w + x)) continue; s += 2 + (road.get(y * b.w + x)! / n) * 2; }
      if (s > top) { top = s; best = { x, y, dir }; }
    }
  }
  return best;
}
/** A plain player: puts down whoever it can pay for, those who hold first, and fires every 기술 that is full. */
export function bot(b: Battle) {
  if (Math.round(b.t * 30) % 15 === 0) {
    const order = b.bench.map((_, i) => i).filter(i => b.bench[i]!.state === 'ready').sort((p, q) => (SUBS[MONS[b.bench[q]!.m.mon]!.sub]!.block[1]! > 0 ? 1 : 0) - (SUBS[MONS[b.bench[p]!.m.mon]!.sub]!.block[1]! > 0 ? 1 : 0) || priceOf(b, p) - priceOf(b, q));
    for (const i of order) { if (b.cost < priceOf(b, i)) continue; const s = bestSpot(b, i); if (s && place(b, i, s.x, s.y, s.dir)) break; }
  }
  for (const u of b.units) for (const slot of [3, 4] as const) if (ready(u, slot) && b.foes.length) useSkill(b, u.id, slot);
}
