// This game's own moves and abilities (game/battle/custom.ts): 유성권 and 유성연타 for Ledian, in every battle and in 운빨.
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { Dex, koMove, koAbility, koMoveDesc, koAbilityDesc, levelMoves, species } from '../src/game/dex';
import { luckPools } from '../src/game/facility/sets';
import { estimateDamage } from '../src/game/battle/calc';

const G = { mega: false, z: false, dmax: false, tera: false };
const mon = (sp: string, ability: string, moves: string[]) => createMon(sp, { level: 50, ability, moves, rng: new Rng(1), shinyChance: 0 });
const lost = (ability: string, move: string, luck = false) => {
  const s = new BattleSession({ player: [mon('ledian', ability, [move])], enemy: [mon('blissey', 'naturalcure', ['calmmind'])], gimmicks: G, seed: 4, kind: 'trainer', luck });
  s.battle.makeChoices('move 1', 'move 1');
  const b = s.battle.p2.active[0]!;
  return { dmg: b.maxhp - b.hp, log: s.battle.log.join('\n') };
};

describe('this game\'s own moves and abilities', () => {
  it('data, Korean text, Ledian\'s hidden ability and level-up move', () => {
    expect(Dex.moves.get('meteorbarrage')).toMatchObject({ exists: true, type: 'Flying', basePower: 25, multihit: 3, willCrit: true, category: 'Physical' });
    expect(Dex.moves.get('meteorbarrage').flags.punch).toBeTruthy();
    expect(koMove('meteorbarrage')).toBe('유성연타');
    expect(koAbility('meteorfist')).toBe('유성권');
    expect(koMoveDesc('meteorbarrage')).toMatch(/3번/);
    expect(koAbilityDesc('meteorfist')).toMatch(/특수방어/);
    expect(species('ledian').abilities.H).toBe('Meteor Fist');
    expect(levelMoves('ledian')).toContainEqual([45, 'meteorbarrage']);
  });

  it('유성권: punches hit with Sp. Def (110) instead of Attack (35); other moves are unchanged', () => {
    for (const luck of [false, true]) {
      const fist = lost('meteorfist', 'drainpunch', luck).dmg, plain = lost('swarm', 'drainpunch', luck).dmg;
      expect(fist).toBeGreaterThan(plain * 2);
      expect(lost('meteorfist', 'aerialace', luck).dmg).toBe(lost('swarm', 'aerialace', luck).dmg);
    }
  });

  it('유성연타: three critical Flying hits', () => {
    const { log, dmg } = lost('swarm', 'meteorbarrage');
    expect(dmg).toBeGreaterThan(0);
    expect(log.match(/-crit\|p2a/g)?.length).toBe(3);
    expect(log).toMatch(/-hitcount\|p2a: [^|]+\|3/);
  });

  it('운빨 대전 draws them like any other move / ability', () => {
    for (const d of [false, true]) {
      expect(luckPools(d).moves).toContain('meteorbarrage');
      expect(luckPools(d).abilities).toContain('meteorfist');
    }
    const s = new BattleSession({ player: [mon('snorlax', 'meteorfist', ['meteorbarrage'])], enemy: [mon('blissey', 'naturalcure', ['calmmind'])], gimmicks: G, seed: 4, kind: 'trainer', luck: true });
    s.battle.makeChoices('move 1', 'move 1');
    expect(s.battle.log.join('\n')).toMatch(/-hitcount\|p2a: [^|]+\|3/);
  });

  it('the damage preview uses Sp. Def for 유성권 punches', () => {
    const side = (ability: string) => ({ mon: mon('ledian', ability, ['icepunch']), ability, item: '', hpPct: 1 });
    const foe = { mon: mon('snorlax', 'thickfat', ['rest']), ability: 'immunity', item: '', hpPct: 1 };
    const a = estimateDamage('icepunch', side('meteorfist'), foe)!, b = estimateDamage('icepunch', side('swarm'), foe)!;
    expect(a.max).toBeGreaterThan(b.max * 2);
  });

  it('Delibird, Luvdisc, Kricketune, Beautifly and Dustox: ability slots, stats, level-up moves', () => {
    expect(species('delibird').abilities.H).toBe('Santa Sack');
    expect(species('kricketune').abilities).toMatchObject({ 0: 'Swarm', 1: 'Technician', H: 'Sharp Melody' });
    expect(species('kricketune').baseStats).toMatchObject({ spa: 75, spe: 81, atk: 85 });
    expect(species('beautifly').abilities.H).toBe('Gorgeous Wings');
    expect(species('dustox').abilities.H).toBe('Toxic Scales');
    expect(levelMoves('luvdisc')).toContainEqual([1, 'lovewave']);
    expect(Dex.moves.get('present').accuracy).toBe(true);
    for (const id of ['santasack', 'sharpmelody', 'gorgeouswings', 'toxicscales']) expect(koAbilityDesc(id)).not.toBe('');
    expect(koMove('lovewave')).toBe('러브웨이브');
    expect(koMoveDesc('present')).toMatch(/반드시 맞는다/);
  });

  const play = (a: ReturnType<typeof mon>, b: ReturnType<typeof mon>, seed: number, turns = 1, luck = false) => {
    const s = new BattleSession({ player: [a], enemy: [b], gimmicks: G, seed, kind: 'trainer', luck });
    for (let i = 0; i < turns && !s.ended; i++) s.battle.makeChoices('move 1', 'move 1');
    return s;
  };

  it('산타의자루: Present always hits a foe for 120; without it the power is random and it may heal', () => {
    const dmg = new Set<number>();
    let healed = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = play(mon('delibird', 'santasack', ['present']), mon('snorlax', 'thickfat', ['calmmind']), seed);
      const t = s.battle.p2.active[0]!;
      expect(t.hp).toBeLessThan(t.maxhp);
      dmg.add(Math.round(((t.maxhp - t.hp) / t.maxhp) * 10));
      const o = play(mon('delibird', 'hustle', ['present']), mon('snorlax', 'thickfat', ['calmmind']), seed);
      if (/-heal\|p2a/.test(o.battle.log.join('\n')) || o.battle.p2.active[0]!.hp === o.battle.p2.active[0]!.maxhp) healed++;
      expect(o.battle.log.join('\n')).not.toMatch(/-miss/);
    }
    expect(healed).toBeGreaterThan(0);
    expect(dmg.size).toBeLessThanOrEqual(2); // one power, only the damage roll varies
  });

  it('예리한선율: sound attacks always land a critical hit and hit harder', () => {
    const s = play(mon('kricketune', 'sharpmelody', ['hypervoice']), mon('snorlax', 'thickfat', ['calmmind']), 3);
    expect(s.battle.log.join('\n')).toMatch(/-crit\|p2a/);
    const o = play(mon('kricketune', 'swarm', ['hypervoice']), mon('snorlax', 'thickfat', ['calmmind']), 3);
    const lost = (x: BattleSession) => x.battle.p2.active[0]!.maxhp - x.battle.p2.active[0]!.hp;
    expect(lost(s)).toBeGreaterThan(lost(o) * 1.6);
  });

  it('러브웨이브: infatuates even a genderless foe now and then', () => {
    let hits = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s = play(mon('luvdisc', 'swiftswim', ['lovewave']), mon('magnezone', 'sturdy', ['calmmind']), seed);
      if (s.battle.p2.active[0]!.volatiles['attract']) hits++;
    }
    expect(hits).toBeGreaterThan(2);
    expect(hits).toBeLessThan(20);
  });

  it('화려한날갯짓: Bug / Flying special moves raise Speed, others do not', () => {
    expect(play(mon('beautifly', 'gorgeouswings', ['bugbuzz']), mon('snorlax', 'thickfat', ['calmmind']), 2).battle.p1.active[0]!.boosts.spe).toBe(1);
    expect(play(mon('beautifly', 'gorgeouswings', ['airslash']), mon('snorlax', 'thickfat', ['calmmind']), 2, 2).battle.p1.active[0]!.boosts.spe).toBe(2);
    expect(play(mon('beautifly', 'gorgeouswings', ['psychic']), mon('snorlax', 'thickfat', ['calmmind']), 2).battle.p1.active[0]!.boosts.spe).toBe(0);
  });

  it('맹독비늘: contact attackers are sometimes badly poisoned', () => {
    let tox = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = play(mon('dustox', 'toxicscales', ['calmmind']), mon('snorlax', 'thickfat', ['bodyslam']), seed);
      if (s.battle.p2.active[0]!.status === 'tox') tox++;
    }
    expect(tox).toBeGreaterThan(1);
    expect(tox).toBeLessThan(15);
  });

  it('names have no spaces (the official style)', () => {
    for (const id of ['santasack', 'sharpmelody', 'gorgeouswings', 'toxicscales', 'sandspirit', 'savagefang', 'flamerush', 'blazingfur', 'eelevate', 'firemane'])
      expect(koAbility(id)).not.toMatch(/\s|[A-Za-z]/);
    for (const id of ['acrobaticdance', 'nihillight', 'lovewave', 'meteorbarrage']) expect(koMove(id)).not.toMatch(/\s|[A-Za-z]/);
    expect(koAbility('sandspirit')).toBe('모래정령');
    expect(koMove('acrobaticdance')).toBe('곡예춤');
  });

  it('Flygon, Mightyena, Rapidash, Flareon and Dewgong', () => {
    expect(species('flygon').abilities.H).toBe('Sand Spirit');
    expect(species('mightyena').abilities.H).toBe('Savage Fang');
    expect(species('rapidash').abilities.H).toBe('Flame Rush');
    expect(species('rapidashgalar').abilities.H).not.toBe('Flame Rush');
    expect(species('flareon').abilities.H).toBe('Blazing Fur');
    expect(levelMoves('dewgong')).toContainEqual([40, 'acrobaticdance']);
  });

  it('모래정령: sandstorm on entry and immune to Ground moves', () => {
    const s = play(mon('flygon', 'sandspirit', ['calmmind']), mon('garchomp', 'roughskin', ['earthquake']), 1);
    expect(s.battle.field.weather).toBe('sandstorm');
    const f = s.battle.p1.active[0]!;
    expect(s.battle.log.join('\n')).toMatch(/-immune\|p1a/);
    expect(f.maxhp - f.hp).toBeLessThanOrEqual(Math.ceil(f.maxhp / 16) + 1); // only the sand chip, if any
    const g = play(mon('flygon', 'sandspirit', ['calmmind']), mon('garchomp', 'roughskin', ['earthquake']), 1);
    expect(g.battle.p1.active[0]!.isGrounded()).toBeFalsy();
  });

  it('난폭한엄니: a bite moving first does double damage', () => {
    const lostHp = (x: BattleSession) => x.battle.p2.active[0]!.maxhp - x.battle.p2.active[0]!.hp;
    const fang = play(mon('mightyena', 'savagefang', ['crunch']), mon('snorlax', 'thickfat', ['calmmind']), 5);
    const plain = play(mon('mightyena', 'quickfeet', ['crunch']), mon('snorlax', 'thickfat', ['calmmind']), 5);
    expect(lostHp(fang)).toBeGreaterThan(lostHp(plain) * 1.7);
    // Not a bite: unchanged.
    const a = play(mon('mightyena', 'savagefang', ['tackle']), mon('snorlax', 'thickfat', ['calmmind']), 5);
    const b = play(mon('mightyena', 'quickfeet', ['tackle']), mon('snorlax', 'thickfat', ['calmmind']), 5);
    expect(lostHp(a)).toBe(lostHp(b));
  });

  it('불꽃질주: Fire moves go first at full HP', () => {
    const s = play(mon('rapidash', 'flamerush', ['flamecharge']), mon('dragapult', 'clearbody', ['calmmind']), 1);
    const log = s.battle.log.join('\n');
    expect(log.indexOf('|move|p1a')).toBeLessThan(log.indexOf('|move|p2a'));
    const o = play(mon('rapidash', 'runaway', ['flamecharge']), mon('dragapult', 'clearbody', ['calmmind']), 1);
    const l2 = o.battle.log.join('\n');
    expect(l2.indexOf('|move|p2a')).toBeLessThan(l2.indexOf('|move|p1a'));
  });

  it('작열모피: Fire moves x1.3, contact damage (not Water) halved', () => {
    const lostHp = (x: BattleSession, p: 'p1' | 'p2') => x.battle[p].active[0]!.maxhp - x.battle[p].active[0]!.hp;
    const f = play(mon('flareon', 'blazingfur', ['flamethrower']), mon('snorlax', 'thickfat', ['calmmind']), 2);
    const o = play(mon('flareon', 'flashfire', ['flamethrower']), mon('snorlax', 'thickfat', ['calmmind']), 2);
    expect(lostHp(f, 'p2') / lostHp(o, 'p2')).toBeGreaterThan(1.15);
    const h = play(mon('flareon', 'blazingfur', ['calmmind']), mon('snorlax', 'thickfat', ['bodyslam']), 2);
    const n = play(mon('flareon', 'flashfire', ['calmmind']), mon('snorlax', 'thickfat', ['bodyslam']), 2);
    expect(lostHp(h, 'p1')).toBeLessThan(lostHp(n, 'p1') * 0.65);
    // Water moves do double.
    const w = play(mon('flareon', 'blazingfur', ['calmmind']), mon('blastoise', 'torrent', ['watergun']), 2);
    const v = play(mon('flareon', 'flashfire', ['calmmind']), mon('blastoise', 'torrent', ['watergun']), 2);
    expect(lostHp(w, 'p1') / lostHp(v, 'p1')).toBeGreaterThan(1.8);
  });

  it('곡예춤: +1 Attack and Speed', () => {
    const s = play(mon('dewgong', 'thickfat', ['acrobaticdance']), mon('snorlax', 'thickfat', ['calmmind']), 1);
    expect(s.battle.p1.active[0]!.boosts).toMatchObject({ atk: 1, spe: 1 });
  });
});
