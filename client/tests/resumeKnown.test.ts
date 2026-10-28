import { it, expect } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { emptySeen, noteSeen } from '../src/game/battle/known';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

// A battle saved mid-way starts a fresh simulator log: what the player had seen of the foe (its ability once it showed,
// its held item, the moves it used) must come back with the resume, or the info box and sheet forget it after a reload.
it('a resumed battle still knows the foe ability, item and moves seen before the save', () => {
  const G = { mega: false, z: false, dmax: false, tera: false };
  const rng = new Rng(5);
  const me = [createMon('blissey', { level: 50, rng, moves: ['seismictoss'] })];
  const foe = [createMon('gyarados', { level: 50, rng, moves: ['splash'], ability: 'intimidate', item: 'leftovers' }), createMon('snorlax', { level: 50, rng, moves: ['splash'] })];
  const ctl = new BattleController({ p1: me, p2: foe, kind: 'trainer', gimmicks: G, ai: { p2: 1 } });
  let req: SideRequest | null = null;
  ctl.on((side, evs: FeedEvent[]) => { for (const e of evs) if (e.t === 'request' && side === 'p1') req = e.req; });
  ctl.start();
  const r = req as SideRequest | null;
  ctl.choose('p1', r!.slots[0]!, { kind: 'move', slot: 0, target: 1 });   // Seismic Toss: Leftovers heals the foe at the end of the turn

  const resumed = new BattleController({ ...ctl.cfg, resume: JSON.parse(JSON.stringify(ctl.snapshot())) });
  const evs: FeedEvent[] = [];
  resumed.on((s, e) => { if (s === 'p1') evs.push(...e); });
  resumed.start();
  // What a fresh battle screen learns from the resumed stream alone.
  const seen = emptySeen();
  noteSeen(seen, 'p1', evs);
  expect(seen.abilities[0]).toBe('intimidate');
  expect(seen.memo[0]).toMatchObject({ item: 'leftovers', moves: ['splash'] });
  expect(seen.held['p2:0']).toBe('leftovers');
});

it('an ability taken on for now (Trace) is kept apart from the foe’s own and cleared when it leaves', () => {
  const s = emptySeen();
  noteSeen(s, 'p1', [
    { t: 'switch', side: 'p2', slot: 0, index: 0, species: 'gardevoir', hp: 100, maxhp: 100 },
    { t: 'ability', side: 'p2', index: 0, ability: 'trace' },
    { t: 'ability', side: 'p2', index: 0, ability: 'intimidate', temp: true },
  ] as FeedEvent[]);
  expect(s.abilities[0]).toBe('trace');
  expect(s.now['p2:0']).toBe('intimidate');
  noteSeen(s, 'p1', [{ t: 'switch', side: 'p2', slot: 0, index: 1, species: 'snorlax', hp: 100, maxhp: 100 }] as FeedEvent[]);
  expect(s.now['p2:0']).toBeUndefined();
  expect(s.abilities[0]).toBe('trace');
});
