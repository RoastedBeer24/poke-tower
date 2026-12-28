// 오토배틀 · 협동: one run played by two over a room (ui/multi/auto.ts). Pure rules, no wire, no clock of their own.
// Shared: the field and its road, the types in play, the foes (CREW: more of them, tougher), HP, 축적, 사건 카드 rules and every 유대 (both
// fields count together). Each player's own: 작전, funds, shop, bench, 도구 and the Pokemon they stand on the field (DUO_FIELD each).
// A player's own game is an ordinary `Auto` with `duo` set, worked on their own device by the rules of game.ts; it sends a `Board` (what stands
// where, what it added to the shared numbers). The room's host keeps `DuoState`: when both are ready (or the time is up) it puts both boards
// into one team (`teamOf`), fights the round and settles it (`after`); both screens play the same fight from the same seed. A player who goes
// leaves their Pokemon standing; the other goes on with more places and fewer foes, and may be joined again.
import { Rng } from '../../rng';
import { canStand, runFight, type FieldUnit, type Result, type Setup } from './arena';
import { isBond, STACK_MAX } from './bonds';
import { isCard } from './cards';
import { commence, DUO_ALONE, DUO_FIELD, DUO_KEY, fieldOf, LEVELS, newAuto, prepRound, settle, setupOf, startHp, takePick, type Auto, type Note, type Unit } from './game';
import { isItem, itemOf } from './items';
import { isPlan } from './plans';
import { isLine } from './roster';

/** Seconds: to choose a 작전, for a 준비, what is left at most once the friend is ready, and to look at a round's result after its fight. */
export const PLAN_S = 60, PREP_S = 100, HURRY_S = 40, NOTE_S = 25;
export interface Board { r: number; n: number; tier: number; units: Omit<FieldUnit, 'plan'>[]; bench: string[]; /** what this player's 준비 added to the shared 축적 and HP */ add: Record<string, number>; heal: number; rules: string[] }
/** The run's shared numbers at the start of a round's 준비 (names as in `Auto`). */
export interface Team { round: number; hp: number; hpMax: number; stacks: Record<string, number>; rules: string[]; held: number; tp: number; seen: string[]; over: boolean; won?: boolean; hidden?: boolean; hiddenWon?: boolean; last?: Note }
export type Outcome = Pick<Result, 'leaks' | 'cost' | 'secs' | 'clean' | 'downs'>;
export interface DuoState {
  players: string[]; names: Record<string, string>; v: number;
  phase: 'lobby' | 'plan' | 'prep' | 'fight' | 'end'; level: number; quick: boolean; tops: Record<string, number>;
  match: string; seed: number; /** the two of this run */ order: string[]; plans: Record<string, string>; boards: Record<string, Board>; ready: Record<string, true>; seen: Record<string, true>; gone: string[];
  team: Team | null; after: Team | null; res: Outcome | null; /** when the host stops waiting (0 = it waits) and whose clock that is */ until: number; clock: string;
}
type Msg = Record<string, unknown> & { t: string };
export const freshDuo = (me: string, name: string): DuoState => ({ players: [me], names: { [me]: name }, v: 0, phase: 'lobby', level: 1, quick: false, tops: {}, match: '', seed: 1, order: [], plans: {}, boards: {}, ready: {}, seen: {}, gone: [], team: null, after: null, res: null, until: 0, clock: me });
export const playing = (s: DuoState) => s.phase === 'plan' || s.phase === 'prep' || s.phase === 'fight';

// ---------------- the two boards as one team ----------------
const bases = new Map<string, Auto>();
/** What both games of a run share from the start (types, pool, foes, road). */
function baseOf(s: DuoState): Auto { const k = `${s.seed}:${s.level}:${s.quick}`; let g = bases.get(k); if (!g) { g = newAuto(s.level, s.seed, s.quick); if (bases.size > 3) bases.clear(); bases.set(k, g); } return g; }
const sum = (a: Record<string, number>, ...more: Record<string, number>[]) => { const o = { ...a }; for (const m of more) for (const [k, n] of Object.entries(m)) o[k] = Math.min(STACK_MAX, (o[k] ?? 0) + n); return o; };
const boardNow = (s: DuoState, p: string | undefined): Board | null => (p !== undefined && s.boards[p]) || null;
/** The whole team as one game, as it stands before the fight of the round. */
export function teamOf(s: DuoState): Auto {
  const g = structuredClone(baseOf(s)), t = s.team!, bs = s.order.map(p => boardNow(s, p)), now = bs.filter((b): b is Board => !!b && b.r === t.round);
  const units: Unit[] = bs.flatMap((b, i) => (b ? [...b.units.map(u => ({ u: u.key + i * DUO_KEY, id: u.id, up: u.up, n: 1, f: true, x: u.x, y: u.y, d: u.d, items: u.items.map(h => ({ ...h })) })), ...b.bench.map((id, k) => ({ u: DUO_KEY * 9 + i * 100 + k, id, up: false, n: 1, f: false, x: k, y: 0, d: 0 as const, items: [] }))] : []));
  return Object.assign(g, { plan: s.plans[s.order[0]!] ?? 'wall', picks: [], units, uid: 1, round: t.round, hpMax: t.hpMax, hp: Math.min(t.hpMax, now.reduce((a, b) => a + b.heal, t.hp)), stacks: sum(t.stacks, ...now.map(b => b.add)), rules: [...new Set([...t.rules, ...now.flatMap(b => b.rules)])], held: t.held, tp: t.tp, seen: [...t.seen], ...(t.hidden ? { hidden: true } : {}),
    duo: { me: 0, plan: s.plans[s.order[1]!] ?? 'wall', mate: [], bench: [], base: {}, hp: 0, add: {}, heal: 0, ...(s.gone.length ? { alone: true as const } : {}) } });
}
/** The round's fight, the same on every device. */
export function duoFight(s: DuoState): Setup { const g = teamOf(s); commence(g); return setupOf(g); }
const slim = (g: Auto): Team => ({ round: g.round, hp: g.hp, hpMax: g.hpMax, stacks: { ...g.stacks }, rules: [...g.rules], held: g.held, tp: g.tp, seen: [...g.seen], over: g.over, ...(g.won !== undefined ? { won: g.won } : {}), ...(g.hidden ? { hidden: true } : {}), ...(g.hiddenWon !== undefined ? { hiddenWon: g.hiddenWon } : {}), ...(g.last ? { last: g.last } : {}) });

// ---------------- one player's own game ----------------
const otherOf = (s: DuoState, me: string) => s.order.find(p => p !== me);
/** This player's game at the start of a run: everything drawn as the friend's, but a shop of its own. */
export function duoGame(s: DuoState, me: string): Auto {
  const g = structuredClone(baseOf(s)), i = s.order.indexOf(me) === 1 ? 1 : 0; g.rng = new Rng((s.seed ^ Math.imul(i + 1, 0x45d9f3b)) >>> 0).state;
  g.duo = { me: i, plan: '', mate: [], bench: [], base: {}, hp: 0, add: {}, heal: 0 }; return g;
}
/** What this player's 준비 has added to the shared numbers so far. */
function mine(g: Auto) { const d = g.duo!, add: Record<string, number> = {}; for (const [k, n] of Object.entries(g.stacks)) { const x = n - (d.base[k] ?? 0) - (d.add[k] ?? 0); if (x > 0) add[k] = x; } return { add, heal: Math.max(0, g.hp - d.hp - d.heal) }; }
export function boardOf(g: Auto, n: number): Board {
  return { r: g.round, n, tier: g.tier, units: fieldOf(g).map(u => ({ key: u.u, id: u.id, up: u.up, x: u.x, y: u.y, d: u.d, items: u.items.map(h => ({ ...h })) })), bench: [...new Set(g.units.filter(u => !u.f).map(u => u.id))].slice(0, 12), ...(g.duo?.on ? mine(g) : { add: {}, heal: 0 }), rules: [...g.rules] };
}
/** The next round's 준비 of this player's game, from the shared numbers the last fight left. */
export function duoNext(g: Auto, t: Team, clean = !!t.last?.clean) {
  g.funds = g.plan === 'save' ? g.funds + (g.funds >= 5 ? 1 : 0) : 0; delete g.busy; // what is left is gone, as in any game
  const { last, ...rest } = structuredClone(t); Object.assign(g, rest); if (last) g.last = last; const d = g.duo!; d.base = { ...t.stacks }; d.hp = t.hp; d.add = {}; d.heal = 0; d.on = true;
  if (g.over) g.picks = []; else prepRound(g, clean);
}
/**
 * Bring this player's game up to what the room says: the friend's Pokemon, 작전 and whether they are still there, what both added to the
 * shared numbers, the rounds missed while away. Returns the Pokemon the host did not let stand (the friend was on that cell first): they are on the bench now.
 */
export function syncDuo(g: Auto, s: DuoState, me: string, sent: number): Unit[] {
  const d = g.duo!, o = otherOf(s, me), own = s.plans[me], clash: Unit[] = []; d.plan = (o && s.plans[o]) || ''; if (s.gone.length) d.alone = true; else delete d.alone;
  if (!s.team || s.phase === 'plan' || g.over) return clash;
  if (own && g.picks[0]?.kind === 'plan') takePick(g, g.picks[0].opts.indexOf(own)); else if (own) g.plan = own; // the time ran out before one was chosen
  if (!d.on) { d.on = true; if (s.team.round === 1) { d.base = {}; d.hp = g.hp = s.team.hp; g.hpMax = s.team.hpMax; } }
  if (s.phase === 'end') { if (s.after) duoNext(g, s.after); return clash; } // over while this player was away or still looking on
  const to = s.after && g.round > s.team.round ? s.after : s.team; if (g.round < to.round) { while (g.round < to.round - 1) { g.round++; } duoNext(g, to, !!to.last?.clean); }
  if (g.round !== to.round || g.over) return clash;
  const m = mine(g), b = boardNow(s, o), i = 1 - d.me, now = b && b.r === g.round; d.base = { ...to.stacks }; d.hp = to.hp; d.add = now ? { ...b.add } : {}; d.heal = now ? b.heal : 0;
  g.stacks = sum(d.base, d.add, m.add); g.hpMax = to.hpMax; g.hp = Math.min(g.hpMax, d.hp + d.heal + m.heal); g.rules = [...new Set([...g.rules, ...to.rules, ...(now ? b.rules : [])])];
  d.mate = b ? b.units.map(u => ({ ...u, key: u.key + i * DUO_KEY })) : []; d.bench = b ? [...b.bench] : [];
  const kept = s.boards[me], over = (u: Unit) => d.mate.some(q => q.x === u.x && q.y === u.y);
  if (kept && kept.n >= sent) for (const u of fieldOf(g)) if (over(u)) { let x = 0; while (g.units.some(q => !q.f && q.x === x)) x++; u.f = false; u.x = x; u.y = 0; clash.push(u); }
  return clash;
}
/** A game made again from what the room knows (this device lost its own): the Pokemon on the field and the shop's grade, a round's funds. */
export function duoAgain(s: DuoState, me: string): Auto {
  const g = duoGame(s, me), b = boardNow(s, me), t = s.after && s.phase === 'fight' ? s.after : s.team; if (!t || !s.plans[me]) return g;
  takePick(g, g.picks[0]!.opts.indexOf(s.plans[me]!)); if (b) { g.tier = b.tier; for (const u of b.units) { g.units.push({ u: u.key, id: u.id, up: u.up, n: u.up ? 3 : 1, f: true, x: u.x, y: u.y, d: u.d, items: u.items.map(h => ({ ...h })) }); g.uid = Math.max(g.uid, u.key + 1); } }
  g.promos = 1; g.duo!.on = true; g.funds = 0; if (t.round > 1) { g.round = t.round - 1; duoNext(g, t); } else { g.hp = g.duo!.hp = t.hp; g.hpMax = t.hpMax; } return g;
}

// ---------------- the room's rules ----------------
const int = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
/** A board sent by a player, if it could be one of this run's. */
export function cleanBoard(s: DuoState, x: unknown): Board | null {
  const b = x as Board, base = baseOf(s); try {
    if (!b || !int(b.r, 1, 13) || !int(b.n, 0, 1e9) || !int(b.tier, 1, 6) || !Array.isArray(b.units) || !Array.isArray(b.bench) || b.bench.length > 12 || !Array.isArray(b.rules) || b.rules.length > 12 || !b.rules.every(isCard) || !int(b.heal, 0, 40)) return null;
    const cap = (s.gone.length ? DUO_ALONE : DUO_FIELD) + 1; if (b.units.length > cap || !b.bench.every(id => isLine(id) && base.pool.includes(id))) return null;
    const units = b.units.map(u => { if (!int(u.key, 1, DUO_KEY - 1) || !isLine(u.id) || !base.pool.includes(u.id) || typeof u.up !== 'boolean' || !int(u.x, 0, 99) || !int(u.y, 0, 99) || !int(u.d, 0, 3) || !canStand(base.map, u.id, u.x, u.y) || !Array.isArray(u.items) || u.items.length > 2 || !u.items.every(h => isItem(h?.id))) throw 0; return { key: u.key, id: u.id, up: u.up, x: u.x, y: u.y, d: u.d, items: u.items.map(h => ({ id: h.id, ...(h.plus ? { plus: true } : {}) })) }; });
    if (units.length === cap && !units.some(u => u.items.some(h => itemOf(h.id).cap))) return null;
    if (new Set(units.map(u => u.key)).size !== units.length || new Set(units.map(u => u.y * 100 + u.x)).size !== units.length) return null;
    const add: Record<string, number> = {}; for (const [k, n] of Object.entries(b.add ?? {})) { if (!isBond(k) || !int(n, 0, STACK_MAX)) return null; add[k] = n; }
    return { r: b.r, n: b.n, tier: b.tier, units, bench: [...b.bench], add, heal: b.heal, rules: [...new Set(b.rules)] };
  } catch { return null; }
}
const still = (s: DuoState) => s.order.filter(p => !s.gone.includes(p)); // those the run waits for
const wait = (s: DuoState, now: number, secs: number) => { s.until = s.gone.length ? 0 : now + secs * 1000; };
function openPrep(s: DuoState, now: number, team: Team) { s.phase = 'prep'; s.team = team; s.after = s.res = null; s.ready = {}; s.seen = {}; wait(s, now, PREP_S); }
function fight(s: DuoState, now: number) {
  const g = teamOf(s); commence(g); const r = runFight(setupOf(g)); settle(g, r);
  s.phase = 'fight'; s.after = slim(g); s.res = { leaks: r.leaks, cost: r.cost, secs: r.secs, clean: r.clean, downs: r.downs }; s.seen = {}; wait(s, now, r.secs + NOTE_S);
}
/** Everything that goes on by itself: called after each message and by the clock. */
function flow(s: DuoState, now: number): boolean {
  const on = still(s), late = s.until > 0 && now > s.until;
  if (s.phase === 'plan' && (late || on.every(p => s.plans[p]))) { for (const p of s.order) s.plans[p] ??= 'wall'; const hp = Math.round(s.order.reduce((a, p) => a + startHp(s.plans[p]!, s.level), 0) / 2); openPrep(s, now, { round: 1, hp, hpMax: hp, stacks: {}, rules: [], held: 0, tp: 0, seen: [], over: false }); return true; }
  if (s.phase === 'prep' && (late || on.every(p => s.ready[p]))) { fight(s, now); return true; }
  if (s.phase === 'fight' && (late || on.every(p => s.seen[p]))) { const t = s.after!; if (t.over) { s.phase = 'end'; s.until = 0; } else openPrep(s, now, t); return true; }
  return false;
}
export function duoStep(st: DuoState, host: string, from: string, d: Msg, here: string[], now: number, rnd = Math.random): DuoState | null {
  const s = structuredClone(st), done = () => { flow(s, now); return s; }, live = playing(s);
  const out = (p: string) => { if (!s.players.includes(p)) return null; s.players = s.players.filter(q => q !== p); if (live && s.order.includes(p)) { s.gone = [...new Set([...s.gone, p])]; s.until = 0; } if (!s.players.length) return Object.assign(freshDuo(host, s.names[host] ?? host), { v: s.v }); return done(); };
  switch (d.t) {
    case 'ad-hello': {
      if (typeof d.name === 'string') s.names[from] = d.name.slice(0, 20); if (typeof d.top === 'number' && Number.isFinite(d.top)) s.tops[from] = Math.max(1, Math.min(LEVELS, Math.floor(d.top)));
      if (from === host && s.clock !== host) { s.clock = host; if (s.until) s.until = now + 1000 * (s.phase === 'plan' ? PLAN_S : s.phase === 'prep' ? PREP_S : (s.res?.secs ?? 0) + NOTE_S); } // another device's clock from here on
      if (!s.players.includes(from)) { if (live ? !s.order.includes(from) : s.players.length >= 2) return null; s.players.push(from); s.gone = s.gone.filter(p => p !== from); if (live && s.phase !== 'fight') wait(s, now, s.phase === 'plan' ? PLAN_S : PREP_S); }
      return s;
    }
    case 'ad-set': if (live || from !== host) return null; if (int(d.level, 1, Math.max(1, ...s.players.map(p => s.tops[p] ?? 1)))) s.level = d.level; if (typeof d.quick === 'boolean') s.quick = d.quick; return s;
    case 'ad-start': {
      if (live || from !== host || s.players.length !== 2 || !s.players.every(p => p === host || here.includes(p))) return null; const top = Math.max(1, ...s.players.map(p => s.tops[p] ?? 1));
      Object.assign(s, { phase: 'plan', level: Math.min(s.level, top), order: [host, s.players.find(p => p !== host)!], match: Math.floor(rnd() * 2 ** 40).toString(36), seed: 1 + Math.floor(rnd() * 2 ** 30), plans: {}, boards: {}, ready: {}, seen: {}, gone: [], team: null, after: null, res: null, clock: host } satisfies Partial<DuoState>); wait(s, now, PLAN_S); return s;
    }
    case 'ad-plan': if (s.phase !== 'plan' || d.m !== s.match || !s.order.includes(from) || s.plans[from] || !isPlan(d.id) || !baseOf(s).picks[0]!.opts.includes(d.id)) return null; s.plans[from] = d.id; return done();
    case 'ad-board': case 'ad-ready': {
      if (s.phase !== 'prep' || d.m !== s.match || !s.order.includes(from) || s.gone.includes(from)) return null;
      const b = d.board === undefined ? null : cleanBoard(s, d.board); if (d.board !== undefined && (!b || b.r !== s.team!.round)) return null;
      if (b && b.n >= (s.boards[from]?.n ?? -1)) { const o = boardNow(s, otherOf(s, from)); b.units = b.units.filter(u => !o?.units.some(q => q.x === u.x && q.y === u.y)); s.boards[from] = b; } // whoever stood there first stays
      if (d.t === 'ad-ready') { if (d.on) { s.ready[from] = true; if (s.until) s.until = Math.min(s.until, now + HURRY_S * 1000); } else delete s.ready[from]; }
      return done();
    }
    case 'ad-seen': if (s.phase !== 'fight' || d.m !== s.match || d.r !== s.team!.round || !s.order.includes(from)) return null; s.seen[from] = true; return done();
    case 'ad-bye': return out(from); case 'ad-gone': return from === host && typeof d.who === 'string' ? out(d.who) : null;
    default: return null;
  }
}
export function duoTick(st: DuoState, _here: string[], now: number): DuoState | null { if (!playing(st) || !(st.until > 0 && now > st.until)) return null; const s = structuredClone(st); return flow(s, now) ? s : null; }
export const validDuo = (x: unknown): x is DuoState => { const s = x as DuoState; return !!s && Array.isArray(s.players) && Array.isArray(s.order) && Array.isArray(s.gone) && [s.names, s.tops, s.plans, s.boards, s.ready, s.seen].every(o => !!o && typeof o === 'object') && ['lobby', 'plan', 'prep', 'fight', 'end'].includes(s.phase) && int(s.level, 1, LEVELS) && typeof s.seed === 'number' && typeof s.v === 'number' && (s.phase === 'lobby' || s.phase === 'plan' || !!s.team) && (s.phase !== 'fight' || (!!s.after && !!s.res)); };
