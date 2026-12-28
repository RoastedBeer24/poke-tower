// 포켓몬 오토배틀 (위수 협의 방식; 게임기 game 'auto'): one game, round by round. 준비 (funds, the shop with its 등급, bench and field,
// three of a kind = 승급, 도구, the 작전's own rule) → 전투 (the arena runs it by itself) → 정산 (HP lost by who got through, 축적,
// TP). No other trainers: waves and 우두머리 only. Everything is a pure function of the state and its seed (no UI, no clock), so a
// game can be kept, reloaded mid-fight and, later, shared by several players.
import type { Meta } from '../../types';
import { FOES, routeCells } from '../front';
import { TYPES } from '../../dex';
import { Rng } from '../../rng';
import { canStand, mapOf, MAP_IDS, runFight, type Dir, type FieldUnit, type Result, type Setup } from './arena';
import { awake, BONDS, bondOf, countBonds, isBond, LIVE_MARKS, STACK_MAX, stepOf as stepAt, TYPE_BONDS, type Steps } from './bonds';
import { cardRounds, CARDS, cardOf, growRate, isCard } from './cards';
import { isItem, ITEM_COPIES, ITEM_PRICE, itemNum, itemOf, ITEMS, type Held } from './items';
import { giftRounds, isPlan, planOf, plansFor, proShape, SWEEP_COST } from './plans';
import { COPIES, drawPool, isLine, lineOf, LINES, marksOf, playable, stepsFor, typesInPlay, typesOf, type Grade, type Mark } from './roster';
import { asRound, CREW, drawFoes, HIDDEN_ROUND, LEAK_CAP, roundKind, ROUNDS, roundsIn, waveOf, type FoeSet } from './waves';

export const FIELD = 8, BENCH = 10, BAG = 5, LEVELS = 10;
export const BUY = [0, 2, 3, 3, 3, 4, 4], SELL = 1, REROLL = 1, SLOTS = [0, 3, 4, 4, 5, 5, 5];
/** Funds of a round; what is left when the fight starts is gone. */
export const fundsOf = (round: number, quick?: boolean) => (quick ? 5 + 2 * round : Math.min(3 + round, 11));
/** A 빠른 판 has half the rounds, so the shop's next grade falls by this much a round, and 축적 grows this many times as fast. */
export const QUICK_FALL = 2, QUICK_GROW = 2;
/** The price of the next shop grade (from grade n to n + 1: index n - 1). It falls by one after every round and starts anew after a step. */
export const upCosts = (level: number, quick?: boolean) => (quick ? (level >= 7 ? [3, 5, 8, 9, 10] : level >= 4 ? [2, 3, 6, 7, 9] : [1, 2, 5, 6, 8]) : level >= 7 ? [5, 8, 11, 12, 13] : level >= 4 ? [2, 3, 6, 9, 11] : [1, 1, 5, 8, 10]);
/** Chance (%) of each Pokemon grade by shop grade. */
export const ODDS: number[][] = [[], [100, 0, 0, 0, 0, 0], [65, 35, 0, 0, 0, 0], [40, 35, 25, 0, 0, 0], [25, 30, 30, 15, 0, 0], [15, 22, 28, 25, 10, 0], [10, 15, 25, 27, 16, 7]];
/** The hidden round opens after round 12 with this much 축적 over all 타입 유대, two of them awake and HP 2 or more. */
export const HIDDEN_STACKS = 140, /** 협동: two players' 축적 come together */ HIDDEN_STACKS_DUO = 210;
export const hiddenNeed = (g: Auto) => (g.duo ? HIDDEN_STACKS_DUO : HIDDEN_STACKS);

export interface Unit { u: number; id: string; up: boolean; n: number; f: boolean; x: number; y: number; d: Dir; items: Held[] } // on the bench: x = its place
export interface Pick { kind: 'plan' | 'promo' | 'card' | 'gift'; opts: string[]; why?: string }
export interface Note { round: number; leaks: number; lost: number; clean: boolean; tp: number; gains: Record<string, number>; secs: number; best?: [string, number] }
/** 협동 (coop.ts): what this player's game knows of the other one, and where the round's shared numbers stood before anything either did in this 준비. */
export interface Duo { me: 0 | 1; plan: string; mate: FieldUnit[]; bench: string[]; alone?: true; on?: true; base: Record<string, number>; hp: number; add: Record<string, number>; heal: number }
export const /** each player's TP next to a game alone: two hold on longer, so a minute pays the same */ DUO_PAY = 0.85, DUO_FIELD = 5, DUO_ALONE = 7, /** the second player's Pokemon in a fight: their own number and this */ DUO_KEY = 100000;
export interface Auto {
  v: 3; /** 빠른 판: six rounds (waves.ts QUICK) */ quick?: true; seed: number; rng: number; level: number; map: string; types: string[]; /** the steps of this game's 타입 유대 (by how many kinds its pool has) */ at: Steps; foes: FoeSet; pool: string[];
  plan: string; planUsed?: boolean; planN: number; planRound: number;
  round: number; hp: number; hpMax: number; funds: number; next: number; tier: number; upCost: number;
  cards: Record<string, number>; tools: Record<string, number>;
  units: Unit[]; uid: number; bag: Held[];
  shop: (string | null)[]; lock: boolean[]; shopItem: string | null; itemLock: boolean; free: number; buys: number;
  stacks: Record<string, number>; rules: string[]; picks: Pick[]; seen: string[];
  busy?: boolean; over: boolean; won?: boolean; hidden?: boolean; hiddenWon?: boolean; held: number; tp: number; last?: Note; promos: number; duo?: Duo;
}
const rnd = (g: Auto) => { const r = new Rng(g.rng), x = r.next(); g.rng = r.state; return x; };
const pickOf = <T,>(g: Auto, a: T[]): T => a[Math.floor(rnd(g) * a.length)]!;
const sample = <T,>(g: Auto, a: T[], n: number): T[] => { const left = [...a], out: T[] = []; while (out.length < n && left.length) out.push(left.splice(Math.floor(rnd(g) * left.length), 1)[0]!); return out; };

/** A new game: its types, foes, 우두머리, road and pool are drawn; the 작전 is still to be chosen (`picks[0]`). */
export function newAuto(level: number, seed: number, quick?: boolean): Auto {
  const r = new Rng(seed >>> 0), all = playable(), types = r.shuffle([...all]).slice(0, typesInPlay(all.length)).sort((a, b) => TYPES.indexOf(a) - TYPES.indexOf(b));
  const foes = drawFoes(r), map = r.pick(MAP_IDS), pool = drawPool(types, r), at: Steps = Object.fromEntries(types.map(t => [t, stepsFor(pool.filter(id => typesOf(id).includes(t)).length)]));
  const g: Auto = {
    v: 3, seed: seed >>> 0, rng: r.state, level: Math.max(1, Math.min(LEVELS, Math.round(level))), map, types, at, foes, pool, plan: '', planN: 0, planRound: 0,
    round: 1, hp: 0, hpMax: 0, funds: 0, next: 0, tier: 1, upCost: 0, cards: Object.fromEntries(pool.map(id => [id, COPIES[lineOf(id).grade]!])), tools: Object.fromEntries(ITEMS.map(i => [i.id, ITEM_COPIES[i.tier]!])),
    units: [], uid: 1, bag: [], shop: [], lock: [], shopItem: null, itemLock: false, free: 0, buys: 0, stacks: {}, rules: [], picks: [{ kind: 'plan', opts: plansFor(types) }], seen: [], over: false, held: 0, tp: 0, promos: 0, ...(quick ? { quick: true as const } : {}),
  };
  return g;
}
export const startHp = (plan: string, level: number) => planOf(plan).hp - (level >= 10 ? 6 : level >= 9 ? 3 : 0);

// ---------------- reading the state ----------------
export const fieldOf = (g: Auto) => g.units.filter(u => u.f);
export const benchOf = (g: Auto) => g.units.filter(u => !u.f);
export const fieldCap = (g: Auto) => (g.duo ? (g.duo.alone ? DUO_ALONE : DUO_FIELD) : FIELD) + (fieldOf(g).some(u => u.items.some(h => itemOf(h.id).cap)) ? 1 : 0);
export const countsOf = (g: Auto) => countBonds([...g.units.map(u => ({ id: u.id, up: u.up, field: u.f })), ...(g.duo ? [...g.duo.mate.map(u => ({ id: u.id, up: u.up, field: true })), ...g.duo.bench.map(id => ({ id, up: false, field: false }))] : [])], g.types, g.at);
export const bondsOf = (g: Auto) => awake(countsOf(g), g.stacks, g.at);
/** The step a bond has reached in this game for a count. */
export const stepIn = (g: Auto, id: string, n: number) => stepAt(id, n, g.at);
/** The step a bond is at now. */
export const stepNow = (g: Auto, id: string) => stepAt(id, countsOf(g)[id] ?? 0, g.at);
export const stackSum = (g: Auto) => g.types.reduce((a, t) => a + (g.stacks[t] ?? 0), 0);
/** How many rounds this game has (without the hidden one), and the ordinary game's round the present one is like. */
export const roundsOf = (g: Auto) => roundsIn(g.quick);
export const likeRound = (g: Auto) => asRound(g.round, g.quick);
export const lanesOf = (g: Auto) => mapOf(g.map).routes.length;
/** Cells of the field's longest road. */
export const walkOf = (g: Auto) => Math.max(...mapOf(g.map).routes.map(r => routeCells(r).length));
export const waveNow = (g: Auto) => waveOf(g.seed, g.round, g.foes, lanesOf(g), g.level, g.rules, walkOf(g), g.quick, g.duo && (g.duo.alone ? CREW.alone : CREW.two));
export const upCostBase = (g: Auto) => upCosts(g.level, g.quick)[g.tier - 1] ?? 0;
/** What a Pokemon costs now (a 전문가 of the "first one for 1" kind pays 1 for the round's first of its type). */
export const priceOf = (g: Auto, id: string) => (proShape(g.plan) === 'c' && !g.planRound && typesOf(id).includes(planOf(g.plan).type!) ? 1 : BUY[lineOf(id).grade]!);
const addStack = (g: Auto, id: string, n: number) => { if (n <= 0 || !isBond(id)) return 0; const k = bondOf(id).kind === 'type' ? growRate(g.rules, id) * ([g.plan, g.duo?.plan ?? ''].some(p => planOf(p)?.type === id) && stepNow(g, id) >= 2 ? 2 : 1) : 1, add = Math.round(n * k * (g.quick ? QUICK_GROW : 1)); g.stacks[id] = Math.min(STACK_MAX, (g.stacks[id] ?? 0) + add); return add; };

// ---------------- the shop ----------------
function drawMon(g: Auto, grade: number): string | null {
  for (let gr = grade; gr >= 1; gr--) { const c = g.pool.filter(id => lineOf(id).grade === gr && g.cards[id]! > 0); if (c.length) { let r = rnd(g) * c.reduce((a, id) => a + g.cards[id]!, 0); for (const id of c) if ((r -= g.cards[id]!) < 0) return id; return c[c.length - 1]!; } }
  return null;
}
function drawGrade(g: Auto): number { const o = ODDS[g.tier]!; let r = rnd(g) * 100, c = 0; while (c < 5 && r >= o[c]!) r -= o[c++]!; return c + 1; }
function drawItem(g: Auto, tier = g.tier): string | null {
  const c = ITEMS.filter(i => i.tier <= tier && g.tools[i.id]! > 0); if (!c.length) return null;
  const w = c.map(i => (i.tier === tier ? 4 : i.tier === tier - 1 ? 3 : 1.5)); let r = rnd(g) * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < c.length; i++) if ((r -= w[i]!) < 0) return c[i]!.id; return c[c.length - 1]!.id;
}
/** New wares in every place that isn't locked (and in places a higher grade opened). */
export function rollShop(g: Auto, all = false) {
  const n = SLOTS[g.tier]!;
  for (let i = 0; i < n; i++) if (all || !g.lock[i] || g.shop[i] === undefined) g.shop[i] = drawMon(g, drawGrade(g));
  g.shop.length = n; g.lock.length = n; for (let i = 0; i < n; i++) g.lock[i] = !!g.lock[i] && g.shop[i] !== null;
  if (all || !g.itemLock || !g.shopItem) { g.shopItem = drawItem(g); if (!g.shopItem) g.itemLock = false; }
}
const benchFree = (g: Auto) => { for (let x = 0; x < BENCH; x++) if (!g.units.some(u => !u.f && u.x === x)) return x; return -1; };
function addUnit(g: Auto, id: string, n = 1): Unit | null {
  const x = benchFree(g); if (x < 0) return null;
  const u: Unit = { u: g.uid++, id, up: false, n, f: false, x, y: 0, d: 0, items: [] }; g.units.push(u); return u;
}
/** Three of a kind (not yet promoted) become one promoted Pokemon, and a free Pokemon of the next shop grade is owed. Returns who was promoted. */
export function merge(g: Auto): Unit[] {
  const done: Unit[] = [];
  for (;;) {
    const u = g.units.find(u => !u.up && g.units.filter(o => o.id === u.id && !o.up).length >= 3); if (!u) break;
    const same = g.units.filter(o => o.id === u.id && !o.up).sort((a, b) => Number(b.f) - Number(a.f) || b.items.length - a.items.length || a.u - b.u).slice(0, 3), [keep, ...used] = same as [Unit, Unit, Unit];
    for (const o of used) for (const h of o.items) { if (keep.items.length < 2) keep.items.push(h); else g.bag.push(h); }
    keep.up = true; keep.n = same.reduce((a, o) => a + o.n, 0); g.units = g.units.filter(o => !used.includes(o)); g.promos++; done.push(keep);
    const grade = Math.min(6, g.tier + 1), opts = sample(g, g.pool.filter(id => lineOf(id).grade === grade && g.cards[id]! > 0), 3);
    for (let gr = grade - 1; opts.length < 3 && gr >= 1; gr--) opts.push(...sample(g, g.pool.filter(id => lineOf(id).grade === gr && g.cards[id]! > 0 && !opts.includes(id)), 3 - opts.length));
    if (opts.length) g.picks.push({ kind: 'promo', opts, why: keep.id });
    fuse(g);
  }
  return done;
}
/** Two of the same basic item in one place (the item bench, or one Pokemon) become one 강화 도구. */
export function fuse(g: Auto) {
  for (const at of [g.bag, ...g.units.map(u => u.items)]) for (;;) {
    const a = at.find(h => !h.plus && !itemOf(h.id).use && at.some(o => o !== h && !o.plus && o.id === h.id)); if (!a) break;
    at.splice(at.findIndex(o => o !== a && !o.plus && o.id === a.id), 1); a.plus = true; if (stepNow(g, 'Steel')) addStack(g, 'Steel', 4);
  }
}
export type Why = 'funds' | 'full' | 'pick' | 'no' | 'busy' | 'cap' | 'empty' | 'used' | 'up' | 'mate';
const idle = (g: Auto): Why | null => (g.over ? 'no' : g.busy ? 'busy' : null);
export function buy(g: Auto, i: number): Unit | Why {
  const w = idle(g); if (w) return w; if (g.picks.length) return 'pick';
  const id = g.shop[i]; if (!id) return 'no';
  const cost = priceOf(g, id); if (g.funds < cost) return 'funds';
  const pair = g.units.filter(u => u.id === id && !u.up).length >= 2;
  if (benchFree(g) < 0 && !pair) return 'full';
  g.funds -= cost; g.shop[i] = null; g.lock[i] = false; g.cards[id] = Math.max(0, g.cards[id]! - 1); g.buys++;
  const own = planOf(g.plan).type; if (own && typesOf(id).includes(own)) { if (proShape(g.plan) === 'a' && g.planRound < 3) { g.planRound++; g.next++; } else if (proShape(g.plan) === 'c') g.planRound = 1; }
  if (g.buys % 10 === 0 && stepNow(g, 'pickup')) g.funds += bondOf('pickup').v[0];
  let u = addUnit(g, id); if (!u) { u = { u: g.uid++, id, up: false, n: 1, f: false, x: 99, y: 0, d: 0, items: [] }; g.units.push(u); } // the third of a kind with a full bench: gone into the merge at once
  const up = merge(g); return up.find(x => x.id === id) ?? u;
}
export function buyItem(g: Auto): Held | Why {
  const w = idle(g); if (w) return w; if (!g.shopItem) return 'no';
  const cost = ITEM_PRICE[itemOf(g.shopItem).tier]!; if (g.funds < cost) return 'funds'; if (g.bag.length >= BAG) return 'full';
  g.funds -= cost; const h: Held = { id: g.shopItem }; g.tools[h.id] = Math.max(0, g.tools[h.id]! - 1); g.shopItem = null; g.itemLock = false; g.bag.push(h);
  if (stepNow(g, 'Steel')) addStack(g, 'Steel', 4);
  fuse(g); return h;
}
export function sell(g: Auto, u: Unit): true | Why {
  const w = idle(g); if (w) return w; if (!g.units.includes(u)) return 'no';
  g.funds += SELL; g.cards[u.id] = (g.cards[u.id] ?? 0) + u.n; g.bag.push(...u.items); g.units = g.units.filter(x => x !== u); fuse(g); return true;
}
export function reroll(g: Auto): true | Why {
  const w = idle(g); if (w) return w; if (g.picks.length) return 'pick';
  if (g.free > 0) g.free--; else { if (g.funds < REROLL) return 'funds'; g.funds -= REROLL; if (stepNow(g, 'luck') && rnd(g) * 100 < bondOf('luck').v[0] + bondOf('luck').v[1] * (g.stacks.luck ?? 0)) g.free++; }
  rollShop(g); return true;
}
/** Lock or free a place (-1 = the item place); locked wares stay through refreshes and rounds. */
export function toggleLock(g: Auto, i: number) { if (g.over || g.busy) return; if (i < 0) { if (g.shopItem) g.itemLock = !g.itemLock; } else if (g.shop[i]) g.lock[i] = !g.lock[i]; }
export function upgrade(g: Auto): true | Why {
  const w = idle(g); if (w) return w; if (g.tier >= 6) return 'no'; if (g.funds < g.upCost) return 'funds';
  g.funds -= g.upCost; g.tier++; g.upCost = upCostBase(g); rollShop(g); return true;
}

// ---------------- field and bench ----------------
/** Put a Pokemon on a field cell (whoever stands there changes places with it, or goes to the bench if it can't stand where this one stood). */
export function place(g: Auto, u: Unit, x: number, y: number, d?: Dir): true | Why {
  const w = idle(g); if (w) return w; if (!canStand(g.map, u.id, x, y)) return 'no'; if (g.duo?.mate.some(m => m.x === x && m.y === y)) return 'mate';
  const o = g.units.find(q => q !== u && q.f && q.x === x && q.y === y);
  if (!u.f && !o && fieldOf(g).length >= fieldCap(g)) return 'cap';
  if (o) { if (u.f && canStand(g.map, o.id, u.x, u.y)) { o.x = u.x; o.y = u.y; } else { const slot = u.f ? benchFree(g) : u.x; if (slot < 0) return 'full'; o.f = false; o.x = slot; o.y = 0; } }
  u.f = true; u.x = x; u.y = y; if (d !== undefined) u.d = d; return true;
}
/** Back to the bench (a place may be named: whoever sits there comes onto the field cell left, if it can stand there). */
export function toBench(g: Auto, u: Unit, slot = -1): true | Why {
  const w = idle(g); if (w) return w;
  const o = slot >= 0 ? g.units.find(q => q !== u && !q.f && q.x === slot) : undefined;
  if (o) { if (u.f && !canStand(g.map, o.id, u.x, u.y)) return 'no'; o.f = u.f; [o.x, o.y, o.d] = [u.x, u.y, u.f ? u.d : o.d]; u.f = false; u.x = slot; u.y = 0; return true; }
  if (!u.f) { if (slot >= 0 && slot < BENCH) u.x = slot; return true; }
  const x = slot >= 0 && slot < BENCH ? slot : benchFree(g); if (x < 0) return 'full';
  u.f = false; u.x = x; u.y = 0; return true;
}
export function face(g: Auto, u: Unit, d: Dir) { if (!g.over && !g.busy) u.d = d; }

// ---------------- items ----------------
function promote(g: Auto, u: Unit) { u.up = true; g.promos++; }
/** Hand an item from the item bench to a Pokemon. */
export function equip(g: Auto, i: number, u: Unit): true | Why {
  const w = idle(g); if (w) return w; const h = g.bag[i]; if (!h) return 'no';
  if (itemOf(h.id).use === 'promote') { if (u.up) return 'up'; g.bag.splice(i, 1); promote(g, u); return true; }
  const same = !h.plus && u.items.some(o => o.id === h.id && !o.plus); // the same basic one: they become one, whatever it holds
  if (u.items.length >= 2 && !same) return 'full';
  g.bag.splice(i, 1); u.items.push(h); fuse(g); return true;
}
export function unequip(g: Auto, u: Unit, i: number): true | Why { const w = idle(g); if (w) return w; if (!u.items[i]) return 'no'; if (g.bag.length >= BAG) return 'full'; g.bag.push(u.items.splice(i, 1)[0]!); return true; }
/** Hand a held item straight on to another Pokemon (the item bench may be full; a basic one the other holds too becomes one 강화 도구). */
export function handOver(g: Auto, from: Unit, i: number, to: Unit): true | Why {
  const w = idle(g); if (w) return w; const h = from.items[i]; if (!h || from === to || !g.units.includes(from) || !g.units.includes(to)) return 'no';
  if (to.items.length >= 2 && !(!h.plus && to.items.some(o => o.id === h.id && !o.plus))) return 'full';
  from.items.splice(i, 1); to.items.push(h); fuse(g); return true;
}
/** Throw an item away (from the item bench: `u` null). Some items do something when thrown. Returns what it did. */
export function toss(g: Auto, u: Unit | null, i: number): string | Why {
  const w = idle(g); if (w) return w; const from = u ? u.items : g.bag, h = from[i]; if (!h) return 'no';
  from.splice(i, 1); const n = itemNum(h);
  if (h.id === 'nugget') { g.funds += n; return `자금 +${n}`; }
  if (h.id === 'amuletcoin') { g.next += n; return `다음 라운드 자금 +${n}`; }
  if (h.id === 'blankplate' && u) { const ts = typesOf(u.id).filter(t => g.types.includes(t)); for (const t of ts) g.stacks[t] = Math.min(STACK_MAX, (g.stacks[t] ?? 0) + n); return ts.length ? `축적 +${n}` : ''; }
  return '';
}

// ---------------- 작전 ----------------
export const planCost = (g: Auto) => (g.plan === 'sweep' ? SWEEP_COST(likeRound(g)) : proShape(g.plan) === 'b' ? 1 + g.planN : 0);
/** Can the 작전's own rule be used now? (null = yes) */
export function planBlock(g: Auto): Why | null {
  const p = planOf(g.plan); if (!p || p.kind === 'on') return 'no';
  const w = idle(g); if (w) return w; if (g.picks.length) return 'pick';
  if (p.once && g.planUsed) return 'used'; if (g.funds < planCost(g)) return 'funds';
  if (g.plan === 'sweep' && !g.shop.some(Boolean)) return 'empty';
  return null;
}
/** Use the 작전 (`u` = the Pokemon chosen, for the ones that need one). Returns the Pokemon got or changed. */
export function usePlan(g: Auto, u?: Unit): Unit[] | Why {
  const b = planBlock(g); if (b) return b;
  if (g.plan === 'fast') { if (!u || u.up) return 'up'; promote(g, u); g.planUsed = true; return [u]; }
  if (g.plan === 'twin') { if (!u) return 'no'; const c = addUnit(g, u.id); if (!c) return 'full'; c.up = u.up; c.items = u.items.map(h => ({ ...h })); g.cards[u.id] = Math.max(0, (g.cards[u.id] ?? 0) - 1); g.planUsed = true; merge(g); fuse(g); return [c]; }
  if (g.plan === 'sweep') {
    const got: Unit[] = []; if (benchFree(g) < 0) return 'full'; g.funds -= planCost(g);
    g.shop.forEach((id, i) => { if (!id) return; const c = addUnit(g, id); if (!c) return; g.cards[id] = Math.max(0, g.cards[id]! - 1); g.shop[i] = null; g.lock[i] = false; got.push(c); });
    merge(g); return got.filter(x => g.units.includes(x));
  }
  if (proShape(g.plan) === 'b') {
    const t = planOf(g.plan).type!, all = g.pool.filter(id => g.cards[id]! > 0 && typesOf(id).includes(t)), top = Math.max(g.tier, Math.min(...all.map(id => lineOf(id).grade))), c = all.filter(id => lineOf(id).grade <= top); if (!c.length) return 'empty'; if (benchFree(g) < 0) return 'full';
    g.funds -= planCost(g); g.planN++; const id = pickOf(g, c), n = addUnit(g, id)!; g.cards[id]!--; merge(g); return [g.units.includes(n) ? n : g.units.find(x => x.id === id)!];
  }
  return 'no';
}

// ---------------- choices owed ----------------
function begin(g: Auto, plan: string) {
  g.plan = plan; g.hp = g.hpMax = startHp(plan, g.level); g.funds = fundsOf(1, g.quick); g.upCost = upCostBase(g); rollShop(g, true);
}
function topType(g: Auto): string { const c = countsOf(g); return [...g.types].sort((a, b) => (c[b] ?? 0) - (c[a] ?? 0) || (g.stacks[b] ?? 0) - (g.stacks[a] ?? 0) || g.types.indexOf(a) - g.types.indexOf(b))[0]!; }
function cardOpts(g: Auto): string[] {
  const ok = CARDS.filter(c => !g.rules.includes(c.id) && (!c.needs || c.needs.filter(t => g.types.includes(t)).length >= 2) && (c.id !== 'sale' || g.tier < 6) && (c.id !== 'rest' || g.hp < g.hpMax));
  const plain = ok.filter(c => !c.rule), rule = ok.filter(c => c.rule);
  return [...sample(g, plain, 2), ...sample(g, rule, 1)].map(c => c.id);
}
/** Take one of the options of the first choice owed. Returns the Pokemon got (if any), or why not. */
export function takePick(g: Auto, i: number): Unit | true | Why {
  const p = g.picks[0]; if (!p || g.over || g.busy) return 'no'; const id = p.opts[i]; if (id === undefined) return 'no';
  if (p.kind === 'plan') { if (!isPlan(id)) return 'no'; g.picks.shift(); begin(g, id); return true; }
  if (p.kind === 'card') { g.picks.shift(); applyCard(g, id); return true; }
  const pair = g.units.filter(u => u.id === id && !u.up).length >= 2; if (benchFree(g) < 0 && !pair) return 'full';
  g.picks.shift(); g.cards[id] = Math.max(0, (g.cards[id] ?? 0) - 1);
  let u = addUnit(g, id); if (!u) { u = { u: g.uid++, id, up: false, n: 1, f: false, x: 99, y: 0, d: 0, items: [] }; g.units.push(u); }
  const up = merge(g); return up.find(x => x.id === id) ?? u;
}
function applyCard(g: Auto, id: string) {
  const c = cardOf(id); if (c.rule) { g.rules.push(id); return; }
  if (id === 'coins') g.funds += 4; else if (id === 'rolls') g.free += 4; else if (id === 'sale') g.upCost = Math.max(0, g.upCost - 3); else if (id === 'rest') g.hp = Math.min(g.hpMax, g.hp + 4);
  else if (id === 'study') { for (const b of Object.keys(bondsOf(g))) g.stacks[b] = Math.min(STACK_MAX, (g.stacks[b] ?? 0) + 6); }
  else if (id === 'tool') { const it = drawItem(g); if (it) { g.tools[it]!--; g.bag.push({ id: it }); fuse(g); } }
  else if (id === 'friend') giftOf(g, topType(g), Math.min(6, g.tier + 1), '새 동료');
}
/** A free choice of three Pokemon of a type, up to a grade. */
function giftOf(g: Auto, type: string, grade: number, why: string) {
  const c = g.pool.filter(id => lineOf(id).grade <= grade && g.cards[id]! > 0 && typesOf(id).includes(type)).sort((a, b) => lineOf(b).grade - lineOf(a).grade).slice(0, 6), opts = sample(g, c, 3);
  if (opts.length) g.picks.push({ kind: 'gift', opts, why });
}

// ---------------- the fight ----------------
/** Why the fight can't start yet (null = it can). */
export function fightBlock(g: Auto): Why | null { const w = idle(g); if (w) return w; if (g.picks.length) return 'pick'; if (!fieldOf(g).length) return 'empty'; if (fieldOf(g).length > fieldCap(g)) return 'cap'; return null; }
/** What the arena is handed for this round's fight. */
export function setupOf(g: Auto): Setup {
  return { seed: g.seed, map: g.map, wave: waveNow(g), units: fieldOf(g).map(u => ({ key: u.u, id: u.id, up: u.up, x: u.x, y: u.y, d: u.d, items: u.items, ...(g.duo ? { plan: u.u >= DUO_KEY ? g.duo.plan : g.plan } : {}) })), bonds: bondsOf(g), plan: g.plan, rules: g.rules };
}
/** The end of 준비: what is counted when the round starts (곁 유대, 서포터, 마음의물방울), then the funds are gone. After this a reload sees the same fight. */
export function beginFight(g: Auto): true | Why {
  const b = fightBlock(g); if (b) return b; commence(g); return true;
}
/** What starting a fight does, without asking whether it may start. */
export function commence(g: Auto) {
  const on = bondsOf(g), two = 2 * (g.quick ? QUICK_GROW : 1);
  for (const id of Object.keys(on)) { if (!g.seen.includes(`${id}:${on[id]!.step}`)) g.seen.push(`${id}:${on[id]!.step}`); if (on[id]!.step === 2 && !g.seen.includes(`${id}:1`)) g.seen.push(`${id}:1`); }
  for (const id of Object.keys(on)) if (bondOf(id).kind !== 'type') g.stacks[id] = Math.min(STACK_MAX, (g.stacks[id] ?? 0) + two);
  if (on.supporter) for (const id of Object.keys(on)) g.stacks[id] = Math.min(STACK_MAX, (g.stacks[id] ?? 0) + two);
  for (const u of fieldOf(g)) for (const h of u.items) if (h.id === 'souldew') for (const t of typesOf(u.id)) if (g.types.includes(t)) addStack(g, t, itemNum(h));
  g.funds = g.plan === 'save' ? g.funds + (g.funds >= 5 ? 1 : 0) : 0;
  g.busy = true;
}
/** The ONE call that fights a round: the state in, what happened out. (Behind it: arena.ts.) */
export const fightRound = (g: Auto): Result => runFight(setupOf(g));

/** What each awake 타입 유대 gains from a fight (bonds.ts says the same in words). */
export function gainsOf(g: Auto, s: Setup, r: Result, alive: boolean): Record<string, number> {
  const out: Record<string, number> = {}, on = s.bonds, of = (key: number) => s.units.find(u => u.key === key), is = (key: number, t: string) => { const u = of(key); return !!u && typesOf(u.id).includes(t); }, cap = (n: number, c = 12) => Math.min(c, Math.floor(n));
  const boss = s.wave.kind === 'boss', n = Object.keys(on).length, sum = (o: Record<number, number>, t?: string) => Object.entries(o).reduce((a, [k, c]) => a + (!t || is(+k, t) ? c : 0), 0);
  const rule: Record<string, () => number> = {
    Normal: () => (alive ? cap(n, 10) : 0), Fire: () => cap(r.kills.filter(k => is(k.by, 'Fire')).length), Water: () => cap(r.downs.reduce((a, k) => a + (of(k) ? lineOf(of(k)!.id).grade : 0), 0)),
    Electric: () => cap(sum(r.casts, 'Electric'), 10), Grass: () => cap(2 * r.standing.filter(k => is(k, 'Grass')).length), Ice: () => cap(r.kills.filter(k => k.slowed).length),
    Fighting: () => (r.clean ? 6 : 2), Poison: () => cap(r.kills.filter(k => k.ailed).length), Ground: () => cap(sum(r.blocks, 'Ground')), Flying: () => cap(2 * r.kills.filter(k => k.fly).length),
    Psychic: () => cap(sum(r.big), 10), Bug: () => cap(r.kills.length / 2), Rock: () => cap(sum(r.hits, 'Rock') / 8), Ghost: () => cap(r.kills.filter(k => is(k.by, 'Ghost')).length),
    Dragon: () => (alive ? (boss ? 8 : 3) : 0), Dark: () => cap(r.kills.filter(k => k.crit).length * 2), Fairy: () => cap(r.healed * 2),
  };
  for (const t of TYPE_BONDS) if (on[t] && rule[t]) { const got = addStack(g, t, rule[t]!()); if (got) out[t] = got; }
  return out;
}
/** TP: every round lived through, more without a leak, more for elites and 우두머리; the level raises all of it. */
export const PAY = { round: 70, clean: 30, elite: 60, boss6: 250, boss12: 700, hidden: 900, hp: 12 };
/** 빠른 판: it must not pay more a minute than the ordinary game (docs/auto-balance.md). */
export const QUICK_PAY = { round: 55, clean: 25, elite: 50, boss: 420, hp: 8 };
export const payMult = (level: number) => 1 + 0.25 * (level - 1);
export function roundPay(g: Auto, round: number, clean: boolean): number {
  const k = roundKind(round, g.quick), n = g.quick ? QUICK_PAY.round + (clean ? QUICK_PAY.clean : 0) + (k === 'elite' ? QUICK_PAY.elite : k === 'boss' ? QUICK_PAY.boss : 0) : PAY.round + (clean ? PAY.clean : 0) + (k === 'elite' ? PAY.elite : 0) + (round === 6 ? PAY.boss6 : round === ROUNDS ? PAY.boss12 : round === HIDDEN_ROUND ? PAY.hidden : 0);
  return Math.round(n * payMult(g.level) * (g.duo ? DUO_PAY : 1) * (g.rules.includes('horde') ? 1.2 : 1));
}
export const hiddenOpen = (g: Auto) => !g.quick && g.hp >= 2 && stackSum(g) >= hiddenNeed(g) && g.types.filter(t => stepNow(g, t)).length >= 2;
/** 정산: HP, 축적, TP, then the next round's 준비 (or the end of the game). */
export function settle(g: Auto, r: Result): Note {
  const s = setupOf(g), round = g.round, boss = roundKind(round, g.quick) === 'boss', last = roundsOf(g);
  const lost = boss ? r.cost : Math.min(LEAK_CAP, r.cost); g.hp = Math.max(0, g.hp - lost); delete g.busy;
  const alive = g.hp > 0, note: Note = { round, leaks: r.leaks, lost, clean: r.clean, tp: 0, gains: {}, secs: r.secs };
  const top = Object.entries(r.dealt).sort((a, b) => b[1] - a[1])[0]; if (top) { const u = g.units.find(x => x.u === +top[0]); if (u) note.best = [u.up ? lineOf(u.id).top : u.id, Math.round(top[1])]; }
  if (alive || round === HIDDEN_ROUND) note.gains = gainsOf(g, s, r, alive);
  if (alive) { note.tp = roundPay(g, round, r.clean); g.tp += note.tp; g.held = Math.max(g.held, Math.min(round, last)); }
  g.last = note;
  if (round === HIDDEN_ROUND) { g.hiddenWon = alive; return finish(g, true); }
  if (!alive) return finish(g, false);
  if (round === last) { if (hiddenOpen(g)) { g.hidden = true; nextRound(g, r.clean); return note; } return finish(g, true); }
  nextRound(g, r.clean); return note;
}
function finish(g: Auto, won: boolean): Note { g.over = true; g.won = won; g.picks = []; if (won) g.tp += Math.round(g.hp * (g.quick ? QUICK_PAY : PAY).hp * payMult(g.level) * (g.duo ? DUO_PAY : 1)); return g.last!; }
function nextRound(g: Auto, clean: boolean) { g.round++; prepRound(g, clean); }
/** A round's 준비 opens (`clean` = nobody got through in the one before): funds, the shop, a card, the boxes. */
export function prepRound(g: Auto, clean: boolean) {
  g.funds = fundsOf(g.round, g.quick) + g.next + (g.plan === 'save' ? g.funds : 0) + (g.rules.includes('storm') && clean ? 1 : 0); g.next = 0; g.planRound = 0;
  g.upCost = Math.max(0, g.upCost - (g.quick ? QUICK_FALL : 1)); rollShop(g);
  if (cardRounds(g.quick).includes(g.round)) { const opts = cardOpts(g); if (opts.length) g.picks.push({ kind: 'card', opts }); }
  if (g.plan === 'crate' && giftRounds(g.quick).includes(g.round)) giftOf(g, topType(g), Math.min(6, g.tier + 1), '보급 상자');
}
/** Give up: the game ends as lost with what was earned. */
export function giveUp(g: Auto) { if (g.over) return; delete g.busy; finish(g, false); }
export const autoPay = (g: Auto) => g.tp;

// ---------------- records and the kept game ----------------
export interface Tally { best?: Record<string, number>; clears?: Record<string, number>; plays?: number }
/** One more game in a tally: the best round by level, the clears. */
export function noteTally(t: Tally, lv: string, held: number, won: boolean) { t.best = { ...t.best, [lv]: Math.max(t.best?.[lv] ?? 0, held) }; t.plays = (t.plays ?? 0) + 1; if (won) t.clears = { ...t.clears, [lv]: (t.clears?.[lv] ?? 0) + 1 }; }
export interface AutoSave { best?: Record<string, number>; clears?: Record<string, number>; plans?: Record<string, number>; dex?: string[]; hidden?: number; plays?: number; top?: number; /** 빠른 판, kept apart: it opens no level */ quick?: Tally; /** 협동 (a 빠른 판's level is q<level>) */ duo?: Tally; /** the old game's (dropped by compactSave) */ wins?: Record<string, number> }
/** Levels open to play: one past the highest cleared. */
export const levelsOpen = (meta: Meta) => Math.min(LEVELS, (meta.auto?.top ?? 0) + 1);
export function noteAuto(meta: Meta, g: Auto) {
  const s = (meta.auto ??= {}), lv = String(g.level); s.dex = [...new Set([...(s.dex ?? []), ...g.seen])];
  if (g.duo) return noteTally((s.duo ??= {}), (g.quick ? 'q' : '') + lv, g.held, !!g.won); if (g.quick) return noteTally((s.quick ??= {}), lv, g.held, !!g.won);
  s.best = { ...s.best, [lv]: Math.max(s.best?.[lv] ?? 0, g.held) }; s.plays = (s.plays ?? 0) + 1;
  if (g.won) { s.clears = { ...s.clears, [lv]: (s.clears?.[lv] ?? 0) + 1 }; s.plans = { ...s.plans, [g.plan]: (s.plans?.[g.plan] ?? 0) + 1 }; s.top = Math.max(s.top ?? 0, g.level); }
  if (g.hiddenWon) s.hidden = (s.hidden ?? 0) + 1;
}
/** Every 유대 step there is to wake (the 유대 도감). */
export const DEX_ALL = BONDS.filter(b => b.kind !== 'mark' || LIVE_MARKS.includes(b.id as Mark)).flatMap(b => b.at.map((_, i) => `${b.id}:${i + 1}`));
const okHeld = (h: Held) => !!h && isItem(h.id);
/** A game kept on this device, if it still fits the rules (an old game, or anything broken, is dropped). */
export function cleanAuto(x: unknown): Auto | null {
  const g = x as Auto; try {
    if (!g || g.v !== 3 || g.over || !Number.isInteger(g.level) || g.level < 1 || g.level > LEVELS || !Number.isInteger(g.round) || g.round < 1 || g.round > (g.quick ? roundsIn(true) : HIDDEN_ROUND) || (g.quick !== undefined && g.quick !== true) || typeof g.rng !== 'number' || typeof g.seed !== 'number') return null;
    if (!MAP_IDS.includes(g.map) || !Array.isArray(g.types) || !g.types.length || !g.types.every(t => TYPES.includes(t) && Array.isArray(g.at?.[t])) || !FOES_OK(g.foes)) return null;
    if (!g.pool.every(isLine) || !Array.isArray(g.units) || !Array.isArray(g.bag) || !g.bag.every(okHeld) || !g.rules.every(isCard) || !Array.isArray(g.picks)) return null;
    if (g.plan ? !isPlan(g.plan) : g.picks[0]?.kind !== 'plan') return null;
    for (const u of g.units) if (!isLine(u.id) || !g.pool.includes(u.id) || !u.items.every(okHeld) || u.items.length > 2 || (u.f && !canStand(g.map, u.id, u.x, u.y)) || ![0, 1, 2, 3].includes(u.d)) return null;
    if (new Set(g.units.filter(u => u.f).map(u => u.y * 100 + u.x)).size !== g.units.filter(u => u.f).length || fieldOf(g).length > FIELD + 1) return null;
    if (!g.shop.every(s => s === null || isLine(s)) || (g.shopItem !== null && !isItem(g.shopItem)) || g.tier < 1 || g.tier > 6 || !(g.hp >= 0) || !(g.funds >= 0)) return null;
    for (const p of g.picks) if (!Array.isArray(p.opts) || !p.opts.every(o => (p.kind === 'plan' ? isPlan(o) : p.kind === 'card' ? isCard(o) : isLine(o)))) return null;
    for (const k of Object.keys(g.stacks)) if (!isBond(k) || !(g.stacks[k]! >= 0)) return null;
    return g;
  } catch { return null; }
}
const FOES_OK = (f: FoeSet) => !!f && [f.packs, f.elites, f.bosses].every(l => Array.isArray(l) && l.length > 0 && l.every(sp => !!FOES[sp]));
export { LINES, marksOf };
export type { Grade };
