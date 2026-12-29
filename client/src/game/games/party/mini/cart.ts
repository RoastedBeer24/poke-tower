// 폭주 광차: three ride one mine cart down a long mine; at every points they lean to the side they want, but the one alone, on a hand car beside them, may bolt points the way HE wants (a few times only) and roll rocks on the rails.
// Low beams: duck; rocks: jump; each for oneself. Ore on the rails is the three's score. The knack: lean together and look one points ahead; the one alone keeps his bolts for the points where the rich lane lies next to a bad one.
import { clamp, luck, mixed, move, pose, rnd, sec, tapA, tapB, tell, type Base, type Input, type Mem, type MiniDef } from '../core';

/** where the cart is drawn, the three lanes, the hand car's rails, the seats in the cart */ export const CX = -96, LANES = [-26, 12, 50] as const, HAND = -64, SEATS = [22, -1, -24] as const, AHEAD = 78;
/** a stretch from points to points, how long the crossing itself is; the floor of the cart */ export const LONG = 390, CROSS = 58, FLOOR = 11, GOAL = 34;
/** what lies on the rails */ export const ORE = 0, GEM = 1, BEAM = 2, ROCK = 3, ROLLED = 4;
export interface Points { /** how far down the line */ at: number; /** what the next stretch has per lane: 0 poor, 1 middling, 2 rich */ v: number[]; /** bolted: -1 up, 0 straight, 1 down; null = free */ lock: number | null }
export interface Cart extends Base { one: number; d: number; v: number; lane: number; from: number; /** the crossing began here */ x0: number; ps: Points[]; it: [at: number, lane: number, what: number, born: number][]; /** ore in the cart */ ore: number; /** ticks each one is off, ducking, hurt-free until */ off: number[]; low: boolean[]; safe: number[]; /** the one alone: bolts left, next one, which way he aims, rock ready at */ bolts: number; bc: number; aim: number; rc: number; next: number }
const three = (s: Cart) => s.g.flatMap((_, k) => (k === s.one ? [] : [k]));
export const seatOf = (s: Cart, k: number) => three(s).indexOf(k);
/** which way they lean together */ export const lean = (s: Cart, I?: Input[]) => { let n = 0; for (const k of three(s)) { if (s.off[k]) continue; const y = I ? I[k]!.y : s.g[k]!.vy; if (Math.abs(y) > 0.35) n += Math.sign(y); } return Math.sign(n); };
/** the way the points would send the cart now */ export const wayOf = (s: Cart, p: Points, l: number) => { const w = p.lock ?? l; return clamp(s.lane + w, 0, 2) - s.lane; };
/** the cart's y: over the crossing it goes from lane to lane */ export const cartY = (s: Cart, d = s.d) => { const u = clamp((d - s.x0) / CROSS, 0, 1), e = u * u * (3 - 2 * u); return LANES[s.from]! + (LANES[s.lane]! - LANES[s.from]!) * e; };
function lay(s: Cart) { const at = s.next; s.next += LONG; const v = mixed(s, [0, 1, 2]); s.ps.push({ at, v, lock: null }); const X = [104, 152, 200, 248, 296], hard = clamp(s.n / sec(40), 0, 1);
  v.forEach((q, l) => { const haz = () => (rnd(s) < 0.5 ? BEAM : ROCK), put = (i: number, w: number) => s.it.push([at + X[i]!, l, w, 0]); if (q === 2) { put(0, ORE); put(1, ORE); put(2, rnd(s) < 0.35 ? GEM : ORE); put(3, ORE); put(4, rnd(s) < 0.25 + hard * 0.4 ? haz() : ORE); } else if (q === 1) { put(0, ORE); put(rnd(s) < 0.5 ? 1 : 2, haz()); put(4, ORE); } else { put(0, haz()); put(2, haz()); if (rnd(s) < hard) put(4, haz()); else put(4, ORE); } }); s.it.sort((a, b) => a[0] - b[0]); }
const def: MiniDef<Cart> = {
  id: 'cart', name: '폭주 광차', kind: '1v3', secs: 52, goal: `셋은 광석 ${GOAL}개를 모으고, 하나는 막아요!`,
  keys: { move: '위아래로 몸 기울이기', a: '숙이기 (누르고 있기)', b: '뛰기' }, btn: { a: '숙이기', b: '뛰기' }, one: { keys: { move: '선로 방향 고르기', a: '선로 잠그기', b: '바위 굴리기' }, btn: { a: '잠그기', b: '바위' } },
  tips: ['갈림길에서 더 많은 친구가 기울인 쪽으로 광차가 가요. 다음 길에 뭐가 있는지 먼저 보세요!', '낮은 들보는 숙이고, 바위는 뛰어서 피해요. 부딪히면 떨어지고 광석도 2개 잃어요.', '혼자인 쪽은 선로를 원하는 방향으로 잠글 수 있어요. 자물쇠는 천천히 다시 차요.', '좋은 길과 나쁜 길이 붙어 있는 갈림길이 자물쇠를 쓸 때예요.'],
  init: b => { const z = b.g.map(() => 0), s: Cart = { ...b, one: Math.max(0, b.tm.indexOf(0)), d: 0, v: 128, lane: 1, from: 1, x0: -999, ps: [], it: [], ore: 0, off: [...z], low: z.map(() => false), safe: [...z], bolts: 2, bc: 0, aim: 0, rc: sec(4), next: 300 }; for (let i = 0; i < 3; i++) lay(s);
    s.g.forEach((g, k) => { const q = seatOf(s, k); g.x = k === s.one ? CX + AHEAD : CX + SEATS[q]!; g.y = k === s.one ? HAND : LANES[1]; g.z = FLOOR; g.f = 0; }); return s; },
  step: (s, I) => {
    s.v = 128 + 44 * clamp(s.n / sec(50), 0, 1); s.d += s.v / 60; const o = s.g[s.one]!, i = I[s.one]!; if (s.ps.length < 4) lay(s);
    // the one alone: aims with the stick, bolts the next points, rolls a rock onto the lane the cart is on
    if (Math.abs(i.y) > 0.35) s.aim = Math.sign(i.y); else if (Math.abs(i.x) > 0.35) s.aim = 0; const p = s.ps[0]!, togo = (p.at - s.d) / s.v; o.vx = 0; o.vy = 0; o.f = 0; o.z = FLOOR; if (s.n > o.a0 + 24) pose(s, o, 'idle');
    if (s.bolts < 2 && s.n >= s.bc) { s.bolts++; s.bc = s.n + sec(6); tell(s, 'bolt+', s.one); }
    if (tapA(o, i) && s.bolts && p.lock === null && togo > 0.45 && togo < 3) { p.lock = s.aim; if (s.bolts === 2) s.bc = s.n + sec(6); s.bolts--; pose(s, o, 'attack', true); tell(s, 'lock', s.one, s.aim); }
    if (tapB(o, i) && s.n >= s.rc) { let at = s.d + s.v * 1.45, l = s.lane; if (Math.abs(at - p.at) < CROSS + 30) at = p.at - 26 > s.d + s.v * 1.05 ? p.at - 26 : 0; else if (at > p.at) at = 0; if (at && !s.it.some(t => t[1] === l && t[2] >= BEAM && Math.abs(t[0] - at) < 60)) { s.it.push([at, l, ROLLED, s.n]); s.it.sort((a, b) => a[0] - b[0]); s.rc = s.n + sec(6.5); pose(s, o, 'shoot', true); tell(s, 'rock', s.one, l); } }
    // the points
    if (s.d >= p.at) { const l = lean(s, I), w = wayOf(s, p, l); s.from = s.lane; s.lane += w; s.x0 = p.at; s.ps.shift(); tell(s, 'points', w, p.lock === null ? 0 : 1); }
    const Y = cartY(s);
    for (const k of three(s)) { const g = s.g[k]!, q = I[k]!; if (s.off[k]) { s.off[k]!--; if (s.off[k]! > sec(2)) { g.x -= s.v / 60 * 0.8; move(g); } if (!s.off[k]) { g.x = CX + SEATS[seatOf(s, k)]!; g.z = 70; g.vz = 0; g.vx = 0; s.safe[k] = s.n + sec(1.2); g.y = Y; pose(s, g, 'hop', true); tell(s, 'back', k, g.x, g.y); } continue; }
      s.low[k] = q.a && g.z < FLOOR + 1.5; g.vx = 0; if (tapB(g, q) && !q.a && g.z <= FLOOR + 0.5) { g.vz = 168; g.z = FLOOR + 0.6; tell(s, 'hop', k, g.x, g.y); pose(s, g, 'hop', true); } const lands = move(g, { floor: FLOOR }); if (lands) tell(s, 'land', k); g.x = CX + SEATS[seatOf(s, k)]!; g.y = Y; g.vy = Math.abs(q.y) > 0.35 ? Math.sign(q.y) : 0; g.f = g.vy ? g.vy * 1.1 : 0; if (g.z <= FLOOR + 0.5) pose(s, g, 'idle'); }
    // what the cart meets
    for (const t of s.it) { if (t[1] !== s.lane || t[0] < s.x0 + CROSS * 0.6) continue; const was = t[0] - (s.d - s.v / 60), now = t[0] - s.d;
      if (t[2] <= GEM) { if (was > 30 && now <= 30 && three(s).some(k => !s.off[k])) { s.ore += t[2] === GEM ? 3 : 1; tell(s, t[2] === GEM ? 'gem' : 'ore', Math.round(t[0]), CX + 30, LANES[t[1]]!); t[2] = 9; } continue; } if (t[2] === 9) continue;
      for (const k of three(s)) { const x = SEATS[seatOf(s, k)]!; if (!(was > x && now <= x) || s.off[k] || s.n < s.safe[k]!) continue; const g = s.g[k]!; if (t[2] === BEAM ? s.low[k] : g.z > FLOOR + 5) { g.pt++; tell(s, 'dodge', k, g.x, g.y); continue; } s.off[k] = sec(2.8); s.low[k] = false; const lose = Math.min(2, s.ore); s.ore -= lose; g.vz = 190; g.vx = 0; pose(s, g, 'hurt', true); tell(s, 'off', k, g.x, g.y, lose); } if (t[2] !== BEAM && was > 34 && now <= 34) tell(s, 'bang', Math.round(t[0]), CX + 34, LANES[t[1]]!); }
    s.it = s.it.filter(t => t[2] !== 9 && t[0] > s.d - 190); if (s.ore >= GOAL) s.end = s.n;
  },
  after: s => { s.v *= 0.975; s.d += s.v / 60; const Y = cartY(s); for (const k of three(s)) { const g = s.g[k]!; if (s.off[k]) { s.off[k] = 0; g.x = CX + SEATS[seatOf(s, k)]!; g.z = 40; g.vz = 0; } move(g, { floor: FLOOR }); g.y = Y; g.vy = 0; if (g.z <= FLOOR + 0.5) pose(s, g, 'idle'); } },
  bot: (s, me, lv, m: Mem): Input => {
    const r: Input = { x: 0, y: 0, a: false, b: false }, p = s.ps[0]!, togo = (p.at - s.d) / s.v, worth = (l: number) => [-2, 2, 5.6][p.v[l]!]!;
    if (me === s.one) { if (m.at !== p.at) { m.at = p.at; m.think = luck(m); m.er = luck(m); } const ways = [-1, 0, 1].map(w => ({ w, v: worth(clamp(s.lane + w, 0, 2)) })), worst = ways.reduce((a, b) => (b.v < a.v ? b : a)), best = Math.max(...ways.map(w => w.v)), w = m.er! < [0.45, 0.15, 0][lv]! ? 0 : worst.w; r.y = w; r.x = w ? 0 : 1;
      if (togo < 2.2 - m.think! * 1.2 && togo > 0.5 && s.aim === w && p.lock === null && (best - worst.v > (lv ? 5 : 2) || s.bolts === 2) && s.bolts && !s.g[me]!.ba) r.a = true; if (s.n >= s.rc && s.n > (m.go ?? 0)) { m.go = s.n + 20; if (luck(m) < [0.12, 0.3, 0.5][lv]!) r.b = true; } return r; }
    if (s.off[me]) return r; if (m.at !== p.at) { m.at = p.at; const n = [2, 0.9, 0.3][lv]!, v = [-1, 0, 1].map(w => (s.lane + w < 0 || s.lane + w > 2 ? -99 : worth(s.lane + w) + (luck(m) - 0.5) * 2 * n)); m.w = v.indexOf(Math.max(...v)) - 1; m.rt = 0.5 + luck(m) * 0.9; } if (togo < m.rt!) r.y = m.w!;
    const x = SEATS[seatOf(s, me)]!, t = s.it.find(t => t[1] === s.lane && t[2] >= BEAM && t[2] !== 9 && t[0] - s.d > x - 8 && t[0] > s.x0 + CROSS * 0.6 && t[0] < p.at + 10); if (t) { if (m.h !== t[0]) { m.h = t[0]; const e = luck(m); m.miss = luck(m) < [0.27, 0.12, 0.04][lv]! ? 1 : 0; m.e = (e - 0.5) * [0.3, 0.16, 0.06][lv]!; } const eta = (t[0] - s.d - x) / s.v; if (t[2] === BEAM) { r.a = !m.miss && eta < 0.42 + m.e!; } else r.b = !m.miss && eta < 0.25 + m.e! && eta > 0; } return r;
  },
  score: s => s.g.map((_, k) => ((k === s.one) === (s.ore < GOAL) ? 1 : 0)), show: s => `${s.ore}/${GOAL}`,
};
export default def;
