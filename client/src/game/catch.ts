// 야생 포획 (owner's call, 2026-12): the town's wild visitors (game/townLife.ts WILD) that are fully evolved, and the
// 전설급 ones, can be caught with a Pokemon GO style throw (ui/components/CatchGame.tsx). Outdoor balls (몬스터볼 / 슈퍼볼 /
// 하이퍼볼) are their own stock, `meta.catchBalls`: 몬스터볼 from the 도구 노점, all three from the smithy. A caught one goes
// straight into the box like a scout signing. Each visitor stays only a few turns (one throw = one turn, CATCH_TURNS by
// class); when they are used up it runs off and is gone from the outdoors for its window. It may also run off after a ball
// it broke out of. The roll is made and saved before the animation, so a reload never re-rolls.
import type { Meta, Mon } from './types';
import { species, isLegendary } from './dex';
import { makeSet } from './facility/sets';
import { Rng } from './rng';
import { storageOf, deposit, boxFull } from './storage';
import { noteStat } from './stats';
import { WILD, type WildPlace } from './townLife';

const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };

export type BallId = 'poke' | 'great' | 'ultra';
export const BALL_IDS: BallId[] = ['poke', 'great', 'ultra'];
export const CATCH_BALLS: Record<BallId, { name: string; mult: number; item: string }> = {
  poke: { name: '몬스터볼', mult: 1, item: 'pokeball' },
  great: { name: '슈퍼볼', mult: 1.5, item: 'greatball' },
  ultra: { name: '하이퍼볼', mult: 2, item: 'ultraball' },
};
/** The 도구 노점's price for one outdoor 몬스터볼. */
export const BALL_PRICE = 200;
/** Turns (throws) a visitor stays for, by class; then it runs off (owner's call). */
export const CATCH_TURNS = { common: 5, rare: 4, legend: 3 } as const;
/** The most any visitor stays (old name). */
export const MAX_THROWS = CATCH_TURNS.common;

export type Throw = 'miss' | 'hit' | 'nice' | 'great' | 'excellent';
export const THROW_MULT: Record<Throw, number> = { miss: 0, hit: 1, nice: 1.3, great: 1.6, excellent: 2 };
export const THROW_KO: Record<Throw, string> = { miss: '빗나감', hit: '명중', nice: 'Nice!', great: 'Great!', excellent: 'Excellent!' };
export const CURVE_MULT = 1.2;
/** A curveball's hit circle is this much smaller (harder to land). */
export const CURVE_AIM = 0.8;

export const ballsOf = (meta: Meta) => (meta.catchBalls ??= {});
export const ballCount = (meta: Meta, b: BallId) => meta.catchBalls?.[b] ?? 0;
export function addBalls(meta: Meta, b: BallId, n: number) { const s = ballsOf(meta); s[b] = (s[b] ?? 0) + n; }

/** Fully evolved (or no evolution at all), or 전설급. */
export const canCatch = (sp: string) => isLegendary(sp) || !species(sp).evos?.length;
const defOf = (sp: string, place: WildPlace) => WILD.find(w => w.sp === sp && w.where.includes(place)) ?? WILD.find(w => w.sp === sp);
export type CatchClass = 'common' | 'rare' | 'legend';
export function catchClass(sp: string, place: WildPlace): CatchClass {
  const d = defOf(sp, place);
  return d?.legend || isLegendary(sp) ? 'legend' : d?.rare ? 'rare' : 'common';
}
export const BASE_RATE: Record<CatchClass, number> = { common: 0.3, rare: 0.15, legend: 0.03 };
export const FLEE_RATE: Record<CatchClass, number> = { common: 0.15, rare: 0.25, legend: 0.4 };
const CAP: Record<CatchClass, number> = { common: 0.95, rare: 0.8, legend: 0.35 };

/** Where the ball landed: `dist` = from the centre over the outer circle's radius, `ring` = the coloured ring's radius now (0-1). */
export function throwOf(dist: number, ring: number, curve = false): Throw {
  const lim = curve ? CURVE_AIM : 1;
  if (dist > lim) return 'miss';
  if (dist > ring * lim) return 'hit';
  return ring < 0.15 ? 'excellent' : ring < 0.4 ? 'great' : ring < 0.7 ? 'nice' : 'hit';
}
export function catchChance(cls: CatchClass, ball: BallId, t: Throw, curve: boolean): number {
  if (t === 'miss') return 0;
  return Math.min(CAP[cls], BASE_RATE[cls] * CATCH_BALLS[ball].mult * THROW_MULT[t] * (curve ? CURVE_MULT : 1));
}

/** The Pokemon this visitor is: the same set on every device (seeded by the spot id). */
export function wildMon(id: string, sp: string, shiny: boolean): Mon {
  const rng = new Rng(hash(`catch:${id}`));
  const m = makeSet(rng, sp, 50);
  const h = species(sp).abilities.H;
  if (h && rng.next() < 0.1) m.ability = h;
  if (shiny) m.shiny = true;
  m.item = undefined;
  m.uid = `wild-${hash(id).toString(36)}`;
  m.rec = { ...m.rec, from: '야생 포획' };
  return m;
}

export interface TriedSave { w?: number; n?: Record<string, number>; done?: string[] }
const triedOf = (meta: Meta, w: number): TriedSave => {
  const t = (meta.wildTried ??= {});
  if ((t.w ?? -1) < w) { t.w = w; t.n = {}; t.done = []; }
  return t;
};
/** This visitor is gone for this player (caught, ran off, or out of throws). */
export const wildDone = (meta: Meta, id: string, w: number) => (meta.wildTried?.w === w && (meta.wildTried.done ?? []).includes(id));
export const turnsOf = (sp: string, place: WildPlace) => CATCH_TURNS[catchClass(sp, place)];
/** Turns this visitor has left (sp / place give its class; without them the most any visitor has). */
export const throwsLeft = (meta: Meta, id: string, w: number, sp?: string, place?: WildPlace) =>
  Math.max(0, (sp && place ? turnsOf(sp, place) : MAX_THROWS) - (meta.wildTried?.w === w ? meta.wildTried.n?.[id] ?? 0 : 0));
export function catchBlock(meta: Meta, id: string, w: number): string | null {
  if (wildDone(meta, id, w)) return '이미 어디론가 가 버렸다.';
  if (boxFull(storageOf(meta))) return '박스가 가득 찼다. 박스에서 목장으로 보내 자리를 만든 뒤에 잡자.';
  if (!BALL_IDS.some(b => ballCount(meta, b) > 0)) return '야외용 볼이 없다. 도구 노점에서 몬스터볼을 사거나 대장간에서 만들자.';
  return null;
}

export type ThrowResult = { kind: 'miss' | 'broke' | 'fled' | 'caught' | 'out'; shakes: number; chance: number; mon?: Mon };
/** One throw, decided and saved at once. `roll` = a 0-1 random number (the shakes come from it too). */
export function throwBall(meta: Meta, o: { id: string; sp: string; shiny: boolean; place: WildPlace; w: number; ball: BallId; t: Throw; curve: boolean }, roll = Math.random(), flee = Math.random()): ThrowResult | null {
  if (catchBlock(meta, o.id, o.w) || ballCount(meta, o.ball) <= 0) return null;
  const tr = triedOf(meta, o.w);
  ballsOf(meta)[o.ball] = ballCount(meta, o.ball) - 1;
  noteStat(meta, 'ballThrow');
  const used = (tr.n![o.id] = (tr.n![o.id] ?? 0) + 1);
  const cls = catchClass(o.sp, o.place);
  const chance = catchChance(cls, o.ball, o.t, o.curve);
  const left = used < CATCH_TURNS[cls];
  const end = (kind: ThrowResult['kind'], shakes: number): ThrowResult => { if (kind !== 'broke' && kind !== 'miss') tr.done = [...(tr.done ?? []), o.id]; return { kind, shakes, chance }; };
  if (o.t === 'miss') return left ? end('miss', 0) : end('out', 0);
  if (roll < chance) {
    const mon = wildMon(o.id, o.sp, o.shiny);
    deposit(meta, [mon]);
    const s = (meta.sightings ??= {});
    const e = s[o.sp];
    if (e) e.c = (e.c ?? 0) + 1;
    noteStat(meta, 'catch');
    if (o.shiny) noteStat(meta, 'catchShiny');
    if (cls === 'legend') noteStat(meta, 'catchLegend');
    return { ...end('caught', 3), mon };
  }
  // How close it came: the fewer of the four checks it passed, the sooner it broke out.
  const miss = (roll - chance) / Math.max(0.01, 1 - chance);
  const shakes = miss < 0.4 ? 2 : miss < 0.75 ? 1 : 0;
  if (flee < FLEE_RATE[cls]) return end('fled', shakes);
  return left ? end('broke', shakes) : end('out', shakes);
}
