// How a Pokemon with a body of its own goes about (the 3D trial, mon3d.ts): not from cell to cell as the sprites do, but where it likes, the way it is facing, at its own pace. Pure (no drawing, no map code): Town.tsx asks it every frame.
// Places are in tiles (as Actor.fx / fy: a whole number = the middle of a cell). heading 0 = to the south (towards us), growing by the west: forward = (-sin, cos). A body only ever goes FORWARD: to go elsewhere it turns first, so its feet fit the ground.
export interface Look { x: number; y: number; /** how high its eyes are over ours, tiles */ up?: number }
export interface Kind { /** tiles a second its own walk and run go by (0 = it has none) */ walk: number; run: number; /** half its width, tiles */ r: number; quirks: string[]; sleeps: boolean; cries: boolean; blinks: boolean }
export interface Deed { name: string; t: number; len: number }
export interface Body {
  x: number; y: number; h: number; v: number; w: number; /** where it is going, how fast, how near is near enough */ goal: { x: number; y: number; v: number; near: number } | null;
  /** the way it wants to face while it stands */ face: number | null; look: Look | null; yaw: number; pitch: number; lookAt: number; roll: number; lean: number; z: number; vz: number; hops: number; squash: number;
  walk: number; run: number; nap: number; step: number; t: number; deed: Deed | null; blink: number; blinkAt: number; doing: 'rest' | 'go' | 'nap' | 'flee' | 'meet'; until: number; stillAt: number; with: Body | null; shut: number;
  trail: { x: number; y: number; hop?: boolean }[]; met: number; /** (Town.tsx) until when it is being pushed past; the hop it has answered */ /** half its width (Kind.r) */ r: number; pushed?: number; hopped?: number; /** (partner) seconds it has been shut off from you; when it last looked for its way */ lost?: number; plan?: number;
}
export interface Env { now: number; me: { x: number; y: number; moving: boolean } | null; /** may it stand on that cell? */ free: (cx: number, cy: number) => boolean; /** may it take a way of its own over that cell? (not over a ledge you leapt or a bridge: there only the way you went will do; without it: as `free`) */ short?: (cx: number, cy: number) => boolean; others: Body[]; rnd: () => number; calm?: boolean }
const PI = Math.PI, wrap = (a: number) => { a %= PI * 2; return a > PI ? a - PI * 2 : a < -PI ? a + PI * 2 : a; }, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const headingTo = (dx: number, dy: number) => Math.atan2(-dx, dy);
export const newBody = (x: number, y: number, h: number, now: number, rnd: () => number): Body => ({ x, y, h, v: 0, w: 0, goal: null, face: null, look: null, yaw: 0, pitch: 0, lookAt: 0, roll: 0, lean: 0, z: 0, vz: 0, hops: 0, squash: 0, walk: 0, run: 0, nap: 0, step: rnd() * 4, t: rnd() * 8, deed: null, blink: -1, blinkAt: now + rnd() * 4000, doing: 'rest', until: now + 400 + rnd() * 2600, stillAt: now, with: null, shut: 0, trail: [], met: 0, r: 0.4 });
export const hop = (b: Body, n = 1) => { if (b.z <= 0 && b.vz <= 0) b.vz = 2.6; b.hops = n - 1; };
const say = (b: Body, name: string, len: number) => { if (!b.deed) b.deed = { name, t: 0, len }; };
/** a straight way with nothing in it */
export function clear(e: Env, x0: number, y0: number, x1: number, y1: number): boolean { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 0.25)); for (let i = 1; i <= n; i++) { const cx = Math.round(x0 + (x1 - x0) * i / n), cy = Math.round(y0 + (y1 - y0) * i / n); if ((cx !== Math.round(x0) || cy !== Math.round(y0)) && !e.free(cx, cy)) return false; } return true; }

/** the body itself: turning, going, looking, hopping. `len(name)` = how long a motion is. */
export function move(b: Body, k: Kind, e: Env, dt: number, force = false) {   // dt in seconds
  dt = Math.min(dt, 0.1); b.t += dt; b.r = k.r; let want = b.face, speed = 0;
  if (b.goal) { const dx = b.goal.x - b.x, dy = b.goal.y - b.y, d = Math.hypot(dx, dy); if (d <= b.goal.near) { b.goal = null; b.stillAt = e.now; } else { want = headingTo(dx, dy); const off = Math.abs(wrap(want - b.h)); speed = b.goal.v * (off > 1.25 ? (b.goal.v > 3 ? 0.3 : 0.12) : Math.max(0.3, Math.cos(off))) * clamp((d - b.goal.near) * 2.2 + 0.18, 0, 1); /* near its mark and not quite facing it: slower, never round and round it */ if (d < 0.6 && off > 0.5) speed *= 0.35; } }
  if (b.nap > 0.4) { speed = 0; want = null; }
  // it turns: quickly on the spot, in a bow while it goes; large ones take their time
  const agile = clamp(11 - k.r * 7, 4.5, 9.5) * (1 + Math.min(1, b.v / 6)), dh = want === null ? 0 : wrap(want - b.h), tw = clamp(dh * 7, -agile, agile); b.w += clamp(tw - b.w, -agile * 7 * dt, agile * 7 * dt); b.h = wrap(b.h + b.w * dt);
  b.v += clamp(speed - b.v, -14 * dt, (speed > 3 ? 26 : 6) * dt); if (b.v < 0.01) b.v = 0;
  let nx = b.x - Math.sin(b.h) * b.v * dt, ny = b.y + Math.cos(b.h) * b.v * dt;
  if (!force) { const m = Math.min(0.24, k.r * 0.5), bad = (x: number, y: number) => { const cx = Math.round(x + Math.sign(x - b.x) * m), cy = Math.round(y + Math.sign(y - b.y) * m), ox = Math.round(b.x), oy = Math.round(b.y); return (cx !== ox || cy !== oy) && !((cx === ox || e.free(cx, oy)) && (cy === oy || e.free(ox, cy)) && e.free(cx, cy)); };
    if (bad(nx, ny)) { if (!bad(nx, b.y)) ny = b.y; else if (!bad(b.x, ny)) nx = b.x; else { nx = b.x; ny = b.y; } b.v *= 0.9; b.shut += dt; if (b.shut > 0.5) { b.goal = null; b.shut = 0; b.doing = 'rest'; b.until = e.now + 300 + e.rnd() * 900; } } else b.shut = Math.max(0, b.shut - dt * 0.5);
    // room for one another
    if (e.me) { const dx = nx - e.me.x, dy = ny - e.me.y, d = Math.hypot(dx, dy), g = 0.34 + k.r * 0.7; if (d > 0.001 && d < g) { const p = Math.min(1, dt * 3) * (g - d), px = nx + dx / d * p, py = ny + dy / d * p; if (!bad(px, py)) { nx = px; ny = py; } } }
    for (const o of e.others) { if (o === b) continue; const dx = nx - o.x, dy = ny - o.y, d = Math.hypot(dx, dy), g = 0.24 + (k.r + o.r) * 0.72; if (d > 0.001 && d < g) { const p = Math.min(1, dt * 4) * (g - d) * 0.5, s = b.v > 0.1 ? 1.1 : 0.15 /* on its way it goes round by the side, not head on */, px = nx + (dx - dy * s) / d * p, py = ny + (dy + dx * s) / d * p; if (!bad(px, py)) { nx = px; ny = py; } } } }
  b.x = nx; b.y = ny;
  // the gait: how much of the walk and of the run shows, the legs by the ground gone over (turning on the spot takes steps too)
  const turning = Math.min(0.55, Math.abs(b.w) / 9), own = k.walk || 1, fast = k.run ? clamp((b.v - own * 1.9) / Math.max(0.6, k.run * 0.45), 0, 1) : 0, wk = clamp(Math.max(b.v / (own * 0.55), turning), 0, 1), f = 1 - Math.exp(-dt * 9);
  b.walk += (wk * (1 - fast) - b.walk) * f; b.run += (wk * fast - b.run) * f; b.step += dt * (fast > 0.5 && k.run ? clamp(b.v / k.run, 0.6, 1.7) : clamp(Math.max(b.v, turning * own) / own, 0.55, 2.7)) * (b.v > 0.05 || turning > 0.05 ? 1 : 0.6);
  // leaning into a bend, forward as it sets off, back as it stops
  const g2 = 1 - Math.exp(-dt * 7); b.roll += (clamp(-b.w * b.v * 0.022, -0.2, 0.2) - b.roll) * g2; b.lean += (clamp((speed - b.v) * 0.05, -0.12, 0.14) - b.lean) * g2;
  // hops
  if (b.vz !== 0 || b.z > 0) { b.vz -= 17 * dt; b.z += b.vz * dt; if (b.z <= 0 && b.vz < 0) { b.z = 0; b.squash = 0.16; if (b.hops > 0) { b.hops--; b.vz = 2.3; } else b.vz = 0; } } b.squash *= Math.exp(-dt * 9);
  // the head: to what it looks at, in quick turns with rests between them; ahead of the body in a bend
  let ty = clamp(b.w * 0.12, -0.5, 0.5), tp = 0; if (b.look && b.nap < 0.3) { const dx = b.look.x - b.x, dy = b.look.y - b.y, a = wrap(headingTo(dx, dy) - b.h), d = Math.max(0.6, Math.hypot(dx, dy)); if (Math.abs(a) < 2.1) { ty = clamp(a, -0.85, 0.85); tp = clamp(Math.atan2(b.look.up ?? 0, d), -0.5, 0.45); } }
  const g3 = 1 - Math.exp(-dt * 10); b.yaw += (ty - b.yaw) * g3; b.pitch += (tp - b.pitch) * g3;
  b.nap += ((b.doing === 'nap' ? 1 : 0) - b.nap) * (1 - Math.exp(-dt * 2.6));
  if (b.deed && (b.deed.t += dt) >= b.deed.len) b.deed = null;
  if (b.blink >= 0) { if ((b.blink += dt) > 0.17) { b.blink = -1; b.blinkAt = e.now + (e.rnd() < 0.2 ? 160 : 1500 + e.rnd() * 4200); } } else if (k.blinks && e.now > b.blinkAt && b.nap < 0.5) b.blink = 0;
}
/** what it does with itself while it stands: a look round, a quirk of its own, a cry, a hop, a step to face another way */
function idle(b: Body, k: Kind, e: Env, len: (n: string) => number) {
  if (e.now < b.lookAt) return; const r = e.rnd(); b.lookAt = e.now + 500 + e.rnd() * 1500;
  const near = e.others.filter(o => o !== b && Math.hypot(o.x - b.x, o.y - b.y) < 3.2);
  if (r < 0.3 && e.me && Math.hypot(e.me.x - b.x, e.me.y - b.y) < 4) b.look = { x: e.me.x, y: e.me.y, up: 0.5 };
  else if (r < 0.48 && near.length) { const o = near[Math.floor(e.rnd() * near.length)]!; b.look = o; }
  else if (r < 0.66) { const a = b.h + (e.rnd() - 0.5) * 2; b.look = { x: b.x - Math.sin(a) * 2, y: b.y + Math.cos(a) * 2, up: (e.rnd() - 0.45) * 1.4 }; }
  else if (r < 0.74) b.look = null;
  else if (r < 0.86 && k.quirks.length) { const q = k.quirks[Math.floor(e.rnd() * k.quirks.length)]!; say(b, q, len(q)); b.look = null; }
  else if (r < 0.93) b.face = wrap(b.h + (e.rnd() - 0.5) * 2.2);
  else if (r < 0.97 && k.cries) say(b, 'cry', len('cry'));
  else if (k.r < 0.62 && !e.calm) hop(b, 1 + Math.floor(e.rnd() * 2));
}
export type Temper = 'shy' | 'bold' | 'sleep' | undefined;
/** a wild one: strolls, dashes, calls on others, looks about, naps; shy ones keep away from you, bold ones come up */
export function wild(b: Body, k: Kind, e: Env, o: { home: { x: number; y: number }; range: number; temper: Temper; held: boolean; len: (n: string) => number }) {
  const me = e.me, gap = me ? Math.hypot(me.x - b.x, me.y - b.y) : 99, rest = (ms: number) => { b.goal = null; b.doing = 'rest'; b.until = e.now + ms; b.with = null; };
  if (o.held) { b.goal = null; b.doing = 'rest'; b.until = e.now + 900; if (me) { b.face = headingTo(me.x - b.x, me.y - b.y); b.look = { x: me.x, y: me.y, up: 0.5 }; } return; }
  if (o.temper === 'sleep') { b.doing = 'nap'; return; }
  const spot = (x: number, y: number) => Math.hypot(x - o.home.x, y - o.home.y) <= o.range + 0.5 && e.free(Math.round(x), Math.round(y)) && clear(e, b.x, b.y, x, y);
  const go = (x: number, y: number, v: number, doing: Body['doing'], near = 0.12) => { b.goal = { x, y, v, near }; b.doing = doing; b.face = null; b.until = e.now + 9000; };
  const stroll = clamp((k.walk || 1.1) * 1.25, 0.75, 1.7), dash = clamp(k.run || stroll * 2.4, 2.6, 4.6);
  if (o.temper === 'shy' && gap < 2.6 && b.doing !== 'flee' && me) { let best: [number, number] | null = null, far = gap; for (let i = 0; i < 14; i++) { const a = e.rnd() * PI * 2, d = 1.5 + e.rnd() * 2.5, x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d, q = Math.hypot(x - me.x, y - me.y); if (q > far && spot(x, y)) { far = q; best = [x, y]; } } if (best) { b.deed = null; go(best[0], best[1], dash, 'flee'); return; } }
  if (o.temper === 'bold' && gap < 4 && gap > 1.7 && b.doing === 'rest' && me && e.now > b.met) { const a = Math.atan2(b.y - me.y, b.x - me.x), x = me.x + Math.cos(a) * 1.35, y = me.y + Math.sin(a) * 1.35; if (spot(x, y)) { b.met = e.now + 7000 + e.rnd() * 8000; go(x, y, stroll * 1.5, 'meet', 0.2); return; } b.met = e.now + 2000; }
  if (b.goal) { if (b.doing === 'meet' && b.with) { const w = b.with, a = Math.atan2(b.y - w.y, b.x - w.x), d = 0.4 + (k.r + w.r) * 0.85; b.goal.x = w.x + Math.cos(a) * d; b.goal.y = w.y + Math.sin(a) * d; } if (b.doing === 'go' && e.now > b.lookAt) { b.lookAt = e.now + 900 + e.rnd() * 2400; b.look = e.rnd() < 0.35 && gap < 4 && me ? { x: me.x, y: me.y, up: 0.5 } : null; } if (e.now > b.until) rest(500); return; }
  if (b.doing === 'meet') { const w = b.with; if (w) { b.face = headingTo(w.x - b.x, w.y - b.y); b.look = w; if (w.doing === 'rest' && !w.goal) { w.face = headingTo(b.x - w.x, b.y - w.y); w.look = b; w.until = Math.max(w.until, e.now + 2200); w.lookAt = e.now + 1500; } if (e.rnd() < 0.6 && !e.calm && k.r < 0.62) hop(b, 2); else if (k.cries) say(b, 'cry', o.len('cry')); } else if (me) { b.face = headingTo(me.x - b.x, me.y - b.y); b.look = { x: me.x, y: me.y, up: 0.5 }; if (e.rnd() < 0.5 && !e.calm) hop(b, 2); } b.lookAt = e.now + 1600; const ww = b.with; rest(1600 + e.rnd() * 1900); b.face = ww ? headingTo(ww.x - b.x, ww.y - b.y) : b.face; return; }
  if (b.doing === 'go' || b.doing === 'flee') { rest(e.rnd() < 0.3 ? 250 : 500 + e.rnd() * 2100); if (e.rnd() < 0.45) b.face = (e.rnd() - 0.5) * 2.4; /* more often than not it ends up turned our way */ b.lookAt = e.now + 300; return; }
  if (b.doing === 'nap') { if (e.now > b.until || gap < 1.6) { b.doing = 'rest'; b.until = e.now + 1200; } return; }
  if (e.now < b.until || b.deed) { idle(b, k, e, o.len); return; }
  // what next?
  const r = e.rnd(), slow = e.calm ? 2.2 : 1; if (r < 0.06 && k.sleeps && !e.calm) { b.doing = 'nap'; b.until = e.now + 9000 + e.rnd() * 9000; b.look = null; return; }
  if (r < 0.26) { const l = e.others.filter(q => q !== b && q.nap < 0.2 && q.doing === 'rest' && Math.hypot(q.x - b.x, q.y - b.y) < 5 && clear(e, b.x, b.y, q.x + (b.x - q.x) * 0.3, q.y + (b.y - q.y) * 0.3)); if (l.length) { const w = l[Math.floor(e.rnd() * l.length)]!; go(w.x, w.y, stroll * 1.3, 'meet', 0.15); b.with = w; return; } }
  const run = r > 0.84 && !e.calm, len = run ? 2.5 + e.rnd() * 3 : 0.9 + e.rnd() * 2.8; for (let i = 0; i < 12; i++) { const a = b.h + PI / 2 + (e.rnd() - 0.5) * (i < 5 ? 2.4 : PI * 2), x = b.x + Math.cos(a) * len, y = b.y + Math.sin(a) * len; if (spot(x, y)) { go(x, y, run ? dash : stroll * (0.8 + e.rnd() * 0.45), 'go'); b.look = null; return; } }
  rest((900 + e.rnd() * 1800) * slow);
}
/** the fastest a partner runs after you, tiles a second: a good run of its own; enough to keep up with a walk (5), never with a long run (9) or a bicycle */
export const topOf = (k: Kind) => clamp((k.run || k.walk * 2.6) * 1.5, 5.4, 7.6);
/** may it go over that cell because the way you went leads over it? (you leapt a ledge there) */
export function onTrail(b: Body, cx: number, cy: number): boolean { const T = b.trail; for (let i = 1; i < Math.min(T.length, 12); i++) { const p = T[i - 1]!, q = T[i]!; for (const f of [0, 0.5, 1]) if (Math.round(p.x + (q.x - p.x) * f) === cx && Math.round(p.y + (q.y - p.y) * f) === cy) return true; } return false; }

// ---- lost: it goes back into its ball and is let out again beside you
/** back = it turns to light and flies to your ball; in = it waits there; out = the ball is thrown, opens, and it stands there */
export interface InBall { phase: 'back' | 'in' | 'out'; t0: number; /** where it was / where it comes out */ x: number; y: number }
export const BACK = { melt: 340, fly: 380 }, OUT = { toss: 360, open: 120, grow: 380 }, LOST = { far: 12.5, way: 26, shut: 3.5 };
/** what becomes of the ball this frame. `riding` = on a bicycle, on the water: it stays in. `slow` = ms you have gone no faster than a walk (or stood). */
export function ballStep(q: InBall | null, b: Body, e: Env, o: { riding: boolean; swim: boolean; slowMs: number; stillMs: number }, dt: number): InBall | null {
  const me = e.me; if (!me) return q;
  if (!q) { const gap = Math.hypot(me.x - b.x, me.y - b.y); b.lost = gap > 2.9 && b.v < 0.35 ? (b.lost ?? 0) + dt : 0; let way = 0; for (let i = 1; i < b.trail.length; i++) way += Math.hypot(b.trail[i]!.x - b.trail[i - 1]!.x, b.trail[i]!.y - b.trail[i - 1]!.y); return o.swim || gap > LOST.far || (gap > 5 && way > LOST.way) || b.lost > LOST.shut ? { phase: 'back', t0: e.now, x: b.x, y: b.y } : null; }
  if (q.phase === 'back') return e.now - q.t0 >= BACK.melt + BACK.fly ? { ...q, phase: 'in', t0: e.now } : q;
  if (q.phase === 'out') return e.now - q.t0 >= OUT.toss + OUT.open + OUT.grow ? null : q;
  if (o.riding || o.swim || e.now - q.t0 < 350 || (o.stillMs < 260 && o.slowMs < 1300)) return q;
  // beside you, a little behind if there is room
  const cx = Math.round(me.x), cy = Math.round(me.y); let best: InBall | null = null, top = -9; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { if (!e.free(cx + dx, cy + dy) || !clear(e, cx, cy, cx + dx, cy + dy)) continue; const v = (dx && dy ? -0.5 : 0) + (dy < 0 ? -0.3 : 0) + e.rnd() * 0.4; if (v > top) { top = v; best = { phase: 'out', t0: e.now, x: cx + dx, y: cy + dy }; } }
  return best ?? q;
}
/** can a body so wide go straight there? (its middle and both its sides) */
function roomy(e: Env, x0: number, y0: number, x1: number, y1: number, m: number): boolean {
  const d = Math.hypot(x1 - x0, y1 - y0); if (d < 0.01) return true; const ox = -(y1 - y0) / d * m, oy = (x1 - x0) / d * m;
  return clear(e, x0, y0, x1, y1) && clear(e, x0 + ox, y0 + oy, x1 + ox, y1 + oy) && clear(e, x0 - ox, y0 - oy, x1 - ox, y1 - oy);
}
/** the shortest way on foot round what stands between, cell by cell (corners are never cut); null = none within `REACH` cells of you */
const REACH = 14;
export function wayTo(e: Env, x0: number, y0: number, x1: number, y1: number): { pts: { x: number; y: number }[]; len: number } | null {
  const W = REACH * 2 + 1, ax = Math.round(x1), ay = Math.round(y1), sx = Math.round(x0), sy = Math.round(y0), at = (x: number, y: number) => (Math.abs(x - ax) > REACH || Math.abs(y - ay) > REACH ? -1 : (y - ay + REACH) * W + x - ax + REACH), ok = new Map<number, boolean>();
  const open = (x: number, y: number) => { const i = at(x, y); if (i < 0) return false; let v = ok.get(i); if (v === undefined) ok.set(i, v = (x === sx && y === sy) || e.free(x, y)); return v; };
  if (at(sx, sy) < 0 || !open(ax, ay)) return null; const cost = new Map<number, number>([[at(ax, ay), 0]]), next = new Map<number, [number, number]>();
  // from you outwards; straight steps count 10, slanting ones 14: whole numbers, so the cells wait in lists by their cost
  const wait: [number, number][][] = []; wait[0] = [[ax, ay]]; for (let c = 0; c < wait.length; c++) for (const [x, y] of wait[c] ?? []) {
    const i = at(x, y); if (cost.get(i) !== c) continue; if (x === sx && y === sy) { const pts: { x: number; y: number }[] = []; for (let q = next.get(i); q; q = next.get(at(q[0], q[1]))) pts.push({ x: q[0], y: q[1] }); return { pts, len: c / 10 }; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { const nx = x + dx, ny = y + dy, n = c + (dx && dy ? 14 : 10), j = at(nx, ny); if (j < 0 || (cost.get(j) ?? 1e9) <= n || !open(nx, ny) || (dx && dy && (!open(nx, y) || !open(x, ny)))) continue; cost.set(j, n); next.set(j, [x, y]); (wait[n] ??= []).push([nx, ny]); }
  }
  return null;
}
/** your partner: it comes to YOU, not along your footprints (owner's call): straight when it can, else by the shortest way round; the way you went is only for where there is no other (a ledge you leapt, a bridge); when you stand it comes up, looks at you, finds something to do near you, and lies down if you stay long */
export function partner(b: Body, k: Kind, e: Env, o: { held: boolean; pace: number; len: (n: string) => number }) {
  const me = e.me; if (!me) return; const T = b.trail, last = T[T.length - 1]; if (!last || Math.hypot(last.x - me.x, last.y - me.y) > 0.22) T.push({ x: me.x, y: me.y }); if (T.length > 240) T.shift();
  // how far it is behind, along the way
  while (T.length > 1 && (Math.hypot(T[0]!.x - b.x, T[0]!.y - b.y) < 0.34 || Math.hypot(T[1]!.x - b.x, T[1]!.y - b.y) < Math.hypot(T[0]!.x - b.x, T[0]!.y - b.y))) { if (T[0]!.hop) hop(b); T.shift(); }
  // its own way: straight to the farthest point it can go to from here (you, as a rule); if something stands between, the shortest way round takes the place of yours
  if (e.now - (b.plan ?? -1e9) > 90) {
    b.plan = e.now; const S: Env = { ...e, free: e.short ?? e.free }, m = Math.min(0.24, k.r * 0.5) + 0.06, own = S.free(Math.round(b.x), Math.round(b.y)), far = () => { for (let i = T.length - 1; i > 0; i--) if (roomy(S, b.x, b.y, T[i]!.x, T[i]!.y, m)) { T.splice(0, i); return; } };
    if (own) { far(); const end = T[T.length - 1]!; if (T.length > 1 || !roomy(S, b.x, b.y, end.x, end.y, m)) { let l = clear(e, b.x, b.y, T[0]!.x, T[0]!.y) ? Math.hypot(T[0]!.x - b.x, T[0]!.y - b.y) : 1e9; for (let i = 1; i < T.length; i++) l += Math.hypot(T[i]!.x - T[i - 1]!.x, T[i]!.y - T[i - 1]!.y);
      if (l > Math.hypot(end.x - b.x, end.y - b.y) + 1) { const w = wayTo(S, b.x, b.y, me.x, me.y); if (w && w.len + 0.8 < l) { T.splice(0, T.length, ...w.pts, { x: me.x, y: me.y }); far(); } } } }
  }
  let left = T.length ? Math.hypot(T[0]!.x - b.x, T[0]!.y - b.y) : 0; for (let i = 1; i < T.length; i++) left += Math.hypot(T[i]!.x - T[i - 1]!.x, T[i]!.y - T[i - 1]!.y);
  const gap = Math.hypot(me.x - b.x, me.y - b.y), room = 0.95 + k.r * 0.75, still = !me.moving; if (!still) b.stillAt = e.now;
  if (!still || gap > 2.7 || (b.doing === 'go' && T.length > 0 && left > room + 0.12 && !(o.held && gap < 1.8))) {
    b.deed = b.deed && b.deed.name !== 'cry' ? null : b.deed; b.face = null; b.with = null; b.doing = 'go';
    if (gap < room * 0.72 && left < room) { /* you come towards it: it steps aside */ const a = headingTo(b.x - me.x, b.y - me.y); if (!b.goal || e.now > b.until) { b.until = e.now + 500; b.goal = null; for (const s of [1, -1, 2, -2]) { const q = a + s * 0.9, x = b.x - Math.sin(q) * 0.8, y = b.y + Math.cos(q) * 0.8; if (e.free(Math.round(x), Math.round(y))) { b.goal = { x, y, v: 2.6, near: 0.1 }; break; } } } b.look = { x: me.x, y: me.y, up: 0.5 }; return; }
    const over = left - room; if (over <= 0.03) { b.goal = null; b.look = { x: me.x, y: me.y, up: 0.5 }; return; }
    // aims at the farthest point it sees, a little beyond when it is nearly there, so that it wags at no corner; the farther behind, the faster, but never faster than legs like its own go (topOf): it may fall behind (owner's call), and gives up only when it has lost you (ballStep)
    let q = T[0]!, d = Math.hypot(q.x - b.x, q.y - b.y); for (let i = 1; i < T.length && d < 0.6; i++) { d += Math.hypot(T[i]!.x - q.x, T[i]!.y - q.y); q = T[i]!; }
    b.goal = { x: q.x, y: q.y, v: Math.min(topOf(k), Math.max(0.8, o.pace * (0.72 + over * 0.3)), still ? 1.1 + over * 2 : 99), near: 0.05 }; b.look = Math.sin(e.now / 1700) > 0.55 ? { x: me.x, y: me.y, up: 0.5 } : null; return;
  }
  const since = e.now - b.stillAt; if (o.held) { b.goal = null; b.doing = 'rest'; b.face = headingTo(me.x - b.x, me.y - b.y); b.look = { x: me.x, y: me.y, up: 0.5 }; b.until = e.now + 1200; return; }
  if (b.doing === 'go' && !b.goal) { b.doing = 'rest'; b.face = headingTo(me.x - b.x, me.y - b.y); b.look = { x: me.x, y: me.y, up: 0.5 }; b.lookAt = e.now + 1500; b.until = e.now + 1400 + e.rnd() * 2000; T.length = 0; return; }
  if (b.doing === 'go' && b.goal && since > 250 && gap < room) b.goal = null; if (b.goal) { if (e.now > b.until + 6000) b.goal = null; return; }
  if (b.doing === 'meet') { /* there: it turns to you, more often than not */ b.doing = 'rest'; if (e.rnd() < 0.7) { b.face = headingTo(me.x - b.x, me.y - b.y); b.look = { x: me.x, y: me.y, up: 0.5 }; b.lookAt = e.now + 900; if (e.rnd() < 0.3 && k.r < 0.62 && !e.calm) hop(b, 2); } b.until = e.now + 1400 + e.rnd() * 3000; }
  if (since > 45000 && k.sleeps) { b.doing = 'nap'; b.look = null; return; } if (b.doing === 'nap') b.doing = 'rest';
  if (e.now < b.until || b.deed) { if (e.now > b.lookAt) { if (e.rnd() < 0.4) { b.look = { x: me.x, y: me.y, up: 0.5 }; b.lookAt = e.now + 1200 + e.rnd() * 1800; } else idle(b, k, e, o.len); } return; }
  // round you, never far, never where it could not see you
  b.until = e.now + 1600 + e.rnd() * 3000; T.length = 0; for (let i = 0; i < 10; i++) { const a = e.rnd() * PI * 2, d = room + e.rnd() * 1, x = me.x + Math.cos(a) * d, y = me.y + Math.sin(a) * d; if (Math.hypot(x - b.x, y - b.y) < 0.5 || !e.free(Math.round(x), Math.round(y)) || !clear(e, b.x, b.y, x, y) || !clear(e, x, y, me.x, me.y)) continue; const mid = Math.hypot((x + b.x) / 2 - me.x, (y + b.y) / 2 - me.y); if (mid < 0.6) continue; /* not through you */ b.goal = { x, y, v: clamp((k.walk || 1.1) * 1.3, 0.9, 1.8), near: 0.12 }; b.doing = 'meet'; b.face = null; b.look = null; return; }
}

/** one that is moved by something else (a farm worker, a bather, one sent somewhere): its body only follows, turning, stepping, breathing and looking as it goes */
export function guide(b: Body, k: Kind, e: Env, x: number, y: number, h: number, dt: number, asleep = false) {
  const v = Math.min(8, Math.hypot(x - b.x, y - b.y) / Math.max(dt, 0.001)); b.goal = null; b.doing = asleep && v < 0.05 ? 'nap' : 'rest'; b.face = h; b.v = v;
  if (v < 0.05 && !asleep && e.now > b.lookAt) { b.lookAt = e.now + 1200 + e.rnd() * 2600; b.look = e.me && e.rnd() < 0.4 && Math.hypot(e.me.x - x, e.me.y - y) < 4 ? { x: e.me.x, y: e.me.y, up: 0.5 } : null; }
  move(b, k, { ...e, me: null, others: [] }, dt, true); b.x = x; b.y = y; b.v = v;
}
