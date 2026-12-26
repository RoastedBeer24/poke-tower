// Competitive-ish sets for facility trainers and rental Pokemon: strong STAB attacks with type
// coverage, a useful status move, fitting EVs, nature and item.
import type { Mon } from '../types';
import type { Rng } from '../rng';
import { ALL_SPECIES, species, Dex, levelMoves, tmMoves, eggMoves, toID, TYPES } from '../dex';
import { createMon, zeroStats } from '../mon';
import { banned, limited, type FacilityLevel } from './rules';

const GOOD_STATUS = ['swordsdance', 'nastyplot', 'dragondance', 'calmmind', 'bulkup', 'quiverdance', 'shellsmash', 'irondefense', 'recover', 'roost', 'slackoff',
  'softboiled', 'moonlight', 'synthesis', 'willowisp', 'thunderwave', 'toxic', 'spore', 'sleeppowder', 'stealthrock', 'spikes', 'protect', 'substitute',
  'taunt', 'leechseed', 'trickroom', 'tailwind', 'reflect', 'lightscreen', 'agility', 'coil', 'curse', 'fakeout'];
const DOUBLES_STATUS = ['helpinghand', 'followme', 'ragepowder'];

/** Fully evolved Pokemon a facility may use, grouped by strength (base stat total). */
const POOL = ALL_SPECIES.filter(id => {
  const s = species(id);
  return !s.isNonstandard && !banned(id) && !s.evos?.some(e => species(e).exists && !species(e).isNonstandard) && !/gmax|totem/.test(id) && !s.battleOnly;
});
export const TIERS: [number, number][] = [[380, 470], [450, 520], [490, 560], [520, 680]];
export function poolFor(tier: number): string[] {
  const [lo, hi] = TIERS[Math.min(tier, TIERS.length - 1)];
  return POOL.filter(id => { const b = species(id).bst; return b >= lo && b <= hi; });
}

export function makeSet(rng: Rng, id: string, level: FacilityLevel, doubles = false): Mon {
  const s = species(id);
  const known = new Set([...levelMoves(id).map(([, m]) => m), ...tmMoves(id), ...eggMoves(id)]);
  const phys = s.baseStats.atk >= s.baseStats.spa;
  const attacks = [...known].map(m => Dex.moves.get(m)).filter(m => m.exists && !m.isNonstandard && m.category !== 'Status' && m.basePower >= 60 && !m.isZ && !m.isMax
    && !m.flags.charge && !m.flags.recharge && !m.selfdestruct && m.id !== 'struggle')
    .map(m => ({ m, sc: m.basePower * (s.types.includes(m.type) ? 1.5 : 1) * ((m.category === 'Physical') === phys ? 1.2 : 0.7) * (m.accuracy === true ? 1 : m.accuracy / 100) * (0.85 + rng.next() * 0.3) }))
    .sort((a, b) => b.sc - a.sc);
  const picked: string[] = [];
  const types = new Set<string>();
  for (const { m } of attacks) {
    if (picked.length >= 3) break;
    if (types.has(m.type) && attacks.length > 6) continue;
    picked.push(m.id);
    types.add(m.type);
  }
  const status = [...GOOD_STATUS, ...(doubles ? DOUBLES_STATUS : [])].filter(x => known.has(x));
  if (status.length) picked.push(rng.pick(status));
  for (const { m } of attacks) if (picked.length < 4 && !picked.includes(m.id)) picked.push(m.id);
  // Pokemon with few strong attacks (Pyukumuku, Shuckle...): fill the rest with what they learn by level, newest first.
  if (picked.length < 4) for (const [, mv] of [...levelMoves(id)].reverse()) {
    const d = Dex.moves.get(mv);
    if (picked.length < 4 && d.exists && !d.isNonstandard && !picked.includes(d.id) && d.id !== 'struggle') picked.push(d.id);
  }
  const evs = zeroStats();
  evs[phys ? 'atk' : 'spa'] = 252;
  if (s.baseStats.spe >= 70) evs.spe = 252; else evs.hp = 252;
  evs.hp += 4;
  const nature = phys ? (evs.spe ? 'jolly' : 'adamant') : evs.spe ? 'timid' : 'modest';
  const m = createMon(id, { level, rng, moves: picked.length ? picked : undefined, evs, nature });
  return m;
}

const ITEMS_ATK = ['lifeorb', 'choiceband', 'choicescarf', 'expertbelt', 'focussash', 'leftovers', 'sitrusberry', 'lumberry', 'weaknesspolicy'];
const ITEMS_SP = ['lifeorb', 'choicespecs', 'choicescarf', 'expertbelt', 'focussash', 'leftovers', 'sitrusberry', 'lumberry', 'assaultvest'];

/** A team of distinct species and items, with at most one "limited" Pokemon. */
export function makeTeam(rng: Rng, size: number, tier: number, level: FacilityLevel, avoid: string[] = [], doubles = false): Mon[] {
  const pool = poolFor(tier);
  const team: Mon[] = [];
  const usedItems = new Set<string>();
  const usedBase = new Set(avoid.map(a => species(a).baseSpecies));
  let limitedUsed = false;
  for (let tries = 0; team.length < size && tries < 200; tries++) {
    const id = rng.pick(pool);
    const base = species(id).baseSpecies;
    if (usedBase.has(base) || (limited(id) && limitedUsed)) continue;
    const m = makeSet(rng, id, level, doubles);
    const phys = species(id).baseStats.atk >= species(id).baseStats.spa;
    const item = rng.shuffle([...(phys ? ITEMS_ATK : ITEMS_SP)]).find(i => !usedItems.has(i));
    if (item) { m.item = item; usedItems.add(item); }
    usedBase.add(base);
    if (limited(id)) limitedUsed = true;
    team.push(m);
  }
  return team;
}

/** Signature teams for bosses: given species, competitive sets, distinct items. */
export function makeBossTeam(rng: Rng, ids: string[], level: FacilityLevel): Mon[] {
  const usedItems = new Set<string>();
  return ids.map(raw => {
    const id = toID(raw);
    const m = makeSet(rng, id, level);
    const phys = species(id).baseStats.atk >= species(id).baseStats.spa;
    const item = (phys ? ITEMS_ATK : ITEMS_SP).find(i => !usedItems.has(i));
    if (item) { m.item = item; usedItems.add(item); }
    return m;
  });
}

/** 완전 운빨 대전: everything random — any Pokemon (not banned), any 4 moves, any ability, any held item.
 *  Moves and abilities that only work on one Pokemon have their own 운빨 versions (battle/luckFormat.ts); the owner left
 *  some out altogether and some for doubles only (they do nothing without a partner). */
const LUCK_NEVER_MOVES = ['darkvoid', 'belch', 'spitup', 'swallow', 'stuffcheeks', 'snore', 'dreameater', 'celebrate', 'happyhour', 'magneticflux',
  // the owner's 밸런스 약체 목록: too weak to be worth a slot
  'absorb', 'acid', 'astonish', 'attract', 'branchpoke', 'conversion', 'conversion2', 'disarmingvoice', 'ember', 'fairylock', 'fairywind', 'falseswipe',
  'gust', 'harden', 'imprison', 'leafage', 'lick', 'megadrain', 'mimic', 'payday', 'peck', 'poisongas', 'poisonpowder', 'poisonsting', 'pound', 'powdersnow',
  'recycle', 'rocksmash', 'scratch', 'sketch', 'smog', 'spite', 'splash', 'stockpile', 'supersonic', 'sweetkiss', 'sweetscent', 'tackle', 'thundershock',
  'twister', 'vinewhip', 'watergun', 'withdraw'];
// wonderguard: a foe with it can't be beaten without a super-effective move: an unwinnable round (owner's call)
const LUCK_NEVER_ABILITIES = ['wonderguard', 'commander', 'gulpmissile', 'honeygather', 'pickup', 'plus', 'minus', 'friendguard',
  'ballfetch', 'emergencyexit', 'grasspelt', 'icebody', 'sandhardening', 'leafguard', 'rattled', 'steadfast', 'wimpout'];
const LUCK_DOUBLES_MOVES = ['helpinghand', 'aromaticmist', 'coaching', 'allyswitch', 'afteryou', 'quash', 'instruct', 'followme', 'ragepowder', 'decorate',
  'healpulse', 'floralhealing',   // in singles their only target is the foe
  'growl', 'leer', 'tailwhip', 'playnice', 'confide'];   // spread stat drops: only worth it against two
// (hospitality, curiousmedicine: only touch the partner, so nothing happens in singles; stall: its 운빨 version helps the partner)
const LUCK_DOUBLES_ABILITIES = ['battery', 'symbiosis', 'hospitality', 'curiousmedicine', 'stall'];
/** Pokemon never drawn (whole lines: forms count too). */
const LUCK_NEVER_MONS = ['Delibird', 'Ditto', 'Illumise', 'Volbeat', 'Luvdisc', 'Minun', 'Plusle', 'Smeargle', 'Squawkabilly'];
type LuckPools = { mons: string[]; moves: string[]; abilities: string[]; items: string[] };
const LUCK_CACHE: { s?: LuckPools; d?: LuckPools } = {};
const LUCK_ITEMS_EXTRA = ['blunderpolicy', 'heavydutyboots', 'protectivepads', 'ringtarget', 'fullincense'];
// eviolite: every 운빨 Pokemon is fully evolved, so it never works; the rest of the second row: the owner's 밸런스 약체 목록
const LUCK_ITEMS_NO = ['eviolite', 'powerlens', 'powerband', 'powerbelt', 'powerbracer', 'poweranklet', 'powerweight', 'machobrace',
  'aspearberry', 'bindingband', 'blacksludge', 'boosterenergy', 'damprock', 'destinyknot', 'floatstone', 'gripclaw', 'heatrock', 'icyrock', 'ironball',
  'laggingtail', 'leppaberry', 'lightclay', 'oranberry', 'persimberry', 'roomservice', 'smoothrock', 'stickybarb', 'terrainextender'];
export function luckPools(doubles = false): LuckPools {
  const key = doubles ? 'd' : 's';
  if (LUCK_CACHE[key]) return LUCK_CACHE[key]!;
  const mons = ALL_SPECIES.filter(id => { const s = species(id); return !s.isNonstandard && !banned(id) && !LUCK_NEVER_MONS.includes(s.baseSpecies) && !/gmax|totem/.test(id) && !s.battleOnly && !s.requiredItem && !s.requiredItems?.length && !s.evos?.some(e => species(e).exists && !species(e).isNonstandard); });
  const noMove = new Set([...LUCK_NEVER_MOVES, ...(doubles ? [] : LUCK_DOUBLES_MOVES)]);
  const noAbility = new Set([...LUCK_NEVER_ABILITIES, ...(doubles ? [] : LUCK_DOUBLES_ABILITIES)]);
  const moves = Dex.moves.all().filter(m => !m.isNonstandard && !m.isZ && !m.isMax && m.id !== 'struggle' && !m.realMove && !noMove.has(m.id)).map(m => m.id);
  // The form-change abilities (cantsuppress) are in too: any Pokemon gets their 운빨 version.
  const abilities = Dex.abilities.all().filter(a => !a.isNonstandard && a.id !== 'noability' && a.num > 0 && !noAbility.has(a.id)).map(a => a.id);
  // Held items that do something in a battle: the simulator gives them an effect handler (plus the few it handles
  // elsewhere). Not evolution items, sweets, nuggets, EV training items (Power Lens...) or species-only ones.
  const acts = (i: object) => Object.entries(i).some(([k, v]) => /^on[A-Z]/.test(k) && typeof v === 'function');
  const items = Dex.items.all().filter(i => !i.isNonstandard && !i.megaStone && !i.zMove && !i.isPokeball && !i.isGem && !i.forcedForme && !i.itemUser
    && !/orb$/.test(i.id) && (acts(i) || LUCK_ITEMS_EXTRA.includes(i.id)) && !LUCK_ITEMS_NO.includes(i.id)).map(i => i.id as string).concat('lifeorb', 'flameorb', 'toxicorb');
  return (LUCK_CACHE[key] = { mons, moves, abilities, items });
}
/** 황금 뽑기: one in fifty of the player's rentals and reward Pokemon is a restricted legendary (the rest stays random). */
export const GOLDEN_RATE = 0.02;
let GOLDEN: string[] | null = null;
export const goldenSpecies = () => goldenPool();
const goldenPool = () => (GOLDEN ??= ALL_SPECIES.filter(id => { const s = species(id); return !s.isNonstandard && s.tags.includes('Restricted Legendary') && !/gmax|totem/.test(id) && !s.battleOnly && !s.requiredItem && !s.requiredItems?.length
  // Fully evolved only, like every other draw (Cosmog and Cosmoem are restricted legendaries that still evolve).
  && !s.evos?.some(e => species(e).exists && !species(e).isNonstandard); }));
export function luckSet(rng: Rng, level: FacilityLevel, golden = false, doubles = false): Mon {
  const p = luckPools(doubles);
  const id = rng.pick(golden ? goldenPool() : p.mons);
  const moves = rng.shuffle([...p.moves]).slice(0, 4);
  const m = createMon(id, { level, rng, moves, ability: rng.pick(p.abilities), item: rng.pick(p.items), evs: randomEvs(rng) });
  m.passive = undefined;
  // Tera type: any of the 18 at random, like everything else here (createMon leans to the Pokemon's own types).
  // Ogerpon and Terapagos keep the one they must have.
  if (!(species(id) as unknown as { requiredTeraType?: string }).requiredTeraType) m.teraType = rng.pick(TYPES);
  if (golden) m.golden = true;
  return m;
}
/** golden: the player's own draws (rentals, rewards) roll for 황금 뽑기 (true = the usual rate, or a room's rate); NPC teams never do. */
export const luckDraw = (rng: Rng, level: FacilityLevel, golden: boolean | number, doubles = false) => {
  const rate = golden === true ? GOLDEN_RATE : golden || 0;
  return luckSet(rng, level, rate > 0 && rng.chance(rate), doubles);
};
export function luckTeam(rng: Rng, size: number, level: FacilityLevel, golden: boolean | number = false, avoid: Mon[] = [], doubles = false): Mon[] {
  const out: Mon[] = [];
  const used = new Set<string>(avoid.map(m => species(m.species).baseSpecies));
  while (out.length < size) {
    const m = luckDraw(rng, level, golden, doubles);
    if (used.has(species(m.species).baseSpecies)) continue;
    used.add(species(m.species).baseSpecies);
    out.push(m);
  }
  return out;
}

/** All 508 usable effort values (127 x 4) spread at random, at most 252 per stat. */
export function randomEvs(rng: Rng): Mon['evs'] {
  const evs = zeroStats();
  const keys = Object.keys(evs) as (keyof Mon['evs'])[];
  // Uneven weights per stat, so spreads range from balanced to lopsided.
  const w = Object.fromEntries(keys.map(k => [k, rng.next() ** 2 + 0.02])) as Record<string, number>;
  for (let left = 127; left > 0;) {
    const k = rng.weighted(keys.filter(x => evs[x] < 252).map(x => [x, w[x]] as [keyof Mon['evs'], number]));
    evs[k] += 4;
    left--;
  }
  return evs;
}

/** 완전 운빨 대전 round reward: three random moves the Pokemon does not know yet. */
export function luckMoveOffer(rng: Rng, m: Mon, doubles = false): string[] {
  const known = new Set(m.moves.map(x => x.id));
  return rng.shuffle(luckPools(doubles).moves.filter(id => !known.has(id))).slice(0, 3);
}

/** ...or three random held items. */
export function luckItemOffer(rng: Rng, m: Mon, doubles = false): string[] {
  return rng.shuffle(luckPools(doubles).items.filter(id => id !== m.item)).slice(0, 3);
}

/** ...or three random abilities (any ability, not just its own). */
export function luckAbilityOffer(rng: Rng, m: Mon, doubles = false): string[] {
  return rng.shuffle(luckPools(doubles).abilities.filter(id => id !== m.ability)).slice(0, 3);
}
