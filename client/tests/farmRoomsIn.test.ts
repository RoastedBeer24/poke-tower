// The farm's buildings from inside (ui/farm/rooms.ts): the drawn rooms' cells and what the game stands in them.
import { describe, it, expect, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
vi.mock('../src/ui/screens/Town', () => ({ spotReact: () => undefined }));
vi.mock('../src/ui/audio', () => ({ sfx: () => undefined, playCry: () => undefined }));
vi.mock('../src/ui/farm/CrewPage', () => ({ doing: () => '일하는 중' }));
import { BARN_ROOM, FARM, GREEN, MILL_ROOM, MUSH_ROOM, homeOf } from '../src/game/home';
import { MUSHY } from '../src/game/farm/engine';
import { farmOf } from '../src/game/farm/farm';
import { doorOf } from '../src/game/farm/build';
import type { BuildId } from '../src/game/farm/types';
import { ROOM_OF, logPic, roomDoors, roomSpots } from '../src/ui/farm/rooms';
import { cropGfx } from '../src/ui/farm/cropGfx';
import { createMon } from '../src/game/mon';
import { storageOf } from '../src/game/storage';
import { emptyMeta } from '../src/ui/save';

const map = (k: string) => JSON.parse(readFileSync(`public/region/${k}.json`, 'utf8')) as { w: number; h: number; walk: string[]; warps: { x: number; y: number; to: string; id: number }[] };
const pic = (g: string) => g === 'none' || existsSync(`public/town/chars/${g}.png`);
function full(lv: number) {
  const m = emptyMeta(); homeOf(m); const f = farmOf(m), mons = ['miltank', 'chansey', 'wooloo', 'combee', 'mareep', 'blissey', 'vespiquen', 'whimsicott', 'machamp', 'breloom'].map(s => createMon(s, { level: 50 }));
  storageOf(m).mons.push(...mons); let x = 24; for (const b of ['green', 'barn', 'mush', 'mill'] as BuildId[]) { f.build[b] = { lv: b === 'green' || b === 'mill' ? 1 : lv, x, y: 20 }; x += 6; }
  f.barn = mons.slice(0, lv * 4).map(q => ({ u: q.uid, d: 0 })); f.fodder = 40; f.craft = [{ p: 'flour', left: 1, s: 0 }];
  f.cells.green = Array.from({ length: 24 }, (_, i) => (i % 5 ? { s: i % 3 ? 3 : 4, c: 'tomato', st: 1 } : { s: 1 })) as never; f.cells.mush = Array.from({ length: 24 }, (_, i) => ({ s: i % 4 ? 3 : 4, c: 'balm', st: i % 3 })) as never;
  f.crew = [{ u: mons[8]!.uid, x: 0, y: 0, e: 50, k: { j: 'water', z: 'green', i: 9, a: 0, m: 0, e: 9e15, x: 0, y: 0 } }, { u: mons[9]!.uid, x: 0, y: 0, e: 50, k: { j: 'pick', z: 'mush', i: 1, a: 0, m: 0, e: 9e15, x: 0, y: 0 } }] as never;
  return { m, f };
}
const spots = (key: string, lv: number, night = false) => { const { m, f } = full(lv); return roomSpots(key, { meta: m, f, night, wet: false, cropGfx, openMenu: () => undefined }); };

describe('the farm’s buildings from inside', () => {
  it('one comes in on open floor and goes out by the building’s own door', () => {
    const { f } = full(1), doors = roomDoors(f);
    for (const [b, r] of Object.entries(ROOM_OF)) { const g = map(r.map); expect(g.walk[r.at.y]![r.at.x], b).toBe('1'); for (const w of g.warps) { expect(w.to, b).toBe(FARM); expect(w.id, b).toBe(r.out); } const [x, y] = doorOf(f, b as BuildId); expect(doors[r.out]).toEqual([x, y - 1]); }
  });
  it('everything has a picture, words, a cell of its own inside the room, and leaves the way to the door open', () => {
    for (const lv of [1, 2]) for (const night of [false, true]) for (const key of [GREEN, BARN_ROOM, MUSH_ROOM, MILL_ROOM]) {
      const g = map(key), l = spots(key, lv, night), shut = new Set(l.filter(s => s.kind !== 'mon' && !s.flat).map(s => `${s.x},${s.y}`)); expect(l.length, key).toBeGreaterThan(3);
      expect(new Set(l.map(s => s.id)).size, key).toBe(l.length);
      for (const s of l) { expect(s.x >= 0 && s.y >= 0 && s.x < g.w && s.y < g.h, `${key} ${s.id}`).toBe(true); expect(pic(s.gfx ?? 'none'), `${key} ${s.gfx}`).toBe(true); const t = s.talk!() as { text: string }; if (s.hint !== 'none') expect(t.text, s.id).toBeTruthy(); expect(t.text).not.toMatch(/undefined|NaN/); if (s.kind === 'mon') expect(g.walk[s.y]![s.x], `${key} ${s.id}`).toBe('1'); }
      const d = g.warps[0]!, seen = new Set([`${d.x},${d.y - 1}`]), st = [[d.x, d.y - 1]]; while (st.length) { const [x, y] = st.pop()!; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x! + i!},${y! + j!}`; if (!seen.has(k) && !shut.has(k) && g.walk[y! + j!]?.[x! + i!] === '1') { seen.add(k); st.push([x! + i!, y! + j!]); } } }
      for (const s of l) if (s.hint !== 'none') expect([[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]].some(([i, j]) => seen.has(`${s.x + i!},${s.y + j!}`)) || l.some(o => o.id.replace(/[:\d].*/, '') === s.id.replace(/[:\d].*/, '') && o !== s), `${key} ${s.id} can be reached`).toBe(true);
    }
  });
  it('by day the barn’s Pokemon are out on the grass; workers show where they work; logs show their fullest mushroom', () => {
    expect(spots(BARN_ROOM, 2).filter(s => s.kind === 'mon')).toHaveLength(0); expect(spots(BARN_ROOM, 2, true).filter(s => s.kind === 'mon')).toHaveLength(8);
    expect(spots(GREEN, 1).find(s => s.kind === 'mon')).toMatchObject({ species: 'machamp', x: 7, y: 5 });
    expect(logPic([])).toBe('mush_log'); for (const c of MUSHY) for (const st of [0, 1, 2]) expect(pic(logPic([{ s: 3, c, st } as never]))).toBe(true); expect(logPic([{ s: 3, c: 'balm', st: 0 }, { s: 4, c: 'mushroom' }] as never)).toBe('mush_mushroom_3');
  });
});
