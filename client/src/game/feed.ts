// 친구 소식 (Y menu): small events a player shares with mutual friends (server /feed, migration 0010, shape check
// server/src/feed.ts): a new best win streak (every 7th win past the old best, a tournament won, every 10th floor of
// 하나의 난관), a gold / platinum or single achievement, a rare scout signing (shiny, special individual, rare class), a
// bigger house. Pure: the posts are made here and sent by the UI (ui/feed.ts), the lines written here when read.
// Data keys are short lowercase words (the server checks it): numbers and strings only.
import { ACHIEVEMENTS, TIER_KO } from './achievements';
import { FACILITIES, recordKey, type FacilityState, type FacilityRecord } from './facility/facility';
import { isRare } from './passives';
import { koSpecies, species } from './dex';
import { HOUSE_LEVELS } from './home';
import { eul, ro } from './battle/josa';
import { FISH } from './games/fishing';
import type { ScoutCand } from './scout';

export type FeedKind = 'streak' | 'ach' | 'scout' | 'house' | 'boss';
export interface FeedPost { kind: FeedKind; data: Record<string, string | number> }
export interface FeedEvent extends FeedPost { user: string; at: number }
/** Achievements shared from one batch at most (a save that earns many old ones at once doesn't flood friends). */
export const FEED_ACH_PER_BATCH = 3;

/** The facility record before and after a win → a post when it is worth telling. */
export function facilityPost(s: Pick<FacilityState, 'id' | 'level' | 'rules' | 'adv'>, before: FacilityRecord | undefined, after: FacilityRecord | undefined): FeedPost | null {
  if (!after) return null;
  const f = s.id;
  if (f === 'adversity') {
    const floor = after.floor ?? 0;
    return floor > (before?.floor ?? 0) && floor % 10 === 0 ? { kind: 'streak', data: { f, n: floor, md: s.adv?.mode ?? 'black' } } : null;
  }
  if (f === 'pwt' || f === 'luck') {
    const t = after.titles ?? 0;
    return t > (before?.titles ?? 0) ? { kind: 'streak', data: { f, n: t, lv: s.level, ...(s.rules?.doubles ? { d: 1 } : {}) } } : null;
  }
  const best = after.best ?? 0;
  return best > (before?.best ?? 0) && best >= 7 && best % 7 === 0 ? { kind: 'streak', data: { f, n: best, lv: s.level, ...(s.rules?.doubles ? { d: 1 } : {}) } } : null;
}
/** The record a facility challenge writes to (meta.facilities key). */
export const facilityRecKey = (s: Pick<FacilityState, 'id' | 'level' | 'rules'>) => recordKey(s.id, s.level, !!s.rules?.doubles);

/** Newly earned achievements → posts: gold tiers and up, and single (untiered) ones; a few per batch. */
export function achPosts(ids: string[]): FeedPost[] {
  const out: FeedPost[] = [];
  for (const id of ids) {
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a || a.legacy || (a.tier && a.tier < 3)) continue;
    out.push({ kind: 'ach', data: { id: a.id.slice(0, 40), nm: a.name.slice(0, 40), ...(a.tier ? { t: a.tier } : {}) } });
  }
  return out.sort((x, y) => num(x.data.t || 9) - num(y.data.t || 9)).slice(-FEED_ACH_PER_BATCH); // the highest tiers (and single ones) last
}

/** A signed scout candidate → a post if it is rare (shiny, special individual, a rare class). */
export function scoutPost(c: ScoutCand): FeedPost | null {
  const rare = isRare(c.mon.species);
  if (!c.shiny && !c.mon.shiny && !c.special && !rare) return null;
  return { kind: 'scout', data: { s: c.mon.species, u: c.mon.uid.slice(0, 40), ...(c.shiny || c.mon.shiny ? { sh: 1 } : {}), ...(c.special ? { sp: 1 } : rare ? { r: 1 } : {}) } };
}

/** The house reached level `lv` (game/home.ts HOUSE_LEVELS). */
export const housePost = (lv: number, name: string): FeedPost => ({ kind: 'house', data: { lv, nm: name.slice(0, 40) } });

/** A boss fish landed for the first time or with a new record (size cm, time s): 보스 물고기 도전 기록. */
export const bossPost = (id: string, cm: number, secs: number): FeedPost => ({ kind: 'boss', data: { b: id.replace(/^boss_/, '').slice(0, 30), cm: Math.round(cm), s: Math.round(secs * 10) } });
/** A friend's boss record read back from a post (null if this version doesn't know the boss). */
export function bossRec(e: FeedEvent): { id: string; cm: number; secs: number } | null {
  if (e.kind !== 'boss' || typeof e.data.b !== 'string') return null;
  const id = `boss_${e.data.b}`;
  if (!FISH.some(f => f.id === id && f.boss)) return null;
  return { id, cm: num(e.data.cm), secs: num(e.data.s) / 10 };
}

const quote = (w: string, f: (w: string) => string) => `「${w}」${f(w).slice(w.length)}`;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' ? v : 0);

/** 「OO님이 배틀타워 21연승을 달성했어요」 — null for an event this version can't read. */
export function feedText(e: FeedEvent): string | null {
  const who = `${e.user}님`, d = e.data;
  switch (e.kind) {
    case 'streak': {
      const f = str(d.f), n = num(d.n), name = FACILITIES[f as keyof typeof FACILITIES]?.name;
      if (!name || n <= 0) return null;
      if (f === 'adversity') return `${who}이 하나의 난관 ${d.md === 'white' ? '화이트' : '블랙'} ${n}층을 돌파했어요.`;
      const lv = num(d.lv) ? ` (Lv.${num(d.lv)}${d.d ? ' 더블' : ''})` : '';
      if (f === 'pwt' || f === 'luck') return `${who}이 ${name}${lv}에서 ${n > 1 ? `${n}번째로 ` : ''}우승했어요!`;
      return `${who}이 ${name}${lv} ${n}연승을 달성했어요!`;
    }
    case 'ach': {
      // Only what this version knows is shown: a friend's post never puts its own words in a system line.
      const a = ACHIEVEMENTS.find(x => x.id === d.id);
      if (!a) return null;
      const nm = a.name;
      const t = num(d.t);
      return t && TIER_KO[t] ? `${who}이 업적 「${nm}」${eul(`(${TIER_KO[t]})`)} 달성했어요!` : `${who}이 업적 ${quote(nm, eul)} 달성했어요!`;
    }
    case 'scout': {
      const s = str(d.s);
      if (!s) return null;
      let name: string;
      try { if (!species(s).exists) return null; name = koSpecies(s); } catch { return null; }
      const what = [d.sh ? '이로치' : '', d.sp ? '특별한 개체' : d.r ? '희귀한' : ''].filter(Boolean).join(' ');
      return `${who}이 ${what ? `${what} ` : ''}${eul(name)} 영입했어요!`;
    }
    case 'house': {
      const nm = HOUSE_LEVELS[num(d.lv)]?.name;
      return nm ? `${who}의 집이 ${quote(nm, ro)} 커졌어요!` : null;
    }
    case 'boss': {
      const r = bossRec(e), t = r && FISH.find(f => f.id === r.id)?.boss?.title;
      return r && t ? `${who}이 ${eul(t)} 낚았어요! ${r.cm}cm · ${r.secs}초` : null;
    }
  }
  return null;
}

/** "방금 / 5분 전 / 3시간 전 / 2일 전" */
export function agoText(at: number, now = Date.now()): string {
  const m = Math.floor((now - at) / 60_000);
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}시간 전` : `${Math.floor(h / 24)}일 전`;
}

/** Keeps only events this version can show (unknown kinds from a newer client are skipped). */
export const readableFeed = (list: FeedEvent[]) => list.map(e => ({ e, text: feedText(e) })).filter((x): x is { e: FeedEvent; text: string } => !!x.text);
