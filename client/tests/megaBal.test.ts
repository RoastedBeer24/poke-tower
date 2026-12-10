// Mega balance: the owner's own Megas against official ones. 3v3 Lv.50 singles, AI vs AI: one side has the Mega
// (base form holding its stone, Mega Evolution on) + two random facility Pokemon; the other side three random ones.
// "base" = the same battles with the un-Mega'd Pokemon holding Life Orb / Choice item instead (what the Mega adds).
// Run with: MEGABAL=1 N=300 npx vitest run tests/megaBal.test.ts  (ONLY=infernapemega,... to pick; writes mega-bal.json)
import { it } from 'vitest';
import fs from 'node:fs';
import { Dex } from '@pkmn/sim';
import { BattleSession } from '../src/game/battle/engine';
import { chooseAI } from '../src/game/battle/ai';
import { Rng } from '../src/game/rng';
import { makeSet, makeTeam } from '../src/game/facility/sets';
import { species } from '../src/game/dex';

const N = +(process.env.N ?? 200);
export const OWN = ['infernapemega', 'empoleonmega', 'torterramega', 'serperiormega', 'samurottmega', 'flygonmega', 'jumpluffmega'];
export const REF = ['blazikenmega', 'swampertmega', 'sceptilemega', 'lucariomega', 'garchompmega', 'metagrossmega', 'gardevoirmega', 'charizardmegay',
  'venusaurmega', 'salamencemega', 'aggronmega', 'medichammega', 'ampharosmega', 'gallademega', 'heracrossmega', 'scizormega'];

function battle(seed: number, mega: string, on: boolean): boolean {
  const rng = new Rng(seed);
  const sp = species(mega);
  const me = makeSet(rng, mega, 50);
  me.species = sp.baseSpecies.toLowerCase().replace(/[^a-z0-9]/g, '');
  me.ability = Dex.species.get(me.species).abilities[0];
  me.item = on ? toItem(sp.requiredItem!) : 'lifeorb';
  const mates = makeTeam(rng, 2, 3, 50, [me.species]).map(m => (m.item = m.item === 'lifeorb' ? 'leftovers' : m.item, m));
  const foe = makeTeam(rng, 3, 3, 50, [me.species]);
  const mine = [me, ...mates];
  const p1 = seed % 2 === 0;
  const s = new BattleSession({ player: p1 ? mine : foe, enemy: p1 ? foe : mine, gimmicks: { mega: true, z: false, dmax: false, tera: false }, seed: seed * 31 + 1, kind: 'trainer', enemyGimmicks: true });
  const ai = new Rng(seed * 7 + 3);
  for (let i = 0; i < 300 && !s.ended; i++) {
    for (const side of ['p1', 'p2'] as const) {
      const c = chooseAI(s, side, ai, 2);
      if (c.length && s.submit(side, c)) break;
    }
    s.takeLog();
  }
  return s.winner === (p1 ? 'p1' : 'p2');
}
const toItem = (name: string) => Dex.items.get(name).id;
const rate = (mega: string, on: boolean) => { let w = 0; for (let i = 0; i < N; i++) if (battle(9000 + i, mega, on)) w++; return w / N; };

it.skipIf(!process.env.MEGABAL)('mega balance', () => {
  const only = process.env.ONLY?.split(',');
  const out: Record<string, { mega: number; base: number; delta: number; bst: number }> = {};
  for (const m of [...OWN, ...REF].filter(x => !only || only.includes(x))) {
    const a = rate(m, true), b = rate(m, false);
    const st = species(m).baseStats;
    out[m] = { mega: +(a * 100).toFixed(1), base: +(b * 100).toFixed(1), delta: +((a - b) * 100).toFixed(1), bst: st.hp + st.atk + st.def + st.spa + st.spd + st.spe };
    console.log(m, out[m]);
  }
  fs.writeFileSync(`mega-bal.json`, JSON.stringify({ N, out }, null, 1));
}, 1e9);
