// Where an attack leaves a body (ui/components/legend/outOf.ts): from the mouth or the middle, sinking to the ground's line.
import { describe, expect, it } from 'vitest';
import type { Haz } from '../src/game/legend/engine';
import { alongRise, beatOf, left, riseOf } from '../src/ui/components/legend/outOf';

const body = { mx: 10, my: -40, cx: 0, cy: -25, rx: 14, ry: 22, top: -60, gx: 0, gy: -10, h: 60 };
describe('attacks leave the body', () => {
  it('starts at the mouth, ends on the line the rules use, never jumps', () => {
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, r = riseOf(body, 100, 100, a, 100, 100, a, 260); expect(left(r, 0)).toBeCloseTo(1, 1); expect(left(r, 260)).toBe(0); expect(r.D).toBeGreaterThanOrEqual(20); let was = left(r, 0); for (let d = 0; d <= 260; d += 2) { const n = left(r, d); expect(n).toBeLessThanOrEqual(was + 1e-9); expect(was - n).toBeLessThan(0.12); was = n; } }
  });
  it('the closed form of the shader finds the way of every point of the picture again', () => {
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + 0.1, r = riseOf(body, 0, 0, a, 0, 0, a, 260), c = Math.cos(a), s = Math.sin(a); for (let d = Math.ceil(r.u0); d <= 260; d += 7) for (const w of [-6, 0, 9]) { const q = left(r, d), at = alongRise(r, c, s, d * c - w * s + r.ex * q, d * s + w * c + r.ey * q); expect(Math.abs(at[0] - d), `${k} ${d}`).toBeLessThan(0.01); expect(Math.abs(at[1] - w)).toBeLessThan(0.01); } }
  });
  it('the gesture goes by the attack that leaves the body: due before it is let go, held while a beam lasts, nothing for what falls elsewhere', () => {
    const h = (o: Partial<Haz>) => ({ k: 'line', x: 0, y: 0, a: 0, len: 200, w: 10, look: 'beam.fire', tell: 1, live: 1, t: 0.4, dmg: 10, ...o }) as Haz;
    expect(beatOf([], 0, 0, 20)).toBeNull(); expect(beatOf([h({})], 0, 0, 20)).toMatchObject({ beat: { hold: false, blow: false }, way: null }); expect(beatOf([h({})], 0, 0, 20)!.beat.due).toBeCloseTo(0.6);
    const on = beatOf([h({ t: 1.2, a: 0.5 })], 0, 0, 20)!; expect(on.beat.since).toBeCloseTo(0.2); expect(on.beat.hold).toBe(true); expect(on.way).toBeCloseTo(0.5); expect(beatOf([h({ look: 'cut.wind' })], 0, 0, 20)!.beat.blow).toBe(true); expect(beatOf([h({ x: 300 }), h({ look: 'meteor.fire' }), h({ warn: { dmg: 1, live: 1 } })], 0, 0, 20)).toBeNull();
  });
});
