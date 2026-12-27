// What keeps a tilted outdoor map moving besides its own wind and water (scene3.ts): Pokemon crossing the sky, swimming, resting and flying off,
// looking out of the ground (`game/ambient.ts`), and the drawing's own emitters (`head.fx`: spray, smoke, steam, sparks, glints, bubbles), gusts of wind.
// All of it follows from the time; only what was scared off is remembered. Nobody can be bumped into, talked to or caught here.
import { AMBIENT } from '../../game/ambient';
import { followerSprite } from '../follow';
import type { Scene3 } from './scene3';

const T = 16;
type G2 = CanvasRenderingContext2D;
export interface LifeMap { w: number; h: number; pad: number; walk: string[]; water?: string[]; surf?: string[]; warps: { x: number; y: number }[] }
interface Seen { key: string; water: [number, number][]; land: [number, number][] }
let field: Seen | null = null;
const gone = new Map<string, number>();          // scared off: id → when
const h = (a: number, b: number, c = 0) => { let x = (a * 374761393 + b * 668265263 + c * 1274126177) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
/** Where there is room: water cells with water all round, open ground away from the doors. */
function survey(key: string, m: LifeMap): Seen {
  if (field?.key === key + m.w) return field;
  const wet = (x: number, y: number) => m.water?.[y]?.[x] === '1' || m.surf?.[y]?.[x] === '1', open = (x: number, y: number) => m.walk[y]?.[x] === '1';
  const water: [number, number][] = [], land: [number, number][] = [];
  for (let y = 1; y < m.h - 1; y++) for (let x = 2; x < m.w - 2; x++) {
    if (wet(x, y) && wet(x - 2, y) && wet(x + 2, y) && wet(x, y - 1) && wet(x, y + 1)) water.push([x, y]);
    if (open(x, y) && !wet(x, y) && open(x - 1, y) && open(x + 1, y) && open(x, y - 1) && open(x, y + 1) && !m.warps.some(w => Math.abs(w.x - x) + Math.abs(w.y - y) < 5)) land.push([x, y]);
  }
  return (field = { key: key + m.w, water, land });
}
const pics = new Map<string, HTMLImageElement>();
const img = (u: string) => { let i = pics.get(u); if (!i) { i = new Image(); i.src = u; pics.set(u, i); } return i; };
const sheetOf = (sp: string) => { const s = followerSprite(sp); if (!s) return null; const im = img(s.url); return im.complete && im.naturalWidth ? { s, im } : null; };
type Dir = 'down' | 'up' | 'left' | 'right';
const dirOf = (x: number, y: number): Dir => (Math.abs(x) >= Math.abs(y) * 1.2 ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down');
/** One Pokemon at (x, y) px with its feet `lift` px over the ground; cut = px of its foot that aren't seen (water, sand). */
function mon(S: Scene3, sp: string, x: number, y: number, dir: Dir, step: number, o: { lift?: number; cut?: number; low?: number } = {}) {
  const q = sheetOf(sp); if (!q) return false;
  const f = q.s.frame(dir, step), { w, h: H } = q.s, cut = Math.min(H - 4, o.cut ?? 0), X = Math.round(x - w / 2), Y = Math.round(y - H + cut);
  S.stand([X, Y, w, H - cut], Math.round(y), (g: G2) => { if (f.flip) { g.translate(X * 2 + w, 0); g.scale(-1, 1); } g.drawImage(q.im, f.sx, f.sy, w, H - cut, X, Y, w, H - cut); }, { lift: o.lift });
  return true;
}
const ring = (g: G2, x: number, y: number, r: number, a: number) => { if (a <= 0.02 || r < 0.5) return; g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, 6.3); g.stroke(); };

export interface LifeOpts { key: string; map: LifeMap; me: { x: number; y: number }; /** a dry, clear sky */ fair: boolean; night: boolean }
/** Before `S.end`: the ones that stand among people, and marks on the ground. */
export function drawLife(S: Scene3, o: LifeOpts) {
  const A = AMBIENT[o.key]; if (!A) return;
  const { map: m, me } = o, F = survey(o.key, m), now = Date.now() / 1000, W = m.w * T, H = m.h * T, k = A.k ?? 1, v = S.seen;
  const inView = (x: number, y: number, r = 60) => x > v.x - r && x < v.x + v.w + r && y > v.y - r && y < v.y + v.h + r + 90;
  // ---- the sky: a flock sets out every PERIOD seconds and takes its time across the map
  const fly = (o.night ? A.skyNight : A.sky) ?? [], PERIOD = (o.fair ? 13 : 30) / k, SPEED = 46, span = (W + 260) / SPEED;
  if (fly.length) for (let n = Math.floor((now - span) / PERIOD); n * PERIOD <= now; n++) {
    if (h(n, 1) < 0.25) continue;
    const sp = fly[Math.floor(h(n, 2) * fly.length)]!, sheet = followerSprite(sp), many = sheet && sheet.w <= 32 ? 1 + Math.floor(h(n, 3) * 4) : 1, east = h(n, 4) < 0.5 ? 1 : -1, go = (now - n * PERIOD) * SPEED * (0.85 + h(n, 5) * 0.35) - 130, y0 = (0.08 + h(n, 6) * 0.95) * H, slope = (h(n, 7) - 0.5) * 0.36;
    if (go > W + 130) continue;
    for (let i = 0; i < many; i++) {
      const back = Math.ceil(i / 2) * 24, side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 17, X = (east > 0 ? go - back : W - go + back), Y = y0 + (go - back) * slope + side, beat = now * 6.2 + i * 1.7 + n, soar = Math.sin(now * 0.5 + n) > 0.2;
      if (!inView(X, Y, 90)) continue;
      const alt = 78 + h(n, 8) * 34 + Math.sin(now * 0.9 + i + n) * 6 + (soar ? 0 : Math.sin(beat) * 2.2), ground = S.zAt(Math.max(0, Math.min(W - 1, X)), Math.max(0, Math.min(H - 1, Y)));
      if (mon(S, sp, X, Y, east > 0 ? 'right' : 'left', soar ? 0 : Math.floor(beat / 3.14) & 1, { lift: Math.max(24, alt + 14 - ground) }) && X > 0 && Y > 0 && X < W && Y < H) S.blob(X - 8, Y - 13, 7, 3);
    }
  }
  // ---- in the water
  const swim = (o.night ? A.swimNight ?? A.swim : A.swim) ?? [], sea = F.water.length;
  if (swim.length && sea > 12) {
    const n = Math.min(16, Math.max(1, Math.round(sea / 85 * k)));
    for (let i = 0; i < n; i++) {
      const jumps = !!A.leap && h(i, 21) < 0.42, list = jumps ? A.leap! : swim, sp = list[Math.floor(h(i, 22, Math.floor(now / 900)) * list.length)]!, [cx, cy] = F.water[Math.floor((i + h(i, 23)) / n * sea)]!, rx = 18 + h(i, 24) * 12, ry = 7 + h(i, 25) * 5, w = (0.16 + h(i, 26) * 0.14) * (h(i, 27) < 0.5 ? 1 : -1), t = now * w + i * 2.1;
      const x = cx * T + 8 + Math.cos(t) * rx, y = cy * T + 10 + Math.sin(t) * ry; if (!inView(x, y)) continue;
      const dx = -Math.sin(t) * rx * w, dy = Math.cos(t) * ry * w, d = dirOf(dx, dy);
      if (jumps) {   // under water most of the time: a shadow, then a leap
        const P = 9 + h(i, 28) * 8, q = (now + i * 3.3) % P, U = 0.95, base = S.zAt(x, y); void base;
        if (q < U) { const u = q / U, up = Math.sin(u * Math.PI) * 25; mon(S, sp, x + dx * 3 * (u - 0.5), y, dx < 0 ? 'left' : 'right', u < 0.5 ? 0 : 1, { lift: up, cut: up < 7 ? 12 - up : 0 }); S.ground(g => ring(g, x, y - 1, 5 + u * 13, 0.75 - u * 0.7)); }
        else if (q < U + 1.1) { const u = (q - U) / 1.1; S.ground(g => { ring(g, x, y - 1, 5 + u * 15, 0.8 * (1 - u)); ring(g, x, y - 1, 2 + u * 9, 0.6 * (1 - u)); }); }
        else S.ground(g => { g.fillStyle = 'rgba(20,50,80,.2)'; g.beginPath(); g.ellipse(x, y - 3, 8, 4, 0, 0, 6.3); g.fill(); });
        continue;
      }
      const sh = followerSprite(sp), cut = sh ? Math.round(sh.h > 32 ? sh.h * 0.3 : 11) : 11, bob = Math.sin(now * 1.6 + i) * 0.8;
      if (mon(S, sp, x, y, d, Math.floor(now * 2.2 + i) & 1, { cut: cut + Math.round(bob) })) S.ground(g => { const u = (now * 0.6 + i * 0.37) % 1; ring(g, x, y - 2, 8 + u * 9, 0.5 * (1 - u)); ring(g, x - dx * 0.8, y - 2 - dy * 0.8, 5 + u * 5, 0.32 * (1 - u)); });
    }
  }
  // ---- resting on the ground, off at your step
  const AGE = 420, era = Math.floor(now / AGE), rest = (o.night ? A.flockNight ?? A.flock : A.flock) ?? [], land = F.land.length;
  if (gone.size > 40) for (const [id, t] of gone) if (now - t > AGE) gone.delete(id);
  if (rest.length && land > 60 && o.fair) for (let i = 0; i < Math.min(5, Math.max(1, Math.round(land / 330 * k))); i++) {
    const id = `${o.key}:f${era}:${i}`, off = gone.get(id); if (off && now - off > 4) continue;
    const [cx, cy] = F.land[Math.floor(h(era, i, 31) * land)]!, sp = rest[Math.floor(h(era, i, 32) * rest.length)]!, X = cx * T + 8, Y = cy * T + 12, near = Math.hypot(me.x - X, (me.y - Y) * 1.2);
    if (!inView(X, Y, 140)) continue;
    if (!off && near < 46) gone.set(id, now);
    const n = 2 + Math.floor(h(era, i, 33) * 3), away = off ? (X >= me.x ? 1 : -1) : 0;
    for (let j = 0; j < n; j++) {
      const x = X + (h(i, j, 34) - 0.5) * 40, y = Y + (h(i, j, 35) - 0.5) * 24, u = off ? Math.max(0, now - off - j * 0.09) : 0;
      if (u > 0) { if (u < 3.6) mon(S, sp, x + away * u * u * 34, y - u * 12, away > 0 ? 'right' : 'left', Math.floor(now * 11 + j) & 1, { lift: u * 34 + u * u * 16 }); continue; }
      const beat = Math.floor(now * 1.3 + h(i, j, 36) * 9), a = h(beat, i * 7 + j, 37), hop = a > 0.72 ? Math.abs(Math.sin((now * 1.3 + h(i, j, 36) * 9) % 1 * 6.28)) * 3 : 0;
      mon(S, sp, x, y, (['left', 'right', 'down', 'left', 'right'] as Dir[])[Math.floor(h(beat >> 2, i * 5 + j, 38) * 5)]!, a > 0.5 ? 1 : 0, { lift: hop }); S.blob(x - 8, y - 13, 6, 2.6);
    }
  }
  // ---- out of the ground and back
  if (A.burrow && land > 60) for (let i = 0; i < Math.min(6, Math.max(1, Math.round(land / 260 * k))); i++) {
    const P = 16 + h(i, 41) * 14, n = Math.floor((now + i * 5.1) / P), q = (now + i * 5.1) % P, id = `${o.key}:b${n}:${i}`, up = 4 + h(i, n, 42) * 6; if (q > up + 1) continue;
    const [cx, cy] = F.land[Math.floor(h(n, i, 43) * land)]!, x = cx * T + 8, y = cy * T + 13; if (!inView(x, y)) continue;
    const sp = A.burrow[Math.floor(h(n, i, 44) * A.burrow.length)]!, sh = followerSprite(sp); if (!sh) continue;
    if (!gone.has(id) && Math.hypot(me.x - x, me.y - y) < 40) gone.set(id, now);
    const f = gone.get(id), out = Math.min(1, q / 0.45, f ? 1 - (now - f) / 0.3 : (up + 0.5 - q) / 0.5); if (out <= 0) continue;
    const show = sh.h > 32 ? sh.h * 0.55 : 21; S.ground(g => { g.fillStyle = 'rgba(50,34,20,.4)'; g.beginPath(); g.ellipse(x, y - 1, 9, 4, 0, 0, 6.3); g.fill(); });
    mon(S, sp, x, y, (['down', 'left', 'right', 'down'] as Dir[])[Math.floor(h(Math.floor(now / 1.4), i, 45) * 4)]!, Math.floor(now * 2) & 1, { cut: Math.round(sh.h - show * out) });
    if (out < 1) S.ground(g => { g.fillStyle = 'rgba(214,190,150,.55)'; for (let j = 0; j < 6; j++) { const a = j * 1.05 + i; g.fillRect(Math.round(x + Math.cos(a) * (7 + out * 6)), Math.round(y - 2 + Math.sin(a) * (3 + out * 3)), 2, 2); } });
  }
}

// ---------------- light things in the air, over everyone: pixel discs, dots and streaks on the town's own canvas
const discs = new Map<string, HTMLCanvasElement>();
const disc = (r: number, c: string) => { const k = r + c; let q = discs.get(k); if (!q) { q = document.createElement('canvas'); q.width = q.height = r * 2 + 1; const g = q.getContext('2d')!; g.fillStyle = c; for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt((r + 0.4) ** 2 - y * y)); g.fillRect(r - w, r + y, w * 2 + 1, 1); } discs.set(k, q); } return q; };
const PUFF: Record<string, [string, number, number, number]> = { smoke: ['#5b5560', 0.3, 64, 9], steam: ['#ffffff', 0.34, 44, 8], ash: ['#8d8288', 0.26, 80, 10], fog: ['#dfe9ee', 0.16, 10, 13], magic: ['#9ff3ff', 0.2, 40, 5] };
/** After `S.end`, on the canvas over the scene (its px: `S.project` + the camera's corner). */
export function drawAir(g: G2, S: Scene3, cam: { x: number; y: number }, o: LifeOpts) {
  const now = performance.now() / 1000, v = S.seen, at = (x: number, y: number, z: number) => { const q = S.project(x, y, z); return [q.x + cam.x, q.y + cam.y] as const; };
  for (const [kind, x, y, z, a = 1] of (S.scene?.head.fx ?? []) as [string, number, number, number, number?][]) {
    if (x < v.x - 40 || x > v.x + v.w + 40 || y < v.y - 40 || y > v.y + v.h + 80) continue;
    const [px, py] = at(x, y, z), s = (x * 13 + y * 7) % 97;
    if (PUFF[kind]) {
      const [c, al, rise, R] = PUFF[kind]!, N = kind === 'fog' ? 2 : 6;
      for (let i = 0; i < N; i++) { const u = (now * (kind === 'fog' ? 0.05 : 0.24) + s * 0.13 + i / N) % 1, r = Math.max(1, Math.round((R * 0.35 + u * R * 0.75) * a)), dx = Math.sin(now * 0.7 + i * 2 + s) * 3 * u + u * 13; g.globalAlpha = al * Math.sin(Math.min(1, u * 1.25) * Math.PI); g.drawImage(disc(r, c), Math.round(px + dx - r + (kind === 'fog' ? (u - 0.5) * 60 : 0)), Math.round(py - u * rise * a - r)); }
      g.globalAlpha = 1;
    } else if (kind === 'spray') {
      for (let i = 0; i < 5; i++) { const u = (now * 1.1 + i * 0.21 + s) % 1; g.globalAlpha = 0.75 * (1 - u); g.fillStyle = '#fff'; g.fillRect(Math.round(px + Math.sin(i * 2.4 + s) * (3 + u * 9)), Math.round(py - Math.sin(u * 2.6) * 9), u < 0.5 ? 2 : 1, u < 0.5 ? 2 : 1); }
      const u = (now * 0.45 + s) % 1, r = 3 + Math.round(u * 4); g.globalAlpha = 0.22 * (1 - u); g.drawImage(disc(r, '#ffffff'), Math.round(px - r), Math.round(py - 4 - u * 8 - r)); g.globalAlpha = 1;
    } else if (kind === 'spark') {
      for (let i = 0; i < 5; i++) { const u = (now * 0.42 + i * 0.2 + s * 0.31) % 1; g.globalAlpha = 1 - u * u; g.fillStyle = u < 0.3 ? '#fff2a8' : u < 0.65 ? '#ffb03a' : '#e2502a'; g.fillRect(Math.round(px + Math.sin(now * 1.5 + i * 2.2 + s) * (2 + u * 8) + u * 6), Math.round(py - u * 38 * a), u < 0.5 ? 2 : 1, u < 0.5 ? 2 : 1); }
      g.globalAlpha = 1;
    } else if (kind === 'flame') {
      for (let i = 0; i < 7; i++) { const u = (now * 1.5 + i / 7 + s * 0.13) % 1, r = Math.max(0, Math.round((1 - u) * 2.6 * a)); g.globalAlpha = 1 - u * 0.5; g.drawImage(disc(r, u < 0.28 ? '#fff4b8' : u < 0.55 ? '#ffc23c' : u < 0.8 ? '#f5782a' : '#c93c22'), Math.round(px + Math.sin(now * 5 + i * 1.9) * 1.8 * a * (0.4 + u)) - r, Math.round(py - u * 13 * a) - r); }
      g.globalAlpha = 1;
    } else if (kind === 'glint') {
      const u = (now * 0.5 + s * 0.37) % 1; if (u < 0.24) { const q = Math.sin(u / 0.24 * Math.PI), n = Math.round(q * 3); g.globalAlpha = q; g.fillStyle = '#fff'; g.fillRect(Math.round(px) - n, Math.round(py), n * 2 + 1, 1); g.fillRect(Math.round(px), Math.round(py) - n, 1, n * 2 + 1); g.globalAlpha = 1; }
    } else if (kind === 'bubble') {
      const u = (now * 0.4 + s * 0.29) % 1, r = u < 0.7 ? Math.round(1 + u * 3) : 0; g.strokeStyle = 'rgba(235,245,215,.8)'; g.fillStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1;
      if (r) { g.beginPath(); g.arc(px, py - r, r, 0, 6.3); g.stroke(); g.fillRect(Math.round(px) - 1, Math.round(py - r - 1), 1, 1); } else { g.beginPath(); g.ellipse(px, py, (u - 0.7) * 26 + 2, (u - 0.7) * 14 + 1, 0, 0, 6.3); g.globalAlpha = (1 - u) * 3; g.stroke(); g.globalAlpha = 1; }
    } else if (kind === 'drip') {
      const u = (now * 0.55 + s * 0.17) % 1; g.fillStyle = 'rgba(210,235,255,.9)'; if (u < 0.35) g.fillRect(Math.round(px), Math.round(py - 60 + (u / 0.35) ** 2 * 60), 1, 3); else if (u < 0.75) { const q = (u - 0.35) / 0.4; g.strokeStyle = `rgba(230,245,255,${0.7 * (1 - q)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(px, py, 1 + q * 7, 0.6 + q * 4, 0, 0, 6.3); g.stroke(); }
    }
  }
  // a breath of wind running over the ground, in step with the shader's gusts
  if (AMBIENT[o.key]?.gust) for (let i = 0; i < 3; i++) {
    const P = 7 + i * 2.3, n = Math.floor((now + i * 3) / P), u = ((now + i * 3) % P) / 1.7; if (u > 1) continue;
    const x0 = v.x + h(n, i, 51) * v.w * 0.8, y0 = v.y + h(n, i, 52) * v.h, len = 26; g.strokeStyle = '#fff'; g.lineWidth = 1; g.globalAlpha = 0.34 * Math.sin(u * Math.PI); g.beginPath();
    for (let j = 0; j <= 12; j++) { const t = u * 150 + j / 12 * len, X = x0 + t, Y = y0 + Math.sin(t * 0.05 + i) * 5, [a, b] = at(X, Y, S.zAt(X, Y) + 15); if (j) g.lineTo(a, b); else g.moveTo(a, b); } g.stroke(); g.globalAlpha = 1;
  }
}
