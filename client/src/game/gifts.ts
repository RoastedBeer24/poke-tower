// 친구 선물: TP, farm goods, catch balls and furniture sent to a mutual friend (server /gifts, migration 0013).
// The sender's game takes the things at once and keeps the gift in `meta.giftOut` (by id) until the server says what
// became of it: taken by the friend, or cancelled by the sender (then the things come back, on the device that cancelled).
// A gift whose send never got an answer stays 'pending' and is sent again with the same id (the server answers a repeat
// with the gift as it is), or comes back if the server refused it. The receiver takes a gift with a token; its id goes into
// `meta.giftGot`, so the same gift is never paid twice. Pure rules here; the network calls are in ui/gifts.ts.
import type { Meta } from './types';
import { addTp, payTp, tpText } from './tp';
import { homeOf, giveItem, heldItem, spendItem, itemKind, itemName, decorFree, DECOR } from './home';

/** A good's item id from a gift's `item`: 'leek', or 'leek_s1' / '_s2' / '_s3' for its 은별 / 금별 / 프리즘별 ones (the server takes a-z, 0-9 and _ only). */
export const giftGoodId = (item: string) => `good:${item.replace(/_s([123])$/, '+$1')}`;
export const goodGiftKey = (id: string) => id.slice(5).replace('+', '_s');
import { ballsOf, ballCount, CATCH_BALLS, type BallId } from './catch';
import { noteStat } from './stats';

export type GiftKind = 'tp' | 'good' | 'ball' | 'decor';
export interface GiftThing { kind: GiftKind; item: string; n: number }
export type GiftState = 'pending' | 'sent' | 'taken' | 'cancelled' | 'refused';
export interface GiftOut extends GiftThing { id: string; to: string; note?: string; at: number; st: GiftState }
export interface GiftIn extends GiftThing { id: string; from: string; note: string; at: number }

/** The fewest TP one gift carries, and the most of each kind (the server checks the same caps). */
export const GIFT_MIN_TP = 100;
export const GIFT_MAX: Record<GiftKind, number> = { tp: 100_000, good: 999, ball: 99, decor: 10 };
/** Finished gifts kept in `giftOut` (the waiting ones are always kept). */
const KEEP_DONE = 30;

export const giftsOut = (meta: Meta) => (meta.giftOut ??= {});

/** What a gift is called: 「몬스터볼 3개」, 「5,000 TP」. */
export function giftName(g: GiftThing): string {
  switch (g.kind) {
    case 'tp': return tpText(g.n);
    case 'good': return `${itemKind(giftGoodId(g.item)) ? itemName(giftGoodId(g.item)) : g.item} ${g.n}개`;
    case 'ball': return `${CATCH_BALLS[g.item as BallId]?.name ?? g.item} ${g.n}개`;
    case 'decor': return `${DECOR[g.item]?.name ?? g.item} ${g.n}개`;
  }
}

/** How many of this thing the player can give away now (furniture: only pieces that are not placed). */
export function giftable(meta: Meta, kind: GiftKind, item: string): number {
  switch (kind) {
    case 'tp': return Math.floor(meta.tp ?? 0);
    case 'good': return heldItem(homeOf(meta), giftGoodId(item));
    case 'ball': return ballCount(meta, item as BallId);
    case 'decor': return Math.max(0, decorFree(homeOf(meta), item));
  }
}

/** Why this gift can't be sent, or null. */
export function giftProblem(meta: Meta, g: GiftThing): string | null {
  if (!Number.isInteger(g.n) || g.n < 1) return '수량을 정해 주세요.';
  if (g.kind === 'tp' && g.n < GIFT_MIN_TP) return `TP는 ${GIFT_MIN_TP} 이상 보낼 수 있어요.`;
  if (g.n > GIFT_MAX[g.kind]) return `한 번에 ${GIFT_MAX[g.kind].toLocaleString()}까지 보낼 수 있어요.`;
  if (g.kind === 'good' && !itemKind(giftGoodId(g.item))) return '보낼 수 없는 물건이에요.';
  if (g.kind === 'ball' && !(g.item in CATCH_BALLS)) return '보낼 수 없는 볼이에요.';
  if (g.kind === 'decor' && (!DECOR[g.item] || DECOR[g.item]!.gift)) return '보낼 수 없는 가구예요.';
  if (giftable(meta, g.kind, g.item) < g.n) return '가진 것이 모자라요.';
  return null;
}

function take(meta: Meta, g: GiftThing): boolean {
  if (giftProblem(meta, g)) return false;
  const h = homeOf(meta);
  switch (g.kind) {
    case 'tp': return payTp(meta, g.n, 'gift');
    case 'good': return spendItem(h, giftGoodId(g.item), g.n) === g.n;
    case 'ball': { const b = ballsOf(meta); b[g.item as BallId] = (b[g.item as BallId] ?? 0) - g.n; return true; }
    case 'decor': { h.decor[g.item] = (h.decor[g.item] ?? 0) - g.n; if (!h.decor[g.item]) delete h.decor[g.item]; return true; }
  }
}
/** Gives a gift's things to this player (a received gift, or one of mine coming back). */
export function giveThing(meta: Meta, g: GiftThing, src: 'gift' | 'back') {
  switch (g.kind) {
    case 'tp': if (src === 'gift') addTp(meta, g.n, 'gift'); else meta.tp = (meta.tp ?? 0) + g.n; break;
    case 'good': giveItem(homeOf(meta), giftGoodId(g.item), g.n); break;
    case 'ball': { const b = ballsOf(meta); b[g.item as BallId] = (b[g.item as BallId] ?? 0) + g.n; break; }
    case 'decor': { const h = homeOf(meta); h.decor[g.item] = (h.decor[g.item] ?? 0) + g.n; break; }
  }
}

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join('') + Date.now().toString(36);

/** Takes the things and notes the gift as waiting to be sent. Returns it, or the reason it can't go. */
export function packGift(meta: Meta, to: string, g: GiftThing, note = '', now = Date.now()): GiftOut | { error: string } {
  const why = giftProblem(meta, g);
  if (why) return { error: why };
  if (!to) return { error: '받을 친구를 골라 주세요.' };
  if (!take(meta, g)) return { error: '가진 것이 모자라요.' };
  const out: GiftOut = { id: newId(), to, kind: g.kind, item: g.kind === 'tp' ? 'tp' : g.item, n: g.n, at: now, st: 'pending', ...(note.trim() ? { note: note.trim().slice(0, 60) } : {}) };
  giftsOut(meta)[out.id] = out;
  noteStat(meta, 'giftSent');
  trimOut(meta);
  return out;
}

/** The server's word on one of my gifts. Things come back only when it was refused or I cancelled it here (`back`). */
export function settleOut(meta: Meta, id: string, st: GiftState, back = false): boolean {
  const g = meta.giftOut?.[id];
  if (!g || g.st === st || g.st === 'taken' || g.st === 'cancelled' || g.st === 'refused') return false;
  const returns = st === 'refused' || (st === 'cancelled' && back);
  g.st = st;
  if (returns) giveThing(meta, g, 'back');
  trimOut(meta);
  return returns;
}

/** A cloud merge: a gift that came back on BOTH devices since the base (refused, or cancelled) was given back twice;
 *  the second return is taken again from the merged save. */
export function fixGiftMerge(meta: Meta, base?: Meta, a?: Meta, b?: Meta) {
  const back = (m: Meta | undefined, id: string) => ['refused', 'cancelled'].includes(m?.giftOut?.[id]?.st ?? '');
  for (const [id, g] of Object.entries(a?.giftOut ?? {})) {
    if (back(base, id) || !back(a, id) || !back(b, id) || !base?.giftOut?.[id]) continue;
    // a cancel without its things back (taken meanwhile) gave nothing: only count it when both copies gave them
    if (g.st === 'cancelled' && b?.giftOut?.[id]?.st === 'cancelled') { take(meta, g); continue; }
    if (g.st === 'refused' || b?.giftOut?.[id]?.st === 'refused') take(meta, g);
  }
}

/** Pays a received gift once (its id is kept in `giftGot`). False if this save already took it. */
export function receiveGift(meta: Meta, g: GiftIn): boolean {
  const got = (meta.giftGot ??= []);
  if (got.includes(g.id)) return false;
  got.push(g.id);
  if (got.length > 300) got.splice(0, got.length - 300);
  giveThing(meta, g, 'gift');
  noteStat(meta, 'giftGot');
  return true;
}

function trimOut(meta: Meta) {
  const all = Object.values(giftsOut(meta));
  const done = all.filter(g => g.st !== 'pending' && g.st !== 'sent').sort((a, b) => b.at - a.at);
  for (const g of done.slice(KEEP_DONE)) delete meta.giftOut![g.id];
}

/** My gifts still waiting for an answer (pending = to send again) or for the friend. */
export const waitingOut = (meta: Meta) => Object.values(meta.giftOut ?? {}).filter(g => g.st === 'pending' || g.st === 'sent').sort((a, b) => b.at - a.at);
export const stateText: Record<GiftState, string> = { pending: '보내는 중', sent: '받기 전', taken: '받음', cancelled: '돌려받음', refused: '보내지 못해 돌려받음' };
