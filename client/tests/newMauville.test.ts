import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { BEAMS, BUTTONS, PLANT_START, PLANT_FINDS, NEWMAUVILLE, buttonAt, litBeams, plantLoot, takePlantFind, type Beam } from '../src/game/newMauville';
import { WILD, WILD_PLACES, wildTier, openTiles, lootText, DOWSE_MAPS } from '../src/game/townLife';
import { WORLD } from '../src/game/worldMap';
import type { Meta } from '../src/game/types';

const DIR = new URL('../public/region/asdal/', import.meta.url).pathname;
const map = JSON.parse(readFileSync(DIR + 'newmauville.json', 'utf8')) as { w: number; h: number; pad: number; walk: string[]; keep: string[]; warps: { x: number; y: number; to: string; toWarp?: number }[]; spawn: { x: number; y: number } };

describe('뉴보라 발전소', () => {
  it('its ladder and the mine lead to each other', () => {
    const mine = JSON.parse(readFileSync(DIR + 'underground.json', 'utf8'));
    expect(mine.warps[1].to).toBe(NEWMAUVILLE);
    expect(map.warps[0].to).toBe('asdal/underground');
    expect(mine.walk[mine.warps[1].y - 1][mine.warps[1].x]).toBe('1');   // the shaft is stepped down into from the north   // the shaft's ladder: you climb out onto the floor in front of it
    for (const c of ['beam_green', 'beam_blue', 'button']) expect(existsSync(new URL(`../public/town/chars/nm_${c}.png`, import.meta.url).pathname)).toBe(true);
  });
  it('every find is reached by pressing buttons, and there is a way out from everywhere with either colour out', () => {
    const lit = (off: Beam) => new Set(litBeams(off).flatMap(b => [`${b.x},${b.y}`, `${b.x},${b.y + 1}`]));
    const L = { green: lit('green'), blue: lit('blue') };
    const next = (s: string) => {
      const [x, y, off] = s.split(',') as [string, string, Beam];
      return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [+x + dx!, +y + dy!] as const).filter(([a, b]) => map.walk[b]?.[a] === '1' && !L[off].has(`${a},${b}`)).map(([a, b]) => `${a},${b},${buttonAt(a, b) ?? off}`);
    };
    const reach = (from: string) => { const seen = new Set([from]), todo = [from]; for (const s of todo) for (const n of next(s)) if (!seen.has(n)) { seen.add(n); todo.push(n); } return seen; };
    const sp = map.spawn, all = reach(`${sp.x},${sp.y},${PLANT_START}`);
    for (const f of PLANT_FINDS) expect([...all].some(s => s.startsWith(`${f.x},${f.y},`)), f.id).toBe(true);
    // not without a button: the generator hall is shut as you come in
    const core = PLANT_FINDS.find(f => f.id === 'core')!;
    const noPress = new Set<string>([`${sp.x},${sp.y}`]), todo = [[sp.x, sp.y]];
    for (const [x, y] of todo) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x! + dx!},${y! + dy!}`; if (map.walk[y! + dy!]?.[x! + dx!] === '1' && !L[PLANT_START].has(k) && !noPress.has(k)) { noPress.add(k); todo.push([x! + dx!, y! + dy!]); } }
    expect(noPress.has(`${core.x},${core.y}`)).toBe(false);
    for (const s of all) { const out = reach(s); expect([...out].some(k => k.startsWith(`${sp.x},${sp.y},`)), s).toBe(true); }
  });
  it('nothing appears on a beam or a button', () => {
    const open = new Set(openTiles(map as never).map(p => p.join()));
    expect(open.size).toBeGreaterThan(150);
    for (const c of ['green', 'blue'] as Beam[]) { for (const [x, y] of BEAMS[c]) { expect(open.has(`${x},${y}`)).toBe(false); expect(open.has(`${x},${y + 1}`)).toBe(false); } for (const [x, y] of BUTTONS[c]) expect(open.has(`${x},${y}`)).toBe(false); }
  });
  it('finds pay once a day; legends stay legend-rare', () => {
    const m = { tp: 0 } as unknown as Meta;
    for (const f of PLANT_FINDS) { expect(takePlantFind(m, f.id, 20000)).toBeTruthy(); expect(takePlantFind(m, f.id, 20000)).toBeNull(); for (let d = 0; d < 60; d++) expect(lootText(plantLoot(f.id, d))).not.toMatch(/undefined/); }
    expect(WILD_PLACES).toContain(NEWMAUVILLE); expect(DOWSE_MAPS).toContain(NEWMAUVILLE); expect(WORLD.some(w => w.key === NEWMAUVILLE)).toBe(true);
    const here = WILD.filter(w => w.where.includes(NEWMAUVILLE as never));
    for (const sp of ['zapdos', 'regieleki']) { const w = here.find(x => x.sp === sp)!; expect(wildTier(w)).toBe('legend'); expect(w.boost).toBeUndefined(); }
  });
});
