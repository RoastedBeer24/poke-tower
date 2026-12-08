// 운빨 versions of the weak abilities / items (the owner's 밸런스 약체 목록): random 운빨 3v3 battles (Lv.50, AI vs AI).
// The holder side's whole team gets the ability (or item). Two deltas, in win-rate points:
//   vs original: the same battles with the original (non-운빨) version — what the rework added;
//   vs drawn: the same battles with the team's own randomly drawn abilities / items — how it stands against an average draw.
// Run with: LUCKBAL=1 N=300 ONLY=slowstart,unnerve OUT=a npx vitest run tests/luckWeakBal.test.ts  (writes luck-weak-<OUT>.json)
import { it } from 'vitest';
import fs from 'node:fs';
import { BattleSession } from '../src/game/battle/engine';
import { chooseAI } from '../src/game/battle/ai';
import { Rng } from '../src/game/rng';
import { luckTeam } from '../src/game/facility/sets';

const N = +(process.env.N ?? 200);
const G = { mega: false, z: false, dmax: false, tera: true };
export const WEAK_ABILITIES = ['anticipation', 'forewarn', 'aurabreak', 'battlearmor', 'shellarmor', 'bigpecks', 'colorchange', 'damp', 'defeatist', 'heavymetal',
  'illuminate', 'innerfocus', 'keeneye', 'klutz', 'lightmetal', 'longreach', 'magmaarmor', 'propellertail', 'rivalry', 'slowstart', 'stalwart', 'suctioncups',
  'tangledfeet', 'truant', 'unnerve'];
export const WEAK_ITEMS = ['absorbbulb', 'cellbattery', 'electricseed', 'grassyseed', 'mistyseed', 'psychicseed', 'luminousmoss', 'snowball', 'flameorb', 'toxicorb', 'ringtarget', 'shedshell'];

/** what: 'drawn' (as drawn) or ability:<id> / item:<id>; luck: the 운빨 format or the original one. */
function battle(seed: number, what: string, luck: boolean): boolean {
  const rng = new Rng(seed);
  const holderIsP1 = seed % 2 === 0;
  const a = luckTeam(rng, 3, 50), b = luckTeam(rng, 3, 50);
  const holder = holderIsP1 ? a : b;
  const [kind, id] = what.split(':');
  for (const m of holder) { if (kind === 'ability') m.ability = id; if (kind === 'item') m.item = id; }
  const s = new BattleSession({ player: a, enemy: b, gimmicks: G, seed: seed * 31 + 1, kind: 'trainer', enemyGimmicks: true, luck });
  const ai = new Rng(seed * 7 + 3);
  for (let i = 0; i < 300 && !s.ended; i++) {
    for (const side of ['p1', 'p2'] as const) {
      const c = chooseAI(s, side, ai, 2);
      if (c.length && s.submit(side, c)) break;
    }
    s.takeLog();
  }
  return s.winner === (holderIsP1 ? 'p1' : 'p2');
}
const rate = (what: string, luck = true) => { let w = 0; for (let i = 0; i < N; i++) if (battle(5000 + i, what, luck)) w++; return w / N; };

it.skipIf(!process.env.LUCKBAL)('운빨 weak-list rework balance', () => {
  const only = process.env.ONLY?.split(',');
  const list = [...WEAK_ABILITIES.map(x => 'ability:' + x), ...WEAK_ITEMS.map(x => 'item:' + x)].filter(w => !only || only.includes(w.split(':')[1]));
  const drawn = rate('drawn');
  const out: Record<string, { luck: number; vsOriginal: number; vsDrawn: number }> = {};
  for (const w of list) {
    const l = rate(w), o = rate(w, false);
    out[w] = { luck: +(l * 100).toFixed(1), vsOriginal: +((l - o) * 100).toFixed(1), vsDrawn: +((l - drawn) * 100).toFixed(1) };
    console.log(w, out[w]);
  }
  fs.writeFileSync(`luck-weak-${process.env.OUT ?? 'all'}.json`, JSON.stringify({ N, drawn, out }, null, 1));
}, 1e9);
