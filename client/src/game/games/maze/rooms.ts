// 시공의 미궁 (실시간 던전): the rooms (tools/mazeplaces draws them: one field makes both the picture and what stops you). Lengths are the picture's own pixels, (0, 0) = its top left.
import data from '../../../data/mazerooms.json';

export const RW = 960, RH = 704, CELL = 4, GW = RW / CELL, GH = RH / CELL;
export type ZoneId = 'wood' | 'cave' | 'fort' | 'rift' | 'lake' | 'tower' | 'dune' | 'grave' | 'deep';
interface Raw { zone: ZoneId; kind: 'fight' | 'rest' | 'boss'; start: [number, number]; doors: [number, number][]; open: number; grid: string; props: number[] }
const RAW = data as unknown as { zones: Record<ZoneId, { sea: string; cut: [number, number, number][] }>; rooms: Record<string, Raw> };
export const ZONE_PICS = RAW.zones;
export interface Room extends Omit<Raw, 'grid'> {
  id: string; cells: Uint8Array;      // 0 ground, 1 rock, 2 pit (shots fly over it), 3 something standing on the ground
  walk: Float32Array; fly: Float32Array;   // px from a cell's middle to the nearest thing that stops a walker / whoever flies and every shot (< 0 inside it)
  spots: number[];                    // cells with room round them
  final?: string;                     // a 최종 보스's ground: whose (its lengths are the boss fights' own: see FINAL)
}
/** A 최종 보스's ground is the boss fights' own place (game/legend): an ellipse round (0, 0), so that the boss's attacks, written for that place, are right as they are. Its fields say how far the grid is
 *  shifted (`ox`, `oy`), and everything here answers in the place's own lengths. */
export type Field = Float32Array & { ox?: number; oy?: number };
export const FINAL = { ox: RW / 2, oy: RH / 2, rx: 256, ry: 170 };
/** Where a cell's middle lies in its room. */
export const cellXY = (room: Room, c: number): [number, number] => [(c % GW) * CELL + CELL / 2 - ((room.walk as Field).ox ?? 0), Math.floor(c / GW) * CELL + CELL / 2 - ((room.walk as Field).oy ?? 0)];
export const ROOM_IDS = (z: ZoneId, k: Raw['kind']) => Object.keys(RAW.rooms).filter(r => RAW.rooms[r]!.zone === z && RAW.rooms[r]!.kind === k);

/** Exact distance to the nearest cell for which `on` holds (two passes of parabolas). */
function edt(on: (i: number) => boolean): Float32Array {
  const INF = 1e7, d = new Float32Array(GW * GH), run = (n: number, get: (q: number) => number, put: (q: number, v: number) => void) => {
    const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1); for (let q = 0; q < n; q++) f[q] = get(q); let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) { let s: number; for (;;) { const p = v[k]!; s = (f[q]! + q * q - f[p]! - p * p) / (2 * q - 2 * p); if (s > z[k]! || k === 0) break; k--; } if (s <= z[k]!) { v[k] = q; } else { k++; v[k] = q; z[k] = s; } z[k + 1] = INF; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1]! < q) k++; put(q, (q - v[k]!) ** 2 + f[v[k]!]!); }
  };
  for (let i = 0; i < d.length; i++) d[i] = on(i) ? 0 : INF;
  for (let x = 0; x < GW; x++) run(GH, y => d[y * GW + x]!, (y, v) => { d[y * GW + x] = v; });
  for (let y = 0; y < GH; y++) run(GW, x => d[y * GW + x]!, (x, v) => { d[y * GW + x] = v; });
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]!) * CELL; return d;
}
const signed = (stop: (c: number) => boolean, g: Uint8Array) => { const a = edt(i => stop(g[i]!)), b = edt(i => !stop(g[i]!)); for (let i = 0; i < a.length; i++) a[i] = a[i]! > 0 ? a[i]! - CELL / 2 : CELL / 2 - b[i]!; return a; };
const made = new Map<string, Room>();
export function roomOf(id: string): Room {
  let r = made.get(id); if (r) return r;
  if (id.startsWith('final:')) { // the ground (0), nothing to stand on round it (2), and far out where shots end (1)
    const cells = new Uint8Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = i * CELL + 2 - FINAL.ox, y = j * CELL + 2 - FINAL.oy; cells[j * GW + i] = (x / FINAL.rx) ** 2 + (y / FINAL.ry) ** 2 <= 1 ? 0 : (x / (FINAL.rx + 64)) ** 2 + (y / (FINAL.ry + 64)) ** 2 <= 1 ? 2 : 1; }
    const walk = signed(c => c !== 0, cells) as Field, fly = signed(c => c === 1, cells) as Field, spots: number[] = []; for (const f of [walk, fly]) { f.ox = FINAL.ox; f.oy = FINAL.oy; } for (let i = 0; i < walk.length; i++) if (walk[i]! > 16) spots.push(i);
    r = { zone: 'rift', kind: 'boss', start: [0, 104], doors: [], open: spots.length, props: [], id, cells, walk, fly, spots, final: id.slice(6) }; made.set(id, r); return r;
  }
  const raw = RAW.rooms[id]!, cells = new Uint8Array(GW * GH), bin = atob(raw.grid); let n = 0;
  for (let i = 0; i < bin.length; i++) { const b = bin.charCodeAt(i); for (let k = (b & 63) + 1; k > 0; k--) cells[n++] = b >> 6; }
  const walk = signed(c => c !== 0, cells), fly = signed(c => c === 1 || c === 3, cells), spots: number[] = [];
  for (let i = 0; i < walk.length; i++) if (walk[i]! > 16) spots.push(i);
  r = { ...raw, id, cells, walk, fly, spots }; made.set(id, r); return r;
}
/** Distance at any point, between the cells' middles. */
export function dist(f: Float32Array, x: number, y: number): number {
  const o = (f as Field).ox; if (o !== undefined) { x += o; y += (f as Field).oy!; }
  const u = x / CELL - 0.5, v = y / CELL - 0.5, i = Math.max(0, Math.min(GW - 2, Math.floor(u))), j = Math.max(0, Math.min(GH - 2, Math.floor(v))), a = Math.max(0, Math.min(1, u - i)), b = Math.max(0, Math.min(1, v - j)), n = j * GW + i;
  return (f[n]! * (1 - a) + f[n + 1]! * a) * (1 - b) + (f[n + GW]! * (1 - a) + f[n + GW + 1]! * a) * b;
}
/** A body of radius `r` set beside whatever it runs into: it slides along slanting walls, because it is pushed straight away from the nearest one. */
export function slide(f: Float32Array, x: number, y: number, r: number): [number, number] {
  for (let k = 0; k < 4; k++) {
    const d = dist(f, x, y); if (d >= r) break;
    let gx = dist(f, x + 3, y) - dist(f, x - 3, y), gy = dist(f, x, y + 3) - dist(f, x, y - 3); const l = Math.hypot(gx, gy); if (l < 1e-4) { const o = (f as Field).ox !== undefined; gx = (o ? 0 : RW / 2) - x; gy = (o ? 0 : RH / 2) - y; const m = Math.hypot(gx, gy) || 1; x += (gx / m) * 2; y += (gy / m) * 2; continue; }
    x += (gx / l) * (r - d + 0.02); y += (gy / l) * (r - d + 0.02);
  }
  return [x, y];
}
/** How far one gets from (x, y) along `a` before something nearer than `r` stops it. */
export function ray(f: Float32Array, x: number, y: number, a: number, max: number, r = 2): number { const c = Math.cos(a), s = Math.sin(a); let t = 0; while (t < max) { const d = dist(f, x + c * t, y + s * t); if (d < r && t > 6) return t; t += Math.max(2.5, (d - r) * 0.9); } return max; }
/** Can one go straight from one place to another? */
export const clear = (f: Float32Array, x: number, y: number, x2: number, y2: number, r = 5) => { const d = Math.hypot(x2 - x, y2 - y); return d < 8 || ray(f, x, y, Math.atan2(y2 - y, x2 - x), d, r) >= d; };

// ---- the way round corners: a map of steps to a place, on every second cell
const FW = GW / 2, FH = GH / 2;
export interface Flow { at: Uint16Array; x: number; y: number }
export function flowTo(room: Room, x: number, y: number, old?: Flow): Flow {
  const at = old?.at ?? new Uint16Array(FW * FH), q = new Int32Array(FW * FH), ok = (i: number, j: number) => room.walk[(j * 2 + 1) * GW + i * 2 + 1]! > 7; at.fill(65535);
  const sx = Math.max(0, Math.min(FW - 1, Math.floor(x / 8))), sy = Math.max(0, Math.min(FH - 1, Math.floor(y / 8))); let n = 0, h = 0; at[sy * FW + sx] = 0; q[n++] = sy * FW + sx;
  while (h < n) { const c = q[h++]!, i = c % FW, j = (c / FW) | 0, v = at[c]! + 1; for (let k = 0; k < 4; k++) { const a = i + (k === 0 ? 1 : k === 1 ? -1 : 0), b = j + (k === 2 ? 1 : k === 3 ? -1 : 0); if (a < 0 || b < 0 || a >= FW || b >= FH) continue; const m = b * FW + a; if (at[m] !== 65535 || !ok(a, b)) continue; at[m] = v; q[n++] = m; } }
  return { at, x, y };
}
/** The heading of the next step on that way (null = there is none). */
export function follow(f: Flow, x: number, y: number): number | null {
  const i = Math.floor(x / 8), j = Math.floor(y / 8); let best = f.at[j * FW + i] ?? 65535, dx = 0, dy = 0;
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= FW || q >= FH) continue; const v = f.at[q * FW + p]!; if (v < best) { best = v; dx = p * 8 + 4 - x; dy = q * 8 + 4 - y; } }
  return dx || dy ? Math.atan2(dy, dx) : null;
}
