// 포켓몬 카드 게임: the match. Pure and seeded: one JSON state (`Game`), `legal(g, side)` = what may be done, `act(g, side, a)` does it and notes what happened in `g.ev`.
// 20 cards, two of a name at most, bench of three, one energy a turn out of the deck's own colours (none on the very first turn, but a second card), a supporter a turn; three points win (a knock-out = 1, a legendary = 2), or the other having nobody left.
import { isPoke, poke, trainer, type Atk, type CardType, type En, type Fx, type PokeCard } from './cards';

export type Side = 0 | 1;
export type Status = 'slp' | 'par' | 'conf';
export interface Body { /** its own number on the table (the picture follows it) */ u: number; c: string; /** damage on it */ d: number; e: En[]; tool?: string; st?: Status; psn?: 1; brn?: 1; /** the turn it was put or evolved */ t: number; under: string[]; /** its own shifts, each until the end of turn `until` */ up?: [number, number]; guard?: [number, number]; weak?: [number, number]; trap?: number; rest?: number; /** 자기과신 */ mox?: number; /** the turn its last hit came */ hit?: number; used?: 1 }
export interface SideState { deck: string[]; hand: string[]; trash: string[]; f: (Body | null)[]; pts: number; en: En[]; /** this turn's energy, not attached yet, and the next one */ now: En | null; next: En; sup?: 1; ret?: 1; /** 플러스파워, 강연 (this turn), 스피드업 */ plus?: number; quick?: number; /** 디펜드업 / 웅: until the end of turn */ shield?: [number, number]; wall?: [number, number]; ready?: 1 }
export type Ev = { e: 'coin'; s: Side; h: boolean } | { e: 'hit' | 'heal'; s: Side; at: number; n: number; w?: 1 } | { e: 'ko'; s: Side; at: number; c: string } | { e: 'atk'; s: Side; m: string; at: number } | { e: 'fail'; s: Side } | { e: 'play'; s: Side; c: string; at?: number } | { e: 'evo' | 'put'; s: Side; at: number; c: string } | { e: 'en'; s: Side; at: number; k: En }
  | { e: 'draw'; s: Side; n: number } | { e: 'st'; s: Side; at: number; k: string } | { e: 'sw'; s: Side } | { e: 'turn'; s: Side } | { e: 'pt'; s: Side; n: number } | { e: 'end'; w: number } | { e: 'ab'; s: Side; at: number; a: string };
export interface Game { v: 1; rng: number; turn: number; who: Side; ph: 'setup' | 'play' | 'pro' | 'end'; sd: [SideState, SideState]; /** who has to send somebody out, and whether the turn goes on or passes after it */ pro: Side[]; /** 0 = the turn goes on, 1 = it is over (the check between turns comes yet), 2 = the check is done too */ pass: 0 | 1 | 2; /** 0 / 1 = that side won, 2 = a draw */ win: number | null; ev: Ev[]; /** events told so far */ n: number; /** bodies made so far */ m: number; mute?: 1 }
export type Act = { k: 'set'; f: number[] } | { k: 'put'; h: number } | { k: 'evo'; h: number; at: number } | { k: 'en'; at: number } | { k: 'use'; h: number; at?: number } | { k: 'ret'; to: number } | { k: 'atk'; i: number; to?: number } | { k: 'pro'; to: number } | { k: 'end' };
export const DECK = 20, HAND = 5, HAND_MAX = 10, WIN = 3, TURNS = 40, SAME = 2;

const rnd = (g: Game) => { g.rng = (g.rng + 0x6d2b79f5) >>> 0; let t = g.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const irnd = (g: Game, n: number) => Math.floor(rnd(g) * n);
const mix = <T,>(g: Game, a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = irnd(g, i + 1); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
let film: { ev: Ev; g: Game }[] | null = null;
const say = (g: Game, e: Ev) => { if (g.mute) return; g.ev.push(e); g.n++; if (g.ev.length > 80) g.ev.splice(0, g.ev.length - 80); film?.push({ ev: e, g: copy(g) }); };
/** Do it on a copy, with what lay on the table after everything that was told: how the screen plays a step. null = not allowed. */
export function filmed(g: Game, s: Side, a: Act): { g: Game; film: { ev: Ev; g: Game }[] } | null { const c = structuredClone(g); film = []; try { return act(c, s, a) ? { g: c, film } : null; } finally { film = null; } }
const coin = (g: Game, s: Side, grace = false) => { let h = rnd(g) < 0.5; say(g, { e: 'coin', s, h }); if (!h && grace) { h = rnd(g) < 0.5; say(g, { e: 'coin', s, h }); } return h; };
const other = (s: Side): Side => (s ? 0 : 1);
const energy = (g: Game, s: SideState) => s.en[irnd(g, s.en.length)]!;
export const cardOf = (b: Body): PokeCard => poke(b.c);
export const hpOf = (b: Body) => Math.max(0, cardOf(b).hp - b.d);
export const bench = (s: SideState) => [1, 2, 3].filter(i => s.f[i]);
const has = (b: Body | null | undefined, a: string) => !!b && cardOf(b).ab === a;
const ill = (b: Body) => !!(b.st || b.psn || b.brn);
const clear = (b: Body) => { delete b.st; delete b.psn; delete b.brn; delete b.up; delete b.guard; delete b.weak; delete b.trap; delete b.rest; };
const isBasic = (id: string) => isPoke(id) && poke(id).s === 0;

export function newGame(decks: [string[], string[]], ens: [En[], En[]], seed: number): Game {
  const side = (): SideState => ({ deck: [], hand: [], trash: [], f: [null, null, null, null], pts: 0, en: [], now: null, next: 'G' });
  const g: Game = { v: 1, rng: seed >>> 0, turn: 0, who: 0, ph: 'setup', sd: [side(), side()], pro: [], pass: 0, win: null, ev: [], n: 0, m: 0 }; g.who = rnd(g) < 0.5 ? 0 : 1;
  for (const i of [0, 1] as const) { const s = g.sd[i]; s.en = ens[i].length ? [...ens[i]] : ['G']; s.deck = mix(g, [...decks[i]]); s.next = energy(g, s); /* the first hand always holds a basic Pokemon */ const b = s.deck.findIndex(isBasic); s.hand = b >= 0 ? s.deck.splice(b, 1) : []; draw(g, i, HAND - s.hand.length); }
  g.ev = []; g.n = 0; return g;
}
function draw(g: Game, s: Side, n: number) { const q = g.sd[s]; let k = 0; while (k < n && q.deck.length && q.hand.length < HAND_MAX) { q.hand.push(q.deck.shift()!); k++; } if (k) say(g, { e: 'draw', s, n: k }); return k; }
function begin(g: Game) { g.turn++; const s = g.sd[g.who]; s.now = g.turn === 1 ? null : s.next; if (g.turn > 1) s.next = energy(g, s); delete s.sup; delete s.ret; delete s.plus; delete s.quick; g.ph = 'play'; say(g, { e: 'turn', s: g.who }); draw(g, g.who, g.turn === 1 ? 2 : 1); }

/** what it costs to step back */
export function retreatCost(g: Game, s: Side): number { const q = g.sd[s], b = q.f[0]!; if (has(b, 'levitate') || has(b, 'runaway')) return 0; return Math.max(0, cardOf(b).r2 + (has(g.sd[other(s)].f[0], 'magnetpull') ? 1 : 0) - (b.tool === 't:floatstone' ? 2 : 0) - (q.quick ?? 0)); }
export const canRetreat = (g: Game, s: Side) => { const q = g.sd[s], b = q.f[0]; return !!b && !q.ret && bench(q).length > 0 && b.st !== 'slp' && b.st !== 'par' && !(b.trap && b.trap >= g.turn) && b.e.length >= retreatCost(g, s); };
/** Is the attack paid for? */
export function paid(e: En[], cost: string, more = 0): boolean { const left = [...e]; let any = more; for (const c of cost) { if (c === 'C') { any++; continue; } const i = left.indexOf(c as En); if (i < 0) return false; left.splice(i, 1); } return left.length >= any; }
export const extraCost = (g: Game, s: Side, a: Atk) => (a.c.length >= 3 && has(g.sd[other(s)].f[0], 'pressure') ? 1 : 0);
export const canAttack = (g: Game, s: Side, i: number) => { const b = g.sd[s].f[0], a = b && cardOf(b).a[i]; return !!b && !!a && g.ph === 'play' && g.who === s && b.st !== 'slp' && b.st !== 'par' && !(b.rest && b.rest >= g.turn) && paid(b.e, a.c, extraCost(g, s, a)); };
const mayEvolve = (g: Game, b: Body) => g.turn > 2 && b.t < g.turn;
/** the 2진화 card in hand a basic could become at once (이상한사탕) */
const candy = (g: Game, s: Side, at: number) => { const q = g.sd[s], b = q.f[at]; if (!b || cardOf(b).s !== 0 || !mayEvolve(g, b)) return -1; return q.hand.findIndex(h => isPoke(h) && poke(h).s === 2 && poke(poke(h).f!).f === b.c); };

/** may this trainer card be used (on that target)? */
export function canUse(g: Game, s: Side, id: string, at?: number): boolean {
  const t = trainer(id); if (!t) return false; const q = g.sd[s], o = g.sd[other(s)], b = at === undefined ? null : q.f[at]; if (t.k === 'sup' && q.sup) return false;
  const spots = t.aim === 'own' ? [0, 1, 2, 3].filter(i => q.f[i]) : t.aim === 'bench' ? bench(q) : t.aim === 'foe' ? bench(o) : []; if (t.aim !== 'none') { if (at === undefined) return spots.some(i => canUse(g, s, id, i)); if (!spots.includes(at)) return false; }
  if (t.k === 'tool') return !b!.tool;
  switch (id.slice(2)) {
    case 'pokeball': return q.deck.length > 0; case 'greatball': return q.deck.length > 0; case 'potion': return b!.d > 0; case 'superpotion': return b!.d > 0 && b!.e.length > 0; case 'fullheal': return !!q.f[0] && ill(q.f[0]); case 'rarecandy': return candy(g, s, at!) >= 0;
    case 'xattack': case 'xdefense': case 'brock': return true; case 'xspeed': return canSpeed(g, s); case 'redcard': return o.hand.length > 0; case 'revive': return q.trash.some(isPoke); case 'ether': return b!.e.length > 0;
    case 'oak': return q.deck.length > 0; case 'misty': case 'surge': case 'giovanni': return true; case 'erika': return q.f.some(x => x && x.d > 0); case 'sabrina': return o.hand.length > 0; case 'koga': return !!o.f[0] && !o.f[0].psn; case 'blaine': return !!q.f[0] && hpOf(q.f[0]) > 20; case 'red': return o.pts > q.pts && q.deck.length > 0;
  } return false;
}
const canSpeed = (g: Game, s: Side) => !!g.sd[s].f[0] && !g.sd[s].ret && bench(g.sd[s]).length > 0 && retreatCost(g, s) > 0;
/** Everything `s` may do now. */
export function legal(g: Game, s: Side): Act[] {
  const q = g.sd[s], out: Act[] = []; if (g.ph === 'pro') return g.pro[0] === s ? bench(q).map(to => ({ k: 'pro', to })) : [];
  if (g.ph === 'setup') return q.ready ? [] : q.hand.flatMap((c, h) => (isBasic(c) ? [{ k: 'set', f: [h] } as Act] : [])); if (g.ph !== 'play' || g.who !== s) return [];
  const free = [1, 2, 3].some(i => !q.f[i]); q.hand.forEach((c, h) => {
    if (isPoke(c)) { const p = poke(c); if (p.s === 0) { if (free) out.push({ k: 'put', h }); } else q.f.forEach((b, at) => { if (b && b.c === p.f && mayEvolve(g, b)) out.push({ k: 'evo', h, at }); }); return; }
    const t = trainer(c)!; if (t.aim === 'none') { if (canUse(g, s, c)) out.push({ k: 'use', h }); } else for (let at = 0; at < 4; at++) if (canUse(g, s, c, at)) out.push({ k: 'use', h, at });
  });
  if (q.now) q.f.forEach((b, at) => { if (b) out.push({ k: 'en', at }); }); if (canRetreat(g, s)) for (const to of bench(q)) out.push({ k: 'ret', to });
  cardOf(q.f[0]!).a.forEach((a, i) => { if (!canAttack(g, s, i)) return; if (a.x?.out && bench(q).length) for (const to of bench(q)) out.push({ k: 'atk', i, to }); else out.push({ k: 'atk', i }); }); out.push({ k: 'end' }); return out;
}

// ---- what happens
const heal = (g: Game, s: Side, at: number, n: number) => { const b = g.sd[s].f[at]; if (!b || b.d <= 0) return; const k = Math.min(b.d, n); b.d -= k; say(g, { e: 'heal', s, at, n: k }); };
function ail(g: Game, s: Side, at: number, k: Status | 'psn' | 'brn', back = true) {
  const b = g.sd[s].f[at]; if (!b || hpOf(b) <= 0) return; if ((k === 'slp' || k === 'par' || k === 'conf') && has(b, 'innerfocus')) return;
  if (k === 'psn') { if (b.psn) return; b.psn = 1; } else if (k === 'brn') { if (b.brn) return; b.brn = 1; } else b.st = k; say(g, { e: 'st', s, at, k });
  if (b.tool === 't:lumberry') { delete b.st; delete b.psn; delete b.brn; g.sd[s].trash.push(b.tool); delete b.tool; say(g, { e: 'play', s, c: 't:lumberry', at }); }
  if (back && has(b, 'synchronize')) { say(g, { e: 'ab', s, at, a: 'synchronize' }); ail(g, other(s), 0, k, false); }
}
/** Damage that is not an attack's own hit (recoil, helmet, poison...): `mild` = 매직가드 shuts it out. */
function hurt(g: Game, s: Side, at: number, n: number, mild = true) { const b = g.sd[s].f[at]; if (!b || n <= 0 || hpOf(b) <= 0 || (mild && has(b, 'magicguard'))) return; b.d += n; say(g, { e: 'hit', s, at, n }); berry(g, s, at); }
function berry(g: Game, s: Side, at: number) { const b = g.sd[s].f[at]; if (b && b.tool === 't:sitrusberry' && hpOf(b) > 0 && hpOf(b) * 2 <= cardOf(b).hp) { g.sd[s].trash.push(b.tool); delete b.tool; say(g, { e: 'play', s, c: 't:sitrusberry', at }); heal(g, s, at, 40); } }
/** the one in front changes places with a bench one */
function swap(g: Game, s: Side, to: number) { const q = g.sd[s], a = q.f[0] ?? null, b = q.f[to]!; q.f[0] = b; q.f[to] = a; if (a) { clear(a); say(g, { e: 'sw', s }); if (has(a, 'naturalcure') && hpOf(a) > 0) heal(g, s, to, 30); } else say(g, { e: 'sw', s }); }
/** the number an attack's hit comes to, before coins (also what the screen and the computer foretell) */
export function damageOf(g: Game, s: Side, i: number): { base: number; weak: boolean; pierce: boolean } {
  const q = g.sd[s], o = g.sd[other(s)], b = q.f[0]!, v = o.f[0], c = cardOf(b), a = c.a[i]!, x: Fx = a.x ?? {}; if (!a.d || !v) return { base: 0, weak: false, pierce: false };
  let d = a.d; if (x.hurt) d += b.d; if (x.hex && ill(v)) d += x.hex; if (x.avenge && b.hit === g.turn - 1) d += x.avenge; if (x.bare && !b.tool) d += x.bare; if (x.mine) d += x.mine * b.e.length; if (x.theirs) d += x.theirs * v.e.length; if (x.pack) d += x.pack * bench(q).length; if (x.fresh && !b.d) d += x.fresh;
  if (has(b, 'technician') && a.d <= 40) d += 20; return { base: d, weak: !!cardOf(v).w && weakTo(c, cardOf(v).w!), pierce: !!x.pierce };
}
/** a dragon strikes with its two colours */
const weakTo = (c: PokeCard, w: En) => (c.t === 'N' ? false : (c.t as CardType) === w);
/** all that is added to and taken off a hit */
function finish(g: Game, s: Side, d: number, weak: boolean, pierce: boolean): number {
  const q = g.sd[s], o = g.sd[other(s)], b = q.f[0]!, v = o.f[0]!, t = g.turn; if (d <= 0) return 0;
  if (weak && !has(v, 'solidrock')) d += has(b, 'adaptability') ? 40 : 20; d += (q.plus ?? 0) + (b.mox ?? 0) + (b.up && b.up[1] >= t ? b.up[0] : 0) + (b.tool === 't:lifeorb' ? 20 : 0);
  if (['blaze', 'overgrow', 'torrent', 'swarm'].includes(cardOf(b).ab ?? '') && hpOf(b) * 2 <= cardOf(b).hp) d += 30; if (has(b, 'guts') && ill(b)) d += 40; if (v.guard && v.guard[1] >= t && v.guard[0] < 0) d -= v.guard[0];
  if (!has(b, 'keeneye') && !has(b, 'hypercutter')) d -= (b.weak && b.weak[1] >= t ? b.weak[0] : 0) + (has(v, 'intimidate') ? 10 : 0);
  if (!pierce) { d -= (v.guard && v.guard[1] >= t && v.guard[0] > 0 ? v.guard[0] : 0) + (has(v, 'clearbody') ? 10 : 0) + (v.tool === 't:assaultvest' ? 10 : 0) + (o.shield && o.shield[1] >= t ? o.shield[0] : 0) + (o.wall && o.wall[1] >= t ? o.wall[0] : 0); if (has(v, 'thickfat') && ['R', 'W'].includes(cardOf(b).t)) d -= 30; }
  return Math.max(0, d);
}
export const foretell = (g: Game, s: Side, i: number) => { const q = damageOf(g, s, i); return finish(g, s, q.base, q.weak, q.pierce); };

function attack(g: Game, s: Side, i: number, to?: number) {
  const q = g.sd[s], o = g.sd[other(s)], b = q.f[0]!, a = cardOf(b).a[i]!, x: Fx = a.x ?? {}, t = g.turn, O = other(s), grace = has(b, 'serenegrace'); say(g, { e: 'atk', s, m: a.m, at: 0 });
  if (b.st === 'conf' && !coin(g, s)) { say(g, { e: 'fail', s }); return; } const v = o.f[0]!; let dealt = 0;
  if (a.d) {
    const w = damageOf(g, s, i); let d = w.base; if (x.hits) { let n = 0; for (let k = 0; k < x.hits; k++) if (coin(g, s, grace)) n++; d *= n; } const luck = x.quick ?? x.crit; if (luck && coin(g, s, grace) && !has(v, 'battlearmor')) d += luck;
    d = finish(g, s, d, w.weak, w.pierce);
    if (d > 0 && has(v, 'disguise') && !v.used) { v.used = 1; d = 0; say(g, { e: 'ab', s: O, at: 0, a: 'disguise' }); }
    if (d > 0) {
      if (d >= hpOf(v) && v.d === 0) { if (has(v, 'sturdy')) { d = hpOf(v) - 10; say(g, { e: 'ab', s: O, at: 0, a: 'sturdy' }); } else if (v.tool === 't:focussash') { d = hpOf(v) - 10; o.trash.push(v.tool); delete v.tool; say(g, { e: 'play', s: O, c: 't:focussash', at: 0 }); } }
      v.d += d; v.hit = t; dealt = d; say(g, { e: 'hit', s: O, at: 0, n: d, ...(w.weak ? { w: 1 as const } : {}) }); berry(g, O, 0);
      if (v.tool === 't:rockyhelmet') hurt(g, s, 0, 20); if (has(v, 'roughskin')) { say(g, { e: 'ab', s: O, at: 0, a: 'roughskin' }); hurt(g, s, 0, 20); }
      for (const [ab, k] of [['static', 'par'], ['flamebody', 'brn'], ['effectspore', 'slp']] as const) if (has(v, ab) && coin(g, O)) { say(g, { e: 'ab', s: O, at: 0, a: ab }); ail(g, s, 0, k, false); } if (has(v, 'cursedbody') && coin(g, O)) { say(g, { e: 'ab', s: O, at: 0, a: 'cursedbody' }); b.rest = t + 2; }
    }
    if (b.tool === 't:lifeorb') hurt(g, s, 0, 10);
  }
  const sure = (p?: number) => !!p && (p >= 1 || coin(g, s, grace)); if (sure(x.par)) ail(g, O, 0, 'par'); if (sure(x.slp)) ail(g, O, 0, 'slp'); if (sure(x.conf)) ail(g, O, 0, 'conf'); if (sure(x.psn)) ail(g, O, 0, 'psn'); if (sure(x.brn)) ail(g, O, 0, 'brn'); if (x.tri && coin(g, s, grace)) ail(g, O, 0, (['par', 'psn', 'brn'] as const)[irnd(g, 3)]!);
  if (x.weaken) v.weak = [x.weaken, t + 1]; if (x.trap) v.trap = t + 1; if (x.knock && v.tool) { o.trash.push(v.tool); delete v.tool; }
  if (x.grow) b.up = [x.grow, t + 2]; if (x.soften) b.guard = [x.soften, t + 1]; if (x.soft) b.guard = [-x.soft, t + 1]; if (x.rest) b.rest = t + 2; if (x.heal && (dealt || !a.d)) heal(g, s, 0, x.heal);
  if (x.mend) { let m = 0; q.f.forEach((p, k) => { if (p && p.d > (q.f[m]?.d ?? 0)) m = k; }); heal(g, s, m, x.mend); } if (x.team) q.f.forEach((p, k) => p && heal(g, s, k, x.team!)); if (x.draw) draw(g, s, x.draw);
  if (x.burnE) for (let k = 0; k < x.burnE && b.e.length; k++) b.e.pop(); if (x.spread ?? x.all) for (const k of bench(o)) hurt(g, O, k, (x.spread ?? x.all)!); if (x.all) for (const k of bench(q)) hurt(g, s, k, x.all); if (x.me) hurt(g, s, 0, x.me);
  if (dealt && hpOf(v) <= 0 && has(b, 'moxie')) b.mox = (b.mox ?? 0) + 20; if (x.drag && hpOf(v) > 0 && bench(o).length) { const l = bench(o).filter(k => hpOf(o.f[k]!) > 0); if (l.length) swap(g, O, l[irnd(g, l.length)]!); }
  if (x.out && hpOf(b) > 0 && bench(q).length) { const l = bench(q).filter(k => hpOf(q.f[k]!) > 0); const k = to !== undefined && l.includes(to) ? to : l[0]; if (k !== undefined) swap(g, s, k); }
}
/** Whoever has no HP left goes; points; is it over? true = somebody must come out first (or it is over). */
function reap(g: Game, pass: 0 | 1 | 2): boolean {
  for (const s of [0, 1] as const) { const q = g.sd[s]; q.f.forEach((b, at) => { if (!b || hpOf(b) > 0) return; say(g, { e: 'ko', s, at, c: b.c }); q.trash.push(b.c, ...b.under, ...(b.tool ? [b.tool] : [])); q.f[at] = null; const n = cardOf(b).two ? 2 : 1; g.sd[other(s)].pts += n; say(g, { e: 'pt', s: other(s), n }); }); }
  const lost = ([0, 1] as const).map(s => g.sd[other(s)].pts >= WIN || !g.sd[s].f.some(Boolean)); if (lost[0] || lost[1]) { over(g, lost[0] && lost[1] ? (g.sd[0].pts === g.sd[1].pts ? 2 : g.sd[0].pts > g.sd[1].pts ? 0 : 1) : lost[0] ? 1 : 0); return true; }
  const pro = ([g.who, other(g.who)] as Side[]).filter(s => !g.sd[s].f[0]); if (!pro.length) return false; g.ph = 'pro'; g.pro = pro; g.pass = pass; return true;
}
const over = (g: Game, w: number) => { g.ph = 'end'; g.win = w; g.pro = []; say(g, { e: 'end', w }); };
/** Between two turns: leftovers, then poison, burns, sleep; the paralysed may move again after their own turn. */
function finishTurn(g: Game) {
  const s = g.who, q = g.sd[s]; if (q.f[0]?.tool === 't:leftovers') heal(g, s, 0, 10); if (q.f[0]?.st === 'par') delete q.f[0].st; q.now = null;
  for (const k of [s, other(s)]) { const b = g.sd[k].f[0]; if (!b) continue; if (b.psn) hurt(g, k, 0, 10); if (b.brn) { hurt(g, k, 0, 20); if (hpOf(b) > 0 && coin(g, k)) delete b.brn; } if (b.st === 'slp') { if (has(g.sd[other(k)].f[0], 'baddreams')) hurt(g, k, 0, 20); if (hpOf(b) > 0 && coin(g, k)) delete b.st; } }
  if (!reap(g, 2)) next(g);
}
function next(g: Game) { if (g.turn >= TURNS) { over(g, g.sd[0].pts === g.sd[1].pts ? 2 : g.sd[0].pts > g.sd[1].pts ? 0 : 1); return; } g.who = other(g.who); begin(g); }

function use(g: Game, s: Side, id: string, at?: number) {
  const q = g.sd[s], o = g.sd[other(s)], b = at === undefined ? null : q.f[at], t = g.turn, fetch = (ok: (c: string) => boolean) => { const l = q.deck.flatMap((c, i) => (ok(c) ? [i] : [])); if (l.length) { q.hand.push(...q.deck.splice(l[irnd(g, l.length)]!, 1)); say(g, { e: 'draw', s, n: 1 }); } mix(g, q.deck); };
  switch (id.slice(2)) {
    case 'pokeball': fetch(isBasic); break; case 'greatball': fetch(c => isPoke(c) && poke(c).s > 0); break; case 'potion': heal(g, s, at!, 20); break; case 'superpotion': heal(g, s, at!, 60); b!.e.pop(); break; case 'fullheal': delete q.f[0]!.st; delete q.f[0]!.psn; delete q.f[0]!.brn; break;
    case 'rarecandy': { const h = candy(g, s, at!); evolve(g, s, h, at!); break; } case 'xattack': q.plus = (q.plus ?? 0) + 10; break; case 'xdefense': q.shield = [(q.shield && q.shield[1] > t ? q.shield[0] : 0) + 20, t + 1]; break; case 'xspeed': q.quick = (q.quick ?? 0) + 2; break;
    case 'redcard': o.deck.push(...o.hand.splice(0)); mix(g, o.deck); draw(g, other(s), 3); break; case 'revive': { const l = q.trash.flatMap((c, i) => (isPoke(c) ? [i] : [])); q.hand.push(...q.trash.splice(l[irnd(g, l.length)]!, 1)); break; } case 'ether': { const e = b!.e.pop()!; q.f[0]!.e.push(e); say(g, { e: 'en', s, at: 0, k: e }); break; }
    case 'oak': draw(g, s, Math.max(1, 5 - q.hand.length)); break; case 'brock': q.wall = [20, t + 1]; break; case 'misty': swap(g, s, at!); heal(g, s, at!, 20); break; case 'surge': { const e = energy(g, q); b!.e.push(e); say(g, { e: 'en', s, at: at!, k: e }); break; } case 'erika': q.f.forEach((p, k) => p && heal(g, s, k, 20)); break;
    case 'sabrina': o.deck.push(...o.hand.splice(irnd(g, o.hand.length), 1)); mix(g, o.deck); draw(g, s, 1); break; case 'koga': ail(g, other(s), 0, 'psn'); break; case 'blaine': q.plus = (q.plus ?? 0) + 30; hurt(g, s, 0, 20, false); break; case 'giovanni': swap(g, other(s), at!); break; case 'red': draw(g, s, 3); break;
  }
}
function evolve(g: Game, s: Side, h: number, at: number) { const q = g.sd[s], b = q.f[at]!, c = q.hand.splice(h, 1)[0]!; b.under.push(b.c); b.c = c; b.t = g.turn; delete b.used; delete b.mox; clear(b); say(g, { e: 'evo', s, at, c }); }
const body = (g: Game, c: string, t: number): Body => ({ u: ++g.m, c, d: 0, e: [], t, under: [] });

/** Do it. false = not allowed (nothing changed). */
export function act(g: Game, s: Side, a: Act): boolean {
  const q = g.sd[s];
  if (a.k === 'set') {
    if (g.ph !== 'setup' || q.ready || !Array.isArray(a.f) || !a.f.length || a.f.length > 4 || new Set(a.f).size !== a.f.length || !a.f.every(h => Number.isInteger(h) && q.hand[h] !== undefined && isBasic(q.hand[h]!))) return false;
    a.f.forEach((h, i) => { q.f[i] = body(g, q.hand[h]!, 0); }); q.hand = q.hand.filter((_, h) => !a.f.includes(h)); q.ready = 1; if (g.sd[other(s)].ready) begin(g); return true;
  }
  if (a.k === 'pro') { if (g.ph !== 'pro' || g.pro[0] !== s || !bench(q).includes(a.to)) return false; swap(g, s, a.to); g.pro.shift(); if (g.pro.length) return true; g.ph = 'play'; if (g.pass === 2) next(g); else if (g.pass) finishTurn(g); return true; }
  if (g.ph !== 'play' || g.who !== s) return false;
  switch (a.k) {
    case 'put': { const c = q.hand[a.h], at = [1, 2, 3].find(i => !q.f[i]); if (!c || !isBasic(c) || !at) return false; q.hand.splice(a.h, 1); q.f[at] = body(g, c, g.turn); say(g, { e: 'put', s, at, c }); return true; }
    case 'evo': { const c = q.hand[a.h], b = q.f[a.at]; if (!c || !isPoke(c) || !b || poke(c).f !== b.c || !mayEvolve(g, b)) return false; evolve(g, s, a.h, a.at); return true; }
    case 'en': { const b = q.f[a.at]; if (!q.now || !b) return false; b.e.push(q.now); say(g, { e: 'en', s, at: a.at, k: q.now }); q.now = null; return true; }
    case 'use': {
      const c = q.hand[a.h], t = c ? trainer(c) : undefined; if (!c || !t || (t.aim === 'none') !== (a.at === undefined) || !canUse(g, s, c, a.at)) return false; q.hand.splice(a.h, 1); say(g, { e: 'play', s, c, ...(a.at !== undefined ? { at: a.at } : {}) });
      if (t.k === 'tool') { q.f[a.at!]!.tool = c; return true; } if (t.k === 'sup') q.sup = 1; use(g, s, c, a.at); q.trash.push(c); return true;
    }
    case 'ret': { if (!canRetreat(g, s) || !bench(q).includes(a.to)) return false; const b = q.f[0]!; for (let n = retreatCost(g, s); n > 0; n--) b.e.pop(); swap(g, s, a.to); q.ret = 1; return true; }
    case 'atk': if (!canAttack(g, s, a.i)) return false; attack(g, s, a.i, a.to); if (!reap(g, 1)) finishTurn(g); return true;
    case 'end': finishTurn(g); return true;
  }
  return false;
}
/** A copy to try things on (the computer's thinking). */
export const copy = (g: Game): Game => ({ ...g, ev: [], mute: 1, pro: [...g.pro], sd: g.sd.map(s => ({ ...s, deck: [...s.deck], hand: [...s.hand], trash: [...s.trash], en: s.en, f: s.f.map(b => (b ? { ...b, e: [...b.e], under: [...b.under] } : null)) })) as [SideState, SideState] });

/** '' = the deck may be played, else why not */
export function deckProblem(deck: string[], ens: string[]): string {
  if (deck.length !== DECK) return `카드가 ${DECK}장이어야 해요. (지금 ${deck.length}장)`; const n = new Map<string, number>(); for (const c of deck) { if (!isPoke(c) && !trainer(c)) return '없는 카드가 들어 있어요.'; n.set(c, (n.get(c) ?? 0) + 1); } if ([...n.values()].some(k => k > SAME)) return `같은 카드는 ${SAME}장까지예요.`;
  if (!deck.some(isBasic)) return '기본 포켓몬이 한 장은 있어야 해요.'; if (!ens.length || ens.length > 3) return '에너지는 1~3가지를 골라요.'; return '';
}
/** the energies a deck asks for, the most wanted first */
export function energiesOf(deck: string[]): En[] { const n = new Map<En, number>(); for (const c of deck) if (isPoke(c)) for (const a of poke(c).a) for (const k of a.c) if (k !== 'C') n.set(k as En, (n.get(k as En) ?? 0) + 1); const l = [...n].sort((a, b) => b[1] - a[1]).map(x => x[0]); return l.length ? l.slice(0, 3) : ['F']; }
