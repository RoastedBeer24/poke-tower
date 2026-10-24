import { hashPassword, randomHex, safeEqual } from './auth';
export { Room } from './room';

export interface Env {
  DB: D1Database;
  ROOMS: DurableObjectNamespace;
  ASSETS: Fetcher;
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

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, '');
  const method = req.method;
  if (path === '/signup' && method === 'POST') return signup(req, env);
  if (path === '/login' && method === 'POST') return login(req, env);
  if (path === '/health') return json({ ok: true });

  const roomWs = /^\/rooms\/([A-Z0-9]{5})\/ws$/.exec(path);
  if (roomWs) {
    const user = await userFromToken(env, url.searchParams.get('token'));
    if (!user) return fail(401, '로그인이 필요해요.');
    const stub = env.ROOMS.get(env.ROOMS.idFromName(roomWs[1]));
    const fwd = new URL(req.url);
    fwd.searchParams.set('user', user.username);
    return stub.fetch(new Request(fwd.toString(), req));
  }

  const user = await userFromToken(env, bearer(req));
  if (!user) return fail(401, '로그인이 필요해요.');

  if (path === '/me' && method === 'GET') return json({ username: user.username });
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
