// 대장일 미니게임 (Kingdom Come 2 style, owner's call): read the metal's colour and aim the work yourself; no gauge
// sweeps for you. Rules only, no UI (ui/components/ForgeGame.tsx draws it). Four steps:
//  1. 가열 (fire): hold to pump the bellows; the metal glows from dull red to white. Pull it out at the recipe's colour;
//     white-hot metal burns (a penalty while it stays there).
//  2. 단조 (anvil): the bar has two faces, each in segments that still bulge over the finished shape. The player moves
//     the hammer along the bar (←→, the mouse or a finger) and strikes where it bulges: a blow at a segment's middle works
//     that segment, one on a seam splits between the two. Hot metal moves 2, warm 1, cold metal cracks; striking a
//     finished spot thins it. A finished face turns over by itself (or 뒤집기 any time). Back to the fire whenever.
//  3. 담금질 (trough): the piece cools in the air; dip it at a cherry red and keep it under until the bubbling stops.
//  4. 연마 (grindstone): the edge is in sections. Hold the piece to the wheel at the right angle (↑↓ / the finger's
//     height; it wanders while you grind) and move it along (←→) so every section gets sharp. One spot held too long
//     overheats and burns, a wrong angle rolls the edge, grinding a sharp section further wears it thin.
// A repair (수리 의뢰) is heat + a short forging + grinding, no quench. Quality 0-100 sets the grade (forge.ts gradeOf).
import type { Recipe, Tuning } from './forge';

export type Phase = 'heat' | 'forge' | 'quench' | 'grind' | 'done';
export interface Knobs {
  band: [number, number];     // the colour to pull the metal out at (0-1)
  scatter: number;            // how far a blow can land from where it was aimed (fraction of the bar)
  seam: number;               // the part of a segment at each side where a blow splits with the neighbour
  moveSpeed: number;          // hammer / grinding position change per second while ←→ is held
  quenchBand: [number, number];
  airCool: number;            // cooling per second out of the fire
  grindBand: [number, number]; // the right grinding angle (0-1)
  heatUp?: number;            // bellows heating, times (불의 명인)
  anvilCool?: number;         // cooling on the anvil, times (달군 쇠)
  edgeHeat?: number;          // how fast a ground spot heats, times (숫돌 바퀴)
}
export interface Run {
  phase: Phase; repair: boolean; t: number;
  temp: number; bellows: boolean;
  burn: number; pulls: number[];
  /** Work left on each face's segments (<0 = worked thin); `face` = the one up. */
  faces: number[][]; need: number[][]; face: 0 | 1;
  /** The hammer's (and on the wheel the piece's) place along the bar, 0-1; `move` = ←→ held (-1, 0, 1). */
  pos: number; move: number;
  strikes: number; cracks: number; over: number; reheats: number; seams: number; flips: number;
  dipped: boolean; dipQ: number; soak: number; quenchQ: number;
  press: boolean;
  /** The grinding angle 0-1 (`tilt` = ↑↓ held), each edge section's sharpness (1 = sharp) and heat (1 = burning). */
  angle: number; tilt: number; edge: number[]; edgeHeat: number[];
  scorch: number; rolled: number; thin: number; grindT: number; grindQ: number;
  rnd: () => number;
  /** What the last action did, for the picture and the sound (the UI clears it). */
  event: ForgeEvent | null;
}
export type ForgeEvent =
  | { k: 'pull'; q: number } | { k: 'burn' } | { k: 'strike'; seg: number; x: number; power: 0 | 1 | 2; over: boolean; seam: boolean }
  | { k: 'crack'; seg: number; x: number } | { k: 'flip'; auto: boolean } | { k: 'shaped' } | { k: 'reheat' }
  | { k: 'dip'; q: number } | { k: 'soaked'; q: number } | { k: 'scorch'; sec: number } | { k: 'roll'; sec: number }
  | { k: 'edgeDone'; sec: number } | { k: 'sharp'; q: number };

export const BURN = 0.93;          // white heat: the metal burns
export const COLD = 0.3;           // below this a strike cracks the metal
export const SOAK = 1.2;           // seconds under water for a full quench
const HEAT_UP = 0.42, HEAT_IDLE = 0.07, STRIKE_COOL = 0.025, ANVIL_COOL = 0.06, FLIP_COOL = 0.02;
/** Grinding: sharpening per second at the right angle / just off it / far off; heat per second on the spot ground, cooling. */
const SHARPEN = 0.6, SHARPEN_NEAR = 0.25, SHARPEN_FAR = 0.04, EDGE_HEAT = 0.75, EDGE_COOL = 0.55, ANGLE_SPEED = 0.55;
/** Past this sharpness a section only wears thin. */
export const THIN_AT = 1.3;

/** The minigame's knobs from the recipe and the smith's skills and smithy (forge.ts tuning). */
export function knobs(r: Recipe, tune: Pick<Tuning, 'heatPad' | 'hammerSpeed' | 'hitTol' | 'quenchPad' | 'airCool'> & Partial<Tuning>): Knobs {
  const lo = Math.max(0.3, (r.heat[0] - tune.heatPad) / 100 + 0.12), hi = Math.min(BURN - 0.02, (r.heat[1] + tune.heatPad) / 100 + 0.12);
  const g = tune.grindPad ?? 0, mid = 0.5 + ((r.strikes * 7) % 5 - 2) * 0.05;   // each piece has its own angle
  return {
    band: [lo, hi],
    scatter: (0.012 + r.strikes * 0.0015) * tune.hammerSpeed,
    seam: Math.max(0.06, 0.26 - tune.hitTol * 0.5),
    moveSpeed: 0.75,
    quenchBand: [0.44 - tune.quenchPad / 100, 0.58 + tune.quenchPad / 100],
    airCool: tune.airCool * 0.13,
    grindBand: [mid - 0.09 - g, mid + 0.09 + g],
    heatUp: tune.heatUp ?? 1, anvilCool: tune.anvilCool ?? 1, edgeHeat: tune.edgeHeat ?? 1,
  };
}

/** A new piece: `strikes` sets how much work it is, split over the two faces; segment needs come from `rnd` (1-3 units
 *  each), and so does where a blow lands. */
export function newRun(r: Recipe, repair = false, rnd = Math.random): Run {
  const n = repair ? 4 : r.strikes >= 10 ? 6 : 5;
  const units = Math.min(n * 6, Math.max(n + 2, Math.round((repair ? r.strikes / 2 : r.strikes) * 1.6)));
  const front = Math.ceil(units * 0.6), back = units - front;
  const spread = (u: number) => {
    const need = Array.from({ length: n }, () => 0);
    for (let left = u; left > 0;) {
      let i = Math.floor(rnd() * n);
      while (need[i]! >= 4) i = (i + 1) % n;
      need[i]!++; left--;
    }
    return need;
  };
  const need = [spread(front), spread(back)];
  const m = repair ? 4 : r.strikes >= 10 ? 6 : 5;
  return {
    phase: 'heat', repair, t: 0, temp: 0.12, bellows: false, burn: 0, pulls: [],
    faces: need.map(a => [...a]), need, face: 0, pos: 0.5, move: 0,
    strikes: 0, cracks: 0, over: 0, reheats: 0, seams: 0, flips: 0,
    dipped: false, dipQ: 0, soak: 0, quenchQ: 0, press: false,
    angle: 0.5, tilt: 0, edge: Array.from({ length: m }, () => 0), edgeHeat: Array.from({ length: m }, () => 0),
    scorch: 0, rolled: 0, thin: 0, grindT: 0, grindQ: 0, rnd, event: null,
  };
}
/** The face that is up. */
export const segsOf = (run: Run) => run.faces[run.face]!;
const faceDone = (a: number[]) => a.every(s => s <= 0);
/** The edge section under the wheel. */
export const sectionAt = (run: Run) => Math.min(run.edge.length - 1, Math.floor(run.pos * run.edge.length));
/** How far the grinding angle is from the right one (0 = in the band). */
export const angleOff = (run: Run, k: Knobs) => run.angle < k.grindBand[0] ? k.grindBand[0] - run.angle : run.angle > k.grindBand[1] ? run.angle - k.grindBand[1] : 0;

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

/** Advance the run by `dt` seconds. */
export function step(run: Run, k: Knobs, dt: number) {
  if (run.phase === 'done') return;
  run.t += dt;
  if (run.phase === 'heat') {
    run.temp = Math.min(1, run.temp + (run.bellows ? HEAT_UP * (k.heatUp ?? 1) : HEAT_IDLE) * dt);
    if (run.temp >= BURN) { if (run.burn === 0 || Math.floor(run.burn * 2) !== Math.floor((run.burn + dt) * 2)) run.event = { k: 'burn' }; run.burn += dt; }
  } else if (run.phase === 'forge') {
    run.temp = Math.max(0, run.temp - ANVIL_COOL * (k.anvilCool ?? 1) * dt);
    run.pos = Math.max(0, Math.min(1, run.pos + run.move * k.moveSpeed * dt));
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
    run.pos = Math.max(0, Math.min(1, run.pos + run.move * k.moveSpeed * 0.8 * dt));
    // the hand wanders while the wheel bites: the angle drifts and must be held (↑↓)
    const drift = run.press ? Math.sin(run.t * 1.9) * 0.09 + Math.sin(run.t * 0.7 + 1) * 0.05 : 0;
    run.angle = Math.max(0, Math.min(1, run.angle + (run.tilt * ANGLE_SPEED + drift) * dt));
    const s = sectionAt(run);
    for (let i = 0; i < run.edge.length; i++) if (!(run.press && i === s)) run.edgeHeat[i] = Math.max(0, run.edgeHeat[i]! - EDGE_COOL * dt);
    if (run.press) {
      const off = angleOff(run, k), was = run.edge[s]!, hot = run.edgeHeat[s]!;
      run.edge[s] = Math.min(THIN_AT + 0.2, was + (off === 0 ? SHARPEN : off < 0.1 ? SHARPEN_NEAR : SHARPEN_FAR) * dt);
      if (was < 1 && run.edge[s]! >= 1) run.event = { k: 'edgeDone', sec: s };
      if (was >= THIN_AT) run.thin += dt;
      run.edgeHeat[s] = Math.min(1.2, hot + EDGE_HEAT * (k.edgeHeat ?? 1) * dt);
      if (run.edgeHeat[s]! >= 1) { if (hot < 1) run.event = { k: 'scorch', sec: s }; run.scorch += dt; }
      if (off >= 0.16) { if (Math.floor(run.rolled * 2) !== Math.floor((run.rolled + dt) * 2) || run.rolled === 0) run.event = { k: 'roll', sec: s }; run.rolled += dt; }
    }
    if (run.edge.every(e => e >= 1)) {
      const slow = Math.max(0, run.grindT - (4 + run.edge.length * 2.2));
      run.grindQ = Math.max(0, 1 - Math.min(0.6, run.scorch * 0.35) - Math.min(0.5, run.rolled * 0.3) - Math.min(0.3, run.thin * 0.25) - Math.min(0.3, slow * 0.04));
      run.event = { k: 'sharp', q: run.grindQ };
      run.press = false;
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
  run.pos = 0.5; run.move = 0;
}

/** One hammer blow where the hammer is (it may land a little off: `scatter`). */
function strike(run: Run, k: Knobs) {
  const segs = segsOf(run), n = segs.length;
  const x = Math.max(0, Math.min(0.9999, run.pos + (run.rnd() * 2 - 1) * k.scatter));
  const i = Math.floor(x * n), frac = x * n - i;
  run.strikes++;
  run.temp = Math.max(0, run.temp - STRIKE_COOL);
  if (run.temp < COLD) { run.cracks++; run.event = { k: 'crack', seg: i, x }; return; }
  const power: 1 | 2 = run.temp >= k.band[0] - 0.08 ? 2 : 1;
  // on a seam the blow splits with the neighbour (the bigger half to the segment hit)
  const j = frac < k.seam && i > 0 ? i - 1 : frac > 1 - k.seam && i < n - 1 ? i + 1 : -1;
  const parts: [number, number][] = j < 0 ? [[i, power]] : [[i, Math.ceil(power / 2)], [j, Math.floor(power / 2)]];
  if (j >= 0) run.seams++;
  let over = false;
  for (const [s, p] of parts) {
    if (p <= 0) continue;
    if (segs[s]! <= 0) { over = true; run.over++; segs[s] = segs[s]! - 1; }
    else segs[s] = Math.max(0, segs[s]! - p);
  }
  run.event = { k: 'strike', seg: i, x, power, over, seam: j >= 0 };
  if (faceDone(segs)) {
    const other = run.faces[1 - run.face]!;
    if (faceDone(other)) {
      run.event = { k: 'shaped' };
      run.phase = run.repair ? 'grind' : 'quench';
      run.pos = 0.5; run.move = 0;
    } else { run.face = (1 - run.face) as 0 | 1; run.flips++; run.event = { k: 'flip', auto: true }; }
  }
}

export type Action = 'press' | 'release' | 'pull' | 'strike' | 'reheat' | 'flip';
/** The player's actions. `press` / `release` = the main button (bellows, a blow, dip and soak, the grindstone). */
export function act(run: Run, k: Knobs, a: Action) {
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
    if (a === 'reheat') { run.reheats++; run.move = 0; run.event = { k: 'reheat' }; run.phase = 'heat'; return; }
    if (a === 'flip') { run.face = (1 - run.face) as 0 | 1; run.flips++; run.temp = Math.max(0, run.temp - FLIP_COOL); run.event = { k: 'flip', auto: false }; return; }
    if (a === 'strike' || a === 'press') strike(run, k);
  } else if (run.phase === 'quench') {
    if (a === 'press' && !run.dipped) { dip(run, k); run.press = true; }
    else if (a === 'press') run.press = true;
    else if (a === 'release' && run.dipped) { run.press = false; if (run.soak > 0) endQuench(run); }
  } else if (run.phase === 'grind') {
    if (a === 'press') run.press = true;
    else if (a === 'release') run.press = false;
  }
}
/** Hold ←→ (dir -1 / 0 / 1), or put the hammer / the piece at a place (the mouse, a finger). */
export const moveTo = (run: Run, x: number) => { if (run.phase === 'forge' || run.phase === 'grind') run.pos = Math.max(0, Math.min(1, x)); };
/** Hold ↑↓ on the wheel (dir), or set the angle (a finger's height). */
export const tiltTo = (run: Run, a: number) => { if (run.phase === 'grind') run.angle = Math.max(0, Math.min(1, a)); };

/** The scores of the steps (0-1) and the quality (0-100). */
export function scoreOf(run: Run) {
  const heat = run.pulls.length ? Math.max(0, run.pulls.reduce((a, b) => a + b, 0) / run.pulls.length - Math.min(0.5, run.burn * 0.25)) : 0;
  const left = run.faces.flat().reduce((a, s) => a + Math.max(0, s), 0);
  const forge = Math.max(0, 1 - run.cracks * 0.15 - run.over * 0.08 - Math.max(0, run.reheats - 2) * 0.04 - left * 0.1);
  const quench = run.quenchQ, grind = run.grindQ;
  const q = run.repair ? 0.15 * heat + 0.4 * forge + 0.45 * grind : 0.2 * heat + 0.4 * forge + 0.15 * quench + 0.25 * grind;
  return { heat, forge, quench, grind, q: Math.round(100 * Math.max(0, Math.min(1, q))) };
}
