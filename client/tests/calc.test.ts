import { it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { estimateDamage, koLabel } from '../src/game/battle/calc';

const G = { mega: false, z: false, dmax: false, tera: false };
it('damage estimate brackets the simulator for plain attacks', () => {
  const cases: [string, string, string][] = [['garchomp', 'earthquake', 'heatran'], ['alakazam', 'psychic', 'machamp'], ['snorlax', 'bodyslam', 'gengar'], ['lucario', 'aurasphere', 'tyranitar'], ['blastoise', 'surf', 'charizard']];
  for (const [a, mv, d] of cases) {
    for (let seed = 1; seed <= 6; seed++) {
      const rng = new Rng(seed);
      const atk = createMon(a, { level: 50, rng, moves: [mv] });
      const def = createMon(d, { level: 50, rng, moves: ['splash'] });
      atk.item = undefined; def.item = undefined;
      const s = new BattleSession({ player: [atk], enemy: [def], gimmicks: G, seed, kind: 'wild' });
      s.submit('p1', [{ kind: 'move', slot: 0 }]);
      s.submit('p2', [{ kind: 'move', slot: 0 }]);
      const p = s.battle.p2.active[0];
      if (s.battle.log.some(l => l.startsWith('|-crit') || l.startsWith('|-miss'))) continue;
      const share = (p.maxhp - p.hp) / p.maxhp;
      const e = estimateDamage(mv, { mon: atk, hpPct: 1 }, { mon: def, hpPct: 1 }, { weather: d === 'tyranitar' ? 'sandstorm' : undefined })!;
      if (p.hp > 0) {
        expect(share).toBeGreaterThanOrEqual(e.min - 0.03);
        expect(share).toBeLessThanOrEqual(e.max + 0.03);
      } else expect(e.max).toBeGreaterThan(0.9);
    }
  }
});
it('labels hits to KO', () => {
  expect(koLabel({ min: 1.1, max: 1.3, hits: [1, 1], koChance: 1 })).toBe('확정 1타');
  expect(koLabel({ min: 0.4, max: 0.55, hits: [3, 2], koChance: 0.3 })).toBe('난수 2타 (약 30%)');
});
