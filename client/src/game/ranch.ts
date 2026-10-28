// 포켓몬 목장 (B5): the old day-care pen on 2번 도로. Box Pokemon left there (not the adventure party) wander the
// grass; talk to one and it answers in its own way, grows fonder of you the longer it has stayed, and now and then
// has found something for you (once a day each).
import type { Meta, Mon } from './types';

export const RANCH_MAP = 'asdal/route2';
export const RANCH_MAX = 8;
/** Where each of them starts (walkable grass inside the pen). */
export const RANCH_SPOTS: [number, number][] = [[38, 1], [53, 0], [40, 0], [55, 1], [39, 2], [57, 2], [54, 2], [58, 0]];   // clear of the pond in the middle

export interface Ranch { uids: string[]; at: Record<string, number>; gift?: Record<string, number> }
export const ranch = (meta: Meta): Ranch => meta.asdal?.ranch ?? { uids: [], at: {} };
const box = (meta: Meta) => meta.storage?.mons ?? [];
/** Box Pokemon that may go to the ranch: not in the adventure party (the first six). */
export const leavable = (meta: Meta) => box(meta).slice(6);
/** Who is at the ranch now (a Pokemon moved into the party since is not). */
export const atRanch = (meta: Meta): Mon[] => ranch(meta).uids.map(u => leavable(meta).find(m => m.uid === u)).filter((m): m is Mon => !!m);

export function toggle(meta: Meta, uid: string, now = Date.now()): boolean {
  const a = (meta.asdal ??= {});
  const r = (a.ranch ??= { uids: [], at: {} });
  r.uids = r.uids.filter(u => leavable(meta).some(m => m.uid === u));
  if (r.uids.includes(uid)) { r.uids = r.uids.filter(u => u !== uid); delete r.at[uid]; return true; }
  if (r.uids.length >= RANCH_MAX || !leavable(meta).some(m => m.uid === uid)) return false;
  r.uids.push(uid);
  r.at[uid] = now;
  return true;
}

const GIFTS: [string, number][] = [['oranberry', 3], ['pechaberry', 2], ['greatball', 2], ['superpotion', 1], ['won', 800], ['ultraball', 1], ['won', 2000], ['sitrusberry', 1]];
const DAY = 86_400_000;
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

/** Talking to one at the ranch: friendship for the time it has stayed (2 an hour, up to a day's worth),
 * and maybe something it found today. */
export function visit(meta: Meta, uid: string, now = Date.now()): { gained: number; gift: [string, number] | null } {
  const r = ranch(meta), m = atRanch(meta).find(x => x.uid === uid);
  if (!m) return { gained: 0, gift: null };
  const hours = Math.min(24, Math.floor((now - (r.at[uid] ?? now)) / 3600_000));
  const before = m.friendship ?? 70;
  m.friendship = Math.min(255, before + hours * 2);
  if (hours) r.at[uid] = now;
  const day = Math.floor(now / DAY);
  let gift: [string, number] | null = null;
  if ((r.gift?.[uid] ?? -1) !== day) {
    (r.gift ??= {})[uid] = day;
    if (hash(uid + day) % 100 < 35) gift = GIFTS[hash(day + uid) % GIFTS.length]!;
  }
  if (gift) {
    const a = (meta.asdal ??= {});
    if (gift[0] === 'won') a.money = (a.money ?? 0) + gift[1];
    else { const bag = (a.bag ??= {}); bag[gift[0]] = (bag[gift[0]] ?? 0) + gift[1]; }
  }
  if (meta.asdal) meta.asdal.ranch = r;
  return { gained: m.friendship - before, gift };
}

/** How it greets you, by how fond of you it is. */
export function mood(m: Mon): 0 | 1 | 2 | 3 {
  const f = m.friendship ?? 70;
  return f >= 220 ? 3 : f >= 150 ? 2 : f >= 90 ? 1 : 0;
}
