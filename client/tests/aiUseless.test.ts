// The AI never picks a move that visibly does nothing (abilities, items, field, the 운빨 versions), unless nothing else is left.
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { chooseAI, statusUseless, type AiStyle } from '../src/game/battle/ai';
import { effectiveness } from '../src/game/battle/calc';
import type { Mon } from '../src/game/types';

const G = { mega: false, z: false, dmax: false, tera: false };
const mon = (sp: string, ability: string, moves: string[], item = '') => createMon(sp, { level: 50, ability, moves, item, rng: new Rng(1), shinyChance: 0 });
const battle = (player: Mon[], enemy: Mon[], luck = false) => new BattleSession({ player, enemy, gimmicks: G, seed: 5, kind: 'trainer', luck });
/** The slots the AI (p2) picks over a few seeds. */
const picks = (s: BattleSession, style: AiStyle = 'balanced') => new Set(Array.from({ length: 8 }, (_, i) => (chooseAI(s, 'p2', new Rng(i), 3, style)[0] as { slot: number }).slot));
const useless = (s: BattleSession, id: string) => statusUseless(s, s.battle.p2.active[0]!, s.battle.dex.moves.get(id), s.battle.p1.active[0]!);

describe('AI: no useless moves', () => {
  it('운빨 스크루지느러미 takes no Water damage, so the AI does not use Water moves on it', () => {
    const ai = () => [mon('vaporeon', 'waterabsorb', ['hydropump', 'quickattack'])];
    expect(picks(battle([mon('snorlax', 'propellertail', ['rest'])], ai(), true))).toEqual(new Set([1]));
    expect(picks(battle([mon('snorlax', 'propellertail', ['rest'])], ai(), false))).toEqual(new Set([0]));
  });

  it('운빨 과녁 lets its holder hit through type immunities, and the AI knows it', () => {
    const ai = () => [mon('rhydon', 'rockhead', ['earthquake', 'gust'], 'ringtarget')];
    expect(picks(battle([mon('skarmory', 'sturdy', ['rest'])], ai(), true))).toEqual(new Set([0]));
    expect(picks(battle([mon('skarmory', 'sturdy', ['rest'])], ai(), false))).toEqual(new Set([1]));
  });

  it('priority moves into 비비드바디 / 사이코필드, explosions into 습기', () => {
    expect(picks(battle([mon('bruxish', 'dazzling', ['rest'])], [mon('dragonite', 'innerfocus', ['extremespeed', 'tackle'])]))).toEqual(new Set([1]));
    expect(picks(battle([mon('bruxish', 'strongjaw', ['rest'])], [mon('dragonite', 'innerfocus', ['extremespeed', 'tackle'])]))).toEqual(new Set([0]));
    expect(picks(battle([mon('quagsire', 'damp', ['rest'])], [mon('electrode', 'static', ['explosion', 'tackle'])]))).toEqual(new Set([1]));
  });

  it('status moves that would do nothing', () => {
    const vs = (ability: string, luck = false, item = '') => battle([mon('snorlax', ability, ['rest', 'tackle'], item), mon('pikachu', 'static', ['tackle'])], [mon('gengar', 'cursedbody', ['confuseray', 'taunt', 'roar', 'growl', 'screech', 'spore', 'calmmind', 'substitute', 'leechseed', 'encore'])], luck);
    expect(useless(vs('owntempo'), 'confuseray')).toBe(true);
    expect(useless(vs('innerfocus', true), 'confuseray')).toBe(true);
    expect(useless(vs('innerfocus', false), 'confuseray')).toBe(false);
    expect(useless(vs('oblivious'), 'taunt')).toBe(true);
    expect(useless(vs('suctioncups'), 'roar')).toBe(true);
    expect(useless(vs('stalwart', true), 'roar')).toBe(true);
    expect(useless(vs('thickfat'), 'roar')).toBe(false);
    expect(useless(vs('clearbody'), 'growl')).toBe(true);
    expect(useless(vs('hypercutter'), 'growl')).toBe(true);
    expect(useless(vs('defiant'), 'growl')).toBe(true);
    expect(useless(vs('bigpecks', true), 'screech')).toBe(true);
    expect(useless(vs('flowerveil', true), 'screech')).toBe(true);
    expect(useless(vs('thickfat'), 'screech')).toBe(false);
    expect(useless(vs('overcoat'), 'spore')).toBe(true);
    expect(useless(vs('thickfat', false, 'safetygoggles'), 'spore')).toBe(true);
    expect(useless(vs('magicbounce'), 'taunt')).toBe(true);
    expect(useless(vs('thickfat'), 'encore')).toBe(true); // it has not moved yet
    const s = vs('thickfat');
    s.battle.p2.active[0]!.boosts.spa = 6; s.battle.p2.active[0]!.boosts.spd = 6;
    expect(useless(s, 'calmmind')).toBe(true);
    s.battle.p1.active[0]!.addVolatile('substitute');
    expect(useless(s, 'confuseray')).toBe(true);
  });

  it('a stall trainer stops trying a move the target cannot be hit by', () => {
    const ai = () => [mon('gengar', 'cursedbody', ['confuseray', 'pound'])];
    expect(picks(battle([mon('snorlax', 'owntempo', ['rest'])], ai()), 'stall')).toEqual(new Set([1]));
    expect(picks(battle([mon('snorlax', 'thickfat', ['rest'])], ai()), 'stall').has(0)).toBe(true);
  });

  it('the damage preview knows 스크루지느러미, 과녁 and 마그마의무장 in 운빨 battles', () => {
    const side = (sp: string, ability: string, moves: string[], item = '') => ({ mon: mon(sp, ability, moves, item), ability, item, hpPct: 1 });
    expect(effectiveness('surf', side('vaporeon', 'waterabsorb', ['surf']), side('snorlax', 'propellertail', ['rest']), { luck: true })).toBe(0);
    expect(effectiveness('surf', side('vaporeon', 'waterabsorb', ['surf']), side('snorlax', 'propellertail', ['rest']))).toBe(1);
    expect(effectiveness('earthquake', side('rhydon', 'rockhead', ['earthquake'], 'ringtarget'), side('skarmory', 'sturdy', ['rest']), { luck: true })).toBe(2);
    expect(effectiveness('earthquake', side('rhydon', 'rockhead', ['earthquake'], 'ringtarget'), side('skarmory', 'sturdy', ['rest']))).toBe(0);
  });
});
