// Battle fuzz regression suite (harness: tests/fuzzHarness.ts), part 1: augments, the climb, 아스달 and online battles.
// Every battle entry point that saves battles is played with random legal choices, gimmicks, switches and items, twice:
// never reloaded, and saved + reloaded at every request. Both must end cleanly and play out the same. Part 2:
// tests/fuzzFacilities.test.ts, raids: tests/fuzzRaids.test.ts. FUZZ=1 runs many more seeds (slow).
import { describe, it, expect } from 'vitest';
import { check, seeds, ALL_ON, clone, facility } from './fuzzHarness';
import type { ControllerConfig } from '../src/game/battle/controller';
import type { RunOptions } from '../src/game/types';
import { Rng } from '../src/game/rng';
import { CONCEPTS, hasTier, type Tier } from '../src/game/augments/defs';
import * as A from '../src/game/augments/run';
import { applyTeamAugments } from '../src/game/augments/team';
import { augSides, npcOpponent, namedTrainer } from '../src/game/facility/luck';
import { makeTeam } from '../src/game/facility/sets';
import { newRun, DEFAULT_OPTIONS, type BattleContent } from '../src/game/run';
import { climbBattle } from '../src/game/climbBattle';
import { makeTrainer, makeWild, makeGymLeader, makeEliteFour, makeChampion, makeFinalBoss, makeRegionNpc, makeMidBoss } from '../src/game/trainers';
import { ancientBosses } from '../src/game/ancient';
import { createMon, maxHp } from '../src/game/mon';
import { fieldWeather } from '../src/game/weather';
import { ROAM_TURNS } from '../src/game/roamers';

describe('battle fuzz: augments', () => {
  // Every augment key of every tier, both sides (the 운빨 대전 path: any augment on any side).
  it('every augment of every tier saves, resumes and plays out the same', () => {
    const keys: Record<Tier, string[]> = { 1: [], 2: [], 3: [] };
    for (const c of CONCEPTS) for (const t of [1, 2, 3] as Tier[]) if (hasTier(c, t)) keys[t].push(`${c.id}:${t}`);
    const groups: string[][] = [];
    const rng = new Rng(77);
    for (const t of [1, 2, 3] as Tier[]) {
      const list = rng.shuffle([...keys[t]]);
      for (let i = 0; i < list.length; i += 10) groups.push(list.slice(i, i + 10));
    }
    const problems: string[] = [];
    const rounds = seeds(1, 4);
    for (let r = 0; r < rounds; r++) for (let g = 0; g < groups.length; g += 2) {
      const seed = 1000 + g * 13 + r * 7;
      const doubles = (g / 2 + r) % 3 === 2;
      const o1 = npcOpponent(seed, (g + r) % 5, namedTrainer(seed, 1), 50, 0, { doubles }), o2 = npcOpponent(seed + 1, (g + 1) % 5, namedTrainer(seed, 2), 50, 0, { doubles });
      const a1 = groups[g], a2 = groups[(g + 1) % groups.length];
      const make = (): ControllerConfig => {
        const p1 = clone(o1.team), p2 = clone(o2.team);
        return { p1, p2, kind: 'trainer', doubles, seed, canForfeit: true, gimmicks: ALL_ON, enemyGimmicks: true, ai: { p2: 3 }, aiStyle: { p2: o2.style }, augments: augSides(p1, a1, p2, a2) };
      };
      check(`augments ${a1.join(' ')} vs ${a2.join(' ')}${doubles ? ' (doubles)' : ''}`, { make }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 120_000);
});

/** A climb run in Augment Climb mode (or not), with a party fit for the stage. */
function climbRun(seed: number, stage: number, aug: boolean, owners: string[] = [A.SOLO]) {
  const rng = new Rng(seed);
  const level = Math.min(100, 8 + stage * 9) as 50;
  const party = makeTeam(rng, 6, Math.min(3, Math.floor(stage / 3)), level).map((m, i) => ({ ...m, ...(owners[0] !== A.SOLO ? { owner: owners[i % owners.length] } : {}) }));
  const opts: RunOptions = { ...DEFAULT_OPTIONS, region: 'kanto', augments: aug };
  const run = newRun(opts, party, owners[0] === A.SOLO ? 'solo' : 'coop', seed);
  run.party = party;
  run.stage = stage;
  if (aug) {
    A.initAugments(run, owners);
    run.aug!.tier = (1 + (seed % 3)) as Tier;
    for (const o of owners) run.aug!.owned[o] = rng.shuffle(A.offerPool(opts, run.aug!.tier, [])).slice(0, 8);
    if (seed % 4 === 0) run.aug!.curse = 2; // e30's lingering curse
  }
  run.bag = { pokeball: 5, greatball: 3, potion: 3, superpotion: 2, revive: 1, fullheal: 1, ether: 1 };
  return { run, rng, opts };
}

function climbBattleOf(seed: number, kind: string, stage: number, aug: boolean, run: ReturnType<typeof climbRun>['run'], rng: Rng, opts: RunOptions): BattleContent {
  const region = run.region;
  let b: BattleContent;
  switch (kind) {
    case 'wild': b = { kind: 'wild', wild: makeWild(rng, 'grass', stage, 5, opts, region) }; break;
    case 'trainer': b = { kind: 'trainer', trainer: makeTrainer(rng, 'grass', stage, 8, opts, region, false) }; break;
    case 'doubles': b = { kind: 'trainer', doubles: true, trainer: makeTrainer(rng, 'cave', stage, 8, opts, region, false, true) }; break;
    case 'elite': b = { kind: 'elite', trainer: makeTrainer(rng, 'forest', stage, 12, opts, region, true) }; break;
    case 'npc': b = { kind: 'npc', trainer: seed % 2 ? makeRegionNpc(rng, region, stage, 12, opts) : makeMidBoss(rng, region, stage, 10, opts) }; break;
    case 'gym': b = { kind: 'boss', trainer: makeGymLeader(rng, region, seed % 8, stage, opts) }; break;
    case 'e4': b = { kind: 'boss', trainer: makeEliteFour(rng, region, seed % 4, opts) }; break;
    case 'champion': b = { kind: 'boss', trainer: makeChampion(rng, region, opts) }; break;
    case 'final': b = { kind: 'boss', trainer: makeFinalBoss(rng, region, opts) }; break;
    default: b = { kind: 'boss', trainer: ancientBosses(rng, 11 + (seed % 2), opts)[seed % 2] };
  }
  if (aug && b.trainer) {
    const t = b.trainer;
    const tier = run.aug!.tier;
    const pool = CONCEPTS.filter(c => (c.scope === 'enemy' || c.scope === 'shared') && hasTier(c, tier)).map(c => `${c.id}:${tier}`);
    t.augments = rng.shuffle(pool).slice(0, kind === 'trainer' ? 2 : 5);
    applyTeamAugments(rng, t, opts, run.party);
  }
  return b;
}

describe('battle fuzz: climb', () => {
  it('normal and Augment Climb battles (wild, trainers, doubles, bosses, co-op) save and resume', () => {
    const kinds = ['wild', 'trainer', 'doubles', 'elite', 'npc', 'gym', 'e4', 'champion', 'final', 'ancient'];
    const problems: string[] = [];
    const rounds = seeds(2, 8);
    for (let r = 0; r < rounds; r++) kinds.forEach((kind, k) => {
      const seed = 2000 + r * 31 + k;
      const stage = kind === 'e4' ? 9 : kind === 'champion' || kind === 'final' || kind === 'ancient' ? 10 : 1 + ((seed * 3) % 8);
      const aug = (r + k) % 4 !== 3;
      const coop = kind !== 'doubles' && (r + k) % 5 === 4;
      const { run, rng, opts } = climbRun(seed, stage, aug, coop ? ['a', 'b'] : [A.SOLO]);
      const battle = climbBattleOf(seed, kind, stage, aug, run, rng, opts);
      if (coop && battle.wild) battle.wild2 = makeWild(rng, 'grass', stage, 5, opts, run.region);
      const base = clone(run), b0 = clone(battle);
      const make = () => { const rr = clone(base); return climbBattle(rr, clone(b0), { coop }); };
      check(`climb ${kind} stage ${stage}${aug ? ' augments' : ''}${coop ? ' co-op' : ''}`, { make, bag: run.bag, flee: true }, seed, problems);
    });
    expect(problems).toEqual([]);
  }, 120_000);
});

describe('battle fuzz: 아스달 and online', () => {
  /** The adventure party: six box Pokemon. */
  const party = (seed: number, level: number) => { const rng = new Rng(seed); return makeTeam(rng, 6, 2, 50).map(m => { const x = { ...m, level }; x.hp = maxHp(x); return x; }); };
  const WILD_BAG = { pokeball: 5, greatball: 3, ultraball: 2, potion: 3, superpotion: 2, revive: 1, fullheal: 2 };

  it('wild and trainer battles (field weather, roamers, strong ones, asleep, Kyogre with its orb)', () => {
    const problems: string[] = [];
    const rounds = seeds(1, 6);
    const wilds: { species: string; level: number; item?: string; alpha?: boolean; asleep?: boolean; roamer?: boolean; weather?: 'rain' | 'snow' | 'sand' | 'fog' }[] = [
      { species: 'kyogre', level: 45, item: 'blueorb' }, { species: 'groudon', level: 45, item: 'redorb', weather: 'rain' },
      { species: 'raikou', level: 40, roamer: true }, { species: 'suicune', level: 40, roamer: true, weather: 'rain' },
      { species: 'garchomp', level: 38, alpha: true, weather: 'sand' }, { species: 'snorlax', level: 30, asleep: true, weather: 'snow' },
      { species: 'abra', level: 12, weather: 'fog' }, { species: 'wobbuffet', level: 25 }, { species: 'regigigas', level: 50 }, { species: 'ditto', level: 30 },
    ];
    for (let r = 0; r < rounds; r++) wilds.forEach((w, i) => {
      const seed = 4000 + i * 7 + r * 97;
      const foe = createMon(w.species, { level: w.level, rng: new Rng(seed), ...(w.item ? { item: w.item } : {}), evs: w.alpha ? { hp: 84, atk: 84, def: 84, spa: 84, spd: 84, spe: 84 } : { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } });
      if (w.asleep) foe.status = 'slp';
      const p1 = party(seed, 40);
      const make = (): ControllerConfig => ({
        p1: clone(p1), p2: [clone(foe)], kind: 'wild', doubles: false, seed, gimmicks: { mega: false, z: false, dmax: false, tera: false }, enemyGimmicks: false,
        ai: { p2: 1 }, install: fieldWeather(w.weather), ...(w.roamer ? { wildFlees: ROAM_TURNS } : {}),
      });
      check(`asdal wild ${w.species}`, { make, bag: WILD_BAG, flee: true }, seed, problems);
    });
    for (let r = 0; r < rounds; r++) for (const boss of [false, true]) {
      const seed = 4100 + r * 3 + Number(boss);
      const team: [string, number][] = boss ? [['steelix', 38], ['magnezone', 39], ['metagross', 41]] : [['zubat', 20], ['koffing', 22]];
      const foes = team.map(([sp, lv]) => createMon(sp, { level: lv, rng: new Rng(seed + lv) }));
      const p1 = party(seed, 40);
      const make = (): ControllerConfig => ({
        p1: clone(p1), p2: clone(foes), kind: 'trainer', doubles: false, seed, gimmicks: { mega: false, z: false, dmax: false, tera: false }, enemyGimmicks: false,
        ai: { p2: boss ? 4 : 2 }, trainers: { p2: { name: '세미라', title: '관장', sprite: 'jasmine', boss } }, install: fieldWeather(boss ? 'sand' : null), ...(boss ? { aiPotions: { p2: 2 } } : {}),
      });
      check(`asdal trainer${boss ? ' boss' : ''}`, { make, bag: WILD_BAG }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 120_000);

  it('함께 걷기 doubles, PvP rooms (both sides human) and the house with a friend', () => {
    const problems: string[] = [];
    const rounds = seeds(2, 8);
    for (let r = 0; r < rounds; r++) {
      const seed = 4200 + r * 13;
      // 함께 걷기: three of each player's party, doubles, field weather.
      const a = party(seed, 35).slice(0, 3).map(m => ({ ...m, owner: 'a' })), b = party(seed + 1, 35).slice(0, 3).map(m => ({ ...m, owner: 'b' }));
      const team = [a[0], b[0], a[1], b[1], a[2], b[2]];
      const foes = [createMon('houndoom', { level: 36, rng: new Rng(seed) }), createMon('mightyena', { level: 35, rng: new Rng(seed + 1) }), createMon('crobat', { level: 37, rng: new Rng(seed + 2) })];
      check('together', { make: () => ({ p1: clone(team), p2: clone(foes), kind: 'trainer', doubles: true, seed, gimmicks: { mega: false, z: false, dmax: false, tera: false }, enemyGimmicks: false, ai: { p2: 2 }, install: fieldWeather(r % 2 ? 'rain' : 'snow') }) }, seed, problems);
      // 운빨 대전 / PWT rooms: player against player, augments on both sides, singles and doubles.
      const doubles = r % 2 === 1;
      const o1 = npcOpponent(seed, 3, namedTrainer(seed, 1), 50, 0, { doubles }), o2 = npcOpponent(seed + 5, 4, namedTrainer(seed, 2), 50, 0, { doubles });
      check(`pvp room${doubles ? ' doubles' : ''}`, { make: () => { const p1 = clone(o1.team), p2 = clone(o2.team); return { p1, p2, kind: 'pvp', doubles, seed, canForfeit: true, gimmicks: ALL_ON, ai: {}, augments: augSides(p1, o1.augs, p2, o2.augs) }; } }, seed, problems);
      // 배틀하우스 with a friend: both players' Pokemon on one side, both slots played by people.
      const house = facility('house', seed + 7, 2 + r);
      const friend = makeTeam(new Rng(seed + 9), 2, 2, 50, [], true).map(m => ({ ...m, owner: 'friend' }));
      check('house with a friend', { make: () => { const p1 = [{ ...clone(house.team[0]), owner: 'me' }, clone(friend[0]), { ...clone(house.team[1]), owner: 'me' }, clone(friend[1])]; return { p1, p2: clone(house.opponent.team), kind: 'trainer', doubles: true, seed, canForfeit: true, gimmicks: ALL_ON, enemyGimmicks: true, ai: { p2: house.opponent.skill }, aiStyle: { p2: house.opponent.style } }; } }, seed, problems);
    }
    expect(problems).toEqual([]);
  }, 120_000);
});
