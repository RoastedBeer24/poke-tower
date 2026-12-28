// 축사 · 버섯 재배장 · 풍차 as rooms (2026-12-28): the drawn maps, the cells the game knows (game/farmRooms.ts), the doors on the farm, and what a visitor is sent.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/ui/screens/Town', () => ({ spotReact: () => undefined, townFx: () => undefined, townPop: () => undefined }));
const cur = vi.hoisted(() => ({ meta: null as unknown }));
vi.mock('../src/ui/audio', () => ({ sfx: () => undefined, playCry: () => undefined }));
vi.mock('../src/ui/store', () => ({ currentSlot: () => ({ meta: cur.meta }), toast: () => undefined }));
vi.mock('../src/ui/save', () => ({ updateSlot: () => undefined }));
vi.mock('../src/ui/miniFx', () => ({ mini: { sound: () => undefined } }));
vi.mock('../src/ui/ask', () => ({ askYes: async () => true }));
vi.mock('../src/ui/components/BarnTab', () => ({ gatherNow: () => true, brushNow: () => 1 }));
vi.mock('../src/ui/components/MushTab', () => ({ pickNow: () => true }));
import { BARN_ROOM, FARM, FARM_ROOMS, HOME_MAPS, MILL_ROOM, MUSH_ROOM, cleanView, grinding, homeMapsAt, homeOf, homeView, newHome, onHomeMap, type HomeSave } from '../src/game/home';
import { BUILDINGS, BUILDING_WARPS, doorFront, lotsOf } from '../src/game/homeLots';
import { BARNS, feedLevel } from '../src/game/barn';
import { MUSHROOM_HOUSES, logPic, needMs, type ShroomLog } from '../src/game/mushroom';
import * as R from '../src/game/farmRooms';
import { DOWSE_MAPS, WILD_PLACES } from '../src/game/townLife';
import { createMon } from '../src/game/mon';
import { checkHomeView } from '../../server/src/home';
import { farmRoomSpots } from '../src/ui/home/farmRooms';
import type { Meta } from '../src/game/types';

const PUB = new URL('../public/', import.meta.url);
interface M { w: number; h: number; walk: string[]; scene?: string; warps: { x: number; y: number; to: string; id: number }[] }
const map = (k: string) => JSON.parse(readFileSync(new URL(`region/${k}.json`, PUB), 'utf8')) as M;
const open = (m: M, x: number, y: number) => m.walk[y]?.[x] === '1';
const chars = JSON.parse(readFileSync(new URL('town/chars/chars.json', PUB), 'utf8')) as Record<string, { w: number; h: number; frames: number; loop?: number }>;
/** cells one can walk to from the door with `shut` standing in the room */
const reach = (m: M, shut: Set<string>) => { const d = m.warps[0]!, seen = new Set([`${d.x},${d.y - 1}`]), st = [[d.x, d.y - 1]]; while (st.length) { const [x, y] = st.pop()!; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x! + i!, b = y! + j!, k = `${a},${b}`; if (open(m, a, b) && !shut.has(k) && !seen.has(k)) { seen.add(k); st.push([a, b]); } } } return seen; };
const HOUR = 3600_000;
function full(level: number): Meta {
  const h = newHome(), mons = ['miltank', 'chansey', 'wooloo', 'combee', 'mareep', 'blissey', 'vespiquen', 'whimsicott', 'parasect', 'breloom'].map(s => createMon(s, { level: 50 })), now = Date.now();
  const log = (c: ShroomLog['c'], k: number, sp?: 1): ShroomLog => ({ id: c + k, c, g: needMs(c) * k, n: 0, ...(sp ? { sp } : {}) });
  Object.assign(h, { barn: level, mush: level, mill: true, xp: 1e6, fodder: 40, barnMons: mons.slice(0, BARNS[level]!.slots).map(m => m.uid), mushMons: mons.slice(8).map(m => m.uid), hum: { w: 63, at: now },
    barnDay: Math.floor((now - new Date().getTimezoneOffset() * 60_000) / 86400_000), barnOut: { [mons[0]!.uid]: { g: 'milk', q: [1, 0, 0] }, [mons[3]!.uid]: { g: 'honey', q: [0, 1, 0] } },
    logs: [log('mushroom', 1), log('bigmushroom', 0.5), null, log('balm', 0.1, 1), ...(level > 1 ? [log('balm', 1), null, null, log('mushroom', 0.7)] : [])], machines: [{ p: 'flour', end: now + HOUR, id: 'a' }], petTick: now });
  return { tp: 0, home: h, storage: { mons, capacity: 0 } } as unknown as Meta;
}
const spotsOf = (meta: Meta, view: ReturnType<typeof cleanView> = null, night = false) => (cur.meta = meta, farmRoomSpots({ meta, h: view ? null : homeOf(meta), view, owner: '지우', night, out: new Set(), openMenu: () => undefined, now: () => homeOf(meta) }));

describe('축사 · 버섯 재배장 · 풍차 as rooms', () => {
  it('are drawn maps whose doors pair with the farm, wherever the building stands', () => {
    const farm = map(FARM);
    for (const [id, key] of [['barn', BARN_ROOM], ['mush', MUSH_ROOM], ['mill', MILL_ROOM]] as const) {
      const m = map(key), w = BUILDING_WARPS[id]!;
      expect(m.scene, key).toBeTruthy();
      expect(existsSync(new URL(`scenes/${key.replace(/\//g, '_')}.bin`, PUB)), key).toBe(true);
      expect(farm.warps[w], id).toMatchObject({ to: key, id: 0 });
      expect(m.warps.length).toBeGreaterThan(1);
      for (const q of m.warps) expect(q).toMatchObject({ to: FARM, id: w });
      // the farm's own cell of that warp is in the wood: shut until the game moves it to the building's door
      expect(open(farm, farm.warps[w]!.x, farm.warps[w]!.y)).toBe(false);
      expect(BUILDINGS[id].door).toBeTruthy();
    }
    const lots = lotsOf({ ...newHome(), barn: 1, mush: 1, mill: 1 } as unknown as HomeSave, 0, new Set());
    for (const id of ['barn', 'mush', 'mill'] as const) { const f = doorFront(id, lots[id]!)!; expect(open(farm, f[0], f[1]), id).toBe(true); }
  });
  it('count as home (visits, other players) but take no furniture and no wild Pokemon or finds', () => {
    for (const k of FARM_ROOMS) {
      expect(HOME_MAPS.has(k)).toBe(true); expect(onHomeMap(k)).toBe(true);
      for (let l = 0; l < 3; l++) expect(homeMapsAt(l).has(k)).toBe(false);
      expect((DOWSE_MAPS as readonly string[]).includes(k)).toBe(false);
      expect((WILD_PLACES as readonly string[]).includes(k)).toBe(false);
    }
  });
  it('have room for the enlarged buildings, everything within reach', () => {
    expect(R.BARN_BAYS.length).toBe(BARNS[2]!.slots); expect(R.MUSH_LOGS.length).toBe(MUSHROOM_HOUSES[2]!.logs);
    const barn = map(BARN_ROOM), mush = map(MUSH_ROOM), mill = map(MILL_ROOM);
    // a bay: the Pokemon's cell and its produce's are floor; with every bay taken each is still walked up to
    const shut = new Set(R.BARN_BAYS.flatMap(([x, y]) => [`${x},${y}`, `${x + 1},${y}`])), got = reach(barn, shut);
    for (const [x, y] of R.BARN_BAYS) { expect(open(barn, x, y) && open(barn, x + 1, y), `${x},${y}`).toBe(true); const way = y < 5 ? y + 1 : y - 1; expect(got.has(`${x},${way}`) && got.has(`${x + 1},${way}`), `bay ${x},${y}`).toBe(true); expect(open(barn, x, R.BALE_ROW)).toBe(true); }
    for (const [x, y] of R.BARN_TROUGHS) for (let k = 0; k < 4; k++) { expect(open(barn, x + k, y)).toBe(false); expect(got.has(`${x + k},${y - 1}`) || got.has(`${x + k},${y + 1}`)).toBe(true); }
    expect(got.has(`${R.BARN_LEDGER[0]},${R.BARN_LEDGER[1] + 1}`)).toBe(true);
    const g2 = reach(mush, new Set());
    for (const [x, y] of R.MUSH_LOGS) for (const k of [0, 1]) { expect(open(mush, x + k, y), `log ${x},${y}`).toBe(false); expect(g2.has(`${x + k},${y + 1}`)).toBe(true); }
    for (const [x, y] of [R.MUSH_BUTT, R.MUSH_DIAL, R.MUSH_VENT, R.MUSH_SPORES]) { expect(open(mush, x, y)).toBe(false); expect(g2.has(`${x},${y + 1}`)).toBe(true); }
    const g3 = reach(mill, new Set()), W = R.MILL_WORKS;
    for (let i = 0; i < W.w; i++) { for (let j = 0; j < W.h; j++) expect(open(mill, W.x + i, W.y + j)).toBe(false); expect(g3.has(`${W.x + i},${W.y + W.h}`)).toBe(true); }
    for (const [x, y] of [...R.MILL_SACKS, ...R.MILL_BINS]) expect(open(mill, x, y)).toBe(false);
    expect(g3.has(`${R.MILL_NOTE[0]},${R.MILL_NOTE[1] + 1}`)).toBe(true);
  });
  it('show what the save says: pictures that exist, one spot a cell, the closed bays and trestles', () => {
    for (const level of [1, 2]) {
      const meta = full(level), all = spotsOf(meta);
      for (const [key, l] of Object.entries(all)) {
        const seen = new Set<string>();
        for (const s of l) { expect(seen.has(`${s.x},${s.y}`), `${key} ${s.id}`).toBe(false); seen.add(`${s.x},${s.y}`); if (s.gfx && s.gfx !== 'none') { expect(chars[s.gfx], s.gfx).toBeTruthy(); expect(existsSync(new URL(`town/chars/${s.gfx}.png`, PUB)), s.gfx).toBe(true); } expect(s.talk().text.length).toBeGreaterThan(3); }
      }
      const barn = all[BARN_ROOM]!, mush = all[MUSH_ROOM]!;
      expect(barn.filter(s => s.kind === 'mon').length).toBe(BARNS[level]!.slots);
      expect(barn.filter(s => s.gfx === 'barn_bales').length).toBe(8 - BARNS[level]!.slots);
      expect(barn.filter(s => s.id.startsWith('barnout:')).map(s => s.gfx)).toEqual(['barn_milk', 'barn_honey']);
      expect(mush.filter(s => s.gfx === 'mush_rack').length).toBe(8 - MUSHROOM_HOUSES[level]!.logs);
      expect(mush.filter(s => s.kind === 'mon').length).toBe(2);
      // a ripe log is picked at once, the others talk
      expect(mush.filter(s => s.use && s.gfx !== 'none').map(s => s.gfx)).toEqual(level > 1 ? ['mush_mushroom_3', 'mush_balm_3'] : ['mush_mushroom_3']);
      expect(all[MILL_ROOM]!.find(s => s.id === 'millworks')!.gfx).toBe('mill_works');
    }
    const h = homeOf(full(1)); h.machines = [];
    expect(grinding(h)).toBe(false); h.fodder = 0; expect(feedLevel(h)).toBe(0); h.fodder = 5; expect(feedLevel(h)).toBe(1); h.fodder = 12; expect(feedLevel(h)).toBe(2);
    expect(logPic(null)).toBe('mush_log'); expect(logPic({ c: 'balm', g: needMs('balm') * 0.5, sp: 1 })).toBe('mush_balm_2s');
    expect(chars.mill_works!.loop).toBeGreaterThan(0);
  });
  it('are for looking only on a visit: the same things from the uploaded view, nothing to press', () => {
    const meta = full(2), sent = JSON.parse(JSON.stringify(homeView(meta))) as unknown, r = checkHomeView(sent);
    expect('view' in r).toBe(true);
    const v = cleanView(JSON.parse((r as { view: string }).view))!;
    expect(v.barnIn!.map(p => p.species)).toEqual(['miltank', 'chansey', 'wooloo', 'combee', 'mareep', 'blissey', 'vespiquen', 'whimsicott']);
    expect(v.barnIn![0]!.g).toBe('milk'); expect(v.keep!.length).toBe(2); expect(v.logs![0]).toBe('mush_mushroom_3'); expect(v.hum).toBe(60); expect(v.grind).toBe(1); expect(v.feed).toBe(2);
    for (const night of [false, true]) for (const l of Object.values(spotsOf(meta, v, night))) for (const s of l) { expect(s.use, s.id).toBeUndefined(); expect(s.talk().choices, s.id).toBeUndefined(); }
    // a view from an older page has none of it; a bad one is refused or cleaned
    const { barnIn, feed, logs, keep, hum, grind, ...old } = sent as Record<string, unknown>; void [barnIn, feed, logs, keep, hum, grind];
    expect('view' in checkHomeView(old)).toBe(true);
    for (const l of Object.values(spotsOf(meta, cleanView(old)!))) expect(l.length).toBeGreaterThan(0);
    expect('error' in checkHomeView({ ...old, barnIn: [{ species: '<img>', shiny: false, name: '' }] })).toBe(true);
    expect('error' in checkHomeView({ ...old, logs: Array(9).fill('mush_log') })).toBe(true);
    expect(cleanView({ ...old, logs: ['../x', 'mush_balm_3'], barnIn: [{ species: 'A B' }, { species: 'wooloo', g: 'gold' }] })).toMatchObject({ logs: ['mush_log', 'mush_balm_3'], barnIn: [{ species: 'wooloo', shiny: false, name: '' }] });
  });
});
