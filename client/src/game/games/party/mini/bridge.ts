// 기억의 다리: a gorge crossed on slabs, most of which give way. Before each crossing the ones that hold shine for a moment. The first on new ground shows the others the way (every slab that held keeps a print), and is paid for it at the island half way. Three crossings, there and
// back and there again. The knack: learn the turns, not every slab; follow the prints when unsure; and one shove at whoever hesitates on the edge.
import { apart, bump, can, clamp, luck, mixed, move, pose, rnd, sec, seat, shove, tapA, tell, toward, turnTo, walk, type Base, type Guy, type Input, type Mem, type MiniDef } from '../core';

/** 4 columns, the island, 4 columns; five rows. x of a column's west edge (from the west), y of a row's north edge */
export const COLS = 8, ROWS = 5, CW = 36, RH = 33, ISLE = 26, SIDE = ISLE + 4 * CW, BANK = 220, TOP = -Math.round(ROWS * RH / 2);
export const SHOW = [sec(2.6), sec(3.2), sec(3.1)] as const, PAY = [4, 3, 2, 1] as const, FALL = 62;
const LIMIT = sec(17), REST = sec(1.7);
export interface Bridge extends Base { rd: number; /** this crossing began (the shining); it was over (0 = not yet) */ at: number; over: number; /** which slabs hold: a bit per row, column by column as one meets them */ ok: number[]; /** the slab's way through: rows entered and left */ way: [number, number][]; /** when each broke (0 = whole) */ br: number[][]; /** who trod it first + 1 */ td: number[][]; /** seat by seat: when it fell (0), has been on the island, came over as number (0 = not) */ dn: number[]; is: number[]; in: number[]; /** the island's lamp: seat + 1 */ lit: number; falls: number[] }
/** 1 = this crossing goes east */
export const dir = (s: Bridge) => (s.rd & 1 ? -1 : 1);
/** the middle of a slab; columns count along the way */
export const slabAt = (s: Bridge, c: number, r: number) => { const k = dir(s) > 0 ? c : COLS - 1 - c, w = k < 4 ? -SIDE + k * CW : ISLE + (k - 4) * CW; return { x: w + CW / 2, y: TOP + (r + 0.5) * RH }; };
/** the slab under a point: [column, row], or null over bank or island; row outside 0-4 = beside the bridge */
export function cellOf(s: Bridge, x: number, y: number): [number, number] | null { if (Math.abs(x) >= SIDE || Math.abs(x) <= ISLE) return null; const k = x < 0 ? Math.floor((x + SIDE) / CW) : 4 + Math.floor((x - ISLE) / CW), c = clamp(k, 0, COLS - 1); return [dir(s) > 0 ? c : COLS - 1 - c, Math.floor((y - TOP) / RH)]; }
export const holds = (s: Bridge, c: number, r: number) => r >= 0 && r < ROWS && ((s.ok[c]! >> r) & 1) === 1;
export const goAt = (s: Bridge) => s.at + SHOW[s.rd]!;
/** 0-1: how bright a slab shines before the crossing. First all together, later a wave that runs along the bridge */
export function shine(s: Bridge, c: number, r: number, n = s.n) { if (!holds(s, c, r)) return 0; const t = n - s.at; if (t < 0) return 0; if (s.rd === 0) return clamp(Math.min((t - 16) / 10, (SHOW[0] - 14 - t) / 16), 0, 1); const o = 14 + c * (s.rd === 1 ? 14 : 13), l = s.rd === 1 ? 62 : 48; return clamp(Math.min((t - o) / 8, (o + l - t) / 12), 0, 1); }
/** once more, short, when it takes long */
export const again = (s: Bridge, n = s.n) => { const t = n - goAt(s) - sec(9); return s.over ? 0 : clamp(Math.min(t / 8, (54 - t) / 12), 0, 1); };
function lay(s: Bridge) { s.ok = []; s.way = []; let r = Math.floor(rnd(s) * ROWS); for (let c = 0; c < COLS; c++) { if (c === 4) r = Math.floor(rnd(s) * ROWS); const most = s.rd === 0 ? 2 : 3; let to = r; if (c % 4 !== 3 || rnd(s) < 0.4) for (let i = 0; i < 6 && (to === r || Math.abs(to - r) > most); i++) to = rnd(s) < 0.22 ? r : Math.floor(rnd(s) * ROWS); if (Math.abs(to - r) > most) to = r; let b = 0; for (let k = Math.min(r, to); k <= Math.max(r, to); k++) b |= 1 << k; s.ok.push(b); s.way.push([r, to]); r = to; } s.br = Array.from({ length: COLS }, () => Array(ROWS).fill(0) as number[]); s.td = Array.from({ length: COLS }, () => Array(ROWS).fill(0) as number[]); s.dn = s.g.map(() => 0); s.is = s.g.map(() => 0); s.in = s.g.map(() => 0); s.lit = 0; }
const home = (s: Bridge, k: number) => ({ x: s.is[k] ? 0 : -dir(s) * (SIDE + 24), y: (k - (s.g.length - 1) / 2) * 30 });
const def: MiniDef<Bridge> = {
  id: 'bridge', name: '기억의 다리', kind: 'ffa', secs: 72, goal: '빛난 발판을 외워 다리를 건너세요!',
  keys: { move: '걷기', a: '밀치기' }, btn: { a: '밀치기' },
  tips: ['건너기 전에 단단한 발판만 잠깐 빛나요. 꺾이는 곳을 외워 두세요!', '누가 밟고 간 단단한 발판에는 발자국이 남아요. 헷갈리면 따라가세요.', '떨어지면 처음 자리로, 섬을 지났으면 섬으로 돌아와요.', '섬에 맨 먼저 닿으면 2점, 다 건너면 온 차례대로 4·3·2·1점! 세 번 건너요.'],
  init: b => { const s: Bridge = { ...b, rd: 0, at: 1, over: 0, ok: [], way: [], br: [], td: [], dn: [], is: [], in: [], lit: 0, falls: b.g.map(() => 0) }; lay(s); const o = mixed(s, s.g.map((_, i) => i)); seat(s, s.g.map((_, k) => home(s, o[k]!))); s.g.forEach(g => (g.f = 0)); return s; },
  step: (s, I) => {
    if (s.over && s.n >= s.over + REST) { if (s.rd === 2) { s.end = s.n; return; } s.rd++; s.at = s.n; s.over = 0; lay(s); }
    const D = dir(s), go = goAt(s), n = s.g.length; if (s.n === s.at) tell(s, 'show', s.rd); if (s.n === go) tell(s, 'open', s.rd); if (s.n === go + sec(9)) tell(s, 'again', s.rd);
    s.g.forEach((g, k) => {
      if (s.dn[k]) { move(g, { floor: -400, fall: 760 }); g.vx *= 0.94; g.vy *= 0.94; if (s.n >= s.dn[k]! + FALL && !s.over) { const h = home(s, k); s.dn[k] = 0; Object.assign(g, { x: h.x, y: h.y, z: 34, vx: 0, vy: 0, vz: 0, f: D > 0 ? 0 : Math.PI, st: s.n + 10 }); pose(s, g, 'idle'); tell(s, 'back', k, h.x, h.y); } return; }
      const i = I[k]!; if (can(s, g) && tapA(g, i) && s.n > go) { shove(s, k, { v: 205, t: 20, foe: () => true, reach: 20 }); g.st = s.n + 11; g.vx = Math.cos(g.f) * 70; g.vy = Math.sin(g.f) * 70; }
      walk(s, g, i, { speed: 88, grip: 0.3 }); move(g);
      // the rope before the bridge while it shines; the banks' edges
      const a = g.x * D; if (s.n < go && a > -SIDE - 9) g.x = D * (-SIDE - 9); if (Math.abs(g.x) > BANK) { g.x = Math.sign(g.x) * BANK; g.vx = 0; } if (s.in[k] && g.x * D < SIDE + 9) { g.x = D * (SIDE + 9); g.vx = 0; } const E = Math.abs(g.x) >= SIDE ? 84 : 80; if (Math.abs(g.x) >= SIDE || Math.abs(g.x) <= ISLE) { if (Math.abs(g.y) > E) { g.y = Math.sign(g.y) * E; g.vy = 0; } }
    });
    bump(s, 8, 0.6);
    s.g.forEach((g, k) => { if (s.dn[k] || g.z > 1) return; const q = cellOf(s, g.x, g.y);
      if (q) { const [c, r] = q; if (r < 0 || r >= ROWS || s.br[c]![r]) return drop(s, g, k); if (!holds(s, c, r)) { s.br[c]![r] = s.n; tell(s, 'crack', c, r); return drop(s, g, k); } if (!s.td[c]![r]) { s.td[c]![r] = k + 1; tell(s, 'print', c, r, k); } return; }
      if (Math.abs(g.x) <= ISLE && !s.is[k] && s.n > go) { s.is[k] = 1; if (!s.lit) { s.lit = k + 1; g.pt += 2; tell(s, 'isle', k, 2); } }
      if (g.x * D >= SIDE + 2 && !s.in[k] && s.n > go && !s.over) { const m = Math.max(...s.in) + 1; s.in[k] = m; g.pt += PAY[m - 1]!; pose(s, g, 'hop', true); tell(s, 'home', k, m, PAY[m - 1]!); } });
    if (!s.over && s.n > go) { const m = Math.max(...s.in); if (m >= n - 1 || s.n > go + LIMIT) { s.over = s.n; tell(s, 'done', s.rd); } }
    if (s.over && s.n === s.over + REST - 34) s.g.forEach((g, k) => { if (!s.in[k]) { s.dn[k] = 0; Object.assign(g, { x: D * (SIDE + 24), y: (k - (n - 1) / 2) * 30, z: 40, vx: 0, vy: 0, vz: 0, st: 0 }); tell(s, 'carry', k, g.x, g.y); } });
  },
  after: s => s.g.forEach((g, k) => { g.vx *= 0.8; g.vy *= 0.8; if (!s.dn[k]) move(g); }),
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }, D = dir(s); if (m.rd !== s.rd) { m.rd = s.rd; for (let c = 0; c < COLS; c++) { let b = 0; for (let r = 0; r < ROWS; r++) if (holds(s, c, r) && luck(m) < [0.5, 0.68, 0.87][lv]! - s.rd * 0.03) b |= 1 << r; if (!b && luck(m) < 0.5) b = 1 << Math.floor(luck(m) * ROWS); m['c' + c] = b; } m.w = goAt(s) + luck(m) * [55, 34, 14][lv]!; m.on = -1; m.no = 0; }
    if (s.dn[me]) return o; if (s.over || s.in[me]) { const h = toward(g, D * (SIDE + 20 + (me & 1) * 18), (me - 1.5) * 34, 5); o.x = h.x * 0.8; o.y = h.y * 0.8; return o; } if (s.n < m.w!) { const t = { x: -D * (SIDE + 14 + (me & 1) * 16), y: slabAt(s, 0, s.way[0]![0]).y * (m.c0 ? 0.5 : 0) + (me - 1.5) * 26 }; const d = toward(g, t.x, t.y, 4); o.x = d.x; o.y = d.y; return o; }
    if (again(s) > 0.5) for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (holds(s, c, r) && luck(m) < [0.004, 0.012, 0.05][lv]!) m['c' + c] = m['c' + c]! | (1 << r);
    // a shove at whoever stands at an edge right before it
    if (can(s, g) && s.n > (m.no ?? 0) && luck(m) < [0.008, 0.02, 0.05][lv]!) { const e = s.g.findIndex((q, k) => k !== me && !s.dn[k] && !s.in[k] && apart(q, g) < 23 && cellOf(s, q.x, q.y) && Math.abs(turnTo(0, Math.atan2(q.y - g.y, q.x - g.x) - g.f, 9)) < 0.7); if (e >= 0) { m.no = s.n + 90; o.a = true; return o; } }
    const half = s.is[me] && Math.abs(g.x) <= ISLE + 1 ? 4 : 0, at = cellOf(s, g.x, g.y), know = (c: number, r: number) => !s.br[c]![r] && (s.td[c]![r] || ((m['c' + c]! >> r) & 1) === 1);
    // the nearest way over slabs it trusts; where that ends, the best guess
    const from: [number, number][] = at ? [at] : Array.from({ length: ROWS }, (_, r) => [half, r] as [number, number]), last = (at ? at[0] : half) < 4 ? 3 : 7, dist = new Map<number, number>(), prev = new Map<number, number>(), Q: number[] = []; const key = (c: number, r: number) => c * 8 + r;
    if (at) { dist.set(key(at[0], at[1]), 0); Q.push(key(at[0], at[1])); } else for (const [c, r] of from) if (know(c, r)) { dist.set(key(c, r), Math.abs(slabAt(s, c, r).y - g.y) / RH); Q.push(key(c, r)); }
    Q.sort((a, b) => dist.get(a)! - dist.get(b)!); let best = -1, bv = -99; while (Q.length) { const q = Q.shift()!, c = q >> 3, r = q & 7, v = c * 10 - dist.get(q)! * 1.1; if (v > bv) { bv = v; best = q; } for (const [a, b] of [[c + 1, r], [c, r - 1], [c, r + 1], [c - 1, r]] as const) { if (a < half || a > last || a < 0 || b < 0 || b >= ROWS || !know(a, b)) continue; const w = key(a, b); if (dist.has(w)) continue; dist.set(w, dist.get(q)! + 1); prev.set(w, q); Q.push(w); } }
    let tx: number, ty: number; const here = at ? key(at[0], at[1]) : -1;
    if (best >= 0 && best !== here) { let q = best; while (prev.has(q) && prev.get(q) !== here && (at || prev.get(q) !== undefined)) { const p = prev.get(q)!; if (p === here) break; q = p; } const p = slabAt(s, q >> 3, q & 7); tx = p.x; ty = p.y; m.gs = 0; }
    else { const c = at ? at[0] : half - 1, r = at ? at[1] : -1; if (at && c === last) { tx = g.x + D * 40; ty = g.y; } else { // nothing known goes on from here: wait a moment for somebody else to try, then guess
      if (!m.gs) m.gs = s.n + [70, 42, 22][lv]! * (0.5 + luck(m)); if (s.n < m.gs) { const p = at ? slabAt(s, at[0], at[1]) : { x: g.x, y: g.y }, d = toward(g, p.x, p.y, 4); o.x = d.x; o.y = d.y; return o; }
      const T = (at ? [[c + 1, r], [c, r - 1], [c, r + 1]] : Array.from({ length: ROWS }, (_, i) => [half, i])).filter(([a, b]) => b! >= 0 && b! < ROWS && a! <= last && !s.br[a!]![b!] && !s.td[a!]![b!]); if (!T.length) { o.x = -D; return o; } const w = T[Math.floor(luck(m) * T.length)]!; m['c' + w[0]] = m['c' + w[0]]! | (1 << w[1]!); m.gs = 0; const p = slabAt(s, w[0]!, w[1]!); tx = p.x; ty = p.y; } }
    if (at) { // over the middles of slabs, so as not to cut a corner
      const p = slabAt(s, at[0], at[1]); if (Math.abs(tx - p.x) > 2 && Math.abs(ty - p.y) < 2 && Math.abs(g.y - p.y) > 8) { tx = g.x; ty = p.y; } else if (Math.abs(ty - p.y) > 2 && Math.abs(tx - p.x) < 2 && Math.abs(g.x - p.x) > 9) { tx = p.x; ty = g.y; } } else if (Math.abs(g.y - ty) > 8 && Math.abs(g.x - tx) < CW) { tx = g.x; if (Math.abs(g.x) < SIDE + 10 && Math.abs(g.x) > ISLE) tx = -D * (SIDE + 12); }
    const d = toward(g, tx, ty, 3); o.x = d.x; o.y = d.y; return o;
  },
  score: s => s.g.map((g, k) => g.pt - s.falls[k]! * 0.01),
  show: (s, k) => `${s.g[k]!.pt}점`,
  record: { of: (s, k) => s.g[k]!.pt, text: n => `${n}점` },
};
function drop(s: Bridge, g: Guy, k: number) { s.dn[k] = s.n; s.falls[k]!++; g.vz = -20; pose(s, g, 'hurt', true); tell(s, 'fell', k, g.x, g.y); }
export default def;
