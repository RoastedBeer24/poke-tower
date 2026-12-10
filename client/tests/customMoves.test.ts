// This game's own moves and abilities (game/battle/custom.ts): 유성권 and 유성연타 for Ledian, in every battle and in 운빨.
import { describe, it, expect } from 'vitest';
import { BattleSession } from '../src/game/battle/engine';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { Dex, koItem, koMove, koAbility, koMoveDesc, koAbilityDesc, levelMoves, species, tmMoves } from '../src/game/dex';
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

  describe('the third round of buffs', () => {
    const lostHp = (x: BattleSession, p: 'p1' | 'p2') => x.battle[p].active[0]!.maxhp - x.battle[p].active[0]!.hp;
    it('slots, stats, moves and Korean names', () => {
      for (const sp of ['simisage', 'simisear', 'simipour']) expect(species(sp).abilities.H).toBe('Simian Mastery');
      expect(species('ariados').abilities.H).toBe('Keen Pincer');
      expect(species('vespiquen').abilities.H).toBe("Queen's Command");
      expect(species('probopass').abilities.H).toBe('Steelworker');
      expect(species('luxray').abilities.H).toBe('X-ray Vision');
      expect(species('hitmonchan').abilities.H).toBe('Weaving');
      expect(species('probopass').baseStats.atk).toBe(75);
      expect(species('luxray').baseStats.atk).toBe(130);
      expect(species('gumshoos').baseStats.atk).toBe(115);
      expect(levelMoves('probopass')).toContainEqual([1, 'tripleunit']);
      expect(levelMoves('hitmonchan')).toContainEqual([1, 'dempseyroll']);
      expect(koAbility('simianmastery')).toBe('삼불원');
      expect(koAbility('keenpincer')).toBe('협각');
      expect(koAbility('queenscommand')).toBe('여왕의명령');
      expect(koAbility('xrayvision')).toBe('투시안광');
      expect(koAbility('weaving')).toBe('위빙');
      expect(koMove('tripleunit')).toBe('트리플유닛');
      expect(koMove('dempseyroll')).toBe('뎀프시롤');
      expect(Dex.moves.get('tripleunit')).toMatchObject({ type: 'Steel', category: 'Physical', multihit: 3 });
      expect(Dex.moves.get('tripleunit').flags.contact).toBeFalsy();
    });

    it('삼불원: own-type moves x1.8 / 1.5 and never miss', () => {
      const a = play(mon('simipour', 'simianmastery', ['surf']), mon('snorlax', 'thickfat', ['calmmind']), 3);
      const b = play(mon('simipour', 'gluttony', ['surf']), mon('snorlax', 'thickfat', ['calmmind']), 3);
      expect(lostHp(a, 'p2') / lostHp(b, 'p2')).toBeGreaterThan(1.12);
      let miss = 0;
      for (let seed = 1; seed <= 20; seed++) if (/-miss/.test(play(mon('simipour', 'simianmastery', ['hydropump']), mon('snorlax', 'thickfat', ['calmmind']), seed).battle.log.join('\n'))) miss++;
      expect(miss).toBe(0);
    });

    it('협각: contact on a slower foe always crits; not on a faster one', () => {
      const slow = play(mon('ariados', 'keenpincer', ['poisonjab']), mon('snorlax', 'thickfat', ['calmmind']), 2);
      expect(slow.battle.log.join('\n')).toMatch(/-crit\|p2a/);
      let crits = 0;
      for (let seed = 1; seed <= 10; seed++) if (/-crit/.test(play(mon('ariados', 'keenpincer', ['poisonjab']), mon('jolteon', 'voltabsorb', ['calmmind']), seed).battle.log.join('\n'))) crits++;
      expect(crits).toBeLessThan(4);
    });

    it('여왕의명령: no hazard damage, sturdier at full HP', () => {
      const s = new BattleSession({ player: [mon('snorlax', 'thickfat', ['stealthrock']), mon('vespiquen', 'queenscommand', ['calmmind'])], enemy: [mon('snorlax', 'thickfat', ['stealthrock']), mon('vespiquen', 'queenscommand', ['calmmind'])], gimmicks: G, seed: 1, kind: 'trainer' });
      s.battle.makeChoices('move 1', 'move 1');
      s.battle.makeChoices('switch 2', 'switch 2');
      expect(s.battle.p1.active[0]!.hp).toBe(s.battle.p1.active[0]!.maxhp);
      const q = play(mon('vespiquen', 'queenscommand', ['calmmind']), mon('snorlax', 'thickfat', ['bodyslam']), 4);
      const n = play(mon('vespiquen', 'pressure', ['calmmind']), mon('snorlax', 'thickfat', ['bodyslam']), 4);
      expect(lostHp(q, 'p1')).toBeLessThan(lostHp(n, 'p1') * 0.85);
    });

    it('강철술사 + 트리플유닛: three Steel hits, no contact', () => {
      const s = play(mon('probopass', 'steelworker', ['tripleunit']), mon('ferrothorn', 'roughskin', ['calmmind']), 2);
      const log = s.battle.log.join('\n');
      expect(log).toMatch(/\|move\|p1a: [^|]+\|Triple Unit/);
      expect(s.battle.p1.active[0]!.hp).toBe(s.battle.p1.active[0]!.maxhp); // Rough Skin never triggered
    });

    it('투시안광: through Substitute and Reflect; contact hits raise Speed', () => {
      const s = new BattleSession({ player: [mon('luxray', 'xrayvision', ['wildcharge'])], enemy: [mon('snorlax', 'thickfat', ['substitute'])], gimmicks: G, seed: 1, kind: 'trainer' });
      s.battle.makeChoices('move 1', 'move 1');
      expect(s.battle.p2.active[0]!.hp).toBeLessThan(s.battle.p2.active[0]!.maxhp * 0.75 + 1);
      const r = play(mon('luxray', 'xrayvision', ['calmmind']), mon('snorlax', 'thickfat', ['bodyslam']), 2);
      expect(r.battle.p1.active[0]!.boosts.spe).toBe(1);
    });

    it('위빙: +1 evasion for each contact move aimed at it; +1 Attack / Speed for each dodge', () => {
      const s = play(mon('hitmonchan', 'weaving', ['bulkup']), mon('snorlax', 'thickfat', ['bodyslam']), 2);
      expect(s.battle.p1.active[0]!.boosts.evasion).toBe(1);
      const t = play(mon('hitmonchan', 'weaving', ['bulkup']), mon('snorlax', 'thickfat', ['hypervoice']), 2);
      expect(t.battle.p1.active[0]!.boosts.evasion).toBe(0);
      // A dodge: give it lots of evasion and let a contact attacker swing a few times.
      let dodges = 0;
      for (let seed = 1; seed <= 10; seed++) {
        const d = new BattleSession({ player: [mon('hitmonchan', 'weaving', ['doubleteam'])], enemy: [mon('snorlax', 'thickfat', ['bodyslam'])], gimmicks: G, seed, kind: 'trainer' });
        for (let i = 0; i < 3 && !d.ended; i++) d.battle.makeChoices('move 1', 'move 1');
        const h = d.battle.p1.active[0]!;
        if (/-miss\|p2a: [^|]+\|p1a/.test(d.battle.log.join('\n'))) { dodges++; expect(h.boosts.atk).toBeGreaterThan(0); expect(h.boosts.spe).toBeGreaterThan(0); }
      }
      expect(dodges).toBeGreaterThan(0);
      // Protect stops the move: no evasion.
      const p = play(mon('hitmonchan', 'weaving', ['protect']), mon('snorlax', 'thickfat', ['bodyslam']), 2);
      expect(p.battle.p1.active[0]!.boosts.evasion).toBe(0);
    });

    it('뎀프시롤: +1 evasion at the start of the turn, punches last; fails if hit first', () => {
      const s = play(mon('hitmonchan', 'keeneye', ['dempseyroll']), mon('snorlax', 'thickfat', ['calmmind']), 1);
      const log = s.battle.log.join('\n');
      expect(log.indexOf('-singleturn|p1a')).toBeLessThan(log.indexOf('|move|p2a'));
      expect(log.indexOf('|move|p2a')).toBeLessThan(log.indexOf('|move|p1a'));
      expect(s.battle.p1.active[0]!.boosts.evasion).toBe(1);
      expect(lostHp(s, 'p2')).toBeGreaterThan(0);
      const f = play(mon('hitmonchan', 'keeneye', ['dempseyroll']), mon('snorlax', 'thickfat', ['tackle']), 3);
      if (!/-miss/.test(f.battle.log.join('\n'))) expect(f.battle.log.join('\n')).toMatch(/cant\|p1a: [^|]+\|Dempsey Roll/);
    });

    it('교활함: status moves at +0.5 (not on Dark foes), contact moves take the target\'s raised stats first', () => {
      expect(species('liepard').abilities.H).toBe('Cunning');
      expect(koAbility('cunning')).toBe('교활함');
      const order = (foeMove: string) => {
        const log = play(mon('liepard', 'cunning', ['calmmind']), mon('electrode', 'static', [foeMove]), 1).battle.log.join('\n');
        return log.indexOf('|move|p1a') < log.indexOf('|move|p2a');
      };
      expect(order('tackle')).toBe(true); // faster foe, priority 0: Liepard first
      expect(order('quickattack')).toBe(false); // +1 still goes first
      // Dark foes: a status move fails like Prankster's.
      const d = play(mon('liepard', 'cunning', ['thunderwave']), mon('umbreon', 'synchronize', ['calmmind']), 1);
      expect(d.battle.log.join('\n')).toMatch(/-immune\|p2a/);
      expect(d.battle.p2.active[0]!.status).toBe('');
      // Steal: even through Protect.
      const s = new BattleSession({ player: [mon('liepard', 'cunning', ['scratch', 'swift', 'fakeout'])], enemy: [mon('snorlax', 'thickfat', ['bulkup', 'protect'])], gimmicks: G, seed: 3, kind: 'trainer' });
      s.battle.makeChoices('move 2', 'move 1');
      s.battle.makeChoices('move 2', 'move 1'); // non-contact: nothing taken
      expect(s.battle.p2.active[0]!.boosts.atk).toBe(2);
      s.battle.makeChoices('move 1', 'move 2'); // Protect up: still taken
      const [l, x] = [s.battle.p1.active[0]!, s.battle.p2.active[0]!];
      expect(l.boosts).toMatchObject({ atk: 2, def: 2 });
      expect(x.boosts).toMatchObject({ atk: 0, def: 0 });
      // A move that fails on its own (Steel Roller with no terrain; Fake Out can't even be chosen after the first turn) takes nothing.
      const f = new BattleSession({ player: [mon('liepard', 'cunning', ['steelroller'])], enemy: [mon('snorlax', 'thickfat', ['bulkup'])], gimmicks: G, seed: 3, kind: 'trainer' });
      for (let i = 0; i < 2; i++) f.battle.makeChoices('move 1', 'move 1');
      expect(f.battle.p1.active[0]!.boosts.atk).toBe(0);
      expect(f.battle.p2.active[0]!.boosts.atk).toBe(2);
    });

    it('fan Megas: Mega Flygon, Mega Jumpluff and Mega Infernape evolve with their stones', () => {
      expect(Dex.species.get('infernapemega').baseStats).toEqual({ hp: 76, atk: 144, def: 86, spa: 109, spd: 81, spe: 138 });
      expect(Dex.species.get('infernapemega').bst).toBe(Dex.species.get('infernape').bst + 100);
      for (const [id, sp, stone, ability] of [['flygonmega', 'flygon', 'flygonite', 'compoundeyes'], ['jumpluffmega', 'jumpluff', 'jumpluffite', 'windrider'], ['infernapemega', 'infernape', 'infernapite', 'technician'], ['empoleonmega', 'empoleon', 'empoleonite', 'maelstrom'], ['torterramega', 'torterra', 'torterrite', 'sustainingpower'], ['serperiormega', 'serperior', 'serperiorite', 'cyclering'], ['samurottmega', 'samurott', 'samurottite', 'durandal']] as const) {
        expect(Dex.species.get(id)).toMatchObject({ exists: true, isMega: true, battleOnly: Dex.species.get(sp).name });
        expect(Dex.items.get(stone).megaStone).toEqual({ [Dex.species.get(sp).name]: Dex.species.get(id).name });
        expect(koItem(stone)).toMatch(/나이트$/);
        const m = { ...mon(sp, Dex.species.get(sp).abilities[0], ['protect']), item: stone };
        const s = new BattleSession({ player: [m], enemy: [mon('snorlax', 'thickfat', ['calmmind'])], gimmicks: { ...G, mega: true }, seed: 1, kind: 'trainer' });
        s.battle.makeChoices('move 1 mega', 'move 1');
        const p = s.battle.p1.active[0]!;
        expect(p.species.id).toBe(id);
        expect(p.ability).toBe(ability);
      }
    });

    it('Mega Empoleon 메일스트롬 and Mega Torterra 지탱의힘; the Torterra line no longer learns Curse', () => {
      expect(Dex.species.get('empoleonmega').baseStats).toEqual({ hp: 84, atk: 131, def: 98, spa: 126, spd: 106, spe: 85 });
      expect(Dex.species.get('torterramega').baseStats).toEqual({ hp: 105, atk: 109, def: 155, spa: 75, spd: 125, spe: 56 });
      for (const id of ['empoleonmega', 'torterramega']) expect(Dex.species.get(id).bst).toBe(Dex.species.get(id.replace('mega', '')).bst + 100);
      expect(koAbility('maelstrom')).toBe('메일스트롬');
      expect(koAbility('sustainingpower')).toBe('지탱의힘');
      for (const id of ['turtwig', 'grotle', 'torterra']) {
        expect(levelMoves(id).map(([, m]) => m), id).not.toContain('curse');
        expect(tmMoves(id), id).not.toContain('curse');
      }
      // 메일스트롬: rain on entry, Speed x1.1 in it.
      const e = new BattleSession({ player: [{ ...mon('empoleon', 'torrent', ['splash']), item: 'empoleonite' }], enemy: [mon('snorlax', 'thickfat', ['splash'])], gimmicks: { ...G, mega: true }, seed: 1, kind: 'trainer' });
      e.battle.makeChoices('move 1 mega', 'move 1');
      const ep = e.battle.p1.active[0]!;
      expect(e.battle.field.weather).toBe('raindance');
      expect(Math.abs(ep.getStat('spe') - ep.storedStats.spe * 1.1)).toBeLessThanOrEqual(1);
      // 지탱의힘: super-effective hits x0.8 and 1/16 back after a hit, once per move.
      const hit = (ability: string, move: string, foeMoves = [move]) => {
        const b = new BattleSession({ player: [{ ...mon('torterra', 'overgrow', ['splash']), item: 'torterrite' }], enemy: [mon('glaceon', 'snowcloak', foeMoves)], gimmicks: { ...G, mega: true }, seed: 2, kind: 'trainer' });
        const t = b.battle.p1.active[0]!;
        if (ability !== 'mega') { t.setAbility(ability); b.battle.makeChoices('move 1', 'move 1'); } else b.battle.makeChoices('move 1 mega', 'move 1');
        return { b, t, log: b.battle.log.join('\n') };
      };
      const r = hit('mega', 'powdersnow');
      expect(r.t.species.id).toBe('torterramega');
      expect(r.log).toMatch(/-heal\|p1a[^\n]*\[from\] ability: Sustaining Power/);
      const mul = hit('mega', 'icywind');
      expect(mul.t.hp).toBeLessThan(mul.t.maxhp);
      const multi = hit('mega', 'iciclespear', ['iciclespear']);
      expect(new Set(multi.log.match(/-heal\|p1a[^\n]*Sustaining Power/g) ?? []).size).toBe(1); // split logs repeat each line
    });
    it('Mega Serperior 순환의고리 and Mega Samurott 뒤랑달; the Oshawott line buys three swords', () => {
      expect(Dex.species.get('serperiormega').baseStats).toEqual({ hp: 75, atk: 80, def: 125, spa: 120, spd: 128, spe: 100 });
      expect(Dex.species.get('samurottmega').baseStats).toEqual({ hp: 95, atk: 140, def: 110, spa: 90, spd: 93, spe: 100 });
      for (const id of ['serperiormega', 'samurottmega']) expect(Dex.species.get(id).bst).toBe(Dex.species.get(id.replace('mega', '')).bst + 100);
      expect(Dex.species.get('samurottmega').types).toEqual(['Water', 'Steel']);
      expect(koAbility('cyclering')).toBe('순환의고리');
      expect(koAbility('durandal')).toBe('뒤랑달');
      for (const id of ['oshawott', 'dewott', 'samurott']) for (const m of ['kingsword', 'aquacutter', 'sacredsword']) expect(tmMoves(id), id).toContain(m);
      expect(tmMoves('samurotthisui')).not.toContain('kingsword');
      // 순환의고리: Leaf Storm -2 stays for the turn, then +3 at the end of the next one (= +1); a foe's Growl stays; 1/5 of damage back.
      const s = new BattleSession({ player: [{ ...mon('serperior', 'overgrow', ['leafstorm', 'protect']), item: 'serperiorite' }], enemy: [mon('blissey', 'naturalcure', ['growl', 'tackle'])], gimmicks: { ...G, mega: true }, seed: 3, kind: 'trainer' });
      const sp = s.battle.p1.active[0]!;
      s.battle.makeChoices('move 1 mega', 'move 1');
      expect(sp.species.id).toBe('serperiormega');
      expect(sp.boosts.spa).toBe(-2);
      expect(sp.boosts.atk).toBe(-1);
      s.battle.makeChoices('move 2', 'move 2');
      expect(sp.boosts.spa).toBe(1);
      expect(sp.boosts.atk).toBe(-1);
      s.battle.makeChoices('move 2', 'move 2');
      expect(sp.boosts.spa).toBe(1);
      const t = new BattleSession({ player: [{ ...mon('serperior', 'overgrow', ['coil']), item: 'serperiorite' }], enemy: [mon('snorlax', 'thickfat', ['bodyslam'])], gimmicks: { ...G, mega: true }, seed: 3, kind: 'trainer' });
      t.battle.makeChoices('move 1 mega', 'move 1');
      expect(t.battle.log.join('\n')).toMatch(/-heal\|p1a[^\n]*\[from\] ability: Cycle Ring/);
      // 뒤랑달: no drops from foes (Growl), but its own Close Combat drops happen; slicing moves x1.2.
      const d = new BattleSession({ player: [{ ...mon('samurott', 'torrent', ['closecombat']), item: 'samurottite' }], enemy: [mon('blissey', 'naturalcure', ['growl'])], gimmicks: { ...G, mega: true }, seed: 4, kind: 'trainer' });
      const dp = d.battle.p1.active[0]!;
      d.battle.makeChoices('move 1 mega', 'move 1');
      expect(dp.species.id).toBe('samurottmega');
      expect(dp.boosts).toMatchObject({ atk: 0, def: -1, spd: -1 });
      const bp = (move: string) => d.battle.runEvent('BasePower', dp, d.battle.p2.active[0], d.battle.dex.getActiveMove(move), d.battle.dex.moves.get(move).basePower, true);
      expect(bp('razorshell')).toBe(Math.round(75 * 4915 / 4096));
      expect(bp('waterfall')).toBe(80);
    });
    it('모래폭풍: Ground and Rock at once, sure to hit in a sandstorm, reaches Dig; Flygon and the sand Pokemon learn it', () => {
      expect(Dex.moves.get('sandtempest')).toMatchObject({ exists: true, type: 'Ground', category: 'Special', basePower: 110, accuracy: 70 });
      expect(koMove('sandtempest')).toBe('모래폭풍');
      expect(levelMoves('flygon')).toContainEqual([32, 'sandtempest']);
      for (const sp of ['tyranitar', 'probopass', 'palossand', 'sandyshocks', 'cacturne', 'hippowdon', 'gigalith', 'sandaconda']) expect(tmMoves(sp), sp).toContain('sandtempest');
      expect(tmMoves('garchomp')).not.toContain('sandtempest');
      // Both matchups add up (log2): Fire takes Ground x2 and Rock x2; Steel/Fighting takes Ground x2 but Rock x0.25.
      const eff = (sp: string) => { const b = new BattleSession({ player: [mon('flygon', 'levitate', ['sandtempest'])], enemy: [mon(sp, Dex.species.get(sp).abilities[0], ['splash'])], gimmicks: G, seed: 1, kind: 'trainer' });
        const t = b.battle.p2.active[0]!; return t.runEffectiveness(b.battle.dex.getActiveMove('sandtempest')); };
      expect(eff('arcanine')).toBe(2);   // Fire: Ground x2, Rock x2 -> x4
      expect(eff('lucario')).toBe(-1);
      // Sure to hit in a sandstorm: never a miss over many tries.
      let miss = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const b = new BattleSession({ player: [mon('flygon', 'sandspirit', ['sandtempest'])], enemy: [mon('snorlax', 'thickfat', ['calmmind'])], gimmicks: G, seed, kind: 'trainer' });
        b.battle.makeChoices('move 1', 'move 1');
        if (/-miss/.test(b.battle.log.join('\n'))) miss++;
      }
      expect(miss).toBe(0);
      // Underground: hit.
      const d = new BattleSession({ player: [mon('flygon', 'sandspirit', ['sandtempest'])], enemy: [mon('excadrill', 'moldbreaker', ['dig'])], gimmicks: G, seed: 2, kind: 'trainer' });
      d.battle.makeChoices('move 1', 'move 1'); // Excadrill digs first (faster in sand)
      d.battle.makeChoices('move 1', 'move 1');
      expect(d.battle.log.join('\n')).toMatch(/\|move\|p1a: [^|]+\|Sand Tempest\|p2a/);
      expect(Dex.species.get('flygonmega').baseStats).toMatchObject({ atk: 90, spa: 110 });
    });
  });
});
