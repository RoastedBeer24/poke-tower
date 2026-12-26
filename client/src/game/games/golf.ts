// 찌리리공 골프 (owner's pick 3, 2026-12): mini golf, the ball is a Voltorb. Rules only, no UI; one step = 1/120 s.
// The holes (data/golf.json, pictures public/golf) are a golf ground of their own drawn by tools/golf.py: 3 courses of 9, each 26x16 cells
// inside a kerb, with the ground kept per HALF cell (the kerb is half a cell thick). Arrow plates push the ball. A shot = a direction and a power; the ground slows the ball, walls bounce it, water and lava swallow it (back to where it was hit
// from, one stroke more). Pokemon walk to and fro, a Fighting one kicks it away, Abra carry it to each other, wind blows it.
import HOLES from '../../data/golf.json';

export const GF_W = 26, GF_H = 16, GF_STEP = 1 / 120;
export interface GolfMon { sp: string; path: [number, number][]; v: number; kick?: number }
export interface Hole { name: string; /** its picture: public/golf/<pic>.png */ pic: string; theme: string; tee: [number, number]; cup: [number, number]; rows: string[]; par: number; mons?: GolfMon[]; warps?: [number, number, number, number][]; wind?: [number, number, number, number, number, number][] }
export interface Course { id: string; name: string; holes: Hole[] }
export const COURSES = HOLES as unknown as Course[];
export const courseOf = (id: string) => COURSES.find(c => c.id === id)!;
export const parOf = (c: Course) => c.holes.reduce((s, h) => s + h.par, 0);

/** How much each ground slows the ball (cells a second, every second). */
export const GROUND: Record<string, { drag: number; name: string }> = {
  '.': { drag: 13, name: '평평한 바닥' }, ',': { drag: 24, name: '긴 풀숲' }, ':': { drag: 24, name: '모래 벙커' }, d: { drag: 34, name: '깊은 모래' }, m: { drag: 30, name: '늪' },
  '>': { drag: 8, name: '화살표 발판' }, '<': { drag: 8, name: '화살표 발판' }, '^': { drag: 8, name: '화살표 발판' }, v: { drag: 8, name: '화살표 발판' }, i: { drag: 2.6, name: '얼음' }, '~': { drag: 0, name: '물' }, '#': { drag: 0, name: '벽' },
};
/** What an arrow plate pushes (cells a second, every second), and for how long a rolling ball feels plates and wind at all (nothing rolls forever). */
export const PUSH: Record<string, [number, number]> = { '>': [34, 0], '<': [-34, 0], '^': [0, -34], v: [0, 34] }, ROLL_MAX = 9;
export const R = 0.32, V_MAX = 20, CUP_R = 0.42, CUP_V = 9.5, MON_R = 0.42, BOUNCE = 0.72;
/** Strokes over par at which a hole is given up (찌리리공 blows up). */
export const OVER_MAX = 5;
export const maxStrokes = (h: Hole) => h.par + OVER_MAX;

export interface Ball { x: number; y: number; vx: number; vy: number; /** where it was hit from */ ox: number; oy: number; strokes: number; moving: boolean; in: boolean; /** gave the hole up */ out: boolean; /** the Abra it just came out of */ warp: number; spin: number; still: number; /** how long this shot has rolled */ roll: number }
export type GolfEvent = { e: 'wall' | 'mon' | 'kick' | 'warp' | 'water' | 'cup' | 'lip' | 'boom'; x: number; y: number; v?: number; sp?: string };

export const newBall = (h: Hole): Ball => ({ x: h.tee[0] + 0.5, y: h.tee[1] + 0.5, vx: 0, vy: 0, ox: h.tee[0] + 0.5, oy: h.tee[1] + 0.5, strokes: 0, moving: false, in: false, out: false, warp: -1, spin: 0, still: 0, roll: 0 });
export const groundAt = (h: Hole, x: number, y: number) => h.rows[Math.floor(y * 2)]?.[Math.floor(x * 2)] ?? '#';
/** Where a Pokemon stands at `t` seconds, and how it moves (to and fro along its path at an even pace). */
export function monAt(m: GolfMon, t: number): { x: number; y: number; vx: number; vy: number; dir: 'down' | 'up' | 'left' | 'right'; walking: boolean } {
  const [ax, ay] = m.path[0]!, b = m.path[1];
  if (!b) return { x: ax + 0.5, y: ay + 0.5, vx: 0, vy: 0, dir: 'down', walking: false };
  const dx = b[0] - ax, dy = b[1] - ay, len = Math.hypot(dx, dy), s = (t * m.v) % (2 * len), go = s < len, k = (go ? s : 2 * len - s) / len, f = (go ? m.v : -m.v) / len;
  return { x: ax + 0.5 + dx * k, y: ay + 0.5 + dy * k, vx: dx * f, vy: dy * f, dir: Math.abs(dx) >= Math.abs(dy) ? (dx * f > 0 ? 'right' : 'left') : dy * f > 0 ? 'down' : 'up', walking: true };
}
/** Hit the ball: `ang` in radians, `power` 0-1. */
export function shoot(b: Ball, ang: number, power: number): boolean {
  if (b.moving || b.in || b.out) return false;
  const v = V_MAX * Math.max(0.05, Math.min(1, power));
  b.vx = Math.cos(ang) * v; b.vy = Math.sin(ang) * v; b.ox = b.x; b.oy = b.y; b.strokes++; b.moving = true; b.still = 0; b.roll = 0; b.warp = -1;
  return true;
}
const stop = (h: Hole, b: Ball, ev: GolfEvent[]) => {
  b.vx = b.vy = 0; b.moving = false;
  if (!b.in && b.strokes >= maxStrokes(h)) { b.strokes = maxStrokes(h); b.out = true; ev.push({ e: 'boom', x: b.x, y: b.y }); }
};
/** One step of 1/120 s, `t` = the hole's clock (the Pokemon walk by it). */
export function golfStep(h: Hole, b: Ball, t: number, ev: GolfEvent[] = []): GolfEvent[] {
  if (!b.moving) return ev;
  const dt = GF_STEP, pushed = (b.roll += dt) < ROLL_MAX;
  const plate = pushed && PUSH[groundAt(h, b.x, b.y)];
  if (plate) { if (Math.hypot(b.vx, b.vy) < V_MAX || b.vx * plate[0] + b.vy * plate[1] < 0) { b.vx += plate[0] * dt; b.vy += plate[1] * dt; } }
  for (const [x, y, w, hh, ax, ay] of (pushed && h.wind) || []) if (b.x >= x && b.x < x + w && b.y >= y && b.y < y + hh) { b.vx += ax * dt; b.vy += ay * dt; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  // walls: out of every solid cell it touches, along the shortest way
  const hits: { d: number; nx: number; ny: number }[] = [];
  for (let gy = Math.floor((b.y - R) * 2); gy <= Math.floor((b.y + R) * 2); gy++) for (let gx = Math.floor((b.x - R) * 2); gx <= Math.floor((b.x + R) * 2); gx++) {
    if ((h.rows[gy]?.[gx] ?? '#') !== '#') continue;
    const x = gx / 2, y = gy / 2, px = Math.max(x, Math.min(x + 0.5, b.x)), py = Math.max(y, Math.min(y + 0.5, b.y)), dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
    if (d >= R) continue;
    if (d > 1e-6) hits.push({ d: R - d, nx: dx / d, ny: dy / d });
    else { const l = b.x - x, r = x + 0.5 - b.x, u = b.y - y, o = y + 0.5 - b.y, k = Math.min(l, r, u, o); hits.push({ d: k + R, nx: k === l ? -1 : k === r ? 1 : 0, ny: k === l || k === r ? 0 : k === u ? -1 : 1 }); }
  }
  // flat faces first: the seam between two cells of one wall is no corner
  hits.sort((p, q) => (Math.abs(p.nx * p.ny) > 1e-3 ? 1 : 0) - (Math.abs(q.nx * q.ny) > 1e-3 ? 1 : 0) || q.d - p.d);
  let flat = false;
  for (const w of hits) {
    const corner = Math.abs(w.nx * w.ny) > 1e-3;
    if (corner && flat) continue;
    flat ||= !corner;
    const dot = b.vx * w.nx + b.vy * w.ny;
    b.x += w.nx * w.d; b.y += w.ny * w.d;
    if (dot < 0) { b.vx -= (1 + BOUNCE) * dot * w.nx; b.vy -= (1 + BOUNCE) * dot * w.ny; if (dot < -1.5) ev.push({ e: 'wall', x: b.x - w.nx * R, y: b.y - w.ny * R, v: -dot }); }
  }
  for (const m of h.mons ?? []) {
    const p = monAt(m, t), dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1e-3, lim = R + MON_R;
    if (d >= lim) continue;
    const nx = dx / d, ny = dy / d, dot = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny;
    b.x = p.x + nx * lim; b.y = p.y + ny * lim;
    if (dot >= 0) continue;
    b.vx -= (1 + BOUNCE) * dot * nx; b.vy -= (1 + BOUNCE) * dot * ny;
    if (m.kick) { const v = Math.max(9, Math.min(V_MAX, Math.hypot(b.vx, b.vy) * m.kick)); b.vx = nx * v; b.vy = ny * v; }
    ev.push({ e: m.kick ? 'kick' : 'mon', x: b.x - nx * R, y: b.y - ny * R, v: -dot, sp: m.sp });
  }
  const g = groundAt(h, b.x, b.y);
  if (g === '~') {
    ev.push({ e: 'water', x: b.x, y: b.y }); b.x = b.ox; b.y = b.oy; b.strokes++; stop(h, b, ev);
    return ev;
  }
  let on = -1;
  (h.warps ?? []).forEach((w, i) => [[w[0], w[1], w[2], w[3]], [w[2], w[3], w[0], w[1]]].forEach(([x, y, tx, ty], k) => {
    const id = i * 2 + k;
    if (Math.hypot(b.x - x! - 0.5, b.y - y! - 0.5) > 0.6) return;
    if (b.warp === id) { on = id; return; }
    if (on >= 0 || b.warp >= 0) return;
    ev.push({ e: 'warp', x: b.x, y: b.y }); b.x = tx! + 0.5; b.y = ty! + 0.5; b.warp = on = i * 2 + (1 - k); ev.push({ e: 'warp', x: b.x, y: b.y });
  }));
  b.warp = on;
  let v = Math.hypot(b.vx, b.vy);
  const kx = h.cup[0] + 0.5 - b.x, ky = h.cup[1] + 0.5 - b.y, kd = Math.hypot(kx, ky);
  if (kd < CUP_R) {
    if (v < CUP_V) { b.x = h.cup[0] + 0.5; b.y = h.cup[1] + 0.5; b.in = true; b.moving = false; b.vx = b.vy = 0; ev.push({ e: 'cup', x: b.x, y: b.y }); return ev; }
    b.vx *= 0.985; b.vy *= 0.985; v *= 0.985;
    if (kd < 0.12) ev.push({ e: 'lip', x: b.x, y: b.y });
  } else if (kd < 0.75 && v < 5) { b.vx += (kx / kd) * 7 * dt; b.vy += (ky / kd) * 7 * dt; }
  const nv = Math.max(0, v - (GROUND[g]?.drag ?? 13) * dt - v * 0.35 * dt);
  if (v > 0) { b.vx *= nv / v; b.vy *= nv / v; }
  b.spin += nv * dt;
  b.still = nv < 0.12 ? b.still + dt : 0;
  if (b.still > 0.12) stop(h, b, ev);
  return ev;
}
/** Play a shot out at once (the tests, the par check, the aiming line). */
export function playOut(h: Hole, b: Ball, ang: number, power: number, t0 = 0, steps = 1800): { path: [number, number][]; ev: GolfEvent[] } {
  const path: [number, number][] = [[b.x, b.y]], ev: GolfEvent[] = [];
  if (!shoot(b, ang, power)) return { path, ev };
  for (let i = 0; i < steps && b.moving; i++) { golfStep(h, b, t0 + i * GF_STEP, ev); if (i % 4 === 3) path.push([b.x, b.y]); }
  if (b.moving) stop(h, b, ev);
  return { path, ev };
}

// ---------------- pay, records ----------------
/** A name for the strokes on a hole. */
export function scoreName(strokes: number, par: number): string {
  if (strokes === 1) return '홀인원!!';
  const d = strokes - par;
  return d <= -3 ? '알바트로스!' : d === -2 ? '이글!' : d === -1 ? '버디!' : d === 0 ? '파' : d === 1 ? '보기' : d === 2 ? '더블 보기' : `+${d}`;
}
export const overText = (d: number) => (d === 0 ? '이븐 파' : d > 0 ? `+${d}` : `${d}`);
/** A course's pay: about six minutes at par, the same for every stroke either way (never under a third). */
export const GOLF_PAR_PAY: Record<string, number> = { park: 700, trail: 850, master: 1000 };
export const GOLF_STROKE = 45;
export const golfPay = (course: string, over: number) => Math.max(Math.round(GOLF_PAR_PAY[course]! / 3), GOLF_PAR_PAY[course]! - GOLF_STROKE * over);
/** The balls to play with (four to tell friends apart). */
export const GOLF_BALLS: { sp: string; shiny?: boolean; name: string }[] = [
  { sp: 'voltorb', name: '찌리리공' }, { sp: 'voltorbhisui', name: '히스이 찌리리공' }, { sp: 'voltorb', shiny: true, name: '이로치 찌리리공' }, { sp: 'voltorbhisui', shiny: true, name: '이로치 히스이 찌리리공' },
];
