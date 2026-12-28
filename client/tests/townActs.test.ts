// 마을 사람들의 움직임 (game/townActs.ts): every stop can be stood on, is nobody else's place, and keeps off doors and the cells the
// player stands on to use a counter or a machine.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ACTS, keepOff, lifeOf } from '../src/game/townActs';
import { RESIDENTS } from '../src/game/townLife';

const load = (key: string) => JSON.parse(readFileSync(new URL(`../public/${key.includes('/') ? 'region' : 'town'}/${key}.json`, import.meta.url), 'utf8')) as { w: number; h: number; pad: number; walk: string[]; warps: { x: number; y: number }[]; signs?: { x: number; y: number }[] };
const lobby = readFileSync(new URL('../src/ui/screens/TownLobby.tsx', import.meta.url), 'utf8');

describe('town people', () => {
  for (const [map, acts] of Object.entries(ACTS)) {
    it(`${map}: stops`, () => {
      const m = load(map), p = m.pad, keep = new Set(keepOff(map));
      const walk = (x: number, y: number) => m.walk[y + p]?.[x + p] === '1' && !(m.signs ?? []).some(g => g.x - p === x && g.y - p === y);
      const residents = RESIDENTS.flatMap(r => [...Object.values(r.at), ...Object.values(r.wet ?? {})]).filter(t => t && t.map === map).map(t => `${t!.x},${t!.y}`);
      const taken = new Map<string, string>();
      for (const [id, life] of Object.entries(acts)) {
        if (!map.includes('/')) expect(lobby, `${map} ${id} is a person of the town`).toContain(`npc('${id}',`);
        for (const st of life.stops ?? []) {
          const k = `${st.x},${st.y}`, where = `${map} ${id} (${k})`;
          expect(walk(st.x, st.y), `${where} walkable`).toBe(true);
          expect(keep.has(k), `${where} is a cell the player uses`).toBe(false);
          expect(m.warps.every(w => Math.abs(w.x - p - st.x) + Math.abs(w.y - p - st.y) > 2), `${where} off the doors`).toBe(true);
          expect(residents.includes(k), `${where} is a resident's stop`).toBe(false);
          expect(taken.get(k) ?? id, `${where} shared`).toBe(id);
          taken.set(k, id);
        }
        if (life.stops) expect(life.stops.length).toBeGreaterThan(1);
        for (const other of [life.chat, life.tag]) if (other) expect(acts[other], `${map} ${id} → ${other}`).toBeTruthy();
        if (life.tag) expect(acts[life.tag]!.stops?.length).toBeGreaterThan(1);
      }
    });
  }
  it('nobody who keeps a desk moves', () => {
    for (const [map, ids] of Object.entries({ towerlobby: ['desk1', 'desk2', 'desk3', 'desk4', 'scout', 'legend'], mart: ['clerk'], corner: ['d1', 'd2', 'd3', 'd4', 'd5'], house1: ['h0', 'h2'], bikeshop: ['b0'], 'asdal/smithy': ['smith'], 'asdal/fishhouse': ['fish_shop'] }))
      for (const id of ids) expect(lifeOf(map, id)?.stops, `${map} ${id}`).toBeUndefined();
    expect(lifeOf('mauville', 'vendor:tools')).toBeUndefined();
    expect(lifeOf('mauville', 'life_dal')?.look).toBeTruthy();
  });
  it('the cells in front of counters are kept free', () => {
    expect(keepOff('towerlobby')).toContain('13,5');
    expect(keepOff('corner')).toContain('16,9');
    expect(keepOff('mauville')).toContain('49,6');
  });
});
