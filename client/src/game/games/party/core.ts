// 포켓몬 파티 (design and every decision: docs/party.md): what all its minigames share. Pure and seeded. A minigame's state is plain JSON (numbers, strings, arrays, small objects), stepped 60 times a second: the host's copy is
// the one that counts, every other player runs the same rules ahead on its own copy (net.ts), so `step` may read nothing but the state and the inputs, and may take chance only from `rnd(s)`.
// Places are px on the stage's ground (16 = one cell of the town): x east, y south, z up; (0, 0) = the stage's middle.
import { BADGES } from './badges';
export type Level = 0 | 1 | 2;
export type Kind = 'ffa' | '2v2' | '1v3' | 'duel' | 'coop';
/** What a player holds this very tick: the stick (length 1 at most), the two buttons, and for a game played with the mouse / a finger where it points (px of the ground) with `a` = pressed. */
export interface Input { x: number; y: number; a: boolean; b: boolean; px?: number; py?: number }
export const NONE: Input = { x: 0, y: 0, a: false, b: false };
export type Anim = 'idle' | 'walk' | 'attack' | 'shoot' | 'hurt' | 'sleep' | 'charge' | 'swing' | 'hop' | 'rotate';
/** One player's Pokemon. f = the way it looks (radians, 0 east, PI/2 south); an / a0 = its gesture and the tick it began; out = the tick it dropped out (0 = in); st = can't act until this tick; pt = points; ba / bb = the buttons a tick ago. */
export interface Guy { x: number; y: number; z: number; vx: number; vy: number; vz: number; f: number; an: Anim; a0: number; out: number; st: number; pt: number; ba: boolean; bb: boolean }
/** Something that happened (sounds, effects, words): [tick, what, ...]. Kept for EV_KEEP ticks, so every snapshot carries the last ones; the screen plays each once (`evKey`). */
export type Ev = [number, string, ...(number | string)[]];
export interface Base {
  /** ticks since the start; below 0 = the count before it */ n: number; /** the chance's state */ r: number; g: Guy[]; ev: Ev[];
  /** the tick it was decided (0 = still open) */ end: number; /** how many ticks it lasts at most */ lim: number;
  /** each seat's side: 2v2 = 0 / 1, 1v3 = 0 for the one alone and 1 for the three; ffa and duels: the seat itself; together: all 0 */ tm: number[];
  /** seat by seat: how often its knack came off (숙련 배지, badges.ts) */ kn: number[];
  /** how hard a game played together is made: -1 with weak computers, 0 with ordinary ones, more with good ones and with every friend more (match.ts `hardOf`) */ hd: number;
}
export interface Setup { seed: number; /** how many play (4; a duel 2) */ seats?: number; tm?: number[]; /** seconds, when another length is wanted */ secs?: number; /** Base.hd */ hard?: number }
export type Mem = Record<string, number>;
/** a rectangle or a circle of the stage */
export interface MiniDef<S extends Base = Base> {
  id: string; name: string; kind: Kind; /** at most, seconds */ secs: number;
  /** what one wants, in one line */ goal: string;
  /** what each control does here (left out = not used) */ keys: { move?: string; a?: string; b?: string; point?: string }; /** the same two in a word, on a phone's buttons */ btn: { a?: string; b?: string }; /** the same for the one alone in a 1v3 (side 0), whose hands do something else */ one?: { keys: { move?: string; a?: string; b?: string }; btn: { a?: string; b?: string } }; /** the words on a phone's buttons where a seat's part changes on the way */ btnOf?: (s: S, me: number) => { a?: string; b?: string };
  /** lines for the rules window */ tips: string[];
  /** the state's own fields, and everybody at their places (`s.g` holds as many as play, all at 0,0) */
  init: (s: Base, o: Setup) => S;
  /** one tick (1/60 s) while it is open; sets `s.end = s.n` when it is decided */
  step: (s: S, i: Input[]) => void;
  /** goes on after it was decided (falling things land), without anybody's hand */
  after?: (s: S) => void;
  /** a computer player's hand; mem = its own notes (host only). Weak ones react late and miss; none knows what a player could not see. */
  bot: (s: S, me: number, lv: Level, mem: Mem) => Input;
  /** the higher the better, seat by seat (a side's members alike; together: 1 all = done, 0 = not) */
  score: (s: S) => number[];
  /** the number kept as a record for a seat, and how it is told; lower = the smaller the better */
  record?: { of: (s: S, me: number) => number; text: (n: number) => string; lower?: boolean };
  /** the number beside each name while it runs */ show?: (s: S, me: number) => string;
}
export const HZ = 60, READY = 3 * HZ, EV_KEEP = 24, OUTRO = Math.round(3.2 * HZ);
export const sec = (s: number) => Math.round(s * HZ);
const newGuy = (): Guy => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, f: Math.PI / 2, an: 'idle', a0: -READY, out: 0, st: 0, pt: 0, ba: false, bb: false });
export function newMini<S extends Base>(d: MiniDef<S>, o: Setup): S {
  const k = o.seats ?? (d.kind === 'duel' ? 2 : 4), tm = o.tm ?? Array.from({ length: k }, (_, i) => (d.kind === '2v2' ? i % 2 : d.kind === '1v3' ? (i ? 1 : 0) : d.kind === 'coop' ? 0 : i));
  return d.init({ n: -READY, r: (o.seed >>> 0) || 1, g: Array.from({ length: k }, newGuy), ev: [], end: 0, lim: sec(o.secs ?? d.secs), tm, hd: clamp(o.hard ?? 0, -1, 2.5), kn: Array(k).fill(0) as number[] }, o);
}
/** One tick of any minigame. */
export function stepMini<S extends Base>(d: MiniDef<S>, s: S, inputs: Input[]): void {
  s.n++; if (s.ev.length && s.ev[0]![0] < s.n - EV_KEEP) s.ev = s.ev.filter(e => e[0] >= s.n - EV_KEEP);
  if (s.n <= 0) { if (s.n === 0) tell(s, 'go'); return; }
  if (s.end) { d.after?.(s); return; }
  d.step(s, s.g.map((_, k) => inputs[k] ?? NONE));
  const kb = BADGES[d.id]; if (kb?.on) for (let i = s.ev.length - 1; i >= 0 && s.ev[i]![0] === s.n; i--) kb.on(s.ev[i]!, s as never, s.kn);
  s.g.forEach((g, k) => { g.ba = !!inputs[k]?.a; g.bb = !!inputs[k]?.b; });
  if (!s.end && s.n >= s.lim) s.end = s.n;
  if (s.end) tell(s, 'over');
}
/** decided, and shown long enough */
export const finished = (s: Base) => s.end > 0 && s.n >= s.end + OUTRO;
export const left = (s: Base) => Math.max(0, Math.ceil((s.lim - Math.max(0, s.end || s.n)) / HZ));
export const tell = (s: Base, what: string, ...a: (number | string)[]) => { s.ev.push([s.n, what, ...a.map(v => (typeof v === 'number' ? Math.round(v * 10) / 10 : v))]); };
export const evKey = (e: Ev) => e.slice(0, 3).join(':');
/** 1st = 1; the same score shares a place */
export function places(score: number[]): number[] { return score.map(v => 1 + score.filter(o => o > v + 1e-9).length); }

// ---------------- chance, out of the state
export function rnd(s: { r: number }): number { s.r = (s.r + 0x6d2b79f5) | 0; let t = Math.imul(s.r ^ (s.r >>> 15), 1 | s.r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const pick = <T>(s: { r: number }, l: readonly T[]): T => l[Math.floor(rnd(s) * l.length)]!;
export const range = (s: { r: number }, a: number, b: number) => a + rnd(s) * (b - a);
export function mixed<T>(s: { r: number }, l: readonly T[]): T[] { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [o[i], o[j]] = [o[j]!, o[i]!]; } return o; }
/** a bot's own chance (host only: never the state's) */
export const luck = (m: Mem) => { const q = { r: m.r ?? 7 }; const v = rnd(q); m.r = q.r; return v; };

// ---------------- bodies
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const turnTo = (a: number, b: number, k: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + clamp(d, -k, k); };
export const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const pose = (s: Base, g: Guy, an: Anim, again = false) => { if (g.an !== an || again) { g.an = an; g.a0 = s.n; } };
/** pressed this very tick */
export const tapA = (g: Guy, i: Input) => i.a && !g.ba, tapB = (g: Guy, i: Input) => i.b && !g.bb;
export const can = (s: Base, g: Guy) => !g.out && s.n >= g.st;
/** Walking: the stick pulls the speed towards `speed` px a second, `grip` = how fast (1 = at once, 0.03 = ice). In the air less so. Moves nothing yet: `move` does. */
export function walk(s: Base, g: Guy, i: Input, { speed = 92, grip = 0.28, air = 0.35 } = {}) {
  const on = can(s, g), x = on ? i.x : 0, y = on ? i.y : 0, l = Math.hypot(x, y), k = (g.z > 0.5 ? air : 1) * (on ? grip : Math.min(grip, 0.06));
  g.vx += (x * speed - g.vx) * k; g.vy += (y * speed - g.vy) * k;
  if (l > 0.1) g.f = Math.atan2(y, x) || 0; /* never -0: JSON has none */
  if (on && (g.an === 'walk' || g.an === 'idle')) pose(s, g, l > 0.1 ? 'walk' : 'idle');
  else if (on && s.n - g.a0 > 24 && g.an !== 'sleep') pose(s, g, l > 0.1 ? 'walk' : 'idle');
}
/** One tick of moving; falls by `fall` px a second a second down to `floor`. True on the tick it lands. */
export function move(g: Guy, { fall = 620, floor = 0 } = {}) {
  g.x += g.vx / HZ; g.y += g.vy / HZ; const was = g.z; if (g.z > floor || g.vz > 0) { g.vz -= fall / HZ; g.z += g.vz / HZ; }
  if (g.z <= floor && g.vz <= 0) { const down = was > floor + 0.01 && was >= g.z; g.z = floor; g.vz = 0; return down; } return false;
}
export function hop(s: Base, g: Guy, v = 190) { if (g.z > 0.5 || !can(s, g)) return false; g.vz = v; g.z = 0.6; tell(s, 'hop', s.g.indexOf(g)); return true; }
/** Pokemon don't stand in each other: they are pushed apart, and `push` of their speed into each other passes on. Told as 'bump' when it was hard. */
export function bump(s: Base, r = 9, push = 0.7) {
  for (let i = 0; i < s.g.length; i++) for (let j = i + 1; j < s.g.length; j++) {
    const a = s.g[i]!, b = s.g[j]!; if (a.out || b.out || Math.abs(a.z - b.z) > 14) continue; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 0.01; if (d >= r * 2) continue;
    dx /= d; dy /= d; const h = (r * 2 - d) / 2; a.x -= dx * h; a.y -= dy * h; b.x += dx * h; b.y += dy * h;
    const v = (a.vx - b.vx) * dx + (a.vy - b.vy) * dy; if (v > 0) { a.vx -= dx * v * push; a.vy -= dy * v * push; b.vx += dx * v * push; b.vy += dy * v * push; if (v > 60) tell(s, 'bump', i, (a.x + b.x) / 2, (a.y + b.y) / 2, v); }
  }
}
/** thrown off by a blow: away along (dx, dy) with v px a second, can't act for `t` ticks */
export function knock(s: Base, g: Guy, dx: number, dy: number, v: number, t = 24, up = 0) { const l = Math.hypot(dx, dy) || 1; g.vx = dx / l * v; g.vy = dy / l * v; if (up) { g.vz = up; g.z = Math.max(g.z, 0.6); } g.st = Math.max(g.st, s.n + t); pose(s, g, 'hurt', true); }
/** a push at whoever stands before: reach px, within `wide` radians; tells whom it caught */
export function shove(s: Base, me: number, { reach = 24, wide = 1.1, v = 230, t = 20, up = 0, foe = (k: number) => s.tm[k] !== s.tm[me] } = {}): number[] {
  const g = s.g[me]!, hit: number[] = []; pose(s, g, 'attack', true); tell(s, 'shove', me, g.x, g.y, g.f);
  s.g.forEach((o, k) => { if (k === me || o.out || !foe(k) || Math.abs(o.z - g.z) > 16) return; const dx = o.x - g.x, dy = o.y - g.y, d = Math.hypot(dx, dy); if (d > reach + 9 || Math.abs(turnTo(0, Math.atan2(dy, dx) - g.f, Math.PI)) > wide) return; knock(s, o, dx + Math.cos(g.f) * 6, dy + Math.sin(g.f) * 6, v, t, up); hit.push(k); tell(s, 'hit', k, o.x, o.y); });
  return hit;
}
export const inBox = (g: Guy, x0: number, y0: number, x1: number, y1: number) => { if (g.x < x0) { g.x = x0; g.vx = Math.max(0, g.vx); } if (g.x > x1) { g.x = x1; g.vx = Math.min(0, g.vx); } if (g.y < y0) { g.y = y0; g.vy = Math.max(0, g.vy); } if (g.y > y1) { g.y = y1; g.vy = Math.min(0, g.vy); } };
export const inDisc = (g: Guy, r: number, cx = 0, cy = 0, ky = 1) => { const dx = g.x - cx, dy = (g.y - cy) / ky, d = Math.hypot(dx, dy); if (d > r) { g.x = cx + dx / d * r; g.y = cy + dy / d * r * ky; const nx = dx / d, ny = dy / d, v = g.vx * nx + g.vy * ny; if (v > 0) { g.vx -= nx * v; g.vy -= ny * v; } } };
/** the stick towards a place (a bot's), 0 when `near` px off */
export const toward = (g: { x: number; y: number }, x: number, y: number, near = 4): { x: number; y: number } => { const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy); return d < near ? { x: 0, y: 0 } : { x: dx / d * Math.min(1, d / 14), y: dy / d * Math.min(1, d / 14) }; };
/** n places in a ring */
export const ring = (n: number, r: number, ky = 0.72, turn = -Math.PI / 2) => Array.from({ length: n }, (_, k) => ({ x: Math.cos(turn + k / n * Math.PI * 2) * r, y: Math.sin(turn + k / n * Math.PI * 2) * r * ky }));
/** stand the players at their places, looking at the middle (or `f`) */
export const seat = (s: Base, at: { x: number; y: number }[], f?: number) => s.g.forEach((g, k) => { const p = at[k % at.length]!; g.x = p.x; g.y = p.y; g.f = f ?? Math.atan2(-p.y, -p.x); });

// ---------------- an input as it goes over the wire: the same steps are used by the hand that made it, or the two copies would run apart
export const quant = (i: Input): Input => { const l = Math.hypot(i.x, i.y), k = l > 1 ? 1 / l : 1, q = (v: number) => Math.round(v * k * 8) / 8; return { x: q(i.x), y: q(i.y), a: !!i.a, b: !!i.b, ...(i.px !== undefined ? { px: Math.round(i.px), py: Math.round(i.py ?? 0) } : {}) }; };
export const packIn = (i: Input): number[] => { const v = (Math.round(i.x * 8) + 8) * 17 + Math.round(i.y * 8) + 8, n = v * 4 + (i.a ? 1 : 0) + (i.b ? 2 : 0); return i.px === undefined ? [n] : [n, i.px, i.py ?? 0]; };
export const readIn = (l: unknown): Input => { if (!Array.isArray(l) || !Number.isInteger(l[0]) || l[0] < 0 || l[0] >= 17 * 17 * 4) return NONE; const n = l[0] as number, v = n >> 2, x = Math.floor(v / 17) - 8, y = (v % 17) - 8, p = (q: unknown) => (typeof q === 'number' && Number.isFinite(q) ? clamp(q, -2000, 2000) : 0); return { x: x / 8, y: y / 8, a: !!(n & 1), b: !!(n & 2), ...(l.length > 2 ? { px: p(l[1]), py: p(l[2]) } : {}) }; };

/** what the controls do for this seat */
export const handsOf = (d: MiniDef, tm: number[], me: number): Pick<MiniDef, 'keys' | 'btn'> => (d.one && me >= 0 && tm[me] === 0 ? d.one : d);
