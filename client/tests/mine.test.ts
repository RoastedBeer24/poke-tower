import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { isOpen, isRare, markTaken, readyAt, respawnOf, waitText, newVein, needleAt, quality, strikeVein, pickOre, bankOres, noteVein, RESPAWN_MS, RARE_RESPAWN_MS, CRACKS, RIFT_SPOTS } from '../src/game/mine';
import { spotAt } from '../src/game/spots';
import { newWall, treasures, migrateDig, type ObjMeta } from '../src/game/dig';
import type { Meta } from '../src/game/types';

const seeded = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const meta = () => ({ works: {}, tp: 0 } as unknown as Meta);
const ug = JSON.parse(readFileSync(new URL('../public/region/asdal/underground.json', import.meta.url), 'utf8')) as { npcs: { id: string; x: number; y: number; dig?: boolean; ore?: string[] }[]; walk: string[]; warps: { to: string }[] };

describe('지하 발굴장: the map', () => {
  it('has the ladder up, the guide, and many walls and veins (the deep rooms\' are rare)', () => {
    expect(ug.warps[0].to).toBe('mauville');
    const ids = ug.npcs.map(n => n.id);
    expect(ids).toContain('ug_guide');
    for (const gone of ['ug_trader', 'ug_digger', 'ug_girl']) expect(ids).not.toContain(gone);
    const dig = ug.npcs.filter(n => n.dig), ore = ug.npcs.filter(n => n.ore);
    expect(dig.length).toBeGreaterThanOrEqual(12);
    expect(ore.length).toBeGreaterThanOrEqual(12);
    expect(dig.filter(n => isRare(n.id)).length).toBeGreaterThan(0);
    expect(ore.filter(n => isRare(n.id)).length).toBeGreaterThan(0);
    for (const n of dig) expect(ug.walk[n.y][n.x], n.id).toBe('0');   // in the rock
    for (const n of ore) expect(ug.walk[n.y][n.x], n.id).toBe('1');   // on the floor
    for (const n of ore.filter(n => isRare(n.id))) expect(n.ore!.some(k => ['gold', 'gem', 'silver'].includes(k))).toBe(true);
    // Spot ids are what the server takes (server/src/index.ts MINE_SPOT).
    for (const n of [...dig, ...ore]) expect(n.id).toMatch(/^(dig|ore)_r?\d{1,2}$/);
    // A wall to dig is a heap of rock at the foot of a face: you stand in front of it. The rift's veins stand on open floor that is no vein's.
    for (const n of dig) expect(ug.walk[n.y + 1][n.x], n.id).toBe('1');
    for (const [x, y] of RIFT_SPOTS) { expect(ug.walk[y][x]).toBe('1'); expect(ug.npcs.some(n => n.x === x && n.y === y)).toBe(false); }
    const [tx, ty] = spotAt('asdal/underground', 'taxi');
    expect(ug.walk[ty][tx]).toBe('1');
  });
});

describe('지하 발굴장: spots grow back', () => {
  it('a spot worked is gone, then back after 10 minutes (an hour in the deep rooms)', () => {
    const m = meta();
    expect(isOpen(m, 'ore_3', 1000)).toBe(true);
    markTaken(m, 'ore_3', 1000);
    expect(isOpen(m, 'ore_3', 1000 + RESPAWN_MS - 1)).toBe(false);
    expect(isOpen(m, 'ore_3', 1000 + RESPAWN_MS)).toBe(true);
    markTaken(m, 'dig_r2', 1000);
    expect(respawnOf('dig_r2')).toBe(RARE_RESPAWN_MS);
    expect(isOpen(m, 'dig_r2', 1000 + RESPAWN_MS)).toBe(false);
    expect(isOpen(m, 'dig_r2', 1000 + RARE_RESPAWN_MS)).toBe(true);
  });
  it('the shared state counts: someone else working it, or their take', () => {
    const m = meta();
    expect(isOpen(m, 'dig_1', 5000, { takenAt: 0, busy: true })).toBe(false);
    expect(isOpen(m, 'dig_1', 5000, { takenAt: 4000, busy: false })).toBe(false);
    expect(readyAt(m, 'dig_1', { takenAt: 4000, busy: false })).toBe(4000 + RESPAWN_MS);
    markTaken(m, 'dig_1', 9000);   // your own later take wins
    expect(readyAt(m, 'dig_1', { takenAt: 4000, busy: false })).toBe(9000 + RESPAWN_MS);
  });
  it('wait text', () => {
    expect(waitText(30_000)).toBe('1분');
    expect(waitText(9 * 60_000)).toBe('9분');
    expect(waitText(60 * 60_000)).toBe('1시간');
    expect(waitText(75 * 60_000)).toBe('1시간 15분');
  });
});

describe('광맥 채굴 (timing strike)', () => {
  it('the needle sweeps back and forth', () => {
    expect(needleAt(1, 0)).toBe(0);
    expect(needleAt(1, 0.5)).toBeCloseTo(0.5);
    expect(needleAt(1, 1)).toBeCloseTo(1);
    expect(needleAt(1, 1.5)).toBeCloseTo(0.5);
    expect(needleAt(1, 2)).toBeCloseTo(0);
  });
  it('perfect strikes wear the vein out with ore every time, plus the last haul (more with 광맥 감각)', () => {
    for (const vein of [0, 2]) {
      const v = newVein(['iron', 'copper'], false, seeded(3)), rnd = seeded(9);
      let n = 0, ores = 0;
      while (!v.end && n < 50) { const r = strikeVein(v, v.zone.c, { haul: vein }, rnd); expect(r.q).toBe('perfect'); ores += r.ores.length; n++; }
      expect(v.end).toBe('out');
      expect(v.cracks).toBe(0);
      expect(n).toBeLessThanOrEqual(4);
      expect(ores).toBeGreaterThanOrEqual(n + 1 + vein);
      expect(Object.values(v.got).reduce((a, b) => a + (b ?? 0), 0)).toBe(ores);
      for (const k of Object.keys(v.got)) expect(['iron', 'copper']).toContain(k);
    }
  });
  it('misses crack the vein; three cracks and it crumbles with no last haul', () => {
    const v = newVein(['coal'], false, seeded(1));
    const far = v.zone.c > 0.5 ? 0 : 1;
    expect(quality(v, far)).toBe('miss');
    for (let i = 0; i < CRACKS; i++) { const far2 = v.zone.c > 0.5 ? 0 : 1; strikeVein(v, far2); }
    expect(v.end).toBe('cracked');
    expect(Object.keys(v.got).length).toBe(0);
    expect(strikeVein(v, v.zone.c).ores).toEqual([]);   // nothing after the end
  });
  it('quality bands, speed up, narrowing band', () => {
    const v = newVein(['iron'], false, seeded(5));
    const { c, w } = v.zone, s = v.speed;
    expect(quality(v, c)).toBe('perfect');
    expect(quality(v, c + w * 0.9)).toBe('good');
    expect(quality(v, c + w * 1.5)).toBe('ok');
    strikeVein(v, c + w * 1.5, {}, seeded(2));
    expect(v.combo).toBe(0);
    expect(v.speed).toBeGreaterThan(s);
    expect(v.zone.w).toBeLessThan(w);
  });
  it('gold: now and then in common veins, often in deep ones, twice as often with 금맥 찾기 at rank 2', () => {
    const rate = (rare: boolean, goldvein: boolean) => {
      const v = newVein(['gold', 'silver'], rare), rnd = seeded(rare ? 7 : 8);
      let g = 0;
      for (let i = 0; i < 20000; i++) if (pickOre(v, goldvein ? 2 : 0, rnd) === 'gold') g++;
      return g / 20000;
    };
    expect(rate(false, false)).toBeCloseTo(0.12, 1);
    expect(rate(true, false)).toBeCloseTo(0.3, 1);
    expect(rate(true, true)).toBeCloseTo(0.6, 1);
    expect(pickOre(newVein(['gold'], true), 0)).toBe('gold');
  });
  it('ores go to the smithy, finished veins are counted', () => {
    const m = meta();
    bankOres(m, ['iron', 'iron', 'gem']);
    expect(m.works!.forge!.ore.iron).toBe(2);
    expect(m.works!.forge!.ore.gem).toBe(1);
    const v = newVein(['iron'], false);
    v.best = 4;
    noteVein(m, v); noteVein(m, { ...v, best: 2 });
    expect(m.works!.mine).toMatchObject({ veins: 2, best: 4 });
  });
});

describe('발굴: deep walls and old saves', () => {
  const sheet = JSON.parse(readFileSync(new URL('../public/dig/dig.json', import.meta.url), 'utf8')) as { objects: Record<string, ObjMeta> };
  it('deep walls hold more', () => {
    let a = 0, b = 0;
    for (let s = 1; s < 200; s++) { a += treasures(newWall(sheet.objects, seeded(s))).length; b += treasures(newWall(sheet.objects, seeded(s), false, true)).length; }
    expect(b).toBeGreaterThan(a);
  });
  it('fossils from before the remake become treasures; the once-a-day records go', () => {
    const m = { works: { oreDay: { ore_0: 5 }, dig: { day: { dig_0: 5 }, fossils: { helix_fossil: 2, old_amber: 0 }, treasure: { helix_fossil: 1 } } } } as unknown as Meta;
    migrateDig(m);
    expect(m.works).toEqual({ dig: { treasure: { helix_fossil: 3 } } });
  });
});
