import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Meta } from '../src/game/types';
import { STALLS, TOOLS_MARK, buyWare, decorOfDay, hasTool, migrateTools, tentCells, vendorAt } from '../src/game/bazaar';
import { newHome, bagCount } from '../src/game/home';

const meta = (o: Partial<Meta> = {}) => ({ seen: [], caught: [], starters: [], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, ...o }) as Meta;

describe('노점 거리', () => {
  it('tools are bought once', () => {
    const m = meta({ tp: 10_000, works: { flags: [TOOLS_MARK] } });
    expect(hasTool(m, 'hoe')).toBe(false);
    expect(buyWare(m, 'tools', 'hoe', 1)).toBe('');
    expect(hasTool(m, 'hoe')).toBe(true);
    expect(m.tp).toBe(8_500);
    expect(buyWare(m, 'tools', 'hoe', 1)).not.toBe('');
    expect(m.tp).toBe(8_500);
    const poor = meta({ tp: 100, works: { flags: [TOOLS_MARK] } });
    expect(buyWare(poor, 'tools', 'can', 1)).toMatch(/TP/);
    expect(hasTool(poor, 'can')).toBe(false);

  });
  it('old saves give back the free tools; stall purchases come back as a gift', () => {
    // given free (no stall spending): taken back, nothing to refund
    const old = meta({ home: newHome(), works: { flags: ['pickaxe', 'hoe', 'can', 'tools2', 'woke'] } });
    migrateTools(old);
    expect((['pickaxe', 'hoe', 'can'] as const).some(t => hasTool(old, t))).toBe(false);
    expect(old.works!.flags).not.toContain('hoe');
    expect(old.works!.flags).toContain('woke');
    expect(old.inbox ?? []).toHaveLength(0);
    // bought at the stalls: refunded up to the price of the tools taken (seeds bought there don't count past it)
    const buyer = meta({ works: { flags: ['tools2', 'hoe'] }, tpLog: [{ day: 1, by: { bazaar: -2_500 } }] });
    migrateTools(buyer);
    expect(hasTool(buyer, 'hoe')).toBe(false);
    expect(buyer.inbox?.[0]?.gift).toBe(1_500);
    // once only, and never for a new save
    buyer.works!.flags!.push('hoe');
    migrateTools(buyer);
    expect(buyer.works!.flags).toContain('hoe');
    expect(buyer.inbox).toHaveLength(1);
    const fresh = meta({ works: { flags: [TOOLS_MARK] } });
    fresh.home = newHome();
    migrateTools(fresh);
    expect(hasTool(fresh, 'can')).toBe(false);
  });
  it('seeds respect the farm level, and every stall has wares', () => {
    const m = meta({ tp: 100_000, home: newHome() });
    expect(buyWare(m, 'garden', 'seed:leek', 5)).toBe('');
    expect(bagCount(m.home!, 'seed:leek')).toBe(6 + 5);
    expect(buyWare(m, 'garden', 'seed:balm', 1)).toMatch(/레벨/);
    for (const s of STALLS) expect(s.wares(m).length).toBeGreaterThan(0);
    expect(decorOfDay(100)).toEqual(decorOfDay(100));
    expect(decorOfDay(100)).not.toEqual(decorOfDay(101));
  });
  it("stalls stand where the city's drawing has them, apart, each with a free front", () => {
    const map = JSON.parse(readFileSync(new URL('../public/town/mauville.json', import.meta.url), 'utf8')) as { pad: number; walk: string[] };
    const walk = (x: number, y: number) => map.walk[y + map.pad]?.[x + map.pad] === '1';
    const seen = new Set<string>();
    for (const s of STALLS) {
      for (const [x, y] of tentCells(s)) {
        expect(walk(x, y), `${s.id} ${x},${y}`).toBe(false);   // part of the city's drawing (tools/pixtown): solid
        expect(seen.has(`${x},${y}`)).toBe(false);
        seen.add(`${x},${y}`);
      }
      const [vx, vy] = vendorAt(s);
      // the vendor stands behind the counter; the customer's spot across it is open paving, outside every stall
      expect(vy).toBe(s.at[1] + s.h - 2);
      expect(walk(vx, s.at[1] + s.h)).toBe(true);
    }
    for (const s of STALLS) { const [vx] = vendorAt(s); expect(seen.has(`${vx},${s.at[1] + s.h}`)).toBe(false); }
  });
});
