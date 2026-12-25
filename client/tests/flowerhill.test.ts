import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { WILD, WILD_PLACES, placeWeather } from '../src/game/townLife';
import { WORLD } from '../src/game/worldMap';

const DIR = 'public/region/asdal/';
describe('꽃밭 언덕', () => {
  it('has its four seasonal looks and joins the marsh both ways', () => {
    for (const s of ['spring', 'summer', 'autumn', 'winter']) for (const l of ['below', 'above']) expect(existsSync(`${DIR}flowerhill_${s}_${l}.png`), s + l).toBe(true);
    const fh = JSON.parse(readFileSync(DIR + 'flowerhill.json', 'utf8')), sw = JSON.parse(readFileSync(DIR + 'swamp.json', 'utf8'));
    expect(fh.warps.filter((w: { to: string }) => w.to === 'asdal/swamp').length).toBe(2);
    expect(sw.warps.filter((w: { to: string }) => w.to === 'asdal/flowerhill').length).toBe(2);
  });
  it('is a wild place on the world map with flower Pokemon', () => {
    expect(WILD_PLACES).toContain('asdal/flowerhill');
    const n = WORLD.find(w => w.key === 'asdal/flowerhill')!;
    expect(n.links).toContain('asdal/swamp');
    expect(WORLD.find(w => w.key === 'asdal/swamp')!.links).toContain('asdal/flowerhill');
    const here = WILD.filter(w => w.where.includes('asdal/flowerhill')).map(w => w.sp);
    for (const sp of ['flabebe', 'floette', 'florges', 'comfey', 'shaymin']) expect(here).toContain(sp);
    expect(['rain', 'snow', 'fog', null]).toContain(placeWeather('asdal/flowerhill'));
  });
});

import { noteSize, heightCm, backfillSizes } from '../src/game/catch';
import { recordsOf, cleanRecords } from '../src/game/compare';
import type { Meta } from '../src/game/types';
describe('포획 크기 기록판', () => {
  it('keeps the biggest and smallest of each kind and says when a later catch breaks one', () => {
    const meta = { sightings: { pikachu: { n: 3, d: 1, c: 1 } } } as unknown as Meta;
    expect(noteSize(meta, 'pikachu', 120)).toMatchObject({ big: false, small: false });   // the first catch is no news
    meta.sightings!.pikachu!.c = 2;
    expect(noteSize(meta, 'pikachu', 200)).toMatchObject({ big: true, small: false });
    meta.sightings!.pikachu!.c = 3;
    expect(noteSize(meta, 'pikachu', 10)).toMatchObject({ big: false, small: true });
    expect(meta.sightings!.pikachu).toMatchObject({ big: 200, small: 10 });
    expect(heightCm('pikachu', 0)).toBe(32);
    expect(heightCm('pikachu', 255)).toBe(48);
    const r = cleanRecords(JSON.parse(JSON.stringify(recordsOf(meta))))!;
    expect(r.size).toEqual({ pikachu: [200, 10] });
    expect(cleanRecords({ ...r, size: { 'Bad Key': [1, 2], eevee: [999, -4] } })!.size).toEqual({ eevee: [255, 0] });
  });
  it('fills the records from the box for old saves', () => {
    const meta = { sightings: { eevee: { n: 1, d: 1, c: 2 } }, storage: { capacity: 30, mons: [{ species: 'eevee', scale: 40, rec: { from: '야생 포획' } }], ranch: [{ species: 'eevee', scale: 230, rec: { from: '우두머리 포획' } }] } } as unknown as Meta;
    backfillSizes(meta);
    backfillSizes(meta);
    expect(meta.sightings!.eevee).toMatchObject({ big: 230, small: 40 });
  });
});
