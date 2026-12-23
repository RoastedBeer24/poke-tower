// Balance simulation: a bot plays whole runs with no cheats and we record where runs end.
// Run with: BALANCE=1 npx vitest run tests/balance.test.ts   (writes balance-report.json)
import { it } from 'vitest';
import fs from 'node:fs';
import { newRun, enterNode, afterBattle, resolveNode, nextStage, addCaught, DEFAULT_OPTIONS, healParty, floorOf, type BattleContent } from '../src/game/run';
import { reachable } from '../src/game/map';
import { createMon, evolve, isFainted, maxHp } from '../src/game/mon';
import { BattleSession } from '../src/game/battle/engine';
import { chooseAI } from '../src/game/battle/ai';
import { Rng } from '../src/game/rng';
import { eventDef, choiceLabel } from '../src/game/events';
import { REGION_IDS } from '../src/game/regions';
import { STARTER_COSTS } from '../src/game/dex';
import { itemDef } from '../src/game/items';
import type { Mon, Run } from '../src/game/types';

const RUNS = +(process.env.RUNS ?? 4);

function fight(party: Mon[], content: BattleContent, rng: Rng) {
  const enemy = content.wild ? [content.wild] : content.trainer!.team;
  const alive = party.filter(m => m.hp > 0);
  const s = new BattleSession({ player: alive, enemy, gimmicks: DEFAULT_OPTIONS.gimmicks, seed: rng.int(1, 1e9), kind: content.wild ? 'wild' : 'trainer', enemyGimmicks: content.kind === 'boss' || content.kind === 'npc' });
  for (let t = 0; t < 400 && !s.ended; t++) {
    for (const side of ['p1', 'p2'] as const) {
      const c = chooseAI(s, side, rng, side === 'p1' ? 3 : content.trainer?.skill ?? 1);
      if (c.length && s.submit(side, c)) break;
    }
    s.takeLog();
  }
  s.sync('p1', alive);
  const defeated = enemy.map((m, i) => ({ m, p: s.side('p2').pokemon.find(p => +p.name.slice(1) === i)! })).filter(x => x.p?.fainted).map(x => ({ species: x.m.species, level: x.m.level }));
  return { won: s.winner === 'p1', defeated, participants: alive.map(m => m.uid) };
}

/** Use bag potions on hurt Pokemon outside battle, like a careful player. */
function patchUp(run: Run) {
  for (const m of run.party) {
    if (isFainted(m)) {
      const k = ['maxrevive', 'revive'].find(x => run.bag[x] > 0);
      if (k) { run.bag[k]--; m.hp = Math.floor(maxHp(m) * (k === 'maxrevive' ? 1 : 0.5)); }
      continue;
    }
    while (m.hp < maxHp(m) * 0.5) {
      const k = ['potion', 'superpotion', 'hyperpotion', 'maxpotion', 'fullrestore'].find(x => run.bag[x] > 0);
      if (!k) break;
      run.bag[k]--;
      m.hp = Math.min(maxHp(m), m.hp + (itemDef(k).heal ?? 20));
    }
  }
}

function pickStarters(rng: Rng): Mon[] {
  const pool = Object.entries(STARTER_COSTS);
  const out: Mon[] = [];
  let budget = 10;
  for (let i = 0; i < 40 && out.length < 6; i++) {
    const [id, cost] = rng.pick(pool);
    if (cost <= budget && !out.some(m => m.species === id)) { out.push(createMon(id, { level: 5, rng })); budget -= cost; }
  }
  return out;
}

interface Result { region: string; stage: number; floor: number; won: boolean; killer: string; battles: number; avgLevel: number; maxLevel: number; enemyLevel: number; partySize: number }

it.skipIf(!process.env.BALANCE)('balance simulation', () => {
  const results: Result[] = [];
  for (const region of REGION_IDS) {
    for (let n = 0; n < RUNS; n++) {
      const rng = new Rng(region.length * 1000 + n * 17 + 1);
      const run = newRun({ ...DEFAULT_OPTIONS, region }, pickStarters(rng), 'solo', rng.int(1, 1e9));
      let battles = 0, killer = '', enemyLevel = 0;
      for (let step = 0; step < 400 && run.status === 'active'; step++) {
        const options = reachable(run.map, run.pos);
        if (!options.length) break;
        // Prefer a Pokemon Center when the party is hurt.
        const hurt = run.party.reduce((a, m) => a + m.hp / maxHp(m), 0) / run.party.length < 0.5;
        const centre = options.find(id => run.map.nodes[id].type === 'center');
        const content = enterNode(run, hurt && centre ? centre : rng.pick(options));
        if (content.type === 'center') healParty(run);
        if (content.type === 'shop') for (const k of ['superpotion', 'potion', 'greatball']) while (run.money >= 1500 && (run.bag[k] ?? 0) < 3) { run.money -= itemDef(k).price || 300; run.bag[k] = (run.bag[k] ?? 0) + 1; }
        if (content.type === 'battle') {
          let c: BattleContent | undefined = content.battle;
          while (c && run.status === 'active') {
            patchUp(run);
            enemyLevel = Math.max(...(c.trainer?.team ?? [c.wild!]).map(x => x.level));
            const out = fight(run.party, c, rng);
            battles++;
            const res = afterBattle(run, c, out);
            for (const g of res.growth) if (g.kind === 'evolve') { const m = run.party.find(x => x.uid === g.mon); if (m) evolve(m, g.options[0]); }
            for (const k of res.rewards.slice(0, 1)) run.bag[k] = (run.bag[k] ?? 0) + 1;
            if (out.won && c.kind === 'wild' && run.party.length < 6 && (run.bag.pokeball ?? 0) + (run.bag.greatball ?? 0) > 0) {
              const b = run.bag.greatball ? 'greatball' : 'pokeball';
              run.bag[b]--;
              if (rng.chance(0.6)) { c.wild!.hp = maxHp(c.wild!); addCaught(run, c.wild!); }
            }
            if (res.gameOver) { killer = c.trainer ? `${c.kind}:${c.trainer.title}` : `wild`; break; }
            c = c.queue?.length ? { ...c, trainer: c.queue[0], queue: c.queue.slice(1) } : undefined;
            if (res.stageClear) { resolveNode(run); nextStage(run); }
          }
        } else if (content.type === 'event') {
          const ev = eventDef(content.event);
          const ch = ev.choices.find(x => (!x.enabled || x.enabled(run)) && !/도전|승부|막아|기척|레이드|결정|승차|시험|포스터/.test(choiceLabel(x, run))) ?? ev.choices.at(-1)!;
          const res = ch.run(run, rng, ch.pickMon ? run.party[0] : undefined);
          if (res.gotMon && run.party.length < 6) run.party.push(res.gotMon);
        }
        resolveNode(run);
      }
      const r: Result = { region, stage: run.stage, floor: floorOf(run), won: run.status === 'won', killer, battles, avgLevel: Math.round(run.party.reduce((a, m) => a + m.level, 0) / Math.max(1, run.party.length)), maxLevel: Math.max(0, ...run.party.map(m => m.level)), enemyLevel, partySize: run.party.length };
      results.push(r);
      console.log(JSON.stringify(r));
    }
  }
  fs.writeFileSync(process.env.OUT ?? 'balance-report.json', JSON.stringify(results, null, 1));
}, 3_600_000);
