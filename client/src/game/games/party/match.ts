// A whole match of 포켓몬 파티 (docs/party.md): the rounds, turns, dice, spaces, items, the shop, which minigame comes and what it pays. Pure and seeded; the state is plain JSON, kept by whoever hosts (ui/multi/partyRoom.ts) or alone.
// Everything that happens is written down at once in `m.ev` ([number, what, ...]); the screens play it one after another, and `m.free` is the host's clock when they will be through (EV_MS). While `m.ask` stands somebody has to answer
// (`answer`); `tick` answers for the computer, for whoever is away and for whoever takes too long, and goes on when there is nothing to answer.
import { mixed, pick, places, rnd, type Kind, type Level } from './core';
import { boardOf, boardRules, ways, away, type BoardId, type BoardState, type SpaceKind } from './boards';
import { HOLD, ITEMS, itemOf, type ItemId } from './items';
import { MINI_LIST, miniMade } from './minis';

export type Spec = 'warp' | 'pick' | 'eye' | 'sturdy';
export const SPEC: Record<Spec, { name: string; text: string }> = { warp: { name: '순간이동', text: '한 게임에 두 번, 주사위를 굴린 뒤 1칸 더 가거나 덜 갈 수 있어요.' }, pick: { name: '줍기', text: '한 게임에 두 번, 지나가는 코인 칸마다 코인을 1개씩 주워요. 코인 칸을 둘 넘게 지날 때 저절로 써져요.' }, eye: { name: '날카로운눈', text: '리본 가게가 다음에 갈 곳을 하나 더 볼 수 있어요.' }, sturdy: { name: '옹골참', text: '한 게임에 두 번, 손해 칸에서 코인을 잃지 않아요.' } };
/** the most the 선제공격손톱 may be set to */ export const CLAW = 10;
/** the room's own rules (방 규칙), all chosen by the host */
export interface Rules { /** coins at the start */ start: number; /** what a ribbon costs */ price: number; /** things that hinder others are about */ foe: boolean; /** everybody is given one now and then */ gift: boolean; /** the 도구 가게 stands on the board */ mart: boolean; /** the ribbon at the very end */ last: boolean; /** computers' turns run by quickly */ quick: boolean }
export const RULES0: Rules = { start: 10, price: 20, foe: true, gift: true, mart: true, last: true, quick: false }, STARTS = [0, 10, 20, 30] as const, PRICES = [10, 20, 30] as const;
export const rulesOf = (m: { set: MatchSet }): Rules => ({ ...RULES0, ...m.set.opt }), priceOf = (m: { set: MatchSet }) => m.set.opt?.price ?? RULES0.price;
/** the summit's ribbon costs half of one in the shop */ export const topPrice = (m: { set: MatchSet }) => Math.round(priceOf(m) / 2);
export const SPEC_USES = 2, RIBBON = RULES0.price, GIFT_EVERY = 3, CHOOSE_MS = 15000, READY_MS = 60000, EV_KEEP = 140;
export type Fx = { half?: number; last?: number; tox?: number; wide?: number; amulet?: number; orb?: number; egg?: number; plus?: number };
export interface Piece { /** the player's name on the wire ('' = computer) */ id: string; name: string; mon: string; lv: Level; away?: boolean; spec: Spec; used: number; at: number; coins: number; rib: number; bag: ItemId[]; fx: Fx; /** 0 blue, 1 red: where it stopped this round */ col: number; st: { walk: number; win: number; ev: number; item: number; hurt: number; loss: number; got: number } }
export type Ask = { k: 'turn'; who: number } | { k: 'warp'; who: number; n: number } | { k: 'fork'; who: number; to: number[]; left: number } | { k: 'shop'; who: number } | { k: 'mart'; who: number } | { k: 'pick'; who: number; ids: ItemId[] } | { k: 'drop'; who: number; id: ItemId } | { k: 'duel'; who: number } | { k: 'dare'; who: number } | { k: 'stop'; who: number; bet: number; seed: number; from: number };
export type Answer = { item?: string; to?: number; num?: number; warp?: boolean; yes?: boolean; stake?: number; t?: number };
export type MEv = [number, string, ...(number | string)[]];
export interface MiniRound { id: string; kind: Kind; seed: number; /** the seats that play, in the game's own order */ who: number[]; tm: number[]; ret: 'round' | 'duel'; stake: number; ready: number[]; /** the places when it is over, by the game's seats */ place?: number[]; score?: number[]; gain?: number[]; /** how much each helped (together) */ pt?: number[] }
export type Phase = 'order' | 'turn' | 'intro' | 'play' | 'result' | 'final' | 'end';
export type Mode = 'board' | 'mini';
export interface MatchSet { mode: Mode; board: BoardId; rounds: number; /** minigames only: first to five, or so many */ goal: 'five' | 'count'; count: number; /** chosen ones ([] = any) */ list: string[]; opt?: Rules }
export interface Match {
  r: number; mode: Mode; board: BoardId; rounds: number; set: MatchSet; round: number; p: Piece[]; order: number[]; /** whose turn: place in `order` */ turn: number; phase: Phase; shop: number; next: number[]; traps: { sp: number; by: number; k: 'stickybarb' | 'metronome'; w: number }[]; b: BoardState; bonus: string;
  ev: MEv[]; en: number; ask: (Ask & { until: number; since: number }) | null; free: number; /** the turn that runs */ t: { who: number; left: number; bought: boolean; slid: boolean; coinsBy: number; stage: string } | null; mini: MiniRound | null; past: string[]; pre: (Answer & { fork?: number } | null)[]; hist: { id: string; place: number[]; who: number[]; round?: number }[]; /** 도구 가게: its place (-1 = none) and what lies there ('' = sold) */ mart?: number; stock?: (ItemId | '')[]; /** ribbons and coins of everybody after each round (경기 돌아보기) */ log?: number[][]; /** a computer's turn that is hurried along */ q?: number; t0: number; id: number;
}
export const BONUS: Record<string, { name: string; text: string; of: (p: Piece) => number }> = {
  win: { name: '미니게임 리본', text: '라운드 미니게임에서 1등을 가장 많이 한 포켓몬', of: p => p.st.win }, walk: { name: '발걸음 리본', text: '말판을 가장 많이 걸은 포켓몬', of: p => p.st.walk }, ev: { name: '사건 리본', text: '사건 칸에 가장 많이 멈춘 포켓몬', of: p => p.st.ev },
  item: { name: '도구 리본', text: '도구를 가장 많이 쓴 포켓몬', of: p => p.st.item }, hurt: { name: '인내 리본', text: '방해와 함정을 가장 많이 당한 포켓몬', of: p => p.st.hurt }, loss: { name: '구멍 난 주머니 리본', text: '손해 칸에 가장 많이 멈춘 포켓몬', of: p => p.st.loss },
};
/** how long the screens take over each thing, ms */
const EV_MS: Record<string, number> = { order: 1500, round: 1700, turn: 800, item: 1500, block: 900, dice: 1750, warp: 700, walk: 270, slide: 240, coins: 420, land: 380, say: 1700, put: 850, trap: 900, got: 1000, drop: 500, shop: 600, ribbon: 2600, moved: 1900, gate: 1300, lava: 1900, hot: 1300, beam: 700, crack: 200, broke: 1100, flow: 1200, turnflow: 1000, ash: 700, sturdy: 900, gauge: 1500, duel: 1300, mini: 3400, paid: 900, last3: 1800, bonus: 3600, rank: 2500, fx: 500, swapped: 700, gift: 1700, mart: 1000, restock: 300, over: 0 };
/** `quick` = within a computer's turn that is hurried along (Rules.quick) */ export const HURRY = 0.42, evMs = (e: MEv, quick = false) => (e[1] === 'result' ? (e[2] as number) : EV_MS[e[1]] ?? 300) * (quick ? HURRY : 1);
const tell = (m: Match, ...e: [string, ...(number | string)[]]) => { m.ev.push([++m.en, ...e] as MEv); if (m.ev.length > EV_KEEP) m.ev.splice(0, m.ev.length - EV_KEEP); m.free += evMs([0, ...e] as MEv, !!m.q); };
/** coins come or go (never below 0); `total` goes with it, so the screens needn't count */
const coins = (m: Match, k: number, n: number, why = '') => { const p = m.p[k]!, d = Math.max(-p.coins, Math.round(n)) || 0; p.coins += d; if (d > 0) p.st.got += d; if (d || n) tell(m, 'coins', k, d, p.coins, why); return d; };
const put = (m: Match, k: number, sp: number, how: string) => { m.p[k]!.at = sp; tell(m, 'put', k, sp, how); };
const give = (m: Match, k: number, id: string): boolean => { const p = m.p[k]!; if (p.bag.length >= HOLD) return false; p.bag.push(id as ItemId); tell(m, 'got', k, id); return true; };
export const RULES = boardRules({ tell, coins, put, give, item: m => anItem(m), top: m => topPrice(m) });
const rule = (m: Match) => RULES[m.board], kindAt = (m: Match, sp: number) => boardOf(m).spaces[sp]!.k;
export const ranking = (m: Match): number[] => m.p.map((_, i) => i).sort((a, b) => m.p[b]!.rib - m.p[a]!.rib || m.p[b]!.coins - m.p[a]!.coins || a - b);
/** 1 = first; the same ribbons and coins share a place */
export const rankOf = (m: Match, k: number) => 1 + m.p.filter(p => p.rib > m.p[k]!.rib || (p.rib === m.p[k]!.rib && p.coins > m.p[k]!.coins)).length;
export const human = (p: Piece) => !!p.id && !p.away;
/** how hard a minigame played together is made (core.ts `hd`): better computers and more friends can do more. 0 = one player with three ordinary computers */
export const hardOf = (m: Match, who: number[] = [0, 1, 2, 3]): number => { const l = who.map(k => m.p[k]!), bots = l.filter(p => !human(p)), h = l.length - bots.length; return Math.min(2, (bots.length ? bots.reduce((a, p) => a + (p.id ? 1 : p.lv), 0) / bots.length - 1 : 0.2) + Math.max(0, h - 1) * 0.35); };

/** what may turn up in this match (방 규칙: without things that hinder others the traps and what guards against them are left out too) */
export const itemsOf = (m: { set: MatchSet }) => (rulesOf(m).foe ? ITEMS : ITEMS.filter(i => !['foe', 'trap'].includes(i.sort) && !i.auto && i.id !== 'ejectpack'));
const anItem = (m: Match) => pick(m, itemsOf(m).filter(i => i.w >= 5)).id, some = (m: Match, n: number, not: ItemId[] = []): ItemId[] => { const ids = [...not]; while (ids.length < not.length + n) { const l = itemsOf(m).filter(i => !ids.includes(i.id)); let u = rnd(m) * l.reduce((a, i) => a + i.w, 0); ids.push((l.find(i => (u -= i.w) < 0) ?? l[0]!).id); } return ids.slice(not.length); };
/** 도구 가게: four kinds; what was sold is there again next round */ export const STOCK = 4;
function restock(m: Match) { const l = m.stock ?? []; if (!l.length) m.stock = some(m, STOCK, ['nugget']); else if (l.includes('')) { const have = l.filter((i): i is ItemId => !!i), add = some(m, STOCK - have.length, [...have, 'nugget']); m.stock = l.map(i => i || add.shift()!); } }
function shopPlaces(m: Match, not: number[]): number { const B = boardOf(m), l = B.spaces.flatMap((s, i) => (s.shop && !not.includes(i) ? [i] : [])), far = l.filter(i => m.p.every(p => away(m, p.at, i) > 3)); return pick(m, far.length ? far : l); }
export function newMatch(seed: number, set: MatchSet, seats: Pick<Piece, 'id' | 'name' | 'mon' | 'lv' | 'spec'>[], now: number): Match {
  const m: Match = { r: (seed >>> 0) || 1, mode: set.mode, board: set.board, rounds: set.rounds, set, round: 1, p: seats.map(s => ({ ...s, used: 0, at: 0, coins: set.mode === 'board' ? rulesOf({ set }).start : 0, rib: 0, bag: [], fx: {}, col: 0, st: { walk: 0, win: 0, ev: 0, item: 0, hurt: 0, loss: 0, got: 0 } })), order: seats.map((_, i) => i), turn: 0, phase: 'order', shop: -1, next: [], traps: [], b: {}, bonus: 'win', ev: [], en: 0, ask: null, free: now, t: null, mini: null, past: [], pre: seats.map(() => null), hist: [], mart: -1, stock: [], log: [], q: 0, t0: now, id: (seed >>> 0) % 1e9 };
  if (m.mode === 'mini') { startMini(m, 'round'); return m; }
  const B = boardOf(m); m.p.forEach(p => { p.at = B.start; }); rule(m).init?.(m); m.p.forEach(p => { p.bag.push(anItem(m)); }); m.shop = shopPlaces(m, []); m.next = [shopPlaces(m, [m.shop])]; m.next.push(shopPlaces(m, [m.shop, m.next[0]!])); m.next.push(shopPlaces(m, [m.shop, ...m.next])); if (rulesOf(m).mart) { m.mart = shopPlaces(m, [m.shop, ...m.next]); restock(m); } m.bonus = pick(m, Object.keys(BONUS)); m.free += 6500; // (the welcome: the board, the shop, the bonus ribbon)
  const dice = mixed(m, [1, 2, 3, 4, 5, 6]).slice(0, 4); tell(m, 'order', ...dice); m.order = m.p.map((_, i) => i).sort((a, b) => dice[b]! - dice[a]!); return m;
}

// ---------------- a turn
const askFor = (m: Match, a: Ask) => { m.ask = { ...a, since: m.free, until: m.free + CHOOSE_MS }; };
function beginTurn(m: Match) { const k = m.order[m.turn]!; m.phase = 'turn'; m.t = { who: k, left: 0, bought: false, slid: false, coinsBy: 0, stage: 'pre' }; const q = rulesOf(m).quick && !human(m.p[k]!) ? 1 : 0; m.q = 0; tell(m, 'turn', k, q); m.q = q; askFor(m, { k: 'turn', who: k }); }
const shares = (m: Match, by: number, on: number) => { /* a foe's doing: is it guarded? 0 = it works, 1 = blocked, 2 = the doer gets it too */ const p = m.p[on]!, a = p.bag.indexOf('protectivepads'); if (a >= 0) { p.bag.splice(a, 1); p.st.item++; tell(m, 'block', on, 'protectivepads'); return 1; } const h = p.bag.indexOf('rockyhelmet'); if (h >= 0 && by !== on) { p.bag.splice(h, 1); p.st.item++; tell(m, 'block', on, 'rockyhelmet'); return 2; } return 0; };
function backBy(m: Match, k: number, n: number) { let s = m.p[k]!.at; for (let i = 0; i < n; i++) { const f = boardOf(m).spaces[s]!.from; if (!f.length) break; s = f[Math.floor(rnd(m) * f.length)]!; } put(m, k, s, 'back'); }
function foeItem(m: Match, id: ItemId, by: number, on: number, deep = 0) {
  const g = deep ? 0 : shares(m, by, on); if (g === 1) return; const p = m.p[on]!; p.st.hurt++;
  if (id === 'ironball') { p.fx.half = 1; tell(m, 'fx', on, 'half'); } else if (id === 'laggingtail') { p.fx.last = 1; tell(m, 'fx', on, 'last'); } else if (id === 'toxicorb') { p.fx.tox = 3; tell(m, 'fx', on, 'tox'); } else if (id === 'redcard') backBy(m, on, 7); else if (id === 'razorclaw') { const d = -coins(m, on, -10, 'claw'); if (!deep) coins(m, by, d, 'claw'); }
  if (g === 2) foeItem(m, id, on, by, 1);
}
/** true: the dice are not rolled (a number was chosen) */
function useItem(m: Match, k: number, id: ItemId, a: Answer): number | null {
  const p = m.p[k]!, d = itemOf(id); p.bag.splice(p.bag.indexOf(id), 1); p.st.item++; tell(m, 'item', k, id, d.at ? a.to! : -1);
  switch (id) {
    case 'xspeed': return -2; case 'quickclaw': return a.num!; case 'escaperope': put(m, k, boardOf(m).start, 'rope'); break; case 'ejectpack': { const o = a.to!, g = shares(m, k, o); if (g !== 1) { const x = p.at, y = m.p[o]!.at; put(m, k, y, 'swap'); put(m, o, x, 'swap'); } break; }
    case 'amuletcoin': p.fx.amulet = 1; tell(m, 'fx', k, 'amulet'); break; case 'nugget': coins(m, k, 10); break; case 'luckyegg': p.fx.egg = 1; tell(m, 'fx', k, 'egg'); break; case 'lifeorb': coins(m, k, -5); p.fx.orb = 1; tell(m, 'fx', k, 'orb'); break;
    case 'stickybarb': case 'metronome': m.traps = m.traps.filter(t => t.sp !== p.at); m.traps.push({ sp: p.at, by: k, k: id, w: p.fx.wide ? 1 : 0 }); delete p.fx.wide; tell(m, 'trap', k, id, p.at, 'set'); break;
    case 'widelens': { const mine = m.traps.filter(t => t.by === k); if (mine.length) mine.forEach(t => { t.w = 1; }); else p.fx.wide = 1; tell(m, 'fx', k, 'wide'); break; } case 'whiteherb': p.fx = Object.fromEntries(Object.entries(p.fx).filter(([q]) => !['half', 'last', 'tox'].includes(q))); p.fx.plus = 2; tell(m, 'fx', k, 'herb'); break;
    default: if (d.at) foeItem(m, id, k, a.to!); }
  return null;
}
function roll(m: Match, given: number | null, warp: boolean) {
  const T = m.t!, p = m.p[T.who]!, die = () => 1 + Math.floor(rnd(m) * 6); let l = given && given > 0 ? [given] : given === -2 ? [die(), die(), die()] : [die(), die()], n = l.reduce((a, b) => a + b, 0); const plus = p.fx.plus ?? 0; n += plus; delete p.fx.plus; const half = !!p.fx.half; if (half) { n = Math.max(1, Math.ceil(n / 2)); delete p.fx.half; } if (given && given > 0) l = [];
  tell(m, 'dice', T.who, n, half ? 1 : 0, plus, ...l); if (l.length > 1 && l.every(v => v === l[0])) { tell(m, 'say', T.who, '같은 눈이 나왔어요!'); coins(m, T.who, 5 * (l.length - 1), 'pair'); } T.left = n; T.stage = 'walk'; if (warp && p.spec === 'warp' && p.used < SPEC_USES) { p.used++; askFor(m, { k: 'warp', who: T.who, n }); } else goOn(m);
}
/** the traps that lie on a space (a wide one reaches the spaces beside it) */
export const trapsOn = (m: Match, sp: number) => { const B = boardOf(m).spaces; return m.traps.filter(t => t.sp === sp || (t.w && (B[t.sp]!.to.includes(sp) || B[t.sp]!.from.includes(sp)))); };
function enter(m: Match, k: number, sp: number, how: 'walk' | 'slide') {
  const T = m.t!, p = m.p[k]!; p.at = sp; p.st.walk++; tell(m, how, k, sp, T.left); if ((p.fx.tox ?? 0) > 0) coins(m, k, -1, 'tox'); rule(m).enter?.(m, k, sp); if (p.at !== sp) { T.left = 0; T.stage = 'done'; return; }
  if (kindAt(m, sp) === 'coin' && T.left > 0) T.coinsBy++;
  const t = trapsOn(m, sp).find(q => q.by !== k); if (t) { const b = p.bag.indexOf('airballoon'); if (b >= 0) { p.bag.splice(b, 1); p.st.item++; tell(m, 'block', k, 'airballoon'); return; } m.traps = m.traps.filter(q => q !== t); p.st.hurt++; tell(m, 'trap', k, t.k, sp, 'hit'); if (t.k === 'stickybarb') T.left = 0; else if (p.bag.length) { const i = Math.floor(rnd(m) * p.bag.length), was = p.bag[i]!, id = pick(m, itemsOf(m).filter(q => q.id !== was)).id; p.bag[i] = id; tell(m, 'swapped', k, was, id); } else coins(m, k, -5, 'trap'); }
}
function goOn(m: Match) {
  const T = m.t!, k = T.who, p = m.p[k]!;
  while (T.stage === 'walk' && T.left > 0) { const w = ways(m, p.at); if (w.length > 1) { askFor(m, { k: 'fork', who: k, to: w, left: T.left }); return; } if (stepTo(m, w[0]!)) return; }
  land(m);
}
/** one step; true = an answer is wanted first */
function stepTo(m: Match, sp: number): boolean { const T = m.t!, p = m.p[T.who]!; T.left--; enter(m, T.who, sp, 'walk'); if (m.mart === sp && p.at === sp) { if (p.bag.length < HOLD && m.stock!.some(i => i && itemOf(i).cost <= p.coins)) { askFor(m, { k: 'mart', who: T.who }); return true; } tell(m, 'mart', T.who, ''); } if (m.shop === sp && p.at === sp && !T.bought) { if (p.coins >= priceOf(m)) { askFor(m, { k: 'shop', who: T.who }); return true; } tell(m, 'shop', T.who, 0); } return false; }
function land(m: Match) {
  const T = m.t!, k = T.who, p = m.p[k]!; if (T.coinsBy >= 2 && p.spec === 'pick' && p.used < SPEC_USES) { p.used++; tell(m, 'say', k, '줍기로 지나온 코인을 주웠어요!'); coins(m, k, T.coinsBy); } T.coinsBy = 0;
  if (T.stage === 'done') return endTurn(m); const more = T.slid ? 0 : rule(m).slide?.(m, k, p.at) ?? 0; T.slid = true; for (let i = 0; i < more; i++) enter(m, k, ways(m, p.at)[0]!, 'slide');
  if (m.board === 'lake') { const c = m.b.crack as number[]; if (c[p.at]! >= 4) { c[p.at] = 0; tell(m, 'broke', k, p.at); coins(m, k, -3); put(m, k, boardOf(m).spaces[p.at]!.to2 ?? boardOf(m).start, 'fly'); } }
  const s = kindAt(m, p.at); p.col = s === 'coin' || s === 'item' || s === 'start' ? 0 : 1; tell(m, 'land', k, p.at, s); T.stage = 'done'; const egg = p.fx.egg ? 2 : 1; delete p.fx.egg;
  if (s === 'coin') coins(m, k, 3 * egg); else if (s === 'start') coins(m, k, 5 * egg);
  else if (s === 'loss') { p.st.loss++; if (p.spec === 'sturdy' && p.used < SPEC_USES) { p.used++; tell(m, 'sturdy', k); } else coins(m, k, -3); }
  else if (s === 'item') { const low = rankOf(m, k) >= 3 ? 4 : 3, ids: ItemId[] = []; while (ids.length < low) { const l = itemsOf(m).filter(i => !ids.includes(i.id)); let u = rnd(m) * l.reduce((a, i) => a + i.w, 0); ids.push((l.find(i => (u -= i.w) < 0) ?? l[0]!).id); } askFor(m, { k: 'pick', who: k, ids }); return; }
  else if (s === 'event') { p.st.ev++; const was = p.coins; rule(m).event(m, k); if (egg > 1 && p.coins > was) coins(m, k, p.coins - was); }
  else if (s === 'duel') { if (m.p.some((q, i) => i !== k && q.coins > 0) && p.coins > 0) { askFor(m, { k: 'duel', who: k }); return; } coins(m, k, 3); }
  else if (s === 'dare') { if (p.coins >= 3) { askFor(m, { k: 'dare', who: k }); return; } coins(m, k, 3); }
  endTurn(m);
}
function endTurn(m: Match) { const p = m.p[m.t!.who]!; if (p.fx.tox) { p.fx.tox--; if (!p.fx.tox) delete p.fx.tox; } m.t = null; m.turn++; hurried(m); }
/** the hurry is over (the screens hear it too) */ const hurried = (m: Match) => { if (m.q) { m.q = 0; tell(m, 'over'); } };

// ---------------- the timing gauge of 모험 (dare): a marker runs to and fro; stopped in the middle it pays most
export const gaugeAt = (seed: number, t: number) => { const v = 1.35 + (seed % 5) * 0.13, u = (t / 1000 * v + (seed % 97) / 97) % 2; return u < 1 ? u : 2 - u; };
export const gaugePay = (u: number) => { const d = Math.abs(u - 0.5); return d < 0.035 ? 3 : d < 0.11 ? 2 : d < 0.22 ? 1 : 0; };

// ---------------- minigames
const kindsNow = (m: Match): Kind => { const red = m.p.filter(p => p.col).length, u = rnd(m); if (red === 2) return u < 0.66 ? '2v2' : 'ffa'; if (red === 1 || red === 3) return u < 0.46 ? '1v3' : 'ffa'; return u < 0.45 ? 'coop' : 'ffa'; };
function choose(m: Match, kind: Kind): string { const of = MINI_LIST.filter(g => g.kind === kind), done = of.filter(g => miniMade(g.id)), all = done.length ? done : of, l = m.set.list.length && kind !== 'duel' ? all.filter(g => m.set.list.includes(g.id)) : all, fresh = (l.length ? l : all).filter(g => !m.past.slice(-Math.max(1, (l.length || all.length) - 1)).includes(g.id)); return pick(m, fresh.length ? fresh : l.length ? l : all).id; }
function startMini(m: Match, ret: MiniRound['ret'], duel?: [number, number, number]) {
  let kind: Kind = duel ? 'duel' : m.mode === 'board' ? kindsNow(m) : 'ffa', id = '';
  if (m.mode === 'mini') { const l = MINI_LIST.filter(g => miniMade(g.id) && g.kind !== 'duel' && (m.set.goal === 'count' || g.kind !== 'coop') && (!m.set.list.length || m.set.list.includes(g.id))), f = l.filter(g => !m.past.slice(-Math.max(1, l.length - 1)).includes(g.id)), g = pick(m, f.length ? f : l.length ? l : MINI_LIST.filter(q => miniMade(q.id) && q.kind === 'ffa')); id = g.id; kind = g.kind; m.p.forEach(p => { p.col = 0; }); if (kind === '2v2') mixed(m, [0, 1, 2, 3]).slice(0, 2).forEach(i => { m.p[i]!.col = 1; }); if (kind === '1v3') m.p[Math.floor(rnd(m) * 4)]!.col = 1; }
  else { if (!duel && !MINI_LIST.some(g => miniMade(g.id) && g.kind === kind)) kind = 'ffa'; id = choose(m, kind); }
  let who = duel ? [duel[0], duel[1]] : [0, 1, 2, 3], tm = who.map((_, i) => i); if (kind === '2v2') tm = who.map(i => (m.p[i]!.col === m.p[0]!.col ? 0 : 1)); if (kind === '1v3') { const red = m.p.filter(p => p.col).length, one = m.p.findIndex(p => (red === 1 ? p.col : !p.col)); tm = who.map(i => (i === one ? 0 : 1)); } if (kind === 'coop') tm = who.map(() => 0);
  m.past.push(id); /* its length is the minigame's number: never cut */ m.mini = { id, kind, seed: Math.floor(rnd(m) * 2 ** 31), who, tm, ret, stake: duel?.[2] ?? 0, ready: [] }; m.phase = 'intro'; who = []; tell(m, 'mini', id);
}
/** who still has to say 「준비」 */
export const waitsFor = (m: Match) => (m.mini ? m.mini.who.filter(k => human(m.p[k]!) && !m.mini!.ready.includes(k)) : []);
/** coins by place / side */
export const isLast3 = (m: Match) => m.mode === 'board' && m.round > m.rounds - 3;
function pay(m: Match, g: MiniRound): number[] {
  const pl = g.place!, x = isLast3(m) ? 1.5 : 1; let l: number[];
  if (g.kind === 'coop') { const ok = (g.score?.[0] ?? 0) > 0, pt = g.pt ?? [], top = Math.max(1, ...pt); l = pl.map((_, i) => (ok ? 7 : 2) + Math.round((pt[i] ?? 0) / top * 4)); } else if (g.kind === '2v2') l = pl.map(p => (pl.every(q => q === p) ? 5 : p === 1 ? 9 : 2)); else if (g.kind === '1v3') l = pl.map((p, i) => (pl.every(q => q === p) ? 5 : p === 1 ? (g.tm[i] === 0 ? 14 : 7) : 2)); else l = pl.map(p => [10, 6, 4, 2][p - 1] ?? 2);
  return l.map((v, i) => Math.round(v * x * (m.p[g.who[i]!]!.fx.amulet ? 1.5 : 1)));
}
/** the minigame is over (host): what each scored, by the game's seats */
export function miniOver(m: Match, score: number[], pt: number[], now: number): boolean {
  const g = m.mini; if (!g || m.phase !== 'play' || score.length !== g.who.length) return false; m.free = Math.max(now, m.free); g.score = score; g.pt = pt; g.place = places(score); m.phase = 'result'; m.hist.push({ id: g.id, place: g.kind === 'coop' && !(score[0]! > 0) ? g.place.map(() => 0) : g.place, who: g.who, round: m.round });
  if (g.ret === 'duel') { const [a, b] = g.who as [number, number], w = g.place[0] === g.place[1] ? -1 : g.place[0] === 1 ? 0 : 1; g.gain = [0, 0]; tell(m, 'result', 2900); if (w >= 0) { const win = w ? b : a, lose = w ? a : b, d = -coins(m, lose, -g.stake, 'duel'); g.gain[w] = d; g.gain[1 - w] = -d; coins(m, win, d, 'duel'); } return true; }
  if (m.mode === 'mini') { g.gain = g.place.map(p => (p === 1 && !(g.kind === 'coop' && !(score[0]! > 0)) ? 1 : 0)); if (g.kind !== 'coop' && g.place.every(p => p === 1)) g.gain = g.gain.map(() => 0); g.who.forEach((k, i) => { m.p[k]!.rib += g.gain![i]!; m.p[k]!.st.win += g.gain![i]!; }); (m.log ??= []).push(m.p.flatMap(p => [p.rib, 0])); tell(m, 'result', 6300); return true; }
  g.gain = pay(m, g); g.who.forEach((k, i) => { if (g.place![i] === 1 && g.kind !== 'coop') m.p[k]!.st.win++; }); tell(m, 'result', 5500); g.who.forEach((k, i) => { coins(m, k, g.gain![i]!, 'mini'); const p = m.p[k]!; if (p.fx.orb) { if (g.place![i] === 1) coins(m, k, 25, 'orb'); delete p.fx.orb; } delete p.fx.amulet; }); return true;
}
function nextRound(m: Match) {
  const g = m.mini!, last = (k: number) => (m.p[k]!.fx.last ? 1 : 0), mix = mixed(m, g.who); m.order = [...mix].sort((a, b) => last(a) - last(b) || g.place![g.who.indexOf(a)]! - g.place![g.who.indexOf(b)]!); m.p.forEach(p => { delete p.fx.last; }); rule(m).round?.(m); m.mini = null; (m.log ??= []).push(m.p.flatMap(p => [p.rib, p.coins]));
  if (m.round >= m.rounds && !rulesOf(m).last) { m.phase = 'final'; tell(m, 'rank', ...ranking(m)); return; }
  if (m.round >= m.rounds) { const b = BONUS[m.bonus]!, top = Math.max(...m.p.map(b.of)); m.phase = 'final'; const w = top > 0 ? m.p.flatMap((p, i) => (b.of(p) === top ? [i] : [])) : []; tell(m, 'bonus', m.bonus, top, ...w); w.forEach(k => { m.p[k]!.rib++; tell(m, 'ribbon', k, m.p[k]!.rib, 0); }); tell(m, 'rank', ...ranking(m)); return; }
  m.round++; m.turn = 0; tell(m, 'round', m.round, m.rounds); if (m.rounds - m.round === 2) tell(m, 'last3'); if ((m.mart ?? -1) >= 0) restock(m);
  if (rulesOf(m).gift && (m.round - 1) % GIFT_EVERY === 0) { tell(m, 'gift'); m.p.forEach((_, k) => { if (!give(m, k, anItem(m))) coins(m, k, 5, 'gift'); }); }
  beginTurn(m);
}
const miniMatchOver = (m: Match) => (m.set.goal === 'five' ? m.p.some(p => p.rib >= 5) : m.round >= m.set.count);

// ---------------- answers
const int = (v: unknown, a: number, b: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= a && v <= b;
/** somebody answers what stands; false = not theirs, or nonsense */
export function answer(m: Match, who: number, a: Answer, now: number): boolean {
  const q = m.ask; if (!q || q.who !== who || !a || typeof a !== 'object') return false; const p = m.p[who]!, foe = (v: unknown): v is number => int(v, 0, 3) && v !== who; const go = () => { m.ask = null; m.free = Math.max(now, m.free); };
  switch (q.k) {
    case 'turn': { let given: number | null = null; if (a.item) { const id = a.item as ItemId, d = ITEMS.find(i => i.id === id); if (!d || !p.bag.includes(id) || d.auto || (d.at && !foe(a.to)) || (d.num && !int(a.num, 1, CLAW))) return false; if (id === 'ejectpack' && !foe(a.to)) return false; go(); given = useItem(m, who, id, a); } else go(); roll(m, given, !!a.warp); return true; }
    case 'warp': if (!int(a.num, -1, 1)) return false; go(); m.t!.left = Math.max(0, m.t!.left + a.num); if (a.num) tell(m, 'warp', who, a.num, m.t!.left); goOn(m); return true;
    case 'fork': if (!q.to.includes(a.to as number)) return false; go(); if (!stepTo(m, a.to!)) goOn(m); return true;
    case 'shop': go(); if (a.yes && p.coins >= priceOf(m)) { const R = priceOf(m), n = a.num === 2 && p.coins >= R * 2 ? 2 : 1; m.t!.bought = true; coins(m, who, -R * n, 'shop'); for (let i = 0; i < n; i++) { p.rib++; tell(m, 'ribbon', who, p.rib, 1); } m.shop = m.next.shift()!; m.next.push(shopPlaces(m, [m.shop, ...m.next, m.mart ?? -1])); tell(m, 'moved', m.shop); } goOn(m); return true;
    case 'pick': if (a.item === undefined) { go(); endTurn(m); return true; } if (!q.ids.includes(a.item as ItemId)) return false; go(); if (!give(m, who, a.item)) { askFor(m, { k: 'drop', who, id: a.item as ItemId }); return true; } endTurn(m); return true;
    case 'drop': { /* a full bag: which one goes (num = its place, 3 = the new one) */ if (!int(a.num, 0, HOLD)) return false; go(); if (a.num < HOLD) { const was = p.bag[a.num]!; p.bag.splice(a.num, 1); tell(m, 'drop', who, was); give(m, who, q.id); } endTurn(m); return true; }
    case 'mart': { const l = m.stock ?? [], i = l.indexOf(a.item as ItemId); if (a.item === undefined) { go(); goOn(m); return true; } if (i < 0 || !a.item) return false; const d = itemOf(a.item); if (p.coins < d.cost || p.bag.length >= HOLD) return false; go(); l[i] = ''; tell(m, 'mart', who, d.id); coins(m, who, -d.cost, 'mart'); give(m, who, d.id); if (p.bag.length < HOLD && l.some(q => q && itemOf(q).cost <= p.coins)) askFor(m, { k: 'mart', who }); else goOn(m); return true; }
    case 'duel': { if (!foe(a.to) || m.p[a.to]!.coins <= 0) return false; const st = Math.max(1, Math.min(int(a.stake, 1, 20) ? a.stake : 5, p.coins, m.p[a.to]!.coins)); go(); tell(m, 'duel', who, a.to, st); hurried(m); m.t!.stage = 'duel'; startMini(m, 'duel', [who, a.to, st]); return true; }
    case 'dare': { const bet = a.stake; if (!bet) { go(); endTurn(m); return true; } if (!int(bet, 3, 10) || bet > p.coins) return false; go(); askFor(m, { k: 'stop', who, bet, seed: Math.floor(rnd(m) * 1e6), from: 0 }); return true; }
    case 'stop': { const t = typeof a.t === 'number' && Number.isFinite(a.t) ? Math.max(0, Math.min(CHOOSE_MS, a.t)) : 0, u = gaugeAt(q.seed, t), x = gaugePay(u); go(); tell(m, 'gauge', who, Math.round(u * 1000), x, q.bet); coins(m, who, q.bet * (x - 1) + (x > 1 ? 0 : 0), 'dare'); endTurn(m); return true; }
  }
}
/** what the computer does (also for whoever is away or too slow) */
export function botAnswer(m: Match, q: Ask, lv: Level): Answer {
  const k = q.who, p = m.p[k]!, first = ranking(m).find(i => i !== k)!, L = { r: (m.r ^ (m.en * 2654435761)) >>> 0 || 1 }, luck = () => rnd(L), rich = m.p.map((_, i) => i).filter(i => i !== k).sort((a, b) => m.p[b]!.coins - m.p[a]!.coins)[0]!;
  const good = (sp: number) => { const s = kindAt(m, sp); return s === 'coin' ? 3 : s === 'item' ? 4 : s === 'loss' ? -3 : s === 'event' ? 2 : s === 'duel' ? 1 : 1; };
  switch (q.k) {
    case 'turn': { if (lv === 0 && luck() < 0.5) return {}; const d = away(m, p.at, m.shop), can = p.coins >= priceOf(m), has = (id: ItemId) => p.bag.includes(id); const warp = p.spec === 'warp' && p.used < SPEC_USES && can && d >= 3 && d <= 12 && luck() < 0.5;
      if (can && has('quickclaw') && d <= CLAW) return { item: 'quickclaw', num: Math.max(1, d) }; if (can && has('xspeed') && d >= 9 && d <= 16) return { item: 'xspeed' }; if (can && has('ejectpack')) { const o = [0, 1, 2, 3].find(i => i !== k && away(m, m.p[i]!.at, m.shop) < Math.min(d, 9)); if (o !== undefined && d > 10) return { item: 'ejectpack', to: o }; } if (can && has('escaperope') && away(m, boardOf(m).start, m.shop) < d - 4) return { item: 'escaperope' };
      if (has('nugget')) return { item: 'nugget' }; if (has('whiteherb') && (p.fx.half || p.fx.tox)) return { item: 'whiteherb' }; if (has('razorclaw') && m.p[rich]!.coins >= 8) return { item: 'razorclaw', to: rich }; for (const id of ['redcard', 'ironball', 'toxicorb', 'laggingtail'] as ItemId[]) if (has(id) && luck() < 0.6) { const o = m.p.map((_, i) => i).filter(i => i !== k && m.p[i]!.coins >= priceOf(m)).sort((a, b) => away(m, m.p[a]!.at, m.shop) - away(m, m.p[b]!.at, m.shop))[0] ?? first; return { item: id, to: o }; }
      for (const id of ['amuletcoin', 'luckyegg', 'stickybarb', 'metronome', 'widelens', 'lifeorb', 'xspeed'] as ItemId[]) if (has(id) && luck() < (p.bag.length >= 3 ? 0.9 : 0.35)) return { item: id }; if (has('quickclaw') && p.bag.length >= 3) return { item: 'quickclaw', num: 5 + Math.floor(luck() * 6) }; return { warp }; }
    case 'warp': { let best = 0, v = -99; for (const d of [-1, 0, 1]) { let s = p.at, w = 0; for (let i = 0; i < q.n + d; i++) { s = ways(m, s)[0]!; if (s === m.shop && p.coins >= priceOf(m)) w += 20; } w += good(s); if (w > v) { v = w; best = d; } } return { num: best }; }
    case 'fork': { const val = (sp: number) => { const d = away(m, sp, m.shop); let s = sp, w = 0; for (let i = 1; i < q.left; i++) s = ways(m, s)[0]!; w += good(s) * 0.7 + (p.coins >= priceOf(m) - 4 ? -d * 1.6 : -d * 0.25); if (boardOf(m).spaces[sp]!.tag === 'low' && m.round % 3 === 0) w -= 9; return w + luck() * [9, 4, 1.5][lv]!; }; return { to: [...q.to].sort((a, b) => val(b) - val(a))[0]! }; }
    case 'shop': return { yes: true, num: p.coins >= priceOf(m) * 2 + (lv ? 0 : 10) ? 2 : 1 }; case 'mart': { /* what is left over once the next ribbon is paid; a good one keeps enough for it */ const keep = lv === 0 ? 4 : away(m, p.at, m.shop) < 9 && p.coins < priceOf(m) * 1.6 ? priceOf(m) : 3, l = (m.stock ?? []).filter((i): i is ItemId => !!i && itemOf(i).cost <= p.coins - keep); if (!l.length || p.bag.length >= HOLD) return {}; const v = (i: ItemId) => ({ quickclaw: 9, xspeed: 8, razorclaw: 7, ejectpack: 6, redcard: 6, protectivepads: 5, nugget: -9 } as Record<string, number>)[i] ?? 3; const b = l.sort((x, y) => v(y) + luck() * 3 - v(x) - luck() * 3)[0]!; return v(b) > 3 || p.coins > priceOf(m) * 1.5 || luck() < 0.4 ? { item: b } : {}; } case 'pick': { const v = (id: ItemId) => itemOf(id).w * 0 + ({ quickclaw: 9, xspeed: 7, nugget: 9, razorclaw: 8, ejectpack: 6, redcard: 6, protectivepads: 6, rockyhelmet: 5 } as Record<string, number>)[id]! || 4; return { item: [...q.ids].sort((a, b) => v(b) + luck() * (3 - lv) * 2 - v(a) - luck() * (3 - lv) * 2)[0]! }; }
    case 'drop': return { num: Math.floor(luck() * 4) }; case 'duel': return { to: rich, stake: Math.min(p.coins, m.p[rich]!.coins, [5, 5, 10][lv]!) }; case 'dare': return p.coins >= priceOf(m) && p.coins < priceOf(m) + 5 && lv > 0 ? {} : { stake: Math.min(p.coins, lv === 2 ? 10 : 5) };
    case 'stop': { let t = 500 + luck() * 1500; if (luck() < [0.3, 0.55, 0.8][lv]!) while (gaugePay(gaugeAt(q.seed, t)) < 2 && t < 4000) t += 12; return { t }; }
  }
}
/** four times a second at the host. True = something changed. `quick` = no human waits for this seat. */
export function tick(m: Match, now: number): boolean {
  const q = m.ask;
  if (q) { const p = m.p[q.who]!; const pre = m.pre[q.who]; if (human(p) && pre && now >= m.free) { let a: Answer | null = null; if (q.k === 'turn' && (pre.item || pre.warp)) { a = { item: pre.item, to: pre.to, num: pre.num, warp: pre.warp }; delete pre.item; } if (q.k === 'fork' && pre.fork !== undefined && q.to.includes(pre.fork)) a = { to: pre.fork }; if (a && answer(m, q.who, a, now)) { if (q.k === 'fork') m.pre[q.who] = null; return true; } }
    const wait = human(p) ? q.until : m.free + (q.k === 'stop' ? 1500 : q.k === 'turn' ? 650 : 750) * (m.q ? HURRY : 1); if (now < wait) return false; const a = botAnswer(m, q, human(p) ? 1 : p.lv); if (!answer(m, q.who, a, now)) answer(m, q.who, q.k === 'warp' ? { num: 0 } : q.k === 'fork' ? { to: q.to[0]! } : q.k === 'drop' ? { num: 3 } : {}, now); return true; }
  if (now < m.free) return false;
  switch (m.phase) {
    case 'order': m.free = now; m.turn = 0; tell(m, 'round', 1, m.rounds); beginTurn(m); return true;
    case 'turn': m.free = now; if (m.turn < m.order.length) beginTurn(m); else startMini(m, 'round'); return true;
    case 'intro': { const w = waitsFor(m); if (w.length && now < m.free + READY_MS) return false; if (!w.length || now >= m.free + READY_MS) { m.phase = 'play'; return true; } return false; }
    case 'result': m.free = now; if (m.mini!.ret === 'duel') { m.mini = null; m.phase = 'turn'; endTurn(m); return true; } if (m.mode === 'mini') { if (miniMatchOver(m)) { m.phase = 'final'; tell(m, 'rank', ...ranking(m)); return true; } m.round++; m.mini = null; startMini(m, 'round'); return true; } nextRound(m); return true;
    case 'final': m.phase = 'end'; return true;
    default: return false;
  }
}
/** a player is ready for the minigame that is shown */
export function ready(m: Match, k: number): boolean { if (m.phase !== 'intro' || !m.mini?.who.includes(k) || m.mini.ready.includes(k)) return false; m.mini.ready.push(k); return true; }
/** chosen beforehand, while the others play */
export function plan(m: Match, k: number, a: Answer & { fork?: number }): boolean { if (!m.p[k] || !a || typeof a !== 'object') return false; const o: Answer & { fork?: number } = {}; if (typeof a.item === 'string' && m.p[k]!.bag.includes(a.item as ItemId) && !itemOf(a.item).auto) o.item = a.item; if (int(a.to, 0, 3) && a.to !== k) o.to = a.to; if (int(a.num, 1, CLAW)) o.num = a.num; if (a.warp) o.warp = true; if (int(a.fork, 0, 999)) o.fork = a.fork; m.pre[k] = Object.keys(o).length ? o : null; return true; }
export const spaceName: Record<SpaceKind, string> = { coin: '코인 칸', loss: '손해 칸', item: '도구 칸', event: '사건 칸', duel: '결투 칸', dare: '모험 칸', start: '출발점' };
export { away, ways };
/** the spaces from one place to the shop by the shortest open way (for the arrows on the board) */
export function ribbonWay(m: Match, from: number): number[] { const seen = new Map<number, number>([[from, -1]]), q = [from]; while (q.length) { const a = q.shift()!; if (a === m.shop && a !== from) { const l: number[] = []; for (let s = a; s !== from && s >= 0; s = seen.get(s)!) l.unshift(s); return l; } for (const t of ways(m, a)) if (!seen.has(t)) { seen.set(t, a); q.push(t); } } return [m.shop]; }
