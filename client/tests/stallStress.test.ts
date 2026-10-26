import { it, expect } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { makeTeam } from '../src/game/facility/sets';
import { Rng } from '../src/game/rng';

// A human (random but legal choices) against the AI, singles and doubles, saving and resuming the
// controller before every choice. The battle must always end, never sit waiting with nothing to do.
it('human vs AI never stalls, including across resumes', () => {
  const stalls: string[] = [];
  for (let n = 0; n < 30; n++) {
    const doubles = n % 3 !== 0;
    const rng = new Rng(500 + n);
    const cfg = () => ({ p1: makeTeam(new Rng(n), 6, 2, 50), p2: makeTeam(new Rng(n + 77), 6, 2, 50), kind: 'trainer' as const, doubles,
      gimmicks: { mega: true, z: true, dmax: true, tera: true }, ai: { p2: 1 + (n % 3) } });
    const base = cfg();
    let ctl = new BattleController(base);
    let req: SideRequest | null = null;
    let ended = false;
    const hook = (c: BattleController) => c.on((side, evs: FeedEvent[]) => { if (side !== 'p1') return; for (const e of evs) { if (e.t === 'request') req = e.req; if (e.t === 'end') ended = true; } });
    hook(ctl);
    ctl.start();
    let steps = 0;
    const picked = new Set<number>();
    for (; steps < 400 && !ended; steps++) {
      if (!req || !(req as SideRequest).slots.length) { stalls.push(`battle ${n} (${doubles ? 'doubles' : 'singles'}) step ${steps}: no request and not ended`); break; }
      // Resume from a save half the time, like closing and reopening the app.
      if (rng.chance(0.5)) {
        const save = JSON.parse(JSON.stringify(ctl.snapshot()));
        ctl = new BattleController({ ...base, resume: save });
        req = null;
        hook(ctl);
        ctl.start();
        if (!req) { stalls.push(`battle ${n} step ${steps}: no request after resume`); break; }
      }
      const r = req as SideRequest;
      req = null;
      const slot = r.slots[0];
      if (r.forceSwitch) {
        if (r.slots.length === r.forceSwitch.filter(Boolean).length) picked.clear();
        const t = r.team.findIndex((x, i) => !x.fainted && !x.active && !picked.has(i));
        picked.add(t);
        ctl.choose('p1', slot, { kind: 'switch', to: t });
      } else {
        const ok = r.active![slot].moves.map((m, i) => ({ m, i })).filter(x => !x.m.disabled && x.m.pp > 0);
        const pick = ok.length ? rng.pick(ok).i : 0;
        ctl.choose('p1', slot, { kind: 'move', slot: pick, target: rng.pick([1, 2]) });
      }
    }
    if (!ended && steps >= 400) stalls.push(`battle ${n}: did not finish in 400 choices (turn ${ctl.s.battle.turn})`);
  }
  expect(stalls).toEqual([]);
}, 300000);
