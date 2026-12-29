// 다른 하나 찾기: a crowd dances and one of it does it differently; whoever points at it first has the point. The knack: don't look from one to the next, look at the whole crowd at once (the beat helps) and be sure, a wrong one costs two seconds.
import { clamp, luck, mixed, pick, pose, range, rnd, sec, tapA, tell, type Base, type Input, type Mem, type MiniDef } from '../core';

/** who dances (all have sheets with `sleep`) */
export const CROWD = ['oddish', 'jigglypuff', 'togepi', 'petilil', 'torchic', 'oshawott', 'munchlax', 'plusle'] as const;
/** the dances, easy to hard; what the odd one does is in `dance` */
export const MODES = ['hop', 'turn', 'moon', 'beat', 'look', 'peek', 'twice', 'wave', 'slow', 'late'] as const;
export type Mode = (typeof MODES)[number];
const TIER: Mode[][] = [['hop', 'turn', 'moon'], ['beat', 'look', 'peek'], ['peek', 'twice', 'look', 'beat'], ['wave', 'slow', 'twice'], ['wave', 'late', 'slow']], HEADS = [12, 15, 18, 21, 24], ACROSS = [4, 5, 6, 7, 8];
export const ROUNDS = 5, COME = sec(0.9), OPEN = sec(13), SHOW = sec(2.1), STUN = sec(2), HINT = sec(7);
const BEAT = 34;
export interface Odd extends Base { /** which round, and the tick it began */ rd: number; at: number; md: Mode[]; odd: number; /** the kind of each */ kd: number[]; /** who found it (-1 = nobody yet, 9 = time ran out), and when */ by: number; won: number; /** everybody's pointer */ pp: [number, number][]; /** the last one pointed at in vain */ no: [number, number]; miss: number[]; /** seconds to its finds, all together, and the best one */ tt: number[]; best: number[] }
/** where the i-th of the round's crowd stands */
export const homeOf = (s: Odd, i: number): { x: number; y: number } => { const n = HEADS[s.rd]!, w = ACROSS[s.rd]!, row = Math.floor(i / w), rows = n / w, dx = 238 / w; return { x: ((i % w) - (w - 1) / 2 + (row % 2 ? 0.25 : -0.25)) * dx, y: (row - (rows - 1) / 2) * 47 + 10 }; };
export interface Pose { x: number; y: number; z: number; f: number; an: 'idle' | 'walk' | 'sleep' | 'hop' | 'hurt'; /** its time in the gesture, ticks */ t: number }
const jump = (u: number, h: number) => (u < 0 || u > 1 ? 0 : 4 * u * (1 - u) * h), wrap = (v: number, m: number) => ((v % m) + m) % m, S = Math.PI / 2;
/** what the i-th does at tick n: the whole show is reckoned from this, so every screen sees the same */
export function dance(s: Odd, i: number, n: number): Pose {
  const h = homeOf(s, i), m = s.md[s.rd]!, me = i === s.odd, t = Math.max(0, n - s.at), o: Pose = { x: h.x, y: h.y, z: 0, f: S, an: 'idle', t }, w = ACROSS[s.rd]!, row = Math.floor(i / w), b = t / BEAT;
  if (s.won) { if (me) { o.z = Math.abs(Math.sin((n - s.won) / 9)) * 17; o.an = 'hop'; } o.t = t; return o; }
  switch (m) {
    case 'hop': if (me) o.z = jump(wrap(b, 1.5) / 0.75, 13); o.an = 'walk'; break;
    case 'turn': o.f = S + (me ? -1 : 1) * Math.floor(b * 2.4) * Math.PI / 4; break;
    case 'moon': { const dir = row % 2 ? -1 : 1, run = 238 + 238 / w, x = wrap(h.x + dir * t * 0.55 + run / 2, run) - run / 2; o.x = x; o.f = (dir > 0) !== me ? 0 : Math.PI; o.an = 'walk'; break; }
    case 'beat': o.z = jump(wrap(b / 1.4 + (me ? 0.5 : 0), 1) / 0.55, 15); break;
    case 'look': { const k = Math.floor(b / 1.3) % 4, a = [0.5, -0.5, 1, -1][k]!; o.f = S + (me ? -a : a) * Math.PI / 2; o.z = jump(wrap(b / 1.3, 1) / 0.25, 4); break; }
    case 'peek': { const u = wrap(b + 1.2, 4.6); o.an = 'sleep'; if (me && t > BEAT && u < 1.05) { o.an = 'idle'; o.f = S + (u > 0.35 && u < 0.7 ? 0.8 : u >= 0.7 ? -0.8 : 0); } break; }
    case 'twice': { const u = wrap(b, 3.4); o.z = jump(u / 0.62, 14); if (me && !o.z) o.z = jump((u - 0.86) / 0.62, 14); break; }
    case 'wave': { const u = wrap(b * 0.62 - (h.x + 119) / 238 * 1.15 + (me ? 0.42 : 0), 1.75); o.z = jump(u / 0.36, 17); break; }
    case 'slow': o.f = S + Math.floor(b * (me ? 1.55 : 2.6)) * Math.PI / 4; break;
    case 'late': { /* everybody freezes now and then: one hears it late */ const u = wrap(b, 6), stop = me ? 4.75 : 4.05; if (u < stop) { o.f = S + (Math.floor(u * 2) % 2 ? 0.8 : -0.8); o.z = jump(wrap(u * 2, 1) / 0.6, 6); o.an = 'walk'; } break; }
  }
  return o;
}
/** which one a pointer is on (its body's middle, seen from the camera, lies over the ground 14 px behind its feet), -1 = none */
export function under(s: Odd, x: number, y: number, n = s.n): number { let k = -1, q = 21; for (let i = 0; i < HEADS[s.rd]!; i++) { const p = dance(s, i, n), d = Math.hypot(p.x - x, (p.y - 14 - p.z * 0.7 - y) * 0.82); if (d < q) { q = d; k = i; } } return k; }
export const heads = (s: Odd) => HEADS[s.rd]!;
/** 0-1: how far the lamp that helps has closed in */
export const hint = (s: Odd, n = s.n) => (s.won ? 0 : clamp((n - s.at - COME - HINT) / sec(5), 0, 1));
/** the places of the four who look on */
export const JURY = [{ x: -175, y: -34 }, { x: 175, y: -34 }, { x: -179, y: 48 }, { x: 179, y: 48 }];
/** whoever is ahead waits a moment at the start of a round: 0.9 s for every point more than the last one's, 2.7 at most */ export const waitOf = (s: Odd, k: number) => Math.min(3, s.g[k]!.pt - Math.min(...s.g.map(g => g.pt))) * sec(0.9);
function round(s: Odd) { const n = HEADS[s.rd]!, kinds = mixed(s, CROWD.map((_, i) => i)).slice(0, s.rd < 1 ? 1 : s.rd < 3 ? 2 : 3); s.at = s.n; s.won = 0; s.by = -1; s.odd = Math.floor(rnd(s) * n); s.kd = Array.from({ length: n }, () => pick(s, kinds)); s.kd[s.odd] = pick(s, kinds); s.no = [-1, 0]; }
const def: MiniDef<Odd> = {
  id: 'odd', name: '다른 하나 찾기', kind: 'ffa', secs: 80, goal: '춤을 다르게 추는 하나를 가장 먼저 짚으세요!',
  keys: { point: '다르게 움직이는 포켓몬을 누르기' }, btn: {},
  tips: ['다섯 판 동안 가장 많이 찾으면 이겨요. 마지막 판은 2점이에요.', '하나씩 훑지 말고 무대 전체를 한눈에 보세요. 박자를 들으면 더 쉬워요.', '틀리면 2초 동안 짚을 수 없어요. 확실할 때 누르세요.', '앞서 있는 사람은 꼴찌보다 1점 많을 때마다 0.9초씩 늦게 짚을 수 있어요.', '오래 못 찾으면 조명이 조금씩 좁혀 줘요.'],
  init: b => { const s: Odd = { ...b, rd: 0, at: 0, md: [], odd: 0, kd: [], by: -1, won: 0, pp: b.g.map((_, k) => [(k % 2 ? 1 : -1) * 150, k < 2 ? -40 : 60]), no: [-1, 0], miss: b.g.map(() => 0), tt: b.g.map(() => 0), best: b.g.map(() => 0) }; for (const l of TIER) s.md.push(pick(s, l.filter(m => !s.md.includes(m)))); round(s); s.g.forEach((g, k) => { Object.assign(g, JURY[k]); g.f = k % 2 ? Math.PI : 0; }); return s; },
  step: (s, I) => {
    const t = s.n - s.at;
    if (s.won) { if (s.n >= s.won + SHOW) { if (s.rd >= ROUNDS - 1) { s.end = s.n; return; } s.rd++; round(s); tell(s, 'round', s.rd); } }
    else { if (t > COME && t % BEAT === 0) tell(s, 'beat', t / BEAT); if (t === COME) tell(s, 'dance', s.rd); if (t >= COME + OPEN) { s.won = s.n; s.by = 9; tell(s, 'none', s.odd); } }
    s.g.forEach((g, k) => { const i = I[k]!, p = s.pp[k]!; if (i.px !== undefined) { p[0] = clamp(i.px, -260, 260); p[1] = clamp(i.py!, -210, 190); } else { p[0] = clamp(p[0] + i.x * 3, -190, 190); p[1] = clamp(p[1] + i.y * 3, -120, 110); }
      if (s.n >= g.st && g.an === 'hurt') pose(s, g, 'idle');
      if (s.won || t < COME + waitOf(s, k) || s.n < g.st || !tapA(g, i)) return; const c = under(s, p[0], p[1]); if (c < 0) return;
      if (c === s.odd) { const q = Math.round((t - COME) / 6) / 10; s.won = s.n; s.by = k; g.pt += s.rd === ROUNDS - 1 ? 2 : 1; s.tt[k]! += q; s.best[k] = s.best[k] ? Math.min(s.best[k]!, q) : q; pose(s, g, 'hop', true); tell(s, 'found', k, c); }
      else { s.miss[k]!++; s.no = [c, s.n]; g.st = s.n + STUN; pose(s, g, 'hurt', true); tell(s, 'wrong', k, c); } });
    s.g.forEach((g, k) => { if (s.n >= g.st && (g.an !== 'hop' || s.n - g.a0 > 90)) pose(s, g, 'idle'); void k; });
  },
  bot: (s, me, lv, m: Mem): Input => {
    // it takes its time over the crowd, looks here and there, and is sometimes sure of a wrong one
    if (m.rd !== s.rd) { m.rd = s.rd; const slow = [7, 6.4, 4][lv]! * (0.8 + s.rd * 0.09); m.see = s.at + COME + sec(0.45 + slow * (0.3 + luck(m) * 0.95)); m.oops = luck(m) < [0.38, 0.26, 0.07][lv]! ? 1 : 0; m.to = 0; m.on = Math.floor(luck(m) * heads(s)); m.x ??= s.pp[me]![0]; m.y ??= s.pp[me]![1]; }
    if (s.won || s.n < s.at + COME) { m.x! += (s.g[me]!.x * 0.72 - m.x!) * 0.04; m.y! += (s.g[me]!.y - m.y!) * 0.04; return { x: 0, y: 0, a: false, b: false, px: m.x, py: m.y }; }
    const sure = s.n > m.see!, wrong = m.oops === 1 && s.n > m.see! - sec(2.2); if (!sure && !wrong && s.n > m.to!) { m.on = Math.floor(luck(m) * heads(s)); m.to = s.n + 26 + luck(m) * 50; } if (wrong && !sure && m.oops === 1 && m.w === undefined) m.w = (s.odd + 1 + Math.floor(luck(m) * (heads(s) - 1))) % heads(s);
    const c = sure ? s.odd : wrong && m.w !== undefined ? m.w : m.on!, p = dance(s, c, s.n), tx = p.x + (sure || wrong ? 0 : 8), ty = p.y - 14 - p.z * 0.6, k = sure || wrong ? 0.16 : 0.07; m.x! += (tx - m.x!) * k; m.y! += (ty - m.y!) * k; const near = Math.hypot(tx - m.x!, ty - m.y!) < 7 && s.n >= s.g[me]!.st && s.n >= s.at + COME + waitOf(s, me), a = near && (sure || wrong) && s.n % 3 === 0; if (a && !sure) { m.oops = 2; m.w = undefined as unknown as number; m.see = Math.max(m.see!, s.n + STUN + sec(0.7)); } return { x: 0, y: 0, a, b: false, px: m.x, py: m.y };
  },
  score: s => s.g.map((g, k) => g.pt * 1000 - s.miss[k]! * 10 - s.tt[k]! * 0.1),
  show: (s, k) => `${s.g[k]!.pt}점`,
  record: { of: (s, k) => s.best[k] || 99, text: n => (n >= 99 ? '못 찾음' : `${n.toFixed(1)}초 만에 찾음`), lower: true },
};
void range;
export default def;
