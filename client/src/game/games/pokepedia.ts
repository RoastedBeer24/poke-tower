// 포케피디아 (the Game Corner's 퍼즐 게임기; rules from pokequiz.app's wiki quiz, owner's call): one hidden Pokemon, 27 covered
// hints (18 attacking types placed into its defensive chart, how it evolved / evolves, 7 Pokedex entries). Each hint opened
// and each guess (right or wrong) adds 1 point; fewer is better; a solved puzzle gets a ball grade. Daily = the same answer
// for everyone on a local day; 자유 = random, optionally limited to some generations.
// Shared with 상성 스피드 퀴즈 (typespeed.ts): the candidate pool, the type chart and the ability rules.
import { Dex, species, specMeta, koSpecies, toID, ORIGINAL_SPECIES } from '../dex';
import { ABILITY_SLOTS_BEFORE, REGION_FORM_IDS } from '../battle/custom';
import { Rng } from '../rng';
import type { Species } from '@pkmn/sim';
import { HOWTO, type HowToSection } from './howto';
import { scorePay } from './pay';

// ---------- candidates ----------
/** Forms that count as their own Pokemon (like the site: regional forms and forms with their own types / stats; no Megas,
 *  Primal, battle-only, cosmetic, gender-only, stripe / plumage colour, item-merged (Arceus, Silvally, Genesect) or
 *  ability-only forms, and never this game's 포모나 forms). */
const EXTRA_FORMS = [
  'deoxysattack', 'deoxysdefense', 'deoxysspeed', 'wormadamsandy', 'wormadamtrash',
  'rotomheat', 'rotomwash', 'rotomfrost', 'rotomfan', 'rotommow', 'dialgaorigin', 'palkiaorigin', 'giratinaorigin', 'shayminsky',
  'tornadustherian', 'thundurustherian', 'landorustherian', 'enamorustherian', 'kyuremblack', 'kyuremwhite', 'hoopaunbound',
  'oricoriopompom', 'oricoriopau', 'oricoriosensu', 'lycanrocmidnight', 'lycanrocdusk', 'necrozmaduskmane', 'necrozmadawnwings',
  'zygarde10', 'urshifurapidstrike', 'calyrexice', 'calyrexshadow', 'ursalunabloodmoon',
  'ogerponwellspring', 'ogerponhearthflame', 'ogerponcornerstone',
];
const REGIONAL = /^(Alola|Galar|Hisui|Paldea)(-|$)/;
export const QUIZ_FORMS: string[] = [
  ...Dex.species.all().filter(s => s.num > 0 && s.num <= 1025 && !!s.forme && REGIONAL.test(s.forme) && s.baseSpecies !== 'Pikachu'
    && !s.battleOnly && !REGION_FORM_IDS.includes(s.id)).map(s => s.id),
  ...EXTRA_FORMS.filter(id => species(id).exists),
];
/** Every Pokemon that can be the answer (and every name that can be guessed). */
export const PEDIA_POOL: string[] = [...ORIGINAL_SPECIES, ...QUIZ_FORMS];
const POOL_SET = new Set(PEDIA_POOL);
export const inPool = (id: string) => POOL_SET.has(id);
/** The generation a candidate first appeared in (regional forms count as their base; Bloodmoon Ursaluna is Gen 9). */
export const genOf = (id: string) => (id === 'ursalunabloodmoon' ? 9 : specMeta(id).gen || species(id).gen);

// ---------- type chart and abilities ----------
/** The original games' abilities (this game's own replaced slots put back: guessing games use only the originals). */
export function origAbilities(id: string): string[] {
  const s = species(id);
  const slots: Record<string, string | undefined> = { ...s.abilities };
  const before = ABILITY_SLOTS_BEFORE[s.id];
  if (before) for (const [k, v] of Object.entries(before)) { if (v) slots[k] = v; else delete slots[k]; }
  return [...new Set(Object.values(slots).filter((a): a is string => !!a).map(toID))];
}
/** Plain type matchup: an attack of `atk` on a Pokemon of `types`. */
export function typeMult(atk: string, types: readonly string[]): number {
  if (!Dex.getImmunity(atk, types as string[])) return 0;
  return 2 ** Dex.getEffectiveness(atk, types as string[]);
}
/** Abilities that change how one attacking type lands (the 16 of 상성 스피드 퀴즈; 포케피디아 adds Wonder Guard). */
export const TYPE_ABILITIES: Record<string, (atk: string, m: number) => number> = {
  levitate: (t, m) => (t === 'Ground' ? 0 : m),
  eartheater: (t, m) => (t === 'Ground' ? 0 : m),
  waterabsorb: (t, m) => (t === 'Water' ? 0 : m),
  stormdrain: (t, m) => (t === 'Water' ? 0 : m),
  dryskin: (t, m) => (t === 'Water' ? 0 : t === 'Fire' ? m * 1.25 : m),
  voltabsorb: (t, m) => (t === 'Electric' ? 0 : m),
  lightningrod: (t, m) => (t === 'Electric' ? 0 : m),
  motordrive: (t, m) => (t === 'Electric' ? 0 : m),
  flashfire: (t, m) => (t === 'Fire' ? 0 : m),
  wellbakedbody: (t, m) => (t === 'Fire' ? 0 : m),
  sapsipper: (t, m) => (t === 'Grass' ? 0 : m),
  thickfat: (t, m) => (t === 'Fire' || t === 'Ice' ? m / 2 : m),
  heatproof: (t, m) => (t === 'Fire' ? m / 2 : m),
  waterbubble: (t, m) => (t === 'Fire' ? m / 2 : m),
  purifyingsalt: (t, m) => (t === 'Ghost' ? m / 2 : m),
  fluffy: (t, m) => (t === 'Fire' ? m * 2 : m),
};
const PEDIA_ABILITIES: Record<string, (atk: string, m: number) => number> = { ...TYPE_ABILITIES, wonderguard: (_t, m) => (m >= 2 ? m : 0) };
/** The chart's cells, best first. */
export const CELLS = [4, 2, 1, 0.5, 0.25, 0] as const;
/** Where an attacking type lands on the answer's chart: every ability it may have is tried; one cell = a solid icon, more =
 *  faint icons in each cell (a value the chart has no cell for, like Dry Skin's 1.25, counts as the plain one). */
export function chartCells(id: string, atk: string): { cells: number[]; varies: boolean } {
  const base = typeMult(atk, species(id).types);
  const vals = origAbilities(id).map(a => { const f = PEDIA_ABILITIES[a]; const v = f ? f(atk, base) : base; return (CELLS as readonly number[]).includes(v) ? v : base; });
  const cells = [...new Set(vals.length ? vals : [base])].sort((a, b) => b - a);
  return { cells, varies: cells.length > 1 };
}

// ---------- the other hints ----------
export type EvoMethod = '레벨업' | '도구' | '통신교환' | '친밀도' | '특수조건' | '도구 / 레벨업' | '기술 / 레벨업' | '분기';
/** How this Pokemon was reached from its previous stage. */
function methodOf(s: Species): EvoMethod {
  switch (s.evoType) {
    case undefined: return s.evoLevel ? '레벨업' : '특수조건';
    case 'useItem': return '도구';
    case 'trade': return '통신교환';
    case 'levelFriendship': return '친밀도';
    case 'levelHold': return '도구 / 레벨업';
    case 'levelMove': return '기술 / 레벨업';
    default: return '특수조건';
  }
}
const realEvo = (id: string) => { const t = species(id); return t.exists && t.isNonstandard !== 'CAP' && t.isNonstandard !== 'Custom' && !REGION_FORM_IDS.includes(t.id); };
/** 진화 전 (되기까지): how it evolved into this (null = it is where a line starts: ✕). */
export function evoBefore(id: string): EvoMethod | null {
  const s = species(id);
  return s.prevo ? methodOf(s) : null;
}
/** 진화 후 (진화 방식): how it evolves further (분기 = its next stages evolve by different ways; null = it doesn't: ✕). */
export function evoAfter(id: string): EvoMethod | null {
  const ms = [...new Set((species(id).evos ?? []).filter(realEvo).map(e => methodOf(species(e))))];
  return !ms.length ? null : ms.length > 1 ? '분기' : ms[0]!;
}
const COLOR_KO: Record<string, string> = { Black: '검정', Blue: '파랑', Brown: '갈색', Gray: '회색', Green: '초록', Pink: '분홍', Purple: '보라', Red: '빨강', White: '하양', Yellow: '노랑' };
const EGG_KO: Record<string, string> = {
  Monster: '괴수', 'Water 1': '수중1', 'Water 2': '수중2', 'Water 3': '수중3', Bug: '벌레', Flying: '비행', Field: '육상', Fairy: '요정',
  Grass: '식물', 'Human-Like': '인간형', Mineral: '광물', Amorphous: '부정형', Ditto: '메타몽', Dragon: '드래곤', Undiscovered: '미발견',
};
/** Growth rates by the data's number (PokeAPI ids). */
const GROWTH_KO: Record<number, string> = { 1: '느림', 2: '보통-빠름', 3: '빠름', 4: '보통-느림', 5: '변덕', 6: '변동' };
const num1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
export function genderText(id: string): { text: string; male: number | null } {
  const s = species(id);
  if (s.gender === 'N') return { text: '무성', male: null };
  if (s.gender === 'M') return { text: '100% 수컷', male: 100 };
  if (s.gender === 'F') return { text: '100% 암컷', male: 0 };
  const m = Math.round((s.genderRatio?.M ?? 0.5) * 1000) / 10;
  return m >= 100 ? { text: '100% 수컷', male: 100 } : m <= 0 ? { text: '100% 암컷', male: 0 } : { text: `수컷 ${m}%`, male: m };
}

// ---------- hints ----------
/** 0-17 = TYPES (attacking type on the chart), then these. 몸 형태 has no data here: 알 그룹 takes its place. */
export const HINT_EVO_BEFORE = 18, HINT_EVO_AFTER = 19;
export const DEX_HINTS = [
  { i: 20, label: '키' }, { i: 21, label: '몸무게' }, { i: 22, label: '포획률' }, { i: 23, label: '색깔' },
  { i: 24, label: '알 그룹' }, { i: 25, label: '성비' }, { i: 26, label: '경험치 타입' },
] as const;
export const HINT_COUNT = 27;
/** A Pokedex hint's value as shown. */
export function dexHint(id: string, i: number): string {
  const s = species(id);
  switch (i) {
    case 20: return `${num1(s.heightm)} m`;
    case 21: return `${num1(s.weightkg)} kg`;
    case 22: return String(specMeta(id).catchRate);
    case 23: return COLOR_KO[s.color] ?? s.color;
    case 24: return s.eggGroups.map(g => EGG_KO[g] ?? g).join(' · ');
    case 25: return genderText(id).text;
    case 26: return GROWTH_KO[specMeta(id).growth] ?? '보통-빠름';
    default: return '';
  }
}
/** An evolution hint's value ('✕' = none). */
export const evoHint = (id: string, i: number) => (i === HINT_EVO_BEFORE ? evoBefore(id) : evoAfter(id)) ?? '✕';

// ---------- a puzzle ----------
export interface PediaState {
  mode: 'daily' | 'free';
  /** The local day (`tp.ts` today()) of a daily. */
  day?: number;
  answer: string;
  /** Hints opened (0-26). */
  opened: number[];
  /** Wrong guesses, oldest first (the same name twice is listed twice). */
  wrong: string[];
  /** Guesses made, the right one included. */
  guesses: number;
  done?: 'solved' | 'gaveup';
  /** 자유: the generations it was drawn from (empty = all). */
  gens?: number[];
  /** TP paid when it was solved. */
  paid?: number;
  /** startPlay was counted for it. */
  counted?: boolean;
}
export const pediaScore = (s: PediaState) => s.opened.length + s.guesses;
/** A string's seed (FNV-1a). */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** The candidates of some generations (empty = all; none of them = all, like the site). */
export function poolOf(gens: readonly number[] = []): string[] {
  if (!gens.length) return PEDIA_POOL;
  const p = PEDIA_POOL.filter(id => gens.includes(genOf(id)));
  return p.length ? p : PEDIA_POOL;
}
/** The day's answer: the same on every device. */
export const dailyAnswer = (day: number) => new Rng(seedOf(`pokepedia:${day}`)).pick(PEDIA_POOL);
export function newPedia(mode: 'daily' | 'free', day: number, gens: number[] = [], r: () => number = Math.random): PediaState {
  if (mode === 'daily') return { mode, day, answer: dailyAnswer(day), opened: [], wrong: [], guesses: 0 };
  const pool = poolOf(gens);
  const all = pool === PEDIA_POOL;
  return { mode, answer: pool[Math.floor(r() * pool.length)]!, opened: [], wrong: [], guesses: 0, gens: all ? [] : gens.slice().sort((a, b) => a - b) };
}
/** Open a hint (once; an opened one adds nothing). */
export function openHint(s: PediaState, i: number): PediaState {
  if (s.done || s.opened.includes(i) || i < 0 || i >= HINT_COUNT) return s;
  return { ...s, opened: [...s.opened, i] };
}
/** A guess: 1 point either way; right = solved. */
export function guess(s: PediaState, id: string): PediaState {
  if (s.done) return s;
  if (id === s.answer) return { ...s, guesses: s.guesses + 1, done: 'solved' };
  return { ...s, guesses: s.guesses + 1, wrong: [...s.wrong, id] };
}
export const giveUp = (s: PediaState): PediaState => (s.done ? s : { ...s, done: 'gaveup' });

// ---------- grades and pay ----------
/** The ball grades both quiz games use (item ids; 울트라볼 = the Beast Ball's Korean name). */
export type BallGrade = 'masterball' | 'beastball' | 'ultraball' | 'greatball' | 'pokeball';
export const BALL_NAME: Record<BallGrade, string> = { masterball: '마스터볼', beastball: '울트라볼', ultraball: '하이퍼볼', greatball: '슈퍼볼', pokeball: '몬스터볼' };
/** 7 or less = 마스터볼, 11 = 울트라볼, 15 = 하이퍼볼, 20 = 슈퍼볼, more = 몬스터볼 (the bounds belong to the better grade). */
export const pediaGrade = (score: number): BallGrade => (score <= 7 ? 'masterball' : score <= 11 ? 'beastball' : score <= 15 ? 'ultraball' : score <= 20 ? 'greatball' : 'pokeball');
/** [points used, TP]; straight lines between them, so every hint and guess costs something. */
export const PEDIA_PAY = [[1, 600], [7, 480], [11, 380], [15, 290], [20, 200], [28, 120]] as const;
/** The daily pays half again as much. */
export const DAILY_BONUS = 1.5;
/** TP for a solved puzzle (a given-up one pays nothing). */
export const pediaPay = (s: PediaState) => (s.done !== 'solved' ? 0 : Math.round(scorePay(PEDIA_PAY, pediaScore(s)) * (s.mode === 'daily' ? DAILY_BONUS : 1)));

/** Time to the next local midnight (the next daily), '5시간 12분'. */
export function untilTomorrow(now = new Date()): string {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const m = Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
}

// ---------- name search ----------
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
/** A syllable's initial consonant (other characters as they are). */
export const choOf = (ch: string) => { const c = ch.charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 ? CHO[Math.floor((c - 0xac00) / 588)]! : ch; };
const isCho = (ch: string) => CHO.includes(ch);
export const squash = (s: string) => s.toLowerCase().replace(/[\s()\-.:'’]/g, '');
/** Where `q` matches `name` (a choseong in the query matches any syllable starting with it); -1 = nowhere. */
export function matchAt(name: string, q: string): number {
  const n = [...name], qs = [...q];
  for (let i = 0; i + qs.length <= n.length; i++) {
    let ok = true;
    for (let j = 0; j < qs.length && ok; j++) { const a = n[i + j]!, b = qs[j]!; ok = a === b || (isCho(b) && choOf(a) === b); }
    if (ok) return i;
  }
  return -1;
}
interface NameKey { id: string; ko: string; en: string }
const KEYS = new Map<string, NameKey>();
const keyOf = (id: string): NameKey => {
  let k = KEYS.get(id);
  if (!k) { k = { id, ko: squash(koSpecies(id)), en: toID(species(id).name) }; KEYS.set(id, k); }
  return k;
};
/** Names for the guess box: Korean (also by 초성, ㅍㅋㅊ) or English, those starting with the text first; at most `limit`. */
export function searchNames(query: string, pool: readonly string[] = PEDIA_POOL, limit = 12): string[] {
  const q = squash(query);
  if (!q) return [];
  const en = /^[a-z0-9]+$/.test(q) ? toID(q) : '';
  const hits: { id: string; rank: number; len: number }[] = [];
  for (const id of pool) {
    const k = keyOf(id);
    const a = matchAt(k.ko, q), b = en ? matchAt(k.en, en) : -1;
    const at = a < 0 ? b : b < 0 ? a : Math.min(a, b);
    if (at < 0) continue;
    hits.push({ id, rank: at === 0 ? 0 : 1, len: a === 0 ? k.ko.length : b === 0 ? k.en.length : 99 });
  }
  hits.sort((x, y) => x.rank - y.rank || x.len - y.len || species(x.id).num - species(y.id).num);
  return hits.slice(0, limit).map(h => h.id);
}
/** What Enter submits without a pick: a name typed exactly, or the only name starting with the text (else nothing). */
export function exactGuess(query: string, pool: readonly string[] = PEDIA_POOL): string | null {
  const q = squash(query);
  if (!q) return null;
  const en = /^[a-z0-9]+$/.test(q) ? toID(q) : '';
  const exact = pool.find(id => { const k = keyOf(id); return k.ko === q || (en && k.en === en); });
  if (exact) return exact;
  const pre = pool.filter(id => { const k = keyOf(id); return matchAt(k.ko, q) === 0 || (en && matchAt(k.en, en) === 0); });
  return pre.length === 1 ? pre[0]! : null;
}

// ---------- explanation ----------
export const POKEPEDIA_HOWTO: HowToSection[] = HOWTO.pokepedia;
