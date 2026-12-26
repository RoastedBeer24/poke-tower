import { describe, expect, it } from 'vitest';
import { newCourt, resetRally, step, volleyPay, HALF, WIN_SCORE, type Input } from '../src/game/games/volley';

describe('피카츄 배구', () => {
  it('two computers finish a match to 15 without getting stuck', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const c = newCourt(false, rnd);
    c.p[0].cpu = true;
    const score = [0, 0];
    let frames = 0, rallyLen = 0, spikes = 0;
    while (Math.max(...score) < WIN_SCORE && frames < 25 * 60 * 30) {
      const ins: [Input, Input] = [{ x: 0, y: 0, hit: false }, { x: 0, y: 0, hit: false }];
      const snd = {};
      if (step(c, ins, snd)) { score[c.ball.x < HALF ? 1 : 0]++; resetRally(c, c.ball.x < HALF); rallyLen = 0; }
      if ((snd as { powerhit?: boolean }).powerhit) spikes++;
      frames++; rallyLen++;
      expect(rallyLen).toBeLessThan(25 * 120); // a rally never runs two minutes
    }
    expect(Math.max(...score)).toBe(WIN_SCORE);
    expect(spikes).toBeGreaterThan(5);
  });
  it('a player can jump, dive and spike', () => {
    const c = newCourt(false);
    const p = c.p[0];
    step(c, [{ x: 0, y: -1, hit: false }, { x: 0, y: 0, hit: false }], {});
    expect(p.state).toBe(1);
    step(c, [{ x: 0, y: 0, hit: true }, { x: 0, y: 0, hit: false }], {});
    expect(p.state).toBe(2);
    const d = newCourt(false);
    step(d, [{ x: 1, y: 0, hit: true }, { x: 0, y: 0, hit: false }], {});
    expect(d.p[0].state).toBe(3);
  });
  it('pays a win by its margin and a loss by its points', () => {
    expect(volleyPay(15, 3)).toBe(700 + 300);
    expect(volleyPay(9, 15)).toBe(225);
  });
});
