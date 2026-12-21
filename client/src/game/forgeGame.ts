// 대장일 미니게임 (Kingdom Come 2 style, owner's call): read the metal's colour, not a gauge. Rules only, no UI
// (ui/components/ForgeGame.tsx draws it). Four steps:
//  1. 가열 (fire): hold to pump the bellows; the metal glows from dull red to white. Pull it out at the recipe's colour;
//     white-hot metal burns (a penalty while it stays there).
//  2. 단조 (anvil): the piece lies in segments, each needing some work. A marker sweeps along it; a strike works the
//     segment under it. Hot metal moves 2, warm 1, cold metal cracks. The metal cools while you work: back to the fire
//     to reheat whenever you like (time is the only cost). Striking a finished segment thins it.
//  3. 담금질 (trough): the piece cools in the air; dip it at a cherry red and keep it under until the bubbling stops.
//  4. 연마 (grindstone): hold to press the piece on the wheel; keep the pressure in the band until it is sharp. Too
//     hard burns the edge.
// A repair (수리 의뢰) is heat + a short forging + grinding, no quench. Quality 0-100 sets the grade (forge.ts gradeOf).
import type { Recipe, Tuning } from './forge';

export type Phase = 'heat' | 'forge' | 'quench' | 'grind' | 'done';
export interface Knobs {
  band: [number, number];     // the colour to pull the metal out at (0-1)
  markerSpeed: number;        // sweeps per second across the piece
  hitTol: number;             // a strike just off a segment that still needs work lands on it (fraction of a segment)
  quenchBand: [number, number];
  airCool: number;            // cooling per second out of the fire
  grindBand: [number, number];
  heatUp?: number;            // bellows heating, times (불의 명인)
  anvilCool?: number;         // cooling on the anvil, times (달군 쇠)
}
export interface Run {
  phase: Phase; repair: boolean; t: number;
  temp: number; bellows: boolean;
  burn: number; pulls: number[];
  segs: number[]; need: number[];
  marker: number; dir: number;
  strikes: number; cracks: number; over: number; reheats: number;
  dipped: boolean; dipQ: number; soak: number; quenchQ: number;
  press: boolean; pressure: number; sharp: number; scorch: number; grindT: number; grindQ: number;
  /** What the last action did, for the picture and the sound (the UI clears it). */
  event: ForgeEvent | null;
}
export type ForgeEvent =
  | { k: 'pull'; q: number } | { k: 'burn' } | { k: 'strike'; seg: number; power: 0 | 1 | 2; over: boolean } | { k: 'crack'; seg: number }
  | { k: 'shaped' } | { k: 'reheat' } | { k: 'dip'; q: number } | { k: 'soaked'; q: number } | { k: 'sharp'; q: number };

export const BURN = 0.93;          // white heat: the metal burns
export const COLD = 0.3;           // below this a strike cracks the metal
export const SOAK = 1.2;           // seconds under water for a full quench
const HEAT_UP = 0.42, HEAT_IDLE = 0.07, STRIKE_COOL = 0.025, ANVIL_COOL = 0.06;

/** The minigame's knobs from the recipe and the smith's skills (forge.ts tuning). */
export function knobs(r: Recipe, tune: Pick<Tuning, 'heatPad' | 'hammerSpeed' | 'hitTol' | 'quenchPad' | 'airCool'> & Partial<Tuning>): Knobs {
  const lo = Math.max(0.3, (r.heat[0] - tune.heatPad) / 100 + 0.12), hi = Math.min(BURN - 0.02, (r.heat[1] + tune.heatPad) / 100 + 0.12);
  return {
    band: [lo, hi],
    markerSpeed: (0.55 + r.strikes * 0.025) * tune.hammerSpeed,
    hitTol: tune.hitTol,
    quenchBand: [0.44 - tune.quenchPad / 100, 0.58 + tune.quenchPad / 100],
    airCool: tune.airCool * 0.13,
    grindBand: [0.45 - (tune.grindPad ?? 0), 0.75 + (tune.grindPad ?? 0)],
    heatUp: tune.heatUp ?? 1, anvilCool: tune.anvilCool ?? 1,
  };
}

/** A new piece: `strikes` sets how much work it is; segment needs come from `rnd` (1-3 units each). */
export function newRun(r: Recipe, repair = false, rnd = Math.random): Run {
  const n = repair ? 4 : r.strikes >= 10 ? 6 : 5;
  const units = Math.min(n * 4, Math.max(n, Math.round((repair ? r.strikes / 2 : r.strikes) * 1.6)));
  const need = Array.from({ length: n }, () => 1);
  for (let left = units - n; left > 0;) {
    let i = Math.floor(rnd() * n);
    while (need[i]! >= 4) i = (i + 1) % n;   // units <= 4n, so a free segment exists
    need[i]!++; left--;
  }
  return {
    phase: 'heat', repair, t: 0, temp: 0.12, bellows: false, burn: 0, pulls: [], segs: [...need], need,
    marker: 0, dir: 1, strikes: 0, cracks: 0, over: 0, reheats: 0,
    dipped: false, dipQ: 0, soak: 0, quenchQ: 0, press: false, pressure: 0, sharp: 0, scorch: 0, grindT: 0, grindQ: 0, event: null,
  };
}

/** The colour of hot metal at temperature `t` (0-1): dark steel, dull red, cherry, orange, yellow, white. */
export function heatColor(t: number): [number, number, number] {
  const stops: [number, [number, number, number]][] = [
    [0, [70, 72, 78]], [0.25, [92, 40, 30]], [0.4, [150, 30, 20]], [0.52, [205, 45, 25]], [0.65, [240, 110, 30]],
    [0.78, [255, 180, 50]], [0.88, [255, 230, 140]], [1, [255, 255, 245]],
  ];
  for (let i = 1; i < stops.length; i++) {
    const [b, cb] = stops[i]!, [a, ca] = stops[i - 1]!;
    if (t <= b) { const k = (t - a) / (b - a); return [0, 1, 2].map(j => Math.round(ca[j]! + (cb[j]! - ca[j]!) * k)) as [number, number, number]; }
  }
  return [255, 255, 245];
}
/** How much the metal glows (0 = cold steel, 1 = white). */
export const glowOf = (t: number) => Math.max(0, Math.min(1, (t - 0.2) / 0.8));
/** The colour name a smith would use. */
export const heatName = (t: number) => t < 0.25 ? '식은 쇠' : t < 0.4 ? '검붉은색' : t < 0.52 ? '체리색' : t < 0.65 ? '선홍색' : t < 0.78 ? '주황색' : t < BURN ? '노란색' : '흰빛 (타는 중!)';

const segAt = (run: Run, k: Knobs) => {
  const n = run.segs.length, x = run.marker * n;
  const i = Math.min(n - 1, Math.floor(x));
  if (run.segs[i]! > 0) return i;
  // just off a segment that still needs work: the hammer finds it
  const frac = x - i;
  if (frac < k.hitTol && i > 0 && run.segs[i - 1]! > 0) return i - 1;
  if (frac > 1 - k.hitTol && i < n - 1 && run.segs[i + 1]! > 0) return i + 1;
  return i;
};

/** Advance the run by `dt` seconds. */
export function step(run: Run, k: Knobs, dt: number) {
  if (run.phase === 'done') return;
  run.t += dt;
  if (run.phase === 'heat') {
    run.temp = Math.min(1, run.temp + (run.bellows ? HEAT_UP * (k.heatUp ?? 1) : HEAT_IDLE) * dt);
    if (run.temp >= BURN) { if (run.burn === 0 || Math.floor(run.burn * 2) !== Math.floor((run.burn + dt) * 2)) run.event = { k: 'burn' }; run.burn += dt; }
  } else if (run.phase === 'forge') {
    run.temp = Math.max(0, run.temp - ANVIL_COOL * (k.anvilCool ?? 1) * dt);
    run.marker += run.dir * k.markerSpeed * dt;
    if (run.marker > 1) { run.marker = 2 - run.marker; run.dir = -1; } else if (run.marker < 0) { run.marker = -run.marker; run.dir = 1; }
  } else if (run.phase === 'quench') {
    if (!run.dipped) {
      run.temp = Math.max(0, run.temp - k.airCool * dt);
      if (run.temp < 0.2) dip(run, k);   // left too long: it goes in cold
    } else {
      run.temp = Math.max(0, run.temp - 0.5 * dt);
      if (run.press) run.soak += dt;
      if (run.soak >= SOAK) endQuench(run);
    }
  } else if (run.phase === 'grind') {
    run.grindT += dt;
    run.pressure = Math.max(0, Math.min(1, run.pressure + (run.press ? 0.85 : -1.3) * dt));
    const [lo, hi] = k.grindBand;
    if (run.press) run.sharp += (run.pressure >= lo && run.pressure <= hi ? 0.36 : run.pressure > hi ? 0.22 : 0.06) * dt;
    if (run.pressure > 0.88) run.scorch += dt;
    if (run.sharp >= 1) {
      run.grindQ = Math.max(0, 1 - Math.min(0.8, run.scorch * 0.5) - Math.min(0.3, Math.max(0, run.grindT - 3.6) * 0.06));
      run.event = { k: 'sharp', q: run.grindQ };
      run.phase = 'done';
    }
  }
}

function dip(run: Run, k: Knobs) {
  const [lo, hi] = k.quenchBand;
  const d = run.temp < lo ? lo - run.temp : run.temp > hi ? run.temp - hi : 0;
  run.dipQ = Math.max(0.1, 1 - d * 5);
  run.dipped = true;
  run.event = { k: 'dip', q: run.dipQ };
}
function endQuench(run: Run) {
  run.quenchQ = run.dipQ * (0.4 + 0.6 * Math.min(1, run.soak / SOAK));
  run.event = { k: 'soaked', q: run.quenchQ };
  run.phase = 'grind';
}

/** The player's actions. `press` / `release` = the main button (bellows, dip and soak, the grindstone). */
export function act(run: Run, k: Knobs, a: 'press' | 'release' | 'pull' | 'strike' | 'reheat') {
  if (run.phase === 'heat') {
    if (a === 'press') run.bellows = true;
    else if (a === 'release') run.bellows = false;
    else if (a === 'pull') {
      run.bellows = false;
      const [lo, hi] = k.band;
      const d = run.temp < lo ? lo - run.temp : run.temp > hi ? run.temp - hi : 0;
      const q = Math.max(0, 1 - d * 4);
      run.pulls.push(q);
      run.event = { k: 'pull', q };
      run.phase = 'forge';
    }
  } else if (run.phase === 'forge') {
    if (a === 'reheat') { run.reheats++; run.event = { k: 'reheat' }; run.phase = 'heat'; return; }
    if (a !== 'strike' && a !== 'press') return;
    const i = segAt(run, k);
    run.strikes++;
    run.temp = Math.max(0, run.temp - STRIKE_COOL);
    if (run.temp < COLD) { run.cracks++; run.event = { k: 'crack', seg: i }; return; }
    const power: 1 | 2 = run.temp >= k.band[0] - 0.08 ? 2 : 1;
    const over = run.segs[i]! <= 0;
    if (over) run.over++;
    run.segs[i] = over ? run.segs[i]! - 1 : Math.max(0, run.segs[i]! - power);
    run.event = { k: 'strike', seg: i, power, over };
    if (run.segs.every(s => s <= 0)) {
      run.event = { k: 'shaped' };
      run.phase = run.repair ? 'grind' : 'quench';
    }
  } else if (run.phase === 'quench') {
    if (a === 'press' && !run.dipped) { dip(run, k); run.press = true; }
    else if (a === 'press') run.press = true;
    else if (a === 'release' && run.dipped) { run.press = false; if (run.soak > 0) endQuench(run); }
  } else if (run.phase === 'grind') {
    if (a === 'press') run.press = true;
    else if (a === 'release') run.press = false;
  }
}

/** The scores of the steps (0-1) and the quality (0-100). */
export function scoreOf(run: Run) {
  const heat = run.pulls.length ? Math.max(0, run.pulls.reduce((a, b) => a + b, 0) / run.pulls.length - Math.min(0.5, run.burn * 0.25)) : 0;
  const forge = Math.max(0, 1 - run.cracks * 0.15 - run.over * 0.08 - Math.max(0, run.reheats - 2) * 0.04 - run.segs.reduce((a, s) => a + Math.max(0, s), 0) * 0.1);
  const quench = run.quenchQ, grind = run.grindQ;
  const q = run.repair ? 0.15 * heat + 0.4 * forge + 0.45 * grind : 0.2 * heat + 0.4 * forge + 0.15 * quench + 0.25 * grind;
  return { heat, forge, quench, grind, q: Math.round(100 * Math.max(0, Math.min(1, q))) };
}
