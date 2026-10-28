import { it, expect } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { parseLog } from '../src/game/battle/text';
import { BattleTally } from '../src/game/battle/tally';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

const nm = () => '피카츄';

it('a hit carries its crit / effectiveness, and its lines come after the HP drops', () => {
  const evs = parseLog([
    '|move|p1a: m0|Thunderbolt|p2a: m0',
    '|-supereffective|p2a: m0',
    '|-crit|p2a: m0',
    '|-damage|p2a: m0|20/100',
    '|-damage|p1a: m0|80/100|[from] item: Life Orb',
  ], nm);
  const kinds = evs.map(e => e.t + (e.t === 'msg' ? ':' + e.text : ''));
  const hp = kinds.indexOf('hp');
  expect(kinds.indexOf('shake')).toBe(hp - 1);
  expect(kinds.indexOf('msg:효과가 굉장했다!')).toBeGreaterThan(hp);
  expect(kinds.indexOf('msg:급소에 맞았다!')).toBeGreaterThan(hp);
  const hits = evs.filter((e): e is Extract<FeedEvent, { t: 'hp' }> => e.t === 'hp');
  expect(hits[0].hit).toEqual({ eff: 'super', crit: true });
  expect(hits[1].hit).toBeUndefined(); // Life Orb recoil is not a hit
});

it('a crit that never lands (a substitute) still says its line', () => {
  const evs = parseLog(['|move|p1a: m0|Tackle|p2a: m0', '|-crit|p2a: m0', '|-activate|p2a: m0|Substitute|[damage]'], nm);
  expect(evs.some(e => e.t === 'msg' && e.text === '급소에 맞았다!')).toBe(true);
  expect(evs.some(e => e.t === 'shake')).toBe(true);
});

it('the tally seen from the event stream matches the controller', () => {
  const rng = new Rng(5);
  const ctl = new BattleController({
    p1: [createMon('garchomp', { level: 60, rng, moves: ['earthquake', 'dragonclaw'] }), createMon('pikachu', { level: 40, rng, moves: ['thunderbolt'] })],
    p2: ['rattata', 'zubat', 'geodude'].map(s => createMon(s, { level: 30, rng })),
    kind: 'trainer', gimmicks: { mega: false, z: false, dmax: false, tera: false }, ai: { p2: 1 },
  });
  const tally = new BattleTally('p1');
  let req: SideRequest | null = null;
  ctl.on((side, evs) => { if (side === 'p1') for (const e of evs) { tally.see(e); if (e.t === 'request') req = e.req; } });
  ctl.start();
  for (let i = 0; i < 3000 && !ctl.outcome; i++) {
    const r = req as SideRequest | null;
    if (!r || !r.slots.length) continue;
    req = null;
    if (r.forceSwitch) ctl.choose('p1', r.slots[0], { kind: 'switch', to: r.team.findIndex(x => !x.fainted && !x.active) });
    else ctl.choose('p1', r.slots[0], { kind: 'move', slot: Math.max(0, r.active![r.slots[0]].moves.findIndex(m => !m.disabled && m.pp > 0)), target: 1 });
  }
  const o = ctl.outcome!;
  expect(o).toBeTruthy();
  const seen = tally.summary({ ...o, dmg: undefined, kos: undefined });
  const real = tally.summary(o);
  expect(seen.turns).toBeGreaterThan(0);
  expect(seen.mons.reduce((n, m) => n + m.kos, 0)).toBe(real.mons.reduce((n, m) => n + m.kos, 0));
  if (o.winner === 'p1') expect(real.mons.reduce((n, m) => n + m.kos, 0)).toBe(3);
  expect(seen.mvp).toBe(real.mvp);
  for (const m of real.mons) expect(Math.abs(m.pct - (seen.mons.find(x => x.index === m.index)?.pct ?? 0))).toBeLessThanOrEqual(3);
});
