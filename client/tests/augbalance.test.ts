// Augment balance: random 3v3 battles (Lv.50, AI vs AI). For each battle augment and tier, the holder
// side's win rate is compared with the same battles (same teams and seeds) without the augment.
// Run with: AUGBAL=1 N=800 FROM=0 TO=75 npx vitest run tests/augbalance.test.ts  (writes aug-balance-<FROM>.json)
// ONLY=s51,s52 measures just those; the battle ones of the player-only augments (BATTLE_PLAYER) are measured too.
import { it } from 'vitest';
import fs from 'node:fs';
import { BattleSession } from '../src/game/battle/engine';
import { chooseAI } from '../src/game/battle/ai';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { ALL_SPECIES, species, isLegendary, defaultMoves, Dex, TYPES } from '../src/game/dex';
import { CONCEPTS, toSet, hasTier, type Tier } from '../src/game/augments/defs';
import { applyTeamAugments } from '../src/game/augments/team';
import { HELD } from '../src/game/items';
import type { Mon } from '../src/game/types';

const N = +(process.env.N ?? 200);
const G = { mega: false, z: false, dmax: false, tera: true };
const POOL = ALL_SPECIES.filter(id => { const s = species(id); return !s.forme && !s.isNonstandard && !isLegendary(id) && !s.evos?.length && s.bst >= 420; });
// p40 미진화의 잠재력 is measured with a holder team that can still evolve.
const NFE = ALL_SPECIES.filter(id => { const s = species(id); return !s.forme && !s.isNonstandard && !isLegendary(id) && !!s.evos?.length && s.bst >= 380; });
/** Player-only augments that act in battle (measured too; the rest are run effects). */
const BATTLE_PLAYER = ['p36', 'p37', 'p38', 'p39', 'p40', 'p46', 'p48', 'p49'];
/** Augments about held items are measured with both teams holding random items. */
const WITH_ITEMS = new Set(['e28']);
/** How the holder's team is built: a type (type mastery, p36 단일 타입), 'nfe' (p40), and whether everyone holds items. */
type Kind = { type?: string; nfe?: boolean; items?: boolean };
// Baseline: hooks installed with an augment that does nothing here (these teams already have full EVs).
const NOOP = 'e07:1';

function team(rng: Rng, kind: Kind = {}, holder = false): Mon[] {
  const base = holder && kind.nfe ? NFE : POOL;
  const pool = holder && kind.type ? base.filter(id => species(id).types.includes(kind.type!)) : base;
  return [0, 1, 2].map(() => {
    const m = createMon(rng.pick(pool), { level: 50, rng, item: kind.items ? rng.pick(HELD) : undefined });
    m.moves = defaultMoves(m.species, 50).map(id => ({ id, pp: Dex.moves.get(id).pp }));
    return m;
  });
}

/** Did the holder win? The holder alternates between p1 and p2 so side order does not matter. */
function battle(seed: number, key: string, kind: Kind = {}): boolean {
  const rng = new Rng(seed);
  const holderIsP1 = seed % 2 === 0;
  const a = team(rng, kind, holderIsP1), b = team(rng, kind, !holderIsP1);
  const holder = holderIsP1 ? a : b;
  const t = { name: '', title: '', sprite: '', team: holder, money: 0, skill: 2, augments: [key] };
  applyTeamAugments(new Rng(seed + 7), t, { ascension: 0, region: 'kanto', gimmicks: G, faint: 'revive', exp: 'all' }, holderIsP1 ? b : a);
  const skill = holderIsP1 ? { p1: t.skill, p2: 2 } : { p1: 2, p2: t.skill };
  const sets = holder.map(() => toSet([key]));
  const s = new BattleSession({ player: a, enemy: b, gimmicks: G, seed: seed * 31 + 1, kind: 'trainer', enemyGimmicks: true, augments: holderIsP1 ? { p1: sets } : { p2: sets } });
  const ai = new Rng(seed * 7 + 3);
  for (let i = 0; i < 300 && !s.ended; i++) {
    for (const side of ['p1', 'p2'] as const) {
      const c = chooseAI(s, side, ai, skill[side]);
      if (c.length && s.submit(side, c)) break;
    }
    s.takeLog();
  }
  return s.winner === (holderIsP1 ? 'p1' : 'p2');
}

const rate = (key: string, kind: Kind = {}) => {
  let w = 0;
  for (let i = 0; i < N; i++) if (battle(1000 + i, key, kind)) w++;
  return w / N;
};

it.skipIf(!process.env.AUGBAL)('augment balance', () => {
  const from = +(process.env.FROM ?? 0), to = +(process.env.TO ?? 100);
  const list = CONCEPTS.filter(c => (c.scope !== 'player' || BATTLE_PLAYER.includes(c.id)) && (!process.env.ONLY || process.env.ONLY.split(',').includes(c.id))).slice(from, to);
  const bases: Record<string, number> = {};
  const out: Record<string, { name: string; tiers: (number | null)[] }> = {};
  for (const c of list) {
    // Type mastery is measured with a holder team of that type (players pick it for their party), 단일 타입 with a
    // one-type team, 미진화의 잠재력 with Pokemon that can still evolve.
    const n = +c.id.slice(1);
    const kind: Kind = c.id[0] === 's' && n <= 18 ? { type: TYPES[n - 1] } : c.id === 'p36' ? { type: 'Water' } : c.id === 'p40' ? { nfe: true } : {};
    if (WITH_ITEMS.has(c.id)) kind.items = true;
    const base = (bases[JSON.stringify(kind)] ??= rate(NOOP, kind));
    const tiers = ([1, 2, 3] as Tier[]).map(t => (hasTier(c, t) ? +((rate(`${c.id}:${t}`, kind) - base) * 100).toFixed(1) : null));
    out[c.id] = { name: c.name, tiers };
    console.log(c.id, c.name, tiers.join(' / '));
  }
  const baseRate = bases['{}'];
  fs.writeFileSync(`aug-balance-${from}.json`, JSON.stringify({ N, baseRate, out }, null, 1));
}, 1e9);
