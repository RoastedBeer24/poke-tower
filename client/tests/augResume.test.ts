// Battles with augments must save and resume: effects added from the format's handlers (e44 회복 금지's Heal Block)
// carried the format as their source, the simulator could not serialize it, and the save point the facility takes at
// every request threw inside the battle loop, which then ended the battle "judged by HP" (운빨 대전 report).
import { describe, it, expect } from 'vitest';
import { BattleController, type SideRequest } from '../src/game/battle/controller';
import { Rng } from '../src/game/rng';
import { augSides, npcOpponent, namedTrainer } from '../src/game/facility/luck';
import { makeSet } from '../src/game/facility/sets';

function play(seed: number, a1: string[], a2: string[], special: boolean) {
  const rng = new Rng(seed);
  const o1 = npcOpponent(seed, seed % 5, namedTrainer(seed, 1), 50), o2 = npcOpponent(seed + 99, seed % 5, namedTrainer(seed, 2), 50);
  const p1 = o1.team, p2 = o2.team;
  if (special) { p1[0] = makeSet(rng, 'cryogonal', 50); p1[0].ability = 'galvanize'; p2[0] = makeSet(rng, 'xurkitree', 50); }
  const cfg = { p1, p2, kind: 'trainer', doubles: false, gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: true, ai: { p2: 3 }, augments: augSides(p1, [...o1.augs, ...a1], p2, [...o2.augs, ...a2]) };
  const msgs: string[] = [];
  let req: SideRequest | null = null;
  const listen = (c: BattleController) => c.on((side, evs) => { if (side !== 'p1') return; for (const e of evs) { if (e.t === 'request') req = e.req; if (e.t === 'msg') msgs.push(e.text); } });
  let ctl = new BattleController(cfg as never);
  listen(ctl);
  ctl.start();
  const r = new Rng(seed * 7 + 1);
  for (let k = 0; k < 300 && !ctl.done && req; k++) {
    // Save and reload like the facility does (every other request).
    if (k % 2) {
      const save = JSON.parse(JSON.stringify(ctl.snapshot()));
      ctl = new BattleController({ ...cfg, p1: p1.map(m => ({ ...m })), p2: p2.map(m => ({ ...m })), resume: save } as never);
      req = null; listen(ctl); ctl.start();
      req ??= ctl.requestFor('p1');
      if (!req) break;
    }
    const q = req as SideRequest; req = null;
    for (const slot of q.slots) {
      if (q.forceSwitch?.[slot]) { const o = q.team.map((t, i) => ({ t, i })).filter(x => !x.t.active && !x.t.fainted); ctl.choose('p1', slot, { kind: 'switch', to: o.length ? r.pick(o).i : 0 }); continue; }
      const moves = (q.active?.[slot]?.moves ?? []).map((m, i) => ({ m, i })).filter(x => !x.m.disabled);
      ctl.choose('p1', slot, { kind: 'move', slot: moves.length ? r.pick(moves).i : 0 });
    }
  }
  return { done: ctl.done, msgs };
}

describe('augment battles save and resume', () => {
  it('Heal Block from 회복 금지 survives a save', () => {
    for (let s = 0; s < 12; s++) {
      const r = play(300 + s, ['e11:1'], ['e44:' + (1 + (s % 3))], true);
      expect(r.msgs.some(m => m.includes('이어 갈 수 없어'))).toBe(false);
      expect(r.done).toBe(true);
    }
  });
  it('random 운빨 augments, saved and resumed every other turn', () => {
    for (let s = 0; s < 30; s++) {
      const r = play(1000 + s, [], [], false);
      expect(r.msgs.some(m => m.includes('이어 갈 수 없어'))).toBe(false);
    }
  });
});
