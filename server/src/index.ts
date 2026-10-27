import { hashPassword, randomHex, safeEqual } from './auth';
export { Room } from './room';

export interface Env {
  DB: D1Database;
  ROOMS: DurableObjectNamespace;
  ASSETS: Fetcher;
  ADMINS?: string;
}

/** Admins come from the ADMINS variable; without one, the very first account is the admin. */
function isAdmin(env: Env, user: { id: number; username: string }): boolean {
  const list = (env.ADMINS ?? '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  return list.length ? list.includes(user.username.toLowerCase()) : user.id === 1;
}

const SESSION_DAYS = 60;
const MAX_SLOT_BYTES = 1_500_000;
const USERNAME = /^[a-zA-Z0-9_가-힣]{3,16}$/;

// The desktop app loads the game from disk, so the API answers cross-origin requests too.
// Auth uses a bearer token (no cookies), so a wildcard origin is safe here.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS' };
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS } });
const fail = (status: number, error: string) => json({ error }, status);

async function body<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export async function userFromToken(env: Env, token: string | null): Promise<{ id: number; username: string } | null> {
  if (!token) return null;
  const row = await env.DB.prepare(
    'SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?',
  ).bind(token, Date.now()).first<{ id: number; username: string }>();
  return row ?? null;
}
const bearer = (req: Request) => req.headers.get('authorization')?.replace(/^Bearer /, '') ?? null;

async function createSession(env: Env, userId: number) {
  const token = randomHex(32);
  const now = Date.now();
  await env.DB.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').bind(token, userId, now, now + SESSION_DAYS * 864e5).run();
  return token;
}

async function signup(req: Request, env: Env) {
  const b = await body<{ username?: string; password?: string }>(req);
  const username = b?.username?.trim() ?? '';
  const password = b?.password ?? '';
  if (!USERNAME.test(username)) return fail(400, '아이디는 3~16자의 한글, 영문, 숫자, _만 쓸 수 있어요.');
  if (password.length < 6 || password.length > 128) return fail(400, '비밀번호는 6자 이상이어야 해요.');
  const exists = await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first();
  if (exists) return fail(409, '이미 쓰이고 있는 아이디예요.');
  const salt = randomHex(16);
  const hash = await hashPassword(password, salt);
  const res = await env.DB.prepare('INSERT INTO users (username, pass_hash, salt, created_at) VALUES (?, ?, ?, ?)').bind(username, hash, salt, Date.now()).run();
  const token = await createSession(env, Number(res.meta.last_row_id));
  return json({ token, username });
}

async function login(req: Request, env: Env) {
  const b = await body<{ username?: string; password?: string }>(req);
  const username = b?.username?.trim() ?? '';
  const password = b?.password ?? '';
  // Slow down guessing: after 5 failures, wait 30 seconds per extra failure (max 10 minutes).
  const f = await env.DB.prepare('SELECT count, last_at FROM login_failures WHERE username = ?').bind(username).first<{ count: number; last_at: number }>();
  if (f && f.count >= 5 && Date.now() - f.last_at < Math.min(600_000, (f.count - 4) * 30_000)) {
    return fail(429, '로그인 시도가 너무 많아요. 잠시 후 다시 해 주세요.');
  }
  const user = await env.DB.prepare('SELECT id, username, pass_hash, salt FROM users WHERE username = ?').bind(username).first<{ id: number; username: string; pass_hash: string; salt: string }>();
  const ok = !!user && safeEqual(await hashPassword(password, user.salt), user.pass_hash);
  if (!ok) {
    await env.DB.prepare('INSERT INTO login_failures (username, count, last_at) VALUES (?, 1, ?) ON CONFLICT(username) DO UPDATE SET count = count + 1, last_at = excluded.last_at').bind(username, Date.now()).run();
    return fail(401, '아이디 또는 비밀번호가 맞지 않아요.');
  }
  await env.DB.prepare('DELETE FROM login_failures WHERE username = ?').bind(username).run();
  const token = await createSession(env, user!.id);
  return json({ token, username: user!.username });
}

const BACKUP_EVERY = 10 * 60_000; // keep at most one backup per 10 minutes of play
const BACKUPS_KEPT = 12;
const ONLINE_MS = 2 * 60_000;
const INVITE_MS = 10 * 60_000;

/** Before overwriting a slot, keep the current version as a backup (throttled, pruned). */
async function backupSlot(env: Env, userId: number, slot: number) {
  const now = Date.now();
  const last = await env.DB.prepare('SELECT MAX(saved_at) AS t FROM slot_backups WHERE user_id = ? AND slot = ?').bind(userId, slot).first<{ t: number | null }>();
  if (last?.t && now - last.t < BACKUP_EVERY) return;
  const cur = await env.DB.prepare('SELECT data, updated_at FROM slots WHERE user_id = ? AND slot = ?').bind(userId, slot).first<{ data: string; updated_at: number }>();
  if (!cur) return;
  await env.DB.prepare('INSERT OR REPLACE INTO slot_backups (user_id, slot, data, updated_at, saved_at) VALUES (?, ?, ?, ?, ?)').bind(userId, slot, cur.data, cur.updated_at, now).run();
  await env.DB.prepare(
    'DELETE FROM slot_backups WHERE user_id = ? AND slot = ? AND saved_at NOT IN (SELECT saved_at FROM slot_backups WHERE user_id = ? AND slot = ? ORDER BY saved_at DESC LIMIT ?)',
  ).bind(userId, slot, userId, slot, BACKUPS_KEPT).run();
}

/** Friends, invites and save backups. Returns null when the path is not one of these. */
async function handleSocial(req: Request, env: Env, user: { id: number; username: string }, path: string, method: string): Promise<Response | null> {
  const now = Date.now();
  if (path === '/friends' && method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT u.username, u.last_seen,
        EXISTS(SELECT 1 FROM friends WHERE user_id = ? AND friend_id = u.id) AS sent,
        EXISTS(SELECT 1 FROM friends WHERE user_id = u.id AND friend_id = ?) AS received
       FROM users u WHERE u.id IN (SELECT friend_id FROM friends WHERE user_id = ? UNION SELECT user_id FROM friends WHERE friend_id = ?)`,
    ).bind(user.id, user.id, user.id, user.id).all<{ username: string; last_seen: number; sent: number; received: number }>();
    return json({
      friends: rows.results.map(r => ({
        username: r.username,
        status: r.sent && r.received ? 'friend' : r.sent ? 'sent' : 'received',
        online: now - r.last_seen < ONLINE_MS,
        lastSeen: r.last_seen,
      })),
    });
  }
  if (path === '/friends' && method === 'POST') {
    const b = await body<{ username?: string }>(req);
    const other = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(b?.username?.trim() ?? '').first<{ id: number }>();
    if (!other) return fail(404, '그런 아이디는 없어요.');
    if (other.id === user.id) return fail(400, '자기 자신은 추가할 수 없어요.');
    await env.DB.prepare('INSERT OR IGNORE INTO friends (user_id, friend_id, created_at) VALUES (?, ?, ?)').bind(user.id, other.id, now).run();
    return json({ ok: true });
  }
  const del = /^\/friends\/(.+)$/.exec(path);
  if (del && method === 'DELETE') {
    const other = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(decodeURIComponent(del[1])).first<{ id: number }>();
    if (other) await env.DB.prepare('DELETE FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)').bind(user.id, other.id, other.id, user.id).run();
    return json({ ok: true });
  }
  if (path === '/invites' && method === 'POST') {
    const b = await body<{ to?: string; room?: string; mode?: string }>(req);
    const other = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(b?.to ?? '').first<{ id: number }>();
    if (!other || !/^[A-Z0-9]{5}$/.test(b?.room ?? '')) return fail(400, '초대할 수 없어요.');
    const mutual = await env.DB.prepare('SELECT COUNT(*) AS n FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)').bind(user.id, other.id, other.id, user.id).first<{ n: number }>();
    if ((mutual?.n ?? 0) < 2) return fail(403, '서로 친구인 사람만 초대할 수 있어요.');
    await env.DB.prepare('INSERT INTO invites (from_id, to_id, room, mode, created_at) VALUES (?, ?, ?, ?, ?)').bind(user.id, other.id, b!.room, String(b!.mode ?? 'coop').slice(0, 12), now).run();
    return json({ ok: true });
  }
  if (path === '/invites' && method === 'GET') {
    await env.DB.prepare('DELETE FROM invites WHERE created_at < ?').bind(now - INVITE_MS).run();
    const rows = await env.DB.prepare('SELECT i.id, u.username AS "from", i.room, i.mode, i.created_at FROM invites i JOIN users u ON u.id = i.from_id WHERE i.to_id = ? ORDER BY i.created_at DESC LIMIT 10').bind(user.id).all();
    return json({ invites: rows.results });
  }
  const inv = /^\/invites\/(\d+)$/.exec(path);
  if (inv && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM invites WHERE id = ? AND to_id = ?').bind(+inv[1], user.id).run();
    return json({ ok: true });
  }
  const bk = /^\/slots\/([0-2])\/backups$/.exec(path);
  if (bk && method === 'GET') {
    const rows = await env.DB.prepare('SELECT saved_at, updated_at, LENGTH(data) AS size FROM slot_backups WHERE user_id = ? AND slot = ? ORDER BY saved_at DESC').bind(user.id, +bk[1]).all();
    return json({ backups: rows.results });
  }
  const rs = /^\/slots\/([0-2])\/restore$/.exec(path);
  if (rs && method === 'POST') {
    const b = await body<{ savedAt?: number }>(req);
    const slot = +rs[1];
    const row = await env.DB.prepare('SELECT data FROM slot_backups WHERE user_id = ? AND slot = ? AND saved_at = ?').bind(user.id, slot, Number(b?.savedAt)).first<{ data: string }>();
    if (!row) return fail(404, '백업을 찾을 수 없어요.');
    await backupSlot(env, user.id, slot);
    await env.DB.prepare('INSERT INTO slots (user_id, slot, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, slot) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').bind(user.id, slot, row.data, now).run();
    return json({ data: row.data, updatedAt: now });
  }
  if (path === '/profile' && method === 'PUT') {
    const b = await body<{ data?: string }>(req);
    if (!b?.data || b.data.length > 40_000) return fail(400, '카드 정보가 올바르지 않아요.');
    await env.DB.prepare('INSERT INTO profiles (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at').bind(user.id, b.data, now).run();
    return json({ ok: true });
  }
  if (path === '/profile/history' && method === 'PUT') {
    const b = await body<{ history?: string }>(req);
    if (typeof b?.history !== 'string' || b.history.length > 40_000) return fail(400, '기록이 올바르지 않아요.');
    // A player who never published a card still has a row ('null' card) so friends can see their runs.
    await env.DB.prepare("INSERT INTO profiles (user_id, data, history, updated_at) VALUES (?, 'null', ?, ?) ON CONFLICT(user_id) DO UPDATE SET history = excluded.history").bind(user.id, b.history, now).run();
    return json({ ok: true });
  }
  const fp = /^\/friend-profile\/(.+)$/.exec(path);
  if (fp && method === 'GET') {
    const other = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(decodeURIComponent(fp[1])).first<{ id: number }>();
    if (!other) return fail(404, '없는 아이디예요.');
    const mutual = await env.DB.prepare('SELECT COUNT(*) AS n FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)').bind(user.id, other.id, other.id, user.id).first<{ n: number }>();
    if ((mutual?.n ?? 0) < 2) return fail(403, '서로 친구인 사람의 기록만 볼 수 있어요.');
    const row = await env.DB.prepare('SELECT data, history, updated_at FROM profiles WHERE user_id = ?').bind(other.id).first<{ data: string; history: string | null; updated_at: number }>();
    return json({ card: row && row.data !== 'null' ? row.data : null, history: row?.history ?? null, updatedAt: row?.updated_at ?? 0 });
  }
  const prof = /^\/profile\/(.+)$/.exec(path);
  if (prof && method === 'GET') {
    const row = await env.DB.prepare('SELECT p.data, p.updated_at FROM profiles p JOIN users u ON u.id = p.user_id WHERE u.username = ?').bind(decodeURIComponent(prof[1])).first<{ data: string; updated_at: number }>();
    if (!row || row.data === 'null') return fail(404, '아직 트레이너 카드가 없어요.');
    return json({ data: row.data, updatedAt: row.updated_at });
  }
  return null;
}

/** Admin: bug reports, event raids and notices. */
async function handleAdmin(req: Request, env: Env, path: string, method: string): Promise<Response> {
  if (path === '/reports' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT r.id, u.username, r.text, r.status, r.created_at, LENGTH(r.context) AS size FROM reports r LEFT JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 200').all();
    return json({ reports: rows.results });
  }
  const one = /^\/reports\/(\d+)$/.exec(path);
  if (one && method === 'GET') {
    const row = await env.DB.prepare('SELECT context FROM reports WHERE id = ?').bind(+one[1]).first<{ context: string }>();
    return row ? json({ context: JSON.parse(row.context) }) : fail(404, '없어요.');
  }
  if (one && method === 'POST') {
    const b = await body<{ status?: string }>(req);
    await env.DB.prepare('UPDATE reports SET status = ? WHERE id = ?').bind(b?.status === 'done' ? 'done' : 'open', +one[1]).run();
    return json({ ok: true });
  }
  if (path === '/events' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT id, kind, data, starts_at, ends_at FROM events ORDER BY starts_at DESC LIMIT 200').all<{ id: number; kind: string; data: string; starts_at: number; ends_at: number }>();
    return json({ events: rows.results.map(r => ({ ...r, data: JSON.parse(r.data) })) });
  }
  if (path === '/events' && method === 'POST') {
    const b = await body<{ kind?: string; data?: unknown; startsAt?: number; endsAt?: number }>(req);
    if (!b || !['raid', 'notice'].includes(b.kind ?? '') || !b.startsAt || !b.endsAt || b.endsAt <= b.startsAt) return fail(400, '이벤트 정보가 올바르지 않아요.');
    await env.DB.prepare('INSERT INTO events (kind, data, starts_at, ends_at, created_at) VALUES (?, ?, ?, ?, ?)').bind(b.kind, JSON.stringify(b.data ?? {}), b.startsAt, b.endsAt, Date.now()).run();
    return json({ ok: true });
  }
  const ev = /^\/events\/(\d+)$/.exec(path);
  if (ev && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM events WHERE id = ?').bind(+ev[1]).run();
    return json({ ok: true });
  }
  return fail(404, '알 수 없는 요청이에요.');
}

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, '');
  const method = req.method;
  if (path === '/signup' && method === 'POST') return signup(req, env);
  if (path === '/login' && method === 'POST') return login(req, env);
  if (path === '/health') return json({ ok: true });
  if (path === '/events' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT id, kind, data, starts_at, ends_at FROM events WHERE ends_at > ? ORDER BY starts_at').bind(Date.now()).all<{ id: number; kind: string; data: string; starts_at: number; ends_at: number }>();
    return json({ events: rows.results.map(r => ({ ...r, data: JSON.parse(r.data) })) });
  }
  if (path === '/reports' && method === 'POST') {
    // Bug reports work logged in or not.
    const b = await body<{ text?: string; context?: unknown }>(req);
    const text = String(b?.text ?? '').slice(0, 4000);
    const context = JSON.stringify(b?.context ?? {}).slice(0, 1_200_000);
    if (!text.trim()) return fail(400, '내용을 적어 주세요.');
    const who = await userFromToken(env, bearer(req));
    await env.DB.prepare('INSERT INTO reports (user_id, text, context, created_at) VALUES (?, ?, ?, ?)').bind(who?.id ?? null, text, context, Date.now()).run();
    return json({ ok: true });
  }

  // Rooms by code, and the town presence room of a build (players on the same version see each other in town).
  const roomWs = /^\/rooms\/([A-Z0-9]{5})\/ws$/.exec(path);
  const presence = /^\/presence\/([a-z0-9]{1,16})\/ws$/.exec(path);
  if (roomWs || presence) {
    const user = await userFromToken(env, url.searchParams.get('token'));
    if (!user) return fail(401, '로그인이 필요해요.');
    const stub = env.ROOMS.get(env.ROOMS.idFromName(roomWs ? roomWs[1] : `presence:${presence![1]}`));
    const fwd = new URL(req.url);
    fwd.searchParams.set('user', user.username);
    const headers = new Headers(req.headers);
    headers.delete('x-room-max');
    if (presence) headers.set('x-room-max', '200');
    return stub.fetch(new Request(fwd.toString(), { method: req.method, headers }));
  }

  const user = await userFromToken(env, bearer(req));
  if (!user) return fail(401, '로그인이 필요해요.');

  if (path === '/me' && method === 'GET') return json({ username: user.username, admin: isAdmin(env, user) });
  if (path.startsWith('/admin/')) {
    if (!isAdmin(env, user)) return fail(403, '관리자만 쓸 수 있어요.');
    return handleAdmin(req, env, path.slice(6), method);
  }
  if (path === '/ping' && method === 'POST') {
    await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), user.id).run();
    return json({ ok: true });
  }
  const social = await handleSocial(req, env, user, path, method);
  if (social) return social;
  if (path === '/logout' && method === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(bearer(req)).run();
    return json({ ok: true });
  }
  if (path === '/slots' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT slot, data FROM slots WHERE user_id = ?').bind(user.id).all<{ slot: number; data: string }>();
    const slots: (string | null)[] = [null, null, null];
    for (const r of rows.results) if (r.slot >= 0 && r.slot < 3) slots[r.slot] = r.data;
    return json({ slots });
  }
  const slotMatch = /^\/slots\/([0-2])$/.exec(path);
  if (slotMatch) {
    const slot = +slotMatch[1];
    if (method === 'PUT') {
      const b = await body<{ data?: string; updatedAt?: number }>(req);
      if (!b?.data || typeof b.data !== 'string') return fail(400, '저장할 데이터가 없어요.');
      if (b.data.length > MAX_SLOT_BYTES) return fail(413, '세이브 데이터가 너무 커요.');
      const updatedAt = Number(b.updatedAt) || Date.now();
      await backupSlot(env, user.id, slot);
      // Ignore stale writes from another device.
      await env.DB.prepare(
        'INSERT INTO slots (user_id, slot, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, slot) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at WHERE excluded.updated_at >= slots.updated_at',
      ).bind(user.id, slot, b.data, updatedAt).run();
      return json({ ok: true });
    }
    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM slots WHERE user_id = ? AND slot = ?').bind(user.id, slot).run();
      return json({ ok: true });
    }
  }
  if (path === '/rooms' && method === 'POST') {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => alphabet[b % alphabet.length]).join('');
    return json({ room: code });
  }
  return fail(404, '알 수 없는 요청이에요.');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      try {
        return await handleApi(req, env, url);
      } catch (e) {
        console.error(e);
        return fail(500, '서버 오류가 발생했어요.');
      }
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
