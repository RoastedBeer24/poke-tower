// 친구 소식: the shape check of a feed event a player posts (pure, so tests can run it without the Worker).
// The client (game/feed.ts) makes the events and writes the Korean lines; here only what keeps the table sane.

export const FEED_KINDS = ['streak', 'ach', 'scout', 'house', 'boss'] as const;
export type FeedKind = typeof FEED_KINDS[number];
/** Events one player may post a day (more are answered but dropped), events read, days kept. */
export const FEED_PER_DAY = 30;
export const FEED_READ = 50;
export const FEED_KEEP_MS = 14 * 86_400_000;
export const FEED_MAX_BYTES = 300;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const KEY = /^[a-z][a-z0-9]{0,7}$/;

/** The event's data as JSON to store, or the reason it is refused. Data = a flat record of short strings / numbers. */
export function checkFeedPost(kind: unknown, data: unknown): { kind: FeedKind; data: string } | { error: string } {
  if (typeof kind !== 'string' || !(FEED_KINDS as readonly string[]).includes(kind)) return { error: '알 수 없는 소식이에요.' };
  if (!isObj(data)) return { error: '소식 내용이 올바르지 않아요.' };
  const keys = Object.keys(data);
  if (!keys.length || keys.length > 8) return { error: '소식 내용이 올바르지 않아요.' };
  for (const k of keys) {
    const v = data[k];
    if (!KEY.test(k)) return { error: '소식 내용이 올바르지 않아요.' };
    if (typeof v === 'number') { if (!Number.isFinite(v) || Math.abs(v) > 1e9) return { error: '소식 내용이 올바르지 않아요.' }; }
    else if (typeof v !== 'string' || v.length > 40) return { error: '소식 내용이 올바르지 않아요.' };
  }
  const json = JSON.stringify(Object.fromEntries(keys.sort().map(k => [k, data[k]])));
  if (json.length > FEED_MAX_BYTES) return { error: '소식이 너무 길어요.' };
  return { kind: kind as FeedKind, data: json };
}
