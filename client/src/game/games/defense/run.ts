// 타워 디펜스: a run. 분대와 난이도를 고르고, 영입권으로 포켓몬을 들이고(몬스터볼), 세 층의 갈림길을 골라 가며 작전을 막는다. 작전을 이기면 지휘 경험치(→ 지휘 레벨: 몬스터볼, 편성 상한),
// 코인, 보상 하나(셋 중에서)를 얻고, 승급도 몬스터볼로 한다. 목숨은 판 전체에 하나: 놓친 적만큼 깎이고 0이면 끝. 2층 끝에 중간 우두머리, 3층 끝에 최종 우두머리(그 판의 결말),
// 쐐기돌이 있으면 숨은 층. Everything gained is gone at the end; what stays is in records.ts. Pure and seeded: the same choices give the same run. The battle itself is game/games/front.
import { koItem, koSpecies, species } from '../../dex';
import { MONS, POS, POS_KO, RECRUITS, SUBS, addTally, cleanTally, rowAt, type BattleCfg, type K, type Member, type Mon, type Pos, type Result, type Tally } from '../front';
import { DIFF_TEXT, ENDINGS, EVENT, EVENTS, FINAL_BOSSES, HIDDEN_BOSS, MAX_DIFF, MID_BOSSES, SQUADS, TWISTS, foeK, type Choice, type Get, type Ticket } from './data';
import { BOSS_MAP, TD_MAP_LIST, TD_MAPS } from './maps';
import { RELICS, RELIC_LIST, addFx, relicFx, spent, type Fx } from './relics';
import { wavesOf } from './waves';

export type Kind = 'battle' | 'elite' | 'boss' | 'event' | 'rest' | 'shop' | 'gift' | 'trade';
export const KIND_KO: Record<Kind, string> = { battle: '작전', elite: '긴급 작전', boss: '우두머리', event: '우연한 만남', rest: '쉼터', shop: '상인', gift: '선물', trade: '맞바꾸기' };
export interface Node { id: number; col: number; row: number; kind: Kind; to: number[]; map?: string; boss?: string; ev?: string; seed: number }
export interface TdMember { mon: string; e: 0 | 1 | 2; /** left out of the 편성 */ out?: boolean; auto3?: boolean }
export type Offer = { k: 'relic'; id: string } | { k: 'ticket'; t: Ticket } | { k: 'balls'; n: number } | { k: 'coins'; n: number } | { k: 'life'; n: number };
export interface Ware { o: Offer; price: number; sold?: boolean }
export type Stage =
  | { k: 'map' } | { k: 'battle' } | { k: 'reward'; picks: Offer[][]; notes: string[]; tp: number } | { k: 'event'; said?: string[] } | { k: 'shop'; wares: Ware[]; balls: number }
  | { k: 'rest' } | { k: 'gift'; offers: Offer[] } | { k: 'trade'; offers: string[] } | { k: 'over'; win: boolean; end: string };
export interface Run {
  v: 1; seed: number; rng: number; squad: string; diff: number; /** 1-4 */ floor: number; nodes: Node[]; /** the node last finished (-1 = at the floor's start) and the one being done */ at: number; cur: number; nid: number; twist: string;
  lives: number; maxLives: number; coins: number; balls: number; lv: number; exp: number; /** coins left with the 상인 */ bank: number; team: TdMember[]; relics: string[]; tickets: Ticket[]; offer: { t: Ticket; cands: string[]; free: string | null; /** laid out anew already */ re?: number } | null;
  stage: Stage; /** the 소장품 that can turn up (open when the run began) */ pool: string[]; mid: string; final: string; /** 우연한 만남 met */ evs: string[];
  stats: { won: number; elite: number; boss: string[]; kills: number; leaked: number; t: number; tp: number; relics: number; recruits: number };
  /** who did how much: in the last 작전 (with how long it took), and over the whole run */ last?: { t: number; win: boolean; team: Tally[] }; tally?: Tally[];
}
export const START = { lives: 6, coins: 8, balls: 6, /** 배치 코스트 a 작전 begins with (it fills 1 a second) */ cost: 20 }, MAX_LV = 10, LV_BALLS = [0, 0, 3, 3, 4, 4, 4, 5, 5, 5, 6], BALL_COIN = 3, /** 몬스터볼 to lay a 영입권's candidates out anew (once a 영입권) */ REDRAW = 1, /** 몬스터볼 the 상인 has */ SHOP_BALLS = 4, BANK_MAX = 12, FLOORS = 3;
export const lvNeed = (lv: number) => 30 + 10 * lv;
/** 지휘 경험치 a battle gives, by floor. */
export const EXP = { battle: [0, 40, 60, 80, 90], elite: [0, 60, 85, 110, 120], boss: [0, 0, 110, 150, 200] }, COINS = { battle: [0, 3, 3, 4, 4], elite: [0, 5, 5, 6, 6], boss: [0, 0, 8, 10, 12] };
/** TP a battle won pays (x1 + 0.06 a 난이도). */
export const PAY = { battle: 180, elite: 320, mid: 720, final: 1200, hidden: 1650 };
const BALL_COST = [0, 2, 4, 6], PRICE = [0, 4, 7, 11, 6];

const rnd = (r: Run) => { let t = (r.rng = (r.rng + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pickOf = <V,>(r: Run, l: readonly V[]): V => l[Math.floor(rnd(r) * l.length)]!;
function weighted<V>(r: Run, l: readonly V[], w: (v: V) => number): V | null { let sum = 0; for (const v of l) sum += w(v); if (sum <= 0) return null; let q = rnd(r) * sum; for (const v of l) { q -= w(v); if (q <= 0) return v; } return l[l.length - 1] ?? null; }
const squadDef = (r: Run) => SQUADS.find(s => s.id === r.squad) ?? SQUADS[0]!, twistDef = (r: Run) => TWISTS.find(t => t.id === r.twist) ?? TWISTS[0]!;
export const nodeOf = (r: Run, id = r.cur) => r.nodes.find(n => n.id === id);
/** Everything in force: the 소장품 (묶음 included), the 분대, the floor's 이변. */
export function fxOf(r: Run): Fx { const f = relicFx(r.relics); addFx(f, squadDef(r).fx); addFx(f, twistDef(r).fx); return f; }
function now(r: Run, fx: Fx) { // what is got at once
  if (fx.maxLives) r.maxLives = Math.max(1, r.maxLives + fx.maxLives); if (fx.lives) r.lives += fx.lives; r.lives = Math.max(1, Math.min(r.lives, r.maxLives));
  if (fx.coins) r.coins = Math.max(0, r.coins + fx.coins); if (fx.balls) r.balls = Math.max(0, r.balls + fx.balls); if (fx.exp) addExp(r, fx.exp, true);
}
export function gainRelic(r: Run, id: string) { if (!RELICS[id] || r.relics.includes(id)) return; r.relics.push(id); r.stats.relics++; now(r, RELICS[id]!.fx); }
/** 지휘 경험치: levels bring 몬스터볼 and room in the 편성. Returns the levels gained. */
export function addExp(r: Run, n: number, plain = false): number {
  let up = 0; r.exp += plain ? n : Math.round(n * (1 + (fxOf(r).expK ?? 0)) * (r.diff >= 7 ? 0.85 : 1));
  while (r.lv < MAX_LV && r.exp >= lvNeed(r.lv)) { r.exp -= lvNeed(r.lv); r.lv++; r.balls += LV_BALLS[r.lv]!; up++; } if (r.lv >= MAX_LV) r.exp = 0; return up;
}
export const capOf = (r: Run) => Math.max(3, Math.min(12, 6 + Math.floor((r.lv - 1) / 2) + (fxOf(r).cap ?? 0)));
export const limitOf = (r: Run) => Math.max(3, 6 + (r.lv >= 4 ? 1 : 0) + (r.lv >= 8 ? 1 : 0) + (fxOf(r).limit ?? 0));
/** Who goes into the next battle: those not left out, as many as the 편성 holds. */
export const squadOf = (r: Run) => r.team.filter(m => !m.out).slice(0, capOf(r));
export function setOut(r: Run, i: number, out: boolean): boolean { const m = r.team[i]; if (!m || r.stage.k === 'battle') return false; if (!out && r.team.filter(q => !q.out).length >= capOf(r)) return false; if (out) m.out = true; else delete m.out; return true; }
const lineOf = (id: string) => MONS[id]!.stages[0], owns = (r: Run, row: Mon) => r.team.some(m => lineOf(m.mon) === row.stages[0]);
const posOf = (row: Mon): Pos => SUBS[row.sub]!.pos;
/** The Pokemon of each 포지션 that comes along for no balls at all. */
export const RESERVE: Record<Pos, string> = Object.fromEntries(POS.map(p => [p, (RECRUITS.find(m => posOf(m) === p && m.rare === 0) ?? [...RECRUITS].filter(m => posOf(m) === p).sort((a, b) => a.rare - b.rare)[0]!).id])) as Record<Pos, string>;

// ---------------- 영입 · 승급 ----------------
export function ballCost(r: Run, id: string, high = false): number { return Math.max(0, BALL_COST[MONS[id]!.rare]! - (high ? 1 : 0) - (fxOf(r).ballCut ?? 0)); }
/** Lays out the candidates of the first waiting 영입권 (kept, so that looking again shows the same). */
export function drawOffer(r: Run, not: string[] = []) {
  if (r.offer || !r.tickets.length) return; const t = r.tickets[0]!, fits = (m: Mon) => (t.pos === 'any' || posOf(m) === t.pos) && !owns(r, m), all = RECRUITS.filter(fits);
  let pool = t.high ? all.filter(m => m.rare >= 2) : all; if (pool.length < 3) pool = all; if (pool.filter(m => !not.includes(m.id)).length >= 3) pool = pool.filter(m => !not.includes(m.id)); const cands: string[] = [];
  for (let i = 0; i < 3; i++) { const m = weighted(r, pool.filter(q => !cands.includes(q.id)), q => (t.high ? [0, 0.5, 3, 2] : [2, 5, 3, 1.2])[q.rare]!); if (m) cands.push(m.id); }
  const spare = t.pos === 'any' ? POS.map(p => RESERVE[p]).filter(id => !owns(r, MONS[id]!) && !cands.includes(id)) : [RESERVE[t.pos]].filter(id => !owns(r, MONS[id]!) && !cands.includes(id)), free = spare.length ? pickOf(r, spare) : null;
  if (free) cands.push(free); r.offer = { t, cands, free };
}
export const offerCost = (r: Run, k: number) => (r.offer && r.offer.cands[k] ? (r.offer.cands[k] === r.offer.free ? 0 : ballCost(r, r.offer.cands[k]!, r.offer.t.high)) : -1);
/** Takes candidate `k` of the 영입권 on the table (-1 = none of them: a ball back). */
export function recruit(r: Run, k: number): boolean {
  if (!r.offer || r.stage.k === 'battle') return false;
  if (k >= 0) { const id = r.offer.cands[k], cost = offerCost(r, k); if (!id || cost > r.balls) return false; r.balls -= cost; const m: TdMember = { mon: id, e: 0 }; if (r.team.filter(q => !q.out).length >= capOf(r)) m.out = true; r.team.push(m); r.stats.recruits++; }
  else r.balls += 1;
  r.tickets.shift(); r.offer = null; drawOffer(r); return true;
}
/** Lays the candidates of the 영입권 on the table out anew for `REDRAW` 몬스터볼: once a 영입권, and the one that comes along for nothing stays who it is. */
export function redraw(r: Run): boolean { const o = r.offer; if (!o || o.re || r.stage.k === 'battle' || r.balls < REDRAW) return false; r.balls -= REDRAW; const was = o.cands.filter(id => id !== o.free); r.offer = null; drawOffer(r, was); if (r.offer) (r.offer as NonNullable<Run['offer']>).re = 1; return true; }
/** Balls a 승급 costs (-1 = it cannot go further). Choosing which way a parting line goes costs two more. */
export function promoCost(r: Run, i: number, pick?: string): number { const m = r.team[i]; if (!m || m.e >= 2) return -1; const row = MONS[m.mon]!; return Math.max(1, row.rare + 2 + m.e + (pick && row.branch && m.e === 1 ? 2 : 0) - (fxOf(r).promoCut ?? 0)); }
export function promote(r: Run, i: number, pick?: string, free = false): boolean {
  const m = r.team[i], cost = promoCost(r, i, pick); if (!m || cost < 0 || r.stage.k === 'battle' || (!free && cost > r.balls)) return false; if (!free) r.balls -= cost;
  m.e = (m.e + 1) as 1 | 2; if (m.e === 2) m.mon = rowAt(m.mon, 2, rnd(r), pick); return true;
}
/** Up or down the list (the first ones are who goes when the 편성 is full). */
export function moveMember(r: Run, i: number, d: -1 | 1): boolean { const j = i + d; if (r.stage.k === 'battle' || !r.team[i] || !r.team[j]) return false; [r.team[i], r.team[j]] = [r.team[j]!, r.team[i]!]; return true; }

// ---------------- 층과 갈림길 ----------------
function makeFloor(r: Run) {
  const f = r.floor, cols = f > FLOORS ? 2 : 4, nodes: Node[] = [], at: Node[][] = [], maps = TD_MAP_LIST.filter(m => m.floor === Math.min(f, FLOORS)).map(m => m.id);
  const W: Partial<Record<Kind, number>>[] = f > FLOORS ? [{ battle: 2, elite: 2 }, { rest: 3, shop: 2 }] : [{ battle: 6, ...(f > 1 ? { event: 2 } : {}) }, { battle: 4, event: 3, gift: 1, elite: f > 1 ? 2 : 1 }, { battle: 3, elite: 2, event: 2, trade: 1.4, shop: 2 }, { rest: 3, shop: 3, event: 2, battle: 2, gift: 1 }];
  for (let c = 0; c < cols; c++) { const n = 2 + (rnd(r) < 0.55 ? 1 : 0), col: Node[] = [];
    for (let i = 0; i < n; i++) { const w = W[c]!, ks = (Object.keys(w) as Kind[]).filter(k => (k !== 'gift' && k !== 'trade' && k !== 'rest') || !col.some(q => q.kind === k)); let kind = weighted(r, ks, k => w[k]!) ?? 'battle';
      if (c === 2 && kind === 'battle' && r.diff >= 6) kind = 'elite'; col.push({ id: r.nid++, col: c, row: i, kind, to: [], seed: Math.floor(rnd(r) * 0x7fffffff) }); }
    at.push(col); nodes.push(...col); }
  if (f <= FLOORS) { const late = [...at[2]!, ...at[3]!]; if (!late.some(n => n.kind === 'shop')) pickOf(r, at[3]!).kind = 'shop'; if (f > 1 && !at[3]!.some(n => n.kind === 'rest')) (at[3]!.find(n => n.kind !== 'shop') ?? at[3]![0]!).kind = 'rest'; }
  const last: Node = { id: r.nid++, col: cols, row: 0, kind: f === 1 ? 'elite' : 'boss', to: [], seed: Math.floor(rnd(r) * 0x7fffffff) }; at.push([last]); nodes.push(last);
  for (let c = 0; c < cols; c++) { const a = at[c]!, b = at[c + 1]!;
    for (const [i, n] of a.entries()) { const u = a.length > 1 ? i / (a.length - 1) : 0.5; for (const [j, m] of b.entries()) { const v = b.length > 1 ? j / (b.length - 1) : 0.5; if (b.length === 1 || Math.abs(u - v) <= 0.5 || (a.length === 2 && b.length === 2 && rnd(r) < 0.4)) n.to.push(m.id); } if (!n.to.length) n.to.push(b[Math.min(b.length - 1, i)]!.id); }
    for (const m of b) if (!a.some(n => n.to.includes(m.id))) a[Math.min(a.length - 1, m.row)]!.to.push(m.id); }
  for (const n of nodes) {
    if (n.kind === 'boss') { n.boss = f === 2 ? r.mid : f === 3 ? r.final : HIDDEN_BOSS; n.map = f === 2 ? BOSS_MAP.mid : f === 3 ? BOSS_MAP.final : BOSS_MAP.hidden; }
    else if (n.kind === 'battle' || n.kind === 'elite') n.map = pickOf(r, maps);
    else if (n.kind === 'event') { const l = EVENTS.filter(e => !r.evs.includes(e.id) && !nodes.some(q => q.ev === e.id) && (!e.floors || (f >= e.floors[0] && f <= e.floors[1])) && (e.id !== 'guest' || !r.relics.includes('oddkeystone'))); n.ev = (l.length ? pickOf(r, l) : EVENTS[0]!).id; }
  }
  r.nodes = nodes; r.at = -1; r.cur = -1; const tw = TWISTS.filter(t => t.id !== 'calm'); r.twist = f === 1 && r.diff < 5 ? 'calm' : pickOf(r, tw).id; r.stage = { k: 'map' };
}
/** The nodes that can be gone to now. */
export function nextNodes(r: Run): number[] { if (r.stage.k !== 'map' || r.tickets.length) return []; return r.at < 0 ? r.nodes.filter(n => n.col === 0).map(n => n.id) : nodeOf(r, r.at)?.to ?? []; }
export function enter(r: Run, id: number): boolean {
  if (!nextNodes(r).includes(id)) return false; const n = nodeOf(r, id)!; r.cur = id;
  if (n.kind === 'battle' || n.kind === 'elite' || n.kind === 'boss') { if (!squadOf(r).length) { r.cur = -1; return false; } r.stage = { k: 'battle' }; }
  else if (n.kind === 'event') { r.stage = { k: 'event' }; if (n.ev) r.evs.push(n.ev); }
  else if (n.kind === 'shop') { r.bank = Math.floor(r.bank * 1.5); r.stage = { k: 'shop', wares: rollShop(r), balls: SHOP_BALLS }; }
  else if (n.kind === 'rest') r.stage = { k: 'rest' };
  else if (n.kind === 'gift') r.stage = { k: 'gift', offers: drawRelics(r, 3, [5, 4, 1.5]).map(id2 => ({ k: 'relic', id: id2 })) };
  else r.stage = { k: 'trade', offers: drawRelics(r, 3, [3, 4, 2]) };
  return true;
}
/** The node is done: on along the floor, to the next floor, or to the end. */
export function goOn(r: Run) {
  if (r.stage.k === 'over' || r.stage.k === 'battle' || r.stage.k === 'map') return; const n = nodeOf(r); r.at = r.cur; r.cur = -1;
  if (n && !n.to.length) { // the floor's last
    if (r.floor < FLOORS || (r.floor === FLOORS && r.relics.includes('oddkeystone'))) { r.floor++; makeFloor(r); }
    else r.stage = { k: 'over', win: true, end: r.floor > FLOORS ? HIDDEN_BOSS : r.final };
  } else r.stage = { k: 'map' };
}

// ---------------- 작전 ----------------
/** The numbers one of the team fights with besides its own. */
export function memberK(r: Run, m: TdMember, fx = fxOf(r)): K {
  const row = MONS[m.mon]!, k: K = {}, add = (s?: K) => { if (s) for (const [a, v] of Object.entries(s)) k[a] = (k[a] ?? 0) + v; };
  add(fx.all); add(fx.pos?.[posOf(row)]); add(m.e >= 2 ? fx.top : fx.low); for (const t of species(row.stages[m.e]!).types) add(fx.type?.[t]); return k;
}
export const bonusChance = (r: Run) => Math.min(0.9, 0.2 + (fxOf(r).bonus ?? 0));
const hasBonus = (r: Run, n: Node) => n.kind !== 'boss' && ((n.seed * 16807) % 1000) / 1000 < bonusChance(r);
/** The battle of the node being done. A reload plays it again from its start with the lives left (they are written as they are lost: `leak`). */
export function battleCfg(r: Run): BattleCfg | null {
  const n = nodeOf(r); if (!n?.map || r.stage.k !== 'battle') return null; const fx = fxOf(r), tw = twistDef(r), map = TD_MAPS[n.map]!, fk = foeK(r.diff), kind = n.kind as 'battle' | 'elite' | 'boss';
  const team: Member[] = squadOf(r).map(m => ({ mon: m.mon, e: m.e, k: memberK(r, m, fx), auto3: m.auto3 ?? true }));
  const waves = wavesOf({ seed: n.seed, floor: r.floor, col: n.col, kind, map, boss: n.boss, more: (tw.more ?? 0) + (kind === 'elite' && r.diff >= 2 ? 0.15 : 0), fly: !!tw.fly, bonus: hasBonus(r, n), leak: r.diff >= 10 ? 1 : 0, bossHp: r.diff >= 9 ? 1.2 : 1 });
  return { map, seed: n.seed, team, waves, cost0: Math.max(0, START.cost + (fx.cost0 ?? 0)), costRate: 1 + (fx.rate ?? 0), limit: limitOf(r), lives: r.lives,
    foe: { hp: fk * (1 + (fx.foe?.hp ?? 0)), atk: fk * (1 + (fx.foe?.atk ?? 0)), def: 1 + (fx.foe?.def ?? 0), spd: 1 + (fx.foe?.spd ?? 0) },
    rules: { ...(fx.rules?.rangeCut ? { rangeCut: 1 } : {}), redeploy: Math.max(0.3, 1 + (fx.rules?.redeploy ?? 0)), refund: 1 + (fx.rules?.refund ?? 0) } };
}
/** A foe got through: the lives are written at once. */
export function leak(r: Run, lives: number) { if (r.stage.k === 'battle') r.lives = Math.max(0, Math.min(r.lives, lives)); }
export function payOf(r: Run, n: Node): number { const base = n.kind === 'boss' ? (r.floor === 2 ? PAY.mid : r.floor === 3 ? PAY.final : PAY.hidden) : n.kind === 'elite' ? PAY.elite : PAY.battle; return Math.round((base * (1 + 0.06 * r.diff)) / 10) * 10; }
/** Relics to offer: `n` different ones not held, by tier share [흔함, 드묾, 귀함] (대가 ones turn up among the 드묾). */
export function drawRelics(r: Run, n: number, w: [number, number, number], skip: string[] = []): string[] {
  const out: string[] = [], share = (id: string) => { const t = RELICS[id]!.tier; return t === 4 ? w[1] * 0.5 : w[t - 1]!; };
  for (let i = 0; i < n; i++) { const id = weighted(r, r.pool.filter(q => !r.relics.includes(q) && !out.includes(q) && !skip.includes(q)), share); if (id) out.push(id); } return out;
}
/** The 포지션 an 영입권 is for: those the team is short of, and first of all somebody who reaches what flies. */
const wantPos = (r: Run): Pos => { const have = new Map<Pos, number>(); for (const m of r.team) have.set(posOf(MONS[m.mon]!), (have.get(posOf(MONS[m.mon]!)) ?? 0) + 1); const air = r.team.some(m => SUBS[MONS[m.mon]!.sub]!.air); return weighted(r, POS, p => ((!air && (p === 'sniper' || p === 'caster') ? 8 : 1)) / (1 + (have.get(p) ?? 0) * 2)) ?? 'guard'; };
const relicW = (f: number): [number, number, number] => (f <= 1 ? [6, 3, 0.4] : f === 2 ? [5, 4, 1] : [3.5, 4.5, 2]);
/** The battle is over. Returns the TP it pays (the screen pays it). */
export function endBattle(r: Run, res: Pick<Result, 'win' | 'lives' | 'kills' | 'leaked' | 'prizes' | 't'> & { team?: Tally[] }): number {
  const n = nodeOf(r); if (r.stage.k !== 'battle' || !n) return 0; r.lives = Math.max(0, Math.min(r.lives, res.lives)); r.stats.kills += res.kills; r.stats.leaked += res.leaked; r.stats.t += res.t;
  if (res.team) { r.last = { t: Math.floor(res.t), win: res.win, team: res.team }; r.tally = addTally(r.tally ?? [], res.team, (a, b) => lineOf(a.mon) === lineOf(b.mon)); }
  if (!res.win || r.lives <= 0) { r.stage = { k: 'over', win: false, end: 'fall' }; return 0; }
  const fx = fxOf(r), tw = twistDef(r), kind = n.kind as 'battle' | 'elite' | 'boss', f = Math.min(4, r.floor), notes: string[] = [], picks: Offer[][] = [], extra = fx.pick ?? 0, tp = payOf(r, n);
  r.stats.won++; r.stats.tp += tp; if (kind === 'elite') r.stats.elite++; if (kind === 'boss' && n.boss) r.stats.boss.push(n.boss);
  const coins = Math.round((COINS[kind][f]! + (tw.bonus ?? 0) + (res.leaked ? 0 : 1 + (fx.clean ?? 0))) * (1 + (fx.coinK ?? 0))); r.coins += coins; notes.push(`코인 +${coins}${res.leaked ? '' : ' (아무도 놓치지 않음)'}`);
  const lv = r.lv, up = addExp(r, EXP[kind][f]!); if (up) notes.push(`지휘 레벨 ${lv} → ${r.lv}: 몬스터볼 +${LV_BALLS.slice(lv + 1, r.lv + 1).reduce((a, b) => a + b, 0)}${capOf(r) > 6 + Math.floor((lv - 1) / 2) + (fx.cap ?? 0) ? ', 편성 상한 +1' : ''}`);
  if (res.prizes > 0) { const id = drawRelics(r, 1, [5, 4, 1])[0]; if (id) { gainRelic(r, id); notes.push(`난입 포켓몬이 떨어뜨린 소장품: ${koItem(id)}`); } }
  if (kind === 'boss' && fx.mend && r.lives < r.maxLives) { r.lives = Math.min(r.maxLives, r.lives + fx.mend); notes.push(`목숨 +${fx.mend}`); }
  if (kind === 'battle') { const rel = drawRelics(r, 1 + extra, relicW(f)), o: Offer[] = [{ k: 'ticket', t: { pos: wantPos(r) } }, rnd(r) < 0.5 ? { k: 'ticket', t: { pos: 'any' } } : { k: 'balls', n: 2 }, ...rel.map(id => ({ k: 'relic', id }) as Offer)]; if (!rel.length) o.push({ k: 'coins', n: 4 }); picks.push(o); }
  else { const w: [number, number, number] = kind === 'boss' ? [0, 5, 3] : relicW(f + 1), rel = drawRelics(r, 3 + extra, w); picks.push(rel.length ? rel.map(id => ({ k: 'relic', id }) as Offer) : [{ k: 'coins', n: 6 }]);
    picks.push(kind === 'boss' ? [{ k: 'ticket', t: { pos: 'any', high: true } }, { k: 'balls', n: 4 }, { k: 'life', n: 1 }] : [{ k: 'ticket', t: { pos: wantPos(r) } }, { k: 'ticket', t: { pos: 'any' } }, { k: 'balls', n: 2 }]); }
  r.stage = { k: 'reward', picks, notes, tp }; return tp;
}
function give(r: Run, o: Offer) { if (o.k === 'relic') gainRelic(r, o.id); else if (o.k === 'ticket') { r.tickets.push(o.t); drawOffer(r); } else if (o.k === 'balls') r.balls += o.n; else if (o.k === 'coins') r.coins += o.n; else r.lives = Math.min(r.maxLives, r.lives + o.n); }
/** Takes option `k` of reward `pi` (-1 = none of them: a coin). When every reward is settled the run goes on. */
export function take(r: Run, pi: number, k: number): boolean {
  if (r.stage.k !== 'reward') return false; const p = r.stage.picks[pi]; if (!p?.length) return false; if (k >= 0) { const o = p[k]; if (!o) return false; give(r, o); } else r.coins += 1;
  r.stage.picks[pi] = []; if (r.stage.picks.every(q => !q.length)) goOn(r); return true;
}

// ---------------- 우연한 만남 ----------------
const tradeable = (r: Run) => r.relics.filter(id => !RELICS[id]?.key);
export function canChoose(r: Run, c: Choice): boolean {
  const g = c.get ?? {}; if ((g.coins ?? 0) < 0 && r.coins < -g.coins!) return false; if ((g.balls ?? 0) < 0 && r.balls < -g.balls!) return false; if ((g.lives ?? 0) < 0 && r.lives <= -g.lives!) return false; if ((g.maxLives ?? 0) < 0 && r.maxLives <= 2) return false;
  if ((c.need?.relics ?? 0) > tradeable(r).length || (g.lose && !tradeable(r).length)) return false; if (g.promote && !r.team.some(m => m.e < 2)) return false; return true;
}
/** Applies what a choice gives; the lines say what happened. */
export function applyGet(r: Run, g: Get): string[] {
  const out: string[] = [], num = (v: number | undefined, ko: string) => { if (v) out.push(`${ko} ${v > 0 ? '+' : ''}${v}`); }; let lost = 0;
  if (g.lose) { const id = pickOf(r, tradeable(r)); if (id) { r.relics = r.relics.filter(q => q !== id); lost = RELICS[id]!.tier; out.push(`잃음: ${koItem(id)}`); } }
  if (g.maxLives) { r.maxLives = Math.max(1, r.maxLives + g.maxLives); num(g.maxLives, '목숨 최대치'); } if (g.lives) { r.lives += g.lives; num(g.lives, '목숨'); } r.lives = Math.max(1, Math.min(r.lives, r.maxLives));
  if (g.coins) { r.coins = Math.max(0, r.coins + g.coins); num(g.coins, '코인'); } if (g.balls) { r.balls = Math.max(0, r.balls + g.balls); num(g.balls, '몬스터볼'); }
  if (g.exp) { const lv = r.lv; addExp(r, g.exp); num(g.exp, '지휘 경험치'); if (r.lv > lv) out.push(`지휘 레벨 ${lv} → ${r.lv}`); }
  const tier = g.up && lost ? Math.min(3, (lost === 4 ? 2 : lost) + 1) : g.relic;
  if (g.id) { gainRelic(r, g.id); out.push(`얻음: ${koItem(g.id)}`); } else if (tier !== undefined) { const w: [number, number, number] = tier === 0 ? [5, 4, 1.5] : [tier === 1 ? 1 : 0, tier === 2 ? 1 : 0, tier === 3 ? 1 : 0], id = drawRelics(r, 1, w)[0] ?? drawRelics(r, 1, [1, 1, 1])[0]; if (id) { gainRelic(r, id); out.push(`얻음: ${koItem(id)}`); } else { r.coins += 4; out.push('코인 +4'); } }
  if (g.ticket) { r.tickets.push(g.ticket); drawOffer(r); out.push(`${g.ticket.high ? '고급 ' : ''}${g.ticket.pos === 'any' ? '' : POS_KO[g.ticket.pos] + ' '}영입권`); }
  if (g.promote) { const l = r.team.map((m, i) => [m, i] as const).filter(([m]) => m.e < 2), q = l.length ? pickOf(r, l) : null; if (q) { const was = q[0].mon; const stage = MONS[was]!.stages[q[0].e]!; const on = r.stage; r.stage = { k: 'map' }; promote(r, q[1], undefined, true); r.stage = on; out.push(`승급 ${q[0].e}: ${koSpecies(stage)} → ${koSpecies(MONS[q[0].mon]!.stages[q[0].e]!)}`); } }
  if (g.final && FINAL_BOSSES.includes(g.final)) { r.final = g.final; for (const n of r.nodes) if (n.kind === 'boss' && r.floor === FLOORS) n.boss = g.final; out.push(`3층 끝에서 기다리는 것: ${koSpecies(g.final)}`); }
  return out;
}
export function choose(r: Run, k: number): boolean {
  const n = nodeOf(r), e = n?.ev ? EVENT[n.ev] : null, c = e?.choices[k]; if (r.stage.k !== 'event' || r.stage.said || !c || !canChoose(r, c)) return false; const said: string[] = [];
  const lines = c.get ? applyGet(r, c.get) : []; if (c.roll) { let q = rnd(r), hit = c.roll[c.roll.length - 1]!; for (const x of c.roll) { q -= x[0]; if (q <= 0) { hit = x; break; } } said.push(hit[2]); lines.push(...applyGet(r, hit[1])); } else if (c.say) said.push(c.say);
  r.stage.said = [...said, ...lines]; return true;
}

// ---------------- 상인 · 쉼터 · 선물 · 맞바꾸기 ----------------
export const priceK = (r: Run) => Math.max(0.3, 1 + (fxOf(r).shopK ?? 0)) * (r.diff >= 4 ? 1.25 : 1);
function rollShop(r: Run): Ware[] {
  const k = priceK(r), price = (n: number) => Math.max(1, Math.round(n * k)), rel = drawRelics(r, 3, relicW(r.floor)), wares: Ware[] = rel.map(id => ({ o: { k: 'relic', id }, price: price(PRICE[RELICS[id]!.tier]!) }));
  wares.push({ o: { k: 'ticket', t: { pos: wantPos(r) } }, price: price(3) }); const high = rnd(r) < 0.4; wares.push({ o: { k: 'ticket', t: high ? { pos: 'any', high } : { pos: 'any' } }, price: price(high ? 6 : 4) }); return wares;
}
export const ballPrice = (r: Run) => Math.max(1, Math.ceil(BALL_COIN * priceK(r)));
export function buy(r: Run, k: number): boolean { if (r.stage.k !== 'shop') return false; const w = r.stage.wares[k]; if (!w || w.sold || w.price > r.coins) return false; r.coins -= w.price; w.sold = true; give(r, w.o); return true; }
export function buyBalls(r: Run, n: number): boolean { if (r.stage.k !== 'shop' || n < 1 || n > r.stage.balls || n * ballPrice(r) > r.coins || !Number.isInteger(n)) return false; r.coins -= n * ballPrice(r); r.balls += n; r.stage.balls -= n; return true; }
/** Coins left with the 상인 come back half as many again at the next one (lost with the run). */
export function deposit(r: Run, n: number): boolean { if (r.stage.k !== 'shop' || n < 1 || !Number.isInteger(n) || n > r.coins || r.bank + n > BANK_MAX) return false; r.coins -= n; r.bank += n; return true; }
export function withdraw(r: Run): boolean { if (r.stage.k !== 'shop' || !r.bank) return false; r.coins += r.bank; r.bank = 0; return true; }
export const REST = { lives: 2, balls: 3 };
export function rest(r: Run, how: 'heal' | 'train' | 'balls', i = -1): boolean {
  if (r.stage.k !== 'rest') return false;
  if (how === 'heal') { if (r.lives >= r.maxLives) return false; r.lives = Math.min(r.maxLives, r.lives + REST.lives); } else if (how === 'balls') r.balls += REST.balls;
  else { const on = r.stage; r.stage = { k: 'map' }; const ok = promote(r, i, undefined, true); r.stage = on; if (!ok) return false; }
  goOn(r); return true;
}
export function takeGift(r: Run, k: number): boolean { if (r.stage.k !== 'gift') return false; const o = r.stage.offers[k]; if (!o) return false; give(r, o); goOn(r); return true; }
/** Which of one's own can be handed on in a 맞바꾸기. */
export const canTrade = (r: Run) => r.relics.filter(id => RELICS[id] && !spent(RELICS[id]!));
export function trade(r: Run, giveId: string, k: number): boolean { if (r.stage.k !== 'trade' || !canTrade(r).includes(giveId)) return false; const id = r.stage.offers[k]; if (!id) return false; r.relics = r.relics.filter(q => q !== giveId); gainRelic(r, id); goOn(r); return true; }

// ---------------- a new run, and a saved one read back ----------------
export interface Opened { squads: string[]; relics: string[]; diff: number }
export function newRun(seed: number, squad: string, diff: number, open: Opened): Run {
  const sq = SQUADS.find(s => s.id === squad && open.squads.includes(s.id)) ?? SQUADS[0]!, d = Math.max(0, Math.min(MAX_DIFF, open.diff, Math.floor(diff)));
  const r: Run = { v: 1, seed: seed >>> 0, rng: seed >>> 0, squad: sq.id, diff: d, floor: 1, nodes: [], at: -1, cur: -1, nid: 1, twist: 'calm', lives: START.lives - (d >= 3 ? 1 : 0) - (d >= 8 ? 1 : 0), maxLives: START.lives - (d >= 3 ? 1 : 0) - (d >= 8 ? 1 : 0),
    coins: START.coins, balls: START.balls - (d >= 1 ? 1 : 0), lv: 1, exp: 0, bank: 0, team: [], relics: [], tickets: sq.tickets.map(t => ({ ...t })), offer: null, stage: { k: 'map' }, pool: RELIC_LIST.filter(x => !x.key && open.relics.includes(x.id)).map(x => x.id), mid: '', final: '', evs: [],
    stats: { won: 0, elite: 0, boss: [], kills: 0, leaked: 0, t: 0, tp: 0, relics: 0, recruits: 0 } };
  r.mid = pickOf(r, MID_BOSSES); r.final = pickOf(r, FINAL_BOSSES); now(r, sq.fx); for (const id of drawRelics(r, sq.relics ?? 0, [5, 4, 1])) gainRelic(r, id); r.stats.relics = 0;
  makeFloor(r); drawOffer(r); return r;
}
export const endingOf = (r: Run) => (r.stage.k === 'over' ? ENDINGS[r.stage.end] ?? ENDINGS.fall! : null);
export const diffText = (d: number) => DIFF_TEXT.slice(1, d + 1);
const KINDS = Object.keys(KIND_KO), STAGES = ['map', 'battle', 'reward', 'event', 'shop', 'rest', 'gift', 'trade', 'over'];
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const okOffer = (o: Offer) => !!o && (o.k === 'relic' ? !!RELICS[o.id] : o.k === 'ticket' ? o.t && (o.t.pos === 'any' || POS.includes(o.t.pos)) : int((o as { n: number }).n, 0, 99));
/** A run read back from the device: itself if it is sound, else null (a run from another version, or one that was tampered with, is dropped). */
export function cleanRun(v: unknown): Run | null {
  try {
    const r = v as Run; if (!r || r.v !== 1 || !int(r.seed, 0, 0xffffffff) || !int(r.rng, 0, 0xffffffff) || !SQUADS.some(s => s.id === r.squad) || !int(r.diff, 0, MAX_DIFF) || !int(r.floor, 1, FLOORS + 1)) return null;
    if (!int(r.lives, 0, 30) || !int(r.maxLives, 1, 30) || r.lives > r.maxLives || !int(r.coins, 0, 9999) || !int(r.balls, 0, 999) || !int(r.lv, 1, MAX_LV) || !int(r.exp, 0, 999) || !int(r.bank, 0, 99) || !int(r.at, -1, 1e6) || !int(r.cur, -1, 1e6) || !int(r.nid, 1, 1e6)) return null;
    if (!Array.isArray(r.team) || r.team.length > 40 || r.team.some(m => !MONS[m.mon] || !int(m.e, 0, 2) || (MONS[m.mon]!.branch && m.e >= 2))) return null; if (new Set(r.team.map(m => lineOf(m.mon))).size !== r.team.length) return null;
    if (!Array.isArray(r.relics) || r.relics.some(id => !RELICS[id]) || new Set(r.relics).size !== r.relics.length || !Array.isArray(r.pool) || r.pool.some(id => !RELICS[id]) || !Array.isArray(r.evs) || r.evs.some(e => typeof e !== 'string')) return null;
    if (!Array.isArray(r.tickets) || r.tickets.length > 20 || r.tickets.some(t => t.pos !== 'any' && !POS.includes(t.pos))) return null; if (r.offer && (!Array.isArray(r.offer.cands) || r.offer.cands.some(id => !MONS[id]) || !r.tickets.length)) return null;
    if (!MID_BOSSES.includes(r.mid) || !FINAL_BOSSES.includes(r.final) || !TWISTS.some(t => t.id === r.twist) || !Array.isArray(r.nodes) || !r.nodes.length || r.nodes.length > 30) return null;
    for (const n of r.nodes) if (!int(n.id, 0, 1e6) || !KINDS.includes(n.kind) || !Array.isArray(n.to) || n.to.some(t => !r.nodes.some(q => q.id === t)) || (n.map && !TD_MAPS[n.map]) || (n.ev && !EVENT[n.ev]) || !int(n.seed, 0, 0x7fffffff) || ((n.kind === 'battle' || n.kind === 'elite' || n.kind === 'boss') && !n.map) || (n.kind === 'event' && !n.ev)) return null;
    const s = r.stage; if (!s || !STAGES.includes(s.k) || (s.k !== 'map' && s.k !== 'over' && !nodeOf(r))) return null; if (r.at >= 0 && !nodeOf(r, r.at)) return null;
    if (s.k === 'reward' && (!Array.isArray(s.picks) || s.picks.some(p => !Array.isArray(p) || p.some(o => !okOffer(o))))) return null; if (s.k === 'shop' && (!Array.isArray(s.wares) || s.wares.some(w => !okOffer(w.o) || !int(w.price, 0, 999)) || !int(s.balls, 0, 5))) return null;
    if (s.k === 'gift' && (!Array.isArray(s.offers) || s.offers.some(o => !okOffer(o)))) return null; if (s.k === 'trade' && (!Array.isArray(s.offers) || s.offers.some(id => !RELICS[id]))) return null; if (s.k === 'over' && !ENDINGS[s.end]) return null;
    const st = r.stats; if (!st || !int(st.won, 0, 99) || !Array.isArray(st.boss) || typeof st.t !== 'number' || !int(st.tp, 0, 1e7)) return null;
    const known = (mon: string, form: string) => !!MONS[mon]?.stages.includes(form), l = r.last && cleanTally(r.last.team, known), sum = r.tally && cleanTally(r.tally, known); // the record is only to look at: a bad one goes, the run stays
    if (l && int(r.last!.t, 0, 1e5)) r.last = { t: r.last!.t, win: !!r.last!.win, team: l }; else delete r.last; if (sum) r.tally = sum; else delete r.tally;
    return r;
  } catch { return null; }
}
