// 낚시터: the pond in the south-east corner of 타워 광장. Cast, wait for a bite, strike in time, then reel: keep the
// catch zone on the fish (hold to raise it, let go to sink) until the line is full. Each catch pays TP by its kind and
// size; the biggest of each kind is kept in `meta.fishDex`. A TP source with plays (casts) and a daily cap like the
// Game Corner games (games/common.ts 'fishing').
import { species } from '../dex';

export interface Fish { id: string; w: number; diff: number; tp: number; night?: 'only' | 'more' }
/** A Hoenn town pond (diff 1-5 = how wildly it swims). Night brings Chinchou / Lanturn and more Barboach. */
export const FISH: Fish[] = [
  { id: 'magikarp', w: 40, diff: 1, tp: 15 },
  { id: 'goldeen', w: 18, diff: 2, tp: 30 },
  { id: 'poliwag', w: 14, diff: 2, tp: 30 },
  { id: 'barboach', w: 10, diff: 3, tp: 45, night: 'more' },
  { id: 'corphish', w: 8, diff: 3, tp: 50 },
  { id: 'luvdisc', w: 5, diff: 2, tp: 60 },
  { id: 'carvanha', w: 6, diff: 4, tp: 70 },
  { id: 'seaking', w: 3, diff: 4, tp: 100 },
  { id: 'whiscash', w: 2, diff: 5, tp: 150, night: 'more' },
  { id: 'feebas', w: 2, diff: 4, tp: 160 },
  { id: 'gyarados', w: 1, diff: 5, tp: 260 },
  { id: 'chinchou', w: 7, diff: 3, tp: 60, night: 'only' },
  { id: 'lanturn', w: 1.5, diff: 5, tp: 180, night: 'only' },
];
export const SHINY_FISH = 1 / 200;

export function fishPool(night: boolean): Fish[] {
  return FISH.filter(f => night || f.night !== 'only').map(f => (night && f.night === 'more' ? { ...f, w: f.w * 2 } : f));
}
export function drawFish(night: boolean, r: () => number = Math.random): Fish {
  const pool = fishPool(night);
  let x = r() * pool.reduce((s, f) => s + f.w, 0);
  for (const f of pool) { x -= f.w; if (x < 0) return f; }
  return pool[0]!;
}
/** Size in cm: the Pokedex height ±35%, a bell curve; ratio 1 = average. */
export function rollSize(id: string, r: () => number = Math.random): { cm: number; ratio: number } {
  const ratio = 0.65 + 0.7 * ((r() + r() + r()) / 3);
  return { cm: Math.max(1, Math.round(species(id).heightm * 100 * ratio)), ratio };
}
export const fishPay = (f: Fish, ratio: number, shiny: boolean) => Math.round(f.tp * (0.7 + 0.6 * ratio) * (shiny ? 3 : 1));

/** How long it takes to bite (ms) and how long the bite lasts before it lets go. */
export const biteDelay = (r: () => number = Math.random) => 1500 + r() * 3500;
export const BITE_WINDOW = 800;

// ---- reeling (60 fps steps on a 0-100 column) ----
export const ZONE = 26;
export interface Reel { zone: number; zv: number; fish: number; target: number; fv: number; line: number; t: number }
export const newReel = (): Reel => ({ zone: 0, zv: 0, fish: 30, target: 50, fv: 0, line: 30, t: 0 });
/** One frame; returns 'caught' / 'lost' when it ends. */
export function reelStep(s: Reel, hold: boolean, diff: number, r: () => number = Math.random): 'caught' | 'lost' | null {
  s.t++;
  // the zone: pushed up while held, falls otherwise, bounces a little on the bottom
  s.zv += hold ? 0.32 : -0.28;
  s.zv = Math.max(-4, Math.min(4, s.zv));
  s.zone += s.zv;
  if (s.zone < 0) { s.zone = 0; s.zv = -s.zv * 0.3; }
  if (s.zone > 100 - ZONE) { s.zone = 100 - ZONE; s.zv = 0; }
  // the fish darts to new depths; wilder fish change their minds more often and swim faster
  if (r() < 0.012 + diff * 0.008) s.target = Math.max(0, Math.min(100, s.fish + (r() - 0.5) * (40 + diff * 18)));
  const pull = (s.target - s.fish) * (0.02 + diff * 0.012);
  s.fv = s.fv * 0.82 + pull;
  s.fish = Math.max(0, Math.min(100, s.fish + s.fv));
  const on = s.fish >= s.zone && s.fish <= s.zone + ZONE;
  s.line += on ? 0.42 - diff * 0.03 : -(0.22 + diff * 0.03);
  if (s.line >= 100) return 'caught';
  if (s.line <= 0) return 'lost';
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
