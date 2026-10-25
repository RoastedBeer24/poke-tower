import { it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { makeTeam } from '../src/game/facility/sets';
import { Rng } from '../src/game/rng';

// Snapshot + resume after every step of many random battles; resuming must never throw.
it('random battles resume from any turn', () => {
  const fails: string[] = [];
  for (let n = 0; n < 24; n++) {
    const rng = new Rng(1000 + n);
    const doubles = n % 2 === 1;
    const cfg = () => ({ player: makeTeam(new Rng(n), 6, 2, 50), enemy: makeTeam(new Rng(n + 99), 6, 2, 50), gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: true, seed: n, kind: 'trainer' as const, doubles });
    let s = new BattleSession(cfg());
    for (let step = 0; step < 60 && !s.ended; step++) {
      for (const side of ['p1', 'p2'] as const) {
        const r = s.request(side) as { forceSwitch?: boolean[]; active?: unknown[]; wait?: boolean; side: { pokemon: { condition: string; active: boolean }[] } } | null;
        if (!r || r.wait) continue;
        const bench = r.side.pokemon.map((p, i) => ({ p, i })).filter(x => !x.p.active && !x.p.condition.endsWith(' fnt')).map(x => x.i);
        const slots = r.forceSwitch ?? r.active ?? [];
        const used = new Set<number>();
        const choice = slots.map((need) => {
          if (r.forceSwitch) { if (!need) return { kind: 'pass' as const }; const to = bench.find(i => !used.has(i)); if (to === undefined) return { kind: 'pass' as const }; used.add(to); return { kind: 'switch' as const, to }; }
          return { kind: 'move' as const, slot: rng.int(0, 3), target: doubles ? 1 : undefined };
        });
        try { s.submit(side, choice as never); } catch { s.submit(side, slots.map(() => ({ kind: 'move', slot: 0 })) as never); }
      }
      const saved = JSON.parse(JSON.stringify(s.snapshot()));
      try { s = new BattleSession(cfg(), saved); } catch (e) { fails.push(`battle ${n} step ${step}: ${(e as Error).message}`); break; }
    }
  }
  expect(fails).toEqual([]);
});
