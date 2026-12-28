// 배틀팩토리's rental screens: grade and build of a rental, the trio it recommends, what a swap does to the weaknesses.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/game/rng';
import { factoryPool, factoryTeam } from '../src/game/facility/factoryPool';
import { RANK_KO, recommendTrio, rentalInfo, ROLES, ROLE_KO, sharedWeak, swapChange, takes, trioScore } from '../src/game/facility/factoryView';

describe('factory rentals: what the screens say', () => {
  it('every rental of the pool has its grade and build, an unknown one simply has none; each build has a picture', () => {
    for (let k = 0; k < 60; k++) for (const m of factoryTeam(new Rng(k), 6, k % 5, 50)) {
      const i = rentalInfo(m)!;
      expect(i, m.species).toBeTruthy();
      const e = factoryPool().find(x => x.builds.some(b => b.species === m.species && b.role === i.role))!;
      expect(i.rank).toBe(e.special ? 'X' : e.grade);
      expect(RANK_KO[i.rank]).toBeTruthy();
    }
    expect(rentalInfo({ species: 'pikachu', moves: [{ id: 'tackle', pp: 1, maxPp: 1 }] as never })).toBeNull();
    for (const r of ROLES) { expect(ROLE_KO[r]).toBeTruthy(); expect(existsSync(`public/gameicons/role_${r}.png`)).toBe(true); }
  });
  it('type match-ups count the ability', () => {
    expect(takes({ species: 'bronzong', ability: 'levitate' }, 'Ground')).toBe(0);
    expect(takes({ species: 'bronzong', ability: 'heatproof' }, 'Ground')).toBe(2);
    expect(takes({ species: 'bronzong', ability: 'heatproof' }, 'Fire')).toBe(1);
    expect(takes({ species: 'garchomp', ability: 'roughskin' }, 'Ice')).toBe(4);
  });
  it('the recommended trio is the best by the rule, the same every time, with one line why', () => {
    let shared = 0, first = 0;
    for (let k = 0; k < 80; k++) {
      const offer = factoryTeam(new Rng(k * 7 + 1), 6, k % 5, 50), t = recommendTrio(offer)!;
      expect(t).toEqual(recommendTrio(offer));
      expect(new Set(t.idx).size).toBe(3);
      const mine = t.idx.map(i => offer[i]), v = trioScore(mine);
      for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) for (let c = b + 1; c < 6; c++) expect(trioScore([offer[a], offer[b], offer[c]])).toBeLessThanOrEqual(v);
      expect(t.why).toMatch(/요\.$/); expect(t.why).not.toMatch(/undefined|NaN|\n/); expect(t.why.length).toBeLessThan(80);
      shared += sharedWeak(mine).length; first += sharedWeak(offer.slice(0, 3)).length;
    }
    expect(shared).toBeLessThan(first * 0.7);   // clearly fewer shared weaknesses than any three
    expect(recommendTrio(factoryTeam(new Rng(1), 3, 0, 50))).toBeNull();
  });
  it('a swap says which weaknesses go and come', () => {
    const team = [{ species: 'garchomp', ability: 'roughskin' }, { species: 'altaria', ability: 'cloudnine' }, { species: 'lanturn', ability: 'voltabsorb' }];
    const c = swapChange(team, 1, { species: 'bronzong', ability: 'levitate' });
    expect(c.before).toContain('Ice'); expect(c.after).not.toContain('Ice');
    expect(c.better).toEqual(expect.arrayContaining(['Ice', 'Rock', 'Dragon', 'Fairy']));
    expect(c.worse).toEqual(expect.arrayContaining(['Ghost', 'Dark']));
    expect(c.worse).not.toContain('Ground');
  });
});
