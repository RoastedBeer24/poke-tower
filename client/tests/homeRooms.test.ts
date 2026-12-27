import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DECOR, decorFree, homeOf, migrateHome, newHome, normalizeHome, roomHolds, type Placed } from '../src/game/home';
import homerooms from '../src/data/homerooms.json';
import type { Meta } from '../src/game/types';

const ROOMS = homerooms as Record<string, string[]>;
const walkOf = (key: string) => (JSON.parse(readFileSync(new URL(`../public/region/${key}.json`, import.meta.url), 'utf8')) as { walk: string[] }).walk;
const meta = (level: number, placed: Placed[]) => {
  const h = newHome(); h.level = level;
  for (const p of placed) h.decor[p.id] = (h.decor[p.id] ?? 0) + 1;
  h.placed = placed;
  return { tp: 0, home: h } as unknown as Meta;
};
const poster = Object.values(DECOR).find(d => d.wall)!.id, mat = Object.values(DECOR).find(d => d.flat && !d.foot && !d.wall)!.id;

describe('마이 하우스 rooms: furniture and the cells a room lets it stand on', () => {
  it('homerooms.json is what the drawn rooms say (re-run tools/pixtown/rooms/homerooms.mjs)', () => {
    expect(Object.keys(ROOMS).sort()).toEqual(['asdal/home_1f', 'asdal/home_1f2', 'asdal/home_2f', 'asdal/home_cabin', 'asdal/home_green']);
    for (const [key, rows] of Object.entries(ROOMS)) expect(rows, key).toEqual(walkOf(key));
  });
  it('the 2층 bed takes both its cells: a piece left under its head goes back unplaced when the save is loaded', () => {
    expect(ROOMS['asdal/home_2f']![4]![1]).toBe('0');
    const m = meta(2, [
      { id: 'pikachu_doll', map: 'asdal/home_2f', x: 1, y: 4 },
      { id: 'pikachu_doll', map: 'asdal/home_2f', x: 3, y: 4, f: true },
      { id: mat, map: 'asdal/home_1f2', x: 6, y: 5 },
    ]);
    expect(decorFree(m.home!, 'pikachu_doll')).toBe(0);
    migrateHome(m);
    const h = homeOf(m);
    expect(h.placed).toEqual([{ id: 'pikachu_doll', map: 'asdal/home_2f', x: 3, y: 4, f: true }, { id: mat, map: 'asdal/home_1f2', x: 6, y: 5 }]);
    expect(decorFree(h, 'pikachu_doll')).toBe(1);   // still owned, to be put again
    expect(h.decor.pikachu_doll).toBe(2);
    expect(normalizeHome(h)).toBe(0);                // idempotent
  });
  it('posters stay on a wall and nowhere else; floor pieces stay on open floor only', () => {
    const wall: Placed = { id: poster, map: 'asdal/home_cabin', x: 5, y: 1 }, upper: Placed = { id: poster, map: 'asdal/home_cabin', x: 5, y: 0 };
    expect(roomHolds(wall)).toBe(true);
    expect(roomHolds(upper)).toBe(true);
    expect(roomHolds({ id: poster, map: 'asdal/home_cabin', x: 5, y: 4 })).toBe(false);   // open floor
    expect(roomHolds({ id: poster, map: 'asdal/home_cabin', x: 0, y: 3 })).toBe(false);   // the bed: floor above it
    expect(roomHolds({ id: poster, map: 'asdal/home_cabin', x: 30, y: 1 })).toBe(false);  // outside the room
    expect(roomHolds({ id: 'pikachu_doll', map: 'asdal/home_cabin', x: 5, y: 1 })).toBe(false);   // a doll in the wall
    expect(roomHolds({ id: 'pikachu_doll', map: 'asdal/home_cabin', x: 0, y: 3 })).toBe(false);   // a doll in the bed
    expect(roomHolds({ id: 'pikachu_doll', map: 'asdal/home_cabin', x: 4, y: 4 })).toBe(true);
    const m = meta(0, [wall, { id: poster, map: 'asdal/home_cabin', x: 5, y: 4 }, { id: 'pikachu_doll', map: 'asdal/home_cabin', x: 0, y: 3 }]);
    expect(normalizeHome(m.home!)).toBe(2);
    expect(m.home!.placed).toEqual([wall]);
  });
  it('a piece standing on several cells needs every one of them', () => {
    const big = Object.values(DECOR).find(d => d.foot && !d.wall)!;
    const rows = ROOMS['asdal/home_cabin']!;
    const cellsOk = (x: number, y: number) => [[0, 0], ...big.foot!].every(([dx, dy]) => rows[y + dy!]?.[x + dx!] === '1');
    let good: [number, number] | null = null, bad: [number, number] | null = null;
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[0]!.length; x++) {
      if (cellsOk(x, y)) good ??= [x, y]; else if (rows[y]![x] === '1') bad ??= [x, y];
    }
    expect(good && bad).toBeTruthy();
    expect(roomHolds({ id: big.id, map: 'asdal/home_cabin', x: good![0], y: good![1] })).toBe(true);
    expect(roomHolds({ id: big.id, map: 'asdal/home_cabin', x: bad![0], y: bad![1] })).toBe(false);
  });
  it('the farm and unknown pieces are left alone', () => {
    expect(roomHolds({ id: 'pikachu_doll', map: 'asdal/home', x: 0, y: 0 })).toBe(true);
    expect(roomHolds({ id: 'no_such_piece', map: 'asdal/home_2f', x: 1, y: 4 })).toBe(true);
  });
});
