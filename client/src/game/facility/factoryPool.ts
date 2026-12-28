// 배틀팩토리's own pool (owner's call, 2026-12: 「어느 정도 풀과 포켓몬별 구성을 정해 둬서 지나치게 약한 포켓몬이 등장하지 않도록」).
// Only the factory draws from here: rentals, opponents and so the swap offers. The other facilities keep sets.ts as it is.
//
// The pool is fixed data: every species that passes the floor has one to three builds (moves, ability, nature, effort
// values, items by role), written by the strict rules below plus the hand notes in HAND, and graded C / B / A / S by a
// quality score. A streak's set of seven decides which grades come (ROUNDS). `factoryPoolDump()` is pinned by
// tests/factoryPool.test.ts against tests/snap/factoryPool.json, so a change of learnsets or rules shows as a diff.
import type { Mon } from '../types';
import type { Rng } from '../rng';
import { ALL_SPECIES, species, Dex, levelMoves, tmMoves, eggMoves, toID } from '../dex';
import { createMon, zeroStats } from '../mon';
import { banned, limited, type FacilityLevel } from './rules';

export type Role = 'setup' | 'attacker' | 'allout' | 'bulky';
export const ROLE_KO: Record<Role, string> = { setup: '랭크업 어태커', attacker: '어태커', allout: '풀어택', bulky: '내구' };
export type Grade = 'C' | 'B' | 'A' | 'S';
export interface Build {
  /** The Pokemon that is drawn (a Mega build names the base form and holds its stone). */
  species: string;
  role: Role;
  cat: 'Physical' | 'Special';
  ability: string;
  nature: string;
  evs: Partial<Mon['evs']>;
  moves: string[];
  /** Items that suit it, best first; a team gives each Pokemon one nobody else holds. */
  items: string[];
  mega?: string;
  q: number;
}
export interface Entry { base: string; id: string; grade: Grade; q: number; special: boolean; builds: Build[] }

// ---- What a move is worth -------------------------------------------------------------------------------------------
type Move = ReturnType<typeof Dex.moves.get>;
type Sp = ReturnType<typeof species>;
const SKINS: Record<string, string> = { pixilate: 'Fairy', refrigerate: 'Ice', aerilate: 'Flying', galvanize: 'Electric' };
const TYPE_BOOST: Record<string, string> = { steelworker: 'Steel', transistor: 'Electric', dragonsmaw: 'Dragon', rockypayload: 'Rock', blazingfur: 'Fire', flamerush: 'Fire' };
/** Attacks that need something a rental can't count on, or that throw the Pokemon away. */
const NO_ATTACK = new Set(['dreameater', 'belch', 'lastresort', 'focuspunch', 'fakeout', 'snore', 'spitup', 'synchronoise', 'naturalgift', 'fling', 'futuresight',
  'doomdesire', 'skydrop', 'round', 'bide', 'hiddenpower', 'terablast', 'uproar', 'steelroller', 'burnup', 'doubleshock', 'shelltrap', 'beakblast', 'dragontail', 'circlethrow',
  'dempseyroll', 'polarspear', 'suddeneater', 'struggle', 'finalgambit', 'hyperspacefury', 'present', 'magnitude', 'upperhand', 'firstimpression', 'thief', 'covet',
  'pluck', 'bugbite', 'retaliate', 'revenge', 'avalanche', 'payback', 'assurance', 'venoshock', 'hex', 'brine', 'wakeupslap', 'smellingsalts',
  'ragefist', 'mistyexplosion', 'terrainpulse',
  'grassyglide', 'weatherball', 'solarbeam', 'solarblade', 'electroshot', 'meteorbeam', 'skullbash', 'razorwind', 'skyattack', 'freezeshock', 'iceburn', 'geomancy']);
/** Power as it really comes out, where the number in the data is not it. */
const POWER: Record<string, number> = { tripleaxel: 94, triplekick: 47, tripleunit: 94, populationbomb: 100, surgingstrikes: 113, wickedblow: 113, frostbreath: 90, stormthrow: 90,
  flowertrick: 105, knockoff: 90, acrobatics: 75, facade: 70, ripoff: 90, hottoxic: 70, dualwingbeat: 80, doublehit: 70, dragondarts: 100, twinbeam: 80, tachyoncutter: 100,
  doubleironbash: 120, bonemerang: 100, doublekick: 60, geargrind: 100, dualchop: 80, watershuriken: 46, scaleshot: 77 };
const sounds = (m: Move) => !!m.flags.sound;
function powerOf(m: Move, s: Sp, ability: string): { type: string; pow: number; acc: number } {
  let type = m.type as string, k = 1;
  if (m.type === 'Normal' && SKINS[ability]) { type = SKINS[ability]; k *= 1.2; }
  if (ability === 'liquidvoice' && sounds(m)) type = 'Water';
  let bp = m.basePower;
  if (POWER[m.id]) bp = POWER[m.id];
  else {
    if (ability === 'technician' && bp <= 60) bp *= 1.5;
    if (Array.isArray(m.multihit)) bp *= ability === 'skilllink' ? 5 : 3.1;
    else if (typeof m.multihit === 'number') bp *= m.multihit;
    if (m.willCrit) bp *= 1.5;
  }
  const f = m.flags as Record<string, number | undefined>;
  if (ability === 'ironfist' && f.punch) k *= 1.2;
  if ((ability === 'strongjaw' || ability === 'savagefang') && f.bite) k *= 1.5;
  if (ability === 'toughclaws' && f.contact) k *= 1.3;
  if (ability === 'megalauncher' && f.pulse) k *= 1.5;
  if (ability === 'sharpness' && f.slicing) k *= 1.5;
  if (ability === 'durandal' && f.slicing) k *= 1.2;
  if (ability === 'punkrock' && f.sound) k *= 1.3;
  if (ability === 'sharpmelody' && f.sound) k *= 1.95;
  if (ability === 'reckless' && (m.recoil || m.hasCrashDamage)) k *= 1.2;
  if (ability === 'sheerforce' && m.secondaries?.length) k *= 1.3;
  if (TYPE_BOOST[ability] === type) k *= ability === 'blazingfur' ? 1.3 : ability === 'flamerush' ? 1.1 : 1.5;
  if ((m.recoil || m.hasCrashDamage) && ability !== 'rockhead' && ability !== 'magicguard' && ability !== 'reckless') k *= 0.9;
  const self = m.self?.boosts as Record<string, number> | undefined;
  if (self && ((self.atk ?? 0) < 0 || (self.spa ?? 0) < 0) && ability !== 'contrary') k *= 0.8;
  if (ability === 'contrary' && self && ((self.atk ?? 0) < 0 || (self.spa ?? 0) < 0)) k *= 1.3;
  let acc = m.accuracy === true ? 100 : m.accuracy;
  if (ability === 'compoundeyes') acc = Math.min(100, acc * 1.3);
  if (ability === 'noguard' || (ability === 'simianmastery' && s.types.includes(type))) acc = 100;
  return { type, pow: bp * k, acc };
}
const stabOf = (s: Sp, ability: string, type: string) => (s.types.includes(type) ? (ability === 'adaptability' ? 2 : ability === 'simianmastery' ? 1.8 : 1.5) : 1);
const TYPE_LIST = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
const hits = (atk: string, def: string) => (Dex.getImmunity(atk, [def]) ? 2 ** Dex.getEffectiveness(atk, def) : 0);

// ---- Abilities ------------------------------------------------------------------------------------------------------
/** Abilities that do nothing without weather or terrain somebody else has to bring. */
const NEEDS_FIELD = new Set(['chlorophyll', 'swiftswim', 'sandrush', 'slushrush', 'sandveil', 'snowcloak', 'raindish', 'icebody', 'solarpower', 'leafguard', 'flowergift',
  'hydration', 'sandforce', 'forecast', 'surgesurfer', 'grasspelt', 'protosynthesis', 'quarkdrive', 'mimicry', 'iceface']);
const abilityWorth = (a: string) => (Dex.abilities.get(a).rating ?? 2) - (NEEDS_FIELD.has(a) ? 2 : 0);
function bestAbility(s: Sp, want?: string): string {
  const all = Object.values(s.abilities).filter(Boolean).map(a => toID(a as string));
  if (want && all.includes(want)) return want;
  return [...all].sort((a, b) => abilityWorth(b) - abilityWorth(a))[0];
}

// ---- Role moves and items -------------------------------------------------------------------------------------------
const SETUP: Record<'Physical' | 'Special', string[]> = {
  Physical: ['finalstand', 'shellsmash', 'dragondance', 'victorydance', 'shiftgear', 'swordsdance', 'acrobaticdance', 'bulkup', 'coil', 'honeclaws', 'howl'],
  Special: ['finalstand', 'shellsmash', 'quiverdance', 'magicalmelody', 'tailglow', 'nastyplot', 'calmmind', 'takeheart', 'torchsong'],
};
const SPEED_UP = ['agility', 'rockpolish', 'autotomize'];
const RECOVERY = ['recover', 'roost', 'slackoff', 'softboiled', 'milkdrink', 'moonlight', 'morningsun', 'synthesis', 'shoreup', 'strengthsap', 'healorder', 'junglehealing', 'painsplit', 'wish', 'leechseed'];
const HAMPER = ['spore', 'sleeppowder', 'willowisp', 'thunderwave', 'toxic', 'yawn', 'leechseed', 'hypnosis', 'glare', 'stunspore', 'taunt', 'encore', 'stealthrock', 'stealsteel',
  'toxicspikes', 'spikes', 'haze', 'substitute'];
const BULK_UP = ['calmmind', 'bulkup', 'irondefense', 'cosmicpower', 'amnesia', 'acidarmor', 'curse'];
/** Every status move a build may carry (the weak-case check calls anything else filler). */
export const USEFUL_STATUS = new Set([...SETUP.Physical, ...SETUP.Special, ...SPEED_UP, ...RECOVERY, ...HAMPER, ...BULK_UP, 'protect', 'detect', 'spikyshield', 'kingsshield',
  'banefulbunker', 'trickroom', 'tailwind', 'reflect', 'lightscreen', 'auroraveil', 'fakeout', 'helpinghand', 'followme', 'ragepowder', 'terrorgas', 'strangelamp', 'bellydrum',
  'rest', 'sleeptalk', 'defog', 'rapidspin', 'whirlwind', 'roar', 'trick', 'switcheroo', 'partingshot', 'memento', 'destinybond', 'growth', 'workup', 'nightveil', 'timerecall']);
const TYPE_ITEM: Record<string, string> = { Normal: 'silkscarf', Fire: 'charcoal', Water: 'mysticwater', Electric: 'magnet', Grass: 'miracleseed', Ice: 'nevermeltice',
  Fighting: 'blackbelt', Poison: 'poisonbarb', Ground: 'softsand', Flying: 'sharpbeak', Psychic: 'twistedspoon', Bug: 'silverpowder', Rock: 'hardstone', Ghost: 'spelltag',
  Dragon: 'dragonfang', Dark: 'blackglasses', Steel: 'metalcoat', Fairy: 'fairyfeather' };
/** Items only one Pokemon uses. */
const OWN_ITEM: Record<string, string> = { marowak: 'thickclub', marowakalola: 'thickclub', farfetchd: 'leek', sirfetchd: 'leek', farfetchdgalar: 'leek' };
/** Whatever the rules give, these always fit; they fill in when every listed item is already held on the team. */
const SPARE_ITEMS = ['sitrusberry', 'lumberry', 'leftovers', 'expertbelt', 'scopelens', 'shellbell', 'widelens', 'muscleband', 'wiseglasses', 'quickclaw', 'brightpowder', 'kingsrock'];

// ---- Hand notes -----------------------------------------------------------------------------------------------------
/** What the rules alone would miss: this game's own forms, moves and abilities, and a few Pokemon whose point is one move
 *  or item. `must` = moves every build of it carries, `ability`, `cat`, `item` (first choice), `no` = never in the pool. */
interface Note { must?: string[]; ability?: string; cat?: 'Physical' | 'Special'; item?: string; no?: true }
const HAND: Record<string, Note> = {
  // concept Pokemon: their whole point is something a rental team can't use
  ditto: { no: true }, shedinja: { no: true }, smeargle: { no: true }, wobbuffet: { no: true }, pyukumuku: { no: true }, unown: { no: true }, castform: { no: true },
  // 포모나 forms: the signature move is in every build
  starmiepomona: { must: ['throwshuriken'], ability: 'protean', cat: 'Physical' },
  mightyenapomona: { must: ['frostfrenzy'], ability: 'sheerforce', item: 'lifeorb' },
  toxicroakpomona: { must: ['hottoxic'], ability: 'adaptability' },
  dragalgepomona: { must: ['hottoxic'], ability: 'adaptability' },
  tsareenapomona: { must: ['queensheels'], ability: 'pixilate' },
  swannapomona: { must: ['magicalmelody'], ability: 'fairyaura' },
  dustoxpomona: { must: ['icedance'], ability: 'icescales', cat: 'Special' },
  lucariopomona: { must: ['finalstand', 'shadowbone'], cat: 'Physical' },
  auroruspomona: { must: ['curerain'], ability: 'drizzle' },
  noctowlpomona: { ability: 'grassysurge' },
  musharnapomona: { ability: 'levitate' },
  // the owner's buffed originals: the new ability or move is what makes them worth a slot (Ledian, Kricketune, Beautifly,
  // Dustox and Dewgong stay under the floor even so)
  flygon: { ability: 'sandspirit' }, mightyena: { ability: 'savagefang' }, rapidash: { ability: 'flamerush' }, flareon: { ability: 'blazingfur' },
  simisage: { ability: 'simianmastery' }, simisear: { ability: 'simianmastery' }, simipour: { ability: 'simianmastery' },
  ariados: { ability: 'keenpincer' }, vespiquen: { ability: 'queenscommand' }, probopass: { must: ['tripleunit'], ability: 'steelworker', cat: 'Physical' },
  luxray: { ability: 'xrayvision' }, hitmonchan: { ability: 'ironfist' }, liepard: { ability: 'cunning' },
  // one move or item is the point
  breloom: { must: ['spore'], ability: 'technician' }, azumarill: { ability: 'hugepower' }, medicham: { ability: 'purepower' }, marowak: { item: 'thickclub' },
  marowakalola: { item: 'thickclub' }, conkeldurr: { ability: 'guts' }, heracross: { ability: 'guts' }, gliscor: { ability: 'poisonheal' }, cloyster: { must: ['shellsmash'], ability: 'skilllink' },
  cinccino: { ability: 'skilllink' }, serperior: { ability: 'contrary', must: ['leafstorm'] }, malamar: { ability: 'contrary', must: ['superpower'] },
};

// ---- The builder ----------------------------------------------------------------------------------------------------
interface Atk { id: string; type: string; raw: number; sc: number; pri: number }
function attacksOf(known: Set<string>, s: Sp, ability: string, cat: 'Physical' | 'Special'): Atk[] {
  const out: Atk[] = [];
  for (const id of known) {
    const m = Dex.moves.get(id);
    if (!m.exists || m.isNonstandard || m.category !== cat || m.isZ || m.isMax || m.ohko || NO_ATTACK.has(m.id)) continue;
    if (m.flags.charge || m.flags.recharge || m.selfdestruct || (m as { mindBlownRecoil?: boolean }).mindBlownRecoil || m.self?.volatileStatus === 'lockedmove') continue;
    const p = powerOf(m, s, ability);
    // at least 60 for a move of its own type, 70 for any other (40 for a priority move)
    if (p.acc < 80 || p.pow < (m.priority > 0 ? 40 : s.types.includes(p.type) ? 60 : 70)) continue;
    const raw = p.pow * (p.acc / 100);
    out.push({ id: m.id, type: p.type, raw, sc: raw * stabOf(s, ability, p.type), pri: m.priority });
  }
  return out.sort((a, b) => b.sc - a.sc || (a.id < b.id ? -1 : 1));
}
/** Attacks for a build: the best move of each of its own types, then the moves that hit what those don't. */
function pickAttacks(all: Atk[], s: Sp, n: number, must: string[]): Atk[] {
  const picked: Atk[] = all.filter(a => must.includes(a.id));
  const main = all.filter(a => a.pri <= 0);
  for (const t of s.types) {
    if (picked.length >= n || picked.some(a => a.type === t)) continue;
    const best = main.find(a => a.type === t);
    if (best && (!picked.length || best.sc >= picked[0].sc * 0.55)) picked.push(best);
  }
  while (picked.length < n) {
    const seen = (t: string, least: number) => picked.some(a => hits(a.type, t) >= least);
    let best: Atk | undefined, bestV = 0;
    for (const a of main) {
      if (picked.some(p => p.type === a.type)) continue;
      let gain = 0;
      for (const t of TYPE_LIST) { const h = hits(a.type, t); if (h >= 1 && !seen(t, 1)) gain += 0.2; if (h >= 2 && !seen(t, 2)) gain += 0.12; }
      // What a coverage move is for is whom it reaches, more than its number: power counts up to 100, and a Normal move
      // (super effective against nothing) counts less.
      const v = Math.min(a.sc, 100) * (1 + gain) * (a.type === 'Normal' && a.sc === a.raw ? 0.6 : 1);
      if (v > bestV) { best = a; bestV = v; }
    }
    if (!best) break;
    picked.push(best);
  }
  return picked.slice(0, n);
}
const first = (list: string[], known: Set<string>, not: string[] = []) => list.find(m => known.has(m) && !not.includes(m));

function qualityOf(s: Sp, b: Pick<Build, 'role' | 'cat' | 'ability' | 'moves'>, atks: Atk[]): number {
  const st = s.baseStats;
  let off = b.cat === 'Physical' ? st.atk : st.spa;
  if (b.ability === 'hugepower' || b.ability === 'purepower') off = Math.min(off * 2, 175);
  if (b.ability === 'gorillatactics') off *= 1.35;
  if (OWN_ITEM[s.id] === 'thickclub') off = Math.min(off * 2, 175);
  if (b.ability === 'meteorfist') off = Math.max(off, st.spd);
  const mine = atks.filter(a => b.moves.includes(a.id) && a.pri <= 0);
  const s1 = Math.max(0, ...mine.filter(a => a.sc > a.raw).map(a => a.raw)), s2 = Math.max(0, ...mine.filter(a => a.raw !== s1).map(a => a.raw));
  // The weights come from AI-against-AI battles (tests/factoryPool.test.ts, FACTORYBAL=1: a regression of win rate on
  // attack, bulk and Speed over 6,000 battles): bulk and Speed count for more than the attacking stat alone, and a
  // bulky build wins a little less often in the AI's hands.
  let q = off * (0.45 + 0.4 * Math.min(s1, 130) / 90 + 0.15 * Math.min(s2, 120) / 90) * (b.role === 'bulky' ? 0.85 : 1);
  q += Math.sqrt((st.hp + 55) * ((st.def + st.spd) / 2 + 20)) * 1.9;
  q += st.spe * 1.35;
  q += (abilityWorth(b.ability) - 3) * 8;
  if (b.role === 'bulky') q -= 15;
  if (atks.some(a => b.moves.includes(a.id) && a.pri > 0)) q += 4;
  return Math.round(q);
}

function buildsFor(id: string, megaId?: string, stone?: string): Build[] {
  const note = HAND[id] ?? {};
  const base = species(id), s = megaId ? species(megaId) : base;
  const known = new Set([...levelMoves(id).map(([, m]) => m), ...tmMoves(id), ...eggMoves(id)].filter(m => Dex.moves.get(m).exists && !Dex.moves.get(m).isNonstandard));
  // What decides the moves: the ability it fights with (a Mega's own).
  const fightAbility = megaId ? toID(Object.values(s.abilities)[0] as string) : bestAbility(base, note.ability);
  const ability = megaId ? bestAbility(base, note.ability) : fightAbility;
  if (!megaId && abilityWorth(ability) < 1) return [];
  const doubled = fightAbility === 'hugepower' || fightAbility === 'purepower';
  if (s.bst < MIN_BST && !doubled) return [];
  const st = s.baseStats, must = (megaId ? (HAND[megaId]?.must ?? note.must) : note.must) ?? [];
  if (must.some(m => !known.has(m))) return [];
  const cats: ('Physical' | 'Special')[] = note.cat ? [note.cat] : fightAbility === 'hugepower' || fightAbility === 'purepower' || fightAbility === 'gorillatactics' ? ['Physical']
    : st.atk >= st.spa * 1.15 ? ['Physical'] : st.spa >= st.atk * 1.15 ? ['Special'] : ['Physical', 'Special'];
  const bulk = st.hp + st.def + st.spd, frail = bulk < 215;
  const out: Build[] = [];
  for (const cat of cats) {
    const atks = attacksOf(known, s, fightAbility, cat);
    if (!atks.some(a => a.sc > a.raw && a.pri <= 0)) continue; // no attack of its own type: not for the factory
    const mustStatus = must.filter(m => !atks.some(a => a.id === m));
    const fast = st.spe >= 80, off = cat === 'Physical' ? 'atk' : 'spa';
    const evs = (a: Partial<Mon['evs']>) => a;
    const hitNature = cat === 'Physical' ? (st.spe >= 85 ? 'jolly' : 'adamant') : st.spe >= 85 ? 'timid' : 'modest';
    const spread = fast ? evs({ [off]: 252, spe: 252, hp: 4 }) : evs({ hp: 252, [off]: 252, [st.def <= st.spd ? 'def' : 'spd']: 4 });
    const typeItem = TYPE_ITEM[atks.find(a => a.sc > a.raw)!.type];
    const add = (role: Role, picked: string[], items: string[], nature = hitNature, ev = spread) => {
      // A thin movepool: a second attack of a type it already has, then anything useful it knows.
      const moves = [...picked];
      for (const a of atks) if (moves.length < 4 && a.pri <= 0 && !moves.includes(a.id) && role !== 'bulky') moves.push(a.id);
      for (const x of [...HAMPER, ...RECOVERY, 'protect']) if (moves.length < 4 && known.has(x) && !moves.includes(x) && role !== 'allout') moves.push(x);
      if (moves.length !== 4 || new Set(moves).size !== 4 || must.some(m => !moves.includes(m))) return;
      if (out.some(b => [...b.moves].sort().join() === [...moves].sort().join())) return;
      let list = items;
      if (stone) list = [stone];
      else if (base.requiredItem) list = [toID(base.requiredItem)];
      else if (OWN_ITEM[id]) list = [OWN_ITEM[id]];
      else {
        if (fightAbility === 'guts' || fightAbility === 'quickfeet') list = ['flameorb', ...list];
        if (fightAbility === 'poisonheal' || fightAbility === 'toxicboost') list = ['toxicorb', ...list];
        if (fightAbility === 'sheerforce' || fightAbility === 'magicguard') list = ['lifeorb', ...list];
        if (fightAbility === 'gorillatactics') list = list.filter(i => !/^choice/.test(i));
        if (note.item) list = [note.item, ...list];
        list = [...new Set(list)];
      }
      const b: Build = { species: id, role, cat, ability, nature, evs: ev, moves, items: list, q: 0 };
      if (megaId) b.mega = megaId;
      b.q = qualityOf(s, { ...b, ability: fightAbility }, atks);
      out.push(b);
    };
    const withRole = (role: string) => {
      const fixed = [...new Set([...mustStatus, role])];
      return [...pickAttacks(atks, s, 4 - fixed.length, must).map(x => x.id), ...fixed];
    };
    const locked = fightAbility === 'gorillatactics';
    // Too little attack to be an attacker (under 80): only the bulky build is worth making.
    const meek = st[off] * (doubled ? 2 : 1) < 80 && fightAbility !== 'meteorfist';
    // 1. An attacker with one move for its role: a stat-raising move, else priority, recovery or something that hampers.
    const setup = locked ? undefined : first(SETUP[cat], known) ?? (!fast && st.spe >= 50 && st[off] >= 100 ? first(SPEED_UP, known) : undefined);
    const priority = atks.find(a => a.pri > 0 && a.sc > a.raw) ?? atks.find(a => a.pri > 0);
    const utility = locked ? undefined : setup ?? (priority && st.spe < 100 ? priority.id : undefined) ?? (bulk >= 240 ? first(RECOVERY, known) : undefined) ?? first(HAMPER, known);
    if (utility && !meek) {
      const isSetup = utility === setup;
      const moves = atks.some(a => a.id === utility) ? [...pickAttacks(atks.filter(a => a.id !== utility), s, 3 - mustStatus.length, must).map(a => a.id), ...mustStatus, utility] : withRole(utility);
      add(isSetup ? 'setup' : 'attacker', moves, isSetup
        ? [...(utility === 'shellsmash' ? ['whiteherb'] : []), 'lifeorb', ...(frail ? ['focussash'] : []), 'lumberry', ...(bulk >= 260 ? ['weaknesspolicy'] : []), 'leftovers', 'sitrusberry', typeItem]
        : ['lifeorb', 'expertbelt', ...(frail ? ['focussash'] : []), 'leftovers', 'sitrusberry', 'lumberry', typeItem]);
    }
    // 2. Four attacks: the Choice items and the Assault Vest only ever go here.
    if (!mustStatus.length && !meek) {
      const four = pickAttacks(atks, s, 4, must).map(a => a.id);
      if (four.length === 3 && priority && !four.includes(priority.id)) four.push(priority.id);
      add('allout', four, [cat === 'Physical' ? 'choiceband' : 'choicespecs', ...(st.spe >= 70 && st.spe <= 110 ? ['choicescarf'] : []), 'lifeorb', 'expertbelt',
        ...(bulk >= 250 ? ['assaultvest'] : []), cat === 'Physical' ? 'muscleband' : 'wiseglasses', typeItem]);
    }
    // 3. Bulky: two attacks, recovery and a move that wears the foe down.
    const heal = locked ? undefined : first(RECOVERY, known);
    if (heal && bulk >= 250 && mustStatus.length <= 1 && !out.some(b => b.role === 'bulky')) {
      const side = st.def * 1.6 < st.spd ? 'def' : st.spd * 1.6 < st.def ? 'spd' : st.def >= st.spd ? 'def' : 'spd';
      const nature = side === 'def' ? (cat === 'Physical' ? 'impish' : 'bold') : cat === 'Physical' ? 'careful' : 'calm';
      const extra = mustStatus[0] ?? first([...HAMPER.filter(m => m !== 'substitute'), ...BULK_UP], known, [heal]);
      if (extra) add('bulky', [...pickAttacks(atks, s, 2, must).map(a => a.id), heal, extra],
        [s.types.includes('Poison') ? 'blacksludge' : 'leftovers', ...(side === 'def' ? ['rockyhelmet'] : []), 'sitrusberry', 'lumberry', 'leftovers'], nature, evs({ hp: 252, [side]: 252, [side === 'def' ? 'spd' : 'def']: 4 }));
    }
  }
  if (!out.length) return [];
  out.sort((a, b) => b.q - a.q || (a.moves.join() < b.moves.join() ? -1 : 1));
  return out.filter(b => b.q >= out[0].q - 45).slice(0, 3);
}

// ---- The pool -------------------------------------------------------------------------------------------------------
/** Quality a build needs to be in the pool at all, and where the grades start. */
export const FLOOR = 372;
/** Base stat total below which nothing is drawn, whatever its build (Huge Power / Pure Power aside). */
export const MIN_BST = 420;
export const GRADE_AT: [Grade, number][] = [['S', 464], ['A', 438], ['B', 412], ['C', FLOOR]];
const gradeOf = (q: number): Grade => GRADE_AT.find(([, at]) => q >= at)![0];
let POOL: Entry[] | null = null;
export function factoryPool(): Entry[] {
  if (POOL) return POOL;
  const out: Entry[] = [];
  // 'Past' Pokemon (not in the newest games) are in, as everywhere in this game.
  const real = (id: string) => { const n = species(id).isNonstandard; return !n || n === 'Past'; };
  const eligible = (id: string) => { const s = species(id); return real(id) && !banned(id) && !/gmax|totem/.test(id) && !s.battleOnly && !s.requiredItems?.length && !HAND[id]?.no; };
  for (const id of ALL_SPECIES) {
    const s = species(id);
    if (!eligible(id) || s.evos?.some(e => species(e).exists && real(e))) continue;
    const builds = buildsFor(id).filter(b => b.q >= FLOOR);
    if (builds.length) out.push({ base: s.baseSpecies, id, grade: gradeOf(builds[0].q), q: builds[0].q, special: limited(id), builds });
  }
  // Mega Evolutions: the base form holding its stone, built for what it becomes. Always a team's one special slot.
  for (const item of Dex.items.all()) {
    if (!item.megaStone || item.isNonstandard) continue;
    for (const [from, to] of Object.entries(item.megaStone as unknown as Record<string, string>)) {
      const id = toID(from), mega = toID(to);
      if (!(ALL_SPECIES as string[]).includes(id) || !eligible(id) || !species(mega).exists) continue;
      const builds = buildsFor(id, mega, item.id).filter(b => b.q >= FLOOR);
      if (builds.length) out.push({ base: species(id).baseSpecies, id: mega, grade: gradeOf(builds[0].q), q: builds[0].q, special: true, builds });
    }
  }
  return (POOL = out.sort((a, b) => (a.id < b.id ? -1 : 1)));
}

/** Which grades a set of seven draws from (set 0 = battles 1-7), and how often a team has its one special member
 *  (a 600족 / 준전설 / 희귀 Pokemon or a Mega Evolution): never early, sometimes later. */
export const ROUNDS: { w: Record<Grade, number>; special: number }[] = [
  { w: { C: 55, B: 45, A: 0, S: 0 }, special: 0 },
  { w: { C: 25, B: 50, A: 25, S: 0 }, special: 0 },
  { w: { C: 0, B: 40, A: 45, S: 15 }, special: 0.12 },
  { w: { C: 0, B: 15, A: 50, S: 35 }, special: 0.25 },
  { w: { C: 0, B: 0, A: 45, S: 55 }, special: 0.4 },
];
export const BOSS_ROUND = ROUNDS.length - 1;
const roundOf = (round: number) => ROUNDS[Math.max(0, Math.min(ROUNDS.length - 1, round))];

export function buildMon(rng: Rng, b: Build, level: FacilityLevel, item?: string): Mon {
  const m = createMon(b.species, { level, rng, moves: b.moves, ability: b.ability, nature: b.nature, evs: { ...zeroStats(), ...b.evs }, item });
  return m;
}
/** A factory team: distinct species and items, at most one special member, grades by the round. */
export function factoryTeam(rng: Rng, size: number, round: number, level: FacilityLevel, avoid: string[] = [], forceSpecial = false): Mon[] {
  const R = roundOf(round), pool = factoryPool();
  const usedBase = new Set(avoid.map(a => species(a).baseSpecies)), usedItems = new Set<string>();
  const team: Mon[] = [];
  const specialAt = forceSpecial || rng.chance(R.special) ? rng.int(0, size - 1) : -1;
  const grades = (Object.keys(R.w) as Grade[]).filter(g => R.w[g] > 0);
  for (let i = 0; i < size; i++) {
    const special = i === specialAt;
    let list: Entry[] = [];
    if (special) {
      // half the time a Mega Evolution, half a 600족 / 준전설 / 희귀 Pokemon (there are far more Megas than those)
      const mega = rng.chance(0.5);
      list = pool.filter(e => e.special && !!e.builds[0].mega === mega && !usedBase.has(e.base));
    }
    if (!list.length) {
      const g = rng.weighted(grades.map(x => [x, R.w[x]] as [Grade, number]));
      list = pool.filter(e => !e.special && e.grade === g && !usedBase.has(e.base));
      if (!list.length) list = pool.filter(e => !e.special && !usedBase.has(e.base));
    }
    // By base species first, so a Pokemon with many forms (Rotom, Oricorio...) comes no more often than any other.
    const bases = [...new Set(list.map(e => e.base))];
    const base = rng.pick(bases);
    const e = rng.pick(list.filter(x => x.base === base));
    const b = rng.pick(e.builds);
    const free = b.items.filter(x => !usedItems.has(x));
    const item = free.length ? rng.weighted(free.map((x, k) => [x, Math.max(1, 4 - k)] as [string, number])) : SPARE_ITEMS.find(x => !usedItems.has(x));
    if (item) usedItems.add(item);
    usedBase.add(e.base);
    team.push(buildMon(rng, b, level, item));
  }
  return team;
}

/** The whole pool as plain text rows, for the snapshot test and docs/factory-pool.md. */
export function factoryPoolDump(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const e of factoryPool()) out[e.id] = [`${e.grade}${e.special ? '*' : ''} ${e.q}`, ...e.builds.map(b =>
    `${b.role} ${b.q} | ${b.ability} | ${b.nature} ${Object.entries(b.evs).map(([k, v]) => `${v}${k}`).join('/')} | ${b.moves.join(',')} | ${b.items.join(',')}`)];
  return out;
}

// ---- The weak-case check (used on any Pokemon, whoever built it) ----------------------------------------------------
const CONCEPT = new Set(['ditto', 'shedinja', 'smeargle', 'wobbuffet', 'pyukumuku', 'unown', 'castform', 'luvdisc', 'delibird', 'spinda', 'shuckle']);
export const WEAK_KO: Record<string, string> = { species: '낮은 종족값 · 컨셉 포켓몬', nostab: '타입 일치 공격기 없음', offcat: '공격 분류가 맞지 않음', lowacc: '명중 80 미만 공격기',
  filler: '쓸모없는 기술 · 4칸 미만', item: '도구가 기술과 충돌', nature: '성격이 맞지 않음', evs: '노력치 낭비', ability: '쓸 수 없는 특성' };
/** What is weak about a set, as keys of WEAK_KO (empty = fine). `megaOk`: a Mega Stone's holder is judged as its Mega. */
export function weakPoints(m: Mon): string[] {
  const out = new Set<string>();
  const item = m.item ? Dex.items.get(m.item) : undefined;
  const megaTo = item?.megaStone ? (item.megaStone as unknown as Record<string, string>)[species(m.species).name] : undefined;
  const s = megaTo ? species(megaTo) : species(m.species), st = s.baseStats;
  const ability = megaTo ? toID(Object.values(s.abilities)[0] as string) : m.ability;
  const boosted = ability === 'hugepower' || ability === 'purepower';
  if ((s.bst < MIN_BST && !boosted) || CONCEPT.has(species(m.species).id)) out.add('species');
  // An ability that does nothing here: useless by itself, or waiting for weather / terrain while the Pokemon has a better one.
  const others = Object.values(species(m.species).abilities).map(a => toID(a as string)).filter(a => a !== m.ability);
  if (abilityWorth(m.ability) < 1 || (NEEDS_FIELD.has(m.ability) && !megaTo && others.some(a => abilityWorth(a) >= 1.5))) out.add('ability');
  const moves = m.moves.map(x => Dex.moves.get(x.id));
  const atks = moves.filter(x => x.category !== 'Status');
  if (moves.length < 4) out.add('filler');
  const used = { Physical: 0, Special: 0 };
  let stab = false;
  for (const x of atks) {
    const p = powerOf(x, s, ability);
    used[x.category as 'Physical' | 'Special']++;
    if (s.types.includes(p.type) && p.pow >= 40) stab = true;
    if (p.acc < 80) out.add('lowacc');
    if (p.pow < (x.priority > 0 ? 40 : 60) && x.basePower > 0) out.add('filler');
    const mine = x.category === 'Physical' ? st.atk : st.spa, other = x.category === 'Physical' ? st.spa : st.atk;
    if (mine < other * 0.85 && !(boosted && x.category === 'Physical') && !(ability === 'meteorfist' && x.flags.punch)) out.add('offcat');
  }
  if (!stab) out.add('nostab');
  for (const x of moves) if (x.category === 'Status' && !USEFUL_STATUS.has(x.id)) out.add('filler');
  if (m.item && /^choice|assaultvest/.test(m.item) && moves.some(x => x.category === 'Status')) out.add('item');
  const n = Dex.natures.get(m.nature as never);
  const main = used.Physical >= used.Special ? 'atk' : 'spa', unused = used.Physical && used.Special ? undefined : used.Physical ? 'spa' : 'atk';
  if (atks.length >= 2 && (n.minus === main || (n.plus && n.plus === unused))) out.add('nature');
  if ((m.evs.atk >= 200 && !used.Physical) || (m.evs.spa >= 200 && !used.Special)) out.add('evs');
  const offBase = main === 'atk' ? st.atk * (boosted ? 2 : 1) : st.spa;
  if (m.evs[main] >= 200 && offBase < 70 && !(ability === 'meteorfist')) out.add('evs');
  return [...out];
}
