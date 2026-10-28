// The battle twists and boss patterns (s51-s77, e26-e52, the battle ones of p26-p52): every tier of every one
// runs in AI battles without breaking the simulator, and everything it puts in the log has a Korean line.
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { chooseAI } from '../src/game/battle/ai';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { ALL_SPECIES, species, isLegendary, defaultMoves, Dex } from '../src/game/dex';
import { CONCEPTS, toSet, hasTier, type Tier } from '../src/game/augments/defs';
import { applyTeamAugments } from '../src/game/augments/team';
import { HELD } from '../src/game/items';
import { parseLog } from '../src/game/battle/text';
import type { Mon } from '../src/game/types';

const G = { mega: false, z: false, dmax: false, tera: true };
const POOL = ALL_SPECIES.filter(id => { const s = species(id); return !s.forme && !s.isNonstandard && !isLegendary(id) && !s.evos?.length && s.bst >= 420; });
const QUIET = new Set(['', 't:', 'gametype', 'player', 'teamsize', 'gen', 'tier', 'rule', 'start', 'turn', 'upkeep', 'request', 'switch', 'drag', 'poke', 'teampreview', 'j', 'c', 'l', 'win', 'debug', 'inactive', 'inactiveoff', 'move', '-hint', 'done', 'replace', 'clearpoke', '-anim', '-mustrecharge', '-damage', '-heal', '-weather', '-message', 'tie', '-formechange', 'detailschange']);
const BATTLE_PLAYER = ['p36', 'p37', 'p38', 'p39', 'p40', 'p46', 'p48', 'p49'];
const NEW = CONCEPTS.filter(c => (/^[se](5[1-9]|[67]\d)$/.test(c.id) || /^e(2[6-9]|[345]\d)$/.test(c.id) || BATTLE_PLAYER.includes(c.id)));

function team(rng: Rng): Mon[] {
  return [0, 1, 2].map(() => {
    const m = createMon(rng.pick(POOL), { level: 50, rng, item: rng.pick(HELD) });
    m.moves = defaultMoves(m.species, 50).map(id => ({ id, pp: Dex.moves.get(id).pp }));
    return m;
  });
}

function play(key: string, seed: number) {
  const rng = new Rng(seed);
  const a = team(rng), b = team(rng);
  const t = { name: '', title: '', sprite: '', team: b, money: 0, skill: 2, augments: [key] };
  applyTeamAugments(new Rng(seed + 7), t, { ascension: 0, region: 'kanto', gimmicks: G, faint: 'revive', exp: 'all' }, a);
  const sets = b.map(() => toSet([key]));
  // Both sides hold it half of the time (some effects only act against the other side's augments).
  const s = new BattleSession({ player: a, enemy: b, gimmicks: G, seed, kind: 'trainer', enemyGimmicks: true, augments: seed % 2 ? { p2: sets } : { p1: a.map(() => toSet([key])), p2: sets } });
  const ai = new Rng(seed * 7 + 3);
  for (let i = 0; i < 200 && !s.ended; i++) {
    for (const side of ['p1', 'p2'] as const) {
      const c = chooseAI(s, side, ai, 2);
      if (c.length && s.submit(side, c)) break;
    }
    s.takeLog();
  }
  return s;
}

describe('augment twists', () => {
  it('adds at least 25 new augments per tier in each scope', () => {
    const fresh = (scope: string, from: number) => CONCEPTS.filter(c => c.scope === scope && +c.id.slice(1) >= from);
    for (const t of [1, 2, 3] as Tier[]) {
      expect(fresh('shared', 51).filter(c => hasTier(c, t)).length).toBeGreaterThanOrEqual(25);
      expect(fresh('player', 26).filter(c => hasTier(c, t)).length).toBeGreaterThanOrEqual(25);
      expect(fresh('enemy', 26).filter(c => hasTier(c, t)).length).toBeGreaterThanOrEqual(25);
    }
  });
  it('every tier of every new battle augment runs and speaks Korean', () => {
    const bad = new Map<string, string>();
    const silent = new Map<string, string>();
    const broken: string[] = [];
    for (const c of NEW) for (const t of [1, 2, 3] as Tier[]) {
      if (!hasTier(c, t)) continue;
      const key = `${c.id}:${t}`;
      for (let g = 0; g < 3; g++) {
        let s: BattleSession;
        try { s = play(key, 500 + g * 13 + t); } catch (e) { broken.push(`${key}: ${(e as Error).stack?.split("\n").slice(0, 6).join(" | ")}`); continue; }
        if (!s.ended) broken.push(`${key}: did not end`);
        const lines = s.battle.log;
        for (const e of parseLog(lines, (sd, i) => `${sd}${i}`, 'p1')) {
          if (e.t === 'msg' && /\[Gen|Custom Game|\[from\]|\[of\]|undefined|NaN|[A-Z][a-z]+\/[A-Z]/.test(e.text)) bad.set(e.text, key);
        }
        for (const l of lines) {
          if (!l.startsWith('|') || l.startsWith('|split|') || l.includes('[silent]') || l.includes('[upkeep]')) continue;
          const cmd = l.split('|')[1]!;
          if (QUIET.has(cmd) || (cmd === '-singleturn' && l.includes('Roost')) || l.includes('Power Trick') || l.includes('-fieldactivate')) continue;
          if (!parseLog([l], (sd, i) => `${sd}${i}`, 'p1').some(e => e.t === 'msg')) silent.set(l.replace(/p\d[ab]: m\d/g, 'X'), key);
        }
      }
    }
    expect(broken).toEqual([]);
    expect([...bad]).toEqual([]);
    expect([...silent]).toEqual([]);
  }, 600_000);
});
