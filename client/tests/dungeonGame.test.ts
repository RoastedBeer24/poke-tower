import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { koAbility, koItem, koMove, koSpecies, species } from '../src/game/dex';
import { ABILITY, act, answer, bestAttack, canStep, cleanDungeon, clearedFloors, DIRS, distances, floorPay, hero, heroPool, newDungeon, noteDungeon, party, pathTo, settleFloors, targets, unitAt, useBlock, wall, type Action, type Dungeon } from '../src/game/games/dungeon/engine';
import { BOSSES, dmove, FIRST_HEROES, FLOORS, ITEMS, nextStage, PERKS, PICS, STARTS, TMS, ZONES, drawn, baseOf } from '../src/game/games/dungeon/data';
import { H, inRoom, makeFloor, W } from '../src/game/games/dungeon/floor';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

/** A player: explores, picks things up, fights with its best move, eats and heals. `care` = how well (1 = sensible, 0 = rushes down). */
export function botAct(g: Dungeon, care = 1): Action {
  const h = hero(g), near = (u: { x: number; y: number }) => Math.max(Math.abs(u.x - h.x), Math.abs(u.y - h.y)), has = (id: string) => g.bag.findIndex(b => b.id === id && !b.price);
  const foes = g.units.filter(u => u.side === 1 && (near(u) <= 6)), awake = foes.filter(u => !u.nap), room = foes.filter(u => near(u) <= 5).length;
  if (g.belly < 25) { const i = has('apple') >= 0 ? has('apple') : has('bigapple'); if (i >= 0) return { k: 'item', i }; }
  if (h.hp < h.max * (care ? 0.42 : 0.2) && awake.length) { for (const id of ['oran', 'sitrus']) if (has(id) >= 0) return { k: 'item', i: has(id) }; }
  if (care && (room >= 3 || awake.some(u => u.boss))) for (const id of ['blastorb', 'sleeporb', 'bindorb']) if (has(id) >= 0) return { k: 'item', i: has(id) };
  for (let i = 0; i < g.bag.length; i++) { const b = g.bag[i]!; if (ITEMS[b.id]?.kind === 'held') { const u = party(g).find(x => !x.item); if (u) return { k: 'give', i, to: u.id }; } if (b.id.startsWith('tm:') && !useBlock(g, i, 1) && dmove(b.id.slice(3))!.bp >= 60 && care) { const m = dmove(b.id.slice(3))!; if (h.moves.every(x => x.id !== m.id)) return { k: 'item', i }; } }
  if (h.moves.reduce((a, m) => a + m.pp, 0) < 8 && has('leppa') >= 0) return { k: 'item', i: has('leppa') };
  const a = bestAttack(g, h); if (a && foes.some(u => near(u) <= (care ? 8 : 1)) && !(a[0] >= 0 && dmove(h.moves[a[0]]!.id)!.status && a[2] < 1)) return a[0] < 0 ? { k: 'hit', dir: a[1] } : { k: 'use', slot: a[0], dir: a[1] };
  if (care && awake.some(u => near(u) <= 8)) { const i = g.bag.findIndex(b => b.id === 'stone' || b.id === 'blastseed' || b.id === 'sleepseed'); const u = awake.find(q => { const dx = Math.abs(q.x - h.x), dy = Math.abs(q.y - h.y); return (!dx || !dy || dx === dy) && near(q) > 1; }); if (i >= 0 && u && !g.bag[i]!.price) { const dir = DIRS.findIndex(d => d[0] === Math.sign(u.x - h.x) && d[1] === Math.sign(u.y - h.y)); if (targets(g, h, { ...dmove('thunderbolt')!, reach: 'line', len: 10 }, dir).hit.includes(u)) return { k: 'throw', i, dir }; } }
  if (g.shop && !g.shop.angry) { const owe = g.bag.reduce((p, b) => p + (b.price ?? 0), 0); if (owe) return { k: 'pay' }; const it = g.items.find(i => i.x === h.x && i.y === h.y && i.price); if (it && it.price! <= g.money && g.bag.length < 19 && care) return { k: 'take' }; }
  if (awake.some(u => near(u) <= 2) && g.floorTurn % 10) return { k: 'wait' };
  if (care && !awake.length && h.hp < h.max * 0.5 && g.belly > 40) return { k: 'wait' };
  if (g.stairs && g.stairs[0] === h.x && g.stairs[1] === h.y) return { k: 'stairs' };
  const d = distances(g, h, h.x, h.y), known = (x: number, y: number) => g.seen[y]![x] === '1', best = { n: 999, x: 0, y: 0 };
  const go = (x: number, y: number) => { const n = d[y * W + x]!; if (n > 0 && n < best.n && !g.traps.some(t => t.seen && t.x === x && t.y === y)) Object.assign(best, { n, x, y }); };
  if (g.bag.length < 19) for (const i of g.items) if ((!i.price || (i.price <= g.money && ['revive', 'sitrus', 'oran', 'apple', 'leftovers', 'assaultvest', 'blastorb', 'sleeporb'].includes(i.id))) && known(i.x, i.y)) go(i.x, i.y);
  const stairs = g.stairs && (known(...g.stairs) || g.floorTurn > 500) ? g.stairs : null; if (g.floorTurn > 500) best.n = 999;
  if (best.n === 999 && (!stairs || (care && g.floorTurn < 350 && g.belly > 30))) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (known(x, y) && !wall(g, x, y) && DIRS.some(([a, b]) => !known(x + a, y + b))) go(x, y);
  if (best.n === 999 && stairs) go(...stairs);
  if (best.n === 999) { const foe = g.units.filter(u => u.side === 1).sort((p, q) => near(p) - near(q))[0]; if (foe) for (const [a, b] of DIRS) go(foe.x + a, foe.y + b); }
  if (best.n === 999) for (let k = 0; k < 40; k++) go(Math.floor((g.turn * 7 + k * 13) % W), Math.floor((g.turn * 3 + k * 5) % H));
  if (g.floorTurn > 1500) throw new Error(`bot lost: seed ${g.seed} floor ${g.floor} at ${h.x},${h.y} to ${best.x},${best.y} ${best.n} stairs ${g.stairs} pp ${h.moves.map(m => m.pp)} near ${g.units.filter(u => near(u) < 3).map(u => `${u.sp}/${u.side}/${u.x},${u.y}/${u.hp}/${u.nap}`)} ${g.cells.slice(h.y - 2, h.y + 3).map(r => r.slice(h.x - 3, h.x + 4)).join('|')}`);
  const path = pathTo(g, best.x, best.y); if (path.length && g.floorTurn <= 500) return { k: 'move', dir: path[0]! };
  // over ground it has not seen the way of: any step that brings it nearer
  const back = distances(g, h, best.x, best.y), k = DIRS.map((v, q) => [canStep(g, h, q) && unitAt(g, h.x + v[0], h.y + v[1])?.side !== 2 ? back[(h.y + v[1]) * W + h.x + v[0]]! : 999, q] as const).sort((p, q) => p[0] - q[0])[0]!;
  return { k: 'move', dir: k[1] };
}
export function botAnswer(g: Dungeon, seed: number): number {
  const a = g.asks[0]!; if (a.k === 'hero') return seed % a.list.length; if (a.k === 'perk') { const w = ['armor', 'power', 'type', 'bond', 'second', 'floor', 'kill', 'regen', 'exp', 'first', 'crit']; const i = a.list.map(p => w.indexOf(p)).map((n, k) => [n < 0 ? 99 : n, k]).sort((p, q) => p[0]! - q[0]!)[0]!; return i[1]!; }
  if (a.k === 'learn') { const h = hero(g), v = (id: string) => { const m = dmove(id)!; return m.status ? 25 : m.bp * (species(h.sp).types.includes(m.type as never) ? 1.5 : 1) * (species(h.sp).baseStats[m.phys ? 'atk' : 'spa'] / 80); }, l = h.moves.map((m, i) => [v(m.id), i]).sort((p, q) => p[0]! - q[0]!)[0]!; return v(a.move) > l[0]! ? l[1]! : -1; }
  return 0;
}
export function play(seed: number, care = 1, watch?: (g: Dungeon) => void): Dungeon {
  let g = newDungeon(seed), last = '', same = 0;
  for (let i = 0; i < 40000 && !g.over; i++) {
    if (g.asks.length) { answer(g, botAnswer(g, seed)); continue; }
    const a = botAct(g, care), ev = act(g, a); if (!ev.length && !g.asks.length) act(g, { k: 'wait' });
    const at = `${hero(g)?.x},${hero(g)?.y},${g.floor}`; same = at === last ? same + 1 : 0; last = at; if (same > 400) { act(g, { k: 'move', dir: i % 8 }); }
    watch?.(g);
  }
  return g;
}

describe('불가사의 던전', () => {
  it('has pictures, names and rules for everything in it', () => {
    const all = [...FIRST_HEROES, ...ZONES.flatMap(z => z.mons.map(m => m[0])), ...Object.values(BOSSES).flatMap(b => [b.sp, ...b.with]), 'kecleon'];
    for (const s of all) { expect(drawn(s), s).toBe(true); expect(koSpecies(s)).toMatch(/[가-힣]/); expect(existsSync(`public/dungeon/mons/${species(s).num}.png`)).toBe(true); expect(PICS.portraits).toContain(species(s).num); }
    for (const z of ZONES) { expect(PICS.tiles.sets[z.tiles]).toBeTruthy(); expect(existsSync(`public/dungeon/tiles/${z.tiles}.png`)).toBe(true); }
    expect(ZONES.map(z => z.from)).toEqual([1, 6, 11, 16, 21, 26]); expect(ZONES[5]!.to).toBe(FLOORS);
    for (const m of TMS) { expect(dmove(m), m).toBeTruthy(); expect(koMove(m)).toMatch(/[가-힣]/); }
    for (const a of Object.keys(ABILITY)) expect(koAbility(a), a).toMatch(/[가-힣]/);
    for (const [k, i] of Object.entries(ITEMS)) if (i.kind === 'held') expect(koItem(k)).toBe(i.ko);
    for (const s of STARTS) expect(ITEMS[s.id]).toBeTruthy();
    for (const h of FIRST_HEROES) { const a = nextStage(h)!, b = nextStage(a[0])!; expect(a[1]).toBeLessThan(b[1]); expect(b[1]).toBeLessThanOrEqual(26); expect(nextStage(b[0])).toBeNull(); expect(baseOf(b[0])).toBe(h); }
    expect(Object.keys(PERKS).length).toBeGreaterThanOrEqual(20);
  });
  it('makes floors whose every cell can be reached, stairs away from the start', () => {
    let shops = 0, houses = 0;
    for (let i = 0; i < 400; i++) {
      const r = new Rng(i * 977 + 5), f = 1 + (i % 29), p = makeFloor(BOSSES[f] ? f + 1 : f, () => r.next()), g = { cells: p.cells, rooms: p.rooms } as Dungeon, u = { sp: 'charmander', ab: 'blaze', x: p.start[0], y: p.start[1] } as never, d = distances(g, u, ...p.start);
      p.cells.forEach((row, y) => row.split('').forEach((c, x) => { if (c === '.' || c === ',') expect(d[y * W + x], `${i}: ${x},${y}`).toBeGreaterThanOrEqual(0); if (x === 0 || y === 0 || x === W - 1 || y === H - 1) expect(c).toBe('#'); }));
      expect(d[p.stairs![1] * W + p.stairs![0]]).toBeGreaterThan(3); if (p.shop !== undefined) { shops++; expect(inRoom(p.rooms[p.shop]!, ...p.stairs!)).toBe(false); } if (p.house !== undefined) houses++;
    }
    expect(shops).toBeGreaterThan(30); expect(houses).toBeGreaterThan(20);
  });
  it('plays the same from the same presses, also through a save in the middle', () => {
    // the same presses on a run never saved and on one saved and loaded every 5 turns: every bit of the state stays the same
    const a = newDungeon(13); let b = cleanDungeon(JSON.parse(JSON.stringify(a)))!;
    const press = (g: Dungeon) => { if (g.asks.length) { answer(g, botAnswer(g, 13)); return; } if (!act(g, botAct(g)).length && !g.asks.length) act(g, { k: 'wait' }); };
    for (let i = 0; i < 2500 && !a.over; i++) { press(a); press(b); if (i % 5 === 0 && !b.over) b = cleanDungeon(JSON.parse(JSON.stringify(b)))!; if (i % 20 === 0) expect(JSON.stringify(b), `step ${i}`).toBe(JSON.stringify(a)); }
    expect(a.floor).toBeGreaterThan(5); expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  it('never puts two on one cell or anyone in the rock, whatever happens', () => {
    for (let s = 1; s <= 6; s++) play(s * 31, s % 2, g => {
      const seen = new Set<string>(); for (const u of g.units) { const k = `${u.x},${u.y}`; expect(seen.has(k), `${s} f${g.floor} t${g.turn} ${k}`).toBe(false); seen.add(k); expect(wall(g, u.x, u.y)).toBe(false); if (!g.over) expect(u.hp).toBeGreaterThan(0); expect(u.hp).toBeLessThanOrEqual(u.max); expect(Number.isInteger(u.hp)).toBe(true); expect(u.moves.length).toBeLessThanOrEqual(4); }
      expect(party(g).length).toBeLessThanOrEqual(4); expect(g.belly).toBeGreaterThanOrEqual(0);
    });
  });
  it('pays each floor once and keeps only records and heroes', () => {
    const g = newDungeon(3), meta = {} as Meta; g.asks = []; g.floor = 4; expect(settleFloors(g)).toBe(floorPay(1) + floorPay(2) + floorPay(3)); expect(settleFloors(g)).toBe(0);
    g.joined = ['shinx', 'bulbasaur', 'shinx']; noteDungeon(meta, g); expect(meta.dungeon).toEqual({ best: 3, heroes: ['shinx'] }); expect(heroPool(meta)).toContain('shinx'); g.over = 'win'; expect(clearedFloors(g)).toBe(FLOORS);
  });
});

describe.runIf(process.env.DUNBAL)('balance', () => {
  it('runs', () => {
    const N = +(process.env.N ?? 24), care = process.env.RUSH ? 0 : 1, l = Array.from({ length: N }, (_, i) => { const lv: number[] = [], turns: number[] = []; let f = 0, t0 = 0; const g = play(1000 + +(process.env.OFF ?? 0) + i * 17, care, q => { if (q.floor !== f) { turns.push(q.turn - t0); t0 = q.turn; f = q.floor; if ([5, 10, 15, 20, 25, 30].includes(f)) lv.push(hero(q).lv); } }); return { g, lv, turns }; });
    console.log(l.map(({ g, lv }) => `${g.over || 'stuck'} f${g.floor} ${hero(g).sp} lv${hero(g).lv} t${g.turn} ko${g.kos} ally${party(g).length - 1}/${g.joined.length} $${g.money} bag${g.bag.length} ${g.why ?? ''} [${lv}]`).join('\n'));
    const fl = l.map(x => clearedFloors(x.g)).sort((a, b) => a - b); console.log('win', l.filter(x => x.g.over === 'win').length / N, 'median floor', fl[N >> 1], 'turns/floor', (l.reduce((a, x) => a + x.g.turn, 0) / l.reduce((a, x) => a + x.g.floor, 0)).toFixed(0), 'TP', (l.reduce((a, x) => a + Array.from({ length: clearedFloors(x.g) }, (_, i) => floorPay(i + 1)).reduce((p, q) => p + q, 0), 0) / N).toFixed(0));
    const at: Record<number, number> = {}; for (const f of fl) at[f + 1] = (at[f + 1] ?? 0) + 1; console.log(JSON.stringify(at));
  }, 200000);
});
