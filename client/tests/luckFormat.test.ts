// 완전 운빨 대전's own move/ability rules (battle/luckFormat.ts) and draw pools (facility/sets.ts luckPools).
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { BattleController, type SideRequest } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { luckPools, luckTeam, goldenSpecies } from '../src/game/facility/sets';
import { species, moveTip } from '../src/game/dex';
import type { Mon } from '../src/game/types';
import { moveTypeOf, estimateDamage, type Side } from '../src/game/battle/calc';

const G = { mega: false, z: false, dmax: false, tera: false };
const mon = (sp: string, ability: string, moves: string[]) => createMon(sp, { level: 50, ability, moves, rng: new Rng(1), shinyChance: 0 });
function duel(a: Mon, b: Mon, luck = true) {
  return new BattleSession({ player: [a], enemy: [b], gimmicks: G, seed: 7, kind: 'trainer', luck });
}
const turn = (s: BattleSession, c1 = 'move 1', c2 = 'move 1') => s.battle.makeChoices(c1, c2);
const log = (s: BattleSession) => s.battle.log.join('\n');

describe('운빨 format', () => {
  it('is its own format and survives a save', () => {
    const s = duel(mon('pikachu', 'disguise', ['splash']), mon('snorlax', 'thickfat', ['splash']));
    expect(s.battle.format.id).toBe('gen9luckcustomgame');
    const again = new BattleSession(s.cfg, s.snapshot());
    expect(again.resumed).toBe(true);
    expect(again.battle.format.id).toBe('gen9luckcustomgame');
    expect(again.battle.dex.currentMod).toBe('gen9luck');
  });

  it('탈 blocks the first hit for anyone, then costs 1/8; other battles keep the original', () => {
    const s = duel(mon('pikachu', 'disguise', ['splash']), mon('snorlax', 'thickfat', ['tackle']));
    const p = s.battle.p1.active[0]!;
    turn(s);
    expect(p.maxhp - p.hp).toBe(Math.floor(p.baseMaxhp / 8));
    const hp = p.hp;
    turn(s);
    expect(p.hp).toBeLessThan(hp - 1);
    const o = duel(mon('pikachu', 'disguise', ['splash']), mon('snorlax', 'thickfat', ['tackle']), false);
    turn(o);
    expect(o.battle.p1.active[0]!.hp).toBeLessThan(o.battle.p1.active[0]!.maxhp - Math.floor(o.battle.p1.active[0]!.baseMaxhp / 8));
  });

  it('오라휠 works for anyone in its first type; 전광쌍격 costs 3 Attack instead of failing', () => {
    const s = duel(mon('arcanine', 'intimidate', ['aurawheel']), mon('snorlax', 'thickfat', ['splash']));
    turn(s);
    expect(log(s)).not.toMatch(/-fail\|p1a: [^|]+\|move: Aura Wheel/);
    expect(s.battle.p2.active[0]!.hp).toBeLessThan(s.battle.p2.active[0]!.maxhp);
    expect(s.battle.p1.active[0]!.boosts.spe).toBe(1);
    const d = duel(mon('machamp', 'guts', ['doubleshock']), mon('snorlax', 'thickfat', ['splash']));
    turn(d);
    expect(d.battle.p2.active[0]!.hp).toBeLessThan(d.battle.p2.active[0]!.maxhp);
    expect(d.battle.p1.active[0]!.boosts.atk).toBe(-3);
  });

  it('기분파 and 멀티타입 change anyone\'s type', () => {
    const s = duel(mon('pikachu', 'forecast', ['sunnyday']), mon('snorlax', 'thickfat', ['splash']));
    turn(s);
    expect(s.battle.p1.active[0]!.getTypes()).toEqual(['Fire']);
    const m = duel(mon('pikachu', 'multitype', ['surf', 'thunderbolt']), mon('snorlax', 'thickfat', ['splash']));
    expect(m.battle.p1.active[0]!.getTypes()).toEqual(['Water']);
  });

  it('pools: left-out ones never, partner ones only in doubles, form-change abilities in', () => {
    const s = luckPools(false), d = luckPools(true);
    for (const id of ['darkvoid', 'belch', 'spitup', 'swallow', 'stuffcheeks', 'snore', 'dreameater', 'celebrate', 'happyhour', 'magneticflux']) {
      expect(s.moves).not.toContain(id);
      expect(d.moves).not.toContain(id);
    }
    for (const id of ['commander', 'gulpmissile', 'honeygather', 'pickup', 'plus', 'minus', 'friendguard']) {
      expect(s.abilities).not.toContain(id);
      expect(d.abilities).not.toContain(id);
    }
    for (const id of ['helpinghand', 'followme', 'ragepowder', 'allyswitch', 'decorate', 'quash']) {
      expect(s.moves).not.toContain(id);
      expect(d.moves).toContain(id);
    }
    expect(s.abilities).not.toContain('battery');
    expect(d.abilities).toContain('battery');
    for (const id of ['disguise', 'iceface', 'stancechange', 'zenmode', 'comatose', 'asoneglastrier', 'battlebond', 'multitype']) expect(s.abilities).toContain(id);
    expect(s.moves).toContain('aurawheel');
  });

  it('random battles where everyone has a reworked ability end cleanly, saved and reloaded', () => {
    const ABS = ['forecast', 'flowergift', 'hungerswitch', 'poisonpuppeteer', 'teraformzero', 'embodyaspectteal', 'embodyaspecthearthflame', 'battlebond', 'disguise', 'iceface',
      'multitype', 'rkssystem', 'powerconstruct', 'schooling', 'shieldsdown', 'stancechange', 'terashift', 'zenmode', 'zerotohero', 'telepathy', 'healer', 'receiver',
      'powerofalchemy', 'powerspot', 'costar', 'flowerveil', 'runaway', 'comatose', 'asonespectrier'];
    for (let seed = 0; seed < 16; seed++) {
      const doubles = seed % 4 === 3;
      const rng = new Rng(seed + 50);
      const team = () => luckTeam(rng, doubles ? 4 : 3, 50, false, [], doubles).map(m => {
        m.ability = rng.pick(ABS);
        if (rng.chance(0.4)) m.moves[0] = { id: rng.pick(['aurawheel', 'doubleshock', 'hyperspacefury', 'uturn', 'sunnyday', 'snowscape', 'spore']), pp: 10 };
        return m;
      });
      const p1 = team(), p2 = team();
      const cfg = { p1, p2, kind: 'trainer', luck: true, doubles, gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: true, ai: { p2: 3 } };
      const msgs: string[] = [];
      let req: SideRequest | null = null;
      const listen = (c: BattleController) => c.on((side, evs) => { if (side !== 'p1') return; for (const e of evs) { if (e.t === 'request') req = e.req; if (e.t === 'msg') msgs.push(e.text); } });
      let ctl = new BattleController(cfg as never);
      listen(ctl);
      ctl.start();
      const r = new Rng(seed * 7 + 1);
      for (let k = 0; k < 400 && !ctl.done && req; k++) {
        if (k % 2) {
          const save = JSON.parse(JSON.stringify(ctl.snapshot()));
          ctl = new BattleController({ ...cfg, p1: p1.map(m => ({ ...m })), p2: p2.map(m => ({ ...m })), resume: save } as never);
          req = null; listen(ctl); ctl.start();
          req ??= ctl.requestFor('p1');
          if (!req) break;
        }
        const q = req as SideRequest; req = null;
        for (const slot of q.slots) {
          if (q.forceSwitch?.[slot]) { const o = q.team.map((t, i) => ({ t, i })).filter(x => !x.t.active && !x.t.fainted); ctl.choose('p1', slot, o.length ? { kind: 'switch', to: r.pick(o).i } : { kind: 'pass' }); continue; }
          const moves = (q.active?.[slot]?.moves ?? []).map((m, i) => ({ m, i })).filter(x => !x.m.disabled);
          ctl.choose('p1', slot, { kind: 'move', slot: moves.length ? r.pick(moves).i : 0 });
        }
      }
      expect(msgs.some(m => m.includes('이어 갈 수 없어')), `seed ${seed}`).toBe(false);
      expect(ctl.done, `seed ${seed}`).toBe(true);
    }
  });
});

describe('운빨 damage preview / AI', () => {
  const side = (m: Mon, extra: Partial<Side> = {}): Side => ({ mon: m, species: m.species, types: [...createMonTypes(m)], tera: null, boosts: {}, status: null, hpPct: 1, ability: m.ability, item: m.item, ...extra });
  const createMonTypes = (m: Mon) => (m.species === 'arcanine' ? ['Fire'] : m.species === 'machamp' ? ['Fighting'] : ['Normal']);
  it('Aura Wheel takes the user\'s first type only in 운빨', () => {
    const a = side(mon('arcanine', 'intimidate', ['aurawheel']));
    expect(moveTypeOf('aurawheel', a, { luck: true }).type).toBe('Fire');
    expect(moveTypeOf('aurawheel', a, {}).type).toBe('Electric');
  });
  it('Hunger Switch: full belly hits harder, hungry does not', () => {
    const a = mon('machamp', 'hungerswitch', ['closecombat']), d = mon('snorlax', 'thickfat', ['splash']);
    const full = estimateDamage('closecombat', side(a), side(d), { luck: true })!;
    const hungry = estimateDamage('closecombat', side(a, { vols: ['luck:hangry'] }), side(d), { luck: true })!;
    const plain = estimateDamage('closecombat', side(a), side(d), {})!;
    expect(full.max).toBeGreaterThan(plain.max);
    expect(hungry.max).toBe(plain.max);
  });
});

it('황금 뽑기 draws only fully evolved legendaries (no Cosmog / Cosmoem)', () => {
  const pool = goldenSpecies();
  expect(pool).not.toContain('cosmoem');
  expect(pool).not.toContain('cosmog');
  expect(pool).toContain('solgaleo');
  for (const id of pool) expect(species(id).evos?.filter(e => species(e).exists && !species(e).isNonstandard) ?? []).toEqual([]);
});

it('불가사의부적 is never drawn in 운빨 대전 (an unwinnable foe); a Max Move tip shows the base move\'s category', () => {
  for (const d of [false, true]) expect(luckPools(d).abilities).not.toContain('wonderguard');
  expect(moveTip('maxlightning', 130, 'thunderbolt')).toMatch(/전기 · 특수/);
  expect(moveTip('maxlightning', 130, 'thunderpunch')).toMatch(/전기 · 물리/);
  expect(moveTip('maxguard')).toMatch(/변화/);
});
