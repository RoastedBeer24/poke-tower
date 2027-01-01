// 알림함 (game/inbox.ts): cap, read marks, cloud merge; where notices come from (settleCarry, checkAchievements);
// 친구 소식 (game/feed.ts): which events are shared, their lines, and the server's shape check (server/src/feed.ts).
import { describe, it, expect } from 'vitest';
import { addInbox, unreadCount, markInboxRead, mergeInbox, INBOX_CAP, sendMail, claimGift, isGiftWaiting, MAIL, type InboxItem } from '../src/game/inbox';
import { mergeSaves } from '../src/game/saveSync';
import { settleCarry } from '../src/game/tp';
import { checkAchievements, onAchievements } from '../src/game/meta';
import { facilityPost, achPosts, scoutPost, housePost, feedText, readableFeed } from '../src/game/feed';
import { checkFeedPost, FEED_KINDS } from '../../server/src/feed';
import { ACHIEVEMENTS } from '../src/game/achievements';
import type { Meta, SaveSlot, Mon } from '../src/game/types';

const meta = (m: Partial<Meta> = {}): Meta => ({ seen: [], caught: [], starters: [], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, ...m });
const save = (m: Partial<Meta>, at: number): SaveSlot => ({ slot: 0, character: { name: '레드', avatar: 'hero_m' }, meta: meta(m), updatedAt: at, version: 5 });
const item = (id: string, at: number): InboxItem => ({ id, at, kind: 'ach', text: id });

describe('알림함', () => {
  it('keeps the newest 100, oldest first', () => {
    const m = meta();
    for (let i = 0; i < INBOX_CAP + 15; i++) addInbox(m, 'ach', `n${i}`, 0, 1000 + i);
    expect(m.inbox).toHaveLength(INBOX_CAP);
    expect(m.inbox![0].text).toBe('n15');
    expect(m.inbox![INBOX_CAP - 1].text).toBe(`n${INBOX_CAP + 14}`);
    expect(new Set(m.inbox!.map(i => i.id)).size).toBe(INBOX_CAP);
  });
  it('counts unread since the last opening; opening reads all', () => {
    const m = meta();
    addInbox(m, 'carry', 'a', 100, 1000);
    addInbox(m, 'ach', 'b', 0, 2000);
    expect(unreadCount(m)).toBe(2);
    markInboxRead(m);
    expect(unreadCount(m)).toBe(0);
    addInbox(m, 'ach', 'c', 0, 3000);
    expect(unreadCount(m)).toBe(1);
    expect(m.inbox![0].tp).toBe(100);
    expect(m.inbox![1].tp).toBeUndefined();
  });
  it('a gift to everybody: once a save, never again after it dropped out of the full inbox', () => {
    const m = meta(); sendMail(m, 1); sendMail(m, 2);
    const g = m.inbox!.filter(i => i.packs); expect(g).toHaveLength(MAIL.length); expect(g[0]!.packs).toBe(50);
    expect(claimGift(m, g[0]!.id)).toBe(0); expect(m.tcg).toEqual({ v: 2, packs: 50 }); claimGift(m, g[0]!.id); expect(m.tcg!.packs).toBe(50); expect(isGiftWaiting(g[0]!)).toBe(false);
    for (let i = 0; i < INBOX_CAP; i++) addInbox(m, 'ach', `n${i}`, 0, 1000 + i); expect(m.inbox!.some(i => i.packs)).toBe(false); sendMail(m); expect(m.inbox!.some(i => i.packs)).toBe(false);
  });
  it('a gift to everybody claimed on two devices counts once', () => {
    const base = save({}, 1), a = structuredClone(base), b = structuredClone(base); for (const s of [a, b]) { sendMail(s.meta, s === a ? 5 : 6); claimGift(s.meta, `gift:${MAIL[0]!.id}`); }
    const r = mergeSaves(base, a, b); expect(r.conflicts).toEqual([]); expect(r.slot.meta.tcg!.packs).toBe(50); expect(r.slot.meta.mail).toEqual(MAIL.map(x => x.id)); expect(r.slot.meta.inbox!.filter(i => i.packs)).toHaveLength(1);
    const c = structuredClone(base); sendMail(c.meta, 7); const q = mergeSaves(base, a, c); expect(q.slot.meta.tcg!.packs).toBe(50);
  });
  it('merges two devices: union by id, by time, capped', () => {
    const a = [item('x', 1), item('y', 5), item('z', 9)];
    const b = [item('y', 5), item('w', 3)];
    expect(mergeInbox(a, b).map(i => i.id)).toEqual(['x', 'w', 'y', 'z']);
    const many = Array.from({ length: 80 }, (_, i) => item(`a${i}`, i * 2));
    const more = Array.from({ length: 80 }, (_, i) => item(`b${i}`, i * 2 + 1));
    const m = mergeInbox(many, more);
    expect(m).toHaveLength(INBOX_CAP);
    expect(m[m.length - 1].id).toBe('b79');
    expect(m[0].at).toBe(60);
  });
  it('save sync: both devices\' notices kept, read time = the later one', () => {
    const base = save({ inbox: [item('old', 1)], inboxRead: 1 }, 1000);
    const local = save({ inbox: [item('old', 1), item('l', 10)], inboxRead: 50 }, 2000);
    const remote = save({ inbox: [item('old', 1), item('r', 20)], inboxRead: 5 }, 3000);
    const r = mergeSaves(base, local, remote);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.inbox!.map(i => i.id)).toEqual(['old', 'l', 'r']);
    expect(r.slot.meta.inboxRead).toBe(50);
    const two = mergeSaves(null, local, remote);
    expect(two.clean).toBe(true);
    expect(two.slot.meta.inbox!.map(i => i.id)).toEqual(['old', 'l', 'r']);
  });
  it('carry-over TP paid the next day leaves a notice', () => {
    const m = meta({ tpCarry: { day: 10, by: { blackjack: 300, home: 200 } } });
    expect(settleCarry(m, 11)).toBe(500);
    expect(m.inbox).toHaveLength(1);
    expect(m.inbox![0]).toMatchObject({ kind: 'carry', tp: 500 });
    expect(m.inbox![0].text).toBe('하루 상한을 넘겨 벌어 둔 500 TP가 들어왔어요.');
    expect(settleCarry(m, 12)).toBe(0);
    expect(m.inbox).toHaveLength(1);
  });
  it('earned achievements leave a notice each and tell the listeners once', () => {
    const m = meta({ clears: 1, bestStage: 10 });
    const heard: string[][] = [];
    const off = onAchievements(ids => heard.push(ids));
    const got = checkAchievements(m);
    off();
    expect(got.length).toBeGreaterThan(0);
    expect(m.inbox!.filter(i => i.kind === 'ach')).toHaveLength(got.length);
    expect(m.inbox![0].text).toMatch(/^업적 달성: 「.+」/);
    expect(heard).toEqual([got]);
    expect(checkAchievements(m)).toEqual([]);
  });
});

describe('친구 소식', () => {
  const tower = { id: 'tower' as const, level: 50 as const };
  it('facility records: every 7th new best, tournament titles, 10th floors', () => {
    expect(facilityPost(tower, { best: 20 }, { best: 21 })).toEqual({ kind: 'streak', data: { f: 'tower', n: 21, lv: 50 } });
    expect(facilityPost(tower, { best: 21 }, { best: 21 })).toBeNull(); // not a new best
    expect(facilityPost(tower, { best: 12 }, { best: 13 })).toBeNull(); // not a milestone
    expect(facilityPost(tower, undefined, { best: 7 })).not.toBeNull();
    expect(facilityPost({ id: 'pwt', level: 50 }, { best: 3, titles: 0 }, { best: 3, titles: 1 })?.data).toMatchObject({ f: 'pwt', n: 1 });
    expect(facilityPost({ id: 'adversity', level: 50, adv: { mode: 'white' } as never }, { best: 0, floor: 9 }, { best: 0, floor: 10 })?.data).toEqual({ f: 'adversity', n: 10, md: 'white' });
  });
  it('achievements: gold and up or single ones, a few per batch', () => {
    const low = ACHIEVEMENTS.filter(a => a.tier && a.tier < 3).map(a => a.id);
    expect(achPosts(low)).toEqual([]);
    const gold = ACHIEVEMENTS.filter(a => (a.tier ?? 0) >= 3).map(a => a.id);
    expect(achPosts(gold)).toHaveLength(3);
  });
  it('scout: only rare signings', () => {
    const m = (species: string, shiny = false) => ({ uid: 'u1', species, shiny } as Mon);
    expect(scoutPost({ mon: m('pikachu') })).toBeNull();
    expect(scoutPost({ mon: m('pikachu', true), shiny: true })?.data).toMatchObject({ s: 'pikachu', sh: 1 });
    expect(scoutPost({ mon: m('garchomp') })?.data).toMatchObject({ s: 'garchomp', r: 1 });
  });
  it('lines read naturally', () => {
    const e = (kind: string, data: Record<string, string | number>) => ({ user: '레드', at: 0, kind, data } as never);
    expect(feedText(e('streak', { f: 'tower', n: 21, lv: 50 }))).toBe('레드님이 배틀타워 (Lv.50) 21연승을 달성했어요!');
    expect(feedText(e('streak', { f: 'adversity', n: 20, md: 'black' }))).toBe('레드님이 하나의 난관 블랙 20층을 돌파했어요.');
    const gold = ACHIEVEMENTS.find(a => a.tier === 3)!;
    expect(feedText(e('ach', { id: gold.id, nm: gold.name, t: 3 }))).toBe(`레드님이 업적 「${gold.name}」(금)을 달성했어요!`);
    expect(feedText(e('house', housePost(1, '단층집').data))).toBe('레드님의 집이 「단층집」으로 커졌어요!');
    expect(feedText(e('house', housePost(2, '2층집').data))).toBe('레드님의 집이 「2층집」으로 커졌어요!');
    expect(feedText(e('house', housePost(3, '비밀기지').data))).toBeNull();   // the secret base is gone
    expect(feedText(e('scout', { s: 'pikachu', sh: 1 }))).toBe('레드님이 이로치 피카츄를 영입했어요!');
    expect(readableFeed([e('future', { a: 1 }), e('streak', { f: 'nope', n: 3 })])).toEqual([]);
  });
  it('every post passes the server shape check', () => {
    const gold = ACHIEVEMENTS.find(a => a.tier === 3)!;
    const posts = [facilityPost(tower, { best: 20 }, { best: 21 })!, ...achPosts([gold.id]), scoutPost({ mon: { uid: 'abc-123', species: 'garchomp', shiny: true } as Mon, shiny: true })!, housePost(2, '2층집')];
    for (const p of posts) {
      expect(FEED_KINDS).toContain(p.kind);
      expect(checkFeedPost(p.kind, p.data)).not.toHaveProperty('error');
    }
    expect(checkFeedPost('hack', { a: 1 })).toHaveProperty('error');
    expect(checkFeedPost('ach', 'text')).toHaveProperty('error');
    expect(checkFeedPost('ach', {})).toHaveProperty('error');
    expect(checkFeedPost('ach', { id: 'x'.repeat(41) })).toHaveProperty('error');
    expect(checkFeedPost('ach', { 'Bad-Key': 1 })).toHaveProperty('error');
    expect(checkFeedPost('ach', { id: { nested: 1 } })).toHaveProperty('error');
    // keys are stored sorted, so the same event from two devices is the same row
    expect(checkFeedPost('house', { nm: 'a', lv: 1 })).toEqual(checkFeedPost('house', { lv: 1, nm: 'a' }));
  });
});
