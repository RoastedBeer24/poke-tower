// Bridges with open ground under them (game/spans.ts): stepping, click paths, clicks and other players' levels, on a made-up
// bridge and on the desert's real one.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { findPath, levelOf, pickSpan, spanAt, spanStep, underNow, type Span } from '../src/game/spans';

// a deck from x3 to x9 over a gorge x5-7 that runs north and south; cliffs shut the gorge off from the high ground
const Q: Span = { x: 3, y: 4, w: 7, h: 2, dir: 'x', z: 0, low: ['0011100', '0011100'] };
const ROWS = ['11101110111', '11101110111', '11101110111', '11101110111', '11111111111', '11111111111', '11101110111', '11101110111', '11111110111'];
const shut = (x: number, y: number) => ROWS[y]?.[x] !== '1';
const walk = (from: { x: number; y: number; low?: boolean }, path: { x: number; y: number }[]) => { let { x, y } = from, low = !!from.low; for (const p of path) { const on = spanStep([Q], x, y, low, p.x - x, p.y - y); expect(on, `${x},${y} -> ${p.x},${p.y}`).not.toBeNull(); ({ x, y } = p); low = on!; } return { x, y, low }; };

describe('on a bridge and under it', () => {
  it('is entered along the deck or from its sides, and left the same way', () => {
    expect(spanStep([Q], 2, 4, false, 1, 0)).toBe(false);
    expect(spanStep([Q], 5, 3, false, 0, 1)).toBe(true);
    expect(spanStep([Q], 3, 3, false, 0, 1)).toBeNull();   // a wall below: neither on nor under
    expect(spanStep([Q], 5, 5, true, 0, 1)).toBe(false);
    expect(spanStep([Q], 5, 5, false, 0, 1)).toBeNull();   // nobody steps off the deck's side
    expect(spanStep([Q], 5, 4, true, -1, 0)).toBeNull();
    expect(spanStep([], 5, 5, false, 0, 1)).toBe(false);
  });
  it('paths keep to a level', () => {
    const over = findPath([Q], { x: 2, y: 4 }, { x: 10, y: 4 }, { shut })!;
    expect(over).toHaveLength(8); expect(walk({ x: 2, y: 4 }, over)).toEqual({ x: 10, y: 4, low: false });
    const under = findPath([Q], { x: 5, y: 1 }, { x: 6, y: 7 }, { shut })!;
    expect(under).toHaveLength(7); expect(walk({ x: 5, y: 1 }, under).low).toBe(false);
    // the same cell from the same place, on the deck and under it: under it is near, the deck only by the way round
    const from = { x: 5, y: 3 };
    expect(findPath([Q], from, { x: 5, y: 4, low: true }, { shut })).toEqual([{ x: 5, y: 4 }]);
    const up = findPath([Q], from, { x: 5, y: 4, low: false }, { shut })!;
    expect(up.length).toBeGreaterThan(10); expect(walk(from, up)).toEqual({ x: 5, y: 4, low: false });
    // from under it out again, never through the deck
    expect(findPath([Q], { x: 5, y: 4, low: true }, { x: 5, y: 3 }, { shut })).toEqual([{ x: 5, y: 3 }]);
    expect(findPath([Q], { x: 5, y: 4, low: false }, { x: 5, y: 3 }, { shut })!.length).toBeGreaterThan(5);
    // beside somebody under the bridge, not on the deck over them
    const by = findPath([Q], { x: 5, y: 1 }, { x: 5, y: 5, adjacent: true, low: true }, { shut })!;
    expect(walk({ x: 5, y: 1 }, by)).toEqual({ x: 5, y: 4, low: true });
    expect(findPath([Q], { x: 2, y: 4 }, { x: 0, y: 9 }, { shut })).toBeNull();
  });
  it('other players: the level follows how they came', () => {
    const at = (x: number, y: number, dir: 'up' | 'down' | 'left' | 'right') => ({ x, y, dir });
    expect(levelOf([Q], { x: 6, y: 3 }, at(6, 4, 'down'))).toBe(true);
    expect(levelOf([Q], { x: 6, y: 4, low: true }, at(6, 5, 'down'))).toBe(true);
    expect(levelOf([Q], { x: 6, y: 4, low: true }, at(6, 4, 'left'))).toBe(true);   // turned about under it
    expect(levelOf([Q], { x: 2, y: 4 }, at(3, 4, 'right'))).toBe(false);
    expect(levelOf([Q], { x: 6, y: 0 }, at(6, 4, 'down'))).toBe(true);   // steps never heard of
    expect(levelOf([Q], { x: 0, y: 4 }, at(6, 4, 'right'))).toBe(false);
    expect(levelOf([Q], undefined, at(6, 4, 'down'))).toBe(true);
    expect(levelOf([Q], undefined, at(6, 4, 'right'))).toBe(false);
    expect(levelOf([Q], undefined, at(3, 4, 'down'))).toBe(false);   // no ground below there
    expect(levelOf(undefined, undefined, at(6, 4, 'down'))).toBe(false);
  });
  it('a click takes what it meets first: the deck, else the ground seen under it', () => {
    // the camera looks down from the south: a point z px high covers ground about z / 11 rows further north
    const click = (gy: number) => pickSpan([Q], () => 28, z => ({ x: 6, y: Math.floor(gy + z / 10.7) }));
    expect(click(5.5)).toEqual({ x: 6, y: 5, low: true });    // seen under its south edge
    expect(click(2.5)).toEqual({ x: 6, y: 5, low: false });   // the deck lies over that ground
    expect(click(8.5)).toBeNull();
    expect(pickSpan([Q], () => 28, () => ({ x: 3, y: 5 }))).toEqual({ x: 3, y: 5, low: false });
  });
});

describe('a step out from under a bridge', () => {
  it('is under it until the step is done, then on open ground; a deck is never left that way', () => {
    expect(underNow({ low: undefined, was: true, x: 5, y: 3, fx: 5, fy: 3.6 })).toBe(true);
    expect(underNow({ low: undefined, was: true, x: 5, y: 3, fx: 5, fy: 3 })).toBe(false);
    expect(underNow({ low: undefined, was: false, x: 3, y: 4, fx: 3.5, fy: 4 })).toBe(false);
    expect(underNow({ low: true, x: 5, y: 5, fx: 5, fy: 5.4 })).toBe(true);
  });
});

describe('the maps\' own bridges', () => {
  const dir = new URL('../public/region/asdal/', import.meta.url);
  const maps = readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => ({ f, m: JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { w: number; h: number; walk: string[]; spans?: Span[] } })).filter(q => q.m.spans?.length);
  it('there is one', () => expect(maps.length).toBeGreaterThan(0));
  it.each(maps)('$f: both levels are crossed', ({ m }) => {
    const off = (x: number, y: number) => m.walk[y]?.[x] !== '1';
    for (const q of m.spans!) {
      const x = q.dir === 'x', a = x ? { x: q.x - 1, y: q.y } : { x: q.x, y: q.y - 1 }, b = x ? { x: q.x + q.w, y: q.y } : { x: q.x, y: q.y + q.h };
      expect(findPath(m.spans, a, b, { shut: off })).toHaveLength((x ? q.w : q.h) + 1);
      const r = q.low.findIndex(s => s.includes('1')), i = q.low[r]!.indexOf('1'), c = x ? { x: q.x + i, y: q.y - 1 } : { x: q.x - 1, y: q.y + r }, d = x ? { x: q.x + i, y: q.y + q.h } : { x: q.x + q.w, y: q.y + r };
      const p = findPath(m.spans, c, d, { shut: off })!;
      expect(p).toHaveLength((x ? q.h : q.w) + 1);
      expect(spanAt(m.spans, p[0]!.x, p[0]!.y)).toBe(q);
    }
  });
});
