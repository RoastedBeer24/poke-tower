import { describe, it, expect, afterEach } from 'vitest';
import { BattleController, onBattleRecover, type SideRequest } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

// When the simulator throws, `safely` recovers (auto choices, or a judgement by HP) and tells the
// injected hook, which the UI uses to send an automatic bug report (ui/components/Report.tsx).
const none = { mega: false, z: false, dmax: false, tera: false };
const breakOnce = (ctl: BattleController) => {
  const s = ctl.s as unknown as { takeLog: () => string[] };
  const orig = s.takeLog.bind(s);
  let broke = false;
  s.takeLog = () => { if (!broke) { broke = true; throw new Error('boom'); } return orig(); };
};

describe('battle recovery hook', () => {
  afterEach(() => onBattleRecover(null));
  it('reports an auto-recovered simulator error and the battle goes on', () => {
    const seen: { stage: string; msg: string; ctl: BattleController }[] = [];
    onBattleRecover(({ stage, error, ctl }) => seen.push({ stage, msg: String((error as Error).message), ctl }));
    const rng = new Rng(11);
    const ctl = new BattleController({ p1: [createMon('pikachu', { level: 30, rng })], p2: [createMon('rattata', { level: 20, rng })], kind: 'trainer', gimmicks: none, ai: { p2: 1 } });
    let req: SideRequest | null = null, ended = false;
    ctl.on((side, evs) => evs.forEach(e => { if (side === 'p1' && e.t === 'request') req = e.req; if (e.t === 'end') ended = true; }));
    ctl.start();
    breakOnce(ctl);
    for (let i = 0; i < 300 && !ended; i++) {
      const r = req as SideRequest | null;
      if (!r || !r.slots.length) continue;
      req = null;
      if (r.forceSwitch) break;
      ctl.choose('p1', r.slots[0], { kind: 'move', slot: 0, target: 1 });
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(seen[0]).toMatchObject({ stage: 'auto', msg: 'boom' });
    expect(seen[0].ctl).toBe(ctl);
    expect(ended).toBe(true);
  });
  it('a throwing hook never breaks the battle', () => {
    onBattleRecover(() => { throw new Error('hook'); });
    const rng = new Rng(12);
    const ctl = new BattleController({ p1: [createMon('pikachu', { level: 30, rng })], p2: [createMon('rattata', { level: 20, rng })], kind: 'trainer', gimmicks: none, ai: { p2: 1 } });
    ctl.start();
    breakOnce(ctl);
    expect(() => ctl.choose('p1', 0, { kind: 'move', slot: 0, target: 1 })).not.toThrow();
  });
});
