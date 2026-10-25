import { it, expect } from 'vitest';
import { BattleController, type SideRequest, type FeedEvent } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { ALL_SPECIES } from '../src/game/dex';

it('human side always gets a request until the battle ends', () => {
  const rng = new Rng(42);
  let stalls = 0;
  const reasons: string[] = [];
  for (let b = 0; b < 400; b++) {
    const p1 = Array.from({ length: rng.int(1, 3) }, () => createMon(rng.pick(ALL_SPECIES), { level: rng.int(5, 30), rng }));
    const p2 = Array.from({ length: rng.int(1, 3) }, () => createMon(rng.pick(ALL_SPECIES), { level: rng.int(5, 30), rng }));
    const ctl = new BattleController({ p1, p2, kind: rng.chance(0.5) ? 'wild' : 'trainer', gimmicks: { mega: true, z: true, dmax: true, tera: true }, ai: { p2: 2 }, trainers: undefined });
    let req: SideRequest | null = null;
    let ended = false;
    const log: string[] = [];
    ctl.on((_side, evs: FeedEvent[]) => {
      for (const e of evs) {
        if (e.t === 'request') req = e.req;
        if (e.t === 'end') ended = true;
        if (e.t === 'msg') log.push(e.text);
      }
    });
    ctl.start();
    for (let t = 0; t < 300 && !ended; t++) {
      const r = req as SideRequest | null;
      if (!r || !r.slots.length) {
        stalls++;
        reasons.push(`battle ${b}: no request. last: ${log.slice(-4).join(' / ')} | sim req: ${JSON.stringify(ctl.s.request('p1'))?.slice(0, 200)} done=${ctl.s.side('p1').isChoiceDone()} p2req=${JSON.stringify(ctl.s.request('p2'))?.slice(0, 120)}`);
        break;
      }
      req = null;
      const slot = r.slots[0];
      if (r.forceSwitch) {
        ctl.choose('p1', slot, { kind: 'switch', to: r.team.findIndex(x => !x.fainted && !x.active) });
      } else if (rng.chance(0.15) && r.team.some(x => !x.fainted && !x.active) && !r.active![slot].trapped) {
        ctl.choose('p1', slot, { kind: 'switch', to: r.team.findIndex(x => !x.fainted && !x.active) });
      } else if (rng.chance(0.15)) {
        const item = rng.pick(['potion', 'superpotion', 'fullheal', 'ether', 'pokeball', 'greatball', 'revive']);
        const tgt = rng.pick(r.team).index;
        ctl.choose('p1', slot, item.endsWith('ball') ? { kind: 'ball', key: item } : { kind: 'item', key: item, target: tgt });
      } else {
        const a = r.active![slot];
        const g = a.canMegaEvo ? 'mega' : a.canTerastallize && rng.chance(0.3) ? 'terastallize' : a.canDynamax && rng.chance(0.2) ? 'dynamax' : undefined;
        const opts = r.active![slot].moves.map((m, i) => [m, i] as const).filter(([m]) => !m.disabled && m.pp > 0);
        const pick = opts.length ? rng.pick(opts)[1] : 0;
        ctl.choose("p1", slot, { kind: "move", slot: pick, gimmick: g as never });
      }
    }
  }
  console.log(reasons.slice(0, 5).join('\n'));
  expect(stalls).toBe(0);
}, 300000);

it('a battle started with fainted party members ends when the last one faints', () => {
  const rng = new Rng(7);
  const p1 = [createMon('magikarp', { level: 2, rng, moves: ['splash'] }), createMon('pidgey', { level: 5, rng }), createMon('rattata', { level: 5, rng })];
  p1[1].hp = 0;
  p1[2].hp = 0;
  const ctl = new BattleController({ p1, p2: [createMon('mewtwo', { level: 80, rng })], kind: 'wild', gimmicks: { mega: false, z: false, dmax: false, tera: false }, ai: { p2: 2 } });
  let req: SideRequest | null = null;
  ctl.on((_s, evs) => evs.forEach(e => e.t === 'request' && (req = e.req)));
  ctl.start();
  for (let t = 0; t < 10 && !ctl.done; t++) {
    expect(req).toBeTruthy();
    req = null;
    ctl.choose('p1', 0, { kind: 'move', slot: 0 });
  }
  expect(ctl.done).toBe(true);
  expect(ctl.outcome?.winner).toBe('p2');
});
