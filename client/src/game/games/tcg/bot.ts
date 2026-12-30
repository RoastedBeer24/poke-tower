// 포켓몬 카드 게임: the computer. It tries each thing it may do on a copy (what it can't see is shuffled first), carries the turn to its end with the best attack, and weighs what lies there then. Weaker ones misjudge. `think` = the next single step.
import { act, bench, canAttack, cardOf, copy, foretell, hpOf, legal, paid, type Act, type Game, type Side } from './engine';
import { evolvesTo, isPoke, poke } from './cards';

const other = (s: Side): Side => (s ? 0 : 1);
/** what `s` doesn't know is mixed anew: the other's hand and both decks */
function guess(g: Game, s: Side, seed: number): Game { const c = copy(g), o = c.sd[other(s)], q = c.sd[s]; let r = seed >>> 0; const rnd = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296), mix = (a: string[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } }; const all = [...o.hand, ...o.deck], n = o.hand.length; mix(all); o.hand = all.slice(0, n); o.deck = all.slice(n); mix(q.deck); c.rng = r; return c; }
const worthOf = (id: string) => { const c = poke(id), a = c.a[c.a.length - 1]!; return c.hp * 0.25 + a.d * 0.28 + (c.ab ? 4 : 0) + c.s * 8; };
const need = new Map<string, number>(); const needs = (id: string): number => { let n = need.get(id); if (n === undefined) { n = Math.max(...poke(id).a.map(a => a.c.length), ...evolvesTo(id).map(e => needs(e.id))); need.set(id, n); } return n; };
/** how things stand for `s`, just before the other's turn (or after it ended) */
export function weigh(g: Game, s: Side): number {
  if (g.ph === 'end') return g.win === 2 ? 0 : g.win === s ? 5000 : -5000; const o = other(s); let v = 130 * (g.sd[s].pts - g.sd[o].pts);
  for (const k of [s, o] as const) { const q = g.sd[k], sg = k === s ? 1 : -1; q.f.forEach((b, at) => { if (!b) return; const c = cardOf(b), w = worthOf(b.c), left = hpOf(b) / c.hp, n = Math.min(b.e.length, needs(b.c)); const ok = c.a.some(a => paid(b.e, a.c)); let x = w * (0.45 + 0.55 * left) + n * 9 + (b.e.length - n) * 1.5 + (ok ? 6 : 0) + (b.tool ? 6 : 0) + (b.mox ?? 0) * 0.4;
      if (!at) { if (b.psn) x -= 9; if (b.brn) x -= 14; if (b.st) x -= b.st === 'conf' ? 12 : 20; if (b.up && b.up[1] > g.turn) x += b.up[0] * 0.35; if (b.guard && b.guard[1] >= g.turn) x += b.guard[0] * 0.35; if (b.weak && b.weak[1] >= g.turn) x -= b.weak[0] * 0.35; if (b.rest && b.rest > g.turn) x -= 18; if (b.trap && b.trap >= g.turn) x -= 5; }
      v += sg * x; }); v += sg * (Math.min(7, q.hand.length) * 4 + bench(q).length * 7); }
  // the one in front: does it fall next turn, and does it threaten to fell theirs?
  const danger = (k: Side) => { const a = g.sd[k].f[0], b = g.sd[other(k)].f[0]; if (!a || !b || a.st === 'slp' || a.st === 'par' || (a.rest && a.rest > g.turn)) return 0; const e = [...a.e, ...(g.who !== k ? [g.sd[k].next] : [])]; let best = 0; cardOf(a).a.forEach((x, i) => { if (paid(e, x.c)) best = Math.max(best, foretell(g, k, i) * (x.x?.hits ? 0.5 : 1)); }); return best; };
  const mine = g.sd[s].f[0], theirs = g.sd[o].f[0], dt = danger(o), dm = danger(s); if (mine) v -= dt >= hpOf(mine) ? 45 * (cardOf(mine).two ? 2 : 1) : dt * 0.22; if (theirs) v += dm >= hpOf(theirs) ? 26 * (cardOf(theirs).two ? 2 : 1) : dm * 0.15; return v;
}
/** the best this turn can still end with */
function ending(g: Game, s: Side): { v: number; a: Act } {
  let best: { v: number; a: Act } | null = null; const e: Act[] = [{ k: 'end' }]; if (g.ph !== 'play' || g.who !== s) return { v: weigh(g, s), a: { k: 'end' } };
  cardOf(g.sd[s].f[0]!).a.forEach((x, i) => { if (canAttack(g, s, i)) { if (x.x?.out && bench(g.sd[s]).length) for (const to of bench(g.sd[s])) e.push({ k: 'atk', i, to }); else e.push({ k: 'atk', i }); } });
  for (const a of e) { const x = a.k === 'atk' ? cardOf(g.sd[s].f[0]!).a[a.i]! : null, lucky = !!x?.x && (!!(x.x.hits ?? x.x.quick ?? x.x.crit ?? x.x.tri) || [x.x.par, x.x.slp, x.x.conf, x.x.brn, x.x.psn].some(q => q === 0.5)), n = lucky ? 4 : 1; let v = 0; for (let k = 0; k < n; k++) { const c = copy(g); c.rng = (g.rng + k * 7919) >>> 0; act(c, s, a); v += weigh(c, s) / n; } if (!best || v > best.v) best = { v, a }; }
  return best!;
}
/** The first step of the plan that looks best right now, and how every step looks (`slip` = how wrong it may judge). */
function plan(G: Game, s: Side, slip: number, rnd: () => number, lazy = 0): { v: number; a: Act }[] {
  const off = () => (slip ? (rnd() - 0.5) * slip : 0), q = G.sd[s], out: { v: number; a: Act }[] = []; if (G.ph === 'pro') { for (const a of legal(G, s)) { const c = copy(G); act(c, s, a); out.push({ v: weigh(c, s) + off(), a }); } return out.sort((x, y) => y.v - x.v); }
  const now = ending(G, s); out.push({ v: now.v + 1.5 + slip * 0.1 + off() * 0.5, a: now.a }); const seen = new Set<string>();
  for (const a of legal(G, s)) { if (a.k === 'atk' || a.k === 'end') continue; const key = JSON.stringify('h' in a ? { ...a, h: q.hand[a.h] } : a); if (seen.has(key)) continue; seen.add(key); if (lazy && rnd() < lazy) continue; const c = copy(G); if (!act(c, s, a)) continue; out.push({ v: ending(c, s).v + off(), a }); }
  return out.sort((x, y) => y.v - x.v);
}
/** how it goes on for some turns when both play the plan above: a sharp one asks this of its best few steps */
function goOn(g: Game, s: Side, turns: number, rnd: () => number): number { const till = g.turn + turns; for (let n = 0; n < 60 && g.ph !== 'end' && g.turn <= till; n++) { const k: Side = g.ph === 'pro' ? g.pro[0]! : g.who; if (!act(g, k, plan(g, k, 6, rnd)[0]!.a)) break; } return weigh(g, s); }
/** The next step of `s` (it may act now). `lv` 1 = careless, 2 = sound, 3 = sharp; `rnd` for its slips. */
export function think(g: Game, s: Side, lv: 1 | 2 | 3, rnd: () => number): Act {
  const q = g.sd[s];
  if (g.ph === 'setup') { const b = q.hand.flatMap((c, h) => (isPoke(c) && poke(c).s === 0 ? [h] : [])), score = (h: number) => { const c = poke(q.hand[h]!); return c.hp * 0.5 + (c.a[0]!.c.length === 1 ? 14 : 0) + (evolvesTo(c.id).length ? -6 : 10) - (c.two ? 18 : 0) + rnd() * (lv === 1 ? 40 : 4); }; b.sort((x, y) => score(y) - score(x)); return { k: 'set', f: b.slice(0, 4) }; }
  const seed = () => Math.floor(rnd() * 2 ** 31), l = plan(guess(g, s, seed()), s, lv === 1 ? 110 : lv === 2 ? 14 : 0, rnd, lv === 1 ? 0.3 : 0); if (lv < 3 || l.length < 2) return l[0]!.a;
  let best = l[0]!.a, bv = -1e9; const top = l.filter(x => x.v > l[0]!.v - 60).slice(0, 4); if (top.length < 2) return best; const seeds = Array.from({ length: ROLLS }, seed);
  for (const x of top) { let v = Math.tanh(x.v / 260) * 0.35; for (const r of seeds) { const c = guess(g, s, r); act(c, s, x.a); v += Math.tanh(goOn(c, s, 4, rnd) / 260) / ROLLS; } if (v > bv) { bv = v; best = x.a; } } return best;
}
const ROLLS = 16;
/** A whole match between two computers (tests, balance). */
export function playOut(g: Game, lv: [1 | 2 | 3, 1 | 2 | 3], rnd: () => number, each?: (g: Game, s: Side, a: Act) => void): Game {
  for (let n = 0; n < 1200 && g.ph !== 'end'; n++) { const s: Side = g.ph === 'setup' ? (g.sd[0].ready ? 1 : 0) : g.ph === 'pro' ? g.pro[0]! : g.who, a = think(g, s, lv[s], rnd); each?.(g, s, a); if (!act(g, s, a)) throw new Error(`refused ${JSON.stringify(a)} in ${g.ph}`); } return g;
}
