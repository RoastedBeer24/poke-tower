import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import ground from '../src/data/farmground.json';

// The Corviknight taxi's driver, its Corviknight (one tile right) and the tile below (where you land) stand on open ground.
const src = readFileSync(new URL('../src/ui/home/useHome.tsx', import.meta.url), 'utf8');

describe('taxi stands', () => {
  it('plaza taxi is on walkable ground', () => {
    const m = /PLAZA_TAXI = \{ x: (\d+), y: (\d+) \}/.exec(src)!;
    const x = +m[1], y = +m[2];
    const map = JSON.parse(readFileSync(new URL('../public/town/mauville.json', import.meta.url), 'utf8')) as { pad: number; walk: string[] };
    const ok = (tx: number, ty: number) => map.walk[ty + map.pad]?.[tx + map.pad] === '1';
    expect([ok(x, y), ok(x + 1, y), ok(x, y + 1)]).toEqual([true, true, true]);
  });
  it('farm taxi is on walkable ground', () => {
    const m = /driver\('ftaxi', (\d+), (\d+)/.exec(src)!;
    const x = +m[1], y = +m[2];
    const g = ground as { rows: string[] };
    const ok = (tx: number, ty: number) => (g.rows[ty]?.[tx] ?? '#') !== '#';
    expect([ok(x, y), ok(x + 1, y), ok(x, y + 1)]).toEqual([true, true, true]);
  });
});
