import { it, expect } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { toSet } from '../src/game/augments/defs';

// 회복약 (e09) keeps its per-trainer count on the simulator side; it must survive Battle.toJSON (a Map did not:
// the save after the first potion threw and the battle was judged by HP left).
it('a battle saved every turn (as facilities and climbs do) goes on after a 회복약', () => {
  const G = { mega: false, z: false, dmax: false, tera: false };
  const rng = new Rng(2);
  const foes = [0, 1, 2].map(() => createMon('chansey', { level: 30, rng, moves: ['splash'] }));
  const ctl = new BattleController({ p1: [createMon('gengar', { level: 40, rng, moves: ['nightshade', 'seismictoss'] })], p2: foes, kind: 'trainer', gimmicks: G, ai: { p2: 2 },
    augments: { p2: foes.map(() => toSet(['e09:3'])) } });
  const msgs: string[] = [];
  let req: SideRequest | null = null;
  let saved: unknown = null;
  ctl.on((side, evs: FeedEvent[]) => {
    for (const e of evs) { if (e.t === 'msg') msgs.push(e.text); if (e.t === 'request' && side === 'p1') req = e.req; }
    if (side === 'p1' && !ctl.done && evs.some(e => e.t === 'request' && e.req)) saved = JSON.parse(JSON.stringify(ctl.snapshot()));
  });
  ctl.start();
  for (let i = 0; i < 60 && !ctl.done; i++) { const r = req as SideRequest | null; if (!r) break; req = null; ctl.choose('p1', r.slots[0]!, { kind: 'move', slot: i % 2, target: 1 }); }
  expect(msgs.some(m => m.includes('회복약'))).toBe(true);
  expect(msgs.some(m => m.includes('승부를 가렸다'))).toBe(false);
  expect(ctl.outcome?.winner).toBe('p1');
  expect(saved).toBeTruthy();
});
