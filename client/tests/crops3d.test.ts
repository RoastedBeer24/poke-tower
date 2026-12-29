import { readFileSync } from 'fs';
import { inflateSync } from 'zlib';
import { describe, expect, it } from 'vitest';
import { CROPS } from '../src/game/home';

// The crops' bodies for the HD look (tools/pixtown/crops.mjs → public/scenes/hd/crops_2.bin; hd.ts `plant` / `dig`): a picture without a body would stand as a flat card among bodies.
const b = inflateSync(readFileSync(new URL('../public/scenes/hd/crops_2.bin', import.meta.url))), n = b.readUInt32LE(0);
const head = JSON.parse(b.toString('utf8', 4, 4 + n)) as { aw: number; ah: number; n: number; img: number; at: Record<string, [number, number]> };
describe('crops as bodies', () => {
  it('every stage of every crop has one, small enough to stand 192 times', () => {
    for (const [id, c] of Object.entries(CROPS)) for (const g of c.berry ? ['berry_sprout', `berry_${c.tree}_bare`, `berry_${c.tree}_bloom`, `berry_${c.tree}`] : [`crop_${id}_young`, `crop_${id}_grown`, `crop_${id}`]) {
      expect(head.at[g], g).toBeTruthy();
      expect(head.at[g]![1], g).toBeGreaterThan(1); expect(head.at[g]![1], g).toBeLessThanOrEqual(42);
    }
  });
  it('soil has a quarter for every way it can join', () => { for (const k of ['dry', 'wet']) for (let i = 0; i < 16; i++) expect(head.at[`soil_${k}_${i.toString(2).padStart(4, '0')}`]).toBeTruthy(); });
  it('each plant stands on its cell: its foot in the middle, no wider than the cell and its row', () => {
    const v = new Float32Array(b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + 4 + n + head.n * 176));
    for (const [name, [at, c]] of Object.entries(head.at)) { if (name.startsWith('soil')) continue; let lo = 99, hi = 0; for (let i = at * 4; i < (at + c) * 4; i++) { const [x, y, z] = [v[i * 11]!, v[i * 11 + 1]!, v[i * 11 + 2]!]; expect(Math.abs(x), name).toBeLessThan(8.5); expect(Math.abs(y), name).toBeLessThan(9.5); lo = Math.min(lo, z); hi = Math.max(hi, z); } expect(Math.abs(lo), name).toBeLessThan(3.5); expect(hi, name).toBeLessThan(30); }
  });
});
