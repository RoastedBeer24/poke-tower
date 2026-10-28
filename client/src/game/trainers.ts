import { passiveOf } from './passives';
import type { Mon, RegionId, RunOptions } from './types';
import { Rng } from './rng';
import { BIOME_POOLS } from './biomes';
import { REGION_DEX, evolveForLevel, species, defaultMoves, Dex, isLegendary, ALL_SPECIES, levelMoves, tmMoves, eggMoves } from './dex';
import { createMon, scaledEvs } from './mon';
import { REGIONS, type BossDef } from './regions';
import { HELD, MEGA_STONES, Z_CRYSTALS } from './items';
import { ascensionDef } from './meta';
import type { AiStyle } from './battle/ai';

export const globalFloor = (stage: number, floor: number) => (stage - 1) * 20 + floor;

// Ascension changes specific opponents (see meta.ts), not the whole level curve.
export function wildLevel(stage: number, floor: number, _ascension = 0): number {
  const g = globalFloor(stage, floor);
  return Math.min(100, Math.round(3 + g * 0.45));
}
/** Early bosses sit closer to the player's level; later ones pull ahead. */
const BOSS_BONUS = [0, 2, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8];   // stages 11-12: the ancient floors (game/ancient.ts)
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

export function rollWildSpecies(rng: Rng, biome: string, stage: number, region: RegionId, rareMult = 1): string {
  const pools = BIOME_POOLS[biome] ?? BIOME_POOLS.plains;
  for (let i = 0; i < 6; i++) {
    const tier = rng.weighted(TIER_WEIGHTS(stage).map(([t, w]): [string, number] => [t, t === 'COMMON' || t === 'UNCOMMON' ? w : w * rareMult]));
    const list = (pools[tier] ?? []).filter(id => species(id).exists && !species(id).isNonstandard);
    if (list.length) return regionWeighted(rng, list, region);
  }
  return rng.pick(ALL_SPECIES);
}

export function makeWild(rng: Rng, biome: string, stage: number, floor: number, opts: RunOptions, region: RegionId, rareMult = 1): Mon {
  const lvl = Math.max(2, wildLevel(stage, floor, opts.ascension) + rng.int(-2, 1));
  // No legendaries from the habitat tables; instead a sub-legendary shows up 1% of the time, anywhere.
  let base = rollWildSpecies(rng, biome, stage, region, rareMult);
  for (let i = 0; i < 8 && rare(base); i++) base = rollWildSpecies(rng, biome, stage, region, rareMult);
  if (rng.chance(SUB_LEGEND_CHANCE)) base = regionWeighted(rng, SUB_LEGENDS, region);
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
// Types each trainer class favours (empty = anything, like Ace Trainers and Veterans).
const CLASS_TYPES: Record<string, string[]> = {
  youngster: ['Normal', 'Bug', 'Flying'], lass: ['Normal', 'Fairy', 'Grass'], bugcatcher: ['Bug'], hiker: ['Rock', 'Ground'],
  fisherman: ['Water'], beauty: ['Fairy', 'Normal', 'Water'], acetrainer: [], acetrainerf: [], scientist: ['Electric', 'Poison', 'Steel'],
  psychic: ['Psychic'], blackbelt: ['Fighting'], gentleman: ['Normal', 'Fire', 'Steel'], aromalady: ['Grass'], pokemonranger: ['Grass', 'Bug', 'Normal', 'Flying'],
  swimmer: ['Water'], hexmaniac: ['Ghost', 'Psychic', 'Dark'], veteran: [], worker: ['Steel', 'Rock', 'Fighting'], dragontamer: ['Dragon'],
  picnicker: ['Normal', 'Grass', 'Bug', 'Ground'],
};

/**
 * A species for an ordinary trainer: never legendary or mythical, themed by the trainer class,
 * and only strong families once the tower is high enough.
 */
export function trainerSpecies(rng: Rng, cls: string, biome: string, stage: number, region: RegionId, typesOverride?: string[]): string {
  const types = typesOverride ?? CLASS_TYPES[cls] ?? [];
  const maxBst = 330 + stage * 25; // base-form strength cap (evolution by level still applies)
  if (types.length && rng.chance(typesOverride ? 0.9 : 0.75)) {
    const pool = ALL_SPECIES.filter(id => {
      const sp = species(id);
      return !sp.prevo && !sp.forme && !rare(id) && !sp.isNonstandard && sp.types.some(t => types.includes(t)) && sp.bst <= maxBst;
    });
    if (pool.length) return regionWeighted(rng, pool, region);
  }
  for (let i = 0; i < 8; i++) {
    const id = rollWildSpecies(rng, biome, stage, region);
    if (!rare(id)) return id;
  }
  return 'rattata';
}

export const SUB_LEGEND_CHANCE = 0.01;
export const SUB_LEGENDS = ALL_SPECIES.filter(id => species(id).tags.includes('Sub-Legendary') && !species(id).forme);
const rare = (id: string) => isLegendary(id) || species(id).tags.includes('Ultra Beast');

const GIVEN = ['민수', '지훈', '서연', '하늘', '도윤', '수아', '현우', '지아', '태양', '유나', '준호', '보라', '건우', '나래', '시우', '다은', '우진', '세라', '한결', '예린'];

export interface TrainerData {
  name: string;
  title: string;
  sprite: string;
  team: Mon[];
  boss?: boolean;
  money: number;
  skill: number; // AI skill 1-3
  style?: AiStyle; // personality
  trait?: EliteTrait; // elite theme
  augments?: string[]; // Augment Climb: this trainer's augments
}

function trainerMon(rng: Rng, sp: string, level: number, _opts: RunOptions, heldChance: number, evTotal = 510): Mon {
  const s = isLegendary(sp) ? sp : evolveForLevel(sp, level, a => rng.pick(a));
  const m = createMon(s, { level, rng, evs: scaledEvs(s, evTotal) });
  if (rng.chance(heldChance)) m.item = rng.pick(HELD);
  return m;
}

/** Elite trainers fight with a theme. */
export type EliteTrait = 'rain' | 'sun' | 'sand' | 'snow' | 'trickroom' | 'setup' | 'eterrain' | 'pterrain' | 'gterrain' | 'mterrain'
  | 'tailwind' | 'screens' | 'hazards' | 'status' | 'stall' | 'priority' | 'pivot' | 'balance';
export const TRAIT_KO: Record<EliteTrait, string> = {
  rain: '비 파티', sun: '쾌청 파티', sand: '모래바람 파티', snow: '설경 파티', trickroom: '트릭룸 파티', setup: '랭크업 파티',
  eterrain: '일렉트릭필드 파티', pterrain: '사이코필드 파티', gterrain: '그래스필드 파티', mterrain: '미스트필드 파티',
  tailwind: '순풍 파티', screens: '벽 파티', hazards: '설치기 파티', status: '상태이상 파티', stall: '내구 파티',
  priority: '선제공격 파티', pivot: '교체 순환 파티', balance: '밸런스 파티',
};
// Types the theme leans on (about half the team); the rest of the team is coverage.
const TRAIT_TYPES: Record<EliteTrait, string[] | undefined> = {
  rain: ['Water', 'Electric'], sun: ['Fire', 'Grass'], sand: ['Rock', 'Ground', 'Steel'], snow: ['Ice'], trickroom: ['Psychic', 'Steel', 'Ghost', 'Rock'], setup: undefined,
  eterrain: ['Electric'], pterrain: ['Psychic'], gterrain: ['Grass'], mterrain: ['Fairy'],
  tailwind: ['Flying'], screens: ['Psychic', 'Fairy'], hazards: ['Rock', 'Ground', 'Bug'], status: ['Poison', 'Ghost', 'Grass'],
  stall: ['Water', 'Steel', 'Fairy'], priority: ['Fighting', 'Normal', 'Dark'], pivot: ['Bug', 'Electric', 'Water'], balance: undefined,
};
const TRAIT_ABILITY: Partial<Record<EliteTrait, string>> = { rain: 'drizzle', sun: 'drought', sand: 'sandstream', snow: 'snowwarning', eterrain: 'electricsurge', pterrain: 'psychicsurge', gterrain: 'grassysurge', mterrain: 'mistysurge' };
// Moves the theme teaches its Pokemon, when they can learn them (lead first).
const TRAIT_MOVES: Partial<Record<EliteTrait, string[]>> = {
  trickroom: ['trickroom'], tailwind: ['tailwind'], screens: ['reflect', 'lightscreen'], hazards: ['stealthrock', 'spikes', 'toxicspikes'],
  status: ['toxic', 'willowisp', 'thunderwave', 'spore', 'sleeppowder', 'yawn'], stall: ['protect', 'recover', 'roost', 'slackoff', 'toxic', 'leechseed'],
  priority: ['extremespeed', 'machpunch', 'suckerpunch', 'bulletpunch', 'aquajet', 'iceshard', 'quickattack'], pivot: ['uturn', 'voltswitch', 'flipturn', 'partingshot'],
  setup: ['swordsdance', 'nastyplot', 'dragondance', 'calmmind', 'bulkup', 'quiverdance'],
};
const ALL_TRAITS = Object.keys(TRAIT_KO) as EliteTrait[];
const ALL_TYPES = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];

/** The attacking type that hits the most of this team super-effectively, and how many. */
export function worstWeakness(team: Mon[]): [string, number] {
  let worst: [string, number] = ['', 0];
  for (const t of ALL_TYPES) {
    const n = team.filter(m => Dex.getEffectiveness(t, species(m.species).types) > 0 && !Dex.getImmunity(t, species(m.species).types)).length;
    if (n > worst[1]) worst = [t, n];
  }
  return worst;
}

/** Personality by trainer class (some variety within a class). */
function styleFor(rng: Rng, cls: string): AiStyle {
  const lean: Record<string, AiStyle> = { blackbelt: 'aggro', hiker: 'aggro', youngster: 'aggro', worker: 'aggro', hexmaniac: 'stall', psychic: 'stall', scientist: 'stall', aromalady: 'stall', acetrainer: 'setup', acetrainerf: 'setup', dragontamer: 'setup', veteran: 'setup' };
  return rng.chance(0.7) && lean[cls] ? lean[cls] : rng.pick<AiStyle>(['balanced', 'aggro', 'stall', 'setup']);
}

export function makeTrainer(rng: Rng, biome: string, stage: number, floor: number, opts: RunOptions, region: RegionId, elite: boolean, doubles = false): TrainerData {
  const [title0, sprite] = rng.pick(CLASSES);
  const cls = sprite;
  const trait: EliteTrait | undefined = elite ? rng.pick(ALL_TRAITS) : undefined;
  const title = doubles ? `더블 ${title0}` : trait ? `${title0} · ${TRAIT_KO[trait]}` : title0;
  const count = Math.min(6, Math.max(doubles ? 2 : 1, 1 + Math.floor(stage / 2) + rng.int(0, 1) + (elite ? 1 : 0)));
  const asc = ascensionDef(opts.ascension);
  const lvl = wildLevel(stage, floor) + (elite ? 2 : asc.trainerLevel);
  const held = elite ? (asc.eliteAlwaysHeld ? 1 : 0.6) : 0.15 + stage * 0.03;
  const themeTypes = trait ? TRAIT_TYPES[trait] : undefined;
  const pick = (i: number) => {
    // Elites: the theme fills about half the team (lead first), the rest is coverage from the class / area.
    const onTheme = !elite || i === 0 || i % 2 === 0;
    const sp = trainerSpecies(rng, cls, biome, stage, region, onTheme ? themeTypes : undefined);
    return trainerMon(rng, sp, lvl + rng.int(-2, 0), opts, held, trainerEvTotal(stage, elite));
  };
  let team: Mon[] = [];
  for (let i = 0; i < count; i++) team.push(pick(i));
  if (elite && count >= 3) {
    // No single attacking type may hit more than half the team super-effectively, and no repeated species.
    for (let tries = 0; tries < 12; tries++) {
      const [t, n] = worstWeakness(team);
      const dupe = team.findIndex((m, i) => team.findIndex(x => species(x.species).baseSpecies === species(m.species).baseSpecies) !== i);
      if (n <= Math.ceil(count / 2) && dupe < 0) break;
      const i = dupe >= 0 ? dupe : team.map((_, j) => j).filter(j => j > 0 && Dex.getEffectiveness(t, species(team[j].species).types) > 0).pop() ?? count - 1;
      team[i] = pick(i % 2 === 0 ? 1 : i); // replace with a coverage pick
    }
  }
  // Theme: the lead sets the weather / terrain; theme moves go to the Pokemon that can learn them.
  if (trait && TRAIT_ABILITY[trait]) team[0].ability = TRAIT_ABILITY[trait]!;
  if (trait === 'trickroom') team[0].moves[0] = { id: 'trickroom', pp: 8 };
  else if (trait && TRAIT_MOVES[trait]) teachTheme(rng, team, TRAIT_MOVES[trait]!);
  team = team.slice(0, count);
  const style: AiStyle = trait === 'setup' ? 'setup' : styleFor(rng, cls);
  return { name: rng.pick(GIVEN), title, sprite, team, money: Math.round(lvl * 28 * count * (elite ? 1.8 : 1) * asc.moneyMult), skill: Math.max(elite ? 2 : stage >= 6 ? 2 : 1, asc.trainerSkill), style, trait };
}

/** Give up to one theme move to each Pokemon that can learn one (replacing its weakest move). */
function teachTheme(rng: Rng, team: Mon[], moves: string[]) {
  for (const m of team) {
    const can = new Set([...levelMoves(m.species).map(([, id]) => id), ...tmMoves(m.species), ...eggMoves(m.species)]);
    const options = moves.filter(id => can.has(id) && !m.moves.some(x => x.id === id));
    if (!options.length || !m.moves.length) continue;
    const id = rng.pick(options);
    const weakest = m.moves.reduce((w, x, i) => (Dex.moves.get(x.id).basePower < Dex.moves.get(m.moves[w].id).basePower ? i : w), 0);
    const slot = m.moves.length < 4 ? m.moves.length : weakest;
    m.moves[slot] = { id, pp: Dex.moves.get(id).pp };
  }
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
    const m = trainerMon(rng, sp, lv, opts, 0.85, ace && ascensionDef(opts.ascension).bossMaxEvs ? 510 : trainerEvTotal(stage, true));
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
    // Like PokeRogue bosses: aces from stage 5 and every Elite Four / champion Pokemon have their passive.
    if (ace && ((isAce && stage >= 5) || stage >= 9)) m.passive = passiveOf(m.species);
    m.moves = defaultMoves(m.species, m.level).map(id => ({ id, pp: Math.floor((Dex.moves.get(id).pp * 8) / 5) }));
    team.push(m);
  });
  return team;
}

export const GYM_SIZES = [2, 3, 3, 4, 4, 5, 5, 6];

/** Prize money and AI for bosses, adjusted by ascension. */
export function bossExtras(opts: RunOptions, money: number, skill: number) {
  const asc = ascensionDef(opts.ascension);
  return { money: Math.round(money * asc.moneyMult), skill: Math.max(skill, asc.trainerSkill) };
}

export function makeGymLeader(rng: Rng, region: RegionId, leaderIndex: number, stage: number, opts: RunOptions): TrainerData {
  const def = REGIONS[region].leaders[leaderIndex];
  const asc = ascensionDef(opts.ascension);
  const level = bossLevel(stage, opts.ascension) + asc.gymLevel;
  const size = Math.min(6, (GYM_SIZES[stage - 1] ?? 6) + asc.gymExtraMon);
  return { name: def.name, title: def.title, sprite: def.sprite, team: makeBossTeam(rng, def, level, size, opts, true, stage), boss: true, ...bossExtras(opts, level * 200, 2 + (stage >= 5 ? 1 : 0)), style: rng.pick<AiStyle>(['balanced', 'balanced', 'aggro', 'stall', 'setup']) };
}
export function makeEliteFour(rng: Rng, region: RegionId, i: number, opts: RunOptions): TrainerData {
  const def = REGIONS[region].elite4[i];
  const level = bossLevel(9, opts.ascension) + i + ascensionDef(opts.ascension).topLevel;
  return { name: def.name, title: def.title, sprite: def.sprite, team: makeBossTeam(rng, def, level, 5, opts), boss: true, ...bossExtras(opts, level * 250, 3) };
}
export function makeChampion(rng: Rng, region: RegionId, opts: RunOptions): TrainerData {
  const def = REGIONS[region].champion;
  const level = bossLevel(10, opts.ascension) + 2 + ascensionDef(opts.ascension).topLevel;
  return { name: def.name, title: def.title, sprite: def.sprite, team: makeBossTeam(rng, def, level, 6, opts), boss: true, ...bossExtras(opts, level * 400, 3) };
}
/** Ascension 20: after the champion, a trainer with a team of legendary Pokemon. */
export function makeFinalBoss(rng: Rng, region: RegionId, opts: RunOptions): TrainerData {
  const level = Math.min(100, bossLevel(10, opts.ascension) + 5 + ascensionDef(opts.ascension).topLevel);
  const legends = ALL_SPECIES.filter(id => isLegendary(id) && !species(id).forme && !species(id).isNonstandard);
  const def: BossDef = { name: '???', title: '탑의 주인', sprite: 'red', type: 'Dragon', team: rng.shuffle([...legends]).slice(0, 6) };
  const team = makeBossTeam(rng, def, level, 6, opts);
  void region;
  return { name: '???', title: '탑의 주인', sprite: 'red', team, boss: true, ...bossExtras(opts, level * 600, 4) };
}
export function makeRegionNpc(rng: Rng, region: RegionId, stage: number, floor: number, opts: RunOptions): TrainerData {
  const def = rng.pick(REGIONS[region].npcs);
  const asc = ascensionDef(opts.ascension);
  // Villains are a step up from elite trainers, but not a wall in the first stages.
  const level = wildLevel(stage, floor) + (stage <= 2 ? 1 : 3) + asc.npcLevel;
  const size = Math.min(def.team.length + asc.npcExtraMon, 6, Math.max(stage <= 1 ? 1 : 2, 1 + Math.floor(stage / 2)) + asc.npcExtraMon);
  return { name: def.name, title: def.title, sprite: def.sprite, team: makeBossTeam(rng, def, level, size, opts, false, stage), money: Math.round(level * 60 * asc.moneyMult), skill: Math.max(2, asc.trainerSkill) };
}

/** Mid-stage boss on floor 11: a villain admin with one more Pokemon (from stage 3), held items, and a better purse. */
export function makeMidBoss(rng: Rng, region: RegionId, stage: number, floor: number, opts: RunOptions): TrainerData {
  const t = makeRegionNpc(rng, region, stage, floor, opts);
  const def = REGIONS[region].npcs.find(n => n.name === t.name)!;
  const level = Math.max(...t.team.map(m => m.level));
  const size = Math.min(6, t.team.length + (stage >= 3 ? 1 : 0));
  t.team = makeBossTeam(rng, { ...def, team: def.team }, level, size, opts, stage >= 3, stage);
  t.title = `중간 보스 · ${t.title}`;
  t.money = Math.round(t.money * 1.5);
  t.skill = Math.max(t.skill, stage >= 4 ? 3 : 2);
  t.boss = true;
  return t;
}
