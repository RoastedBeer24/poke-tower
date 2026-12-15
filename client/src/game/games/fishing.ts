// 낚시터: the pond south-west of 타워 광장's square, played like Stardew Valley's fishing. Hold to charge the cast (a farther
// cast brings bigger and rarer Pokemon), wait for the bite and strike in time, then the bar: hold to push the green bar
// up, let go and it sinks; keep the Pokemon inside it until the catch meter is full. Each Pokemon swims its own way
// (`Motion`); sometimes a treasure shows up in the column too (catch it inside the bar as well). Never letting the
// Pokemon slip out is a perfect catch. Each catch pays TP by its kind and size; the biggest of each kind is kept in
// `meta.fishDex`. A TP source with a daily cap like the Game Corner games (games/common.ts 'fishing').
import { species } from '../dex';
import type { Meta } from '../types';
import { addTp } from '../tp';

/** How a Pokemon swims in the bar (Stardew's kinds): mixed = now and then anywhere, dart = sudden long jumps,
 * smooth = slow steady glides, sinker = drifts down, floater = drifts up. */
export type Motion = 'mixed' | 'dart' | 'smooth' | 'sinker' | 'floater';
export interface Fish { id: string; w: number; diff: number; tp: number; motion: Motion; night?: 'only' | 'more' }
/** A Hoenn town pond (diff 1-5 = how hard it fights). Night brings Chinchou / Lanturn and more Barboach / Whiscash. */
export const FISH: Fish[] = [
  { id: 'magikarp', w: 40, diff: 1, tp: 15, motion: 'smooth' },
  { id: 'goldeen', w: 18, diff: 2, tp: 30, motion: 'mixed' },
  { id: 'poliwag', w: 14, diff: 2, tp: 30, motion: 'floater' },
  { id: 'barboach', w: 10, diff: 3, tp: 45, motion: 'sinker', night: 'more' },
  { id: 'corphish', w: 8, diff: 3, tp: 50, motion: 'sinker' },
  { id: 'luvdisc', w: 5, diff: 2, tp: 60, motion: 'smooth' },
  { id: 'carvanha', w: 6, diff: 4, tp: 70, motion: 'dart' },
  { id: 'seaking', w: 3, diff: 4, tp: 100, motion: 'mixed' },
  { id: 'whiscash', w: 2, diff: 5, tp: 150, motion: 'sinker', night: 'more' },
  { id: 'feebas', w: 2, diff: 4, tp: 160, motion: 'smooth' },
  { id: 'gyarados', w: 1, diff: 5, tp: 260, motion: 'dart' },
  { id: 'chinchou', w: 7, diff: 3, tp: 60, motion: 'floater', night: 'only' },
  { id: 'lanturn', w: 1.5, diff: 5, tp: 180, motion: 'mixed', night: 'only' },
];
export const SHINY_FISH = 1 / 200;
export const MOTION_KO: Record<Motion, string> = { mixed: '변덕', dart: '돌진', smooth: '유유', sinker: '바닥', floater: '수면' };

/** The pool; `power` = how far the cast went (0-1): a far cast makes the pond's rarer kinds up to twice as likely. */
export function fishPool(night: boolean, power = 0): Fish[] {
  return FISH.filter(f => night || f.night !== 'only').map(f => {
    let w = night && f.night === 'more' ? f.w * 2 : f.w;
    if (f.tp >= 60) w *= 1 + power;
    return w === f.w ? f : { ...f, w };
  });
}
export function drawFish(night: boolean, r: () => number = Math.random, power = 0): Fish {
  const pool = fishPool(night, power);
  let x = r() * pool.reduce((s, f) => s + f.w, 0);
  for (const f of pool) { x -= f.w; if (x < 0) return f; }
  return pool[0]!;
}
/** Size in cm: the Pokedex height ±35%, a bell curve; ratio 1 = average. A far cast (power) leans bigger, a perfect catch too. */
export function rollSize(id: string, r: () => number = Math.random, power = 0, perfect = false, bonus = 0): { cm: number; ratio: number } {
  const ratio = Math.min(1.35 + bonus, 0.65 + 0.7 * ((r() + r() + r()) / 3) + power * 0.12 + (perfect ? 0.06 : 0) + bonus);
  return { cm: Math.max(1, Math.round(species(id).heightm * 100 * ratio)), ratio };
}
/** TP for a catch: kind x size, x3 shiny, x1.25 perfect (more with 낚시왕), x `mul` (the 장사 skills). */
export const fishPay = (f: Fish, ratio: number, shiny: boolean, perfect = false, perfectMul = 1.25, mul = 1) =>
  Math.round(f.tp * (0.7 + 0.6 * ratio) * (shiny ? 3 : 1) * (perfect ? perfectMul : 1) * mul);

/** The cast meter: power goes up and down while held (one way in 0.8 s). */
export const castPower = (heldMs: number) => { const t = (heldMs / 800) % 2; return t < 1 ? t : 2 - t; };
/** How long it takes to bite (ms) and how long the bite lasts before it lets go. */
export const biteDelay = (r: () => number = Math.random) => 1500 + r() * 3500;
export const BITE_WINDOW = 1300;

// ---- treasures (found in the bar now and then; paid with the catch) ----
export interface Treasure { id: string; name: string; tp: number; w: number }
export const TREASURES: Treasure[] = [
  { id: 'pearl', name: '진주', tp: 60, w: 50 },
  { id: 'bigpearl', name: '큰진주', tp: 150, w: 28 },
  { id: 'nugget', name: '금구슬', tp: 300, w: 16 },
  { id: 'bignugget', name: '큰금구슬', tp: 600, w: 6 },
];
export const TREASURE_CHANCE = 0.18;
export function drawTreasure(r: () => number = Math.random): Treasure {
  let x = r() * TREASURES.reduce((s, t) => s + t.w, 0);
  for (const t of TREASURES) { x -= t.w; if (x < 0) return t; }
  return TREASURES[0]!;
}

// ---- the bar (60 fps steps on a 0-100 column, 0 = bottom) ----
export const ZONE = 28;
/** The Pokemon's icon counts as inside a little past the bar's edges. */
export const GRACE = 2.5;
export interface Reel {
  /** the bar's height (ZONE + 릴 숙련) */ size: number;
  /** how fast the meter drains while the Pokemon is out (1 = plain; 드래그 조절 lowers it) */ drain: number;
  zone: number; zv: number; fish: number; target: number; fv: number; line: number; t: number;
  /** never slipped out of the bar */ perfect: boolean;
  /** the treasure: where it sits, how far it is caught (0-100), when it shows up; null = none this time */
  chest: { y: number; got: number; at: number; done: boolean } | null;
}
export const newReel = (r: () => number = Math.random, t: FishTune = BASE_TUNE): Reel => ({
  size: t.zone, drain: t.drain,
  zone: 0, zv: 0, fish: 20 + r() * 30, target: -1, fv: 0, line: t.startLine, t: 0, perfect: true,
  chest: r() < t.treasure ? { y: 12 + r() * 76, got: 0, at: 90 + Math.floor(r() * 150), done: false } : null,
});
const rand = (r: () => number, a: number, b: number) => a + r() * (b - a);
/** One frame; returns 'caught' / 'lost' when it ends. */
export function reelStep(s: Reel, hold: boolean, diff: number, r: () => number = Math.random, motion: Motion = 'mixed'): 'caught' | 'lost' | null {
  s.t++;
  // the bar: pushed up while held, falls otherwise, bounces off the bottom
  // (gentler than Stardew's: a tap nudges it, holding climbs steadily, so it can be steered with one key)
  s.zv += hold ? 0.17 : -0.15;
  s.zv = Math.max(-2.4, Math.min(2.4, s.zv));
  s.zone += s.zv;
  if (s.zone < 0) { s.zone = 0; s.zv = Math.abs(s.zv) > 0.6 ? -s.zv * 0.35 : 0; }
  if (s.zone > 100 - s.size) { s.zone = 100 - s.size; s.zv = Math.min(0, s.zv); }
  // the Pokemon (after Stardew's bobber bar): now and then it picks a new depth, as far as its difficulty allows
  const d = 12 + diff * 17; // 29..97
  const often = motion === 'dart' ? 1.25 : motion === 'smooth' ? 0.6 : 1;
  if (r() < (d * often) / 1000 && (motion !== 'smooth' || s.target < 0)) {
    const pct = Math.min(0.9, (d + rand(r, 5, 35)) / 100) * (motion === 'dart' ? 1.1 : 1);
    s.target = Math.max(0, Math.min(100, s.fish + rand(r, -s.fish, 100 - s.fish) * pct));
  }
  if (s.target >= 0) {
    const pull = (s.target - s.fish) / (motion === 'smooth' ? 70 : motion === 'dart' ? 24 : 36);
    s.fv += (pull - s.fv) / (motion === 'smooth' ? 12 : 5);
    if (Math.abs(s.target - s.fish) < 2) s.target = -1;
  } else s.fv *= 0.9;
  if (motion === 'sinker') s.fv -= 0.008 * diff;
  if (motion === 'floater') s.fv += 0.008 * diff;
  s.fish += s.fv;
  if (s.fish < 0 || s.fish > 100) { s.fish = Math.max(0, Math.min(100, s.fish)); s.fv = 0; }
  const inBar = (y: number) => y >= s.zone - GRACE && y <= s.zone + s.size + GRACE;
  // the treasure: caught by holding it inside the bar; while it is being caught the catch meter never falls
  let chestIn = false;
  const c = s.chest;
  if (c && !c.done && s.t >= c.at) {
    chestIn = inBar(c.y);
    c.got = Math.max(0, c.got + (chestIn ? 0.75 : -0.3));
    if (c.got >= 100) { c.got = 100; c.done = true; }
  }
  const on = inBar(s.fish);
  if (!on) s.perfect = false;
  s.line += on ? 0.32 - diff * 0.015 : chestIn ? 0 : -(0.17 + diff * 0.03) * s.drain;
  if (s.line >= 100) { s.line = 100; return 'caught'; }
  if (s.line <= 0) { s.line = 0; return 'lost'; }
  return null;
}

export interface FishEntry { n: number; best: number; shiny?: boolean }
export function noteCatch(dex: Record<string, FishEntry>, id: string, cm: number, shiny: boolean): boolean {
  const e = (dex[id] ??= { n: 0, best: 0 });
  e.n++;
  if (shiny) e.shiny = true;
  const record = cm > e.best;
  if (record) e.best = cm;
  return record;
}

// ---- 낚시꾼 등급 and the skill tree (like the smithy's: one point per level, reset for TP) ----
/** Experience for a catch: the Pokemon's difficulty, +1 for a perfect catch, +1 for a treasure. A lost one teaches a little. */
export const fishXp = (f: Fish, perfect: boolean, treasure: boolean) => f.diff + (perfect ? 1 : 0) + (treasure ? 1 : 0);
export const FISH_XP_LOST = 1;
const FISH_LEVELS = [0, 20, 50, 100, 170, 260, 380, 530, 720, 950];
export const fishLevelOf = (xp: number) => FISH_LEVELS.filter(t => xp >= t).length - 1;
export const fishNextAt = (xp: number) => FISH_LEVELS.find(t => t > xp);
export const fishLevelStart = (xp: number) => FISH_LEVELS[fishLevelOf(xp)]!;
export const FISH_LEVEL_NAME = ['초보 낚시꾼', '물가 단골', '찌 읽는 사람', '손맛 아는 사람', '연못지기', '숙련 낚시꾼', '월척 사냥꾼', '물의 명인', '전설의 강태공', '낚시왕'];

export type FishSkillId = 'reel' | 'drag' | 'hook' | 'line' | 'angler' | 'cast' | 'patience' | 'treasure' | 'shiny' | 'trophy' | 'market' | 'collector' | 'record';
export interface FishSkill { id: FishSkillId; name: string; desc: string; max: number; req?: FishSkillId[] }
export const FISH_SKILL_BRANCHES: { name: string; skills: FishSkill[] }[] = [
  { name: '손맛', skills: [
    { id: 'reel', name: '릴 숙련', desc: '초록 막대가 단계마다 조금씩 길어진다.', max: 2 },
    { id: 'drag', name: '드래그 조절', desc: '포켓몬이 막대 밖에 있을 때 게이지가 단계마다 15% 덜 줄어든다.', max: 2 },
    { id: 'hook', name: '챔질 감각', desc: '입질이 왔을 때 당길 수 있는 시간이 0.5초 늘어난다.', max: 1 },
    { id: 'line', name: '튼튼한 줄', desc: '걸었을 때 게이지가 더 차 있는 채로 시작한다.', max: 1, req: ['reel'] },
    { id: 'angler', name: '낚시왕의 손', desc: '퍼펙트로 낚으면 TP가 1.25배가 아니라 1.5배가 된다.', max: 1, req: ['drag', 'hook'] },
  ] },
  { name: '물가의 눈', skills: [
    { id: 'cast', name: '멀리 던지기', desc: '같은 힘으로 던져도 단계마다 더 멀리 날아가 귀한 포켓몬이 잘 문다.', max: 2 },
    { id: 'patience', name: '기다림의 미학', desc: '입질이 오기까지의 시간이 30% 짧아진다.', max: 1 },
    { id: 'treasure', name: '보물 사냥', desc: '보물이 나타날 확률이 단계마다 8%p 오른다.', max: 2 },
    { id: 'shiny', name: '반짝이는 물결', desc: '색이 다른 포켓몬이 걸릴 확률이 두 배가 된다.', max: 1, req: ['cast'] },
    { id: 'trophy', name: '월척의 기운', desc: '낚은 포켓몬이 더 크게 자라 있다.', max: 1, req: ['treasure'] },
  ] },
  { name: '어시장', skills: [
    { id: 'market', name: '어시장 거래', desc: '낚은 포켓몬으로 받는 TP가 단계마다 10% 오른다.', max: 2 },
    { id: 'collector', name: '수집가', desc: '도감에 처음 오르는 포켓몬을 낚으면 TP가 두 배가 된다.', max: 1 },
    { id: 'record', name: '기록 사냥', desc: '최고 크기 기록을 새로 세우면 TP가 1.5배가 된다.', max: 1, req: ['market'] },
  ] },
];
export const FISH_SKILLS: FishSkill[] = FISH_SKILL_BRANCHES.flatMap(b => b.skills);
export const FISH_SKILL_RESET_TP = 1000;
export interface AnglerState { xp: number; skills?: Partial<Record<FishSkillId, number>> }
export const anglerOf = (meta: Meta): AnglerState => (meta.angler ??= { xp: 0 });
export const fishRank = (a: AnglerState, id: FishSkillId) => a.skills?.[id] ?? 0;
export const fishSpent = (a: AnglerState) => Object.values(a.skills ?? {}).reduce((x, n) => x + (n ?? 0), 0);
export const fishPoints = (a: AnglerState) => fishLevelOf(a.xp) - fishSpent(a);
export const canLearnFish = (a: AnglerState, s: FishSkill) => fishPoints(a) > 0 && fishRank(a, s.id) < s.max && (s.req ?? []).every(r => fishRank(a, r) > 0);
export function learnFish(meta: Meta, id: FishSkillId): boolean {
  const a = anglerOf(meta), s = FISH_SKILLS.find(k => k.id === id);
  if (!s || !canLearnFish(a, s)) return false;
  (a.skills ??= {})[id] = fishRank(a, id) + 1;
  return true;
}
export function resetFishSkills(meta: Meta): boolean {
  const a = anglerOf(meta);
  if (!fishSpent(a) || (meta.tp ?? 0) < FISH_SKILL_RESET_TP) return false;
  addTp(meta, -FISH_SKILL_RESET_TP, 'fishing');
  a.skills = {};
  return true;
}
/** Adds experience; true when the level went up. */
export function gainFishXp(meta: Meta, n: number): boolean {
  const a = anglerOf(meta), before = fishLevelOf(a.xp);
  a.xp += n;
  return fishLevelOf(a.xp) > before;
}

/** Everything the skills change. */
export interface FishTune {
  zone: number; drain: number; startLine: number; treasure: number;
  bite: number; delay: number; castBonus: number; shiny: number; size: number;
  perfectMul: number; pay: number; firstMul: number; recordMul: number;
}
export const BASE_TUNE: FishTune = {
  zone: ZONE, drain: 1, startLine: 28, treasure: TREASURE_CHANCE, bite: BITE_WINDOW, delay: 1, castBonus: 0, shiny: SHINY_FISH, size: 0,
  perfectMul: 1.25, pay: 1, firstMul: 1, recordMul: 1,
};
export function fishTune(a: AnglerState | undefined): FishTune {
  const r = (id: FishSkillId) => (a ? fishRank(a, id) : 0);
  return {
    zone: ZONE + 3 * r('reel'), drain: 1 - 0.15 * r('drag'), startLine: r('line') ? 45 : 28,
    treasure: TREASURE_CHANCE + 0.08 * r('treasure'), bite: BITE_WINDOW + 500 * r('hook'), delay: r('patience') ? 0.7 : 1,
    castBonus: 0.15 * r('cast'), shiny: SHINY_FISH * (r('shiny') ? 2 : 1), size: r('trophy') ? 0.08 : 0,
    perfectMul: r('angler') ? 1.5 : 1.25, pay: 1 + 0.1 * r('market'), firstMul: r('collector') ? 2 : 1, recordMul: r('record') ? 1.5 : 1,
  };
}
/** How far a cast went once 멀리 던지기 adds to it (0-1). */
export const castWith = (power: number, t: FishTune) => Math.min(1, power + t.castBonus * (0.5 + power / 2));
