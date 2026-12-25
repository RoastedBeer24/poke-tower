// 대장일 미니게임 (Kingdom Come 2 style, owner's call): read the metal's colour and aim the work yourself; no gauge
// sweeps for you. Rules only, no UI (ui/components/ForgeGame.tsx draws it). Four steps:
//  1. 가열 (fire): hold to pump the bellows; the metal glows from dull red to white. Pull it out at the recipe's colour;
//     white-hot metal burns (a penalty while it stays there).
//  2. 단조 (anvil, 2026-12 remake, owner's call: it was too plain): the bar has two faces, each in segments that still
//     bulge over the finished shape, in blocks of work laid out by what is being made (`SHAPES`: a blade is drawn out
//     toward its tip, a coin pressed in the middle, a bell's rim beaten, fine work only tapped). The player moves the
//     hammer along the bar (←→, the mouse or a finger), HOLDS to raise it (the power swings 약 → 중 → 강 and back) and
//     lets go to strike: 1 / 2 / 3 blocks, one less on warm metal, cold metal cracks; more than is left thins the spot.
//     A blow on a seam splits between the two. The anvil rings in a steady beat (`BEAT_T`): blows on the beat build a
//     combo (no cooling from the blow, a better score), off the beat it breaks. A finished face turns over by itself
//     (or 뒤집기 any time). Back to the fire whenever.
//  3. 담금질 (trough): one press dips the piece and it cools by itself (owner's call, 2026-12: no timing, no holding).
//  4. 연마 (grindstone): hold to press the piece on the wheel; keep the pressure in the band until it is sharp. Too
//     hard burns the edge (owner's call, 2026-12: back to this from the sectioned edge with an angle).
// A repair (수리 의뢰) is heat + a short forging + grinding, no quench. Quality 0-100 sets the grade (forge.ts gradeOf).
import type { Recipe, Tuning } from './forge';

export type Phase = 'heat' | 'forge' | 'quench' | 'grind' | 'done';
export interface Knobs {
  band: [number, number];     // the colour to pull the metal out at (0-1)
  scatter: number;            // how far a blow can land from where it was aimed (fraction of the bar)
  seam: number;               // the part of a segment at each side where a blow splits with the neighbour
  moveSpeed: number;          // hammer position change per second while ←→ is held
  quenchBand: [number, number];
  airCool: number;            // cooling per second out of the fire
  grindBand: [number, number]; // the right pressure on the wheel (0-1)
  heatUp?: number;            // bellows heating, times (불의 명인)
  anvilCool?: number;         // cooling on the anvil, times (달군 쇠)
  edgeHeat?: number;          // how fast too hard a press burns the edge, times (물 숫돌)
  beatWin?: number;           // seconds either side of the anvil's beat that count as on it
  soak?: number;              // seconds the quench takes (the trough's steps)
}
/** How the work is laid out along the bar (by what is being made). */
export type ShapeId = 'blade' | 'disc' | 'hollow' | 'fine' | 'block';
export const SHAPES: Record<ShapeId, { name: string; tip: string; n: number; w: number[]; cap: number }> = {
  blade: { name: '칼날', tip: '끝으로 갈수록 세게 쳐서 길게 뽑아요', n: 6, w: [1, 1, 2, 2, 3, 4], cap: 5 },
  disc: { name: '둥근 판', tip: '가운데를 세게, 가장자리는 살살', n: 6, w: [1, 2, 4, 4, 2, 1], cap: 5 },
  hollow: { name: '속 빈 그릇', tip: '양 끝 테두리를 세게 두드려요', n: 5, w: [4, 2, 1, 2, 4], cap: 5 },
  fine: { name: '세공', tip: '모두 약하게, 살살 톡톡', n: 7, w: [1, 1, 1, 1, 1, 1, 1], cap: 2 },
  block: { name: '덩어리', tip: '고르게 두드려요', n: 5, w: [1, 1, 1, 1, 1], cap: 4 },
};
const SHAPE_OF: Record<string, ShapeId> = {
  sickle: 'blade', sword: 'blade', f_sharpbeak: 'blade', f_dragonfang: 'blade', pickaxe: 'blade', hoe: 'blade',
  coppercoin: 'disc', silvercoin: 'disc', goldcoin: 'disc', bottlecap: 'disc', goldcap: 'disc', mirror: 'disc', target: 'disc', shield: 'disc', f_metalcoat: 'disc',
  bell: 'hollow', silverbell: 'hollow', kettle: 'hollow', vase: 'hollow', crown: 'hollow', baitbox: 'hollow', can: 'hollow',
  m_blade: 'blade', m_shield: 'disc', m_crown: 'hollow', m_statue: 'block', // 걸작 (game/masterpiece.ts)
  nails: 'fine', hairpin: 'fine', jewel: 'fine', lock: 'fine', f_magnet: 'fine', copperspr: 'fine', reel: 'fine',
};
export const shapeOf = (r: Recipe): ShapeId => SHAPE_OF[r.tool ?? r.id] ?? 'block';
/** The anvil's beat (seconds) and the power of a blow from the raised hammer. */
export const BEAT_T = 0.8;
export const CHARGE_RATE = 1.5;     // the power gauge's speed (a full swing up = 1 / CHARGE_RATE s)
export const POWER_AT: [number, number] = [0.38, 0.74]; // 약 below, 중 between, 강 above
export const powerOf = (charge: number): 1 | 2 | 3 => charge < POWER_AT[0] ? 1 : charge < POWER_AT[1] ? 2 : 3;
export interface Run {
  phase: Phase; repair: boolean; t: number;
  /** 주괴 두드리기: heat + forging only (no quench, no grindstone) */
  bar?: boolean;
  temp: number; bellows: boolean;
  burn: number; pulls: number[];
  /** Work left on each face's segments (<0 = worked thin); `face` = the one up. */
  faces: number[][]; need: number[][]; face: 0 | 1;
  /** The hammer's (and on the wheel the piece's) place along the bar, 0-1; `move` = ←→ held (-1, 0, 1). */
  pos: number; move: number;
  /** What is being made, the raised hammer (`charging`; `swingT` runs the gauge, `charge` = its power 0-1), the anvil's
   *  beat clock and the combo of blows on it. */
  shape: ShapeId; charging: boolean; swingT: number; charge: number;
  beat: number; combo: number; bestCombo: number; onBeat: number;
  strikes: number; cracks: number; over: number; reheats: number; seams: number; flips: number;
  dipped: boolean; dipQ: number; soak: number; quenchQ: number;
  press: boolean;
  /** The grinding: how hard the piece is pressed (0-1), how sharp it is (1 = done), time burnt. */
  pressure: number; sharp: number; scorch: number; grindT: number; grindQ: number;
  rnd: () => number;
  /** What the last action did, for the picture and the sound (the UI clears it). */
  event: ForgeEvent | null;
}
export type ForgeEvent =
  | { k: 'pull'; q: number } | { k: 'burn' } | { k: 'strike'; seg: number; x: number; power: number; over: boolean; seam: boolean; warm: boolean; onBeat: boolean; combo: number }
  | { k: 'crack'; seg: number; x: number } | { k: 'flip'; auto: boolean } | { k: 'shaped' } | { k: 'reheat' }
  | { k: 'dip'; q: number } | { k: 'soaked'; q: number } | { k: 'sharp'; q: number };

export const BURN = 0.93;          // white heat: the metal burns
export const COLD = 0.3;           // below this a strike cracks the metal
export const SOAK = 1.2;           // seconds under water for a full quench
const HEAT_UP = 0.42, HEAT_IDLE = 0.07, STRIKE_COOL = 0.025, ANVIL_COOL = 0.06, FLIP_COOL = 0.02;
/** Pressing harder than this burns the edge. */
export const SCORCH_AT = 0.88;

/** The minigame's knobs from the recipe and the smith's skills and smithy (forge.ts tuning). */
export function knobs(r: Recipe, tune: Pick<Tuning, 'heatPad' | 'hammerSpeed' | 'hitTol' | 'quenchPad' | 'airCool'> & Partial<Tuning>): Knobs {
  const lo = Math.max(0.3, (r.heat[0] - tune.heatPad) / 100 + 0.12), hi = Math.min(BURN - 0.02, (r.heat[1] + tune.heatPad) / 100 + 0.12);
  const g = tune.grindPad ?? 0;
  return {
    band: [lo, hi],
    scatter: (0.012 + r.strikes * 0.0015) * tune.hammerSpeed,
    seam: Math.max(0.06, 0.26 - tune.hitTol * 0.5),
    moveSpeed: 0.75,
    quenchBand: [0.44 - tune.quenchPad / 100, 0.58 + tune.quenchPad / 100],
    airCool: tune.airCool * 0.13,
    grindBand: [0.45 - g, 0.75 + g],
    heatUp: tune.heatUp ?? 1, anvilCool: tune.anvilCool ?? 1,
    edgeHeat: tune.edgeHeat ?? 1,
    beatWin: 0.08 + tune.hitTol * 0.25,
    soak: tune.soak ?? SOAK,
  };
}

/** A new piece: `strikes` sets how much work it is, split over the two faces and laid out by its shape (`SHAPES`:
 *  each segment's share by weight, a little jitter from `rnd`); `rnd` also sets where a blow lands. */
export function newRun(r: Recipe, repair = false, rnd = Math.random): Run {
  const shape = shapeOf(r), sh = SHAPES[shape];
  const n = repair ? Math.min(4, sh.n) : sh.n;
  const w = repair ? sh.w.slice(Math.floor((sh.n - n) / 2), Math.floor((sh.n - n) / 2) + n) : sh.w;
  const units = Math.min(n * sh.cap, Math.max(n + 2, Math.round((repair ? r.strikes / 2 : r.strikes) * 2.4)));
  const front = Math.ceil(units * 0.6), back = units - front;
  const spread = (u: number) => {
    const need = Array.from({ length: n }, () => 0);
    const sum = w.reduce((a, b) => a + b, 0);
    for (let left = u; left > 0;) {
      // a weighted draw: heavier segments get more of the work
      let x = rnd() * sum, i = 0;
      while (i < n - 1 && x >= w[i]!) { x -= w[i]!; i++; }
      for (let tries = 0; need[i]! >= sh.cap && tries < n; tries++) i = (i + 1) % n;
      need[i]!++; left--;
    }
    return need;
  };
  const need = [spread(front), spread(back)];
  return {
    phase: 'heat', repair, bar: !!r.bar, t: 0, temp: 0.12, bellows: false, burn: 0, pulls: [],
    faces: need.map(a => [...a]), need, face: 0, pos: 0.5, move: 0,
    shape, charging: false, swingT: 0, charge: 0, beat: 0, combo: 0, bestCombo: 0, onBeat: 0,
    strikes: 0, cracks: 0, over: 0, reheats: 0, seams: 0, flips: 0,
    dipped: false, dipQ: 0, soak: 0, quenchQ: 0, press: false,
    pressure: 0, sharp: 0, scorch: 0, grindT: 0, grindQ: 0, rnd, event: null,
  };
}
/** The face that is up. */
export const segsOf = (run: Run) => run.faces[run.face]!;
const faceDone = (a: number[]) => a.every(s => s <= 0);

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
    run.beat += dt;
    if (run.charging) { run.swingT += dt * CHARGE_RATE; const c = run.swingT % 2; run.charge = c <= 1 ? c : 2 - c; }
  } else if (run.phase === 'quench') {
    if (!run.dipped) {
      run.temp = Math.max(0, run.temp - k.airCool * dt);
      if (run.temp < 0.2) dip(run, k);   // left too long: it goes in cold
    } else {
      run.temp = Math.max(0, run.temp - 0.5 * dt);
      run.soak += dt;
      if (run.soak >= (k.soak ?? SOAK)) endQuench(run);
    }
  } else if (run.phase === 'grind') {
    run.grindT += dt;
    run.pressure = Math.max(0, Math.min(1, run.pressure + (run.press ? 0.85 : -1.3) * dt));
    const [lo, hi] = k.grindBand;
    if (run.press) run.sharp += (run.pressure >= lo && run.pressure <= hi ? 0.36 : run.pressure > hi ? 0.22 : 0.06) * dt;
    if (run.pressure > SCORCH_AT) run.scorch += dt * (k.edgeHeat ?? 1);
    if (run.sharp >= 1) {
      run.grindQ = Math.max(0, 1 - Math.min(0.8, run.scorch * 0.5) - Math.min(0.3, Math.max(0, run.grindT - 3.6) * 0.06));
      run.event = { k: 'sharp', q: run.grindQ };
      run.press = false;
      run.phase = 'done';
    }
  }
}

function dip(run: Run, _k: Knobs) {
  run.dipQ = 1;
  run.dipped = true;
  run.event = { k: 'dip', q: run.dipQ };
}
function endQuench(run: Run) {
  run.quenchQ = 1;
  run.event = { k: 'soaked', q: run.quenchQ };
  run.phase = 'grind';
  run.pos = 0.5; run.move = 0;
}

/** Where the anvil's beat is: 0 = on it, growing to 0.5 half a beat away. */
export const beatOff = (run: Run) => { const ph = (run.beat % BEAT_T) / BEAT_T; return Math.min(ph, 1 - ph); };

/** One hammer blow where the hammer is (it may land a little off: `scatter`), as hard as it was raised (`charge`). */
function strike(run: Run, k: Knobs) {
  const segs = segsOf(run), n = segs.length;
  const x = Math.max(0, Math.min(0.9999, run.pos + (run.rnd() * 2 - 1) * k.scatter));
  const i = Math.floor(x * n), frac = x * n - i;
  run.charging = false;
  const onBeat = beatOff(run) * BEAT_T <= (k.beatWin ?? 0.12);
  run.strikes++;
  if (onBeat) { run.combo++; run.onBeat++; run.bestCombo = Math.max(run.bestCombo, run.combo); } else run.combo = 0;
  if (!onBeat || run.combo < 2) run.temp = Math.max(0, run.temp - STRIKE_COOL);   // a steady rhythm keeps the heat
  const raised = powerOf(run.charge);
  run.charge = 0; run.swingT = 0;
  if (run.temp < COLD) { run.combo = 0; run.cracks++; run.event = { k: 'crack', seg: i, x }; return; }
  const warm = run.temp < k.band[0] - 0.08;
  const power = Math.max(1, raised - (warm ? 1 : 0));
  // on a seam the blow splits with the neighbour (the bigger half to the segment hit)
  const j = frac < k.seam && i > 0 ? i - 1 : frac > 1 - k.seam && i < n - 1 ? i + 1 : -1;
  const parts: [number, number][] = j < 0 ? [[i, power]] : [[i, Math.ceil(power / 2)], [j, Math.floor(power / 2)]];
  if (j >= 0) run.seams++;
  let over = false;
  for (const [s, p] of parts) {
    if (p <= 0) continue;
    if (segs[s]! <= 0) { over = true; run.over++; segs[s] = segs[s]! - 1; }
    else if (p > segs[s]!) { over = true; run.over += p - segs[s]!; segs[s] = -1; }   // harder than needed: thinned
    else segs[s] = segs[s]! - p;
  }
  run.event = { k: 'strike', seg: i, x, power, over, seam: j >= 0, warm, onBeat, combo: run.combo };
  if (faceDone(segs)) {
    const other = run.faces[1 - run.face]!;
    if (faceDone(other)) {
      run.event = { k: 'shaped' };
      run.phase = run.bar ? 'done' : run.repair ? 'grind' : 'quench';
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
    if (a === 'reheat') { run.reheats++; run.move = 0; run.charging = false; run.charge = 0; run.swingT = 0; run.combo = 0; run.event = { k: 'reheat' }; run.phase = 'heat'; return; }
    if (a === 'flip') { run.face = (1 - run.face) as 0 | 1; run.flips++; run.temp = Math.max(0, run.temp - FLIP_COOL); run.event = { k: 'flip', auto: false }; return; }
    // hold = raise the hammer (the power swings), let go = the blow; `strike` = a blow at the power raised so far
    if (a === 'press') { run.charging = true; run.swingT = 0; run.charge = 0; }
    else if (a === 'release') { if (run.charging) strike(run, k); }
    else if (a === 'strike') strike(run, k);
  } else if (run.phase === 'quench') {
    if ((a === 'press' || a === 'strike') && !run.dipped) dip(run, k);
  } else if (run.phase === 'grind') {
    if (a === 'press') run.press = true;
    else if (a === 'release') run.press = false;
  }
}
/** Put the hammer at a place (the mouse, a finger). */
export const moveTo = (run: Run, x: number) => { if (run.phase === 'forge') run.pos = Math.max(0, Math.min(1, x)); };

/** The scores of the steps (0-1) and the quality (0-100). */
export function scoreOf(run: Run) {
  const heat = run.pulls.length ? Math.max(0, run.pulls.reduce((a, b) => a + b, 0) / run.pulls.length - Math.min(0.5, run.burn * 0.25)) : 0;
  const left = run.faces.flat().reduce((a, s) => a + Math.max(0, s), 0);
  // a steady rhythm earns up to 0.15 back (the share of blows on the beat)
  const rhythm = run.strikes ? run.onBeat / run.strikes : 0;
  const forge = Math.max(0, Math.min(1, 0.88 + 0.15 * rhythm - run.cracks * 0.15 - run.over * 0.07 - Math.max(0, run.reheats - 2) * 0.04 - left * 0.1));
  const quench = run.quenchQ, grind = run.grindQ;
  const q = run.bar ? 0.35 * heat + 0.65 * forge : run.repair ? 0.15 * heat + 0.4 * forge + 0.45 * grind : 0.2 * heat + 0.4 * forge + 0.15 * quench + 0.25 * grind;
  return { heat, forge, quench, grind, rhythm, q: Math.round(100 * Math.max(0, Math.min(1, q))) };
}
