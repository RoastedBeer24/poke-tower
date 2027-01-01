// 포켓몬 카드 배틀: the computer. `think` plans one step of its turn: it plays many whole turns through on copies (each put together by a rough sense of what is sensible, with dice of its own) and does the first step of the one that comes out best.
// It never looks at what is hidden: the other's hand and deck are not read, its own deck and the dice are shuffled anew in every copy, and what the other has prepared is guessed. Level 1 tries few turns and judges carelessly, 2 is sound, 3 tries many and also reckons with the answer.
import { howOf, boostOf, stackOf, wallOf, cardOf, copy, costOf, foretell, hpOf, atksOf, act, legal, maxHp, ptsOf, reOf, seenPp, blow, abOf, hasZ, mayStart, zOf, PP_MAX, WIN, sleeper, cardAt, lootOf, type Act, type Body, type Game, type Side, other } from './engine';
import { isPoke, isTrialCard, isUb, poke, trainer, TRIAL } from './cards';

type R = () => number;
export interface Tune { /** turns tried */ samples: number; noise: number; /** the best so many are tried again so many times */ keep: number; again: number; /** with the other's answer to them */ ahead: boolean }
export const LEVELS: Record<number, Tune> = { 1: { samples: 4, noise: 22, keep: 0, again: 0, ahead: false }, 2: { samples: 22, noise: 3, keep: 4, again: 3, ahead: false }, 3: { samples: 90, noise: 0, keep: 10, again: 10, ahead: true } };

/** the most a side's front can do with `pp` PP: [damage, can it act at all] */
function reach(g: Game, s: Side, more: number): number {
  const b = g.sd[s].f[0]; if (!b || !g.sd[other(s)].f[0]) return 0; const have = Math.min(PP_MAX, seenPp(b) + more); let best = 0;
  for (const a of atksOf(b)) { if (!a.d || a.x?.re || (b.lock && b.lock !== a.m)) continue; if (costOf(g, s, a) <= have) { const d = blow(g, s, a).n * (a.x?.rest ? 0.8 : 1); if (d > best) best = d; if (hasZ(g, s, b, a)) best = Math.max(best, blow(g, s, zOf(b, a)!).n); } const st = a.mst && howOf(g, s, b, a, 3); if (st && costOf(g, s, st) <= have) best = Math.max(best, blow(g, s, st).n - 6); }
  if (b.st === 'slp') best *= 0.55; else if (b.st === 'frz') best *= 0.45; else if (b.st === 'par' || b.conf) best *= Math.max(0.35, 1 - 0.15 * ((b.st === 'par' ? stackOf(b) : 0) + (b.conf ?? 0))); if (b.rest && b.rest >= g.turn) best *= 0.15; return best;
}
function worth(b: Body, front: boolean): number {
  const c = cardOf(b), h = hpOf(b), m = maxHp(b), need = Math.max(...atksOf(b).map(a => a.c)); let v = 16 + ptsOf(b) * 9 + 34 * (h / m) + h * 0.06; v += Math.min(b.pp + (b.res ?? 0), need) * (front ? 7 : 6) + Math.max(0, b.pp - need) * 1.5;
  if (b.tool) v += b.tool === 't:ironball' ? -10 : 9; if (b.tm) v += 5; if (b.gim) v += 14; v += boostOf(b) * 0.32 + wallOf(b) * 0.3; if (b.weak) v -= b.weak[0] * 0.25; if (b.trap) v -= 3; if (b.rest) v -= 9; if (b.open) v -= 4; if (b.bind) v -= 5; if (b.nod) v -= 9; if (b.per) v -= 26; if (b.tor && b.tor > 0) v -= 4; if (b.mst) v += 5; if (b.boo) v += 9; if (b.smoke && b.smoke > 0) v += 5; if (b.gag && b.gag >= 0) v -= 3; if (b.lt?.length) { const l = lootOf(b); v += l.filter(x => x !== 'pp' && x !== b.wt).length * 5 - (front ? 2.5 : 0.5) * l.length; }
  if (b.st) v -= b.st === 'slp' ? 19 : b.st === 'frz' ? 22 : abOf(b) === 'guts' ? 0 : b.st === 'tox' ? 7 + 5 * stackOf(b) : b.st === 'brn' ? 7 + stackOf(b) : 1 + 5 * stackOf(b); if (b.conf) v -= 4.5 * b.conf; if (b.flin) v -= 2; if (c.g === 1) v += 6; return v;
}
const CARD = (id: string) => (isPoke(id) ? 7 : trainer(id)?.k === 'sup' || trainer(id)?.k === 'boss' ? 7 : trainer(id)?.k === 'gim' ? 9 : trainer(id)?.k === 'mat' ? 3.5 : 5);
/** How good it stands for `s` when the other is to move. */
export function weigh(g: Game, s: Side): number {
  if (g.ph === 'end') return g.win === s ? 5000 : g.win === 2 ? 0 : -5000; const O = other(s), q = g.sd[s], o = g.sd[O]; let v = 0;
  for (const [k, side] of [[1, q], [-1, o]] as const) { side.f.forEach((b, i) => { if (b) v += k * worth(b, !i); }); v += k * side.pts * 38; if (side.pts >= WIN - 2) v += k * 14; if (side.rocks) v -= k * (side.rocks & 1 ? 9 : 0) + k * (side.rocks & 2 ? 8 : 0) + k * (side.rocks & 4 ? 7 : 0); if (side.cheer) v += k * (side.gim ? 13 : 22); if (side.chi) v += k * 4 * side.chi; if (side.sc) v -= k * 7; if ((side.slow ?? 0) > g.turn) v -= k * 4; if ((side.sp ?? 0) > g.turn) v += k * 7; if ((side.ss ?? 0) > g.turn) v += k * 7; const n = side.f.filter(Boolean).length; if (n <= 1) v -= k * 45; else if (n === 2) v -= k * 10; }
  for (const [k, p] of [[1, q], [-1, o]] as const) { if (!p.gim && p.zc) v += k * 14; if (p.boss) v += k * (p.boss.k ? 9 : 14); if (p.tr) v += k * (6 + (8 * p.tr.n) / TRIAL[p.tr.c]!.goal); } if (g.roar) v += (s ? -1 : 1) * g.roar * 5;
  // what the sun and 일렉트릭필드 keep awake, for as long as they last; what could still be woken in the next turns
  { const left = (w?: { till: number }) => (w ? Math.min(5, Math.max(0, w.till - g.turn)) : 0), sun = left(g.wx?.k === 'sun' ? g.wx : undefined), el = left(g.fd?.k === 'electric' ? g.fd : undefined); if (sun || el) for (const [k, p] of [[1, q], [-1, o]] as const) p.f.forEach((b, i) => { const w = b && !b.boo ? sleeper(b) : undefined; if (w) v += k * (w === 'sun' ? sun : el) * (i ? 0.7 : 1.7); }); }
  for (const c of q.hand) v += isUb(c) && g.hole === undefined ? 4 : CARD(c); v -= Math.max(0, q.hand.length - 8) * 6; v -= o.hand.length * 5; if (q.deck.length < 3) v -= 8;
  const me = q.f[0], he = o.f[0]; if (!me || !he) return v - (me ? 0 : 30) + (he ? 0 : 20); const at = reach(g, O, g.who === O ? o.pp + 1 : 2), mine = reach(g, s, 2);
  const down = (d: number, b: Body, side: Side) => (d >= hpOf(b) ? 24 + ptsOf(b) * 24 + worth(b, true) * 0.45 + (g.sd[other(side)].pts + ptsOf(b) >= WIN ? 160 : 0) : (d / maxHp(b)) * 30);
  const re = me.re !== undefined && me.re >= 0 ? atksOf(me)[me.re]!.x!.re! : null; let hit = down(at, me, s); if (re === 'protect') hit *= 0.25; else if (re === 'destinybond' && at >= hpOf(me)) hit -= 20 + ptsOf(he) * 26; else if (re === 'counter' || re === 'mirrorcoat') hit -= at < hpOf(me) ? Math.min(30, at * 0.16) : 0; else if (re === 'suckerpunch') hit -= blow(g, s, { ...atksOf(me)[me.re!]!, x: { quick: 1 } }).n >= hpOf(he) ? hit * 0.7 : 8; v -= hit * 0.8;
  const back = mine >= hpOf(he) ? lootOf(he).length * 9 : 0, lose = at >= hpOf(me) ? lootOf(me).length * 9 : 0; // what would be won back
  return v + (down(mine, he, O) + back) * 0.42 - lose * 0.6;
}
/** A copy to think on: dice and own deck shuffled anew, the other's hidden hand of no use, its preparation guessed. */
function dream(g: Game, s: Side, r: R): Game {
  const c = copy(g), o = c.sd[other(s)], d = c.sd[s].deck; c.rng = Math.floor(r() * 4294967296); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j]!, d[i]!]; } o.hand = o.hand.map(() => 't:potion'); o.deck = o.deck.map(() => 't:potion'); const b = o.f[0];
  if (b && b.re !== undefined) { b.pp = seenPp(b); delete b.re; delete b.res; const l = reOf(b).filter(i => costOf(c, other(s), atksOf(b)[i]!) <= b.pp); if (l.length && r() < 0.75) { b.re = l[Math.floor(r() * l.length)]!; b.res = costOf(c, other(s), atksOf(b)[b.re]!); b.pp -= b.res; } } return c;
}
const pickOne = <T,>(l: T[], r: R) => l[Math.floor(r() * l.length)]!;
/** One step of a turn put together by feel. `last` = it ends the turn. */
function feel(g: Game, s: Side, r: R, tired: Set<string>): Act {
  const l = legal(g, s); if (g.ph !== 'play') return pickOne(l, r); const q = g.sd[s], f = q.f[0]!, by = (k: Act['k']) => l.filter(a => a.k === k), puts = by('put'); const evo = puts.filter(a => (a as { on?: number }).on !== undefined); if (evo.length && r() < 0.8) return pickOne(evo, r); if (puts.length && r() < 0.92) return pickOne(puts, r);
  const uses = by('use').filter(a => !tired.has(cardAt(g, s, (a as { h: number }).h)!) && !(q.tr && isTrialCard(cardAt(g, s, (a as { h: number }).h)!) && r() < 0.92)); if (uses.length && r() < 0.8) { const h = pickOne([...new Set(uses.map(a => (a as { h: number }).h))], r), id = cardAt(g, s, h)!; if (r() < (id === 't:oak' ? 0.95 : 0.55)) return pickOne(uses.filter(a => (a as { h: number }).h === h), r); tired.add(id); }
  const cheer = by('roar'); if (cheer.length && r() < 0.6) return cheer.length > 1 && r() < 0.25 ? cheer[1]! : cheer[0]!; const sw = by('sw'); if (sw.length && r() < (q.did ? 0.5 : 0.16)) return pickOne(sw, r); const pp = by('pp') as { k: 'pp'; at: number }[]; if (pp.length) { const front = pp.find(a => !a.at), rest = pp.filter(a => a.at), max = Math.max(...atksOf(f).map(a => a.c)); if (front && (!rest.length || r() < (f.pp < max ? 0.75 : 0.2))) return front; return rest.length ? pickOne(rest, r) : front!; }
  const thaw = by('thaw'); if (thaw.length && r() < 0.6) return thaw[0]!; const atk = by('atk') as { k: 'atk'; i: number; to?: number; z?: 1 | 2 | 3 }[]; const prep = by('prep').filter(a => (a as { i: number }).i >= 0); if (prep.length && f.re === undefined && r() < (atk.length ? 0.3 : 0.6)) return pickOne(prep, r);
  if (atk.length && r() < 0.95) { if (r() < 0.6) { let best = atk[0]!, n = -1; for (const a of atk) { const d = foretell(g, s, a.i, undefined, a.z).n * (a.z === 1 ? 0.8 : 1) + (a.z === 2 ? 14 : a.z === 3 ? -22 : 0) + r() * 12; if (d > n) { n = d; best = a; } } return best; } return pickOne(atk, r); } return { k: 'end' };
}
/** the other's likely answer, one turn by feel, its best of a few (level 3) */
function answer(g: Game, s: Side, r: R): number { let worst = Infinity; for (let i = 0; i < 2; i++) { const c = copy(g); c.rng = Math.floor(r() * 4294967296); const O = other(s); c.sd[O].hand = []; let n = 0; while (c.ph !== 'end' && n++ < 14 && (c.ph === 'pro' || c.who === O)) { const w = c.ph === 'pro' ? c.pro[0]! : O; if (!act(c, w, feel(c, w, r, new Set()))) act(c, w, { k: 'end' }); } worst = Math.min(worst, weigh(c, s)); } return worst; }

/** What the computer does next. */
export function think(g: Game, s: Side, lv: number, r: R): Act {
  const t = LEVELS[lv] ?? LEVELS[2]!, q = g.sd[s];
  if (g.ph === 'setup') {
    const mons = q.hand.flatMap((c, h) => (mayStart(c) ? [h] : [])); if (lv > 1 && !q.mull && mons.length < 2) { const back = q.hand.flatMap((c, h) => (mayStart(c) || c === 't:oak' ? [] : [h])); if (back.length) return { k: 'mull', h: back }; }
    const first = (h: number) => { const c = poke(q.hand[h]!), cheap = Math.min(...c.a.filter(a => !a.x?.re).map(a => a.c), 4); return c.hp * 0.1 - cheap * 6 - (c.g === 1 ? 10 : 0) + (['intimidate', 'drought', 'drizzle', 'sandstream', 'snowwarning', 'electricsurge', 'grassysurge', 'psychicsurge', 'mistysurge', 'orichalcumpulse', 'hadronengine'].includes(c.ab) ? 8 : 0) + r() * (lv === 1 ? 30 : 4); };
    return { k: 'set', f: mons.map(h => [first(h), h] as const).sort((a, b) => b[0] - a[0]).map(x => x[1]) };
  }
  const l = legal(g, s); if (l.length <= 1) return l[0] ?? { k: 'end' }; if (g.ph === 'pro') { let best = l[0]!, n = -Infinity; for (const a of l) for (let i = 0; i < (lv > 1 ? 2 : 1); i++) { const c = dream(g, s, r); if (!act(c, s, a)) continue; const v = weigh(c, s) + r() * t.noise * 2; if (v > n) { n = v; best = a; } } return best; }
  // whole turns, one after another; the best few are then played again and again on other dice
  const plans: { l: Act[]; v: number }[] = []; for (let i = 0; i < t.samples; i++) {
    const c = dream(g, s, r), T = g.turn, tired = new Set<string>(), did: Act[] = []; let n = 0; while (c.ph !== 'end' && c.turn === T && n++ < 30) { const w = c.ph === 'pro' ? c.pro[0]! : s, a: Act = w === s ? feel(c, s, r, tired) : pickOne(legal(c, w), r); if (!act(c, w, a)) { if (!act(c, s, { k: 'end' })) break; did.push({ k: 'end' }); continue; } if (w === s) did.push(a); }
    if (did.length) plans.push({ l: did, v: weigh(c, s) + (r() - 0.5) * 2 * t.noise });
  }
  plans.sort((a, b) => b.v - a.v); if (!t.again) return plans[0]?.l[0] ?? { k: 'end' };
  let best: Act = { k: 'end' }, top = -Infinity; const seen = new Set<string>(); for (const p of plans) {
    const key = JSON.stringify(p.l); if (seen.has(key)) continue; seen.add(key); if (seen.size > t.keep) break; let v = 0; for (let k = 0; k < t.again; k++) { const c = dream(g, s, r), T = g.turn; for (const a of p.l) { if (c.ph === 'end' || c.turn !== T) break; if (c.ph === 'pro' && c.pro[0] !== s) act(c, c.pro[0]!, pickOne(legal(c, c.pro[0]!), r)); if (!act(c, s, a)) break; } if (c.ph === 'play' && c.turn === T) act(c, s, { k: 'end' }); let n = 0; while (c.ph === 'pro' && n++ < 3) act(c, c.pro[0]!, pickOne(legal(c, c.pro[0]!), r)); v += t.ahead ? weigh(c, s) * 0.4 + answer(c, s, r) * 0.6 : weigh(c, s); }
    v = (v / t.again) * 0.85 + p.v * 0.15; if (v > top) { top = v; best = p.l[0]!; }
  } return best;
}
/** play a match between two computers (tests, balance) */
export function playOut(g: Game, lv: [number, number], r: R, cap = 2400): number { let n = 0; while (g.ph !== 'end' && n++ < cap) { const s: Side = g.ph === 'setup' ? (g.sd[0].ready ? 1 : 0) : g.ph === 'pro' ? g.pro[0]! : g.who; if (!act(g, s, think(g, s, lv[s], r)) && !act(g, s, { k: 'end' })) throw new Error(`stuck: ${g.ph} ${JSON.stringify(legal(g, s)).slice(0, 200)}`); } return n; }
