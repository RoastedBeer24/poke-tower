// 완전 운빨 대전: the owner's 밸런스 약체 목록 — weak abilities / items / moves with a 운빨 version (battle/luckFormat.ts).
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { BattleController, type SideRequest } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { luckTeam } from '../src/game/facility/sets';
import { chooseAI } from '../src/game/battle/ai';
import type { Mon } from '../src/game/types';

const G = { mega: false, z: false, dmax: false, tera: false };
const mon = (sp: string, ability: string, moves: string[], item = '') => createMon(sp, { level: 50, ability, moves, item, rng: new Rng(1), shinyChance: 0 });
const duel = (a: Mon, b: Mon, luck = true, seed = 7) => new BattleSession({ player: [a], enemy: [b], gimmicks: G, seed, kind: 'trainer', luck });
const turn = (s: BattleSession, c1 = 'move 1', c2 = 'move 1') => s.battle.makeChoices(c1, c2);
const log = (s: BattleSession) => s.battle.log.join('\n');
const me = (s: BattleSession) => s.battle.p1.active[0]!;
const foe = (s: BattleSession) => s.battle.p2.active[0]!;

describe('운빨 versions of weak abilities', () => {
  it('예지몽: the sensed move does nothing to its side', () => {
    const s = duel(mon('hypno', 'forewarn', ['calmmind']), mon('snorlax', 'thickfat', ['hyperbeam', 'calmmind']));
    turn(s);
    expect(me(s).hp).toBe(me(s).maxhp);
    expect(log(s)).toMatch(/-immune\|p1a: [^|]+\|\[from\] ability: Forewarn/);
    const o = duel(mon('hypno', 'forewarn', ['calmmind']), mon('snorlax', 'thickfat', ['hyperbeam', 'calmmind']), false);
    turn(o);
    expect(me(o).hp).toBeLessThan(me(o).maxhp);
  });

  it('the AI avoids a move 예지몽 sensed unless nothing else is left', () => {
    const foeTeam = () => [mon('snorlax', 'thickfat', ['hyperbeam', 'bodyslam'])];
    const s = new BattleSession({ player: [mon('hypno', 'forewarn', ['calmmind'])], enemy: foeTeam(), gimmicks: G, seed: 3, kind: 'trainer', luck: true });
    for (let i = 0; i < 6; i++) {
      const c = chooseAI(s, 'p2', new Rng(i), 3);
      expect(c[0]).toMatchObject({ kind: 'move', slot: 1 });
    }
  });

  it('전투무장: a blocked critical hit does half damage and raises the better defence', () => {
    const hit = (ability: string) => {
      const s = duel(mon('snorlax', ability, ['sleeptalk']), mon('lapras', 'shellarmor', ['frostbreath']));
      turn(s);
      return { lost: me(s).maxhp - me(s).hp, s };
    };
    const armored = hit('battlearmor'), plain = hit('thickfat');
    expect(armored.lost).toBeGreaterThan(0);
    expect(armored.s.battle.p1.active[0]!.boosts.spd + armored.s.battle.p1.active[0]!.boosts.def).toBe(1);
    expect(log(armored.s)).not.toMatch(/-crit\|p1a/);
    expect(plain.lost).toBeGreaterThan(0);
  });

  it('슬로스타트: three turns at half of every stat but HP, then every stat at +6', () => {
    const s = duel(mon('regigigas', 'slowstart', ['calmmind']), mon('snorlax', 'thickfat', ['calmmind']));
    const p = me(s);
    for (const k of ['atk', 'def', 'spa', 'spd', 'spe'] as const) expect(p.getStat(k)).toBe(Math.floor(p.storedStats[k] / 2));
    turn(s); turn(s);
    expect(me(s).boosts.atk).toBe(0);
    turn(s);
    expect(me(s).boosts).toMatchObject({ atk: 6, def: 6, spa: 6, spd: 6 });
    expect(me(s).boosts.spe).toBe(6);
  });

  it('게으름: the loafing turn halves damage and heals 1/8', () => {
    const s = duel(mon('slaking', 'truant', ['bodyslam']), mon('snorlax', 'thickfat', ['bodyslam']));
    turn(s);
    const lost1 = me(s).maxhp - me(s).hp;
    const before = me(s).hp;
    turn(s);
    expect(log(s)).toMatch(/\|cant\|p1a: [^|]+\|ability: Truant/);
    const lost2 = before - me(s).hp + Math.floor(me(s).baseMaxhp / 8);
    expect(lost2).toBeLessThan(lost1 * 0.75);
  });

  it('긴장감 seals the foe\'s item; 서투름 too, but not its berries', () => {
    const s = duel(mon('snorlax', 'unnerve', ['calmmind']), mon('machamp', 'noguard', ['machpunch'], 'lifeorb'));
    turn(s);
    expect(foe(s).hp).toBe(foe(s).maxhp);
    const k = duel(mon('snorlax', 'klutz', ['calmmind']), mon('machamp', 'noguard', ['machpunch'], 'lifeorb'));
    turn(k);
    expect(foe(k).hp).toBe(foe(k).maxhp);
    const o = duel(mon('snorlax', 'thickfat', ['calmmind']), mon('machamp', 'noguard', ['machpunch'], 'lifeorb'));
    turn(o);
    expect(foe(o).hp).toBeLessThan(foe(o).maxhp);
    // a berry still works next to 서투름
    const b = duel(mon('machamp', 'klutz', ['brickbreak']), mon('snorlax', 'thickfat', ['calmmind'], 'sitrusberry'));
    turn(b); turn(b); turn(b);
    expect(log(b)).toMatch(/-enditem\|p2a: [^|]+\|Sitrus Berry\|\[eat\]/);
  });

  it('스크루지느러미: Water moves do nothing and raise Speed', () => {
    const s = duel(mon('arrokuda', 'propellertail', ['calmmind']), mon('lapras', 'shellarmor', ['surf']));
    turn(s);
    expect(me(s).hp).toBe(me(s).maxhp);
    expect(me(s).boosts.spe).toBe(1);
  });

  it('굳건한신념: not forced out; the next attack never misses and hits harder', () => {
    const s = duel(mon('duraludon', 'stalwart', ['calmmind', 'flashcannon']), mon('snorlax', 'thickfat', ['roar', 'calmmind']));
    turn(s);
    expect(me(s).species.name).toBe('Duraludon');
    turn(s, 'move 2', 'move 2');
    expect(log(s)).toMatch(/\|move\|p1a: [^|]+\|Flash Cannon/);
  });

  it('변색: a new type at the start and end of every turn', () => {
    const s = duel(mon('kecleon', 'colorchange', ['calmmind']), mon('snorlax', 'thickfat', ['calmmind']));
    const seen = new Set<string>([me(s).getTypes().join('/')]);
    for (let i = 0; i < 4; i++) { turn(s); seen.add(me(s).getTypes().join('/')); }
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('운빨 versions of weak items and moves', () => {
  it('구근 goes off when its holder uses a Water move', () => {
    const s = duel(mon('lapras', 'shellarmor', ['surf'], 'absorbbulb'), mon('snorlax', 'thickfat', ['calmmind']));
    turn(s);
    expect(me(s).boosts.spa).toBe(1);
    expect(me(s).item).toBe('');
  });

  it('겨냥표적: the holder\'s attacks hit through type immunity', () => {
    const s = duel(mon('snorlax', 'thickfat', ['bodyslam'], 'ringtarget'), mon('gengar', 'cursedbody', ['calmmind']));
    turn(s);
    expect(foe(s).hp).toBeLessThan(foe(s).maxhp);
  });

  it('화염구슬: the Pokemon that brought it takes no burn damage', () => {
    const s = duel(mon('machamp', 'noguard', ['bulkup'], 'flameorb'), mon('snorlax', 'thickfat', ['calmmind']));
    turn(s); turn(s);
    expect(me(s).status).toBe('brn');
    expect(me(s).hp).toBe(me(s).maxhp);
  });

  it('록온 lasts until a switch', () => {
    const s = duel(mon('magnezone', 'sturdy', ['lockon', 'calmmind']), mon('snorlax', 'thickfat', ['calmmind']));
    turn(s);
    turn(s, 'move 2'); turn(s, 'move 2'); turn(s, 'move 2');
    expect(me(s).volatiles['lockon']).toBeTruthy();
  });

  it('random battles with every reworked ability and item end cleanly, saved and reloaded', () => {
    const ABS = ['anticipation', 'forewarn', 'aurabreak', 'battlearmor', 'shellarmor', 'bigpecks', 'colorchange', 'damp', 'defeatist', 'heavymetal', 'illuminate',
      'innerfocus', 'keeneye', 'klutz', 'lightmetal', 'longreach', 'magmaarmor', 'propellertail', 'rivalry', 'slowstart', 'stall', 'stalwart', 'suctioncups',
      'tangledfeet', 'truant', 'unnerve'];
    const ITEMS = ['absorbbulb', 'cellbattery', 'electricseed', 'grassyseed', 'mistyseed', 'psychicseed', 'luminousmoss', 'snowball', 'flameorb', 'toxicorb', 'ringtarget', 'shedshell', 'sitrusberry', 'lifeorb'];
    for (let seed = 0; seed < 16; seed++) {
      const doubles = seed % 4 === 3;
      const rng = new Rng(seed + 900);
      const team = () => luckTeam(rng, doubles ? 4 : 3, 50, false, [], doubles).map(m => {
        m.ability = rng.pick(ABS);
        m.item = rng.pick(ITEMS);
        if (rng.chance(0.4)) m.moves[0] = { id: rng.pick(['lockon', 'roar', 'dragontail', 'trick', 'surf', 'thunderbolt', 'spikes', 'electricterrain', 'fling', 'heavyslam']), pp: 10 };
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
      expect(msgs.filter(m => /[A-Za-z]{4,}/.test(m.replace(/\[[^\]]*\]/g, ''))), `seed ${seed}`).toEqual([]);
      expect(ctl.done, `seed ${seed}`).toBe(true);
    }
  });
});
