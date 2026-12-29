// Every way between two maps keeps its direction (owner's report, 2026-12: you walked up into the mine and came out facing down):
// where you arrive, you face a way you could have walked INTO the door you took. Also the drawn maps' shallow water and bridges.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { aquatic, wetTiles, openTiles, wildNow, type MapJson } from '../src/game/townLife';

type Dir = 'up' | 'down' | 'left' | 'right';
interface M extends MapJson { outdoor?: boolean; spawn?: { x: number; y: number }; warps: { x: number; y: number; to: string; id: number; dir?: Dir }[]; water?: string[]; spans?: { x: number; y: number; w: number; h: number; dir: 'x' | 'y'; low: string[]; z: number }[] }
const PUB = new URL('../public/', import.meta.url);
const maps: Record<string, M> = {};
for (const f of readdirSync(new URL('region/asdal/', PUB))) if (f.endsWith('.json') && f !== 'index.json') maps['asdal/' + f.slice(0, -5)] = JSON.parse(readFileSync(new URL('region/asdal/' + f, PUB), 'utf8'));
maps.mauville = JSON.parse(readFileSync(new URL('town/mauville.json', PUB), 'utf8'));
const D: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const open = (m: M, x: number, y: number) => m.walk[y]?.[x] === '1';
/** the ways you can walk into a warp cell */
const into = (m: M, w: { x: number; y: number }) => (Object.keys(D) as Dir[]).filter(d => open(m, w.x - D[d][0], w.y - D[d][1]));
/** which way you face after arriving at a warp (Town.tsx's rule) */
const facing = (m: M, w: M['warps'][number]): Dir => w.dir ?? (m.outdoor ? 'down' : 'up');
// the house's inner stairs are fixed room cells (two stair heads side by side)
const SKIP = new Set(['asdal/home_1f2:2', 'asdal/home_2f:0']);

describe('ways between maps', () => {
  it('lead on in the direction you walked', () => {
    const bad: string[] = [];
    for (const [key, m] of Object.entries(maps)) m.warps.forEach((w, i) => {
      if (w.x < 0 || !w.to || SKIP.has(`${key}:${i}`)) return;
      const tm = maps[w.to]; if (!tm) return;   // rooms of Emerald's own (the tower lobby, shops): doors
      if (w.to === 'asdal/home_farm' && w.id >= 3) return;   // the farm's buildings stand where the player put them (tests/farmRoomsIn.test.ts)
      const t = tm.warps[w.id]; if (!t || t.x < 0) { bad.push(`${key} ${i}: no warp ${w.id} in ${w.to}`); return; }
      const ways = into(m, w), f = facing(tm, t);
      if (ways.length && !ways.includes(f)) bad.push(`${key} ${i} (${w.x},${w.y}) walked ${ways.join('/')} → ${w.to} facing ${f}`);
    });
    expect(bad).toEqual([]);
  });
  it('the mine is entered from its south end and its shaft from the north', () => {
    const ug = maps['asdal/underground'], w = ug.warps[0];
    expect(w.dir).toBe('up'); expect(w.y).toBe(ug.h - ug.pad - 1);
    expect(open(ug, w.x, w.y - 1)).toBe(true);
    expect(maps.mauville.warps[8].dir).toBe('down');
    const sh = ug.warps[1]; expect(sh.dir).toBe('up'); expect(open(ug, sh.x, sh.y - 1)).toBe(true); expect(open(ug, sh.x, sh.y + 1)).toBe(false);
  });
});

describe('shallow water', () => {
  it('is water beside a shore, never ground, a warp or the cell beside a pier', () => {
    let n = 0;
    for (const [key, m] of Object.entries(maps)) {
      if (!m.shallow) continue;
      n++;
      expect(m.under, key).toBeFalsy();
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.shallow[y]?.[x] === '1') {
        expect(m.walk[y][x], `${key} ${x},${y} is ground`).toBe('0');
        expect(m.water?.[y]?.[x], `${key} ${x},${y} is no water`).toBe('1');
        expect(m.warps.some(w => w.x === x && w.y === y), `${key} ${x},${y} is a warp`).toBe(false);
        // within four cells of ground
        let near = false; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (Math.abs(i) + Math.abs(j) <= 4 && open(m, x + i, y + j)) near = true;
        expect(near, `${key} ${x},${y} is far out`).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(5);
    expect(maps['asdal/home_farm'].shallow).toBeUndefined();   // the farm pond stays as it was
    expect(maps['asdal/snowfield'].shallow).toBeUndefined();   // a frozen lake
  });
  it('swimmers show themselves in the water, the others on the ground', () => {
    for (const sp of ['magikarp', 'gyarados', 'tentacool', 'lapras', 'wailmer', 'kyogre', 'finneon', 'staryu']) expect(aquatic(sp), sp).toBe(true);
    for (const sp of ['pikachu', 'psyduck', 'squirtle', 'marill', 'empoleon', 'geodude', 'wingull']) expect(aquatic(sp), sp).toBe(false);
    const m = maps['asdal/beach'], tiles = openTiles(m), wet = wetTiles(m);
    expect(wet.length).toBeGreaterThan(40);
    const land = new Set(tiles.map(t => t.join())), sea = new Set(wet.map(t => t.join()));
    for (const k of sea) expect(land.has(k)).toBe(false);
    let swam = 0;
    for (let i = 0; i < 1500; i++) for (const v of wildNow('asdal/beach', Date.UTC(2026, 5, 1) + i * 7 * 60_000, null as never, tiles, 1, 0, null, 7, wet)) {
      if (aquatic(v.sp)) { swam++; expect(v.sea, v.sp).toBe(true); expect(sea.has(`${v.x},${v.y}`), `${v.sp} at ${v.x},${v.y}`).toBe(true); }
      else { expect(v.sea).toBeUndefined(); expect(land.has(`${v.x},${v.y}`)).toBe(true); }
    }
    expect(swam).toBeGreaterThan(20);
    expect(wetTiles(maps['asdal/seafloor'])).toEqual([]);
  });
});

describe('bridges walked under', () => {
  it("the desert's gorge passes under its bridge", () => {
    const m = maps['asdal/desert'], q = m.spans?.[0];
    expect(q).toBeTruthy();
    expect(q!.dir).toBe('x');
    const col = q!.x + q!.low[0].indexOf('1');
    expect(q!.low.every(r => r[col - q!.x] === '1')).toBe(true);
    expect(open(m, col, q!.y - 1)).toBe(true); expect(open(m, col, q!.y + q!.h)).toBe(true);   // the gorge goes on at both sides
    expect(open(m, q!.x - 1, q!.y)).toBe(true); expect(open(m, q!.x + q!.w, q!.y)).toBe(true);   // the road goes on at both ends
    // the gorge reaches the open sand in the south without the bridge
    const seen = new Set([`${col},${q!.y - 1}`]), st = [[col, q!.y - 1]]; let far = false;
    while (st.length) { const [x, y] = st.pop()!; if (y > q!.y + q!.h + 6) far = true; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + i, ny = y + j, inS = nx >= q!.x && nx < q!.x + q!.w && ny >= q!.y && ny < q!.y + q!.h; if (inS && (i !== 0 || q!.low[ny - q!.y][nx - q!.x] !== '1')) continue; if (!seen.has(`${nx},${ny}`) && open(m, nx, ny)) { seen.add(`${nx},${ny}`); st.push([nx, ny]); } } }
    expect(far).toBe(true);
  });
  it('the ruins gate and the lighthouse are not walked through', () => {
    const d = maps['asdal/desert'], gate = d.warps[2];
    for (const dx of [-3, -2, -1, 1, 2, 3]) expect(open(d, gate.x + dx, gate.y), `gate ${dx}`).toBe(false);
    const b = maps['asdal/beach'], p = b.pad;
    for (let y = 32; y <= 34; y++) for (let x = 66; x <= 68; x++) expect(open(b, x + p, y + p), `lighthouse ${x},${y}`).toBe(false);
  });
});
void existsSync;
