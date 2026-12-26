// 대장간 의뢰 게시판 (owner's call, 2026-12): one board for everyone online, first come first served. The board is a pure
// function of the clock: BOARD lists the kinds of commission, each with a few slots that are re-posted every `every`
// minutes (staggered, so the board changes a little at a time; repairs every minute, the biggest every 30). An order's
// id names its kind, slot and posting (`kind:slot:epoch`), so every device and the server agree on what it asks and pays.
// Taking one: the server (server/src/index.ts /forge*) records who took it first (a repair is claimed while it is worked);
// offline and when the server can't be reached the local list `ForgeState.taken` keeps the same rules for this save.
// No daily cap (owner's call, 2026-12).
import type { Meta } from './types';
import { addTp, today } from './tp';
import { noteStat } from './stats';
import { gainXp, ranksOf } from './skills';
import { homeOf, decorFree } from './home';
import {
  RECIPES, ORES, GRADES, isBar, findRecipe, forgeOf, madeGoods, takeMade, gradeOf, tuning, smithSkills, levelOf, type Ore, type Recipe, type ForgeState,
} from './forge';

export type Kind = 'repair' | 'order' | 'rush' | 'bulk' | 'held' | 'ore' | 'coal' | 'decor' | 'fine' | 'big';
export interface KindDef { name: string; slots: number; every: number; mult: number; desc: string }
/** The kinds of commission: how many on the board, how often each is re-posted (minutes) and what it pays. */
export const BOARD: Record<Kind, KindDef> = {
  repair: { name: '수리', slots: 3, every: 1, mult: 1, desc: '무뎌진 물건을 숫돌에 갈고 다시 두드려요. 솜씨만큼 사례가 달라요.' },
  rush: { name: '급한 주문', slots: 2, every: 5, mult: 2.4, desc: '지금 당장 필요하대요. 금방 내려가요.' },
  order: { name: '주문', slots: 4, every: 10, mult: 1.8, desc: '물건 하나를 원해요.' },
  ore: { name: '광석 납품', slots: 2, every: 10, mult: 1.6, desc: '캔 광석을 그대로 넘겨요.' },
  coal: { name: '석탄 납품', slots: 1, every: 15, mult: 2.2, desc: '공방과 목욕탕에서 땔 석탄을 한 짐 가득.' },
  held: { name: '지닌 물건 주문', slots: 2, every: 15, mult: 1.6, desc: '트레이너가 포켓몬에게 지닐 물건을 찾아요.' },
  bulk: { name: '묶음 주문', slots: 2, every: 20, mult: 2.0, desc: '같은 물건 여러 개를 한꺼번에.' },
  decor: { name: '가구 주문', slots: 1, every: 20, mult: 2.0, desc: '마이 하우스 가구로 만든 것을 넘겨요.' },
  fine: { name: '명품 주문', slots: 1, every: 30, mult: 2.6, desc: '명품만 받아요. 그만큼 후해요.' },
  big: { name: '큰 의뢰', slots: 1, every: 30, mult: 2.2, desc: '여러 물건을 한꺼번에. 다 갖추면 넉넉히 받아요.' },
};
export const KINDS = Object.keys(BOARD) as Kind[];

/** A line of an order: goods of a grade (recipe), held items (recipe with `held`), furniture (recipe with `decor`) or ore. */
export interface Line { recipe?: string; ore?: Ore; min: number; n: number }
export interface BoardOrder { id: string; kind: Kind; client: string; lines: Line[]; pay: number; ends: number; lv: number }

const CLIENTS = ['석공 재혁', '타워 관리인', '광장 상인', '배틀 시설 접수원', '게임코너 사장', '연구소 조수', '마트 점원', '원예 할머니',
  '낚시의 집 주인', '광산 안내인', '스카우트 담당자', '카페 점장', '광장 축제 위원회', '도감 연구소', '배틀타워 관리인', '여행하는 트레이너'];
/** What a raw ore is worth to a client (silver, gold and gems aren't sold in the shop). */
export const ORE_VALUE: Record<Ore, number> = { iron: 25, copper: 30, coal: 10, silver: 60, gold: 120, gem: 150, magma: 140, moon: 220,
  bar_iron: 80, bar_copper: 90, bar_silver: 150, bar_gold: 280, geode: 100 };
const MULT = [0.7, 1, 1.4, 2];
/** A piece's worth to a client at grade g (held items and furniture, which the counter doesn't buy, by their ores). */
export const pieceWorth = (r: Recipe, g: number) =>
  (r.price || Math.round(Object.entries(r.needs).reduce((a, [o, n]) => a + ORE_VALUE[o as Ore] * (n ?? 0), 0) * 2 + 30 * r.level + 40)) * MULT[g]!;
const REPAIRABLE = ['nails', 'sickle', 'bell', 'mirror', 'silverbell'];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const rng = (seed: number) => { let s = seed || 1; return () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296); };
const pick = <T>(rnd: () => number, l: T[]) => l[Math.floor(rnd() * l.length)]!;
const MIN = 60_000;
/** Slot i of a kind is re-posted at its own offset within the period (the board changes a little at a time). */
const offsetOf = (k: Kind, i: number) => (hash(`${k}#${i}`) % (BOARD[k].every * 60)) * 1000;
const epochAt = (k: Kind, i: number, now: number) => Math.floor((now + offsetOf(k, i)) / (BOARD[k].every * MIN));

const goods = RECIPES.filter(r => !r.key && !r.held && !r.decor && !r.tool && !r.spr && !r.gear && !r.unit && !r.bar && !r.ball);
const helds = RECIPES.filter(r => !!r.held);
const decors = RECIPES.filter(r => !!r.decor);

/** The order with this id (null for a malformed one): the same on every device and the server. */
export function orderById(id: string): BoardOrder | null {
  const m = /^([a-z]+):(\d{1,2}):(\d{1,9})$/.exec(id);
  if (!m || !(m[1]! in BOARD)) return null;
  const kind = m[1] as Kind, slot = +m[2]!, epoch = +m[3]!, d = BOARD[kind];
  if (slot >= d.slots) return null;
  const rnd = rng(hash(id));
  const client = pick(rnd, CLIENTS);
  const grade = () => Math.min(3, Math.floor(rnd() * rnd() * 4));   // mostly the lower grades
  let lines: Line[];
  let pay = 0;
  if (kind === 'repair') {
    const r = findRecipe(pick(rnd, REPAIRABLE))!;
    lines = [{ recipe: r.id, min: 1 + Math.floor(rnd() * 2), n: 1 }];
    pay = Math.round(r.price * 0.6 + 40);
  } else if (kind === 'coal') {
    const n = 10 + Math.floor(rnd() * 11);
    lines = [{ ore: 'coal', min: 0, n }];
    pay = Math.round(ORE_VALUE.coal * n * d.mult);
  } else if (kind === 'ore') {
    const o = pick(rnd, (Object.keys(ORES) as Ore[]).filter(x => !isBar(x) && x !== 'geode'));   // 원석 are for appraising (and kept out so the pool stays as it was)
    const n = ORE_VALUE[o] >= 120 ? 1 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 6);
    lines = [{ ore: o, min: 0, n }];
    pay = Math.round(ORE_VALUE[o] * n * d.mult);
  } else if (kind === 'big') {
    const k = 2 + Math.floor(rnd() * 2);
    lines = [];
    for (let j = 0; j < k; j++) {
      const r = pick(rnd, goods);
      if (!lines.some(l => l.recipe === r.id)) lines.push({ recipe: r.id, min: grade(), n: 2 + Math.floor(rnd() * 3) });
    }
    pay = 500;
  } else {
    const pool = kind === 'held' ? helds : kind === 'decor' ? decors : goods;
    const r = pick(rnd, pool);
    const n = kind === 'bulk' ? 3 + Math.floor(rnd() * 4) : kind === 'held' ? 1 + Math.floor(rnd() * 3) : 1;
    lines = [{ recipe: r.id, min: kind === 'fine' ? 3 : kind === 'held' || kind === 'decor' ? 0 : grade(), n }];
  }
  if (kind !== 'repair' && kind !== 'ore' && kind !== 'coal') {
    pay += lines.reduce((a, l) => a + pieceWorth(findRecipe(l.recipe!)!, l.min) * l.n, 0) * d.mult + (kind === 'order' || kind === 'rush' ? 30 : 0);
  }
  const lv = Math.max(0, ...lines.map(l => (l.recipe ? findRecipe(l.recipe)!.level : 0)));
  const ends = (epoch + 1) * d.every * MIN - offsetOf(kind, slot);
  return { id, kind, client, lines, pay: Math.round(pay), ends, lv };
}

/** Every order on the board now. */
export function boardAt(now = Date.now()): BoardOrder[] {
  const out: BoardOrder[] = [];
  for (const k of KINDS) for (let i = 0; i < BOARD[k].slots; i++) out.push(orderById(`${k}:${i}:${epochAt(k, i, now)}`)!);
  return out;
}

// --- this save's side ---
const rank = (meta: Meta, id: string) => ranksOf(meta, 'smith')[id] ?? 0;
/** What an order pays this save (the 입소문 / 의뢰 전문가 skills). */
/** The board's pay was cut to 70% (owner's call, 2026-12). */
export const BOARD_CUT = 0.7;
export const payOf = (meta: Meta, o: BoardOrder) => Math.round(o.pay * BOARD_CUT * (1 + 0.12 * rank(meta, 'word') + 0.06 * rank(meta, 'boardpro') + (rank(meta, 'tycoon') ? 0.1 : 0)));
/** Commissions finished today. */
export const doneToday = (f: ForgeState) => (f.board?.day === today() ? f.board.n : 0);
/** TP the board paid today. */
export const paidToday = (f: ForgeState) => (f.board?.day === today() ? f.board.tp ?? 0 : 0);
const isTaken = (f: ForgeState, id: string) => (f.taken ?? []).includes(id);
/** Note the order as done here (the list keeps the last 200: old ids are long off the board). */
function markDone(meta: Meta, id: string, pay: number) {
  const f = forgeOf(meta), day = today(), same = f.board?.day === day;
  f.taken = [...(f.taken ?? []).filter(x => x !== id), id].slice(-200);
  f.board = { day, n: (same ? f.board!.n : 0) + 1, tp: (same ? f.board!.tp ?? 0 : 0) + pay };
  noteStat(meta, 'orders');
}
/** Can line l be handed over now: goods of the grade, held items in the bag, unplaced furniture, ore. */
function haveLine(meta: Meta, l: Line): boolean {
  const f = forgeOf(meta);
  if (l.ore) return (f.ore[l.ore] ?? 0) >= l.n;
  const r = findRecipe(l.recipe!)!;
  if (r.held) return (meta.itemBag?.[r.held] ?? 0) >= l.n;
  if (r.decor) return (meta.home ? decorFree(meta.home, r.decor) : 0) >= l.n;
  return madeGoods(meta).filter(g => g.id === r.id && g.g >= l.min).reduce((a, g) => a + g.n, 0) >= l.n;
}
/** Why order o can't be handed over by this save now, or null. */
export function deliverBlock(meta: Meta, o: BoardOrder, now = Date.now()): string | null {
  const f = forgeOf(meta);
  if (now >= o.ends) return '내려갔어요';
  if (isTaken(f, o.id)) return '완료';
  if (o.kind === 'repair') return o.lv > levelOf(f.xp) ? `Lv.${o.lv + 1}부터` : null;
  return o.lines.every(l => haveLine(meta, l)) ? null : '물건 없음';
}
/** Hand over everything order o asks (the lowest grades that meet it first). Returns the TP paid (0 = refused). */
export function deliverOrder(meta: Meta, o: BoardOrder, now = Date.now()): number {
  if (o.kind === 'repair' || deliverBlock(meta, o, now)) return 0;
  const f = forgeOf(meta);
  let ratio = 0, pieces = 0;
  for (const l of o.lines) {
    if (l.ore) { f.ore[l.ore] = (f.ore[l.ore] ?? 0) - l.n; continue; }
    const r = findRecipe(l.recipe!)!;
    if (r.held) { meta.itemBag![r.held] = meta.itemBag![r.held]! - l.n; continue; }
    if (r.decor) { const h = homeOf(meta); h.decor[r.decor] = (h.decor[r.decor] ?? 0) - l.n; continue; }
    for (let k = 0; k < l.n; k++) {
      const g = takeMade(meta, r.id, l.min);
      ratio += MULT[Math.max(l.min, g)]! / MULT[l.min]!; pieces++;
    }
  }
  // A better piece than asked pays more, like the counter (the pay scales by the grade handed over).
  const pay = Math.round(payOf(meta, o) * (pieces ? ratio / pieces : 1));
  markDone(meta, o.id, pay);
  addTp(meta, pay, 'forge');
  gainXp(meta, 'smith', o.kind === 'big' ? 3 : 1);
  return pay;
}
/** A repair, finished with quality q: short of the grade asked, the client pays less. */
export function finishJob(meta: Meta, id: string, q: number): { pay: number; ok: boolean } {
  const f = forgeOf(meta), o = orderById(id);
  if (f.pending?.job === id) delete f.pending;
  if (!o || o.kind !== 'repair' || isTaken(f, id)) return { pay: 0, ok: false };
  const tu = tuning(smithSkills(meta)), g = gradeOf(q + tu.qBonus, tu.masterAt), min = o.lines[0]!.min, ok = g >= min;
  const pay = ok ? Math.round(payOf(meta, o) * MULT[g]! / MULT[min]!) : Math.round(payOf(meta, o) * 0.4);
  markDone(meta, id, pay);
  if (ok) gainXp(meta, 'smith', 1);
  addTp(meta, pay, 'forge');
  return { pay, ok };
}
/** A repair left on the grindstone by a reload: finished at the lowest quality (no re-rolling it by reloading). */
export function settleJob(meta: Meta): string | null {
  const id = forgeOf(meta).pending?.job;
  if (!id) return null;
  const { pay } = finishJob(meta, id, 0);
  return pay ? `중단된 수리를 마무리했다. 사례로 ${pay.toLocaleString()} TP를 받았다.` : null;
}
/** The order's lines in words. */
export const lineText = (l: Line) => {
  if (l.ore) return `${ORES[l.ore].name} ${l.n}개`;
  const r = findRecipe(l.recipe!)!;
  return `${r.name}${r.held || r.decor ? '' : ` (${GRADES[l.min]} 이상)`} ${l.n}개`;
};
