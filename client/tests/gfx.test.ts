import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { inflateSync } from 'zlib';
import { GFX_KO, guessGfx } from '../src/ui/gfx';

describe('graphics steps', () => {
  it('guesses the step from the device', () => {
    expect(guessGfx('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))', false)).toBe(-1);
    expect(guessGfx('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', false)).toBe(3);
    expect(guessGfx('ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Ti Direct3D11)', false)).toBe(2);
    expect(guessGfx('ANGLE (NVIDIA, NVIDIA GeForce GT 730 Direct3D11)', false)).toBe(1);
    expect(guessGfx('ANGLE (NVIDIA, NVIDIA GeForce MX150 Direct3D11)', false)).toBe(1);
    expect(guessGfx('ANGLE (AMD, AMD Radeon RX 6600 XT Direct3D11)', false)).toBe(3);
    expect(guessGfx('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)', false)).toBe(2);
    expect(guessGfx('ANGLE (Intel, Intel(R) HD Graphics)', false, 4, 4)).toBe(1);
    expect(guessGfx('Adreno (TM) 740', true)).toBe(1);
    expect(guessGfx('Adreno (TM) 660', true)).toBe(1);
    expect(guessGfx('Adreno (TM) 610', true)).toBe(0);
    expect(guessGfx('Mali-G57 MC2', true)).toBe(0);
    expect(guessGfx('Mali-G715', true)).toBe(1);
    expect(guessGfx('ANGLE (Samsung Xclipse 940)', true)).toBe(1);
    expect(guessGfx('Apple GPU', true, 6)).toBe(1);
    expect(guessGfx('', true, 4, 3)).toBe(0);
    expect(GFX_KO.length).toBe(4);
  });
  it('every drawing knows which faces of its models matter most (tools/pixtown/hd/order.mjs)', () => {
    const dir = new URL('../public/scenes/hd/', import.meta.url).pathname, bad: string[] = [];
    for (const f of readdirSync(dir).filter(f => f.endsWith('_2.bin') && !f.startsWith('prefab_') && !f.startsWith('crops_') && !f.endsWith('_kit_2.bin'))) {
      const b = inflateSync(readFileSync(dir + f)), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString()) as { n: number; models: { from: number; n: number; low?: number }[] };
      for (const m of h.models) if (!m.low || m.low > m.n || m.from + m.n > h.n) { bad.push(f); break; }
    }
    expect(bad).toEqual([]);
  });
});
