import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DIVES, FLOW_DIR, SEAFLOOR, SEA_FINDS, SEA_MAPS, SUNKSHIP, TRENCH, landingOf, ride, seaFindTaken, seaLoot, takeSeaFind } from '../src/game/seaLife';
import { DOWSE_MAPS, WILD, WILD_PLACES, WILD_PLACE_NAME, dowseLoot, lootText, openTiles, wildNow, type MapJson } from '../src/game/townLife';
import { placeOfMap, WORLD } from '../src/game/worldMap';
import { taxiBlock } from '../src/game/taxi';
import { species } from '../src/game/dex';
import { rollFind, findText } from '../src/game/followerFind';
import { GOOD_NAME, PRICE, homeOf } from '../src/game/home';
import type { Meta } from '../src/game/types';

const load = (k: string) => JSON.parse(readFileSync(`public/region/${k}.json`, 'utf8')) as Omit<MapJson, 'warps'> & { under?: boolean; surf?: string[]; water?: string[]; warps: { x: number; y: number; to: string; id: number }[]; flow?: string[] };
const meta = () => ({ tp: 100000 } as unknown as Meta);
const sea = load(SEAFLOOR);
const free = (x: number, y: number) => sea.walk[y]?.[x] === '1';

describe('해저 맵', () => {
  it('is under water, walked (not surfed), and joined up', () => {
    for (const k of SEA_MAPS) { const m = load(k); expect(m.under).toBe(true); expect(m.surf).toBeUndefined(); expect(m.walk.join('').split('1').length).toBeGreaterThan(200); }
    expect(sea.warps.map(w => w.to)).toEqual([TRENCH, SUNKSHIP, TRENCH]);
    expect(load(TRENCH).warps[0]!.to).toBe(SEAFLOOR);
    expect(load(SUNKSHIP).warps.every(w => w.to === SEAFLOOR)).toBe(true);
  });
  it('both protagonists have their diving gear in the field sheet layout (6 x 4 cells of 32 px)', () => {
    for (const g of ['m', 'f']) { const b = readFileSync(`public/town/chars/hero_${g}_dive.png`); expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([192, 128]); }
  });
  it('the ways down are open water beside walkable shore, the ways up open floor', () => {
    for (const d of DIVES) {
      const m = load(d.map);
      for (const { x, y, to } of d.edge) {
        expect(m.water![to[1]]![to[0]]).toBe('1');
        expect(Math.abs(to[0] - x) + Math.abs(to[1] - y)).toBe(1);
        expect(m.walk[y]![x]).toBe('0');
        expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => m.walk[y + dy!]?.[x + dx!] === '1')).toBe(true);
      }
      expect(m.walk[d.shore.y]![d.shore.x]).toBe('1');
      const l = landingOf(d);
      expect(free(l.x, l.y) && free(d.light[0], d.light[1])).toBe(true);
      expect(sea.flow![l.y]![l.x]).toBe('.');
    }
  });
  it('every current ends in still water, every find can be reached and left again (rides as Town plays them)', () => {
    const still = (p: string) => { const [x, y] = p.split(',').map(Number); return sea.flow![y!]![x!] === '.'; };
    const next = (p: string) => { const [x, y] = p.split(',').map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x! + dx!, y! + dy!] as const).filter(([a, b]) => free(a, b)).map(([a, b]) => ride(sea.flow!, free, a, b).join(',')); };
    const reach = (from: string) => { const seen = new Set([from]), todo = [from]; while (todo.length) for (const n of next(todo.pop()!)) if (!seen.has(n)) { seen.add(n); todo.push(n); } return seen; };
    const start = DIVES[0]!.light.join(','), all = reach(start);
    for (const p of all) expect(still(p)).toBe(true);
    for (const f of SEA_FINDS.filter(q => q.map === SEAFLOOR)) { expect(all.has(`${f.x},${f.y}`)).toBe(true); expect(reach(`${f.x},${f.y}`).has(start)).toBe(true); }
    for (const w of sea.warps) expect(free(w.x, w.y)).toBe(true);
    expect(sea.flow!.join('').replace(/\./g, '').split('').every(c => FLOW_DIR[c])).toBe(true);
  });
  it('the finds lie on open floor; nothing else is put in a current', () => {
    for (const f of SEA_FINDS) expect(load(f.map).walk[f.y]![f.x]).toBe('1');
    for (const [x, y] of openTiles(sea)) expect(sea.flow![y]![x]).toBe('.');
  });
});

describe('해저의 보물', () => {
  it('each once a day, new ones the next day, every kind of loot has a name', () => {
    const m = meta();
    for (const f of SEA_FINDS) {
      expect(takeSeaFind(m, f.id, 500)).toEqual(expect.objectContaining(seaLoot(f.id, 500)));
      expect(seaFindTaken(m, f.id, 500)).toBe(true);
      expect(takeSeaFind(m, f.id, 500)).toBeNull();
    }
    expect(takeSeaFind(m, 'chest', 501)).not.toBeNull();
    expect(m.stats?.seafind).toBe(5);
    for (let d = 0; d < 200; d++) {
      for (const f of SEA_FINDS) expect(lootText(seaLoot(f.id, d))).not.toMatch(/undefined/);
      for (const k of [SEAFLOOR, TRENCH]) expect(lootText(dowseLoot(`${d}:${k}:0`))).not.toMatch(/undefined/);
    }
  });
  it('heart scales go to the dig bag, scales and teeth to the item bag', () => {
    const m = meta();
    const day = [...Array(300).keys()].find(d => seaLoot('reef', d).kind === 'dig')!, l = seaLoot('reef', day) as { n: number };
    takeSeaFind(m, 'reef', day);
    expect(m.works!.dig!.treasure!.heart_scale).toBe(l.n);
    const d2 = [...Array(300).keys()].find(d => seaLoot('eddy', d).kind === 'held')!, h = seaLoot('eddy', d2) as { key: string };
    takeSeaFind(m, 'eddy', d2);
    expect(m.itemBag![h.key]).toBe(1);
  });
  it('a big pearl is a real good (the follower could hand over one with no name)', () => {
    expect(GOOD_NAME.bigpearl).toBe('큰진주');
    expect(PRICE.bigpearl).toBeGreaterThan(PRICE.pearl);
    for (let i = 0; i < 400; i++) expect(findText(rollFind('pickup', i))).not.toMatch(/undefined/);
    const m = meta(), day = [...Array(300).keys()].find(d => { const l = seaLoot('eddy', d); return l.kind === 'item'; })!;
    takeSeaFind(m, 'eddy', day);
    expect((homeOf(m).goods.bigpearl ?? 0) + homeOf(m).bag!.filter(b => b?.id === 'good:bigpearl').reduce((a, b) => a + b!.n, 0)).toBeGreaterThan(0);
  });
});

describe('해저의 포켓몬', () => {
  it('water dwellers only, legends in the trench, visitors out there', () => {
    for (const p of [SEAFLOOR, TRENCH] as const) {
      expect(WILD_PLACES).toContain(p); expect(DOWSE_MAPS).toContain(p); expect(WILD_PLACE_NAME[p]).toBeTruthy();
      const l = WILD.filter(w => w.where.includes(p));
      expect(l.length).toBeGreaterThan(20);
      for (const w of l) expect(species(w.sp).types.includes('Water') || ['dhelmise', 'skrelp', 'dragalge', 'dragalgepomona', 'malamar', 'lugia'].includes(w.sp), w.sp).toBe(true);
      expect(l.some(w => w.legend)).toBe(true);
      expect(l.map(w => w.sp)).toEqual(expect.arrayContaining(['clamperl', 'relicanth', 'lanturn']));
      expect(wildNow(p, 1_800_000_000_000, ['clear'], openTiles(load(p)), 1, 0, null, 5).length).toBeGreaterThan(0);
    }
  });
  it('on the map, but no taxi goes there or comes for you', () => {
    expect(WORLD.find(n => n.key === 'asdal/beach')!.links).toContain(SEAFLOOR);
    expect(placeOfMap(SUNKSHIP)!.key).toBe(SEAFLOOR);
    expect(taxiBlock(meta(), 'mauville', SEAFLOOR, true)).toMatch(/잠수/);
    expect(taxiBlock(meta(), TRENCH, 'mauville', true)).toMatch(/물 위로/);
    expect(taxiBlock(meta(), 'asdal/beach', 'mauville', true)).toBeNull();
  });
});
