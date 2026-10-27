import { describe, expect, it } from 'vitest';
import { catchChance, fleeChance, newFoe, safariTurn } from '../src/game/safari';

describe('사파리존 rules', () => {
  it('mud makes a catch likelier and a flight likelier; bait the opposite', () => {
    const plain = newFoe('tauros', 30, false);
    const mud = { ...plain, mud: 3 }, bait = { ...plain, bait: 3 };
    expect(catchChance(mud)).toBeGreaterThan(catchChance(plain));
    expect(catchChance(bait)).toBeLessThan(catchChance(plain));
    expect(fleeChance(mud)).toBeGreaterThan(fleeChance(plain));
    expect(fleeChance(bait)).toBeLessThan(fleeChance(plain));
  });
  it('a rare one (Chansey) is far harder to hold than a common one (Doduo)', () => {
    expect(catchChance(newFoe('chansey', 30, false))).toBeLessThan(catchChance(newFoe('doduo', 30, false)) / 2);
  });
  it('bait and mud undo each other and wear off', () => {
    const f = newFoe('doduo', 30, false);
    const rolls = [0.99, 0.99];   // last 5 turns, does not flee
    safariTurn(f, 'mud', () => rolls.shift() ?? 0.99);
    expect(f.mud).toBe(4);
    safariTurn(f, 'bait', () => 0.99);
    expect(f.mud).toBe(0);
    expect(f.bait).toBeGreaterThan(0);
  });
  it('a sure throw catches', () => {
    expect(safariTurn(newFoe('doduo', 30, false), 'ball', () => 0).result).toBe('caught');
  });
});
