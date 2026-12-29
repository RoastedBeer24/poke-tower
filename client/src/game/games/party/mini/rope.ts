// 무너지는 다리: four run east over a rope bridge that breaks up behind them, in three stretches with a rock pillar between. Jump the gaps, hop the shock wave that runs through the planks, break the log heaps together. Who misses hangs on the far edge until a friend pulls him up (or he works himself up); who drops comes back at the next pillar. Three across = won.
// The knack: don't all run off: one who stops for a hanging friend saves more time than the balloon gives back; rotten planks hold the first one only.
import { bump, can, clamp, luck, move, pose, range, rnd, sec, tapA, tapB, tell, walk, type Base, type Input, type Mem, type MiniDef } from '../core';

export const PLANK = 14, HALF = 27, LONG = 1120, REST = 170, FROM = 0, SPAN = LONG + REST, STRETCHES = 3, GOAL_X = SPAN * STRETCHES - REST, HANG = sec(6), LIFT = 46, WAVE = 215;
/** where stretch k begins and ends; between them lies firm rock */ export const from = (k: number) => k * SPAN, to = (k: number) => k * SPAN + LONG;
/** a gap: [its west end, how long]; a rotten place the same with the tick it was first stepped on (0 = still whole) */
export interface Logs { x: number; hp: number }
export interface Rope extends Base { gaps: [number, number][]; rot: [number, number, number][]; logs: Logs[]; /** how far the bridge is gone, how fast it goes */ fx: number; fv: number; /** which stretch it eats; it waits at a pillar until this tick */ k: number; wait: number; /** a shock wave: where, 0 = none; when the next comes */ wave: number; next: number; /** hanging: the tick it began (0 = not), how far it is up again */ hang: number[]; up: number[]; /** fallen: the tick (0 = not) */ gone: number[]; over: boolean[]; /** the last one's x that counts for the view */ lead: number; helps: number[] }
export const need = (s: Rope) => Math.ceil(s.g.length * 0.75), across = (s: Rope) => s.over.filter(Boolean).length;
export const rock = (x: number) => x < 0 || x >= GOAL_X || (x % SPAN) >= LONG;
export const ROT = 34;
/** the gap at x (none = null); a rotten place is one once it broke */
export function hole(s: Rope, x: number): [number, number] | null { for (const g of s.gaps) if (x > g[0] && x < g[0] + g[1]) return g; for (const r of s.rot) if (r[2] && s.n > r[2] + ROT && x > r[0] && x < r[0] + r[1]) return [r[0], r[1]]; return null; }
/** a bot's look ahead: a gap, or a rotten place that will be broken by the time it gets there */
const soon = (s: Rope, x: number, g: { x: number }) => hole(s, x) ?? s.rot.find(r => r[2] && x > r[0] && x < r[0] + r[1] && s.n + (r[0] + r[1] - g.x) / 1.7 > r[2] + ROT) ?? null;
const fallOff = (s: Rope, k: number) => { const g = s.g[k]!; s.gone[k] = s.n; s.hang[k] = 0; g.st = 0; g.vz = 0; pose(s, g, 'hurt', true); tell(s, 'gone', k, g.x, g.y); };
const def: MiniDef<Rope> = {
  id: 'rope', name: '무너지는 다리', kind: 'coop', secs: 75, goal: '다리가 무너져요! 셋 넘게 건너편으로', keys: { move: '달리기', a: '뛰기', b: '끌어올리기 · 부수기' }, btn: { a: '뛰기', b: '영차!' },
  tips: ['끊어진 곳은 뛰어넘고, 통나무는 다 함께 때려서 치워요.', '빠지면 끝에 매달려요. 가까이서 B를 꾹 눌러 끌어올려 주세요! 매달렸을 때 A를 연타하면 조금씩 올라와요.', '출렁이는 물결이 뒤에서 다리를 타고 와요. 뛰어서 넘어요!', '금 간 널빤지는 처음 밟은 다음 곧 부서져요.', '함께하는 친구가 많을수록, 컴퓨터가 강할수록 다리가 빨리 무너져요.'],
  init: b => { const n = b.g.length, z = () => Array.from({ length: n }, () => 0), s: Rope = { ...b, gaps: [], rot: [], logs: [], fx: -60, fv: 0, k: 0, wait: sec(1.6), wave: 0, next: sec(12), hang: z(), up: z(), gone: z(), over: Array.from({ length: n }, () => false), lead: 0, helps: z() };
    for (let k = 0; k < STRETCHES; k++) { let x = from(k) + 150, last = -1; const at = from(k) + LONG * (k === 1 ? 0.42 : 0.6), at2 = k === 2 ? from(k) + LONG * 0.26 : -999; while (x < to(k) - 120) { if (Math.abs(x - at) < 96 || Math.abs(x - at2) < 96) { x += PLANK; continue; } const u = rnd(s), w = last === 0 && u < 0.42 ? 1 : u < 0.62 ? 0 : 1; const X = Math.round(x / PLANK) * PLANK; if (w === 0) { const l = PLANK * (k === 0 ? 2 : rnd(s) < 0.5 ? 2 : 3); s.gaps.push([X, l]); } else s.rot.push([X, PLANK * 3, 0]); last = w; x = X + 42 + range(s, 60, [130, 104, 84][k]!); } s.logs.push({ x: Math.round(at), hp: 6 + k + Math.round(b.hd) }); if (at2 > 0) s.logs.push({ x: Math.round(at2), hp: 7 + Math.round(b.hd) }); }
    s.logs.sort((a, b) => a.x - b.x); s.g.forEach((g, i) => { g.x = -30 - (i % 2) * 28; g.y = (i - (n - 1) / 2) * 13; g.f = 0; }); return s; },
  step: (s, I) => { const on = s.g.map((_, k) => k).filter(k => !s.gone[k]);
    // the bridge goes: faster from stretch to stretch, faster still when everybody is far ahead; it waits at a pillar till the last one is off
    const last = Math.min(...on.map(k => s.g[k]!.x), 1e9), lead = Math.max(...on.map(k => s.g[k]!.x), 0); s.lead = Math.max(s.lead, lead);
    if (s.n > s.wait && s.k < STRETCHES) { const far = last - s.fx, v = [68, 76, 84][s.k]! * (1 + s.hd * (s.hd < 0 ? 0.2 : 0.09)) + (last < 1e9 && far > 230 ? 34 : 0) + (s.n > sec(62) ? 40 : 0); s.fv += (v - s.fv) * 0.05; const was = s.fx; s.fx += s.fv / 60; if (Math.floor(was / 56) !== Math.floor(s.fx / 56)) tell(s, 'snap', Math.round(s.fx)); if (s.fx >= to(s.k)) { s.fx = to(s.k) - 1; if (last >= to(s.k) || last === 1e9) { s.k++; s.fv = 0; s.fx = s.k < STRETCHES ? from(s.k) - 1 : s.fx; s.wait = s.n + sec(1.3); } } }
    // shock waves run ahead of it, from the second stretch on
    if (s.wave) { s.wave += WAVE / 60; if (rock(s.wave) || s.wave > lead + 260) { s.wave = 0; s.next = s.n + sec(range(s, 4.2, 6.5)); } } else if (s.k >= 1 && s.k < STRETCHES && s.n >= s.next && s.n > s.wait && last < to(s.k) - 260 && s.fx > from(s.k)) { s.wave = s.fx + 2; tell(s, 'wave', 0); }
    for (const r of s.rot) if (r[2] && s.n === r[2] + ROT + 1) tell(s, 'rot', r[0] + r[1] / 2);
    s.g.forEach((g, k) => { const i = I[k]!, a = tapA(g, i), b = tapB(g, i);
      if (s.gone[k]) { // it comes back by balloon once somebody has reached the next pillar (never over the last one)
        const t = s.n - s.gone[k]!; if (t < 60) { g.z -= t * 0.18; return; } const p = on.length ? Math.floor((lead - LONG) / SPAN) : -1; if (p >= 0 && p < STRETCHES - 1 && lead >= to(p) + 12 && lead < to(p) + REST + 60 && t > 80 && g.x < to(p)) { s.gone[k] = 0; g.x = to(p) + 40 + k * 16; g.y = (k - 1.5) * 12; g.z = 120; g.vx = g.vy = g.vz = 0; g.f = 0; g.st = 0; pose(s, g, 'hop'); tell(s, 'back', k, g.x, g.y); } return; }
      if (s.hang[k]) { const t = s.n - s.hang[k]!; g.vx = g.vy = 0; g.z = -13; if (a) { s.up[k]! += 2.6; tell(s, 'try', k); } else s.up[k] = Math.max(0, s.up[k]! - 0.12); if (g.x < s.fx + 3 || t > HANG) { fallOff(s, k); return; }
        if (s.up[k]! >= LIFT) { s.hang[k] = 0; g.z = 0; g.x += 12; g.vz = 120; g.st = s.n + 8; pose(s, g, 'hop', true); tell(s, 'saved', k, g.x, g.y); } return; }
      if (s.over[k]) { walk(s, g, { ...i, x: g.x < GOAL_X + 60 + k * 16 ? 1 : 0, y: 0 }, { speed: 80 }); move(g); return; }
      // running and jumping
      walk(s, g, i, { speed: 104, grip: 0.24, air: 0.12 }); if (a && can(s, g) && g.z < 1) { g.vz = 196; pose(s, g, 'hop', true); tell(s, 'hop', k, g.x, g.y); }
      // pulling a friend up, or a blow at the logs
      const h = s.g.findIndex((q, j) => j !== k && s.hang[j] && Math.hypot(q.x - g.x, (q.y - g.y) * 0.7) < 30); if (i.b && h >= 0 && g.z < 1) { s.up[h]! += 1; g.vx *= 0.5; g.vy *= 0.5; pose(s, g, 'charge'); if (s.up[h]! >= LIFT) { s.helps[k]!++; g.pt += 3; } if (s.n % 14 === 0) tell(s, 'pull', k, h); }
      else if (b && s.n > g.st) { pose(s, g, 'attack', true); g.st = s.n + 12; const l = s.logs.find(q => q.hp > 0 && Math.abs(q.x - g.x) < 30); if (l) { l.hp--; g.pt += 1; tell(s, l.hp ? 'chop' : 'clear', l.x, g.y, l.hp); } else tell(s, 'swing', k); }
      const x0 = g.x, land = move(g); g.y = clamp(g.y, -HALF, HALF); for (const l of s.logs) if (l.hp > 0 && ((x0 <= l.x - 13 && g.x > l.x - 13) || (x0 >= l.x + 13 && g.x < l.x + 13))) { g.x = x0 <= l.x ? l.x - 13 : l.x + 13; g.vx = 0; } g.x = Math.max(g.x, -110); if (land) { tell(s, 'land', k, g.x, g.y); pose(s, g, 'idle'); }
      if (g.z <= 0.5 && !rock(g.x)) { if (g.x <= s.fx) { fallOff(s, k); return; } const q = hole(s, g.x); if (q) { s.hang[k] = s.n; s.up[k] = 0; g.f = 0; g.x = q[0] + q[1] - 2; g.z = -13; g.vx = g.vy = g.vz = 0; pose(s, g, 'hurt', true); tell(s, 'hang', k, g.x, g.y); return; }
        for (const r of s.rot) if (!r[2] && g.x > r[0] && g.x < r[0] + r[1]) { r[2] = s.n; tell(s, 'creak', r[0] + r[1] / 2); }
        if (s.wave && Math.abs(s.wave - g.x) < 7 && s.n > g.st) { g.st = s.n + 40; g.vx = 40; g.vz = 90; pose(s, g, 'rotate', true); tell(s, 'trip', k, g.x, g.y); } }
      if (g.x >= GOAL_X + 14) { s.over[k] = true; g.pt += 2; tell(s, 'over', k, g.x, g.y); } });
    const live = s.g.map((g, k) => ({ g, k })).filter(({ k }) => !s.gone[k] && !s.hang[k] && !s.over[k]); if (live.length > 1) { const out = s.g.map(g => g.out); s.g.forEach((g, k) => { g.out = s.gone[k] || s.hang[k] || s.over[k] ? 1 : 0; }); bump(s, 7, 0.4); s.g.forEach((g, k) => { g.out = out[k]!; g.y = clamp(g.y, -HALF, HALF); }); }
    if (s.g.every((_, k) => s.gone[k] || s.over[k]) && (on.length === 0 || across(s) + s.gone.filter(Boolean).length === s.g.length) && s.gone.every(t => !t || s.n > t + 50)) { const out = !on.some(k => !s.over[k]); if (out) s.end = s.n; }
  },
  after: s => { const l = s.g.map((_, k) => k).filter(k => s.over[k]); s.g.forEach((g, k) => { if (s.gone[k]) return; const i = l.indexOf(k), X = GOAL_X + 48 + i * 27, Y = i % 2 ? 12 : -8; if (i < 0) { move(g); return; } const far = Math.hypot(X - g.x, Y - g.y) > 5; walk(s, g, { x: far ? clamp((X - g.x) / 14, -1, 1) : 0, y: far ? clamp((Y - g.y) / 14, -1, 1) : 0, a: false, b: false }, { speed: 84 }); if (!far) g.f = Math.PI / 2; move(g); if (!far && g.z < 1 && (s.n + k * 13) % 50 === 0) { g.vz = 130; pose(s, g, 'hop', true); } else if (!far && g.z < 1 && g.an !== 'idle') pose(s, g, 'idle'); }); },
  bot: (s, me, lv, m: Mem): Input => { const g = s.g[me]!, r: Input = { x: 0, y: 0, a: false, b: false }; if (s.gone[me] || s.over[me]) return r; if (s.hang[me]) { r.a = s.n % [12, 11, 9][lv]! === 0; return r; }
    r.x = 1; const yy = (me - (s.g.length - 1) / 2) * 14; r.y = clamp((yy - g.y) / 10, -0.6, 0.6);
    // a friend hangs: go to it while the bridge still holds
    let f = -1, fd = [115, 130, 190][lv]!; s.g.forEach((q, j) => { if (j !== me && s.hang[j]) { const d = Math.abs(q.x - g.x), time = (q.x - s.fx) / Math.max(40, s.fv), near = s.g.filter((o, i) => i !== me && !s.hang[i] && !s.gone[i] && Math.abs(o.x - q.x) < 34).length; if (d < fd && time > 0.7 + d / 100 && near < 2) { fd = d; f = j; } } }); if (f >= 0 && !s.wave) { const q = s.g[f]!, X = q.x + 13; const gap = hole(s, g.x + Math.sign(X - g.x) * 9); if (Math.abs(q.x - g.x) < 24 && Math.abs(q.y - g.y) < 18) { r.x = 0; r.y = 0; r.b = true; return r; } r.x = clamp((X - g.x) / 14, -1, 1); r.y = clamp((q.y - g.y) / 10, -1, 1); if (gap && Math.abs(X - g.x) > 20) r.a = g.z < 1; return r; }
    const l = s.logs.find(q => q.hp > 0 && q.x > g.x && q.x - g.x < 26); if (l) { r.x = q0(l.x - g.x > 15); r.b = s.n % [17, 14, 13][lv]! === 0; if (s.wave && g.x - s.wave > 0 && g.x - s.wave < [16, 26, 24][lv]!) r.a = true; return r; }
    // the edge of a gap: jump a little before it (a weak one now and then too late)
    if (g.z < 1) { let e = 0, id = 0; for (let d = 4; d < 30 && !e; d += 3) if ((lv ? soon(s, g.x + d, g) : hole(s, g.x + d)) && !rock(g.x + d)) { e = d; id = (soon(s, g.x + d, g) ?? hole(s, g.x + d))![0]!; } if (e) { if (m.id !== id) { m.id = id; m.late = luck(m) < [0.23, 0.17, 0.07][lv]! ? 1 : 0; m.d = 8 + luck(m) * 8; } if (!m.late && e < m.d!) r.a = true; }
      const w = g.x - s.wave; if (s.wave && w > 0 && w < 40) { if (m.wv !== s.next) { m.wv = s.next; m.miss = luck(m) < [0.34, 0.24, 0.08][lv]! ? 1 : 0; } if (!m.miss && w < 22) r.a = true; } }
    if (g.x > to(Math.min(STRETCHES - 1, Math.floor(g.x / SPAN))) + 60 && g.x < GOAL_X && rock(g.x) && s.wait > s.n + 20 && lv > 0) r.x = 0.6; return r; },
  score: s => s.g.map(() => (across(s) >= need(s) ? 1 : 0)), show: s => `${across(s)}/${need(s)}`,
};
const q0 = (b: boolean) => (b ? 1 : 0);
export default def;
