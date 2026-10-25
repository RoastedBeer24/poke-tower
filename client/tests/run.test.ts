import { describe, it, expect } from 'vitest';
import { newRun, enterNode, afterBattle, resolveNode, nextStage, addCaught, DEFAULT_OPTIONS, healParty, type BattleContent } from '../src/game/run';
import { reachable } from '../src/game/map';
import { createMon, evolve, setLevel } from '../src/game/mon';
import { BattleSession } from '../src/game/battle/engine';
import { chooseAI } from '../src/game/battle/ai';
import { parseLog } from '../src/game/battle/text';
import { Rng } from '../src/game/rng';
import { eventDef } from '../src/game/events';
import { REGION_IDS } from '../src/game/regions';
import type { Mon } from '../src/game/types';

function fight(party: Mon[], content: BattleContent, rng: Rng) {
  const enemy = content.wild ? [content.wild] : content.trainer!.team;
  const alive = party.filter(m => m.hp > 0);
  const s = new BattleSession({ player: alive, enemy, gimmicks: DEFAULT_OPTIONS.gimmicks, seed: rng.int(1, 1e9), kind: content.wild ? 'wild' : 'trainer', enemyGimmicks: content.kind === 'boss' });
  for (let t = 0; t < 500 && !s.ended; t++) {
    for (const side of ['p1', 'p2'] as const) {
      const c = chooseAI(s, side, rng, 2);
      if (c.length) {
        const err = s.submit(side, c);
        if (err) throw new Error(`${side} ${err}`);
      }
    }
    parseLog(s.takeLog(), (sd, i) => `${sd}${i}`);
  }
  s.sync('p1', alive);
  const defeated = enemy.map((m, i) => ({ m, p: s.side('p2').pokemon.find(p => +p.name.slice(1) === i)! })).filter(x => x.p.fainted).map(x => ({ species: x.m.species, level: x.m.level }));
  return { won: s.winner === 'p1', defeated, participants: alive.map(m => m.uid) };
}

describe('run simulation', () => {
  for (const region of REGION_IDS) {
    it(`climbs the tower in ${region}`, () => {
      const rng = new Rng(region.length * 7919);
      const starter = createMon('charmander', { level: 5, rng });
      const run = newRun({ ...DEFAULT_OPTIONS, region }, starter, 'solo', region.length * 31);
      let battles = 0;
      for (let step = 0; step < 400 && run.status === 'active'; step++) {
        const options = reachable(run.map, run.pos);
        if (!options.length) break;
        const content = enterNode(run, rng.pick(options));
        if (content.type === 'battle') {
          let c: BattleContent | undefined = content.battle;
          while (c) {
            // Cheat a little so the AI-driven party survives long enough to exercise every stage.
            const boost = (lv: number) => {
              for (const m of run.party) for (const g of setLevel(m, Math.min(100, lv))) if (g.kind === 'evolve') evolve(m, g.options[0]);
            };
            healParty(run);
            boost(Math.max(...(c.trainer?.team ?? [c.wild!]).map(x => x.level)) + 4);
            let out = fight(run.party, c, rng);
            // Bosses use their gimmicks and field moves well, and this party only has level-up
            // moves from Lv.5, so give it plenty of tries.
            for (let retry = 0; retry < 40 && !out.won; retry++) {
              healParty(run);
              boost(run.party[0].level + 5);
              out = fight(run.party, c, rng);
            }
            battles++;
            const res = afterBattle(run, c, out);
            for (const g of res.growth) if (g.kind === 'evolve') evolve(run.party.find(m => m.uid === g.mon)!, g.options[0]);
            if (content.battle.kind === 'wild' && run.party.length < 6 && rng.chance(0.5)) addCaught(run, content.battle.wild!);
            if (res.gameOver) { run.status = 'active'; healParty(run); }
            c = c.queue?.length ? { ...c, trainer: c.queue[0], queue: c.queue.slice(1) } : undefined;
            if (res.stageClear) {
              resolveNode(run);
              nextStage(run);
            }
          }
        } else if (content.type === 'event') {
          const ev = eventDef(content.event);
          // Like a player: any choice that is available (some events trade HP, money or items for rewards).
          const ok = ev.choices.filter(x => !x.pickMon && (!x.enabled || x.enabled(run)));
          const ch = ok.length ? rng.pick(ok) : undefined;
          ch?.run(run, rng);
        }
        resolveNode(run);
      }
      // AI-driven random parties reach the last stages; the final bosses may still beat them.
      expect(run.stage).toBeGreaterThanOrEqual(9);
      expect(battles).toBeGreaterThan(20);
    }, 120000);
  }
});
