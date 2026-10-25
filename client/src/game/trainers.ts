import type { Mon, RegionId, RunOptions } from './types';
import { Rng } from './rng';
import { BIOME_POOLS } from './biomes';
import { REGION_DEX, evolveForLevel, species, defaultMoves, Dex, isLegendary, ALL_SPECIES } from './dex';
import { createMon, scaledEvs } from './mon';
import { REGIONS, type BossDef } from './regions';
import { HELD, MEGA_STONES, Z_CRYSTALS } from './items';

export const globalFloor = (stage: number, floor: number) => (stage - 1) * 20 + floor;

export function wildLevel(stage: number, floor: number, ascension: number): number {
  const g = globalFloor(stage, floor);
  return Math.min(100, Math.round(3 + g * 0.45 + ascension * 0.5));
}
/** Early bosses sit closer to the player's level; later ones pull ahead. */
const BOSS_BONUS = [0, 2, 3, 4, 5, 5, 6, 6, 7, 7];
export function bossLevel(stage: number, ascension: number): number {
  return Math.min(100, wildLevel(stage, 20, ascension) + BOSS_BONUS[stage - 1]);
}

/**
 * Trainer EVs grow with the tower instead of starting maxed: stage 1 trainers have 102,
 * gym leaders a bit more, and everyone reaches the full 510 by the Elite Four.
 */
export function trainerEvTotal(stage: number, boss: boolean): number {
  return Math.min(510, Math.round(51 * stage + (boss ? 51 : 0)));
}

const TIER_WEIGHTS = (stage: number): [string, number][] => [
  ['COMMON', 60],
  ['UNCOMMON', 25],
  ['RARE', 8 + stage * 1.5],
  ['SUPER_RARE', 1 + stage * 0.6],
  ['ULTRA_RARE', 0.2 + stage * 0.25],
];

function regionWeighted(rng: Rng, list: string[], region: RegionId): string {
  const dex = new Set(REGION_DEX[region] ?? []);
  return rng.weighted(list.map(id => [id, dex.has(species(id).num) ? 2.5 : 1] as [string, number]));
}

export function rollWildSpecies(rng: Rng, biome: string, stage: number, region: RegionId): string {
  const pools = BIOME_POOLS[biome] ?? BIOME_POOLS.plains;
  for (let i = 0; i < 6; i++) {
    const tier = rng.weighted(TIER_WEIGHTS(stage));
    const list = (pools[tier] ?? []).filter(id => species(id).exists && !species(id).isNonstandard);
    if (list.length) return regionWeighted(rng, list, region);
  }
  return rng.pick(ALL_SPECIES);
}

export function makeWild(rng: Rng, biome: string, stage: number, floor: number, opts: RunOptions, region: RegionId): Mon {
  const lvl = Math.max(2, wildLevel(stage, floor, opts.ascension) + rng.int(-2, 1));
  const base = rollWildSpecies(rng, biome, stage, region);
  const sp = isLegendary(base) ? base : evolveForLevel(base, lvl, a => rng.pick(a));
  const mon = createMon(sp, { level: lvl, rng, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } });
  return mon;
}

const CLASSES: [string, string][] = [
  ['반바지 꼬마', 'youngster'], ['짧은치마', 'lass'], ['곤충채집 소년', 'bugcatcher'], ['등산가', 'hiker'], ['낚시꾼', 'fisherman'],
  ['아가씨', 'beauty'], ['엘리트 트레이너', 'acetrainer'], ['엘리트 트레이너', 'acetrainerf'], ['과학자', 'scientist'], ['사이킥', 'psychic'],
  ['격투가', 'blackbelt'], ['신사', 'gentleman'], ['아로마 아가씨', 'aromalady'], ['포켓몬 레인저', 'pokemonranger'], ['수영 선수', 'swimmer'],
  ['오컬트 마니아', 'hexmaniac'], ['베테랑', 'veteran'], ['작업원', 'worker'], ['드래곤 조련사', 'dragontamer'], ['미니스커트', 'picnicker'],
];
const GIVEN = ['민수', '지훈', '서연', '하늘', '도윤', '수아', '현우', '지아', '태양', '유나', '준호', '보라', '건우', '나래', '시우', '다은', '우진', '세라', '한결', '예린'];

export interface TrainerData {
  name: string;
  title: string;
  sprite: string;
  team: Mon[];
  boss?: boolean;
  money: number;
  skill: number; // AI skill 1-3
}

function trainerMon(rng: Rng, sp: string, level: number, _opts: RunOptions, heldChance: number, evTotal = 510): Mon {
  const s = isLegendary(sp) ? sp : evolveForLevel(sp, level, a => rng.pick(a));
  const m = createMon(s, { level, rng, evs: scaledEvs(s, evTotal) });
  if (rng.chance(heldChance)) m.item = rng.pick(HELD);
  return m;
}

export function makeTrainer(rng: Rng, biome: string, stage: number, floor: number, opts: RunOptions, region: RegionId, elite: boolean): TrainerData {
  const [title, sprite] = rng.pick(CLASSES);
  const count = Math.min(6, Math.max(1, 1 + Math.floor(stage / 2) + rng.int(0, 1) + (elite ? 1 : 0)));
  const lvl = wildLevel(stage, floor, opts.ascension) + (elite ? 2 : 0);
  const team: Mon[] = [];
  for (let i = 0; i < count; i++) {
    team.push(trainerMon(rng, rollWildSpecies(rng, biome, stage, region), lvl + rng.int(-2, 0), opts, elite ? 0.6 : 0.15 + stage * 0.03, trainerEvTotal(stage, elite)));
  }
  return { name: rng.pick(GIVEN), title: elite ? title : title, sprite, team, money: Math.round(lvl * 60 * count * (elite ? 1.8 : 1)), skill: elite ? 2 : stage >= 6 ? 2 : 1 };
}

/** Build a boss team from its roster: size and level scale with the slot the boss appears in. */
export function makeBossTeam(rng: Rng, def: BossDef, level: number, size: number, opts: RunOptions, ace = true, stage = 10): Mon[] {
  const roster = [...def.team];
  const team: Mon[] = [];
  const picks = roster.slice(0, Math.max(size, 1));
  while (picks.length < size) picks.push(rng.pick(roster));
  picks.forEach((sp, i) => {
    const isAce = i === picks.length - 1 && ace;
    const lv = Math.min(100, level - (picks.length - 1 - i > 1 ? 2 : 0) + (isAce ? (stage <= 2 ? 1 : 2) : 0));
    const m = trainerMon(rng, sp, lv, opts, 0.85, trainerEvTotal(stage, true));
    // Give the ace a gimmick item when allowed.
    if (isAce && opts.gimmicks.mega) {
      const stone = MEGA_STONES.find(st => Object.keys(Dex.items.get(st).megaStone ?? {}).includes(species(m.species).baseSpecies));
      if (stone) m.item = stone;
    }
    if (isAce && opts.gimmicks.z && !m.item?.endsWith('ite')) {
      const z = Z_CRYSTALS.find(c => Dex.items.get(c).zMoveType === def.type);
      if (z && rng.chance(0.4)) m.item = z;
    }
    if (opts.gimmicks.tera && isAce) m.teraType = def.type;
    m.moves = defaultMoves(m.species, m.level).map(id => ({ id, pp: Math.floor((Dex.moves.get(id).pp * 8) / 5) }));
    team.push(m);
  });
  return team;
}

export const GYM_SIZES = [2, 3, 3, 4, 4, 5, 5, 6];

export function makeGymLeader(rng: Rng, region: RegionId, leaderIndex: number, stage: number, opts: RunOptions): TrainerData {
  const def = REGIONS[region].leaders[leaderIndex];
  const level = bossLevel(stage, opts.ascension);
  return { name: def.name, title: def.title, sprite: def.sprite, team: makeBossTeam(rng, def, level, GYM_SIZES[stage - 1] ?? 6, opts, true, stage), boss: true, money: level * 200, skill: 2 + (stage >= 5 ? 1 : 0) };
}
export function makeEliteFour(rng: Rng, region: RegionId, i: number, opts: RunOptions): TrainerData {
  const def = REGIONS[region].elite4[i];
  const level = bossLevel(9, opts.ascension) + i;
  return { name: def.name, title: def.title, sprite: def.sprite, team: makeBossTeam(rng, def, level, 5, opts), boss: true, money: level * 250, skill: 3 };
}
export function makeChampion(rng: Rng, region: RegionId, opts: RunOptions): TrainerData {
  const def = REGIONS[region].champion;
  const level = bossLevel(10, opts.ascension) + 2;
  return { name: def.name, title: def.title, sprite: def.sprite, team: makeBossTeam(rng, def, level, 6, opts), boss: true, money: level * 400, skill: 3 };
}
export function makeRegionNpc(rng: Rng, region: RegionId, stage: number, floor: number, opts: RunOptions): TrainerData {
  const def = rng.pick(REGIONS[region].npcs);
  // Villains are a step up from elite trainers, but not a wall in the first stages.
  const level = wildLevel(stage, floor, opts.ascension) + (stage <= 2 ? 1 : 3);
  const size = Math.min(def.team.length, Math.max(stage <= 1 ? 1 : 2, 1 + Math.floor(stage / 2)));
  return { name: def.name, title: def.title, sprite: def.sprite, team: makeBossTeam(rng, def, level, size, opts, false, stage), money: level * 120, skill: 2 };
}
