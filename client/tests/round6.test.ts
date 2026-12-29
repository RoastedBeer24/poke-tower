// 등반 이벤트 방 · PC 키 · 파견 원정 · 다우징 · 야생 출몰 · 광장의 하루 (the 2026-12 round 6).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Meta, Mon } from '../src/game/types';
import { EVENTS, riddleOf, choiceLabel } from '../src/game/events';
import { newRun, DEFAULT_OPTIONS } from '../src/game/run';
import { Rng } from '../src/game/rng';
import { createMon } from '../src/game/mon';
import { DEFAULT_KEYS, KEY_ACTIONS } from '../src/ui/keymap';
import { tripBlock, startTrip, haulOf, collectTrip, activeTrips, PLACES, type Trip } from '../src/game/expedition';
import { openTiles, RESIDENTS, residentsOn, slotOf, dowseSpots, takeDowse, dowseLoot, lootText, wildNow, wildPool, noteSighting, WILD, WILD_WINDOW, WILD_PLACES, DOWSE_PER_MAP } from '../src/game/townLife';

import { species, ORIGINAL_SPECIES } from '../src/game/dex';
import { today } from '../src/game/tp';

const meta = (more: Partial<Meta> = {}): Meta => ({ tp: 0, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] }, ...more } as unknown as Meta);
const mon = (sp: string, uid = sp, extra: Partial<Mon> = {}): Mon => ({ uid, species: sp, level: 50, moves: [], ability: '', ...extra } as unknown as Mon);
const BAD = /\(를\)|\(가\)|\(는\)|\(을\)|\(으\)로|undefined|NaN/;

describe('등반 이벤트 방', () => {
  const ids = ['augtrader', 'crossroad', 'riddle', 'riddleq', 'fallentrainer', 'fallentrainer2', 'dojo', 'sealedchest', 'memoryspring'];
  it('every choice runs and says something in proper Korean', () => {
    for (const id of ids) {
      const ev = EVENTS.find(e => e.id === id)!;
      expect(ev, id).toBeTruthy();
      for (const c of ev.choices) for (let seed = 0; seed < 6; seed++) {
        const run = newRun({ ...DEFAULT_OPTIONS, augments: true }, [createMon('bulbasaur', { level: 20 }), createMon('pikachu', { level: 20 })], 'solo', seed);
        run.money = 5000; run.stage = 5; run.bag = { potion: 2, rarecandy: 1 };
        if ((ev.when && !ev.when(run)) || (c.enabled && !c.enabled(run))) continue;
        expect(choiceLabel(c, run)).not.toMatch(BAD);
        const res = c.run(run, new Rng(seed), run.party[0]);
        expect(res.text.length, `${id}/${choiceLabel(c, run)}`).toBeGreaterThan(3);
        expect(res.text).not.toMatch(BAD);
      }
    }
  });
  it('the riddle is fixed by the run state and has one right answer among four', () => {
    for (let s = 1; s < 40; s++) {
      const a = riddleOf(s), b = riddleOf(s);
      expect(a).toEqual(b);
      expect(a.opts.length).toBe(4);
      expect(new Set(a.opts).size).toBe(4);
      expect(a.ok).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('PC 키', () => {
  it('the farm keys can be remapped and have defaults', () => {
    expect(DEFAULT_KEYS.bag).toBe('e');
    expect(KEY_ACTIONS.some(([a]) => a === 'bag')).toBe(true);
    const keys = Object.values(DEFAULT_KEYS);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('파견 원정', () => {
  const box = (): Meta => meta({ storage: { capacity: 30, mons: [mon('geodude', 'a'), mon('onix', 'b'), mon('machop', 'c'), mon('pikachu', 'd'), mon('eevee', 'e', { trialDay: today() })] } } as Partial<Meta>);
  it('blocks bad teams', () => {
    const m = box();
    expect(tripBlock(m, 'ridge', ['a', 'b'], 1)).toMatch(/3마리/);
    expect(tripBlock(m, 'ridge', ['a', 'b', 'e'], 1)).toMatch(/체험/);
    expect(tripBlock(m, 'ridge', ['a', 'b', 'c'], 2)).toMatch(/시간/);
    expect(tripBlock(m, 'ridge', ['a', 'b', 'c'], 1)).toBe('');
    startTrip(m, 'ridge', ['a', 'b', 'c'], 1, 1000);
    expect(tripBlock(m, 'forest', ['a', 'd', 'b'], 1)).toMatch(/이미 원정 중/);
    expect(tripBlock(m, 'forest', ['a', 'd', 'b'], 1)).not.toMatch(BAD);
  });
  it('the haul is fixed by the trip and grows with fit and length', () => {
    const t = (place: Trip['place'], sp: string[], h: number): Trip => ({ id: 'x1', place, uids: ['a', 'b', 'c'], sp, start: 0, h });
    expect(haulOf(t('ridge', ['geodude', 'onix', 'machop'], 4))).toEqual(haulOf(t('ridge', ['geodude', 'onix', 'machop'], 4)));
    const ores = (h: ReturnType<typeof haulOf>) => Object.values(h.ore).reduce((a, b) => a + (b ?? 0), 0);
    let fit = 0, unfit = 0, long = 0;
    for (let i = 0; i < 40; i++) {
      const id = `t${i}`;
      fit += ores(haulOf({ ...t('ridge', ['geodude', 'onix', 'machop'], 1), id }));
      unfit += ores(haulOf({ ...t('ridge', ['pikachu', 'eevee', 'togepi'], 1), id }));
      long += ores(haulOf({ ...t('ridge', ['geodude', 'onix', 'machop'], 8), id }));
    }
    expect(fit).toBeGreaterThan(unfit);
    expect(long).toBeGreaterThan(fit * 3);
    for (const p of Object.keys(PLACES)) expect(species(p === 'ridge' ? 'onix' : 'pikachu').exists).toBe(true);
  });
  it('a finished trip is collected once and writes the diary', () => {
    const m = box();
    const tr = startTrip(m, 'ridge', ['a', 'b', 'c'], 1, 0)!;
    expect(collectTrip(m, tr.id, 1000)).toBeNull();          // not back yet
    expect(collectTrip(m, tr.id, 3600_000)).not.toBeNull();
    expect(collectTrip(m, tr.id, 3600_000)).toBeNull();      // once
    expect(activeTrips(m)).toEqual([]);
    expect((m.storage!.mons[0] as Mon).diary?.some(d => d.k === 'trip')).toBe(true);
  });
});

const walk = (map: string) => JSON.parse(readFileSync(new URL(`../public/town/${map}.json`, import.meta.url), 'utf8')) as { pad: number; walk: string[]; warps: { x: number; y: number }[] };
describe('광장의 하루', () => {
  it('every stop is on open floor, off the doors', () => {
    for (const r of RESIDENTS) for (const st of [...Object.values(r.at), ...Object.values(r.wet ?? {})]) {
      if (!st) continue;
      const m = walk(st.map);
      expect(m.walk[st.y + m.pad][st.x + m.pad], `${r.id} ${st.map} ${st.x},${st.y}`).toBe('1');
      expect(m.warps.some(w => Math.abs(w.x - m.pad - st.x) + Math.abs(w.y - m.pad - st.y) <= 1), `${r.id} by a door`).toBe(false);
    }
  });
  it('people move through the day and shelter from rain', () => {
    expect(slotOf(3)).toBe('late'); expect(slotOf(9)).toBe('morning'); expect(slotOf(18)).toBe('evening');
    const dal = (slot: Parameters<typeof residentsOn>[1], wet: boolean) => ['mauville', 'corner', 'mart'].find(m => residentsOn(m, slot, wet).some(s => s.r.id === 'life_dal'));
    expect(dal('morning', false)).toBe('mauville');
    expect(dal('evening', false)).toBe('corner');
    expect(dal('morning', true)).toBe('mart');
    expect(dal('night', false)).toBeUndefined();
  });
});

describe('다우징', () => {
  const tiles: [number, number][] = [];
  for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) tiles.push([x, y]);
  it('the same spots on every device, apart, three a map', () => {
    const a = dowseSpots(100, 'mauville', tiles), b = dowseSpots(100, 'mauville', tiles);
    expect(a).toEqual(b);
    expect(a.length).toBe(DOWSE_PER_MAP);
    for (const p of a) for (const q of a) if (p !== q) expect(Math.abs(p.x - q.x) + Math.abs(p.y - q.y)).toBeGreaterThanOrEqual(8);
    expect(dowseSpots(101, 'mauville', tiles)).not.toEqual(a);
  });
  it('a find is picked up once a day and pays', () => {
    const m = meta();
    const [s] = dowseSpots(100, 'asdal/underground', tiles);
    const loot = takeDowse(m, s.id, 100);
    expect(loot).not.toBeNull();
    expect(takeDowse(m, s.id, 100)).toBeNull();
    expect(takeDowse(m, s.id, 101)).toBeNull();   // yesterday's spot
    for (let i = 0; i < 60; i++) for (const map of ['mauville', 'asdal/beach', 'asdal/underground']) expect(lootText(dowseLoot(`${i}:${map}:0`))).not.toMatch(BAD);
  });
  it('the real maps have room for them', () => {
    const m = walk('mauville') as unknown as Parameters<typeof openTiles>[0];
    const t = openTiles({ ...m, w: m.walk[0].length, h: m.walk.length });
    expect(t.length).toBeGreaterThan(300);
    expect(dowseSpots(5, 'mauville', t).length).toBe(3);
  });
});

describe('야생 출몰 · 목격 도감', () => {
  const tiles: [number, number][] = [[1, 1], [2, 2], [3, 3], [4, 4]];
  it('the same visitors on every device within a window', () => {
    const t = Date.UTC(2026, 11, 20, 3, 0);
    expect(wildNow('mauville', t, 'clear', tiles)).toEqual(wildNow('mauville', t + 60_000, 'clear', tiles));
    let seen = 0;
    for (let i = 0; i < 50; i++) seen += wildNow('mauville', t + i * WILD_WINDOW, 'clear', tiles).length;
    expect(seen).toBeGreaterThan(20);
  });
  it('pools follow time, weather and month', () => {
    expect(wildPool('mauville', 'night', 'clear', 6).some(w => w.sp === 'hoothoot')).toBe(true);
    expect(wildPool('mauville', 'day', 'clear', 6).some(w => w.sp === 'hoothoot')).toBe(false);
    expect(wildPool('mauville', 'day', 'rain', 6).some(w => w.sp === 'lotad')).toBe(true);
    expect(wildPool('mauville', 'day', 'clear', 4).some(w => w.sp === 'cottonee')).toBe(true);
    expect(wildPool('mauville', 'day', 'clear', 8).some(w => w.sp === 'cottonee')).toBe(false);
    for (const slot of ['late', 'dawn', 'morning', 'day', 'evening', 'night'] as const) for (const p of ['mauville', 'asdal/beach', 'asdal/underground'] as const) expect(wildPool(p, slot, 'clear', 7).length, `${p} ${slot}`).toBeGreaterThan(1);
    for (const w of WILD) expect(species(w.sp).exists, w.sp).toBe(true);
    // every kind can be drawn in town (a follower sprite of it or its base form)
    const follow = JSON.parse(readFileSync('public/town/follow/index.json', 'utf8')) as Record<string, unknown>;
    for (const w of WILD) expect(!!(follow[species(w.sp).id] ?? follow[species(species(w.sp).baseSpecies).id]), w.sp).toBe(true);
    expect(new Set(WILD.map(w => w.sp)).size).toBeGreaterThan(250);
    expect(WILD.filter(w => w.legend).length).toBeGreaterThan(20);
    // every original Pokemon with a town sprite turns up somewhere outdoors (owner's call)
    const kinds = new Set(WILD.map(w => species(w.sp).id));
    for (const id of ORIGINAL_SPECIES) if (follow[id] && !species(id).battleOnly && !['koraidon', 'miraidon', 'terapagos'].includes(id) /* raids only */) expect(kinds.has(id), id).toBe(true);
    for (const p of WILD_PLACES) expect(WILD.filter(w => w.where.includes(p)).length, p).toBeGreaterThanOrEqual(40);
  });
  it('legends are rare and shinies show up now and then', () => {
    const big: [number, number][] = Array.from({ length: 200 }, (_, i) => [i % 20, Math.floor(i / 20)]);
    let all = 0, legend = 0, shiny = 0;
    for (let i = 0; i < 4000; i++) for (const p of ['mauville', 'asdal/beach', 'asdal/underground'] as const) for (const v of wildNow(p, Date.UTC(2026, 3, 1) + i * WILD_WINDOW, 'clear', big)) { all++; if (v.legend) legend++; if (v.shiny) shiny++; }
    expect(legend / all).toBeLessThan(0.01);
    expect(legend).toBeGreaterThan(0);
    expect(shiny / all).toBeGreaterThan(0.003);
    expect(shiny / all).toBeLessThan(0.02);
  });
  it('a sighting counts once a window', () => {
    const m = meta();
    expect(noteSighting(m, 'pidgey', 5, 10)).toEqual({ first: true, counted: true, firstShiny: false });
    expect(noteSighting(m, 'pidgey', 5, 10)).toEqual({ first: false, counted: false, firstShiny: false });
    expect(noteSighting(m, 'pidgey', 6, 11, true)).toEqual({ first: false, counted: true, firstShiny: true });
    expect(noteSighting(m, 'pidgey', 7, 12)).toEqual({ first: false, counted: true, firstShiny: false });
    expect(m.sightings!.pidgey).toMatchObject({ n: 3, d: 10, shiny: true });
  });
});

describe('추측 게임에는 원작 포켓몬만', () => {
  it('no 포모나 region forms in the quiz / high-low pool', async () => {
    const { ORIGINAL_SPECIES } = await import('../src/game/dex');
    expect(ORIGINAL_SPECIES.some(id => id.endsWith('pomona'))).toBe(false);
    expect(ORIGINAL_SPECIES.length).toBeGreaterThan(1000);
  });
});
