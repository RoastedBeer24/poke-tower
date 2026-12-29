// 번쩍 승부: two face each other beside a flower that opens at night. Whoever presses first after it bursts into GOLD light takes the round; to press at anything else gives the round away. First to two.
// The knack: nobody can guess the moment; look at the flower's colour, not at the noise.
import { luck, pick, pose, range, rnd, sec, tapA, tell, turnTo, type Base, type Input, type Mem, type MiniDef } from '../core';

export const WINS = 2, HOME = 66;
/** the feints: a blue glow, a violet glow, a drum, somebody walking through */ export const BLUE = 1, VIOLET = 2, DRUM = 3, PASS = 4;
export interface Flash extends Base { /** 0 = facing each other, 1 = the gold light is on, 2 = the round is over */ at: number; t0: number; round: number; /** the next thing that happens at the flower, and when */ nx: number; what: number; /** the last feint: which, when */ ft: number; fk: number; left: number; win: number[]; /** ticks each one took (0 = not pressed), who took this round (-1 none), by a fault? */ took: number[]; last: number; fault: boolean }
const fresh = (s: Flash) => { s.at = 0; s.t0 = s.n; s.round++; s.left = 1 + (rnd(s) < 0.75 ? 1 : 0) + (rnd(s) < 0.4 ? 1 : 0); s.took = [0, 0]; s.last = -1; s.fault = false; s.fk = 0; s.ft = 0; s.nx = s.n + sec(range(s, 2.3, 4)); s.what = 9; s.g.forEach((g, k) => { g.x = k ? HOME : -HOME; g.y = 8; g.z = 0; g.vx = g.vy = 0; g.f = k ? Math.PI : 0; g.st = 0; pose(s, g, 'idle'); }); };
const over = (s: Flash, w: number, fault: boolean) => { s.at = 2; s.t0 = s.n; s.last = w; s.fault = fault; s.win[w]!++; const a = s.g[w]!, b = s.g[1 - w]!; if (!fault) { pose(s, a, 'attack', true); a.st = s.n + 200; b.st = s.n + 200; } else { pose(s, b, 'swing', true); } tell(s, fault ? 'fault' : 'win', fault ? 1 - w : w, s.took[w]!); };
const def: MiniDef<Flash> = {
  id: 'flash', name: '번쩍 승부', kind: 'duel', secs: 45, goal: '꽃이 금빛으로 번쩍이면 누구보다 먼저!', keys: { a: '누르기' }, btn: { a: '지금!' },
  tips: ['꽃이 금빛으로 활짝 피는 순간 누르세요. 먼저 두 번 이기면 승리예요.', '파란빛, 보랏빛, 북소리는 속임수예요. 속아서 누르면 그 판은 져요!', '소리보다 꽃의 색을 보세요.'],
  init: b => { const s: Flash = { ...b, at: 0, t0: 0, round: 0, nx: 0, what: 9, ft: 0, fk: 0, left: 0, win: [0, 0], took: [0, 0], last: -1, fault: false }; fresh(s); return s; },
  step: (s, I) => {
    const press = s.g.map((g, k) => tapA(g, I[k]!));
    if (s.at === 0) {
      const wrong = press.map((p, k) => (p && s.n > s.t0 + 30 ? k : -1)).filter(k => k >= 0); if (wrong.length === 2) { tell(s, 'both', 0); fresh(s); return; } if (wrong.length === 1) { over(s, 1 - wrong[0]!, true); return; }
      if (s.n >= s.nx) { if (s.left > 0 && rnd(s) < 0.86) { s.left--; s.ft = s.n; let k = pick(s, [BLUE, BLUE, VIOLET, DRUM, PASS]); if (k === s.fk) k = k % 4 + 1; s.fk = k; tell(s, 'feint', k); s.nx = s.n + sec(range(s, 1.4, 3.1)); } else { s.at = 1; s.t0 = s.n; tell(s, 'gold', 0); } }
    } else if (s.at === 1) { press.forEach((p, k) => { if (p) s.took[k] = Math.max(1, s.n - s.t0); }); const [a, b] = s.took as [number, number]; if (a && b) { s.at = 2; s.t0 = s.n; s.last = -1; s.g.forEach(g => pose(s, g, 'attack', true)); tell(s, 'tie', a); } else if (a || b) over(s, a ? 0 : 1, false); else if (s.n > s.t0 + sec(1.6)) { tell(s, 'both', 0); fresh(s); } }
    else { const u = s.n - s.t0; if (s.last >= 0 && !s.fault) { const w = s.g[s.last]!, l = s.g[1 - s.last]!, d = s.last ? -1 : 1; /* it goes through the other one */ if (u < 9) w.x += d * (HOME * 2 - 8) / 9 * 1.12; if (u === 6) { pose(s, l, 'hurt', true); tell(s, 'cut', 1 - s.last, l.x, l.y); } if (u > 6 && u < 40) l.x += d * Math.max(0, 1.3 - (u - 6) * 0.05); if (u === 34) pose(s, l, 'sleep', true); if (u > 30) w.f = turnTo(w.f, s.last ? 0 : Math.PI, 0.2); if (u === 30) pose(s, w, 'idle'); }
      else if (s.last < 0) s.g.forEach((g, k) => { const d = k ? -1 : 1; if (u < 8) g.x += d * 5.4; else if (u < 30) g.x -= d * 1.96; if (u === 8) tell(s, 'clash', 0); if (u === 30) pose(s, g, 'idle'); });
      if (s.win.some(w => w >= WINS)) { if (u >= sec(1.1)) s.end = s.n; } else if (u >= sec(2.5)) fresh(s); }
  },
  after: s => { s.g.forEach((g, k) => { if (s.win[k]! >= WINS) pose(s, g, 'idle'); }); },
  bot: (s, _me, lv, m: Mem): Input => { const r: Input = { x: 0, y: 0, a: false, b: false }; if (s.at === 0) { if (s.fk && m.f !== s.ft) { m.f = s.ft; const p = [0.24, 0.1, 0.03][lv]! * (s.fk === VIOLET || s.fk === BLUE ? 1.4 : 0.7); m.go = luck(m) < p ? s.n + 14 + Math.floor(luck(m) * 14) : 0; } if (m.go && s.n >= m.go) { m.go = 0; r.a = true; } m.t = 0; } else if (s.at === 1) { m.go = 0; if (!m.t) m.t = s.t0 + [19, 13, 11][lv]! + Math.floor(luck(m) * luck(m) * [22, 15, 10][lv]!); if (s.n >= m.t) r.a = true; } return r; },
  score: s => [...s.win], show: (s, me) => '●'.repeat(s.win[me]!) + '○'.repeat(Math.max(0, WINS - s.win[me]!)),
};
export default def;
