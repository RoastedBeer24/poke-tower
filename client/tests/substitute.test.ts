import { it, expect } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest, type Action } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

// 대타출동: the battle screen draws the substitute doll while `field.vols['side:index']` holds 'Substitute'
// (BattleView: a switch clears both Pokemon's effects, a 'vol' event adds/removes one, a faint drops the doll).
// These follow the event stream the way the screen does.
const G = { mega: false, z: false, dmax: false, tera: false };
type Vols = Record<string, string[]>;
function track(vols: Vols, evs: FeedEvent[], at: Record<string, number> = {}) {
  for (const e of evs) {
    if (e.t === 'switch' && !e.replace) {
      const old = at[`${e.side}:${e.slot}`];
      if (old !== undefined) delete vols[`${e.side}:${old}`];
      delete vols[`${e.side}:${e.index}`];
      at[`${e.side}:${e.slot}`] = e.index;
    } else if (e.t === 'vol') {
      const k = `${e.side}:${e.index}`, cur = vols[k] ?? [];
      vols[k] = e.on ? [...new Set([...cur, e.name])] : cur.filter(x => x !== e.name);
    } else if (e.t === 'faint') {
      const k = `${e.side}:${e.index}`;
      if (vols[k]) vols[k] = vols[k].filter(x => x !== 'Substitute');
    }
  }
}
const sub = (vols: Vols, k: string) => !!vols[k]?.includes('Substitute');

function setup(p1: ReturnType<typeof createMon>[], p2: ReturnType<typeof createMon>[], doubles = false) {
  const ctl = new BattleController({ p1, p2, kind: 'trainer', gimmicks: G, ai: {}, doubles });
  const vols: Record<'p1' | 'p2', Vols> = { p1: {}, p2: {} };
  const at: Record<'p1' | 'p2', Record<string, number>> = { p1: {}, p2: {} };
  const req: Record<'p1' | 'p2', SideRequest | null> = { p1: null, p2: null };
  ctl.on((side, evs) => {
    track(vols[side], evs, at[side]);
    for (const e of evs) if (e.t === 'request') req[side] = e.req;
  });
  ctl.start();
  const turn = (a: Action[], b: Action[]) => {
    const [ra, rb] = [req.p1!, req.p2!];
    ra.slots.forEach((s, i) => a[i] && ctl.choose('p1', s, a[i]));
    rb.slots.forEach((s, i) => b[i] && ctl.choose('p2', s, b[i]));
  };
  return { ctl, vols, req, turn };
}
const mv = (slot: number, target?: number): Action => ({ kind: 'move', slot, ...(target !== undefined ? { target } : {}) });

it('the doll shows after Substitute on either side and goes when it breaks', () => {
  const rng = new Rng(7);
  const { vols, turn } = setup(
    [createMon('snorlax', { level: 50, rng, moves: ['substitute', 'splash'] })],
    [createMon('machamp', { level: 50, rng, moves: ['splash', 'closecombat', 'substitute'] })],
  );
  turn([mv(0)], [mv(2)]);
  for (const side of ['p1', 'p2'] as const) {
    expect(sub(vols[side], 'p1:0')).toBe(true);
    expect(sub(vols[side], 'p2:0')).toBe(true);
  }
  turn([mv(1)], [mv(1)]);   // Close Combat breaks Snorlax's substitute
  for (const side of ['p1', 'p2'] as const) {
    expect(sub(vols[side], 'p1:0')).toBe(false);
    expect(sub(vols[side], 'p2:0')).toBe(true);
  }
});

it('a resumed battle still shows the doll (from the simulator volatiles)', () => {
  const rng = new Rng(8);
  const { ctl, turn } = setup(
    [createMon('snorlax', { level: 50, rng, moves: ['substitute'] })],
    [createMon('machamp', { level: 50, rng, moves: ['splash'] })],
  );
  turn([mv(0)], [mv(0)]);
  const resumed = new BattleController({ ...ctl.cfg, resume: JSON.parse(JSON.stringify(ctl.snapshot())) });
  const vols: Vols = {};
  resumed.on((s, e) => { if (s === 'p1') track(vols, e); });
  resumed.start();
  expect(sub(vols, 'p1:0')).toBe(true);
  expect(sub(vols, 'p2:0')).toBe(false);
});

it('Baton Pass hands the doll to the Pokemon coming in; switching out leaves it behind', () => {
  const rng = new Rng(9);
  const { vols, req, ctl, turn } = setup(
    [createMon('jolteon', { level: 50, rng, moves: ['substitute', 'batonpass'] }), createMon('snorlax', { level: 50, rng, moves: ['splash'] }), createMon('blissey', { level: 50, rng, moves: ['splash'] })],
    [createMon('machamp', { level: 50, rng, moves: ['splash'] })],
  );
  turn([mv(0)], [mv(0)]);
  expect(sub(vols.p1, 'p1:0')).toBe(true);
  turn([mv(1)], [mv(0)]);
  const to = req.p1!.team.findIndex(t => t.index === 1);
  ctl.choose('p1', req.p1!.slots[0], { kind: 'switch', to });
  expect(sub(vols.p1, 'p1:0')).toBe(false);
  expect(sub(vols.p1, 'p1:1')).toBe(true);
  expect(sub(vols.p2, 'p1:1')).toBe(true);
  // A plain switch: the substitute stays behind.
  const to2 = req.p1!.team.findIndex(t => t.index === 2);
  turn([{ kind: 'switch', to: to2 }], [mv(0)]);
  expect(sub(vols.p1, 'p1:1')).toBe(false);
  expect(sub(vols.p1, 'p1:2')).toBe(false);
});

it('doubles: each slot keeps its own doll', () => {
  const rng = new Rng(10);
  const { vols, turn } = setup(
    [createMon('snorlax', { level: 50, rng, moves: ['splash'] }), createMon('blissey', { level: 50, rng, moves: ['substitute'] })],
    [createMon('machamp', { level: 50, rng, moves: ['splash'] }), createMon('gengar', { level: 50, rng, moves: ['substitute'] })],
    true,
  );
  turn([mv(0), mv(0)], [mv(0), mv(0)]);
  for (const side of ['p1', 'p2'] as const) {
    expect(sub(vols[side], 'p1:0')).toBe(false);
    expect(sub(vols[side], 'p1:1')).toBe(true);
    expect(sub(vols[side], 'p2:0')).toBe(false);
    expect(sub(vols[side], 'p2:1')).toBe(true);
  }
});
