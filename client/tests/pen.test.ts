import { describe, expect, it, vi } from 'vitest';
import { PATCH, PATCH_FS, TEXS } from '../src/ui/scene/patch';
import { TEXF } from '../src/ui/components/legend/looks';
import { createFrame, painterFor, wipeFrame } from '../src/vendor/pixelfx/index.js';

describe("the fights' pen", () => {
  it('knows every pattern and every shape on the graphics card', () => {
    expect([...TEXS].sort()).toEqual(Object.keys(TEXF).sort());
    for (let i = 0; i < TEXS.length - 1; i++) expect(PATCH_FS).toContain(`if (X == ${i})`);
    for (let i = 0; i < PATCH.length; i++) expect(PATCH_FS).toMatch(new RegExp(`K == ${i}\\b`));
  });
  it('hands glows over as numbers where the card draws them, and an emptied frame holds none', () => {
    const f = createFrame(64, 64); f.glows = []; f.patches = []; const p = painterFor(f);
    p.glow(20, 20, 10, 0xff00ff00, 0.5); p.glowLine(4, 4, 40, 30, 6, 0xff0000ff, 0.5); p.glowRing(30, 30, 12, 5, 0xffff0000, 0.5);
    expect(f.glows.length).toBe(24); expect(f.light.some(v => (v & 0xffffff) !== 0)).toBe(false); wipeFrame(f); expect(f.glows.length).toBe(0);
    const g = createFrame(64, 64); painterFor(g).glow(20, 20, 10, 0xff00ff00, 0.5); expect(g.light.some(v => (v & 0xffffff) !== 0)).toBe(true);
  });
});

describe('the graphics steps of the fights', () => {
  it('draws no more often than anybody sees, and goes a step down by itself where it is slow', async () => {
    const kept = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }); vi.resetModules();
    const G = await import('../src/ui/gfx'); expect(G.gfxSet()).toBe('auto'); expect(G.fightLevel()).toBe(2); expect(G.fightLook()).toEqual({ low: false, half: false }); expect(G.fightLook(true).low).toBe(true);
    const run = (ms: number, secs: number, on = () => {}) => { const p = G.pacer(on); let n = 0; for (let t = 1000; t < 1000 + secs * 1000; t += ms) if (p.beat(t)) n++; return n / secs; };
    expect(run(1000 / 60, 4)).toBeGreaterThan(58); expect(run(1000 / 144, 4)).toBeLessThan(75); expect(run(1000 / 75, 4)).toBeGreaterThan(73); expect(G.fightLevel()).toBe(2);
    let told = 0; run(1000 / 30, 8, () => told++); expect(told).toBe(1); expect(G.fightLevel()).toBe(1); expect(G.fightLook().half).toBe(true); expect(G.gfxAuto()).toBe(2); // the maps keep their own count
    G.setGfx(3); expect(G.fightLevel()).toBe(3); expect(run(1000 / 144, 2)).toBeGreaterThan(140); run(1000 / 20, 10); expect(G.fightLevel()).toBe(3); // what the player chose stays
    G.setGfx('auto'); expect(G.fightLevel()).toBe(2); vi.unstubAllGlobals();
  });
});
