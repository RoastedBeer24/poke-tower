// 열매 바구니: berries rain on an orchard; one piles them on one's head and carries them to one's own basket. The more, the slower; a charge spills them. The knack: berries put in one after another are worth more each (so a big load pays), and the last ones can be
// thrown from afar when somebody is at one's heels.
import { apart, can, clamp, HZ, inBox, knock, luck, move, pose, range, rnd, sec, seat, tapA, tapB, tell, toward, turnTo, walk, bump, type Base, type Input, type Mem, type MiniDef } from '../core';

/** the four baskets, seat by seat */ export const HOME: readonly [number, number][] = [[-138, 74], [138, 74], [-138, -66], [138, -66]];
export const BOX = [-172, -100, 172, 106] as const, MAX = 8, IN = 25, DROP = 2.7, WORTH = [1, 2, 5], REACH = 84;
/** a berry: what (0 red, 1 blue, 2 gold, 3 = a hard nut), place, speed, since when it lies / the tick it lands (falling: vz = 0 and z worked out), who threw it (-1), its number */
export type Bit = [k: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, t: number, who: number, id: number];
export interface Berry extends Base { b: Bit[]; /** each one's pile, the lowest first */ p: number[][]; /** how many it has put in without a break, and the tick of the next */ ch: number[]; nx: number[]; ds: number[]; cd: number[]; /** can't be robbed until */ sf: number[]; id: number; nb: number; /** what lies in each basket (for the eye) */ in: number[] }
const R = (v: number) => Math.round(v * 10) / 10;
/** still in the sky: how high */ export const skyZ = (s: Base, b: Bit, f = 0) => Math.max(0, (b[7] - s.n - f) * DROP);
export const falling = (s: Base, b: Bit) => b[8] === -2 && s.n < b[7];
const spill = (s: Berry, k: number, n: number) => { const g = s.g[k]!, l = s.p[k]!.splice(Math.max(0, s.p[k]!.length - n)); for (const q of l) { const a = rnd(s) * 6.283, v = range(s, 40, 85); s.b.push([q, R(g.x), R(g.y), R(g.z + 18), R(Math.cos(a) * v), R(Math.sin(a) * v), 130, s.n, -1, s.id++]); } if (l.length) tell(s, 'spill', k, g.x, g.y, l.length); };
const score = (s: Berry, k: number, q: number, more: number, x: number, y: number) => { const v = WORTH[q]! + more; s.g[k]!.pt += v; s.in[k] = Math.min(40, s.in[k]! + 1); tell(s, 'in', k, x, y, v, q); };
const speed = (n: number) => 112 - n * 6.6;
const def: MiniDef<Berry> = {
  id: 'berry', name: '열매 바구니', kind: 'ffa', secs: 60, goal: '떨어지는 열매를 받아 내 바구니에 담으세요!',
  keys: { move: '걷기 (열매는 닿으면 머리에 얹어요)', a: '돌진 (부딪히면 상대가 열매를 쏟아요)', b: '던지기 (맨 위의 열매)' }, btn: { a: '돌진', b: '던지기' },
  tips: ['한꺼번에 많이 담을수록 하나하나의 점수가 커져요. 하지만 많이 얹으면 느려지고, 부딪히면 와르르 쏟아져요.', '쫓기면 바구니를 보고 던져 넣으세요. 멀리서도 들어가요!', '파란 열매는 2점, 금빛 열매는 5점! 붉은 그림자로 떨어지는 단단한 열매는 피하세요.'],
  init: b => { const k = b.g.length, s: Berry = { ...b, b: [], p: b.g.map(() => []), ch: Array(k).fill(0), nx: Array(k).fill(0), ds: Array(k).fill(0), cd: Array(k).fill(0), sf: Array(k).fill(0), id: 1, nb: 2, in: Array(k).fill(0) }; seat(s, HOME.map(([x, y]) => ({ x: x * 0.62, y: y * 0.62 }))); return s; },
  step: (s, I) => {
    // what falls: a shower at the end
    const rain = s.n > s.lim - sec(14); if (s.n === s.lim - sec(14)) tell(s, 'rain'); if (s.n >= s.nb && s.n < s.lim - 70 && s.b.length < 42) { const r = rnd(s), k = r < 0.09 && s.n > sec(6) ? 2 : r < 0.21 && s.n > sec(4) ? 3 : r < 0.46 ? 1 : 0, m = k === 2 ? 0.45 : 1; s.b.push([k, R(range(s, -112, 112) * m), R(range(s, -84, 92) * m), 0, 0, 0, 0, s.n + sec(k === 3 ? 1.35 : 1.15), -2, s.id++]); s.nb = s.n + Math.round(range(s, 15, 27) * (rain ? 0.5 : 1)); }
    s.g.forEach((g, k) => { const i = I[k]!, n = s.p[k]!.length, dash = s.n < s.ds[k]!;
      if (tapA(g, i) && can(s, g) && s.n >= s.cd[k]! && !dash) { s.ds[k] = s.n + 15; s.cd[k] = s.n + sec(1.4); const v = 225 - n * 9, a = Math.hypot(i.x, i.y) > 0.2 ? Math.atan2(i.y, i.x) : g.f; g.f = a; g.vx = Math.cos(a) * v; g.vy = Math.sin(a) * v; pose(s, g, 'attack', true); tell(s, 'dash', k, g.x, g.y); }
      else if (tapB(g, i) && can(s, g) && !dash && n) { const q = s.p[k]!.pop()!, [hx, hy] = HOME[k]!, d = Math.hypot(hx - g.x, hy - g.y), l = Math.hypot(i.x, i.y); let a = l > 0.2 ? Math.atan2(i.y, i.x) : g.f, far = 64; if (d < REACH + 14 && Math.abs(turnTo(0, Math.atan2(hy - g.y, hx - g.x) - a, 9)) < 0.62) { a = Math.atan2(hy - g.y, hx - g.x); far = d; } g.f = a; const T = 0.5; s.b.push([q, R(g.x), R(g.y), 20, R(Math.cos(a) * far / T), R(Math.sin(a) * far / T), 115, s.n, k, s.id++]); pose(s, g, 'shoot', true); g.st = s.n + 7; g.vx *= 0.4; g.vy *= 0.4; tell(s, 'throw', k, g.x, g.y); }
      if (dash) { g.vx *= 0.968; g.vy *= 0.968; } else walk(s, g, i, { speed: speed(n), grip: 0.26 - n * 0.012 }); move(g); inBox(g, ...BOX);
      if (dash) s.g.forEach((o, j) => { if (j === k || s.n < s.sf[j]! || apart(g, o) > 22 || s.n >= s.ds[k]!) return; knock(s, o, o.x - g.x + g.vx * 0.1, o.y - g.y + g.vy * 0.1, 165, 30, 70); s.ds[j] = 0; s.ds[k] = 0; g.vx *= 0.2; g.vy *= 0.2; s.sf[j] = s.n + sec(1.3); tell(s, 'hit', j, o.x, o.y); spill(s, j, Math.max(2, Math.ceil(s.p[j]!.length * 0.6))); });
      // at one's own basket: one after another goes in
      const [hx, hy] = HOME[k]!; if (Math.hypot(g.x - hx, g.y - hy) < IN && can(s, g)) { if (s.p[k]!.length && s.n >= s.nx[k]!) { const q = s.p[k]!.pop()!; s.ch[k]!++; s.nx[k] = s.n + 5; score(s, k, q, Math.floor(s.ch[k]! / 2), hx, hy); } } else s.ch[k] = 0; if (!s.p[k]!.length && s.n > s.nx[k]! + 20) s.ch[k] = 0; });
    bump(s, 8.5, 0.6); s.g.forEach(g => { g.f = g.f || 0; });
    // the berries
    s.b = s.b.filter(b => { if (b[8] === -2) { if (s.n < b[7]) { if (b[0] !== 3 && (b[7] - s.n) * DROP < 26) { const k = s.g.findIndex((g, j) => Math.hypot(g.x - b[1], g.y - b[2]) < 14 && s.p[j]!.length < MAX && s.n >= g.st); if (k >= 0) { s.p[k]!.push(b[0]); tell(s, 'catch', b[9], b[1], b[2], k, b[0]); return false; } } return true; }
        if (b[0] === 3) { tell(s, 'nut', b[9], b[1], b[2]); s.g.forEach((g, k) => { if (Math.hypot(g.x - b[1], g.y - b[2]) > 17 || s.n < s.sf[k]!) return; knock(s, g, g.x - b[1] || 1, g.y - b[2], 70, 46); s.sf[k] = s.n + sec(1.3); tell(s, 'hit', k, g.x, g.y); spill(s, k, 3); }); return false; } b[8] = -1; b[7] = s.n; b[6] = 60; b[3] = 0.1; tell(s, 'plop', b[9], b[1], b[2]); return true; }
      if (b[3] > 0 || b[6] > 0) { b[1] = R(b[1] + b[4] / HZ); b[2] = R(b[2] + b[5] / HZ); b[6] = R(b[6] - 460 / HZ); b[3] = R(b[3] + b[6] / HZ); if (b[1] < BOX[0] || b[1] > BOX[2]) { b[1] = clamp(b[1], BOX[0], BOX[2]); b[4] *= -0.6; } if (b[2] < BOX[1] || b[2] > BOX[3]) { b[2] = clamp(b[2], BOX[1], BOX[3]); b[5] *= -0.6; } if (b[3] <= 0) { b[3] = 0; if (b[6] < -60) { b[6] = R(-b[6] * 0.35); b[4] = R(b[4] * 0.4); b[5] = R(b[5] * 0.4); b[3] = 0.1; } else b[4] = b[5] = b[6] = 0; }
        if (b[8] >= 0 && b[6] < 0 && b[3] < 16) { const [hx, hy] = HOME[b[8]]!; if (Math.hypot(b[1] - hx, b[2] - hy) < 19) { score(s, b[8], b[0], 0, hx, hy); return false; } } }
      if (s.n - b[7] > 12 && b[3] < 22 && !(b[8] >= 0 && s.n - b[7] < 34)) { const k = s.g.findIndex((g, j) => Math.hypot(g.x - b[1], g.y - b[2]) < 15 && s.p[j]!.length < MAX && s.n >= g.st); if (k >= 0) { s.p[k]!.push(b[0]); tell(s, 'catch', b[9], b[1], b[2], k, b[0]); return false; } }
      return s.n - b[7] < sec(7); });
  },
  after: s => s.g.forEach(g => { g.vx *= 0.85; g.vy *= 0.85; move(g); inBox(g, ...BOX); if (s.n >= g.st) pose(s, g, 'idle'); }),
  bot: (s, me, lv, m: Mem): Input => {
    const g = s.g[me]!, o: Input = { x: 0, y: 0, a: false, b: false }, n = s.p[me]!.length, [hx, hy] = HOME[me]!, dh = Math.hypot(hx - g.x, hy - g.y), late = s.lim - s.n < (dh / speed(n) + 1.2 + n * 0.09) * HZ; if (m.w === undefined) m.w = 3 + luck(m) * 2;
    // out from under a hard nut
    const nut = lv > 0 && s.b.find(b => b[0] === 3 && falling(s, b) && b[7] - s.n < [0, 40, 60][lv]! && Math.hypot(g.x - b[1], g.y - b[2]) < 24); if (nut) { const a = Math.atan2(g.y - nut[2], g.x - nut[1]); o.x = Math.cos(a); o.y = Math.sin(a); return o; }
    const foe = s.g.reduce((q, e, k) => { if (k === me) return q; const d = apart(g, e); return d < q.d ? { d, k } : q; }, { d: 1e9, k: -1 }), prey = s.g.findIndex((e, k) => k !== me && s.p[k]!.length >= [3, 3, 4][lv]! && apart(g, e) < [36, 46, 58][lv]! && s.n >= s.sf[k]!);
    if (prey >= 0 && s.n >= s.cd[me]! && n < 5 && luck(m) < [0.02, 0.05, 0.14][lv]!) { const e = s.g[prey]!, l = [0, 0.1, 0.18][lv]!, a = Math.atan2(e.y + e.vy * l - g.y, e.x + e.vx * l - g.x); o.x = Math.cos(a); o.y = Math.sin(a); o.a = !g.ba; return o; }
    const rich = s.ch[me]! > 0 && n > 0; if (n && (rich || late || n >= m.w || m.go === 1)) { m.go = 1; const t = toward(g, hx, hy, 6); o.x = t.x; o.y = t.y; if (lv === 2 && dh < REACH && dh > IN + 8 && foe.d < 40 && s.n >= s.sf[me]! && s.n < s.cd[foe.k]! + 200 && luck(m) < 0.1 || late && dh < REACH && dh > IN && lv > 0) o.b = !g.bb; return o; }
    if (m.go === 1) { m.go = 0; m.w = [2 + luck(m) * 2, 3.4 + luck(m) * 2, 5 + luck(m) * 2.5][lv]!; }
    // the berry worth the way
    if (s.n >= (m.u ?? 0) || !s.b.some(b => b[9] === m.b)) { let q = -1e9; m.b = -1; for (const b of s.b) { if (b[0] === 3) continue; const f = falling(s, b), d = Math.hypot(b[1] - g.x, b[2] - g.y), T = d / speed(n) * HZ, wait = f ? Math.max(0, b[7] - s.n - T) : 0; if (f && b[7] - s.n > [30, 50, 80][lv]!) continue; const near = Math.min(...s.g.map((e, k) => (k === me ? 1e9 : Math.hypot(b[1] - e.x, b[2] - e.y)))), c = WORTH[b[0]]! ** 0.6 * 60 / (30 + T + wait * 0.6) * (near < d * 0.7 ? [0.9, 0.7, 0.4][lv]! : 1) * (1 + luck(m) * [0.9, 0.4, 0.12][lv]!); if (c > q) { q = c; m.b = b[9]; } } m.u = s.n + [45, 26, 12][lv]!; }
    const b = s.b.find(q => q[9] === m.b); if (b) { const t = toward(g, b[1], b[2], 3); o.x = t.x; o.y = t.y; } else { const t = toward(g, hx * 0.3, hy * 0.3, 16); o.x = t.x * 0.7; o.y = t.y * 0.7; } return o;
  },
  score: s => s.g.map(g => g.pt), show: (s, me) => `${s.g[me]!.pt}`,
  record: { of: (s, me) => s.g[me]!.pt, text: n => `${n}점` },
};
export default def;
