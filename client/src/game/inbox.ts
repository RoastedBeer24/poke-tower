// 알림함 (X menu): things that happened while you were looking elsewhere: TP that a daily cap cut off and paid the next
// day (tp.ts settleCarry), achievements earned (meta.ts checkAchievements), and gifts (`gift` TP attached, claimed with
// the notice's 받기 button: `got`; an unclaimed gift is never dropped by the cap and keeps the badge lit).
// meta.inbox keeps the newest INBOX_CAP, oldest first; each notice's `read` = opened (meta.inboxRead: old saves' last opening).
// Cloud sync (saveSync.ts rule 'inbox'): union by id, by time, capped; inboxRead = max.
import type { Meta } from './types';

/** `note` = 마이 하우스 news (crops ripe, a 가공기 batch done: game/home.ts homeNews). */
export type InboxKind = 'carry' | 'ach' | 'gift' | 'note';
/** `read`: opened in the inbox on some device (kept through merges, so a notice synced in later still counts as new). */
export interface InboxItem { id: string; at: number; kind: InboxKind; text: string; tp?: number; read?: boolean; gift?: number; got?: boolean; /** ores that come with the gift (새 마이 하우스's refund) */ ore?: Partial<Record<string, number>>; /** 카드 배틀's 베이직팩 that come with it */ packs?: number }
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
  meta.inbox = capInbox(list);
  return item;
}
/** An unclaimed gift. */
export const isGiftWaiting = (i: InboxItem) => (!!i.gift || !!i.ore || !!i.packs) && !i.got;
/** The newest INBOX_CAP notices, but unclaimed gifts always stay. */
function capInbox(list: InboxItem[]): InboxItem[] {
  let drop = list.length - INBOX_CAP;
  if (drop <= 0) return list;
  return list.filter(i => (drop > 0 && !isGiftWaiting(i) ? (drop--, false) : true));
}
/** A gift with TP to claim: `key` makes it once per save (both devices make the same one). */
export function addGift(meta: Meta, key: string, text: string, tp: number, at = Date.now(), ore?: InboxItem['ore']) {
  const item = addInbox(meta, 'gift', text, undefined, at, key);
  const kept = meta.inbox?.find(i => i.id === item.id);
  if (kept && kept.gift === undefined) { kept.gift = tp; if (ore && Object.keys(ore).length) kept.ore = { ...ore }; }
}
/** The skill remake's apology gift (game/skills.ts migrateSkills). */
export const SKILL_GIFT_TP = 5000;
export const giveSkillGift = (meta: Meta) =>
  addGift(meta, 'skills2', `직업 기술이 새로 바뀌어 배운 기술을 모두 되돌렸어요. 대장장이·채광·낚시·농사 기술을 플레이어 창(X 메뉴 「직업 기술」)에서 다시 골라 주세요. 미안한 마음을 담아 ${SKILL_GIFT_TP.toLocaleString()} TP를 보내요.`, SKILL_GIFT_TP);
/** Claim a gift (its ores go into the smithy's store): returns its TP (the caller pays it: tp.ts imports this file), 0 if there is none to claim. */
export function claimGift(meta: Meta, id: string): number {
  const i = meta.inbox?.find(x => x.id === id);
  if (!i || !isGiftWaiting(i)) return 0;
  i.got = true;
  i.read = true;
  if (i.ore) { const f = ((meta.works ??= {}).forge ??= { ore: {}, xp: 0, goods: [] }), o = f.ore as Record<string, number>; for (const k in i.ore) o[k] = (o[k] ?? 0) + i.ore[k]!; }
  if (i.packs) { const t = meta.tcg?.v === 2 ? meta.tcg : (meta.tcg = { v: 2 }); t.packs = (t.packs ?? 0) + i.packs; }
  return i.gift ?? 0;
}
/** Sent to everybody once, new players too. A new one = one more line; `meta.mail` keeps the ids handed over (a claimed notice may drop out of the full inbox, it must not come again). */
export const MAIL: { id: string; text: string; packs: number }[] = [
  { id: 'basepacks50', text: '모두에게 드리는 선물이에요! 「포켓몬 카드 배틀」의 베이직팩 50개를 보내요. 게임코너 카드 카운터에서 「포켓몬 카드 배틀」을 열고 「카드 팩」 탭에서 뜯을 수 있어요.', packs: 50 },
];
export function sendMail(meta: Meta, at = Date.now()) {
  for (const l of MAIL) if (!meta.mail?.includes(l.id)) {
    meta.mail = [...(meta.mail ?? []), l.id];
    const id = addInbox(meta, 'gift', l.text, undefined, at, l.id).id, i = meta.inbox?.find(x => x.id === id);
    if (i) i.packs = l.packs;
  }
}

/** Notices newer than the last time the inbox was opened. */
export const isUnread = (meta: Meta, i: InboxItem) => isGiftWaiting(i) || (!i.read && i.at > (meta.inboxRead ?? 0));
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
  const got = new Set([...(a ?? []), ...(b ?? [])].filter(i => i?.got).map(i => i.id));
  for (const i of [...(a ?? []), ...(b ?? [])]) if (i && typeof i.id === 'string' && !seen.has(i.id)) {
    seen.add(i.id);
    out.push(read.has(i.id) || got.has(i.id) ? { ...i, ...(read.has(i.id) ? { read: true } : {}), ...(got.has(i.id) ? { got: true } : {}) } : i);
  }
  out.sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return capInbox(out);
}
