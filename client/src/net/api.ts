// Server API client. The Worker serves /api/* on the same origin in production;
// VITE_API_URL overrides it for local development.
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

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

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(BASE + '/api' + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? '서버 오류가 발생했어요.');
  return data as T;
}

export const api = {
  signup: (username: string, password: string) => call<{ token: string; username: string }>('POST', '/signup', { username, password }),
  login: (username: string, password: string) => call<{ token: string; username: string }>('POST', '/login', { username, password }),
  me: () => call<{ username: string; admin?: boolean }>('GET', '/me'),
  logout: () => call<{ ok: true }>('POST', '/logout'),
  slots: () => call<{ slots: (string | null)[] }>('GET', '/slots'),
  putSlot: (slot: number, data: string, updatedAt: number) => call<{ ok: true }>('PUT', `/slots/${slot}`, { data, updatedAt }),
  deleteSlot: (slot: number) => call<{ ok: true }>('DELETE', `/slots/${slot}`),
  wsUrl: (room: string) => {
    const u = new URL(BASE || location.origin);
    u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
    u.pathname = `/api/rooms/${room}/ws`;
    u.search = token ? `?token=${encodeURIComponent(token)}` : '';
    return u.toString();
  },
  presenceUrl: (ver: string) => {
    const u = new URL(BASE || location.origin);
    u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
    u.pathname = `/api/presence/${ver}/ws`;
    u.search = token ? `?token=${encodeURIComponent(token)}` : '';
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
    addEvent: (kind: 'raid' | 'notice', data: unknown, startsAt: number, endsAt: number) => call<{ ok: true }>('POST', '/admin/events', { kind, data, startsAt, endsAt }),
    deleteEvent: (id: number) => call<{ ok: true }>('DELETE', `/admin/events/${id}`),
  },
  ping: () => call<{ ok: true }>('POST', '/ping'),
  friends: () => call<{ friends: Friend[] }>('GET', '/friends'),
  addFriend: (username: string) => call<{ ok: true }>('POST', '/friends', { username }),
  removeFriend: (username: string) => call<{ ok: true }>('DELETE', `/friends/${encodeURIComponent(username)}`),
  invite: (to: string, room: string, mode: string) => call<{ ok: true }>('POST', '/invites', { to, room, mode }),
  invites: () => call<{ invites: Invite[] }>('GET', '/invites'),
  dismissInvite: (id: number) => call<{ ok: true }>('DELETE', `/invites/${id}`),
  backups: (slot: number) => call<{ backups: { saved_at: number; updated_at: number; size: number }[] }>('GET', `/slots/${slot}/backups`),
  restore: (slot: number, savedAt: number) => call<{ data: string; updatedAt: number }>('POST', `/slots/${slot}/restore`, { savedAt }),
};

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
