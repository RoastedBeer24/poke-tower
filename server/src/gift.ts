// 친구 선물: the shape check of a gift a player sends (pure, so tests can run it without the Worker). The client
// (game/gifts.ts) takes the things from the sender's save first; here only what keeps the table sane.
export const GIFT_KINDS = ['tp', 'good', 'ball', 'decor'] as const;
export type GiftKind = typeof GIFT_KINDS[number];
/** Most of one gift (TP / items), gifts one player may send a day, days a gift stays before it is dropped. */
export const GIFT_MAX: Record<GiftKind, number> = { tp: 100_000, good: 999, ball: 99, decor: 10 };
export const GIFTS_PER_DAY = 30;
export const GIFT_KEEP_MS = 30 * 86_400_000;
const ID = /^[a-z0-9]{8,32}$/;
const ITEM = /^[a-z0-9_]{1,24}$/;

export interface GiftPost { id: string; to: string; kind: GiftKind; item: string; n: number; note: string }
export function checkGift(b: unknown): GiftPost | { error: string } {
  if (!b || typeof b !== 'object') return { error: '선물 내용이 올바르지 않아요.' };
  const g = b as Record<string, unknown>;
  if (typeof g.id !== 'string' || !ID.test(g.id)) return { error: '선물 번호가 올바르지 않아요.' };
  if (typeof g.to !== 'string' || !g.to || g.to.length > 40) return { error: '받는 사람을 골라 주세요.' };
  if (typeof g.kind !== 'string' || !(GIFT_KINDS as readonly string[]).includes(g.kind)) return { error: '보낼 수 없는 선물이에요.' };
  const kind = g.kind as GiftKind;
  const item = kind === 'tp' ? 'tp' : g.item;
  if (typeof item !== 'string' || !ITEM.test(item)) return { error: '선물 내용이 올바르지 않아요.' };
  if (!Number.isInteger(g.n) || (g.n as number) < 1 || (g.n as number) > GIFT_MAX[kind]) return { error: '수량이 올바르지 않아요.' };
  const note = typeof g.note === 'string' ? g.note.trim().slice(0, 60) : '';
  return { id: g.id, to: g.to, kind, item, n: g.n as number, note };
}
