import { describe, expect, it } from 'vitest';
import { bossDone, breakThing, beatShaftBoss, BOTTLE, buyOil, crewOf, descend, floorOf, FLOORS, giveFind, goDown, goUp, isBossFloor, ladderAt, LAMP, lifts, lootOf, oilFor, openCells, powerOf, shaftOf, STRATA, toughness, TRICKS, type Stratum, VEINS, BLOW, bossGifts } from '../src/game/shaft';
import { ORE_VALUE } from '../src/game/forgeBoard';
import { ABILITY_KO_IDS, itemName } from './shaftHelp';
const newMeta = () => ({ tp: 0, storage: { mons: [], capacity: 30 } }) as unknown as Meta;
import { createMon } from '../src/game/mon';
import { compactSave } from '../src/game/saveSize';
import { existsSync, readFileSync } from 'node:fs';
import type { Meta, Mon } from '../src/game/types';

const fresh = (team: Mon[] = [], oil = 5000) => { const m = newMeta() as Meta; m.tp = 100000; m.storage!.mons.push(...team); shaftOf(m).oil = oil; return m; };
const crew = (sps: [string, string?][]) => sps.map(([sp, ab], i) => { const m = createMon(sp, { level: 50 }); m.uid = `u${i}`; if (ab) m.ability = ab; return m; });
const start = (m: Meta, seed = 5, floor = 1) => goDown(m, { floor, team: m.storage!.mons.map(q => q.uid), oil: LAMP, seed, id: 't' });

describe('깊은 갱도', () => {
  it('every floor of many trips: things on open cells, all of them within reach, a ladder under two rocks', () => {
    for (const seed of [1, 7, 99, 12345, 777777]) for (let n = 1; n <= FLOORS; n++) {
      const f = floorOf(seed, n), open = new Set(openCells(f.map).map(([x, y]) => `${x},${y}`)), at = new Set(f.things.map(q => `${q.x},${q.y}`));
      expect(at.size).toBe(f.things.length); expect(open.has(`${f.start.x},${f.start.y}`)).toBe(true);
      for (const q of f.things) { if (q.kind !== 'chest') expect(open.has(`${q.x},${q.y}`), `${f.map} ${q.x},${q.y}`).toBe(true); expect(existsSync(`public/scenes/prefab_${q.look}.bin`), q.look).toBe(true); }
      if (isBossFloor(n)) expect(open.has(`${f.boss![0]},${f.boss![1] + 1}`)).toBe(true); else expect(f.things.filter(q => q.ladder).length).toBe(2);
      if (n % 10 !== 1 && !isBossFloor(n)) expect(f.map).not.toBe(floorOf(seed, n - 1).map);
      // one can always break one's way through: what stands beside a cell one has reached can be broken, and then it is walked over
      const seen = new Set([`${f.start.x},${f.start.y}`]), q = [[f.start.x, f.start.y]]; while (q.length) { const [x, y] = q.pop()!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x! + a!},${y! + b!}`; if (open.has(k) && !seen.has(k)) { seen.add(k); q.push([x! + a!, y! + b!]); } } }
      for (const t of f.things) if (t.kind !== 'chest') expect(seen.has(`${t.x},${t.y}`), `${f.map} ${t.x},${t.y}`).toBe(true); expect(seen.size).toBeGreaterThan(140);
    }
  });
  it('all 28 maps are drawn, plain and HD', () => { for (let t = 1; t <= 4; t++) for (let m = 0; m < 7; m++) { for (const p of [`public/scenes/asdal_shaft_${t}${m}.bin`, `public/scenes/hd/asdal_shaft_${t}${m}_2.bin`, `public/region/asdal/shaft_${t}${m}.json`]) expect(existsSync(p), p).toBe(true); const J = JSON.parse(readFileSync(`public/region/asdal/shaft_${t}${m}.json`, 'utf8')); expect(J.scene).toBeTruthy(); } });
  it('a trip: oil goes into the lamp, nothing found is lost, what is left goes back', () => {
    const m = fresh(crew([['Garchomp'], ['Raichu'], ['Steelix']])), s = shaftOf(m); expect(start(m)).toBeNull(); expect(s.oil).toBe(5000 - LAMP); expect(start(m)).toBe('run');
    const f = floorOf(5, 1), before = JSON.stringify(s.run); expect(descend(m)).toBeNull(); expect(JSON.stringify(s.run)).toBe(before);
    for (const q of f.things) if (q.kind !== 'chest' && s.run!.lamp > 100) breakThing(m, q.i); expect(breakThing(m, f.things[0]!.i)).toBeNull();
    const got = Object.values(s.run!.got).reduce((a, b) => a! + b!, 0)!; expect(got).toBeGreaterThan(1); expect(Object.values(m.works!.forge!.ore).reduce((a, b) => a! + b!, 0)).toBe(got); const left = s.run!.lamp; goUp(m); expect(s.run).toBeNull(); expect(s.oil).toBe(5000 - LAMP + left);
  });
  it('the ladder leads down; lifts every five floors; an 우두머리 shuts the way until it is beaten once', () => {
    const m = fresh(); start(m); const s = shaftOf(m);
    for (let n = 1; n < 10; n++) { s.run!.lamp = LAMP; const f = floorOf(5, n), l = f.things.find(q => q.ladder)!; expect(ladderAt(f, s.run!.broken)).toBeNull(); breakThing(m, l.i); expect(ladderAt(f, s.run!.broken)).toEqual([l.x, l.y]); expect(descend(m)!.floor).toBe(n + 1); }
    expect(lifts(s)).toEqual([1, 5, 10]); s.run!.lamp = 100; expect(descend(m)).toBeNull(); const tp = m.tp!; expect(beatShaftBoss(m, 1)).toEqual(bossGifts(1)); expect(m.tp).toBeGreaterThan(tp); expect(beatShaftBoss(m, 1)).toBeNull(); expect(bossDone(s, 10)).toBe(true); expect(descend(m)!.floor).toBe(11); expect(s.deep).toBe(11);
  });
  it('what comes along helps: types do the work, abilities have their trick', () => {
    const none = crewOf([]), m = fresh(), f = floorOf(5, 1), rock = f.things.find(q => q.kind === 'rock')!, c = crewOf(crew([['Garchomp', 'Rough Skin'], ['Raichu', 'Lightning Rod'], ['Skarmory', 'Sturdy']]));
    expect(powerOf(m, c)).toBeGreaterThan(powerOf(m, none)); expect(oilFor(m, c, f, rock)).toBeLessThan(oilFor(m, none, f, rock)); expect(c.jobs.fly).toBe(1); expect(c.tricks.stand).toBeTruthy(); expect(crewOf(crew([['Lanturn', 'Illuminate']])).tricks.glow).toBeTruthy();
    const w = fresh(crew([['Skarmory', 'Sturdy']])); start(w); shaftOf(w).run!.lamp = 3; const b = breakThing(w, rock.i)!; expect(b.stood).toBeTruthy(); expect(b.out).toBe(false); shaftOf(w).run!.lamp = 3; expect(breakThing(w, f.things.find(q => q.i !== rock.i && q.kind === 'rock')!.i)!.out).toBe(true);
    for (const k of Object.values(TRICKS)) for (const a of k.abilities) expect(ABILITY_KO_IDS(a), a).toBeTruthy();
  });
  it('finds: every kind has a place to go, the same after a reload', () => {
    const c = crewOf([]); for (let n = 1; n <= FLOORS; n++) { const f = floorOf(31, n); for (const q of f.things) { const a = lootOf(31, f, q, c); expect(lootOf(31, f, q, c)).toEqual(a); for (const g of a) { if (g.find.startsWith('item:')) expect(itemName(g.find.slice(5)), g.find).toBeTruthy(); else expect(ORE_VALUE[g.find as never], g.find).toBeGreaterThan(0); giveFind(fresh(), g); } } }
    for (const t of [1, 2, 3, 4] as Stratum[]) for (const [k] of VEINS[t]) expect(existsSync(`public/scenes/hd/prefab_sh_ore_${k}_2.bin`), k).toBe(true);
  });
  it('oil is bought by the bottle and a save stays small', () => { const m = fresh([], 0), tp = m.tp!; expect(buyOil(m, 4)).toBe(true); expect(shaftOf(m).oil).toBe(4 * BOTTLE); expect(m.tp).toBeLessThan(tp); expect(buyOil(m, 0)).toBe(false); start(m); compactSave({ meta: m } as never); expect(shaftOf(m).run).toBeTruthy(); });
  if (process.env.SHAFTBAL) it('measure', () => {
    // a plain way to play: the nearest thing first, down as soon as the ladder shows, veins always
    for (const [name, tier, team] of [['no help', 0, []], ['mid', 1, crew([['Garchomp', 'Rough Skin'], ['Raichu', 'Static'], ['Noctowl']])], ['best', 3, crew([['Excadrill', 'Mold Breaker'], ['Heatran', 'Flash Fire'], ['Metagross']])]] as [string, number, Mon[]][]) for (const from of [1, 11, 21, 31]) {
      let tp = 0, secs = 0, floors = 0, oil = 0, N = 60; for (let k = 0; k < N; k++) {
        const m = fresh(team); (m.works ??= {} as never); shaftOf(m).deep = 40; shaftOf(m).boss = [1, 2, 3, 4]; m.works!.forge = { ...(m.works!.forge ?? {}), ore: {}, tools: { pickaxe: tier } } as never; const lift = from === 1 ? 1 : from + 4; expect(start(m, 1000 + k * 7, lift)).toBeNull(); const c = crewOf(team), pw = powerOf(m, c), s = shaftOf(m), run = s.run!; oil += LAMP;
        for (let g = 0; g < 40 && run.lamp > 0; g++) { const f = floorOf(run.seed, run.floor); let at = f.start; const left = f.things.filter(q => q.kind !== 'chest'); while (run.lamp > 0 && left.length) { const lad = ladderAt(f, run.broken), pool = lad ? left.filter(q => q.kind === 'vein') : left; if (!pool.length) break; const w = (q: typeof pool[0]) => Math.abs(q.x - at.x) + Math.abs(q.y - at.y) - (q.kind === 'vein' ? 8 : 0), q = pool.reduce((a, b) => (w(b) < w(a) ? b : a)); left.splice(left.indexOf(q), 1); secs += Math.max(0, Math.abs(q.x - at.x) + Math.abs(q.y - at.y) - 1) * 0.16 + 0.25 + Math.ceil(toughness(f, q) / (pw * 1.25)) * BLOW; at = q; breakThing(m, q.i); } const l = ladderAt(f, run.broken); if (!l || run.lamp <= 0) break; secs += (Math.abs(l[0] - at.x) + Math.abs(l[1] - at.y)) * 0.16 + 1.5; if (!descend(m)) break; floors++; }
        for (const [k2, v] of Object.entries(run.got)) tp += k2.startsWith('item:') ? 300 * v! : (ORE_VALUE as Record<string, number>)[k2]! * v!;
      }
      console.log(name, 'from', from, `floors ${(floors / N).toFixed(1)} secs ${(secs / N).toFixed(0)} ore TP ${(tp / N).toFixed(0)} a minute ${(tp / secs * 60).toFixed(0)} oil TP ${(oil / N / BOTTLE * 30).toFixed(0)}`);
    }
  });
  void STRATA;
});
