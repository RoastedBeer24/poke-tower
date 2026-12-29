// 눈치 열매: two at one table, each hides 1 to 5 berries under a leaf; both leaves are lifted at once. Exactly one apart: the SMALLER takes both heaps; two or more apart: the bigger keeps its own; the same: nobody gets any. Five rounds, the last counts double.
// The knack: a five is only worth five while nobody expects it; look at what the other one laid before.
import { clamp, hop, luck, move, pose, sec, tapA, tell, type Base, type Input, type Mem, type MiniDef } from '../core';

export const ROUNDS = 5, PICK = sec(6), SHOW = sec(3), HOME = 60;
export interface Count extends Base { /** 0 = choosing, 1 = the leaves are up */ at: number; t0: number; round: number; /** what each has under its leaf now (the other one's is never shown before the leaves are up) */ sel: number[]; /** the tick each was sure (0 = still thinking) */ lock: number[]; ax: number[]; /** every round so far: [a, b] */ hist: [number, number][]; /** who takes this round (-1 nobody) and how much */ won: number; gain: number }
/** the one rule: who takes how much of heaps a and b */
export const settle = (a: number, b: number): [number, number] => (a === b ? [-1, 0] : Math.abs(a - b) === 1 ? [a < b ? 0 : 1, a + b] : [a > b ? 0 : 1, Math.max(a, b)]);
const fresh = (s: Count) => { s.at = 0; s.t0 = s.n; s.round++; s.sel = [3, 3]; s.lock = [0, 0]; s.ax = [0, 0]; s.won = -1; s.gain = 0; tell(s, 'round', s.round); };
/** each number's worth against how likely the other one is to lay 1 to 5 */
const worth = (p: number[]) => [1, 2, 3, 4, 5].map(a => p.reduce((n, q, i) => { const [w, g] = settle(a, i + 1); return n + q * (w < 0 ? 0 : w === 0 ? g : -g); }, 0));
const def: MiniDef<Count> = {
  id: 'count', name: '눈치 열매', kind: 'duel', secs: 56, goal: '몇 개를 냈을지 눈치껏! 하나 적으면 몽땅 내 것', keys: { move: '개수 고르기', a: '정하기' }, btn: { a: '정하기' },
  tips: ['1개부터 5개까지 몰래 고르고, 둘이 함께 열어요. 다섯 판이고 마지막 판은 두 배예요.', '딱 하나 차이면 적은 쪽이 둘 다 몽땅 가져가요!', '둘 이상 차이면 많은 쪽이 자기 열매를 가져가고, 같으면 아무도 못 가져가요.', '상대가 지금까지 낸 개수를 잘 보세요.'],
  init: b => { const s: Count = { ...b, at: 0, t0: 0, round: 1, sel: [3, 3], lock: [0, 0], ax: [0, 0], hist: [], won: -1, gain: 0 }; s.g.forEach((g, k) => { g.x = k ? HOME : -HOME; g.y = 12; g.f = k ? Math.PI : 0; }); return s; },
  step: (s, I) => {
    s.g.forEach((g, k) => { const a = tapA(g, I[k]!); if (move(g)) pose(s, g, 'idle'); if (s.at !== 0 || s.lock[k]) return; const d = Math.abs(I[k]!.x) > 0.5 ? Math.sign(I[k]!.x) : 0; if (d && d !== s.ax[k]) { const n = clamp(s.sel[k]! + d, 1, 5); if (n !== s.sel[k]) { s.sel[k] = n; tell(s, 'turn', k); } } s.ax[k] = d; if ((a && s.n > s.t0 + 15) || s.n >= s.t0 + PICK) { s.lock[k] = s.n; tell(s, 'lock', k); hop(s, g, 120); } });
    if (s.at === 0) { if (s.lock[0] && s.lock[1] && s.n >= Math.max(...s.lock) + 32) { s.at = 1; s.t0 = s.n; const [w, n] = settle(s.sel[0]!, s.sel[1]!); s.won = w; s.gain = n * (s.round >= ROUNDS ? 2 : 1); s.hist.push([s.sel[0]!, s.sel[1]!]); tell(s, 'open', 0); } }
    else { const u = s.n - s.t0; if (u === 74) { if (s.won >= 0) { s.g[s.won]!.pt += s.gain; pose(s, s.g[1 - s.won]!, 'hurt', true); hop(s, s.g[s.won]!, 190); tell(s, 'take', s.won, s.gain); } else tell(s, 'same', 0); } if (u === 116) s.g.forEach(g => pose(s, g, 'idle'));
      if (u >= SHOW) { if (s.round >= ROUNDS && (s.g[0]!.pt !== s.g[1]!.pt || s.round > ROUNDS)) s.end = s.n; else fresh(s); } }
  },
  after: s => s.g.forEach(g => { if (move(g)) pose(s, g, 'idle'); }),
  bot: (s, me, lv, m: Mem): Input => { const r: Input = { x: 0, y: 0, a: false, b: false }; if (s.at !== 0 || s.lock[me]) { m.t = 0; return r; }
    if (!m.t || m.rd !== s.round) { m.rd = s.round; m.t = s.n + 50 + Math.floor(luck(m) * 110); let p = [0.12, 0.2, 0.24, 0.24, 0.2]; /* what it laid before counts, the last ones most */ if (lv) { const h = s.hist.map(q => q[1 - me]!); h.forEach((q, i) => { p[q - 1]! += (lv === 2 ? 0.26 : 0.12) * (i === h.length - 1 ? 1.5 : 1); }); const sum = p.reduce((a, b) => a + b, 0); p = p.map(q => q / sum); }
      const v = worth(p), T = [9, 1.6, 0.9][lv]!, e = v.map(q => Math.exp(q / T)), sum = e.reduce((a, b) => a + b, 0); let u = luck(m) * sum, k = 0; while (k < 4 && (u -= e[k]!) > 0) k++; m.want = k + 1; }
    if (s.n % 9 < 4 && s.sel[me] !== m.want) r.x = Math.sign(m.want! - s.sel[me]!); else if (s.sel[me] === m.want && s.n >= m.t!) r.a = true; return r; },
  score: s => s.g.map(g => g.pt), show: (s, me) => `${s.g[me]!.pt}개`,
};
export default def;
