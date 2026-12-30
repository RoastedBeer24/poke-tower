// 마이 하우스's buildings in the tilted view: each is a drawing of its own (tools/pixtown/prefabs/homefarm.mjs) that the town stands on the lot the player chose.
// So are the pieces of furniture whose old pictures were views from straight above (prefabs/decor.mjs).
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { inflateSync } from 'zlib';
import lots from '../src/data/farmlots.json';
import { DECOR } from '../src/game/home';
import marks from '../src/data/prefabs.json';

const BUILDINGS = Object.fromEntries(Object.entries(lots as Record<string, { w: number; h: number }>).map(([gfx, l]) => [gfx, { gfx, w: l.w, h: l.h }]));
const headOf = (gfx: string) => { const b = inflateSync(readFileSync(`public/scenes/prefab_${gfx}.bin`)); return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()) as { lot: [number, number]; anchor?: number; shade: number[][]; lights: number[][]; spin?: { pic: string; n: number; w: number } }; };
/** what the game stands in the farm buildings' rooms (ui/home/farmRooms.ts): pictures in the plain look, bodies of the same name in the HD look (prefabs/homebits.mjs) */
const BIT = /^(barn|mush|mill)_/;

describe('farm buildings in the tilted view', () => {
  it('every building has a drawing, made for its lot', () => {
    for (const [id, b] of Object.entries(BUILDINGS)) {
      expect((marks as Record<string, string>)[b.gfx], id).toMatch(/^[0-9a-f]{8}$/);
      expect(existsSync(`public/scenes/prefab_${b.gfx}.bin`), id).toBe(true);
      expect(headOf(b.gfx).lot, id).toEqual([b.w, b.h]);
    }
  });
  it('every other drawing is a piece of furniture, as big as the tiles it stands on', () => {
    const used = new Set(Object.values(BUILDINGS).map(b => b.gfx));
    for (const k of Object.keys(marks)) {
      if (used.has(k) || k.startsWith('hf_') || k.startsWith('den_') || k.startsWith('sh_') || BIT.test(k)) continue;   // hf_* = the new farm's buildings (tests/homeFarm.test.ts), den_* = the raid dens (tests/dens.test.ts), sh_* = what stands in 깊은 갱도
      const d = DECOR[k]; expect(d, k).toBeTruthy();
      const xs = [0, ...(d!.foot ?? []).map(f => f[0])], ys = [0, ...(d!.foot ?? []).map(f => f[1])], w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1, head = headOf(k);
      expect(head.lot, k).toEqual([w, h]);
      expect(Math.max(...ys), k).toBe(0);   // a piece's own tile is in its south row
      expect(head.anchor ?? Math.floor(w / 2), k).toBe(Math.abs(Math.min(...xs)));
    }
  });
  it('all furniture has a body for the HD look, but for dolls, cushions and whatever shows a Pokemon or a Poke Ball', () => {
    const kept = /^decor_(pokemon_(desk|chair)|round_tv|cute_tv|g_ball|g_glass|\w+_poster)$/;
    for (const [id, d] of Object.entries(DECOR)) {
      const own = id in marks, sprite = d.cat === 'doll' || d.cat === 'cushion' || kept.test(id);
      expect(own, id).toBe(!sprite);
      if (own) expect(existsSync(`public/scenes/hd/prefab_${id}_2.bin`), id).toBe(true);
    }
  });
  it('every picture of the farm buildings\' rooms has a body, and every room its files for the HD look', () => {
    const chars = JSON.parse(readFileSync('public/town/chars/chars.json', 'utf8')) as Record<string, unknown>;
    for (const id of Object.keys(chars).filter(k => BIT.test(k) && k !== 'mill_sails')) { expect(id in marks, id).toBe(true); expect(existsSync(`public/scenes/hd/prefab_${id}_2.bin`), id).toBe(true); }
    for (const r of ['home_cabin', 'home_1f', 'home_1f2', 'home_2f', 'home_green', 'home_barn', 'home_mush', 'home_mill']) {
      const map = JSON.parse(readFileSync(`public/region/asdal/${r}.json`, 'utf8')) as { variants?: Record<string, string>; floors?: number };
      for (const v of ['', ...Object.keys(map.variants ?? {}).map(k => `_${k}`)]) for (const n of [1, 2]) expect(existsSync(`public/scenes/hd/asdal_${r}${v}_${n}.bin`), `${r}${v} ${n}`).toBe(true);
      for (let i = 0; i < (map.floors ?? 0); i++) expect(existsSync(`public/region/asdal/skins/${r}_f${i}_hd.png`), `${r} floor ${i}`).toBe(true);
    }
  });
  it('shadows and lights stay by their building', () => {
    for (const b of Object.values(BUILDINGS)) { const h = headOf(b.gfx), W = b.w * 16, D = b.h * 16;
      for (const [x, y, rx, ry, k] of h.shade) { expect(x! - rx!, b.gfx).toBeGreaterThan(-8); expect(x! + rx!, b.gfx).toBeLessThan(W + 24); expect(y! + ry!, b.gfx).toBeLessThan(8); expect(y! - ry!, b.gfx).toBeGreaterThan(-D - 8); expect(k!).toBeGreaterThan(0.5); }
      for (const [x, y] of h.lights) { expect(x!, b.gfx).toBeGreaterThan(0); expect(x!, b.gfx).toBeLessThan(W); expect(y!, b.gfx).toBeLessThan(10); } }
  });
  it('the windmill has its sails', () => {
    const s = headOf('hf_mill').spin!; expect(s).toBeTruthy();
    const png = readFileSync(`public/town/chars/${s.pic}.png`);
    expect(png.readUInt32BE(16)).toBe(s.n * s.w); expect(png.readUInt32BE(20)).toBe(s.w);
  });
});
