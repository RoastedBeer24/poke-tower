// 불가사의 던전: making a floor. Rooms on a loose grid, corridors between neighbours, water, stairs, items, traps, sleeping Pokemon; now and then
// a 켈리몬 shop or a monster house; a single arena for the boss floors. Everything comes from the run's own random numbers.
import { BOSSES } from './data';

export const W = 48, H = 30;
export interface Room { x: number; y: number; w: number; h: number }
export interface Plan { cells: string[]; rooms: Room[]; start: [number, number]; stairs: [number, number] | null; shop?: number; house?: number }
export const inRoom = (r: Room, x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
export const roomAt = (rooms: Room[], x: number, y: number) => rooms.findIndex(r => inRoom(r, x, y));

export function makeFloor(floor: number, rand: () => number): Plan {
  for (let k = 0; k < 40; k++) { const p = BOSSES[floor] ? arena(rand) : tryFloor(floor, rand); if (p) return p; }
  throw new Error('no floor');
}
const int = (rand: () => number, a: number, b: number) => a + Math.floor(rand() * (b - a + 1));

/** The boss's room: wide, a few pillars, water at the sides. */
function arena(rand: () => number): Plan {
  const g = Array.from({ length: H }, () => Array<string>(W).fill('#')), r: Room = { x: 16, y: 7, w: 17, h: 15 };
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[y]![x] = '.';
  for (const [x, y] of [[20, 11], [28, 11], [20, 17], [28, 17]] as const) { g[y]![x] = '#'; if (rand() < 0.5) g[y]![x + (x < 24 ? 1 : -1)] = '#'; }
  for (const x of [r.x, r.x + r.w - 1]) for (let y = 12; y < 17; y++) g[y]![x] = '~';
  return { cells: g.map(a => a.join('')), rooms: [r], start: [24, 17], stairs: null };
}

function tryFloor(floor: number, rand: () => number): Plan | null {
  const g = Array.from({ length: H }, () => Array<string>(W).fill('#'));
  const cols = int(rand, 3, 4), rows = int(rand, 2, 3), cw = Math.floor((W - 2) / cols), ch = Math.floor((H - 2) / rows), rooms: Room[] = [], at: (number | null)[][] = [], hubs: [number, number][][] = [];
  for (let j = 0; j < rows; j++) { at.push([]); hubs.push([]); for (let i = 0; i < cols; i++) {
    const bx = 1 + i * cw, by = 1 + j * ch;
    if (rand() < 0.8) {
      const w = int(rand, 5, Math.min(12, cw - 3)), h = int(rand, 4, Math.min(8, ch - 3)), x = bx + int(rand, 1, cw - w - 2), y = by + int(rand, 1, ch - h - 2);
      at[j]!.push(rooms.length); rooms.push({ x, y, w, h });
      for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) g[b]![a] = '.';
      hubs[j]!.push([int(rand, x + 1, x + w - 2), int(rand, y + 1, y + h - 2)]);
    } else { at[j]!.push(null); hubs[j]!.push([bx + (cw >> 1), by + (ch >> 1)]); }
  } }
  if (rooms.length < 4) return null;
  // a tree over the grid, then a few more ways
  const links: [number, number, number, number][] = [], seen = new Set(['0,0']), all: [number, number, number, number][] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { if (i + 1 < cols) all.push([i, j, i + 1, j]); if (j + 1 < rows) all.push([i, j, i, j + 1]); }
  while (seen.size < cols * rows) { const l = all.filter(([a, b, c, d]) => seen.has(`${a},${b}`) !== seen.has(`${c},${d}`)), e = l[Math.floor(rand() * l.length)]!; links.push(e); seen.add(`${e[0]},${e[1]}`); seen.add(`${e[2]},${e[3]}`); }
  for (const e of all) if (!links.includes(e) && rand() < 0.3) links.push(e);
  const dig = (x: number, y: number) => { if (g[y]![x] === '#') g[y]![x] = ','; };
  for (const [a, b, c, d] of links) {
    let [x, y] = hubs[b]![a]!; const [tx, ty] = hubs[d]![c]!;
    // out of the room straight, one bend half way: corridors one cell wide that never run beside each other for long
    if (b === d) { const mid = 1 + c * cw - 1; while (x !== mid) { dig(x, y); x += Math.sign(mid - x); } while (y !== ty) { dig(x, y); y += Math.sign(ty - y); } while (x !== tx) { dig(x, y); x += Math.sign(tx - x); } }
    else { const mid = 1 + d * ch - 1; while (y !== mid) { dig(x, y); y += Math.sign(mid - y); } while (x !== tx) { dig(x, y); x += Math.sign(tx - x); } while (y !== ty) { dig(x, y); y += Math.sign(ty - y); } }
    dig(tx, ty);
  }
  // blind corridors of cells without a room are cut back to the first fork
  for (let again = true; again; ) { again = false; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y]![x] === ',' && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => g[y + b!]![x + a!] !== '#').length < 2) { g[y]![x] = '#'; again = true; } }
  const open = (x: number, y: number) => g[y]?.[x] === '.' || g[y]?.[x] === ',';
  // ponds: away from doors, a blob inside a room or beside it; every floor cell must still be reachable
  for (let k = int(rand, 0, 3); k > 0; k--) { let x = int(rand, 3, W - 4), y = int(rand, 3, H - 4); for (let n = int(rand, 10, 34); n > 0; n--) { if (x > 1 && y > 1 && x < W - 2 && y < H - 2 && g[y]![x] !== ',') g[y]![x] = '~'; const d = [[1, 0], [-1, 0], [0, 1], [0, -1]][int(rand, 0, 3)]!; x += d[0]!; y += d[1]!; } }
  const free: [number, number, number][] = [];
  rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (g[y]![x] === '.') free.push([x, y, i]); });
  if (free.length < 60 || rooms.some((_, i) => free.filter(f => f[2] === i).length < 12)) return null;
  const s = free[Math.floor(rand() * free.length)]!, seenAt = new Set([`${s[0]},${s[1]}`]), q: [number, number][] = [[s[0], s[1]]];
  for (let i = 0; i < q.length; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = q[i]![0] + a, y = q[i]![1] + b, id = `${x},${y}`; if (open(x, y) && !seenAt.has(id)) { seenAt.add(id); q.push([x, y]); } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (open(x, y) && !seenAt.has(`${x},${y}`)) return null;
  const doors = (i: number) => { const r = rooms[i]!; let n = 0; for (let x = r.x - 1; x <= r.x + r.w; x++) for (let y = r.y - 1; y <= r.y + r.h; y++) if (!inRoom(r, x, y) && g[y]![x] === ',' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inRoom(r, x + a!, y + b!))) n++; return n; };
  // the stairs in another room than the start, never in a corridor's mouth
  const quiet = (x: number, y: number) => ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[y + b!]![x + a!] === ',');
  const st = free.filter(f => f[2] !== s[2] && quiet(f[0], f[1])); if (!st.length) return null;
  const e = st[Math.floor(rand() * st.length)]!, p: Plan = { cells: g.map(a => a.join('')), rooms, start: [s[0], s[1]], stairs: [e[0], e[1]] };
  const spare = rooms.map((_, i) => i).filter(i => i !== s[2] && i !== e[2] && doors(i) > 0);
  const wide = spare.filter(i => rooms[i]!.w >= 5 && rooms[i]!.h >= 5 && free.filter(f => f[2] === i).length === rooms[i]!.w * rooms[i]!.h);
  if (floor > 1 && wide.length && rand() < 0.2) p.shop = wide[Math.floor(rand() * wide.length)]!;
  const big = spare.filter(i => i !== p.shop && free.filter(f => f[2] === i).length >= 24);
  if (floor > 3 && big.length && rand() < 0.14) p.house = big[Math.floor(rand() * big.length)]!;
  return p;
}
