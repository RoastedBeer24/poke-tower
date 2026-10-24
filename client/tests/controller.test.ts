import { describe, it, expect } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

const all = { mega: true, z: true, dmax: true, tera: true };

function autoplay(ctl: BattleController, humans: ('p1' | 'p2')[]) {
  const reqs: Record<string, SideRequest | null> = {};
  let ended = false;
  ctl.on((side, evs: FeedEvent[]) => {
    for (const e of evs) {
      if (e.t === 'request') reqs[side] = e.req;
      if (e.t === 'end') ended = true;
    }
  });
  ctl.start();
  for (let i = 0; i < 2000 && !ended; i++) {
    for (const side of humans) {
      const r = reqs[side];
      if (!r || !r.slots.length) continue;
      reqs[side] = null;
      const slot = r.slots[0];
      if (r.forceSwitch) {
        const t = r.team.findIndex(x => !x.fainted && !x.active);
        ctl.choose(side, slot, { kind: 'switch', to: t });
      } else {
        const mv = r.active![slot].moves.findIndex(m => !m.disabled && m.pp > 0);
        ctl.choose(side, slot, { kind: 'move', slot: Math.max(0, mv), target: 1 });
      }
    }
  }
  return ended;
}

describe('battle controller', () => {
  it('human vs AI singles finishes', () => {
    const rng = new Rng(4);
    const ctl = new BattleController({ p1: [createMon('pikachu', { level: 30, rng }), createMon('eevee', { level: 30, rng })], p2: [createMon('rattata', { level: 25, rng }), createMon('pidgey', { level: 25, rng })], kind: 'trainer', gimmicks: all, ai: { p2: 2 }, trainers: { p2: { name: '민수', title: '반바지 꼬마', sprite: 'youngster' } } });
    expect(autoplay(ctl, ['p1'])).toBe(true);
    expect(ctl.outcome?.winner).toBeTruthy();
  });
  it('human vs human pvp finishes', () => {
    const rng = new Rng(5);
    const ctl = new BattleController({ p1: [createMon('charizard', { level: 50, rng }), createMon('blastoise', { level: 50, rng })], p2: [createMon('venusaur', { level: 50, rng }), createMon('pikachu', { level: 50, rng })], kind: 'pvp', gimmicks: all, ai: {} });
    expect(autoplay(ctl, ['p1', 'p2'])).toBe(true);
  });
  it('co-op doubles with 12 Pokemon and two wild foes', () => {
    const rng = new Rng(6);
    const p1 = Array.from({ length: 12 }, (_, i) => createMon(['pikachu', 'eevee', 'charmander', 'squirtle', 'bulbasaur', 'pidgey'][i % 6], { level: 20, rng }));
    const ctl = new BattleController({ p1, p2: [createMon('rattata', { level: 15, rng }), createMon('zubat', { level: 15, rng })], kind: 'wild', doubles: true, gimmicks: all, ai: { p2: 1 } });
    expect(autoplay(ctl, ['p1'])).toBe(true);
  });
  it('ball can catch a weakened wild pokemon', () => {
    const rng = new Rng(7);
    const wild = createMon('caterpie', { level: 3, rng });
    wild.hp = 1;
    const ctl = new BattleController({ p1: [createMon('pikachu', { level: 30, rng })], p2: [wild], kind: 'wild', gimmicks: all, ai: { p2: 1 } });
    let req: SideRequest | null = null;
    ctl.on((_s, evs) => evs.forEach(e => e.t === 'request' && (req = e.req)));
    ctl.start();
    expect(req).toBeTruthy();
    ctl.choose('p1', 0, { kind: 'ball', key: 'masterball' });
    expect(ctl.outcome?.caught?.index).toBe(0);
  });
});
