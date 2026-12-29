import { describe, expect, it } from 'vitest';
import { BALL, DICE_MS, DIE, FACE, LEAVE, POCKET, POUR, SETTLE, STOP, TRAY, ballAt, dieAt, labelOf, pocketAngle, rotorAt, spinTo, throwDice, turn, wheelFloor, WHEEL_MS } from '../src/game/games/tableMotion';
import { WHEEL_ORDER } from '../src/game/games/wheel';

describe('3D tables: what is shown ends on what was drawn', () => {
  it('dice: every result, whatever the throw', () => {
    let slow = 0;
    for (let s = 0; s < 72; s++) {
      const d = [1 + s % 6, 1 + Math.floor(s / 6) % 6, 1 + (s * 5 + 2) % 6], t = throwDice(d, s * 977 + 1), end = t.n / 120;
      expect(t.n).toBeGreaterThan(30); slow = Math.max(slow, end);
      d.forEach((v, i) => {
        const { p, m } = dieAt(t, i, 9), up = turn(m, FACE[v]!);
        expect(up[2]).toBeCloseTo(1, 3); expect(p[2]).toBeCloseTo(DIE / 2, 4); expect(Math.hypot(p[0], p[1])).toBeLessThan(TRAY);
        for (let k = 0; k < end; k += 0.05) { const q = dieAt(t, i, k).p; expect(q[2]).toBeGreaterThan(DIE * 0.35); expect(Math.hypot(q[0], q[1])).toBeLessThan(TRAY + 0.02); }
        // a real die: turning it never mirrors it
        const [a, b, c] = m; expect((a[1] * b[2] - a[2] * b[1]) * c[0] + (a[2] * b[0] - a[0] * b[2]) * c[1] + (a[0] * b[1] - a[1] * b[0]) * c[2]).toBeCloseTo(1, 3);
      });
    }
    expect(POUR + slow).toBeLessThan(DICE_MS / 1000);
  });
  it('labels turn the right side up', () => { for (let v = 1; v <= 6; v++) for (const u of Object.values(FACE)) expect(turn(labelOf(v, u), FACE[v]!)).toEqual(u.map(x => expect.closeTo(x, 6))); });
  it('the ball lies in the pocket of the number, before the player, and never sinks into the wheel', () => {
    for (const n of WHEEL_ORDER) for (const s of [1, 2, 3]) {
      const sp = spinTo(n, n * 0.7 - 3, n * 31 + s), at = rotorAt(sp, STOP), b = ballAt(sp, STOP + 1), a = Math.atan2(b[1], b[0]), turnOf = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
      expect(rotorAt(sp, 0)).toBeCloseTo(sp.from, 6);
      expect(Math.abs(turnOf(a - at - pocketAngle(n)))).toBeLessThan(POCKET * 0.05); expect(Math.abs(turnOf(a + Math.PI / 2))).toBeLessThan(0.3);
      let last = ballAt(sp, 0);
      for (let t = 0; t < STOP; t += 1 / 60) { const p = ballAt(sp, t), r = Math.hypot(p[0], p[1]); expect(p[2]).toBeGreaterThan(wheelFloor(r) + BALL * 0.5); expect(Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2])).toBeLessThan(0.36); last = p; }
    }
    expect(LEAVE).toBeLessThan(SETTLE); expect(SETTLE).toBeLessThan(STOP); expect(WHEEL_MS).toBeGreaterThan(SETTLE * 1000);
  });
});
