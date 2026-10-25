import { Dex } from '@pkmn/sim';
import ko from '../data/gen/ko.json';
import specData from '../data/gen/species.json';
import type { Species } from '@pkmn/sim';

export { Dex };
export const toID = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

type SpecMeta = { growth: number; catchRate: number; baseExp: number; legendary: boolean; mythical: boolean; gen: number };
const SPEC = specData.species as Record<string, SpecMeta>;
const EXP = specData.exp as Record<string, number[]>;
const SPRITES = specData.sprites as Record<string, number>;
export const REGION_DEX = specData.regionDex as Record<string, number[]>;
export const STARTER_COSTS = specData.costs as Record<string, number>;
const KO = ko as { species: Record<string, string>; moves: Record<string, string>; abilities: Record<string, string>; items: Record<string, string>; natures: Record<string, string>; types: Record<string, string> };

export function species(id: string): Species {
  return Dex.species.get(id);
}

export function specMeta(id: string): SpecMeta {
  return SPEC[species(id).num] ?? { growth: 2, catchRate: 45, baseExp: 100, legendary: false, mythical: false, gen: 9 };
}

const FORME_KO: Record<string, string> = {
  Mega: '메가', 'Mega-X': '메가X', 'Mega-Y': '메가Y', Alola: '알로라', Galar: '가라르', Hisui: '히스이', Paldea: '팔데아',
  Gmax: '거다이맥스', Primal: '원시', Origin: '오리진', Therian: '영물', Black: '블랙', White: '화이트', Crowned: '검왕',
  'Paldea-Combat': '팔데아 컴뱃종', 'Paldea-Blaze': '팔데아 블레이즈종', 'Paldea-Aqua': '팔데아 워터종', Bloodmoon: '붉은달',
};
export function koSpecies(id: string): string {
  const s = species(id);
  const base = KO.species[s.num] ?? s.name;
  if (!s.forme) return base;
  return `${base} (${FORME_KO[s.forme] ?? s.forme})`;
}
export const koMove = (id: string) => KO.moves[toID(id)] ?? Dex.moves.get(id).name;
export const koAbility = (id: string) => KO.abilities[toID(id)] ?? Dex.abilities.get(id).name;
export const koItem = (id: string) => KO.items[toID(id)] ?? ITEM_KO_EXTRA[toID(id)] ?? Dex.items.get(id).name ?? id;
export const koItemDesc = (id: string): string | undefined => (KO as { itemDesc?: Record<string, string> }).itemDesc?.[toID(id)];
const KD = KO as unknown as { moveDesc?: Record<string, string>; abilityDesc?: Record<string, string> };
export const koMoveDesc = (id: string) => KD.moveDesc?.[toID(id)] ?? Dex.moves.get(id).shortDesc ?? '';
export const koAbilityDesc = (id: string) => KD.abilityDesc?.[toID(id)] ?? Dex.abilities.get(id).shortDesc ?? '';
/** One-line move summary + description for tooltips. */
export function moveTip(id: string): string {
  const m = Dex.moves.get(id);
  const cat = m.category === 'Physical' ? '물리' : m.category === 'Special' ? '특수' : '변화';
  const bits = [`${koType(m.type)} · ${cat}`];
  if (m.basePower) bits.push(`위력 ${m.basePower}`);
  bits.push(`명중 ${m.accuracy === true ? '—' : m.accuracy}`);
  if (m.priority) bits.push(`우선도 ${m.priority > 0 ? '+' : ''}${m.priority}`);
  if (m.flags.contact) bits.push('접촉');
  return `${koMove(m.id)} (${bits.join(' · ')})\n${koMoveDesc(m.id)}`;
}
export const abilityTip = (id: string) => `${koAbility(id)}: ${koAbilityDesc(id)}`;
export const koType = (t: string) => KO.types[toID(t)] ?? t;
export const koNature = (n: string) => KO.natures[toID(n)] ?? n;
const ITEM_KO_EXTRA: Record<string, string> = { linkingcord: '연결의끈', abilitycapsule: '특성캡슐' };

export const TYPES = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
export const NATURES = Dex.natures.all().map(n => n.id);

// ---------- sprites ----------
const SPRITE_ROOT = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
export function spriteId(id: string): number {
  const s = species(id);
  return SPRITES[s.id] ?? s.num;
}
export function spriteUrls(id: string, opts: { back?: boolean; shiny?: boolean } = {}): string[] {
  const n = spriteId(id);
  const back = opts.back ? 'back/' : '';
  const shiny = opts.shiny ? 'shiny/' : '';
  return [
    `${SPRITE_ROOT}/pokemon/other/showdown/${back}${shiny}${n}.gif`,
    `${SPRITE_ROOT}/pokemon/${back}${shiny}${n}.png`,
    `${SPRITE_ROOT}/pokemon/${back}${species(id).num}.png`,
  ];
}
export const iconUrl = (id: string) => `${SPRITE_ROOT}/pokemon/${spriteId(id)}.png`;
export const itemIconUrl = (id: string) => {
  const name = Dex.items.get(id).name.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');
  return `${SPRITE_ROOT}/items/${name}.png`;
};
export const cryUrl = (id: string) => `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${species(id).num}.ogg`;

// ---------- learnsets ----------
type Learnset = Record<string, string[]>;
function learnsetOf(id: string): Learnset {
  let s = species(id);
  const data = Dex.data.Learnsets as Record<string, { learnset?: Learnset }>;
  for (let i = 0; i < 4; i++) {
    const ls = data[s.id]?.learnset;
    if (ls) return ls;
    const next = s.changesFrom || s.baseSpecies;
    if (!next || toID(next) === s.id) break;
    s = species(next);
  }
  return {};
}
function latestGen(ls: Learnset, kind: string): number {
  let g = 0;
  for (const src of Object.values(ls)) for (const x of src) if (x[1] === kind) g = Math.max(g, +x[0]);
  return g;
}
/** [level, moveId] pairs from the latest generation the species appeared in. */
export function levelMoves(id: string): [number, string][] {
  const ls = learnsetOf(id);
  const g = String(latestGen(ls, 'L'));
  const out: [number, string][] = [];
  for (const [move, src] of Object.entries(ls)) {
    for (const x of src) if (x.startsWith(g + 'L')) out.push([+x.slice(2), move]);
  }
  return out.filter(([, m]) => Dex.moves.get(m).exists && !Dex.moves.get(m).isNonstandard).sort((a, b) => a[0] - b[0]);
}
export function movesAtLevel(id: string, level: number): string[] {
  return levelMoves(id).filter(([l]) => l === level).map(([, m]) => m);
}
/** Default moveset: last four distinct level-up moves at or below `level`. */
export function defaultMoves(id: string, level: number): string[] {
  const learned = levelMoves(id).filter(([l]) => l <= level).map(([, m]) => m);
  const uniq = [...new Set(learned.reverse())];
  const attacking = uniq.filter(m => Dex.moves.get(m).category !== 'Status');
  const status = uniq.filter(m => Dex.moves.get(m).category === 'Status');
  const pick = [...attacking.slice(0, 3), ...status.slice(0, 1)];
  for (const m of uniq) if (pick.length < 4 && !pick.includes(m)) pick.push(m);
  // A few species have no level-up learnset in the data; fall back to what they can learn otherwise.
  if (!pick.length) {
    const other = tmMoves(id).filter(m => Dex.moves.get(m).category !== 'Status').slice(0, 4);
    return other.length ? other : ['tackle'];
  }
  return pick.slice(0, 4);
}
export function relearnable(id: string, level: number): string[] {
  return [...new Set(levelMoves(id).filter(([l]) => l <= level).map(([, m]) => m))];
}
function sourceMoves(id: string, kind: 'E' | 'M' | 'T'): string[] {
  // Walk back to the base form for egg moves.
  let s = species(id);
  if (kind === 'E') while (s.prevo) s = species(s.prevo);
  const ls = learnsetOf(s.id);
  return Object.entries(ls)
    .filter(([m, src]) => src.some(x => x[1] === kind) && Dex.moves.get(m).exists && !Dex.moves.get(m).isNonstandard)
    .map(([m]) => m);
}
export const eggMoves = (id: string) => sourceMoves(id, 'E');
export const tmMoves = (id: string) => [...new Set([...sourceMoves(id, 'M'), ...sourceMoves(id, 'T')])];

// ---------- evolution ----------
export const prevoOf = (id: string): string | undefined => { const p = species(id).prevo; return p ? species(p).id : undefined; };
export function baseForm(id: string): string {
  let s = species(id);
  if (s.battleOnly) s = species(Array.isArray(s.battleOnly) ? s.battleOnly[0] : s.battleOnly);
  while (s.prevo) s = species(s.prevo);
  return s.id;
}

export interface EvoOption {
  to: string;
  by: 'level' | 'item' | 'trade' | 'friendship' | 'other';
  level?: number;
  item?: string;
}
export function evolutions(id: string): EvoOption[] {
  const s = species(id);
  const out: EvoOption[] = [];
  for (const e of s.evos ?? []) {
    const t = species(e);
    if (!t.exists || t.isNonstandard === 'CAP' || t.isNonstandard === 'Custom') continue;
    if (t.evoType === 'useItem') out.push({ to: t.id, by: 'item', item: toID(t.evoItem ?? '') });
    else if (t.evoType === 'trade') out.push({ to: t.id, by: 'trade', item: t.evoItem ? toID(t.evoItem) : undefined });
    else if (t.evoType === 'levelFriendship') out.push({ to: t.id, by: 'friendship', level: 20 });
    else if (!t.evoType && t.evoLevel) out.push({ to: t.id, by: 'level', level: t.evoLevel });
    else out.push({ to: t.id, by: 'other', level: t.evoLevel ?? 32 });
  }
  return out;
}
/** Evolutions that trigger on level up at `level`. */
export function levelEvos(id: string, level: number): string[] {
  return evolutions(id).filter(e => e.by !== 'item' && e.by !== 'trade' && level >= (e.level ?? 999)).map(e => e.to);
}
/** For generated enemies: evolve the species as far as its level reasonably allows. */
export function evolveForLevel(id: string, level: number, pick: <T>(a: T[]) => T): string {
  let cur = id;
  for (let i = 0; i < 3; i++) {
    const evos = evolutions(cur).filter(e => {
      if (e.by === 'item' || e.by === 'trade') return level >= 34;
      return level >= (e.level ?? 32);
    });
    if (!evos.length) break;
    cur = pick(evos).to;
  }
  return cur;
}

// ---------- exp ----------
export function expForLevel(id: string, level: number): number {
  const table = EXP[specMeta(id).growth] ?? EXP[2];
  return table[Math.min(100, Math.max(1, level))] ?? 0;
}

export function bst(id: string): number {
  const b = species(id).baseStats;
  return b.hp + b.atk + b.def + b.spa + b.spd + b.spe;
}

export function isLegendary(id: string): boolean {
  const m = specMeta(id);
  return m.legendary || m.mythical || species(id).tags.includes('Sub-Legendary') || species(id).tags.includes('Paradox');
}

/** Species that can appear in the game (no CAP, no Pokestar etc). */
export const ALL_SPECIES = Dex.species
  .all()
  .filter(s => s.num > 0 && s.num <= 1025 && !s.forme && s.isNonstandard !== 'CAP' && s.isNonstandard !== 'Custom' && s.isNonstandard !== 'LGPE')
  .map(s => s.id);
