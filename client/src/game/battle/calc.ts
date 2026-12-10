// Damage preview for the move buttons: the simulator's damage formula on what the player can see
// (both Pokemon's stats, types, Tera, weather, terrain, screens, burn, boosts, held items, the attacker's own ability
// and passive, and the foe's ability once it is known). Moves whose power or type depends on the battle (weight, speed,
// HP, items, status, boosts, weather, terrain, Tera, form...) are worked out like the simulator does. What cannot be known
// before the turn runs (Present, Magnitude, how many times a 2-5 hit move lands, Revenge being hit first...) widens the range.
import type { Mon, Stats } from '../types';
import { calcStats } from '../mon';
import { Dex, species, toID } from '../dex';
import { augDamageMult } from '../augments/battle';
import type { AugSet } from '../augments/defs';

type Stat = 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export interface Side {
  mon: Mon;
  /** The form on the field when it differs from the Mon's (Mega Evolution, form changes). */
  species?: string;
  /** Types on the field when something changed them (Soak, Forest's Curse, Transform...). Tera still wins. */
  types?: string[];
  tera?: string | null;
  boosts?: Partial<Record<string, number>>;
  status?: string | null;
  hpPct: number; // current HP as a share of max (0..1)
  augs?: AugSet; // augments held (public, so both sides count)
  /** Ability known to be in play. Own side: defaults to the Mon's ability (and its passive). Foe: only when known. */
  ability?: string;
  /** Held item as far as is known: a string ('' = none). Undefined: own side = the Mon's, foe = unknown. */
  item?: string;
  /** Conditions on this Pokemon's side of the field (Reflect, Light Screen, Aurora Veil, Tailwind). */
  conds?: string[];
  /** The whole team for Beat Up and Last Respects. */
  team?: { species: string; fainted: boolean; status?: string | null }[];
  dmax?: boolean; // Dynamaxed: twice the HP
  /** Effects on this Pokemon from the log ('Slow Start', 'Flash Fire', 'Charge'...). */
  vols?: string[];
  /** Pokemon fainted on this side so far this battle (Last Respects); else the team's fainted ones count. */
  faints?: number;
  /** Times this Pokemon was hit by a move (Rage Fist); unknown = anywhere up to the cap. */
  timesHit?: number;
}
export interface Estimate {
  min: number; // share of the target's max HP
  max: number;
  /** Hits to KO from the target's current HP: [sure hits, possible hits]. */
  hits: [number, number];
  koChance: number; // chance the best case number of hits is enough (0..1), for the "난수" label
}
export interface CalcOpts {
  weather?: string; // simulator weather id ('raindance', 'snowscape'...)
  /** A terrain id ('electricterrain'...); `true` = some terrain whose kind is unknown. */
  terrain?: boolean | string;
  gimmick?: boolean;
  mult?: number;
  bp?: number; // Z-Move / Max Move power
  /** The move a Z-Move / Max Move is built on: it gives the category (Max Mindstorm from a special move is special). */
  baseMove?: string;
  spread?: boolean; // doubles: the move hits more than one target (x0.75)
  doubles?: boolean; // screens are weaker in doubles
  trickRoom?: boolean;
  gravity?: boolean;
  /** 완전 운빨 대전: its own move/ability versions (battle/luckFormat.ts). */
  luck?: boolean;
}

const positive = (b?: Partial<Record<string, number>>) => Object.values(b ?? {}).reduce<number>((t, n) => t + Math.max(0, n ?? 0), 0);
/** The simulator's rounding for a modifier (4096ths, halves round down). */
const pokeRound = (v: number, mod: number) => (mod === 1 ? v : Math.floor((v * Math.round(mod * 4096) + 2047) / 4096));
const stage = (n = 0) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));
const SUN = ['sunnyday', 'desolateland'];
const RAIN = ['raindance', 'primordialsea'];
const SNOW = ['snowscape', 'snow', 'hail'];

/** G-Max moves that keep their own power whatever move they come from (the simulator's getActiveMaxMove). */
const FIXED_GMAX = ['gmaxdrumsolo', 'gmaxfireball', 'gmaxhydrosnipe'];
/**
 * Base power of a move used as a Z-Move or Max Move: the power the move it is built on gives it (Gen 7 / Gen 8 tables,
 * the data's `zMove` / `maxMove`; a multi-hit move's Max Move is one hit of that power). `shownId` is the Z-Move / Max Move
 * itself: a signature Z-Move (Catastropika...) and G-Max Drum Solo / Fireball / Hydrosnipe have a power of their own.
 */
export function gimmickPower(baseMoveId: string, kind: 'zmove' | 'dynamax', shownId?: string): number | undefined {
  const b = Dex.moves.get(baseMoveId);
  if (!b.exists || b.category === 'Status') return undefined;
  const shown = shownId ? Dex.moves.get(shownId) : undefined;
  if (kind === 'zmove' && shown?.exists && shown.isZ && shown.category !== 'Status' && shown.basePower > 1) return shown.basePower;
  if (kind === 'dynamax' && shown && FIXED_GMAX.includes(shown.id)) return shown.basePower;
  return kind === 'zmove' ? b.zMove?.basePower : b.maxMove?.basePower;
}

const abilitiesOf = (s: Side, own: boolean): Set<string> =>
  new Set([s.ability ?? (own ? s.mon?.ability : undefined), own ? s.mon?.passive : undefined].filter(Boolean).map(x => toID(x!)));
const itemOf = (s: Side, own: boolean): string | undefined => (s.item !== undefined ? toID(s.item) : own ? toID(s.mon?.item ?? '') : undefined);
// (the effectiveness label may know a Pokemon only by what is on the field: `mon` can be missing there)
const speciesOf = (s: Side) => species(s.species ?? s.mon?.species ?? '');
/** Types before Tera (the form's, or what Soak and the like made them). Arceus and Silvally take their plate's / memory's type. */
function baseTypes(s: Side): string[] {
  if (s.types) return s.types;
  const sp = speciesOf(s);
  const ab = toID(s.ability ?? s.mon?.ability ?? '');
  const it = Dex.items.get(s.item ?? s.mon?.item ?? '');
  if (sp.name === 'Arceus' && ab === 'multitype') return [it.onPlate || 'Normal'];
  if (sp.name === 'Silvally' && ab === 'rkssystem') return [it.onMemory || 'Normal'];
  return sp.types;
}
const hasVol = (s: Side, v: string) => !!s.vols?.some(x => toID(x) === v);
/** 완전 운빨 대전's stat multipliers for an ability on a Pokemon that is not its original owner (battle/luckFormat.ts).
 *  `attacking`: the holder is using a damaging move now (배틀스위치 has turned to blade by then). States the field can't
 *  show come as vols from the log ('luck:hangry', 'luck:blade', 'luck:hero'). */
function luckStat(s: Side, has: (id: string) => boolean, st: 'atk' | 'spa' | 'def' | 'spd', attacking: boolean, weather: string): number {
  const base = speciesOf(s).baseSpecies;
  const off = st === 'atk' || st === 'spa';
  let m = 1;
  if (has('hungerswitch') && base !== 'Morpeko' && off && !hasVol(s, 'luckhangry')) m *= 1.1;
  if (has('schooling') && base !== 'Wishiwashi' && s.hpPct > 0.25) m *= 1.1;
  if (has('shieldsdown') && base !== 'Minior' && !off && s.hpPct > 0.5) m *= 1.1;
  if (has('stancechange') && base !== 'Aegislash') m *= (attacking || hasVol(s, 'luckblade')) === off ? 1.1 : 0.9;
  if (has('zenmode') && base !== 'Darmanitan' && (st === 'spa' || st === 'spd') && s.hpPct <= 0.5) m *= 1.2;
  if (has('zerotohero') && base !== 'Palafin' && off && hasVol(s, 'luckhero')) m *= 1.2;
  if (has('flowergift') && base !== 'Cherrim' && (st === 'atk' || st === 'spd') && SUN.includes(weather)) m *= 1.5;
  return m;
}
/** Types on the field (Tera replaces them, Stellar keeps the old ones). */
export const typesOf = (s: Side) => (s.tera && s.tera !== 'Stellar' ? [s.tera] : baseTypes(s));
const statsOf = (s: Side): Stats => calcStats({ ...s.mon, species: s.species ?? s.mon.species });

function grounded(s: Side, abs: Set<string>, item: string | undefined, o: CalcOpts): boolean {
  if (o.gravity || item === 'ironball') return true;
  return !typesOf(s).includes('Flying') && !abs.has('levitate') && !abs.has('eelevate') && !abs.has('sandspirit') && item !== 'airballoon';
}

function speedOf(s: Side, own: boolean, o: CalcOpts): number {
  const abs = abilitiesOf(s, own);
  const item = itemOf(s, own);
  let v = Math.floor(statsOf(s).spe * stage(s.boosts?.spe));
  const w = o.weather ?? '';
  if ((abs.has('swiftswim') && RAIN.includes(w)) || (abs.has('chlorophyll') && SUN.includes(w)) || (abs.has('sandrush') && w === 'sandstorm') || (abs.has('slushrush') && SNOW.includes(w))) v *= 2;
  if (abs.has('maelstrom') && RAIN.includes(w)) v *= 1.1;
  if (abs.has('surgesurfer') && o.terrain === 'electricterrain') v *= 2;
  if (abs.has('quickfeet') && s.status) v *= 1.5;
  else if (s.status === 'par') v *= 0.5;
  if (item === 'choicescarf') v *= 1.5;
  if (item === 'ironball') v *= 0.5;
  if (s.conds?.includes('Tailwind')) v *= 2;
  return Math.floor(v);
}

/** Weight in hectograms as the simulator counts it. */
function weightOf(s: Side, own: boolean): number {
  const abs = abilitiesOf(s, own);
  const item = itemOf(s, own);
  let w = speciesOf(s).weighthg;
  if (abs.has('heavymetal')) w *= 2;
  if (abs.has('lightmetal')) w = Math.floor(w / 2);
  if (item === 'floatstone') w = Math.floor(w / 2);
  return Math.max(1, w);
}

const ATE: Record<string, string> = { aerilate: 'Flying', pixilate: 'Fairy', refrigerate: 'Ice', galvanize: 'Electric', dragonize: 'Dragon' };
const NO_ATE = ['judgment', 'multiattack', 'naturalgift', 'revelationdance', 'technoblast', 'terrainpulse', 'weatherball'];
const TERRAIN_TYPE: Record<string, string> = { electricterrain: 'Electric', grassyterrain: 'Grass', mistyterrain: 'Fairy', psychicterrain: 'Psychic' };

/** The type a move has when this Pokemon uses it (Weather Ball, Tera Blast, plates, -ate abilities...) and whether an ability boosts it. */
export function moveTypeOf(moveId: string, atk: Side, o: CalcOpts = {}): { type: string; ate: boolean } {
  const mv = Dex.moves.get(moveId);
  const abs = abilitiesOf(atk, true);
  const item = itemOf(atk, true) ?? '';
  const it = Dex.items.get(item);
  const sp = speciesOf(atk);
  const umbrella = item === 'utilityumbrella';
  let type = mv.type;
  switch (mv.id) {
    case 'weatherball': {
      const w = abs.has('megasol') ? 'sunnyday' : o.weather ?? ''; // 메가솔라: its moves act as in sun
      if (SUN.includes(w) && !umbrella) type = 'Fire';
      else if (RAIN.includes(w) && !umbrella) type = 'Water';
      else if (w === 'sandstorm') type = 'Rock';
      else if (SNOW.includes(w)) type = 'Ice';
      break;
    }
    case 'terrainpulse':
      if (typeof o.terrain === 'string' && TERRAIN_TYPE[o.terrain] && grounded(atk, abs, item, o)) type = TERRAIN_TYPE[o.terrain];
      break;
    case 'terablast': case 'terastarstorm':
      if (atk.tera && (mv.id === 'terablast' || sp.baseSpecies === 'Terapagos')) type = atk.tera;
      break;
    case 'revelationdance':
      type = typesOf(atk)[0];
      break;
    case 'ragingbull':
      type = ({ 'Tauros-Paldea-Combat': 'Fighting', 'Tauros-Paldea-Blaze': 'Fire', 'Tauros-Paldea-Aqua': 'Water' } as Record<string, string>)[sp.name] ?? type;
      break;
    case 'ivycudgel':
      type = sp.name.includes('Wellspring') ? 'Water' : sp.name.includes('Hearthflame') ? 'Fire' : sp.name.includes('Cornerstone') ? 'Rock' : type;
      break;
    case 'aurawheel':
      if (sp.name === 'Morpeko-Hangry') type = 'Dark';
      else if (o.luck && sp.baseSpecies !== 'Morpeko' && typesOf(atk)[0] && typesOf(atk)[0] !== '???') type = typesOf(atk)[0];   // 운빨: the user's first type
      break;
    // A plain Hidden Power is Dark: every Pokemon here has perfect IVs ("Hidden Power Fire" and the like keep their type).
    case 'hiddenpower':
      type = 'Dark';
      break;
    case 'judgment':
      if (it.onPlate && !abs.has('klutz')) type = it.onPlate;
      break;
    case 'multiattack':
      if (it.onMemory && !abs.has('klutz')) type = it.onMemory;
      break;
    case 'technoblast':
      if (it.onDrive && !abs.has('klutz')) type = it.onDrive;
      break;
    case 'naturalgift':
      if (it.naturalGift && !abs.has('klutz')) type = it.naturalGift.type;
      break;
    case 'struggle':
      return { type: '???', ate: false };
  }
  let ate = false;
  if (type === 'Normal' && !NO_ATE.includes(mv.id) && !(mv.id === 'terablast' && atk.tera)) {
    for (const [k, t] of Object.entries(ATE)) if (abs.has(k)) { type = t; ate = true; }
  }
  if (abs.has('normalize') && !NO_ATE.includes(mv.id) && !(mv.id === 'terablast' && atk.tera)) { type = 'Normal'; ate = true; }
  if (abs.has('liquidvoice') && mv.flags.sound) type = 'Water';
  return { type, ate };
}

/** Abilities that take a type of move completely, or change how much of it gets through. */
const ABILITY_IMMUNE: Record<string, string> = {
  levitate: 'Ground', eelevate: 'Ground', sandspirit: 'Ground', eartheater: 'Ground', flashfire: 'Fire', wellbakedbody: 'Fire', waterabsorb: 'Water', stormdrain: 'Water', dryskin: 'Water',
  voltabsorb: 'Electric', lightningrod: 'Electric', motordrive: 'Electric', sapsipper: 'Grass',
};
const ABILITY_TYPE_MULT: Record<string, Record<string, number>> = {
  dryskin: { Fire: 1.25 }, thickfat: { Fire: 0.5, Ice: 0.5 }, heatproof: { Fire: 0.5 }, waterbubble: { Fire: 0.5 }, purifyingsalt: { Ghost: 0.5 }, fluffy: { Fire: 2 },
};
const BREAKERS = ['moldbreaker', 'teravolt', 'turboblaze', 'myceliummight'];

/**
 * Type matchup of a move on a Pokemon: its types (Tera counts), Freeze-Dry, Flying Press, Thousand Arrows, Scrappy / Mind's Eye,
 * Stellar Tera Blast, and the abilities and items that make it miss completely (Levitate, Water Absorb, Wonder Guard, Air Balloon...).
 * `type` is the multiplier from the types alone (0 = no effect).
 */
function matchup(moveId: string, atk: Side, def: Side, o: CalcOpts): { type: number; abs: Set<string> } {
  const mv = Dex.moves.get(moveId);
  const { type } = moveTypeOf(moveId, atk, o);
  const aAbs = abilitiesOf(atk, true);
  const dAbs = BREAKERS.some(b => aAbs.has(b)) ? new Set<string>() : abilitiesOf(def, false);
  if (type === '???') return { type: 1, abs: dAbs };
  if (type === 'Stellar') return { type: def.tera ? 2 : 1, abs: dAbs };
  const types = typesOf(def);
  const scrappy = (aAbs.has('scrappy') || aAbs.has('mindseye')) && (type === 'Normal' || type === 'Fighting');
  const arrows = mv.id === 'thousandarrows' && type === 'Ground';
  const item = itemOf(def, false);
  const pinned = o.gravity || item === 'ironball';
  // Ring Target: the holder loses its type immunities; 운빨 과녁 instead lets the holder's attacks ignore them (and Levitate, Air Balloon).
  const ring = o.luck ? itemOf(atk, true) === 'ringtarget' : item === 'ringtarget';
  const immuneTypes = ring ? [] : types.filter(t => !(scrappy && t === 'Ghost') && !((arrows || pinned) && type === 'Ground' && t === 'Flying'));
  const none = { type: 0, abs: dAbs };
  if (!Dex.getImmunity(type, immuneTypes)) return none;
  if (o.luck && type === 'Water' && dAbs.has('propellertail')) return none; // 운빨 스크루지느러미
  if (!(o.luck && ring) && type === 'Ground' && !arrows && !pinned && item === 'airballoon') return none;
  let e = 0;
  for (const t of types) {
    let m = Dex.getEffectiveness(type, t);
    if (mv.id === 'freezedry' && t === 'Water') m = 1;
    e += m;
  }
  // Thousand Arrows on a Flying type in the air: neutral, whatever its other type.
  if (arrows && !pinned && types.includes('Flying')) e = 0;
  if (mv.id === 'flyingpress') e += Dex.getEffectiveness('Flying', types);
  if (mv.id === 'sandtempest') e += Dex.getEffectiveness('Rock', types); // 모래폭풍 (battle/custom.ts): Ground and Rock
  for (const a of dAbs) {
    const floats = a === 'levitate' || a === 'eelevate' || a === 'sandspirit';
    if (ABILITY_IMMUNE[a] === type && !(floats && (arrows || pinned || (o.luck && ring)))) return none;
    if (a === 'wonderguard' && e <= 0) return none;
    if ((a === 'bulletproof' && mv.flags.bullet) || (a === 'soundproof' && mv.flags.sound) || (a === 'windrider' && mv.flags.wind)) return none;
  }
  return { type: Math.pow(2, e), abs: dAbs };
}

/** The effectiveness label's multiplier: the type matchup, times what the target's known ability does to that type (Thick Fat, Dry Skin...). */
export function effectiveness(moveId: string, atk: Side, def: Side, o: CalcOpts = {}): number {
  const { type: tm, abs } = matchup(moveId, atk, def, o);
  if (!tm) return 0;
  const { type } = moveTypeOf(moveId, atk, o);
  let x = tm;
  for (const a of abs) x *= ABILITY_TYPE_MULT[a]?.[type] ?? 1;
  return x;
}

/** Items that power up one type of move by 20% (plates included); gems add 30%. */
const TYPE_ITEM: Record<string, string> = {
  silkscarf: 'Normal', charcoal: 'Fire', mysticwater: 'Water', seaincense: 'Water', waveincense: 'Water', magnet: 'Electric', miracleseed: 'Grass',
  roseincense: 'Grass', nevermeltice: 'Ice', blackbelt: 'Fighting', poisonbarb: 'Poison', softsand: 'Ground', sharpbeak: 'Flying',
  twistedspoon: 'Psychic', oddincense: 'Psychic', silverpowder: 'Bug', hardstone: 'Rock', rockincense: 'Rock', spelltag: 'Ghost',
  dragonfang: 'Dragon', blackglasses: 'Dark', metalcoat: 'Steel', fairyfeather: 'Fairy',
};
/** Moves whose power doubles under a condition that is only known when the turn runs. */
const MAYBE_DOUBLE = new Set(['avalanche', 'revenge', 'assurance', 'retaliate', 'stompingtantrum', 'temperflare', 'lashout', 'fusionbolt', 'fusionflare']);
/** Fixed damage, Counter-like moves and the like: no power to work with (handled apart or not previewed). */
const COUNTERS = new Set(['counter', 'mirrorcoat', 'metalburst', 'comeuppance', 'bide', 'spitup', 'psywave']);
/** Moves that fail against a Dynamaxed target. */
const NO_DMAX = new Set(['lowkick', 'grassknot', 'heavyslam', 'heatcrash']);

/**
 * The power a move really has here (weight, speed, HP, items, status, boosts, weather, terrain, Tera, fallen allies...),
 * worked out like the simulator does from what is known of both Pokemon: `bpHigh` when the battle decides between two
 * values (an unknown item, Present, a move that doubles if hit first...); `fails` when it cannot work (Poltergeist on a
 * Pokemon with no item). The AI scores its moves with this too (the simulator's own callbacks write to the battle log).
 */
export function movePower(moveId: string, atk: Side, def: Side, opts: CalcOpts = {}): { bp: number; bpHigh?: number; fails?: boolean } {
  const mv = Dex.moves.get(moveId);
  let bp = mv.basePower;
  let bpHigh: number | undefined;
  const abs = abilitiesOf(atk, true);
  const has = (id: string) => abs.has(id);
  const dAbs = BREAKERS.some(has) ? new Set<string>() : abilitiesOf(def, false);
  const dHas = (id: string) => dAbs.has(id);
  const item = itemOf(atk, true) ?? '';
  const dItem = itemOf(def, false); // undefined: not known
  const it = Dex.items.get(item);
  const { type: moveType } = moveTypeOf(mv.id, atk, opts);
  const userSpe = () => speedOf(atk, true, opts);
  const foeSpe = () => speedOf(def, false, opts);
  const faster = () => (opts.trickRoom ? userSpe() < foeSpe() : userSpe() > foeSpe());
  switch (mv.id) {
    case 'lowkick': case 'grassknot': {
      const wt = weightOf(def, false);
      bp = wt >= 2000 ? 120 : wt >= 1000 ? 100 : wt >= 500 ? 80 : wt >= 250 ? 60 : wt >= 100 ? 40 : 20;
      break;
    }
    case 'heavyslam': case 'heatcrash': {
      const r = weightOf(atk, true) / weightOf(def, false);
      bp = r >= 5 ? 120 : r >= 4 ? 100 : r >= 3 ? 80 : r >= 2 ? 60 : 40;
      break;
    }
    case 'gyroball': bp = Math.min(150, Math.floor((25 * foeSpe()) / Math.max(1, userSpe())) + 1); break;
    case 'electroball': bp = [40, 60, 80, 120, 150][Math.min(4, Math.floor(userSpe() / Math.max(1, foeSpe())))]; break;
    case 'eruption': case 'waterspout': case 'dragonenergy': bp = Math.floor(150 * atk.hpPct); break;
    case 'flail': case 'reversal': {
      const r = Math.max(1, Math.floor(atk.hpPct * 48));
      bp = r < 2 ? 200 : r < 5 ? 150 : r < 10 ? 100 : r < 17 ? 80 : r < 33 ? 40 : 20;
      break;
    }
    case 'crushgrip': case 'wringout': bp = Math.max(1, Math.floor(120 * def.hpPct)); break;
    case 'hardpress': bp = Math.max(1, Math.floor(100 * def.hpPct)); break;
    case 'return': bp = Math.max(1, Math.floor(((atk.mon.friendship ?? 255) * 10) / 25)); break;
    case 'frustration': bp = Math.max(1, Math.floor(((255 - (atk.mon.friendship ?? 255)) * 10) / 25)); break;
    case 'acrobatics': if (!item) bp *= 2; break;
    case 'facade': if (atk.status && atk.status !== 'slp') bp *= 2; break;
    case 'hex': case 'infernalparade': if (def.status || dHas('comatose')) bp *= 2; break;
    case 'venoshock': case 'barbbarrage': if (def.status === 'psn' || def.status === 'tox') bp *= 2; break;
    case 'hottoxic': if (def.status === 'psn' || def.status === 'tox') bp *= 1.5; break; // 고열맹독 (battle/newMoves.ts)
    case 'smellingsalts': if (def.status === 'par') bp *= 2; break;
    case 'wakeupslap': if (def.status === 'slp' || dHas('comatose')) bp *= 2; break;
    case 'brine': if (def.hpPct <= 0.5) bp *= 2; break;
    case 'storedpower': case 'powertrip': bp += 20 * positive(atk.boosts); break;
    case 'punishment': bp = Math.min(200, 60 + 20 * positive(def.boosts)); break;
    case 'lastrespects': bp = 50 + 50 * (atk.faints ?? atk.team?.filter(t => t.fainted).length ?? 0); break;
    case 'knockoff': case 'ripoff': // 잡아뜯기: Knock Off's rule
      // The foe's item: unknown means it may or may not hold one.
      if (dItem === undefined) bpHigh = bp * 1.5;
      else if (dItem && !(dItem.endsWith('z') && Dex.items.get(dItem).zMove) && !Dex.items.get(dItem).megaStone) bp *= 1.5;
      break;
    case 'poltergeist': if (dItem === '') return { bp: 0, fails: true }; break;
    case 'payback': if (!faster()) bp *= 2; else bpHigh = bp * 2; break;
    case 'fishiousrend': case 'boltbeak': if (faster()) bp *= 2; else bpHigh = bp * 2; break;
    case 'weatherball': if (moveType !== 'Normal') bp *= 2; break;
    case 'terrainpulse': if (typeof opts.terrain === 'string' && grounded(atk, abs, item, opts)) bp *= 2; break;
    case 'terablast': if (atk.tera === 'Stellar') bp = 100; break;
    case 'naturalgift': bp = it.naturalGift && !has('klutz') ? it.naturalGift.basePower : 0; break;
    case 'fling': bp = !has('klutz') && it.fling ? it.fling.basePower : 0; break;
    case 'present': if (has('santasack')) bp = 120; else { bp = 40; bpHigh = 120; } break; // 산타의자루 (battle/custom.ts)
    case 'magnitude': bp = 10; bpHigh = 150; break;
    case 'frostfrenzy': if (hasVol(atk, 'confusion')) bp *= 2; else if (!atk.vols) bpHigh = bp * 2; break; // 서리광격 (battle/custom.ts)
    case 'ragefist': if (atk.timesHit !== undefined) bp = Math.min(350, 50 + 50 * atk.timesHit); else bpHigh = 350; break;
    // 1 + 2 + 3 times the power, counted as one hit; each hit after the first can miss and end the move (not with Skill Link / Loaded Dice).
    case 'tripleaxel': case 'triplekick': case 'tripleunit': if (has('skilllink') || item === 'loadeddice') bp *= 6; else bpHigh = bp * 6; break;
    case 'beatup': {
      // One hit per healthy team member, each with 5 + its base Attack / 10.
      const team = atk.team?.filter(t => !t.fainted && !t.status).map(t => t.species) ?? [atk.species ?? atk.mon.species];
      bp = team.reduce((s, sp) => s + 5 + Math.floor(species(sp).baseStats.atk / 10), 0);
      break;
    }
  }
  // 난폭한엄니 (battle/custom.ts): bites hit twice as hard when it moves first.
  if (mv.flags.bite && has('savagefang')) { if (faster()) bp *= 2; else bpHigh = bp * 2; }
  if (MAYBE_DOUBLE.has(mv.id)) bpHigh = bp * 2;
  return { bp, bpHigh };
}

export function estimateDamage(moveId: string, atk: Side, def: Side, opts: CalcOpts = {}): Estimate | null {
  const mv = Dex.moves.get(moveId);
  if (!mv.exists || mv.category === 'Status' || COUNTERS.has(mv.id) || mv.ohko) return null;
  const a = statsOf(atk);
  const d = statsOf(def);
  const defHp = d.hp * (def.dmax ? 2 : 1);
  const none = { min: 0, max: 0, hits: [0, 0] as [number, number], koChance: 0 };
  const eff = matchup(mv.id, atk, def, opts).type; // the types alone; abilities like Thick Fat come in below
  // Fixed damage moves (the type still decides whether they hit at all: Seismic Toss on a Ghost does nothing).
  const fixed = (share: number) => (eff === 0 ? none : finish(share, share, def.hpPct));
  if (mv.damage === 'level') return fixed(atk.mon.level / defHp);
  if (typeof mv.damage === 'number') return fixed(mv.damage / defHp);
  if (mv.id === 'superfang' || mv.id === 'naturesmadness' || mv.id === 'ruination') return fixed(Math.max(1, Math.floor((def.hpPct * defHp) / 2)) / defHp);
  if (mv.id === 'endeavor') return fixed(Math.max(0, def.hpPct * defHp - atk.hpPct * a.hp) / defHp);
  if (mv.id === 'finalgambit') return fixed((atk.hpPct * a.hp) / defHp);
  if (eff === 0) return none;
  if (def.dmax && NO_DMAX.has(mv.id)) return none;

  const abs = abilitiesOf(atk, true);
  const has = (id: string) => abs.has(id);
  const breaker = BREAKERS.some(has);
  const dAbs = breaker ? new Set<string>() : abilitiesOf(def, false);
  const dHas = (id: string) => dAbs.has(id);
  const item = itemOf(atk, true) ?? '';
  const dItem = itemOf(def, false); // undefined: not known
  const it = Dex.items.get(item);
  const w = has('megasol') ? 'sunnyday' : opts.weather ?? ''; // 메가솔라 (Mega Meganium): its moves act as in sun
  const umbrella = item === 'utilityumbrella' && !has('megasol');
  const { type: moveType, ate } = moveTypeOf(mv.id, atk, opts);
  const aTypes = baseTypes(atk);

  // Power: [low, high] where the battle decides (random power, conditions we cannot see yet).
  const power = opts.bp !== undefined ? { bp: opts.bp } : movePower(mv.id, atk, def, opts);
  if (power.fails) return none;
  const bp = power.bp;
  const bpHigh = power.bpHigh;
  let hitsLow = 1, hitsHigh = 1;
  const userSpe = () => speedOf(atk, true, opts);
  const foeSpe = () => speedOf(def, false, opts);
  const faster = () => (opts.trickRoom ? userSpe() < foeSpe() : userSpe() > foeSpe());
  if (!bp) return null;

  // Hits per use.
  if (Array.isArray(mv.multihit)) {
    [hitsLow, hitsHigh] = mv.multihit;
    if (has('skilllink')) hitsLow = hitsHigh;
    else if (item === 'loadeddice' && hitsHigh === 5) hitsLow = 4;
  } else if (typeof mv.multihit === 'number' && !['tripleaxel', 'triplekick', 'tripleunit'].includes(mv.id)) hitsLow = hitsHigh = mv.multihit;
  // Population Bomb: each hit after the first can miss and end it (Loaded Dice: 4-10 hits that never miss; Skill Link: always 10).
  if (mv.id === 'populationbomb' && !has('skilllink')) hitsLow = item === 'loadeddice' ? 4 : 1;

  // Category: some moves pick the better of the user's attacking stats.
  const boost = (s: Side, st: Stat) => s.boosts?.[st] ?? 0;
  const atkB = a.atk * stage(boost(atk, 'atk')), spaB = a.spa * stage(boost(atk, 'spa'));
  // A Z-Move / Max Move takes its category from the move it is built on (the data has them all physical).
  const baseCat = opts.baseMove ? Dex.moves.get(opts.baseMove) : undefined;
  let physical = (baseCat?.exists && baseCat.category !== 'Status' ? baseCat.category : mv.category) === 'Physical';
  if (mv.id === 'photongeyser' || mv.id === 'lightthatburnsthesky' || (mv.id === 'terablast' && atk.tera) || (mv.id === 'terastarstorm' && atk.tera)) physical = atkB > spaB;
  if (mv.id === 'shellsidearm') {
    const lv = Math.floor((2 * atk.mon.level) / 5 + 2);
    const ph = Math.floor(Math.floor(Math.floor(lv * 90 * atkB) / (d.def * stage(boost(def, 'def')))) / 50);
    const sp = Math.floor(Math.floor(Math.floor(lv * 90 * spaB) / (d.spd * stage(boost(def, 'spd')))) / 50);
    physical = ph > sp;
  }

  // Power modifiers (the simulator's BasePower event).
  let bpMod = 1;
  if (ate) bpMod *= 1.2;
  const hpLow = atk.hpPct <= 1 / 3;
  const PINCH: Record<string, string> = { blaze: 'Fire', torrent: 'Water', overgrow: 'Grass', swarm: 'Bug' };
  if (has('technician') && bp <= 60) bpMod *= 1.5;
  if (has('ironfist') && mv.flags.punch) bpMod *= 1.2;
  if (has('strongjaw') && mv.flags.bite) bpMod *= 1.5;
  if (has('megalauncher') && mv.flags.pulse) bpMod *= 1.5;
  if (has('sharpness') && mv.flags.slicing) bpMod *= 1.5;
  if (has('durandal') && mv.flags.slicing) bpMod *= 1.2;
  if (has('toughclaws') && mv.flags.contact) bpMod *= 1.3;
  if (has('punkrock') && mv.flags.sound) bpMod *= 1.3;
  if (has('reckless') && (mv.recoil || mv.hasCrashDamage)) bpMod *= 1.2;
  if (has('sheerforce') && (mv.secondary || mv.secondaries)) bpMod *= 1.3;
  if (has('analytic') && !faster()) bpMod *= 1.3;
  if (moveType === 'Electric' && hasVol(atk, 'charge')) bpMod *= 2;
  if (has('sandforce') && w === 'sandstorm' && ['Rock', 'Ground', 'Steel'].includes(moveType)) bpMod *= 1.3;
  if (physical && has('toxicboost') && (atk.status === 'psn' || atk.status === 'tox')) bpMod *= 2; // Pokemon Champions: x2
  if (has('blazingfur') && moveType === 'Fire') bpMod *= 1.3; // 작열모피 (battle/custom.ts)
  if (!physical && has('flareboost') && atk.status === 'brn') bpMod *= 1.5;
  if (TYPE_ITEM[item] === moveType || it.onPlate === moveType) bpMod *= 1.2;
  if (it.isGem && it.name.replace(' Gem', '') === moveType) bpMod *= 1.3;
  if (item === 'muscleband' && physical) bpMod *= 1.1;
  if (item === 'wiseglasses' && !physical) bpMod *= 1.1;
  if (item === 'punchingglove' && mv.flags.punch) bpMod *= 1.1;
  if (it.itemUser?.includes(speciesOf(atk).name) && /mask$/.test(item)) bpMod *= 1.2;
  // Terrain (a grounded attacker gets 1.3x; Misty Terrain halves Dragon moves and Grassy Terrain earthquakes on a grounded target).
  const terrain = typeof opts.terrain === 'string' ? opts.terrain : '';
  const dGrounded = grounded(def, dAbs, dItem, opts);
  if (terrain && grounded(atk, abs, item, opts) && TERRAIN_TYPE[terrain] === moveType && terrain !== 'mistyterrain') bpMod *= 1.3;
  if (terrain === 'mistyterrain' && moveType === 'Dragon' && dGrounded) bpMod *= 0.5;
  if (terrain === 'grassyterrain' && ['earthquake', 'bulldoze', 'magnitude'].includes(mv.id) && dGrounded) bpMod *= 0.5;
  if (terrain === 'psychicterrain' && mv.id === 'expandingforce' && grounded(atk, abs, item, opts)) bpMod *= 1.5;
  if (terrain === 'electricterrain' && mv.id === 'risingvoltage' && dGrounded) bpMod *= 2;
  if (terrain === 'mistyterrain' && mv.id === 'mistyexplosion' && grounded(atk, abs, item, opts)) bpMod *= 1.5;
  if ((mv.id === 'solarbeam' || mv.id === 'solarblade') && w && !SUN.includes(w) && w !== 'deltastream') bpMod *= 0.5;
  if ((mv.id === 'collisioncourse' || mv.id === 'electrodrift') && eff > 1) bpMod *= 5461 / 4096;
  if (dHas('dryskin') && moveType === 'Fire') bpMod *= 1.25;
  if (has('sharpmelody') && mv.flags.sound) bpMod *= 5325 / 4096;
  if (opts.luck && physical && has('powerspot')) bpMod *= 4915 / 4096;   // 운빨 파워스폿: its own physical moves

  // Tera: a move of the Tera type hits at least 60 base power (not priority, multi-hit or variable power moves).
  const teraMatch = atk.tera && (atk.tera === 'Stellar' || typesOf(atk).includes(moveType));
  const fixedBp = !(mv.basePower === 0 || mv.basePower === 150) || !mv.basePowerCallback;
  const raise = (p: number) => (teraMatch && p < 60 && mv.priority <= 0 && !mv.multihit && fixedBp && !opts.bp ? 60 : p);

  // Attack and defence.
  const willCrit = !!mv.willCrit || (has('sharpmelody') && !!mv.flags.sound) // 예리한선율 (battle/custom.ts)
    || (has('keenpincer') && !!mv.flags.contact && userSpe() > foeSpe()); // 협각: contact on a slower foe
  let attackStat: Stat = physical ? 'atk' : 'spa';
  let attacker = atk;
  let atkStats = a;
  if (mv.overrideOffensiveStat === 'def') attackStat = 'def';
  if (has('meteorfist') && mv.flags.punch) attackStat = 'spd'; // 유성권 (battle/custom.ts)
  if (mv.overrideOffensivePokemon === 'target') { attacker = def; atkStats = d; }
  let atkBoost = boost(attacker, attackStat);
  if (willCrit && atkBoost < 0) atkBoost = 0;
  if (dHas('unaware')) atkBoost = 0;
  let atkStat = Math.floor(atkStats[attackStat] * stage(atkBoost));
  let atkMod = 1;
  if (physical && (has('hugepower') || has('purepower'))) atkMod *= 2;
  if (physical && has('slowstart') && (hasVol(atk, 'slowstart') || !atk.vols)) atkMod *= 0.5;
  if (moveType === 'Fire' && hasVol(atk, 'flashfire')) atkMod *= 1.5;
  if (moveType === 'Fire' && has('firemane')) atkMod *= 1.5;
  if (physical && (has('hustle') || has('gorillatactics'))) atkMod *= 1.5;
  if (physical && has('guts') && atk.status) atkMod *= 1.5;
  if (!physical && has('solarpower') && SUN.includes(w) && !umbrella) atkMod *= 1.5;
  if (physical && item === 'choiceband') atkMod *= 1.5;
  if (!physical && item === 'choicespecs') atkMod *= 1.5;
  if (has('waterbubble') && moveType === 'Water') atkMod *= 2;
  if (has('steelworker') && moveType === 'Steel') atkMod *= 1.5;
  if (has('transistor') && moveType === 'Electric') atkMod *= 1.3;
  if (has('dragonsmaw') && moveType === 'Dragon') atkMod *= 1.5;
  if (has('rockypayload') && moveType === 'Rock') atkMod *= 1.5;
  if (hpLow && Object.entries(PINCH).some(([k, t]) => has(k) && moveType === t)) atkMod *= 1.5;
  if (dHas('thickfat') && (moveType === 'Fire' || moveType === 'Ice')) atkMod *= 0.5;
  if (dHas('heatproof') && moveType === 'Fire') atkMod *= 0.5;
  if (dHas('waterbubble') && moveType === 'Fire') atkMod *= 0.5;
  if (dHas('purifyingsalt') && moveType === 'Ghost') atkMod *= 0.5;
  if (opts.luck) atkMod *= luckStat(attacker, has, physical ? 'atk' : 'spa', true, w);
  atkStat = pokeRound(atkStat, atkMod);

  const defenseStat: Stat = mv.overrideDefensiveStat === 'def' ? 'def' : physical ? 'def' : 'spd';
  let defBoost = boost(def, defenseStat);
  if (willCrit && defBoost > 0) defBoost = 0;
  if (has('unaware') || mv.ignoreDefensive) defBoost = 0;
  let defStat = Math.floor(d[defenseStat] * stage(defBoost));
  let defMod = 1;
  const dTypes = typesOf(def);
  if (w === 'sandstorm' && defenseStat === 'spd' && dTypes.includes('Rock')) defMod *= 1.5;
  if (SNOW.includes(w) && w !== 'hail' && defenseStat === 'def' && dTypes.includes('Ice')) defMod *= 1.5;
  if (dItem === 'assaultvest' && defenseStat === 'spd') defMod *= 1.5;
  if (dHas('queenscommand') && def.hpPct >= 1) defMod *= 1.3; // 여왕의명령 (battle/custom.ts)
  if (dItem === 'eviolite' && speciesOf(def).nfe) defMod *= 1.5;
  if (dHas('furcoat') && defenseStat === 'def') defMod *= 2;
  if (dHas('marvelscale') && def.status && defenseStat === 'def') defMod *= 1.5;
  if (opts.luck) defMod *= luckStat(def, dHas, defenseStat === 'def' ? 'def' : 'spd', false, w);
  defStat = pokeRound(defStat, defMod);

  const lv = Math.floor((2 * atk.mon.level) / 5 + 2);
  const baseOf = (p: number) => Math.floor(Math.floor(Math.floor(lv * raise(Math.max(1, pokeRound(p, bpMod))) * atkStat) / Math.max(1, defStat)) / 50) + 2;

  // Damage modifiers, in the simulator's order and with its rounding (it matters at low levels).
  let weather = 1;
  if (!umbrella && !(dItem === 'utilityumbrella')) {
    if (SUN.includes(w)) weather = moveType === 'Fire' || mv.id === 'hydrosteam' ? 1.5 : moveType === 'Water' ? 0.5 : 1;
    if (RAIN.includes(w)) weather = moveType === 'Water' ? 1.5 : moveType === 'Fire' ? 0.5 : 1;
  }
  // STAB (Tera keeps the original types' STAB; Stellar boosts each type once, which the preview counts as now).
  const tera = atk.tera;
  const orig = aTypes.includes(moveType);
  let stab = 1;
  if (moveType !== '???') {
    if (tera === 'Stellar') stab = orig ? 2 : 4915 / 4096;
    else if (orig || tera === moveType || mv.forceSTAB) stab = orig && tera === moveType ? (has('adaptability') ? 2.25 : has('simianmastery') ? 2.2 : 2) : has('adaptability') ? 2 : has('simianmastery') ? 1.8 : 1.5; // 삼불원 (battle/custom.ts)
  }
  const burn = physical && atk.status === 'brn' && !has('guts') && mv.id !== 'facade';
  // Final modifiers (screens, abilities, items, augments).
  let m = 1;
  const se = eff > 1;
  const conds = def.conds ?? [];
  if (!willCrit && !mv.infiltrates && !has('infiltrator') && !has('xrayvision') && !['brickbreak', 'psychicfangs', 'ragingbull'].includes(mv.id)) {
    const screen = conds.includes('Aurora Veil') || conds.includes(physical ? 'Reflect' : 'Light Screen');
    if (screen) m *= opts.doubles ? 2732 / 4096 : 0.5;
  }
  if (dHas('multiscale') || dAbs.has('shadowshield')) { if (def.hpPct >= 1) m *= 0.5; }
  if ((dHas('filter') || dHas('solidrock') || dAbs.has('prismarmor')) && se) m *= 0.75;
  if (dHas('sustainingpower') && se) m *= 0.8;
  if (dHas('icescales') && !physical) m *= 0.5;
  if (dHas('blazingfur') && mv.flags.contact && moveType !== 'Water' && !has('longreach')) m *= 0.5; // 작열모피
  if (dHas('blazingfur') && moveType === 'Water') m *= 2;
  if (dHas('auraguard') && mv.flags.contact && !has('longreach')) m *= 0.5; // 파동의방호 (Lucario-Mega-Z)
  if (opts.luck && dHas('magmaarmor') && moveType === 'Ice') m *= 0.5;                  // 운빨 마그마의무장
  if (opts.luck && moveType === 'Fire' && !SUN.includes(w) && (has('damp') || dHas('damp'))) m *= 0.5; // 운빨 습기 (the two it can see)
  if (dHas('fluffy') && mv.flags.contact && !has('longreach')) m *= 0.5;
  if (dHas('fluffy') && moveType === 'Fire') m *= 2;
  if (dHas('punkrock') && mv.flags.sound) m *= 0.5;
  if (has('tintedlens') && eff < 1) m *= 2;
  if (has('sniper') && willCrit) m *= 1.5;
  if (has('neuroforce') && se) m *= 1.25;
  if (item === 'lifeorb') m *= 5324 / 4096;
  if (item === 'expertbelt' && se) m *= 4915 / 4096;
  m *= opts.mult ?? 1;
  if (atk.augs || def.augs) {
    m *= augDamageMult({
      atk: atk.augs, def: def.augs, moveType, physical, secondaries: !!(mv.secondary || mv.secondaries?.length), stab: orig || tera === moveType,
      eff: Math.round(Math.log2(Math.max(eff, 1 / 64))), atkHpPct: atk.hpPct, defHpPct: def.hpPct, weather: !!opts.weather, terrain: !!opts.terrain, gimmicks: Number(!!opts.gimmick) + Number(!!atk.tera),
    });
  }
  const damage = (power: number, roll: number) => {
    let x = baseOf(power);
    if (opts.spread) x = pokeRound(x, 0.75);
    else if (has('parentalbond') && !mv.multihit) x = Math.floor(x * 1.25); // the second, quarter-power hit
    x = pokeRound(x, weather);
    if (willCrit) x = Math.floor(x * 1.5);
    x = Math.floor((x * roll) / 100);
    x = pokeRound(x, stab);
    for (let e = eff; e > 1.01; e /= 2) x *= 2;
    for (let e = eff; e < 0.99 && e > 0; e *= 2) x = Math.floor(x / 2);
    if (burn) x = pokeRound(x, 0.5);
    x = pokeRound(x, m);
    return Math.max(1, x);
  };
  const max = (damage(bpHigh ?? bp, 100) * hitsHigh) / defHp;
  const min = (damage(bp, 85) * hitsLow) / defHp;
  return finish(min, max, def.hpPct);
}

function finish(min: number, max: number, hpPct: number): Estimate {
  if (max <= 0) return { min: 0, max: 0, hits: [0, 0], koChance: 0 };
  const sure = Math.ceil(hpPct / Math.max(min, 1e-6));
  const best = Math.ceil(hpPct / max);
  // Chance the low roll still lands the KO in `best` hits (rolls are spread evenly between min and max).
  const need = hpPct / best;
  const koChance = sure === best ? 1 : Math.max(0, Math.min(1, (max - need) / Math.max(max - min, 1e-6)));
  return { min, max, hits: [Math.min(sure, 99), Math.min(best, 99)], koChance };
}

/** "확정 1타", "난수 2타 (약 40%)", ... */
export function koLabel(e: Estimate): string {
  if (e.max <= 0) return '효과 없음';
  const [sure, best] = e.hits;
  if (sure === best) return `확정 ${sure}타`;
  return `난수 ${best}타 (약 ${Math.round(e.koChance * 100)}%)`;
}
