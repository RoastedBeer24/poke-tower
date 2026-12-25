// The throw of the catch window (ui/components/CatchGame.tsx), Pokemon GO style (owner's call, 2026-12 remake): pure
// physics with no UI, tested by tests/catchThrow.test.ts. The stage is upright, 180 x 320 units. A ball flies through a
// shallow perspective scene: X sideways, Y up from the ground, z away from the player (0 = the player, 1 = the Pokemon).
// The flick's speed sets how far it goes, its slant the side, the wound-up spin how much it bends; a throw that is too
// weak lands short and rolls, one that is too strong flies over. The Pokemon stands still and now and then jumps or
// attacks (nextAct); a ball that reaches it during an attack is knocked away.
export const STAGE_W = 180, STAGE_H = 320;
export const CX = STAGE_W / 2, CY = 170, R = 40;   // the target circle
export const REST_X = CX, REST_Y = STAGE_H - 28;   // where the ball waits
export const PLATE_Y = 214;                        // the Pokemon's feet
/** Perspective: the size of things at depth z (1 at the player, half at the Pokemon). */
export const persp = (z: number) => 1 / (1 + Math.max(-0.5, z));
const HORIZON = 2 * PLATE_Y - REST_Y;              // so the ground is at REST_Y for z 0 and at PLATE_Y for z 1
export const groundY = (z: number) => HORIZON + (REST_Y - HORIZON) * persp(z);
/** A point of the scene on the stage. */
export const project = (X: number, Y: number, z: number) => { const k = persp(z); return { x: CX + X * k, y: groundY(z) - Y * k, k }; };

// The flick: its speed is the fastest ~60 ms stretch of the last PEAK_MS (a mouse often stops a moment before the button
// comes up).
export const PEAK_MS = 260, MIN_FLICK = 0.12;
const WIN_MIN = 18, WIN_MAX = 90;
export type Sample = [t: number, x: number, y: number];
export function flickOf(samples: Sample[], tUp: number): { vx: number; vy: number } | null {
  const q = samples.filter(a => tUp - a[0] <= PEAK_MS);
  let best: { vx: number; vy: number } | null = null;
  for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) {
    const dt = q[j]![0] - q[i]![0];
    if (dt < WIN_MIN || dt > WIN_MAX) continue;
    const vx = (q[j]![1] - q[i]![1]) / dt, vy = (q[j]![2] - q[i]![2]) / dt;
    if (!best || vy < best.vy) best = { vx, vy };
  }
  if (!best && q.length >= 2) { const a = q[0]!, b = q[q.length - 1]!, dt = Math.max(16, b[0] - a[0]); best = { vx: (b[1] - a[1]) / dt, vy: (b[2] - a[2]) / dt }; }
  return best;
}

/** The flick speed (stage units a ms) that lands dead centre, and the flight time then. */
export const V_REF = 0.75, T_REF = 560;
/** The assist: a flick's speed is pulled toward V_REF by this power inside the forgiving band (1 = none). */
const ASSIST = 0.6;
const LIFT = 230;                                   // how high a ball with endless speed would pass the Pokemon
const TARGET_Y = (PLATE_Y - CY) / persp(1);         // the circle's centre, in scene units
const G_REF = LIFT - TARGET_Y;                      // the drop at the reference speed
/** The speed after the assist, over V_REF. */
export const pace = (v: number) => { const r = v / V_REF; return r <= 0 ? 0 : r < 0.4 ? Math.pow(0.4, ASSIST) * (r / 0.4) : r > 2.6 ? Math.pow(2.6, ASSIST) * (r / 2.6) : Math.pow(r, ASSIST); };

/** A curveball needs this much winding; from there to SPIN_FULL turns it bends more and more. */
export const SPIN_MIN = 0.75, SPIN_FULL = 2.5;
/** How far a ball wound `turns` (signed) bends by the time it reaches the Pokemon, in stage units. */
export function bendOf(turns: number): number {
  const a = Math.abs(turns);
  if (a < SPIN_MIN) return 0;
  return Math.sign(turns) * R * (0.6 + 0.75 * Math.min(1, (a - SPIN_MIN) / (SPIN_FULL - SPIN_MIN)));
}

/** One throw: everything about it is settled when the ball leaves the hand (the ring's size too). `T` = ms to the Pokemon. */
export interface Shot { X0: number; Y0: number; VX: number; VY: number; g: number; T: number; bend: number; turns: number; ring: number }
export function launch(o: { x: number; y: number; v: number; slope: number; turns: number; ring: number }): Shot {
  const p = pace(o.v), T = T_REF / Math.max(0.05, p);
  const land = o.x + o.slope * (o.y - CY);          // where the flick's line meets the circle's height
  const X0 = o.x - CX, Y0 = Math.max(0, REST_Y - o.y);
  const g = (2 * G_REF) / (T_REF * T_REF);
  // the lift doesn't add up with a high release: every ball at the reference pace passes the centre
  return { X0, Y0, VX: ((land - CX) / persp(1) - X0) / T, VY: (LIFT - Y0) / T, g, T, bend: bendOf(o.turns), turns: o.turns, ring: o.ring };
}
/** The straight throw of the space bar: at (x, y), any speed exactly right. */
export const launchAt = (x: number, y: number, ring: number): Shot => {
  const v = V_REF * Math.pow(Math.sqrt(G_REF / Math.max(20, LIFT - (PLATE_Y - y) / persp(1))), 1 / ASSIST);
  return launch({ x: REST_X, y: REST_Y, v, slope: (x - REST_X) / (REST_Y - CY), turns: 0, ring });
};
export interface BallPos { X: number; Y: number; z: number; x: number; y: number; k: number }
/** Where the ball is `t` ms after the release (before it lands or arrives). */
export function ballAt(s: Shot, t: number): BallPos {
  const p = t / s.T;
  const X = s.X0 + s.VX * t + (s.bend / persp(1)) * p * p, Y = s.Y0 + s.VY * t - (s.g * t * t) / 2;
  return { X, Y, z: p, ...project(X, Y, p) };
}
/** When and how the flight ends: at the Pokemon's depth, or on the ground before it. */
export function arrival(s: Shot): { t: number; short: boolean; x: number; y: number } {
  // the ground: Y(t) = 0
  const tg = (s.VY + Math.sqrt(s.VY * s.VY + 2 * s.g * s.Y0)) / s.g;
  const short = tg < s.T * 0.985, t = short ? tg : s.T, b = ballAt(s, t);
  return { t, short, x: b.x, y: b.y };
}

/** A ball after its throw is over (missed, rolled, knocked away): stepped frame by frame, bouncing on the ground. */
export interface Loose { X: number; Y: number; z: number; vX: number; vY: number; vz: number; g: number; bounces: number }
export function loosen(s: Shot, t: number, knocked = 0): Loose {
  const b = ballAt(s, t), vX = s.VX + (2 * s.bend * t) / (persp(1) * s.T * s.T), vY = s.VY - s.g * t;
  return knocked
    ? { X: b.X, Y: Math.max(1, b.Y), z: b.z, vX: knocked * 0.32, vY: 0.42, vz: -0.55 / s.T, g: s.g * 1.4, bounces: 0 }
    : { X: b.X, Y: Math.max(0, b.Y), z: b.z, vX, vY, vz: 1 / s.T, g: s.g, bounces: 0 };
}
/** Moves it on by dt ms; true = it touched the ground hard enough to raise dust. */
export function stepLoose(b: Loose, dt: number): boolean {
  let hit = false;
  for (let left = dt; left > 0; left -= 8) {
    const d = Math.min(8, left);
    b.vY -= b.g * d; b.X += b.vX * d; b.Y += b.vY * d; b.z = Math.max(-0.3, b.z + b.vz * d);
    if (b.Y <= 0) {
      b.Y = 0;
      if (b.vY < -0.12) { hit = hit || b.vY < -0.25; b.vY *= -0.45; b.vX *= 0.7; b.vz *= 0.7; b.bounces++; }
      else { b.vY = 0; const f = Math.pow(0.994, d); b.vX *= f; b.vz *= f; }
    }
  }
  return hit;
}

// The ring only shrinks, then starts again full (Pokemon GO). Its size counts as it was when the ball left the hand.
export const RING_MS = 1700;
export const ringAt = (t: number) => 1 - 0.95 * ((((t % RING_MS) + RING_MS) % RING_MS) / RING_MS);

// What the Pokemon does while it waits: a jump (the circle goes up with it) or an attack (a ball that comes then is knocked
// away). Both show a wind-up first, so the time to throw is as it ends.
export type ActKind = 'jump' | 'attack';
export interface Act { kind: ActKind; t0: number; dir: number }
export const ACT_WIND = 320, ACT_MS: Record<ActKind, number> = { jump: 900, attack: 1050 };
/** The next action after `now`: about every `every` ms (0 = never), `attack` = the share of attacks. */
export function nextAct(now: number, every: number, attack: number, r: () => number = Math.random): Act | null {
  if (every <= 0) return null;
  const kind: ActKind = r() < attack ? 'attack' : 'jump';
  return { kind, t0: now + every * (0.55 + 0.9 * r()), dir: r() < 0.5 ? -1 : 1 };
}
export interface Pose { up: number; side: number; sx: number; sy: number; striking: boolean; busy: boolean }
const STILL: Pose = { up: 0, side: 0, sx: 1, sy: 1, striking: false, busy: false };
/** How the Pokemon stands at `now` (stage units up / sideways, stretch, whether it is striking). */
export function poseAt(a: Act | null, now: number): Pose {
  if (!a || now < a.t0 || now >= a.t0 + ACT_MS[a.kind]) return STILL;
  const t = now - a.t0;
  if (t < ACT_WIND) { const q = Math.sin((t / ACT_WIND) * Math.PI / 2); return { up: 0, side: a.kind === 'attack' ? -a.dir * 5 * q : 0, sx: 1 + 0.08 * q, sy: 1 - 0.14 * q, striking: false, busy: true }; }
  const p = (t - ACT_WIND) / (ACT_MS[a.kind] - ACT_WIND);
  if (a.kind === 'jump') return { up: 38 * Math.sin(Math.PI * p), side: 0, sx: 0.96, sy: 1.05, striking: false, busy: true };
  const q = Math.sin(Math.PI * Math.min(1, p * 1.15));
  return { up: 6 * q, side: a.dir * 13 * q, sx: 1 + 0.16 * q, sy: 1 + 0.16 * q, striking: p < 0.88, busy: true };
}

/** Where a throw ended against the Pokemon: `dist` = from the circle's centre over its radius. */
export function judge(s: Shot, pose: Pose): { dist: number; knocked: boolean } {
  const a = arrival(s);
  if (a.short) return { dist: 9, knocked: false };
  const dist = Math.hypot(a.x - (CX + pose.side), a.y - (CY - pose.up)) / R;
  return { dist, knocked: pose.striking && dist <= 1.15 };
}
