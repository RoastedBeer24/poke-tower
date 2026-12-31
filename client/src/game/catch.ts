// 야생 포획 (owner's call, 2026-12): the town's wild visitors (game/townLife.ts WILD) that are fully evolved, and the
// 전설급 ones, can be caught with a Pokemon GO style throw (ui/components/CatchGame.tsx). Outdoor balls (몬스터볼 / 슈퍼볼 /
// 하이퍼볼) are their own stock, `meta.catchBalls`: 몬스터볼 from the 도구 노점, all three from the smithy. A caught one goes
// straight into the box like a scout signing. Each visitor stays only a few turns (one throw = one turn, CATCH_TURNS by
// class); when they are used up it runs off and is gone from the outdoors for its window. It may also run off after a ball
// it broke out of. Shiny and 전설 · 환상급 ones never run off (staysPut). The roll is made and saved before the animation, so a reload never re-rolls. 2026-12 additions (owner's
// picks): moods (TEMPERS), Pokemon GO berries fed before a throw (CATCH_BERRIES, from the farm), and Scarlet / Violet sizes and 증표 on the caught Pokemon (scaleOf, markOf).
import { hasBoss } from './legend/list';
import type { Meta, Mon } from './types';
import { species, isLegendary, isParadox, evolutions } from './dex';
import { makeSet } from './facility/sets';
import { Rng } from './rng';
import { healMon, zeroStats } from './mon';
import { storageOf, deposit, boxFull } from './storage';
import { noteStat } from './stats';
import { iga } from './battle/josa';
import { isRoamId, roamerOfId, roamTire, roamThrow, roamCaught, ROAM_THROWS } from './roam';
import { poffinsOf, bestPoffin, usePoffin, poffinCatchMult } from './poffin';
import { WILD, slotOf, placeWeather, placeDexGifts, type WildPlace } from './townLife';
import { today } from './tp';
import { homeOf, haveGood, takeGood, stormOfDay, dayOf, type GoodId } from './home';
import { exploreTune, gainXp, EXPLORE_XP } from './skills';
import { mealMult } from './sandwich';
import { noteOwned } from './charm';
import { isNight } from './daylight';
import { isRare } from './passives';
import CAPTURE from '../data/catchrate.json';
import { cardOfCatch } from './games/tcg/caught';

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };

export type BallId = 'poke' | 'great' | 'ultra' | 'quick' | 'timer' | 'dusk' | 'net' | 'dive' | 'heavy' | 'moon';
export const BALL_IDS: BallId[] = ['poke', 'great', 'ultra', 'quick', 'timer', 'dusk', 'net', 'dive', 'heavy', 'moon'];
/** `mult` = the plain multiplier; the 조건부 볼 (owner's pick, 2026-12) work by their main-game rule instead (ballMult). */
export const CATCH_BALLS: Record<BallId, { name: string; mult: number; item: string; note?: string }> = {
  poke: { name: '몬스터볼', mult: 1, item: 'pokeball' },
  great: { name: '슈퍼볼', mult: 1.5, item: 'greatball' },
  ultra: { name: '하이퍼볼', mult: 2, item: 'ultraball' },
  quick: { name: '퀵볼', mult: 1, item: 'quickball', note: '처음 던질 때 아주 잘 잡힌다 (x5).' },
  timer: { name: '타이머볼', mult: 1, item: 'timerball', note: '던진 횟수가 많을수록 잘 잡힌다 (최대 x4).' },
  dusk: { name: '다크볼', mult: 1, item: 'duskball', note: '밤이나 동굴 · 유적에서 잘 잡힌다 (x3).' },
  net: { name: '네트볼', mult: 1, item: 'netball', note: '물 · 벌레 타입이 잘 잡힌다 (x3.5).' },
  dive: { name: '다이브볼', mult: 1, item: 'diveball', note: '해변 · 늪지 · 물가에서 잘 잡힌다 (x3.5).' },
  heavy: { name: '헤비볼', mult: 1, item: 'heavyball', note: '무거울수록 잘 잡히고 가벼우면 잘 안 잡힌다.' },
  moon: { name: '문볼', mult: 1, item: 'moonball', note: '달의돌로 진화하는 포켓몬이 잘 잡힌다 (x4).' },
};
/** The 도구 노점's price for one outdoor 몬스터볼, and for one 조건부 볼. */
export const BALL_PRICE = 100;   // 2026-12 economy pass (200: a common catch cost more balls than it paid)
export const SPECIAL_BALL_PRICE = 300;
export const SPECIAL_BALLS: BallId[] = ['quick', 'timer', 'dusk', 'net', 'dive', 'heavy', 'moon'];
/** Dark places where a 다크볼 works by day too. */
const DARK_PLACES = new Set(['asdal/underground', 'asdal/ruins', 'asdal/icecave', 'asdal/moonwood', 'asdal/trench', 'asdal/newmauville', 'asdal/crater_mid', 'asdal/crater_low']);
const WATER_PLACES = new Set(['asdal/beach', 'asdal/swamp', 'asdal/snowfield', 'asdal/island', 'asdal/seafloor', 'asdal/trench']);
/** It (or a Pokemon it evolved from) evolved with a Moon Stone. */
function moonLine(sp: string): boolean {
  for (let s = species(sp), i = 0; s?.exists && i < 4; s = species(s.prevo ?? ''), i++) {
    if (s.evoItem === 'Moon Stone') return true;
    if (!s.prevo) break;
  }
  return false;
}
/** A ball's multiplier for this visitor: `throwNo` = which throw this is (1 = the first). */
export function ballMult(ball: BallId, sp: string, place: string, at = Date.now(), throwNo = 1): number {
  const s = species(sp), types = s.types as string[];
  switch (ball) {
    case 'quick': return throwNo <= 1 ? 5 : 1;
    case 'timer': return Math.min(4, 1 + (throwNo - 1) * 0.75);
    case 'dusk': return isNight(new Date(at)) || DARK_PLACES.has(place) ? 3 : 1;
    case 'net': return types.includes('Water') || types.includes('Bug') ? 3.5 : 1;
    case 'dive': return WATER_PLACES.has(place) ? 3.5 : 1;
    case 'heavy': { const kg = s.weightkg ?? 0; return kg >= 300 ? 3 : kg >= 200 ? 2 : kg >= 100 ? 1 : 0.5; }
    case 'moon': return moonLine(sp) ? 4 : 1;
    default: return CATCH_BALLS[ball].mult;
  }
}
/** Turns (throws) a visitor stays for, by class; then it runs off (owner's call). */
export const CATCH_TURNS = { common: 5, rare: 4, elite: 3, legend: 3 } as const;
/** The most any visitor stays (old name). */
export const MAX_THROWS = CATCH_TURNS.common;

// 성격 행동 (Legends: Arceus style, owner's pick 1): each visitor's mood, the same on every device (seeded by its spot id).
// A sleeping one never moves and is easy to catch but wakes (calm) once a ball has held it; a timid one stays a turn less
// and runs off sooner; a curious one stays a turn more; a fierce one attacks (knocking balls away) but seldom runs.
// `every` = about how often (ms) it jumps or attacks in the catch window (0 = never), `attack` = the share of attacks.
export type Temper = 'calm' | 'sleepy' | 'timid' | 'curious' | 'fierce';
export interface TemperDef { name: string; line: string; w: number; chance: number; turns: number; flee: number; every: number; attack: number }
export const TEMPERS: Record<Temper, TemperDef> = {
  calm: { name: '평온', line: '', w: 50, chance: 1, turns: 0, flee: 1, every: 4600, attack: 0.35 },
  sleepy: { name: '졸음', line: '꾸벅꾸벅 졸고 있다. 지금이 기회다!', w: 15, chance: 1.4, turns: 0, flee: 0.6, every: 0, attack: 0 },
  timid: { name: '겁쟁이', line: '이쪽을 경계하며 금방이라도 달아날 것 같다.', w: 15, chance: 1, turns: -1, flee: 1.5, every: 2700, attack: 0.05 },
  curious: { name: '호기심', line: '호기심 가득한 눈으로 이쪽을 바라보고 있다.', w: 12, chance: 1.15, turns: 1, flee: 0.7, every: 5600, attack: 0.1 },
  fierce: { name: '사나움', line: '사납게 몸부림치며 이쪽을 노려보고 있다!', w: 8, chance: 0.85, turns: 0, flee: 0.5, every: 2800, attack: 0.8 },
};
const TEMPER_IDS = Object.keys(TEMPERS) as Temper[];
/** The visitor's mood as it was when it appeared (seeded by its spot id). */
export function temperOf(id: string): Temper {
  let r = (hash(`temper:${id}`) % 1000) / 1000 * TEMPER_IDS.reduce((a, t) => a + TEMPERS[t].w, 0);
  for (const t of TEMPER_IDS) { r -= TEMPERS[t].w; if (r < 0) return t; }
  return 'calm';
}
/** Its mood now: a sleeper that a ball has held is awake (calm). */
export const temperNow = (meta: Meta, id: string, _w?: number): Temper =>
  temperOf(id) === 'sleepy' && (triedNow(meta)?.woke ?? []).includes(id) ? 'calm' : temperOf(id);

// 열매 (Pokemon GO, owner's pick 2): fed before a throw, no turn spent; one at a time, used up when a ball holds the Pokemon
// (a miss keeps it). Farm berries from the bag or the shed.
export type CatchBerry = 'razz' | 'nanab' | 'pinap' | 'poffin';
export const CATCH_BERRY_IDS: CatchBerry[] = ['razz', 'nanab', 'pinap', 'poffin'];
export const CATCH_BERRIES: Record<CatchBerry, { good?: GoodId; name: string; note: string; line: string }> = {
  razz: { good: 'razzberry', name: '라즈열매', note: '다음 볼이 1.5배 잘 잡혀요.', line: '라즈열매를 맛있게 먹었다! 잡기 쉬워졌다.' },
  nanab: { good: 'nanabberry', name: '나나열매', note: '포켓몬이 진정해서 뛰거나 공격하는 일이 크게 줄어요.', line: '나나열매를 먹고 얌전해졌다!' },
  pinap: { good: 'pinapberry', name: '파인열매', note: '이번에 잡으면 탐험 경험치가 2배, 증표가 붙을 확률도 2배예요.', line: '파인열매를 먹었다! 잡으면 얻는 게 많아질 것 같다.' },
  // 포핀 (game/poffin.ts): the best one held; a bit of razz and a bit of nanab, stronger by its level
  poffin: { name: '포핀', note: '레벨이 높은 포핀부터 줘요. 조금 잘 잡히고(레벨에 따라 1.15~1.45배) 덜 날뛰어요.', line: '포핀을 받아 먹었다! 기분이 좋아 보인다.' },
};
export const RAZZ_MULT = 1.5;
/** A 나나열매 (a 포핀) makes the actions this many times rarer. */
export const NANAB_CALM = 3.5, POFFIN_CALM = 1.8;
export const fedBerry = (meta: Meta, id: string, _w?: number): CatchBerry | undefined => triedNow(meta)?.fed?.[id];
export const berryCount = (meta: Meta, b: CatchBerry) => (b === 'poffin' ? poffinsOf(meta).length : haveGood(homeOf(meta), CATCH_BERRIES[b].good!));
/** Feed a berry (no turn spent). Null = fed; else why not. */
export function feedBerry(meta: Meta, id: string, w: number, b: CatchBerry): string | null {
  if (wildDone(meta, id, w)) return '이미 어디론가 가 버렸다.';
  if (fedBerry(meta, id, w)) return '이미 열매를 먹고 있다. 볼을 던져 보자.';
  if (berryCount(meta, b) <= 0) return b === 'poffin' ? '포핀이 없다. 마이 하우스 부엌이나 X 메뉴의 「포핀 만들기」에서 만들어 보자.' : `${iga(CATCH_BERRIES[b].name)} 없다. 마이 하우스에서 길러 보자.`;
  // 탐험가 열매 아끼기: now and then the berry costs nothing
  const t = triedOf(meta, w, id);
  if (b === 'poffin') {   // the best poffin, eaten up; its level is kept for the odds
    const p = bestPoffin(meta)!;
    usePoffin(meta, p.id);
    t.pof = { ...(t.pof ?? {}), [id]: p.lv };
  } else if (Math.random() >= exploreTune(meta).berrySave) takeGood(homeOf(meta), CATCH_BERRIES[b].good!, 1);
  t.fed = { ...(t.fed ?? {}), [id]: b };
  return null;
}
/** How often it jumps or attacks now (ms between, 0 = never): its mood, its tier (a 전설급 is wilder) and a 나나열매. */
export function actsOf(meta: Meta, id: string, w: number, cls: CatchClass = 'common'): { every: number; attack: number } {
  const d = TEMPERS[temperNow(meta, id, w)], fb = fedBerry(meta, id, w);
  return { every: d.every * (cls === 'legend' ? 0.7 : cls === 'elite' ? 0.85 : 1) * (fb === 'nanab' ? NANAB_CALM : fb === 'poffin' ? POFFIN_CALM : 1), attack: d.attack };
}

// A catch pays no TP (owner's call, 2026-12: the Pokemon is the reward). The 크기 / 증표 the caught one carries (Scarlet / Violet, owner's pick 5).
/** Size names by scale (0-255, Scarlet / Violet). */
export function sizeKo(scale: number): string {
  return scale <= 0 ? 'XXS' : scale <= 30 ? 'XS' : scale <= 60 ? 'S' : scale <= 195 ? 'M' : scale <= 225 ? 'L' : scale < 255 ? 'XL' : 'XXL';
}
// Official Korean names from the games' own text (Sword / Shield, Scarlet / Violet; PKHeX's text_Ribbons_ko dump).
export { MARKS, markTitle, titledName } from './marks';
/** The mark a catch gets (or none): a 우두머리 always its own, then its size, rare / uncommon, the place's weather and the time of day. */
export function markOf(scale: number, place: WildPlace, at: number, r: () => number, mult = 1, alpha = false): string | undefined {
  if (alpha) return 'alpha';
  if (scale <= 0) return 'mini';
  if (scale >= 255) return 'jumbo';
  if (r() < 0.001 * mult) return 'rare';
  if (r() < 0.02 * mult) return 'uncommon';
  const weather = placeWeather(place, at);
  if (weather && r() < 0.12 * mult) {
    if (weather === 'snow') return place === 'asdal/snowfield' ? 'blizzard' : 'snow';
    if (weather === 'sand') return 'sand';
    if (weather === 'fog') return 'misty';
    if (weather === 'heat') return 'dry';
    if (weather === 'rain') return stormOfDay(dayOf(at)) ? 'storm' : 'rain';
  }
  if (place !== 'asdal/underground' && place !== 'asdal/ruins' && r() < 0.1 * mult) {
    const sl = slotOf(new Date(at).getHours());
    return sl === 'dawn' ? 'dawn' : sl === 'day' ? 'lunch' : sl === 'evening' ? 'dusk' : sl === 'night' || sl === 'late' ? 'night' : undefined;
  }
  return undefined;
}
/** Its size (seeded by the spot id like the rest of it): two rolls added (most are M), 1% the smallest, 1% the biggest. */
/** Scarlet / Violet's height scale: 0-255 moves the height between 80% and 120% of the Pokedex height (cm). */
export const heightCm = (sp: string, scale: number) => Math.max(1, Math.round(species(sp).heightm * 100 * (0.8 + (0.4 * Math.max(0, Math.min(255, scale))) / 255)));
/** 무게 기록 (owner's pick 13): an individual's weight in tenths of a kg. A bigger one is heavier (the height scale
 *  squared), and each individual has its own build on top (seeded by its uid, x0.85-1.15), so the heaviest of a kind
 *  isn't always the biggest. */
export function weightTenths(sp: string, scale: number, uid: string): number {
  const h = 0.8 + (0.4 * Math.max(0, Math.min(255, scale))) / 255;
  const build = 0.85 + 0.3 * new Rng(hash(`wt:${uid}`)).next();
  return Math.max(1, Math.round((species(sp).weightkg ?? 1) * 10 * h * h * build));
}
export const kgText = (tenths: number) => `${(tenths / 10).toFixed(1)}kg`;
export type SizeRecord = 'big' | 'small' | 'heavy' | 'light';
/** 포획 크기 기록판 (owner's pick 8) + 무게 (pick 13): the biggest / smallest and heaviest / lightest of a kind caught.
 *  Says which records a catch broke (only once a kind has been caught before: a first catch breaks nothing). */
export function noteSize(meta: Meta, sp: string, scale: number, wt?: number): { big: boolean; small: boolean; heavy: boolean; light: boolean } {
  const e = meta.sightings?.[sp];
  if (!e) return { big: false, small: false, heavy: false, light: false };
  const big = e.big === undefined || scale > e.big, small = e.small === undefined || scale < e.small;
  if (big) e.big = scale;
  if (small) e.small = scale;
  let heavy = false, light = false;
  if (wt !== undefined) {
    heavy = e.heavy === undefined || wt > e.heavy; light = e.light === undefined || wt < e.light;
    if (heavy) e.heavy = wt;
    if (light) e.light = wt;
  }
  const again = e.c !== undefined && e.c > 1;
  return { big: big && again, small: small && again, heavy: heavy && again, light: light && again };
}
/** Old saves: the box's and the ranch's wild catches fill the size records (idempotent: max / min). */
export function backfillSizes(meta: Meta) {
  const st = meta.storage;
  if (!st || !meta.sightings) return;
  for (const m of [...(st.mons ?? []), ...(st.ranch ?? [])]) {
    if (m.scale === undefined || !/포획$/.test(m.rec?.from ?? '')) continue;
    const e = meta.sightings[m.species];
    if (!e?.c) continue;
    if (e.big === undefined || m.scale > e.big) e.big = m.scale;
    if (e.small === undefined || m.scale < e.small) e.small = m.scale;
    const wt = weightTenths(m.species, m.scale, m.uid);
    if (e.heavy === undefined || wt > e.heavy) e.heavy = wt;
    if (e.light === undefined || wt < e.light) e.light = wt;
  }
}
export function scaleOf(id: string): number {
  const rng = new Rng(hash(`scale:${id}`));
  const x = rng.next();
  if (x < 0.01) return 0;
  if (x > 0.99) return 255;
  return Math.max(1, Math.min(254, Math.floor(rng.next() * 128) + Math.floor(rng.next() * 128)));
}

// 우두머리 포켓몬 (Legends: Arceus, owner's pick 4): now and then a catchable visitor is a 우두머리: drawn bigger with a red
// glow, it must be beaten in battle first (three box Pokemon against it at Lv.ALPHA_LEVEL), then it can be caught, a little
// easier for being worn out. A caught one keeps the flag (`Mon.alpha`), is the biggest size and always wears 우두머리의증표.
export const ALPHA_RATE = 0.08;
export const ALPHA_LEVEL = 68;
export const ALPHA_CHANCE = 1.25;
/** This visitor is a 우두머리 (seeded by its spot id; only catchable, non-legendary ones). */
export const isAlpha = (id: string, sp: string, _place: WildPlace, mult = 1) =>
  canCatch(sp) && hash(`alpha:${id}`) % 1000 < ALPHA_RATE * mult * 1000;
/** A 우두머리 beaten in battle this window (it can be caught now). */
export const alphaBeaten = (meta: Meta, id: string, _w?: number) => (triedNow(meta)?.beat ?? []).includes(id);
export function beatAlpha(meta: Meta, id: string, w: number) { const t = triedOf(meta, w, id); if (!(t.beat ?? []).includes(id)) t.beat = [...(t.beat ?? []), id]; }

export type Throw = 'miss' | 'hit' | 'nice' | 'great' | 'excellent';
export const THROW_MULT: Record<Throw, number> = { miss: 0, hit: 1, nice: 1.3, great: 1.6, excellent: 2 };
export const THROW_KO: Record<Throw, string> = { miss: '빗나감', hit: '명중', nice: 'Nice!', great: 'Great!', excellent: 'Excellent!' };
/** Pokemon GO's own curveball bonus (2026-12 catch remake; the base rates went down so that catches stay as likely). */
export const CURVE_MULT = 1.7;

export const ballsOf = (meta: Meta) => (meta.catchBalls ??= {});
export const ballCount = (meta: Meta, b: BallId) => meta.catchBalls?.[b] ?? 0;
export function addBalls(meta: Meta, b: BallId, n: number) { const s = ballsOf(meta); s[b] = (s[b] ?? 0) + n; }

/** Fully evolved (or no evolution at all), or 전설급 (one met in a boss fight: Poipole too); any shiny one too (owner's call: it comes evolved, catchForms). */
export const canCatch = (sp: string, shiny = false) => shiny || isLegendary(sp) || hasBoss(sp) || !species(sp).evos?.length;
/** An unevolved (non-legendary) visitor: caught, it comes as one of its final forms. */
export const evolvesOnCatch = (sp: string) => !isLegendary(sp) && !hasBoss(sp) && evolutions(sp).length > 0;
/** The final forms an unevolved one can come as (original forms only: no 포모나 forms), or itself. */
export function catchForms(sp: string): string[] {
  const out: string[] = [];
  const walk = (id: string, d: number) => {
    const ev = d < 3 ? evolutions(id).map(e => e.to).filter(t => !t.endsWith('pomona') && !species(t).battleOnly) : [];
    if (!ev.length) { if (!out.includes(id)) out.push(id); return; }
    for (const t of ev) walk(t, d + 1);
  };
  walk(sp, 0);
  return out;
}
/** Settle an open choice of form (an unevolved shiny caught with several final forms): the box Pokemon becomes `into`,
 *  keeping who it is (shiny, size, 증표, 우두머리, records). Seeded by its uid, so devices agree. */
export function pickCatchForm(meta: Meta, uid: string, into: string): boolean {
  const m = storageOf(meta).mons.find(x => x.uid === uid);
  if (!m?.evoPick?.includes(into)) return false;
  if (into !== m.species) {
    const rng = new Rng(hash(`catchevo:${uid}:${into}`));
    const n = makeSet(rng, into, 50);
    const h = species(into).abilities.H;
    if (h && rng.next() < 0.1) n.ability = h;
    const keep = { uid: m.uid, shiny: m.shiny, scale: m.scale, alpha: m.alpha, wmark: m.wmark, rec: m.rec, diary: m.diary };
    for (const k of Object.keys(m)) delete (m as unknown as Record<string, unknown>)[k];
    Object.assign(m, n, keep, { item: undefined });
    // as it came to the box: no stat points yet, its moves known
    m.evs = zeroStats(); m.sp = {}; m.spBought = 0;
    m.learned = m.moves.map(x => x.id);
    healMon(m);
  }
  delete m.evoPick;
  noteOwned(meta, m);
  return true;
}
/** Box Pokemon with a form still to choose. */
export const pendingForms = (meta: Meta) => (meta.storage?.mons ?? []).filter(m => m.evoPick?.length);
const defOf = (sp: string, place: WildPlace) => WILD.find(w => w.sp === sp && w.where.includes(place)) ?? WILD.find(w => w.sp === sp);
export type CatchClass = 'common' | 'rare' | 'elite' | 'legend';
/** 'elite' = 600족 lines, Ultra Beasts, Paradox Pokemon, rare forms (passives.ts isRare): rarer and harder than any rare one. */
export function catchClass(sp: string, place: WildPlace): CatchClass {
  const d = defOf(sp, place);
  return isParadox(sp) ? 'elite' : d?.legend || isLegendary(sp) ? 'legend' : isRare(sp) ? 'elite' : d?.rare ? 'rare' : 'common';
}
/** The main games' capture rate (3-255) by National Dex number (PokeAPI's pokemon_species.csv → src/data/catchrate.json). */
export const captureRate = (sp: string) => (CAPTURE as Record<string, number>)[String(species(sp).num)] ?? 45;
/** Each tier on top of the species' own rate (2026-12, owner's call: a rare one is already harder, a 600족 much harder). */
export const CLASS_MULT: Record<CatchClass, number> = { common: 1, rare: 0.7, elite: 0.3, legend: 1 };
/** A species' base chance a ball holds it with a plain hit: 0.41 x (rate / 255)^0.6 (rate 255 = 41%, 190 = 34%, 120 = 26%,
 *  75 = 20%, 45 = 14%, 3 = 2.9%), x its tier; a legend at most 3.3%. (0.5 until the 2026-12 catch remake: the Pokemon stands
 *  still now and a curveball pays 1.7x, so an encounter is as likely to end in a catch as before: tests/catchRates.test.ts.) */
export function baseRate(sp: string, cls: CatchClass): number {
  const b = 0.41 * Math.pow(captureRate(sp) / 255, 0.6) * CLASS_MULT[cls];
  return cls === 'legend' ? Math.min(0.033, b) : b;
}
/** A tier's typical base chance (no species given: tests, old callers). */
export const BASE_RATE: Record<CatchClass, number> = { common: 0.145, rare: 0.1, elite: 0.043, legend: 0.029 };
export const FLEE_RATE: Record<CatchClass, number> = { common: 0.1, rare: 0.2, elite: 0.25, legend: 0.22 };
const CAP: Record<CatchClass, number> = { common: 0.95, rare: 0.75, elite: 0.35, legend: 0.3 };

/** Where the ball landed: `dist` = from the centre over the outer circle's radius, `ring` = the coloured ring's radius now (0-1). */
/** Pokemon GO's throw bonus (2026-12 check): landing inside the coloured ring counts by the ring's size then, Nice up to
 *  the full circle, Great below 70%, Excellent below 30%; `RING_TOL` = the ball's own size (its edge on the line counts). */
export const RING_TOL = 0.08, GREAT_AT = 0.7, EXCELLENT_AT = 0.3;
export function throwOf(dist: number, ring: number): Throw {
  if (dist > 1 + RING_TOL) return 'miss';
  if (dist > ring + RING_TOL) return 'hit';
  return ring < EXCELLENT_AT ? 'excellent' : ring < GREAT_AT ? 'great' : 'nice';
}
/** `extra` = the mood and a 라즈열매 multiplied in (1 = none). */
export function catchChance(cls: CatchClass, ball: BallId, t: Throw, curve: boolean, extra = 1, bm = CATCH_BALLS[ball].mult, sp?: string): number {
  if (t === 'miss') return 0;
  return Math.min(CAP[cls], (sp ? baseRate(sp, cls) : BASE_RATE[cls]) * bm * THROW_MULT[t] * (curve ? CURVE_MULT : 1) * extra);
}
/** The mood and berry part of the chance for this visitor now. */
export function chanceExtra(meta: Meta, id: string, w: number, cls?: CatchClass, curve = false, sp?: string): number {
  const k = exploreTune(meta), alpha = alphaBeaten(meta, id, w);
  const snapped = sp && meta.sightings?.[sp]?.w === w ? k.photoCatch : 1;   // 관찰 일지: photographed while it is here
  return TEMPERS[temperNow(meta, id, w)].chance * (fedBerry(meta, id, w) === 'razz' ? RAZZ_MULT : fedBerry(meta, id, w) === 'poffin' ? poffinCatchMult(triedNow(meta)?.pof?.[id] ?? 0) : 1) * (alpha ? ALPHA_CHANCE * k.alphaChance : 1)
    * k.chance * (cls === 'legend' ? k.legend : 1) * (curve ? k.curve / CURVE_MULT : 1) * mealMult(meta, 'catch') * (isRoamId(id) ? roamTire(meta, roamerOfId(id)) : 1) * snapped;
}

/** The Pokemon this visitor is: the same set on every device (seeded by the spot id). */
export function wildMon(id: string, sp: string, shiny: boolean, alpha = false): Mon {
  const rng = new Rng(hash(`catch:${id}`));
  const m = makeSet(rng, sp, 50);
  const h = species(sp).abilities.H;
  if (h && rng.next() < 0.1) m.ability = h;
  if (shiny) m.shiny = true;
  m.item = undefined;
  m.uid = `wild-${hash(id).toString(36)}`;
  m.scale = alpha ? 255 : scaleOf(id);
  m.rec = { ...m.rec, from: alpha ? '우두머리 포획' : '야생 포획' };
  if (alpha) m.alpha = true;
  return m;
}

/** The tries on visitors: throws per visitor, the gone ones, the woken sleepers, the berry each is eating, the beaten
 *  우두머리. Visitor ids are unique (game/townLife.ts wildNow: place, slot and segment), so entries are kept by id; `ws` = the
 *  minute each visitor came (its `w`), and ones older than TRIED_KEEP minutes are dropped. `v` 2 = this shape (older saves'
 *  per-window copy is cleared). */
export interface TriedSave { v?: number; w?: number; n?: Record<string, number>; done?: string[]; woke?: string[]; fed?: Record<string, CatchBerry>; pof?: Record<string, number>; beat?: string[]; ws?: Record<string, number> }
export const TRIED_KEEP = 24 * 60;
const triedNow = (meta: Meta): TriedSave | undefined => (meta.wildTried?.v === 2 ? meta.wildTried : undefined);
const triedOf = (meta: Meta, w: number, id: string): TriedSave => {
  let t = meta.wildTried;
  if (!t || t.v !== 2) t = meta.wildTried = { v: 2, w, n: {}, done: [], woke: [], fed: {}, beat: [], ws: {} };
  t.n ??= {}; t.done ??= []; t.ws ??= {};
  t.w = Math.max(t.w ?? 0, w);
  t.ws[id] = Math.max(t.ws[id] ?? 0, w);
  const old = new Set(Object.keys(t.ws).filter(k => t!.ws![k]! < t!.w! - TRIED_KEEP));
  if (old.size) {
    const keep = (k: string) => !old.has(k);
    const pick = <T,>(r?: Record<string, T>) => r && Object.fromEntries(Object.entries(r).filter(([k]) => keep(k)));
    t.ws = pick(t.ws); t.n = pick(t.n); t.fed = pick(t.fed);
    t.done = t.done.filter(keep); t.woke = (t.woke ?? []).filter(keep); t.beat = (t.beat ?? []).filter(keep);
  }
  return t;
};
/** This visitor is gone for this player (caught, ran off, or out of throws). */
export const wildDone = (meta: Meta, id: string, _w?: number) => (triedNow(meta)?.done ?? []).includes(id);
/** Throws made at this visitor so far. */
export const throwsMade = (meta: Meta, id: string) => triedNow(meta)?.n?.[id] ?? 0;
/** A shiny 우두머리 or a 전설 · 환상급 우두머리, once beaten, is all but sure to be caught (owner's call, 2026-12: meeting
 *  one is already rare enough). */
export const ALPHA_SURE = 0.97;
export const alphaSure = (sp: string, place: WildPlace, shiny: boolean, alpha: boolean) => alpha && (shiny || catchClass(sp, place) === 'legend');
/** Shiny and 전설 · 환상급 visitors never run off (owner's call, 2026-12: losing one is only frustrating): no break-out
 *  flight and no turn limit; a roamer still moves on at the end of its stop. */
export const staysPut = (sp: string, place: WildPlace, shiny = false) => shiny || catchClass(sp, place) === 'legend';
/** Turns it stays: its class, one less if timid, one more if curious (given its spot id). */
export const turnsOf = (sp: string, place: WildPlace, id?: string) => id && isRoamId(id) ? ROAM_THROWS : Math.max(1, CATCH_TURNS[catchClass(sp, place)] + (id ? TEMPERS[temperOf(id)].turns : 0));
/** Turns this visitor has left (sp / place give its class; without them the most any visitor has). */
export const throwsLeft = (meta: Meta, id: string, _w: number, sp?: string, place?: WildPlace, alpha = false, shiny = false) =>
  sp && place && staysPut(sp, place, shiny) ? Infinity : Math.max(0, (sp && place ? turnsOf(sp, place, id) + extraTurns(meta, alpha) : MAX_THROWS) - throwsMade(meta, id));
/** 탐험가 turns on top of a visitor's own: 끈질긴 추적, and 우두머리 사냥꾼 against a 우두머리. */
export const extraTurns = (meta: Meta, alpha = false) => { const k = exploreTune(meta); return k.turns + (alpha ? k.alphaTurns : 0); };
export function catchBlock(meta: Meta, id: string, w: number, alpha = false, sp = ''): string | null {
  if (wildDone(meta, id, w)) return '이미 어디론가 가 버렸다.';
  if (alpha && !alphaBeaten(meta, id, w)) return '우두머리는 배틀에서 먼저 이겨야 잡을 수 있다.';
  if (!alpha && hasBoss(sp) && !alphaBeaten(meta, id, w)) return '보스전에서 먼저 이겨야 잡을 수 있다.';
  if (boxFull(storageOf(meta))) return '박스가 가득 찼다. 박스에서 목장으로 보내 자리를 만든 뒤에 잡자.';
  if (!BALL_IDS.some(b => ballCount(meta, b) > 0)) return '야외용 볼이 없다. 도구 노점에서 몬스터볼을 사거나 대장간에서 만들자.';
  return null;
}

export type ThrowResult = { kind: 'miss' | 'broke' | 'fled' | 'caught' | 'out'; shakes: number; chance: number; mon?: Mon; first?: boolean; /** a 포모나 form: its card for the card battle came with it */ card?: boolean; woke?: boolean; lvUp?: number; /** 포획 크기 기록판: a new biggest / smallest of its kind */ record?: 'big' | 'small'; weightRecord?: 'heavy' | 'light' };
/** One throw, decided and saved at once. `roll` = a 0-1 random number (the shakes come from it too). */
export function throwBall(meta: Meta, o: { id: string; sp: string; shiny: boolean; place: WildPlace; w: number; ball: BallId; t: Throw; curve: boolean; alpha?: boolean }, roll = Math.random(), flee = Math.random(), at = Date.now(), mr: () => number = Math.random): ThrowResult | null {
  if (catchBlock(meta, o.id, o.w, o.alpha, o.sp) || ballCount(meta, o.ball) <= 0) return null;
  const tr = triedOf(meta, o.w, o.id);
  if (mr() >= exploreTune(meta).ballSave) ballsOf(meta)[o.ball] = ballCount(meta, o.ball) - 1;   // 탐험가 볼 회수
  noteStat(meta, 'ballThrow');
  const used = (tr.n![o.id] = (tr.n![o.id] ?? 0) + 1);
  const roam = isRoamId(o.id);
  const cls = catchClass(o.sp, o.place);
  const mood = temperNow(meta, o.id, o.w);
  const berry = fedBerry(meta, o.id, o.w);
  const k = exploreTune(meta);
  const chance0 = catchChance(cls, o.ball, o.t, o.curve, chanceExtra(meta, o.id, o.w, cls, o.curve, o.sp), ballMult(o.ball, o.sp, o.place, at, used), o.sp);
  const chance = o.t !== 'miss' && (alphaSure(o.sp, o.place, o.shiny, !!o.alpha) || hasBoss(o.sp)) ? ALPHA_SURE : chance0;
  if (roam) roamThrow(meta, roamerOfId(o.id));   // it tires (counted after this throw's odds)
  const stays = staysPut(o.sp, o.place, o.shiny);
  const left = stays || used < turnsOf(o.sp, o.place, o.id) + extraTurns(meta, !!o.alpha);
  const end = (kind: ThrowResult['kind'], shakes: number): ThrowResult => { if (kind !== 'broke' && kind !== 'miss') tr.done = [...(tr.done ?? []), o.id]; return { kind, shakes, chance }; };
  if (o.t === 'miss') return left ? end('miss', 0) : end('out', 0);
  // the ball held it: the berry is eaten up, a sleeper wakes
  if (berry && tr.fed) { const f = { ...tr.fed }; delete f[o.id]; tr.fed = f; }
  const woke = mood === 'sleepy';
  if (woke) tr.woke = [...(tr.woke ?? []), o.id];
  if (roll < chance) {
    const forms = evolvesOnCatch(o.sp) ? catchForms(o.sp) : [o.sp];
    const mon = wildMon(o.id, forms[0]!, o.shiny, o.alpha);
    if (forms.length > 1) mon.evoPick = forms;
    // 숨은 재능: a better chance of its hidden ability (seeded by the spot, so every device agrees)
    const ha = species(mon.species).abilities.H;
    if (ha && mon.ability !== ha && k.hidden && new Rng(hash(`ha:${o.id}`)).next() < k.hidden) mon.ability = ha;
    const mark = markOf(mon.scale ?? 128, o.place, at, mr, k.marks * (berry === 'pinap' ? 2 : 1), !!o.alpha);
    if (mark) mon.wmark = mark;
    // already in the box (the same visitor caught on another device, merged): nothing more is counted
    if (!deposit(meta, [mon])) return { ...end('caught', 3), mon, first: false };
    const s = (meta.sightings ??= {});
    const e = s[o.sp];
    const first = !(e?.c);
    if (e) e.c = (e.c ?? 0) + 1;
    else { s[o.sp] = { n: 1, d: today(), w: o.w, c: 1, ...(o.shiny ? { shiny: true } : {}) }; placeDexGifts(meta); }
    const rec = noteSize(meta, o.sp, mon.scale ?? 128, weightTenths(o.sp, mon.scale ?? 128, mon.uid));
    noteStat(meta, 'catch');
    if (o.shiny) noteStat(meta, 'catchShiny');
    if (cls === 'legend') noteStat(meta, 'catchLegend');
    if (o.alpha) noteStat(meta, 'catchAlpha');
    const card = cardOfCatch(meta, mon.species);
    if (roam) { roamCaught(meta, roamerOfId(o.id)); noteStat(meta, 'catchRoam'); }
    const lvUp = gainXp(meta, 'explorer', (EXPLORE_XP[cls === 'common' ? 'catch' : cls === 'elite' ? 'legend' : cls] + (o.alpha ? EXPLORE_XP.alpha : 0)) * (berry === 'pinap' ? 2 : 1));
    return { ...end('caught', 3), mon, first, ...(card ? { card } : {}), ...(rec.big || rec.small ? { record: rec.big ? 'big' as const : 'small' as const } : {}), ...(rec.heavy || rec.light ? { weightRecord: rec.heavy ? 'heavy' as const : 'light' as const } : {}), ...(lvUp ? { lvUp } : {}) };
  }
  // How close it came: the fewer of the four checks it passed, the sooner it broke out.
  const miss = (roll - chance) / Math.max(0.01, 1 - chance);
  const shakes = miss < 0.4 ? 2 : miss < 0.75 ? 1 : 0;
  if (!roam && !stays && flee < FLEE_RATE[cls] * TEMPERS[mood].flee * k.flee) return end('fled', shakes);   // a roamer runs off only when its throws are used
  return { ...(left ? end('broke', shakes) : end('out', shakes)), woke };
}
