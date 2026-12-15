// 알림함 (X menu): things that happened while you were looking elsewhere. Two kinds only (owner's call): TP that a daily
// cap cut off and paid the next day (tp.ts settleCarry), and achievements earned (meta.ts checkAchievements).
// meta.inbox keeps the newest INBOX_CAP, oldest first; meta.inboxRead = the time the inbox was last opened.
// Cloud sync (saveSync.ts rule 'inbox'): union by id, by time, capped; inboxRead = max.
import type { Meta } from './types';

export type InboxKind = 'carry' | 'ach';
export interface InboxItem { id: string; at: number; kind: InboxKind; text: string; tp?: number }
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
export const unreadCount = (meta: Meta) => (meta.inbox ?? []).filter(i => i.at > (meta.inboxRead ?? 0)).length;

/** Opening the inbox reads everything in it. */
export function markInboxRead(meta: Meta, now = Date.now()) {
  const last = (meta.inbox ?? []).reduce((m, i) => Math.max(m, i.at), 0);
  meta.inboxRead = Math.max(meta.inboxRead ?? 0, last, now);
}

/** Two devices' inboxes as one: every notice once (by id), oldest first, the newest INBOX_CAP. */
export function mergeInbox(a: InboxItem[] | undefined, b: InboxItem[] | undefined): InboxItem[] {
  const seen = new Set<string>();
  const out: InboxItem[] = [];
  for (const i of [...(a ?? []), ...(b ?? [])]) if (i && typeof i.id === 'string' && !seen.has(i.id)) { seen.add(i.id); out.push(i); }
  out.sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return out.slice(-INBOX_CAP);
}
