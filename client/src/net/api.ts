// Server API client. The Worker serves /api/* on the same origin in production;
// VITE_API_URL overrides it for local development.
import { BUILD, reportStale } from './build';
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

export class ApiError extends Error {
  status: number;
  body: unknown; // the response's JSON (a save conflict carries the newer save)
  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

/** A slot's sync header from the server: revision, save time, last writer. */
export interface SlotInfo { rev: number; updatedAt: number; device: string | null; deviceName: string | null }
/** 409 body of a slot write made on top of an old revision. */
export interface SlotConflict extends SlotInfo { conflict: true; data: string }

let token: string | null = null;
try {
  token = localStorage.getItem('pt:token');
} catch {
  token = null;
}
export const getToken = () => token;
export function setToken(t: string | null) {
  token = t;
  try {
    if (t) localStorage.setItem('pt:token', t);
    else localStorage.removeItem('pt:token');
  } catch {
    /* storage unavailable */
  }
}

/** A request that hangs (a stalled mobile connection) fails after this long, so no screen waits on it forever. */
const TIMEOUT_MS = 45_000;

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BASE + '/api' + path, {
      method,
      headers: { 'content-type': 'application/json', 'x-build': BUILD, ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: abort.signal,
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; update?: boolean };
    if (res.status === 426 && data.update) reportStale();
    if (!res.ok) throw new ApiError(res.status, data.error ?? '서버 오류가 발생했어요.', data);
    return data as T;
  } catch (e) {
    if (abort.signal.aborted) throw new Error('서버가 응답하지 않아요. 연결을 확인해 주세요.');
    if (e instanceof ApiError) throw e;
    throw new Error('서버에 연결할 수 없어요. 연결을 확인해 주세요.'); // the browser's own "Failed to fetch"
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  signup: (username: string, password: string) => call<{ token: string; username: string }>('POST', '/signup', { username, password }),
  login: (username: string, password: string) => call<{ token: string; username: string }>('POST', '/login', { username, password }),
  me: () => call<{ username: string; admin?: boolean }>('GET', '/me'),
  logout: () => call<{ ok: true }>('POST', '/logout'),
  slots: () => call<{ slots: (string | null)[]; info?: (SlotInfo | null)[] }>('GET', '/slots'),
  slotInfo: () => call<{ info: (SlotInfo | null)[] }>('GET', '/slots/info'),
  /** Write a slot on top of revision `baseRev` (ApiError 409 with a SlotConflict body if the server has moved on). */
  putSlot: (slot: number, data: string, updatedAt: number, baseRev: number, device: string, deviceName: string) =>
    call<{ ok: true; rev: number }>('PUT', `/slots/${slot}`, { data, updatedAt, baseRev, device, deviceName }),
  keepBackup: (slot: number, data: string, updatedAt: number, note: string, deviceName: string) =>
    call<{ ok: true }>('POST', `/slots/${slot}/backups`, { data, updatedAt, note, deviceName }),
  deleteSlot: (slot: number) => call<{ ok: true }>('DELETE', `/slots/${slot}`),
  wsUrl: (room: string) => {
    const u = new URL(BASE || location.origin);
    u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
    u.pathname = `/api/rooms/${room}/ws`;
    u.search = `?b=${encodeURIComponent(BUILD)}` + (token ? `&token=${encodeURIComponent(token)}` : '');
    return u.toString();
  },
  presenceUrl: (ver: string) => {
    const u = new URL(BASE || location.origin);
    u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
    u.pathname = `/api/presence/${ver}/ws`;
    u.search = `?b=${encodeURIComponent(BUILD)}` + (token ? `&token=${encodeURIComponent(token)}` : '');
    return u.toString();
  },
  createRoom: (mode: 'coop' | 'versus') => call<{ room: string }>('POST', '/rooms', { mode }),
  putProfile: (data: string) => call<{ ok: true }>('PUT', '/profile', { data }),
  putHistory: (history: string) => call<{ ok: true }>('PUT', '/profile/history', { history }),
  friendProfile: (username: string) => call<{ card: string | null; history: string | null; updatedAt: number }>('GET', `/friend-profile/${encodeURIComponent(username)}`),
  profile: (username: string) => call<{ data: string; updatedAt: number }>('GET', `/profile/${encodeURIComponent(username)}`),
  report: (text: string, context: unknown) => call<{ ok: true }>('POST', '/reports', { text, context }),
  events: () => call<{ events: ServerEvent[] }>('GET', '/events'),
  admin: {
    reports: () => call<{ reports: { id: number; username: string | null; text: string; status: string; created_at: number; size: number }[] }>('GET', '/admin/reports'),
    report: (id: number) => call<{ context: unknown }>('GET', `/admin/reports/${id}`),
    setReport: (id: number, status: 'open' | 'done') => call<{ ok: true }>('POST', `/admin/reports/${id}`, { status }),
    events: () => call<{ events: ServerEvent[] }>('GET', '/admin/events'),
    addEvent: (kind: 'notice', data: unknown, startsAt: number, endsAt: number) => call<{ ok: true }>('POST', '/admin/events', { kind, data, startsAt, endsAt }),
    deleteEvent: (id: number) => call<{ ok: true }>('DELETE', `/admin/events/${id}`),
    /** Every player's daily summaries summed per day (newest first): players, TP by source, plays by content. */
    stats: (days = 14) => call<{ days: AdminDay[] }>('GET', `/admin/stats?days=${days}`),
  },
  ping: () => call<{ ok: true }>('POST', '/ping'),
  /** 친구 소식 (game/feed.ts): share an event with mutual friends; the latest events of mine. */
  postFeed: (kind: import('../game/feed').FeedKind, data: Record<string, string | number>) => call<{ ok: true; posted: boolean }>('POST', '/feed', { kind, data }),
  feed: () => call<{ events: import('../game/feed').FeedEvent[] }>('GET', '/feed'),
  /** Admin stats: this save's summary of one local day (game/dailyStats.ts), replacing the one sent before. */
  statsDay: (s: import('../game/dailyStats').DaySummary) => call<{ ok: true }>('POST', '/stats/day', s),
  /** 지하 발굴장: everyone's spots (taken time, someone else digging there), claim one to work it, then say it is done. */
  mine: () => call<{ now: number; spots: Record<string, MineSpot> }>('GET', '/mine'),
  // 마이 하우스 (game/home.ts): your home's view for visitors, a friend's view, help and guestbook.
  homeHand: (user: string, hand: import('../game/farm/friend').Hand) => call<{ ok: true }>('POST', `/home/${encodeURIComponent(user)}/help`, { kind: 'hand', hand }),
  homePut: (view: import('../game/farm/friend').FarmView) => call<{ ok: true }>('PUT', '/home', { view }),
  homeGet: (user: string) => call<{ view: unknown }>('GET', `/home/${encodeURIComponent(user)}`),
  homeBook: (user: string, text: string) => call<{ ok: true }>('POST', `/home/${encodeURIComponent(user)}/book`, { text }),
  homeInbox: () => call<{ helps: { id: number; from: string; at: number; kind?: string; hand?: unknown }[]; book: { from: string; text: string; at: number }[] }>('GET', '/home-inbox'),
  /** 대장간 의뢰 게시판 (game/forgeBoard.ts): orders done by anyone / being repaired by someone else; claim a repair; take = done. */
  forgeBoard: () => call<{ now: number; done: string[]; busy: string[] }>('GET', '/forge'),
  forgeClaim: (id: string) => call<{ ok: true; now: number }>('POST', '/forge/claim', { id }),
  forgeTake: (id: string) => call<{ ok: true; now: number }>('POST', '/forge/take', { id }),
  /** 레이드 존 (game/raid/cleared.ts): the openings somebody has already won; tell of one. */
  raids: () => call<{ now: number; gone: string[] }>('GET', '/raid'),
  raidClear: (id: string) => call<{ ok: true }>('POST', '/raid/clear', { id }),
  mineClaim: (spot: string) => call<{ ok: true; now: number }>('POST', '/mine/claim', { spot }),
  mineDone: (spot: string) => call<{ ok: true; now: number }>('POST', '/mine/done', { spot }),
  /** 고스트 배틀: upload my ghost team, my ghost's record, a random opponent ghost (not mine, not `skip`), a fight's result. */
  putGhost: (team: unknown[], name: string, avatar: string) => call<{ ok: true; updatedAt: number }>('PUT', '/ghost', { team, name, avatar }),
  ghost: () => call<{ ghost: GhostRecord | null }>('GET', '/ghost'),
  ghostOpponent: (skip = 0) => call<{ ghost: ServerGhost | null }>('GET', `/ghost/opponent${skip ? `?skip=${skip}` : ''}`),
  /** Opponents to choose from: mutual friends' ghosts first (`friend`), then ghosts with a record near mine. */
  ghostList: () => call<{ ghosts: (ServerGhost & { friend?: boolean })[] }>('GET', '/ghost/list'),
  ghostResult: (id: number, won: boolean) => call<{ ok: true; counted: boolean }>('POST', '/ghost/result', { id, won }),
  /** 친구 선물 (game/gifts.ts): send one (the id is mine, so a resend is the same gift), list mine, take / cancel with a token. */
  sendGift: (g: { id: string; to: string; kind: string; item: string; n: number; note?: string }) => call<{ ok: true; status: string }>('POST', '/gifts', g),
  gifts: () => call<{ incoming: import('../game/gifts').GiftIn[]; outgoing: { id: string; status: string }[] }>('GET', '/gifts'),
  giftAct: (id: string, act: 'take' | 'cancel', token: string) => call<{ ok: true }>('POST', `/gifts/${id}/${act}`, { token }),
  friends: () => call<{ friends: Friend[] }>('GET', '/friends'),
  addFriend: (username: string) => call<{ ok: true }>('POST', '/friends', { username }),
  removeFriend: (username: string) => call<{ ok: true }>('DELETE', `/friends/${encodeURIComponent(username)}`),
  invite: (to: string, room: string, mode: string) => call<{ ok: true }>('POST', '/invites', { to, room, mode }),
  invites: () => call<{ invites: Invite[] }>('GET', '/invites'),
  dismissInvite: (id: number) => call<{ ok: true }>('DELETE', `/invites/${id}`),
  backups: (slot: number) => call<{ backups: { saved_at: number; updated_at: number; size: number; note?: string | null; device_name?: string | null }[] }>('GET', `/slots/${slot}/backups`),
  restore: (slot: number, savedAt: number, device?: string, deviceName?: string) => call<{ data: string; updatedAt: number; rev?: number }>('POST', `/slots/${slot}/restore`, { savedAt, device, deviceName }),
};

/** One day of the admin stats (server/src/stats.ts sumDays). */
export interface AdminDay { day: number; users: number; tp: Record<string, number>; use: Record<string, number> }
export interface MineSpot { takenAt: number; busy: boolean }
/** My ghost on the server: its record while I was away and its latest challengers (`won` = my ghost won). */
export interface GhostRecord { wins: number; losses: number; size: number; updatedAt: number; recent: { name: string; won: boolean; at: number }[] }
/** Another player's ghost (the team is raw: clean it with game/ghost.ts ghostFromServer). */
export interface ServerGhost { id: number; name: string; avatar: string; team: unknown; wins: number; losses: number; updatedAt: number }
export interface Friend {
  username: string;
  status: 'friend' | 'sent' | 'received';
  online: boolean;
  lastSeen: number;
}
export interface Invite {
  id: number;
  from: string;
  room: string;
  mode: string;
  created_at: number;
}

export interface ServerEvent {
  id: number;
  kind: 'raid' | 'notice';
  data: Record<string, unknown>;
  starts_at: number;
  ends_at: number;
}
