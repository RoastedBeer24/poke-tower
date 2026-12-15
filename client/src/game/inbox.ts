// 알림함 (X menu): things that happened while you were looking elsewhere. Two kinds only (owner's call): TP that a daily
// cap cut off and paid the next day (tp.ts settleCarry), and achievements earned (meta.ts checkAchievements).
// meta.inbox keeps the newest INBOX_CAP, oldest first; each notice's `read` = opened (meta.inboxRead: old saves' last opening).
// Cloud sync (saveSync.ts rule 'inbox'): union by id, by time, capped; inboxRead = max.
import type { Meta } from './types';

export type InboxKind = 'carry' | 'ach';
/** `read`: opened in the inbox on some device (kept through merges, so a notice synced in later still counts as new). */
export interface InboxItem { id: string; at: number; kind: InboxKind; text: string; tp?: number; read?: boolean }
export const INBOX_CAP = 100;

let seq = 0;
/** Adds a notice (the oldest ones drop past INBOX_CAP). */
/** `key` = what the notice is about (an achievement id, a carry day): the same thing noted on two devices is one notice. */
export function addInbox(meta: Meta, kind: InboxKind, text: string, tp?: number, at = Date.now(), key?: string): InboxItem {
  const id = key ? `${kind}:${key}` : `${kind}:${at.toString(36)}:${(seq++ % 1296).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const item: InboxItem = { id, at, kind, text, ...(tp ? { tp } : {}) };
  if (key && meta.inbox?.some(i => i.id === id)) return item;
  const list = (meta.inbox ??= []);
  list.push(item);
  if (list.length > INBOX_CAP) list.splice(0, list.length - INBOX_CAP);
  return item;
}

/** Notices newer than the last time the inbox was opened. */
export const isUnread = (meta: Meta, i: InboxItem) => !i.read && i.at > (meta.inboxRead ?? 0);
export const unreadCount = (meta: Meta) => (meta.inbox ?? []).filter(i => isUnread(meta, i)).length;

/** Opening the inbox reads everything in it. */
export function markInboxRead(meta: Meta) {
  for (const i of meta.inbox ?? []) i.read = true;
}

/** Two devices' inboxes as one: every notice once (by id), oldest first, the newest INBOX_CAP. */
export function mergeInbox(a: InboxItem[] | undefined, b: InboxItem[] | undefined): InboxItem[] {
  const seen = new Set<string>();
  const out: InboxItem[] = [];
  const read = new Set([...(a ?? []), ...(b ?? [])].filter(i => i?.read).map(i => i.id));
  for (const i of [...(a ?? []), ...(b ?? [])]) if (i && typeof i.id === 'string' && !seen.has(i.id)) { seen.add(i.id); out.push(read.has(i.id) ? { ...i, read: true } : i); }
  out.sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return out.slice(-INBOX_CAP);
}
