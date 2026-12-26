import { describe, expect, it } from 'vitest';
import DATA from '../src/data/ballseals.json';
import { SEALS, SEAL_MAX, SEAL_R, buySeals, cleanSeals, setSeals, bossSeals, sealDef, type Seal } from '../src/game/seals';
import { emptyMeta } from '../src/ui/save';
import { createMon } from '../src/game/mon';
import { cleanMon } from '../src/game/validMon';
import { existsSync, readFileSync } from 'node:fs';

describe('볼 꾸미기', () => {
  it('lists every sticker in the order of its picture, each with an effect', () => {
    expect(SEALS.map(s => s.id)).toEqual(DATA.ids);
    const ix = JSON.parse(readFileSync('public/sealfx/fx/index.json', 'utf8')) as Record<string, { layers: { img: string }[] }>;
    for (const s of SEALS) {
      const own = ix[s.id];
      expect(!!(DATA.seals as Record<string, unknown>)[s.id] || !!own, s.id).toBe(true);
      for (const L of own?.layers ?? []) expect(existsSync(`public/sealfx/fx/${L.img}`), L.img).toBe(true);
    }
    expect(new Set(SEALS.map(s => s.ko)).size).toBe(SEALS.length);
  });
  it('is bought once and then used freely', () => {
    const m = emptyMeta(); m.tp = 700;
    expect(buySeals(m, ['heart_a', 'heart_b'])).toBe(true);
    expect(m.tp).toBe(100);
    expect(buySeals(m, ['heart_a'])).toBe(false);
    expect(buySeals(m, ['star_a'])).toBe(false);
    const mon = createMon('pikachu', { level: 50 });
    expect(setSeals(m, mon, [['heart_a', 0, 0], ['heart_a', 40, 0]])).toBe(true);
    expect(mon.seals).toHaveLength(2);
    expect(setSeals(m, mon, [['star_a', 0, 0]])).toBe(false);
    expect(setSeals(m, mon, [])).toBe(true);
    expect('seals' in mon).toBe(false);
  });
  it('keeps only real stickers on the ball, whoever sends them', () => {
    const s = cleanSeals([['heart_a', 500, 0], ['nope', 0, 0], ['star_a', NaN, 0], 5, ...Array.from({ length: 20 }, () => ['a', 0, 0])])!;
    expect(s.length).toBeLessThanOrEqual(SEAL_MAX);
    expect(s[0]).toEqual(['heart_a', SEAL_R, 0]);
    expect(s.every(x => sealDef(x[0]))).toBe(true);
    const mon = { ...createMon('pikachu', { level: 50 }), seals: [['x', 1e9, 2], ['bad', 0, 0]] as Seal[] };
    expect(cleanMon(mon)!.seals).toEqual([['x', SEAL_R, 0]]);
  });
  it('a boss trainer has its types on the balls', () => {
    expect(bossSeals('charizard').map(s => s[0])).toEqual(['t_fire', 't_flying', 't_fire', 't_flying']);
  });
});
