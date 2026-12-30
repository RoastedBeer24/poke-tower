// Battle fuzz regression suite, part 2 (see tests/fuzzBattles.test.ts): every battle facility with its bosses, every
// roulette effect, 운빨 대전's luck-only augments and forms, and battles full of tricky mechanics. FUZZ=1: more seeds.
import { describe, it, expect } from 'vitest';
import { check, seeds, SLOW, ALL_ON, clone, facility, facilitySpec } from './fuzzHarness';
import type { ControllerConfig } from '../src/game/battle/controller';
import { Rng } from '../src/game/rng';
import { augSides, namedTrainer } from '../src/game/facility/luck';
import { makeTeam, makeSet, luckTeam } from '../src/game/facility/sets';
import { factoryTeam } from '../src/game/facility/factoryPool';
import { makeOpponent, FACILITIES, type FacilityId, type FacilityState } from '../src/game/facility/facility';
import { EFFECTS } from '../src/game/facility/roulette';
import { advOpponent } from '../src/game/facility/adversity';
import { pwtOpponent } from '../src/game/facility/pwt';
import { upgradeOptions, applyUpgrade } from '../src/game/facility/luckUpgrade';
import { createMon, maxHp } from '../src/game/mon';
import { ghostBattle, ghostFromServer, npcGhost, startGhost } from '../src/game/ghost';
import { alphaBattleConfig, alphaMultiConfig } from '../src/game/alphaBattle';
import { shaftBattle } from '../src/game/shaftBattle';

describe('battle fuzz: facilities', () => {
  it('tower, house (multi with the AI partner), factory, adversity, PWT and 운빨 대전, with their bosses', () => {
    const problems: string[] = [];
    const rounds = seeds(1, 5);
    for (let r = 0; r < rounds; r++) {
      const cases: [string, FacilityState][] = [];
      for (const id of ['tower', 'house', 'factory', 'pwt', 'luck'] as FacilityId[]) {
        const def = FACILITIES[id];
        cases.push([`${id} streak`, facility(id, 3000 + r * 11 + id.length, 3 + r)]);
        for (const b of def.bosses) cases.push([`${id} boss at ${b}`, facility(id, 3100 + r * 11 + b, b - 1)]);
      }
      // 하나의 난관: black (gimmicks) and white (none, no passives), with fainted and hurt Pokemon carried in.
      for (const mode of ['black', 'white'] as const) for (const kind of ['battle', 'elite', 'boss'] as const) {
        const seed = 3200 + r * 5 + kind.length + (mode === 'white' ? 1 : 0);
        const st = facility('adversity', seed, 0);
        st.adv = { mode, floor: kind === 'boss' ? 9 : 4, doors: [], current: kind };
        st.team[0].hp = 0;
        st.team[1].hp = Math.ceil(maxHp(st.team[1]) / 3);
        st.team[1].status = 'par';
        st.opponent = advOpponent(seed, st.adv.floor, kind, 50, st.team.map(m => m.species));
        cases.push([`adversity ${mode} ${kind}`, st]);
      }
      // PWT finals and 운빨 rounds (later rounds carry more augments), singles and doubles 4v4.
      for (let round = 0; round < 5; round++) {
        const st = facility('luck', 3300 + r * 17 + round, round, s => { s.augs = s.augOffer!.slice(0, 1 + round); if (round % 2) s.rules = { doubles: true }; });
        if (round % 2 && st.team.length < 4) st.team.push(...makeTeam(new Rng(round), 4 - st.team.length, 3, 50));
        st.opponent = makeOpponent(st);
        cases.push([`luck round ${round}${round % 2 ? ' doubles' : ''}`, st]);
      }
      const pwt = facility('pwt', 3400 + r, 2);
      pwt.opponent = pwtOpponent(3400 + r, 2, namedTrainer(3400 + r, 2), 50);
      cases.push(['pwt final', pwt]);
      for (const [label, st] of cases) check(label, facilitySpec(st), st.seed, problems);
    }
    expect(problems).toEqual([]);
  }, 120_000);

  it('우두머리 포켓몬: three box Pokemon against a Lv.68 우두머리 (a wild battle)', () => {
    const problems: string[] = [];
    for (let r = 0; r < seeds(2, 8); r++) {
      const seed = 5200 + r;
      const mine = makeTeam(new Rng(seed), 1 + (r % 3), 3, 50);
      const sp = ['gyarados', 'snorlax', 'garchomp', 'scizor', 'tyranitar', 'gengar', 'lapras', 'aggron'][r % 8]!;
      check(`alpha ${sp}`, { make: () => alphaBattleConfig(clone(mine), { id: `wild:test:${r}`, sp, shiny: r % 5 === 0 }) }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 60_000);

  it('깊은 갱도 우두머리: whoever came along against each stratum\'s 우두머리', () => {
    const problems: string[] = [];
    for (let r = 0; r < seeds(4, 16); r++) check(`shaft ${1 + (r % 4)}`, { make: () => shaftBattle(clone(makeTeam(new Rng(5400 + r), 1 + (r % 3), 3, 50)), (1 + (r % 4)) as 1 | 2 | 3 | 4, r) }, 5400 + r, problems);
    expect(problems).toEqual([]);
  }, 60_000);

  it('배틀팩토리 pool: late sets with a 600족 / 준전설 / 희귀 on both sides, no gimmicks, both levels', () => {
    const problems: string[] = [];
    for (let r = 0; r < seeds(6, 30); r++) {
      const seed = 6100 + r * 13, level = r % 2 ? 100 : 50;
      const st = facility('factory', seed, [14, 20, 21, 27, 33, 48][r % 6]!, s => { s.level = level; s.team = factoryTeam(new Rng(seed + 1), 3, 2 + (r % 3), level, [], true); });
      check(`factory pool set ${Math.floor(st.wins / 7) + 1}`, facilitySpec(st), seed, problems);
    }
    expect(problems).toEqual([]);
  }, 120_000);

  it('우두머리 멀티: two players bring two each into a doubles battle against a Lv.78 우두머리 and its herd', () => {
    const problems: string[] = [];
    for (let r = 0; r < seeds(2, 8); r++) {
      const seed = 5300 + r;
      const a = makeTeam(new Rng(seed), 1 + (r % 3), 2, 50), b = makeTeam(new Rng(seed + 7), 1 + ((r + 1) % 3), 2, 50);
      const sp = ['gyarados', 'snorlax', 'garchomp', 'scizor', 'tyranitar', 'gengar', 'lapras', 'aggron'][r % 8]!;
      check(`alpha multi ${sp}`, { make: () => alphaMultiConfig(clone(a), clone(b), { id: `wild:multi:${r}`, sp, shiny: false }) }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 60_000);
  it('고스트 배틀: full parties against a player ghost (cleaned like a server team) and the NPC stand-in', () => {
    const problems: string[] = [];
    for (let r = 0; r < seeds(3, 12); r++) {
      const seed = 3600 + r * 13;
      const mine = makeTeam(new Rng(seed), r % 3 === 2 ? 1 : 6, 3, 50);
      const ghost = ghostFromServer({ id: 7, name: '고스트', avatar: 'hero_f', team: JSON.parse(JSON.stringify(makeTeam(new Rng(seed + 1), 1 + (r % 6), 3, 50))) });
      expect(ghost).not.toBeNull();
      for (const opp of [ghost!, npcGhost(seed)]) {
        const st = startGhost(opp, mine);
        check(`ghost ${opp.npc ? 'npc' : 'player'} ${mine.length}v${opp.team.length}`, { make: () => ghostBattle(clone(st)).cfg }, seed, problems);
      }
    }
    expect(problems).toEqual([]);
  }, 120_000);

  it('운빨 대전 luck-only augments l01-l06, golden and upgraded forms', () => {
    const problems: string[] = [];
    const rounds = seeds(1, 4);
    for (let r = 0; r < rounds; r++) for (const tier of [1, 2, 3]) for (const doubles of [false, true]) {
      const seed = 3500 + r * 19 + tier * 2 + Number(doubles);
      const rng = new Rng(seed);
      const size = doubles ? 4 : 3;
      // Golden draws (restricted legendaries) and every upgrade the team can take (Mega / Primal / Gigantamax / forms).
      const t1 = luckTeam(rng, size, 50, 1).map(m => { const u = upgradeOptions(m); return u.length ? applyUpgrade(m, rng.pick(u)) : m; });
      const t2 = luckTeam(rng, size, 50, 0.5).map(m => { const u = upgradeOptions(m); return u.length && rng.chance(0.7) ? applyUpgrade(m, rng.pick(u)) : m; });
      t2[0] = makeSet(rng, rng.pick(['charizard', 'mewtwo', 'groudon', 'kyogre', 'rayquaza', 'necrozma', 'zacian']), 50, doubles);
      const luck = ['l01', 'l02', 's53', 'l04', 's42', 'l06'].map(id => `${id}:${tier}`);
      const make = (): ControllerConfig => {
        const p1 = clone(t1), p2 = clone(t2);
        return { p1, p2, kind: 'trainer', doubles, seed, canForfeit: true, gimmicks: ALL_ON, enemyGimmicks: true, ai: { p2: 4 }, augments: augSides(p1, luck.slice(0, 3), p2, luck.slice(3)) };
      };
      check(`luck-only tier ${tier}${doubles ? ' doubles' : ''}`, { make, gimmickRate: 0.6 }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 120_000);

  it('배틀룰렛: every roulette effect', () => {
    const problems: string[] = [];
    const rounds = seeds(1, 3);
    for (let r = 0; r < rounds; r++) EFFECTS.forEach((e, i) => {
      // The Arcade Star's battles carry two effects: quick runs pair them up (each effect in one battle), FUZZ=1 plays each
      // alone and with a random other one.
      if (!SLOW && i % 2) return;
      const seed = 3600 + i * 3 + r * 101;
      const other = SLOW ? (r % 2 ? EFFECTS[(i * 7 + 3 + r) % EFFECTS.length] : undefined) : EFFECTS[i + 1];
      const st = facility('roulette', seed, i % 4 < 2 ? 4 : 20, s => { s.roulette = { board: [], result: e.id, ...(other && other.id !== e.id ? { result2: other.id } : {}) }; });
      check(`roulette ${e.id}${st.roulette?.result2 ? ' + ' + st.roulette.result2 : ''}`, { ...facilitySpec(st), gimmickRate: 0.6 }, seed, problems);
    });
    expect(problems).toEqual([]);
  }, 120_000);
});

describe('battle fuzz: tricky mechanics', () => {
  // Moves and abilities that change who is where, lock a Pokemon in, act later or change forms, with every gimmick.
  type S = [string, string[], string?, string?]; // species, moves, ability, item
  const TEAMS: S[][] = [
    [['pawmot', ['revivalblessing', 'uturn', 'doubleshock', 'protect']], ['zoroark', ['nastyplot', 'nightdaze', 'uturn', 'sludgebomb'], 'illusion'], ['ditto', ['transform'], 'imposter', 'choicescarf'], ['cyclizar', ['shedtail', 'rapidspin', 'knockoff', 'uturn']]],
    [['tatsugiri', ['dracometeor', 'muddywater', 'icywind', 'protect'], 'commander'], ['dondozo', ['orderup', 'wavecrash', 'earthquake', 'protect'], 'unaware'], ['indeedee', ['followme', 'allyswitch', 'psychic', 'trickroom'], 'psychicsurge'], ['aerodactyl', ['skydrop', 'rockslide', 'tailwind', 'protect'], 'unnerve']],
    [['gengar', ['perishsong', 'meanlook', 'shadowball', 'destinybond'], 'cursedbody', 'gengarite'], ['wobbuffet', ['encore', 'counter', 'mirrorcoat', 'destinybond'], 'shadowtag'], ['dragonite', ['outrage', 'hyperbeam', 'roost', 'extremespeed'], 'multiscale', 'normaliumz'], ['golisopod', ['firstimpression', 'liquidation', 'uturn', 'spikes'], 'emergencyexit', 'ejectbutton']],
    [['jirachi', ['doomdesire', 'wish', 'healingwish', 'uturn'], 'serenegrace', 'redcard'], ['slowking', ['futuresight', 'chillyreception', 'slackoff', 'trick'], 'regenerator', 'ejectpack'], ['necrozmaduskmane', ['sunsteelstrike', 'photongeyser', 'swordsdance', 'earthquake'], 'prismarmor', 'ultranecroziumz'], ['palafin', ['jetpunch', 'wavecrash', 'flipturn', 'bulkup'], 'zerotohero']],
    [['mimikyu', ['playrough', 'shadowsneak', 'swordsdance', 'curse'], 'disguise'], ['eiscue', ['iciclecrash', 'bellydrum', 'liquidation', 'substitute'], 'iceface'], ['minior', ['shellsmash', 'acrobatics', 'earthquake', 'powergem'], 'shieldsdown', 'whiteherb'], ['zygarde10', ['thousandarrows', 'coil', 'extremespeed', 'dragondance'], 'powerconstruct']],
    [['terapagos', ['terastarstorm', 'calmmind', 'earthpower', 'rapidspin'], 'terashift'], ['ogerponwellspring', ['ivycudgel', 'hornleech', 'uturn', 'spikyshield'], 'waterabsorb', 'wellspringmask'], ['rayquaza', ['dragonascent', 'vcreate', 'extremespeed', 'dragondance'], 'airlock'], ['charizard', ['flareblitz', 'dragonclaw', 'roost', 'solarbeam'], 'blaze', 'charizarditex']],
    [['smeargle', ['spore', 'stickyweb', 'batonpass', 'shellsmash'], 'moody', 'focussash'], ['hoopaunbound', ['hyperspacefury', 'gunkshot', 'trick', 'drainpunch'], 'magician', 'choiceband'], ['aegislash', ['kingsshield', 'shadowball', 'sacredsword', 'shadowsneak'], 'stancechange'], ['shedinja', ['xscissor', 'shadowsneak', 'willowisp', 'protect'], 'wonderguard', 'focussash']],
    [['mew', ['transform', 'metronome', 'copycat', 'assist'], 'synchronize', 'leftovers'], ['snorlax', ['sleeptalk', 'rest', 'bide', 'curse'], 'thickfat'], ['magcargo', ['rollout', 'uproar', 'shellsmash', 'lavaplume'], 'flamebody'], ['heracross', ['focuspunch', 'fly', 'dig', 'endure'], 'guts', 'flameorb']],
  ];
  const team = (t: S[], rng: Rng) => t.map(([sp, moves, ability, item]) => createMon(sp, { level: 50, rng, moves, ...(ability ? { ability } : {}), ...(item ? { item } : {}) }));
  it('position changes, locks, delayed moves, form changes and all gimmicks, singles and doubles, with augments', () => {
    const problems: string[] = [];
    const rounds = seeds(1, 5);
    // (Quick runs: singles or doubles in turn, and PvP in the other one; FUZZ=1 plays both.)
    for (let r = 0; r < rounds; r++) for (let i = 0; i < TEAMS.length; i++) for (const doubles of SLOW ? [false, true] : [(i + r) % 2 === 1]) {
      const seed = 5000 + r * 101 + i * 2 + Number(doubles);
      const rng = new Rng(seed);
      const t1 = team(TEAMS[i], rng), t2 = team(TEAMS[(i + 1 + r) % TEAMS.length], rng);
      const augs = (r + i) % 3 === 1 ? ['s77:3', 's74:2', 'e33:3', 'e27:2', 's62:2', 'e52:1'] : [];
      const make = (): ControllerConfig => {
        const p1 = clone(t1), p2 = clone(t2);
        return { p1, p2, kind: 'trainer', doubles, seed, canForfeit: true, gimmicks: ALL_ON, enemyGimmicks: true, ai: { p2: 3 }, augments: augs.length ? augSides(p1, augs.slice(0, 3), p2, augs.slice(3)) : undefined };
      };
      check(`tricky team ${i} vs ${(i + 1 + r) % TEAMS.length}${doubles ? ' doubles' : ''}`, { make, gimmickRate: 0.5, switchRate: 0.25 }, seed, problems);
      // Both sides played by people (PvP), the same teams the other way round.
      check(`tricky pvp ${i}${doubles === SLOW ? ' doubles' : ''}`, { make: () => ({ p1: clone(t2), p2: clone(t1), kind: 'pvp', doubles: SLOW ? doubles : !doubles, seed, gimmicks: ALL_ON, ai: {} }), gimmickRate: 0.5, switchRate: 0.25 }, seed + 1, problems);
    }
    expect(problems).toEqual([]);
  }, 120_000);
});
