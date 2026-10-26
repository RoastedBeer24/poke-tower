import { describe, it, expect } from 'vitest';
import { slotReturn, payout, COMPANIES, price, buyPrice, sellPrice } from '../src/game/corner';

describe('game corner', () => {
  it('slots pay back a bit under the bet on average', () => {
    const r = slotReturn();
    expect(r).toBeGreaterThan(0.8);
    expect(r).toBeLessThan(0.97);
    expect(payout(['seven', 'seven', 'seven'])).toBe(100);
    expect(payout(['cherry', 'oddish', 'bar'])).toBe(2);
  });
  it('stock prices stay in range and buying then selling at once loses', () => {
    for (const c of COMPANIES) for (let t = 0; t < 2000; t += 7) {
      const p = price(c, t);
      expect(p).toBeGreaterThanOrEqual(1);
      expect(p).toBeLessThan(c.base * 2.2);
      expect(buyPrice(c, t)).toBeGreaterThan(sellPrice(c, t));
    }
    expect(price(COMPANIES[0], 123)).toBe(price(COMPANIES[0], 123));
  });
});
