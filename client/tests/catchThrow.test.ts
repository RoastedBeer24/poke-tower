import { describe, it, expect } from 'vitest';
import { launch, launchAt, arrival, ballAt, judge, poseAt, nextAct, ringAt, bendOf, loosen, stepLoose, flickOf, V_REF, CX, CY, R, REST_X, REST_Y, PLATE_Y, RING_MS, ACT_WIND, ACT_MS, type Sample } from '../src/game/catchThrow';

const still = poseAt(null, 0);
const straight = (v: number, slope = 0, turns = 0, y = REST_Y) => launch({ x: REST_X, y, v, slope, turns, ring: 1 });

describe('포획 던지기 물리', () => {
  it('the right flick lands dead centre, from a high release too', () => {
    for (const y of [REST_Y, REST_Y - 40, REST_Y - 90]) {
      const a = arrival(straight(V_REF, 0, 0, y));
      expect(a.short).toBe(false);
      expect(a.x).toBeCloseTo(CX); expect(a.y).toBeCloseTo(CY, 0);
    }
  });
  it('speed changes the distance clearly: weak = short, strong = over, a wide band between hits', () => {
    expect(arrival(straight(0.25)).short).toBe(true);
    const lowY = arrival(straight(0.55)).y, midY = arrival(straight(0.75)).y, highY = arrival(straight(1.1)).y;
    expect(lowY).toBeGreaterThan(midY + 8); expect(midY).toBeGreaterThan(highY + 12);
    for (const v of [0.55, 0.75, 1, 1.3]) expect(judge(straight(v), still).dist).toBeLessThan(1);
    expect(judge(straight(0.4), still).dist).toBeGreaterThan(1.08);
    expect(judge(straight(2.4), still).dist).toBeGreaterThan(1.08);
  });
  it('a slanted flick goes to that side; the ball shrinks as it flies', () => {
    expect(arrival(straight(V_REF, 0.2)).x).toBeCloseTo(CX + 0.2 * (REST_Y - CY), 0);
    const s = straight(V_REF);
    expect(ballAt(s, 0).k).toBe(1); expect(ballAt(s, s.T).k).toBeCloseTo(0.5);
  });
  it('the bend grows with the winding, toward the side it spun', () => {
    expect(bendOf(0.5)).toBe(0);
    expect(bendOf(1)).toBeGreaterThan(0.5 * R);
    expect(bendOf(2)).toBeGreaterThan(bendOf(1) + 10);
    expect(bendOf(9)).toBeCloseTo(bendOf(2.5));
    expect(bendOf(-2)).toBe(-bendOf(2));
    expect(arrival(straight(V_REF, 0, 2)).x).toBeCloseTo(CX + bendOf(2), 0);
  });
  it('the space bar throws where it aims', () => {
    for (const [x, y] of [[CX, CY], [CX - 12, CY + 14], [CX + 15, CY - 12]] as const) { const a = arrival(launchAt(x, y, 1)); expect(a.x).toBeCloseTo(x, 0); expect(a.y).toBeCloseTo(y, 0); }
  });
  it('the ring only shrinks, then starts again', () => {
    expect(ringAt(0)).toBe(1); expect(ringAt(RING_MS - 1)).toBeLessThan(0.06); expect(ringAt(RING_MS)).toBe(1);
    for (let t = 0; t < RING_MS - 20; t += 20) expect(ringAt(t + 20)).toBeLessThan(ringAt(t));
  });
  it('an attack knocks a ball away, a jump lifts the circle, the wind-up does neither', () => {
    const at = { kind: 'attack', t0: 1000, dir: 1 } as const, ju = { kind: 'jump', t0: 1000, dir: 1 } as const;
    expect(judge(straight(V_REF), poseAt(at, 1000 + ACT_WIND / 2)).knocked).toBe(false);
    expect(judge(straight(V_REF), poseAt(at, 1000 + ACT_WIND + 200)).knocked).toBe(true);
    expect(poseAt(at, 1000 + ACT_MS.attack)).toEqual(still);
    expect(poseAt(ju, 1000 + ACT_WIND + (ACT_MS.jump - ACT_WIND) / 2).up).toBeGreaterThan(30);
    expect(nextAct(0, 0, 1)).toBeNull();
    const n = nextAct(500, 4000, 1, () => 0.5)!;
    expect(n.kind).toBe('attack'); expect(n.t0).toBeGreaterThan(2500);
  });
  it('a loose ball bounces, rolls and stops', () => {
    const s = straight(0.35), a = arrival(s), b = loosen(s, a.t);
    let dust = 0;
    for (let i = 0; i < 240; i++) if (stepLoose(b, 16)) dust++;
    expect(b.bounces).toBeGreaterThan(0); expect(dust).toBeGreaterThan(0);
    expect(b.Y).toBe(0); expect(Math.abs(b.vz)).toBeLessThan(1e-4);
    expect(PLATE_Y).toBeGreaterThan(CY);
  });
  it('the flick is read from its fastest stretch, a stop before letting go still throws', () => {
    const q: Sample[] = [];
    for (let i = 0; i <= 10; i++) q.push([i * 10, 90, 290 - i * 8]);
    q.push([150, 90, 210]);
    expect(-flickOf(q, 160)!.vy).toBeCloseTo(0.8, 1);
  });
});
