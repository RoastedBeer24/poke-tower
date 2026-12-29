// 발자국 색칠: a big white cloth in the dyers' yard; every step leaves a dab of one's colour, and a ring of it fills up inside at once, whatever lay there. The knack: big rings pay most, and a charge across somebody's line opens his before it closes.
import { apart, can, clamp, HZ, inBox, knock, luck, move, pose, rnd, sec, seat, tapA, tell, toward, walk, bump, type Base, type Input, type Mem, type MiniDef } from '../core';

/** the cloth's cells: 25 x 19, 12 px each, its middle at (0, 0) */ export const W = 25, H = 19, C = 12, X0 = -W * C / 2, Y0 = -H * C / 2;
export interface Paint extends Base { /** whose each cell is, row by row: '0' nobody's, '1'-'4' a seat's */ c: string; /** charging until; the next one is ready at */ ds: number[]; cd: number[]; /** paints three wide until */ wd: number[]; /** the tubs of dye: x, y */ p: [number, number][]; np: number }
/** whoever has clearly the least (under half of the most) leaves prints three wide */ export const wide = (s: Paint, k: number) => { const top = Math.max(...s.g.map(g => g.pt)); return top >= 40 && s.g[k]!.pt < top * 0.5; };
export const cellAt = (x: number, y: number) => clamp(Math.floor((y - Y0) / C), 0, H - 1) * W + clamp(Math.floor((x - X0) / C), 0, W - 1);
const at = (i: number) => ({ x: X0 + (i % W + 0.5) * C, y: Y0 + (Math.floor(i / W) + 0.5) * C });
/** what lies inside rings of `k`: the cells that can't get out to the cloth's edge without crossing its colour (a slanting line is shut too) */
function inside(c: string[], k: string): number[] { const out = new Uint8Array(W * H), q: number[] = [], go = (i: number) => { if (!out[i] && c[i] !== k) { out[i] = 1; q.push(i); } }; for (let x = 0; x < W; x++) { go(x); go((H - 1) * W + x); } for (let y = 0; y < H; y++) { go(y * W); go(y * W + W - 1); }
  while (q.length) { const i = q.pop()!, x = i % W, y = (i - x) / W; if (x) go(i - 1); if (x < W - 1) go(i + 1); if (y) go(i - W); if (y < H - 1) go(i + W); } const l: number[] = []; for (let i = 0; i < W * H; i++) if (!out[i] && c[i] !== k) l.push(i); return l; }
const def: MiniDef<Paint> = {
  id: 'paint', name: '발자국 색칠', kind: 'ffa', secs: 50, goal: '밟는 곳이 내 색! 빙 둘러싸면 안까지 칠해져요!',
  keys: { move: '걷기 (밟은 자리가 칠해져요)', a: '돌진 (굵게 칠하고, 부딪힌 상대를 밀어내요)' }, btn: { a: '돌진' },
  tips: ['내 색으로 빙 둘러싸면 그 안이 한꺼번에 내 색이 돼요. 남이 칠한 곳까지 빼앗을 수 있어요!', '크게 두를수록 좋지만, 다 잇기 전에 누가 선을 밟고 지나가면 끊어져요.', '물감통을 밟으면 둘레가 확 칠해지고 잠깐 동안 발자국이 굵어져요.', '내 색이 1등의 절반도 안 되면 발자국이 저절로 굵어져요. 역전을 노려 보세요!'],
  init: b => { const n = b.g.length, s: Paint = { ...b, c: '0'.repeat(W * H), ds: Array(n).fill(0), cd: Array(n).fill(0), wd: Array(n).fill(0), p: [], np: sec(6) }; seat(s, [{ x: -96, y: 60 }, { x: 96, y: 60 }, { x: -96, y: -60 }, { x: 96, y: -60 }]); return s; },
  step: (s, I) => {
    const c = [...s.c], todo = new Set<number>(), dab = (k: number, x: number, y: number, r: number) => { const q = String(k + 1); if (r <= 0) { const i = cellAt(x, y); if (c[i] !== q) { c[i] = q; todo.add(k); } return; } for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.hypot(i, j) > r + 0.45) continue; const X = Math.floor((x - X0) / C) + i, Y = Math.floor((y - Y0) / C) + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; if (c[Y * W + X] !== q) { c[Y * W + X] = q; todo.add(k); } } };
    s.g.forEach((g, k) => { const i = I[k]!, dash = s.n < s.ds[k]!; if (tapA(g, i) && can(s, g) && s.n >= s.cd[k]!) { s.ds[k] = s.n + 17; s.cd[k] = s.n + sec(2.2); const a = Math.hypot(i.x, i.y) > 0.2 ? Math.atan2(i.y, i.x) : g.f; g.f = a; g.vx = Math.cos(a) * 250; g.vy = Math.sin(a) * 250; pose(s, g, 'attack', true); tell(s, 'dash', k, g.x, g.y); }
      if (dash) { g.vx *= 0.972; g.vy *= 0.972; } else walk(s, g, i, { speed: 102, grip: 0.3 }); move(g); inBox(g, X0 + 5, Y0 + 5, -X0 - 5, -Y0 - 5);
      if (dash) s.g.forEach((o, j) => { if (j === k || apart(g, o) > 21 || s.n >= s.ds[k]!) return; knock(s, o, o.x - g.x + g.vx * 0.12, o.y - g.y + g.vy * 0.12, 170, 30, 80); s.ds[j] = 0; s.ds[k] = 0; g.vx *= 0.2; g.vy *= 0.2; tell(s, 'hit', j, o.x, o.y); dab(k, o.x, o.y, 2); });
      if (g.z < 3 && s.n >= g.st) dab(k, g.x, g.y, dash || s.n < s.wd[k]! || wide(s, k) ? 1 : 0); });
    bump(s, 8.5, 0.6);
    // tubs of dye
    if (s.n >= s.np && s.p.length < 2 && s.n < s.lim - sec(5)) { let q = { x: 0, y: 0 }, far = -1; for (let i = 0; i < 6; i++) { const p = { x: Math.round((rnd(s) - 0.5) * 230), y: Math.round((rnd(s) - 0.5) * 170) }, d = Math.min(...s.g.map(g => apart(g, p))); if (d > far) { far = d; q = p; } } s.p.push([q.x, q.y]); s.np = s.n + sec(6.5); tell(s, 'tub', q.x, q.y); }
    s.p = s.p.filter(([x, y]) => { const k = s.g.findIndex(g => Math.hypot(g.x - x, g.y - y) < 16 && g.z < 8); if (k < 0) return true; dab(k, x, y, 3); s.wd[k] = s.n + sec(3.2); tell(s, 'splat', k, x, y); return false; });
    // rings fill up
    for (const k of todo) { const l = inside(c, String(k + 1)); if (!l.length) continue; for (const i of l) c[i] = String(k + 1); const m = l.reduce((a, i) => { const p = at(i); return { x: a.x + p.x / l.length, y: a.y + p.y / l.length }; }, { x: 0, y: 0 }); tell(s, 'fill', k, m.x, m.y, l.length); }
    s.g.forEach(g => { g.f = g.f || 0; }); if (todo.size) { s.c = c.join(''); s.g.forEach((g, k) => { const q = String(k + 1); g.pt = c.reduce((a, v) => a + (v === q ? 1 : 0), 0); }); }
  },
  after: s => s.g.forEach(g => { g.vx *= 0.85; g.vy *= 0.85; move(g); inBox(g, X0 + 5, Y0 + 5, -X0 - 5, -Y0 - 5); if (s.n >= g.st) pose(s, g, 'idle'); }),
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }, q = String(me + 1), cx = Math.floor((g.x - X0) / C), cy = Math.floor((g.y - Y0) / C);
    const tub = s.p.find(p => Math.hypot(p[0] - g.x, p[1] - g.y) < [40, 60, 80][lv]!); if (tub) { const t = toward(g, tub[0], tub[1], 2); o.x = t.x; o.y = t.y; return o; }
    // a ring to walk: the one that wins most for its length, of those thought of
    if (!(m.k! >= 0) || m.k! > 4 || s.n > (m.till ?? 0)) { let best = -1e9; const left = (s.lim - s.n) / HZ; for (let t = 0; t < [4, 6, 10][lv]!; t++) { const w = 3 + Math.floor(luck(m) * [3, 4, 6][lv]!), h = 3 + Math.floor(luck(m) * [2, 3, 5][lv]!), x = clamp(cx - Math.floor(luck(m) * (w + 5)) + 2, 0, W - 1 - w), y = clamp(cy - Math.floor(luck(m) * (h + 5)) + 2, 0, H - 1 - h); let gain = 0, line = 0; for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const v = s.c[(y + j) * W + x + i]; if (v !== q) { gain += v === '0' ? 1 : 1.25; if (!i || !j || i === w || j === h) line++; } } const go = Math.min(...[[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(p => Math.hypot(p[0]! - cx, p[1]! - cy))), T = (go + (w + h) * 2) / 7.5; void line; if (T > left - 0.3) continue; const near = s.g.reduce((a, e, k) => a + (k !== me && Math.abs((e.x - X0) / C - x - w / 2) < w && Math.abs((e.y - Y0) / C - y - h / 2) < h ? 1 : 0), 0), v = gain / (T + 0.6) - near * 0.8 * lv * 0.5; if (v > best) { best = v; m.x = x; m.y = y; m.w = w; m.h = h; } }
      if (best < -1e8) { m.x = clamp(cx - 1, 0, W - 4); m.y = clamp(cy - 1, 0, H - 4); m.w = 3; m.h = 3; } const cs = [[0, 0], [1, 0], [1, 1], [0, 1]]; let d0 = 1e9; cs.forEach((p, i) => { const d = Math.hypot(m.x! + p[0]! * m.w! - cx, m.y! + p[1]! * m.h! - cy); if (d < d0) { d0 = d; m.s = i; } }); m.dir = luck(m) < 0.5 ? 1 : 3; m.k = 0; m.till = s.n + sec(1 + (m.w! + m.h!) * 2 / 6.5 + d0 / 7); }
    const cs = [[0, 0], [1, 0], [1, 1], [0, 1]][(m.s! + m.k! * m.dir!) % 4]!, tx = X0 + (m.x! + cs[0]! * m.w! + 0.5) * C, ty = Y0 + (m.y! + cs[1]! * m.h! + 0.5) * C, d = Math.hypot(tx - g.x, ty - g.y); if (d < 5) { m.k!++; m.go = s.n + luck(m) * [14, 9, 6][lv]!; }
    if (s.n < (m.go ?? 0)) return o; const e = s.g.find((f, k) => k !== me && apart(g, f) < 44); if (lv > 0 && e && s.n >= s.cd[me]! && luck(m) < [0, 0.02, 0.05][lv]!) { const a = Math.atan2(e.y - g.y, e.x - g.x); o.x = Math.cos(a); o.y = Math.sin(a); o.a = !g.ba; return o; }
    const t = toward(g, tx, ty, 1); let l = Math.hypot(t.x, t.y) || 1; if (d > 6) { l = l || 1; o.x = t.x / l; o.y = t.y / l; } else { o.x = t.x; o.y = t.y; } if (lv === 2 && d > 62 && Math.abs(Math.cos(Math.atan2(o.y, o.x) * 2)) > 0.97 && s.n >= s.cd[me]!) o.a = !g.ba; return o;
  },
  score: s => s.g.map(g => g.pt), show: (s, me) => `${Math.round(s.g[me]!.pt / (W * H) * 100)}%`,
  record: { of: (s, me) => Math.round(s.g[me]!.pt / (W * H) * 100), text: n => `${n}%` },
};
export default def;
