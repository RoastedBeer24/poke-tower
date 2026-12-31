// 포켓몬 카드 배틀: who did how much in a match, read off what the table told (engine.ts events). Pure; kept with the match, so a reload goes on counting.
import type { Ev, Game, Side } from './engine';

export interface Row { c: string; s: Side; /** damage dealt */ d: number; /** knocked out */ k: number; /** HP given back to its side by its moves */ h: number }
export interface Tally { by: Record<number, Row>; /** 급소 and misses of each side */ crit: [number, number]; miss: [number, number]; pp: [number, number]; cards: [number, number]; /** the biggest single blow */ top?: { c: string; s: Side; n: number }; /** who is striking (`re` = answering) now */ on?: { s: Side; u: number }; re?: { s: Side; u: number }; last?: { s: Side; u: number } }
export const newTally = (): Tally => ({ by: {}, crit: [0, 0], miss: [0, 0], pp: [0, 0], cards: [0, 0] });
/** Take in the events of one step, each with the table as it lay then. */
export function count(t: Tally, film: { ev: Ev; g: Game }[]): Tally {
  const front = (g: Game, s: Side) => { const b = g.sd[s].f[0]; if (!b) return undefined; (t.by[b.u] ??= { c: b.c, s, d: 0, k: 0, h: 0 }).c = b.c; return { s, u: b.u }; };
  for (const { ev: e, g } of film) switch (e.e) {
    case 'turn': delete t.on; delete t.re; delete t.last; break;
    case 'atk': t.on = front(g, e.s); delete t.re; break; case 're': t.re = front(g, e.s); break;
    case 'd20': t[e.k][e.s]++; break; case 'play': t.cards[e.s]++; break;
    case 'hit': { const who = t.on && t.on.s !== e.s ? t.on : t.re && t.re.s !== e.s ? t.re : undefined, r = who && t.by[who.u]; if (!r || !e.n) break; r.d += e.n; t.last = who; if (e.t && e.n > (t.top?.n ?? 0)) t.top = { c: r.c, s: r.s, n: e.n }; break; }
    case 'heal': { const r = t.on && t.on.s === e.s ? t.by[t.on.u] : undefined; if (r) r.h += e.n; break; }
    case 'ko': { const r = t.last && t.last.s !== e.s ? t.by[t.last.u] : undefined; if (r) r.k++; break; }
    case 'pp': if (e.n > 0) t.pp[e.s] += e.n; break; default:
  }
  return t;
}
/** the most active of a side first */
export const best = (t: Tally, s: Side): Row[] => Object.values(t.by).filter(r => r.s === s && (r.d || r.h || r.k)).sort((a, b) => b.d + b.k * 40 + b.h * 0.6 - (a.d + a.k * 40 + a.h * 0.6));
export const cleanTally = (t: unknown): Tally => { const x = t as Tally | undefined; return x && typeof x === 'object' && x.by && Array.isArray(x.crit) && Array.isArray(x.miss) && Array.isArray(x.pp) && Array.isArray(x.cards) ? x : newTally(); };
