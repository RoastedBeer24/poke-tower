import { hashPassword, randomHex, safeEqual } from './auth';
import { checkFeedPost, FEED_KEEP_MS, FEED_PER_DAY, FEED_READ } from './feed';
import { checkGhostTeam, ghostRate, GHOST_RESULTS_PER_DAY, GHOST_RESULTS_PER_GHOST } from './ghost';
import { checkDay, sumDays } from './stats';
import { checkHand, checkHomeView, HANDS_A_DAY } from './home';
import { checkGift, GIFTS_PER_DAY, GIFT_KEEP_MS } from './gift';
export { Room } from './room';

export interface Env {
  DB: D1Database;
  ROOMS: DurableObjectNamespace;
  ASSETS: Fetcher;
  ADMINS?: string;
  /** The deployed game's build (client/dist/version.json, set by the deploy workflow). Unset = no version gate. */
  BUILD?: string;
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
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, x-build', 'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS' };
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

/** Test accounts (the deploy smoke test, server/smoke.mjs) older than this are removed when a new one signs up. */
const TEST_ACCOUNT_MS = 2 * 864e5;
async function pruneTestAccounts(env: Env) {
  const old = await env.DB.prepare('SELECT id FROM users WHERE is_test = 1 AND created_at < ?').bind(Date.now() - TEST_ACCOUNT_MS).all<{ id: number }>();
  for (const { id } of old.results) {
    for (const t of ['sessions', 'slot_backups', 'slots', 'profiles', 'homes', 'ghosts', 'daily_stats', 'friends', 'feed']) await env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(id).run();
    for (const [t, c] of [['ghost_fights', 'ghost_user'], ['ghost_fights', 'by_user'], ['home_help', 'owner_id'], ['home_book', 'owner_id']]) await env.DB.prepare(`DELETE FROM ${t} WHERE ${c} = ?`).bind(id).run();
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
  }
}

async function signup(req: Request, env: Env) {
  const b = await body<{ username?: string; password?: string; test?: boolean }>(req);
  const username = b?.username?.trim() ?? '';
  const password = b?.password ?? '';
  if (!USERNAME.test(username)) return fail(400, '아이디는 3~16자의 한글, 영문, 숫자, _만 쓸 수 있어요.');
  if (username.toLowerCase() === 'offline') return fail(400, '이 아이디는 쓸 수 없어요.'); // 오프라인 플레이의 저장 이름
  if (password.length < 6 || password.length > 128) return fail(400, '비밀번호는 6자 이상이어야 해요.');
  const exists = await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first();
  if (exists) return fail(409, '이미 쓰이고 있는 아이디예요.');
  const salt = randomHex(16);
  const hash = await hashPassword(password, salt);
  // `test`: a smoke test account (left out of the admin stats; old ones are cleared away here).
  if (b?.test === true) await pruneTestAccounts(env);
  const res = await env.DB.prepare('INSERT INTO users (username, pass_hash, salt, created_at, is_test) VALUES (?, ?, ?, ?, ?)').bind(username, hash, salt, Date.now(), b?.test === true ? 1 : 0).run();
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

const NOTED_KEPT = 8; // backups kept on purpose (conflicts, merges, deletes), apart from the 10-minute ones

/** Keep only the newest backups of a slot: BACKUPS_KEPT ordinary ones and NOTED_KEPT noted ones. */
async function pruneBackups(env: Env, userId: number, slot: number) {
  await env.DB.prepare(
    'DELETE FROM slot_backups WHERE user_id = ? AND slot = ? AND note IS NULL AND saved_at NOT IN (SELECT saved_at FROM slot_backups WHERE user_id = ? AND slot = ? AND note IS NULL ORDER BY saved_at DESC LIMIT ?)',
  ).bind(userId, slot, userId, slot, BACKUPS_KEPT).run();
  await env.DB.prepare(
    'DELETE FROM slot_backups WHERE user_id = ? AND slot = ? AND note IS NOT NULL AND saved_at NOT IN (SELECT saved_at FROM slot_backups WHERE user_id = ? AND slot = ? AND note IS NOT NULL ORDER BY saved_at DESC LIMIT ?)',
  ).bind(userId, slot, userId, slot, NOTED_KEPT).run();
}
/** Store one backup now (saved_at is unique per slot, so a clash moves it a millisecond on). */
async function addBackup(env: Env, userId: number, slot: number, data: string, updatedAt: number, note: string | null, deviceName: string | null) {
  let at = Date.now();
  for (let i = 0; i < 5; i++, at++) {
    const r = await env.DB.prepare('INSERT OR IGNORE INTO slot_backups (user_id, slot, data, updated_at, saved_at, note, device_name) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(userId, slot, data, updatedAt, at, note, deviceName).run();
    if (r.meta.changes) break;
  }
  await pruneBackups(env, userId, slot);
}

/** Before overwriting a slot, keep the current version as a backup (throttled unless `note` is given, pruned). */
async function backupSlot(env: Env, userId: number, slot: number, note: string | null = null) {
  const now = Date.now();
  if (!note) {
    const last = await env.DB.prepare('SELECT MAX(saved_at) AS t FROM slot_backups WHERE user_id = ? AND slot = ? AND note IS NULL').bind(userId, slot).first<{ t: number | null }>();
    if (last?.t && now - last.t < BACKUP_EVERY) return;
  }
  const cur = await env.DB.prepare('SELECT data, updated_at, device_name FROM slots WHERE user_id = ? AND slot = ?').bind(userId, slot).first<{ data: string; updated_at: number; device_name: string | null }>();
  if (!cur) return;
  await addBackup(env, userId, slot, cur.data, cur.updated_at, note, cur.device_name);
}

/** A slot's sync header: revision, last save time, last writer. */
interface SlotRow { data: string; updated_at: number; rev: number; device: string | null; device_name: string | null }
const slotInfo = (r: Pick<SlotRow, 'updated_at' | 'rev' | 'device' | 'device_name'>) => ({ rev: r.rev, updatedAt: r.updated_at, device: r.device, deviceName: r.device_name });
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : null);

/** The tower overhaul reset every save: only saves of format version 5 or later are taken (old open tabs must not
 *  bring the old ones back). */
const SAVE_MIN_VERSION = 5;
function currentSave(data: string): boolean {
  try { return Number((JSON.parse(data) as { version?: number }).version ?? 0) >= SAVE_MIN_VERSION; } catch { return false; }
}

// 지하 발굴장: shared sparkling walls and ore veins (migration 0007). Same rules as the client's game/mine.ts.
const MINE_SPOT = /^(dig|ore)_[rx]?\d{1,2}$/;   // _x = 깊은 균열 veins (client game/mine.ts RIFT_SPOTS)
const MINE_CLAIM_MS = 6 * 60_000;   // a claim left by someone who closed the game lapses after this
const mineRespawn = (spot: string) => (/_r\d+$/.test(spot) ? 60 : /_x\d+$/.test(spot) ? 15 : 10) * 60_000;   // _x: one rift lasts 15 min
const RAID_DEN = /^(?:mauville|asdal\/[a-z_]{2,24}):(\d{1,9})$/, RAID_PERIOD = 30 * 60_000;   // 레이드 존 (client game/raid/dens.ts): place : which half hour
const FORGE_ID = /^[a-z]{2,8}:\d{1,2}:\d{1,9}$/;
const FORGE_CLAIM_MS = 4 * 60_000;      // a repair left by someone who closed the game frees up after this
const FORGE_KEEP_MS = 3 * 3600_000;     // orders leave the board within 30 minutes; rows are kept a while longer
interface MineRow { spot: string; taken_at: number; claim_user: number | null; claim_until: number }
const mineView = (r: MineRow, me: number, now: number) => ({ takenAt: r.taken_at, busy: r.claim_until > now && r.claim_user !== me });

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
    const rows = await env.DB.prepare('SELECT saved_at, updated_at, LENGTH(data) AS size, note, device_name FROM slot_backups WHERE user_id = ? AND slot = ? ORDER BY saved_at DESC').bind(user.id, +bk[1]).all();
    return json({ backups: rows.results });
  }
  if (bk && method === 'POST') {
    // A client keeps a copy on purpose (the side not chosen in a save conflict, the copy before a merge).
    const b = await body<{ data?: string; updatedAt?: number; note?: string; deviceName?: string }>(req);
    if (!b?.data || typeof b.data !== 'string') return fail(400, '저장할 데이터가 없어요.');
    if (b.data.length > MAX_SLOT_BYTES) return fail(413, '세이브 데이터가 너무 커요.');
    if (!currentSave(b.data)) return fail(426, '예전 버전의 기록은 저장할 수 없어요. 새로고침해 주세요.');
    await addBackup(env, user.id, +bk[1], b.data, Number(b.updatedAt) || now, str(b.note, 40) ?? '보관', str(b.deviceName, 40));
    return json({ ok: true });
  }
  const rs = /^\/slots\/([0-2])\/restore$/.exec(path);
  if (rs && method === 'POST') {
    const b = await body<{ savedAt?: number; device?: string; deviceName?: string }>(req);
    const slot = +rs[1];
    const row = await env.DB.prepare('SELECT data FROM slot_backups WHERE user_id = ? AND slot = ? AND saved_at = ?').bind(user.id, slot, Number(b?.savedAt)).first<{ data: string }>();
    if (!row) return fail(404, '백업을 찾을 수 없어요.');
    if (!currentSave(row.data)) return fail(426, '예전 버전의 기록이라 되돌릴 수 없어요.');
    await backupSlot(env, user.id, slot, '되돌리기 전');
    await env.DB.prepare(
      'INSERT INTO slots (user_id, slot, data, updated_at, rev, device, device_name) VALUES (?, ?, ?, ?, 1, ?, ?) ON CONFLICT(user_id, slot) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, rev = slots.rev + 1, device = excluded.device, device_name = excluded.device_name',
    ).bind(user.id, slot, row.data, now, str(b?.device, 40), str(b?.deviceName, 40)).run();
    const cur = await env.DB.prepare('SELECT rev FROM slots WHERE user_id = ? AND slot = ?').bind(user.id, slot).first<{ rev: number }>();
    return json({ data: row.data, updatedAt: now, rev: cur?.rev ?? 1 });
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
  // 마이 하우스 (migration 0009): friends look at each other's farm, help when allowed, sign the guestbook.
  if (path === '/home' && method === 'PUT') {
    const b = await body<{ view?: unknown }>(req);
    const r = checkHomeView(b?.view); // visitors draw it: only a sane shape is stored
    if ('error' in r) return fail(400, r.error);
    const v = r.view;
    await env.DB.prepare('INSERT INTO homes (user_id, view, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET view = excluded.view, updated_at = excluded.updated_at').bind(user.id, v, now).run();
    return json({ ok: true });
  }
  if (path === '/home-inbox' && method === 'GET') {
    const helps = await env.DB.prepare('SELECT id, from_name, kind, plots, at FROM home_help WHERE owner_id = ? ORDER BY id DESC LIMIT 100').bind(user.id).all<{ id: number; from_name: string; kind: string; plots: string; at: number }>();
    const book = await env.DB.prepare('SELECT from_name, text, at FROM home_book WHERE owner_id = ? ORDER BY id DESC LIMIT 30').bind(user.id).all<{ from_name: string; text: string; at: number }>();
    // Old help is applied already (the client keeps the last id it saw); keep the table small.
    await env.DB.prepare('DELETE FROM home_help WHERE owner_id = ? AND at < ?').bind(user.id, now - 14 * 86_400_000).run();
    return json({
      helps: helps.results.map(r => ({ id: r.id, from: r.from_name, kind: r.kind, at: r.at, ...(r.kind === 'hand' ? { plots: [], hand: JSON.parse(r.plots) as unknown } : { plots: JSON.parse(r.plots) as number[] }) })),
      book: book.results.map(r => ({ from: r.from_name, text: r.text, at: r.at })),
    });
  }
  const hm = /^\/home\/([^/]+)(?:\/(help|book))?$/.exec(path);
  if (hm) {
    const other = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(decodeURIComponent(hm[1])).first<{ id: number }>();
    if (!other) return fail(404, '없는 아이디예요.');
    if (other.id !== user.id) {
      const mutual = await env.DB.prepare('SELECT COUNT(*) AS n FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)').bind(user.id, other.id, other.id, user.id).first<{ n: number }>();
      if ((mutual?.n ?? 0) < 2) return fail(403, '서로 친구인 사람의 집만 갈 수 있어요.');
    }
    const row = await env.DB.prepare('SELECT view FROM homes WHERE user_id = ?').bind(other.id).first<{ view: string }>();
    if (!hm[2] && method === 'GET') return json({ view: row ? JSON.parse(row.view) : null });
    if (hm[2] === 'help' && method === 'POST') {
      if (other.id === user.id) return fail(400, '내 밭은 직접 돌볼 수 있어요.');
      const b = await body<{ kind?: string; hand?: unknown }>(req);
      if (b?.kind !== 'hand') return fail(400, '보낼 일손이 없어요.');
      // 일손 보내기: one a day from a friend, three a day to a farm
      const hand = checkHand(b.hand);
      if (!hand) return fail(400, '보낼 포켓몬이 올바르지 않아요.');
      if (!row || (JSON.parse(row.view) as { v?: number }).v !== 2) return fail(400, '친구의 농장이 아직 준비되지 않았어요.');
      const day = await env.DB.prepare("SELECT COUNT(*) AS n, SUM(CASE WHEN from_name = ? THEN 1 ELSE 0 END) AS mine FROM home_help WHERE owner_id = ? AND kind = 'hand' AND at > ?").bind(user.username, other.id, now - 23 * 3_600_000).first<{ n: number; mine: number | null }>();
      if ((day?.mine ?? 0) >= 1) return fail(429, '이 친구에게는 하루에 한 번만 일손을 보낼 수 있어요.');
      if ((day?.n ?? 0) >= HANDS_A_DAY) return fail(429, '오늘은 이 농장에 일손이 가득 찼어요.');
      await env.DB.prepare('INSERT INTO home_help (owner_id, from_name, kind, plots, at) VALUES (?, ?, ?, ?, ?)').bind(other.id, user.username, 'hand', hand, now).run();
      return json({ ok: true });
    }
    if (hm[2] === 'book' && method === 'POST') {
      const b = await body<{ text?: string }>(req);
      const text = (b?.text ?? '').trim().slice(0, 100);
      if (!text) return fail(400, '내용을 적어 주세요.');
      const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM home_book WHERE owner_id = ? AND from_name = ? AND at > ?').bind(other.id, user.username, now - 3_600_000).first<{ n: number }>();
      if ((recent?.n ?? 0) >= 3) return fail(429, '방명록은 한 시간에 세 번까지 남길 수 있어요.');
      await env.DB.prepare('INSERT INTO home_book (owner_id, from_name, text, at) VALUES (?, ?, ?, ?)').bind(other.id, user.username, text, now).run();
      return json({ ok: true });
    }
  }
  // 친구 선물 (migration 0013): the sender's game has taken the things already; the gift waits here until the friend
  // takes it (with a token: the same token again = the same take) or the sender cancels it (things back to the sender).
  if (path === '/gifts' && method === 'POST') {
    const g = checkGift(await body(req));
    if ('error' in g) return fail(400, g.error);
    const other = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(g.to).first<{ id: number }>();
    if (!other) return fail(404, '없는 아이디예요.');
    if (other.id === user.id) return fail(400, '나에게는 선물할 수 없어요.');
    const mutual = await env.DB.prepare('SELECT COUNT(*) AS n FROM friends WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)').bind(user.id, other.id, other.id, user.id).first<{ n: number }>();
    if ((mutual?.n ?? 0) < 2) return fail(403, '서로 친구인 사람에게만 선물할 수 있어요.');
    const had = await env.DB.prepare('SELECT from_id, status FROM gifts WHERE id = ?').bind(g.id).first<{ from_id: number; status: string }>();
    if (had) return had.from_id === user.id ? json({ ok: true, status: had.status }) : fail(409, '선물 번호가 겹쳤어요. 다시 보내 주세요.');
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM gifts WHERE from_id = ? AND at > ?').bind(user.id, now - 86_400_000).first<{ n: number }>();
    if ((recent?.n ?? 0) >= GIFTS_PER_DAY) return fail(429, `선물은 하루에 ${GIFTS_PER_DAY}번까지 보낼 수 있어요.`);
    await env.DB.prepare('INSERT INTO gifts (id, from_id, to_id, kind, item, n, note, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(g.id, user.id, other.id, g.kind, g.item, g.n, g.note, now).run();
    await env.DB.prepare("DELETE FROM gifts WHERE status != 'sent' AND done_at < ?").bind(now - GIFT_KEEP_MS).run();
    return json({ ok: true, status: 'sent' });
  }
  if (path === '/gifts' && method === 'GET') {
    const inc = await env.DB.prepare(
      `SELECT g.id, u.username AS from_name, g.kind, g.item, g.n, g.note, g.at FROM gifts g JOIN users u ON u.id = g.from_id
       WHERE g.to_id = ? AND g.status = 'sent' ORDER BY g.at DESC LIMIT 50`,
    ).bind(user.id).all<{ id: string; from_name: string; kind: string; item: string; n: number; note: string; at: number }>();
    const out = await env.DB.prepare('SELECT id, status FROM gifts WHERE from_id = ? AND at > ? ORDER BY at DESC LIMIT 100').bind(user.id, now - GIFT_KEEP_MS).all<{ id: string; status: string }>();
    return json({
      incoming: inc.results.map(r => ({ id: r.id, from: r.from_name, kind: r.kind, item: r.item, n: r.n, note: r.note, at: r.at })),
      outgoing: out.results.map(r => ({ id: r.id, status: r.status })),
    });
  }
  const gm = /^\/gifts\/([a-z0-9]{8,32})\/(take|cancel)$/.exec(path);
  if (gm && method === 'POST') {
    const b = await body<{ token?: string }>(req);
    const token = typeof b?.token === 'string' && /^[a-z0-9]{8,40}$/.test(b.token) ? b.token : '';
    if (!token) return fail(400, '요청이 올바르지 않아요.');
    const take = gm[2] === 'take', who = take ? 'to_id' : 'from_id', to = take ? 'taken' : 'cancelled';
    const r = await env.DB.prepare(`UPDATE gifts SET status = ?, token = ?, done_at = ? WHERE id = ? AND ${who} = ? AND status = 'sent'`).bind(to, token, now, gm[1], user.id).run();
    if ((r.meta?.changes ?? 0) > 0) return json({ ok: true });
    const row = await env.DB.prepare(`SELECT status, token FROM gifts WHERE id = ? AND ${who} = ?`).bind(gm[1], user.id).first<{ status: string; token: string }>();
    if (row && row.status === to && row.token === token) return json({ ok: true });   // the same request again (a lost answer)
    if (!row) return fail(404, '없는 선물이에요.');
    return json({ error: row.status === 'taken' ? '이미 받은 선물이에요.' : '보낸 사람이 선물을 거둬 갔어요.', status: row.status }, 409);
  }
  // 친구 소식 (migration 0010): small events shared with mutual friends, kept 14 days.
  if (path === '/feed' && method === 'POST') {
    const b = await body<{ kind?: unknown; data?: unknown }>(req);
    const r = checkFeedPost(b?.kind, b?.data);
    if ('error' in r) return fail(400, r.error);
    // At most FEED_PER_DAY a day, and the same event once (a record shared again after a reload or from another device).
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM feed WHERE user_id = ? AND at > ?').bind(user.id, now - 86_400_000).first<{ n: number }>();
    if ((recent?.n ?? 0) >= FEED_PER_DAY) return json({ ok: true, posted: false });
    const dup = await env.DB.prepare('SELECT 1 AS x FROM feed WHERE user_id = ? AND kind = ? AND data = ? AND at > ?').bind(user.id, r.kind, r.data, now - FEED_KEEP_MS).first();
    if (dup) return json({ ok: true, posted: false });
    await env.DB.prepare('INSERT INTO feed (user_id, kind, data, at) VALUES (?, ?, ?, ?)').bind(user.id, r.kind, r.data, now).run();
    await env.DB.prepare('DELETE FROM feed WHERE at < ?').bind(now - FEED_KEEP_MS).run();
    return json({ ok: true, posted: true });
  }
  if (path === '/feed' && method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT u.username AS user, f.kind, f.data, f.at FROM feed f JOIN users u ON u.id = f.user_id
       WHERE f.at > ? AND f.user_id IN (SELECT a.friend_id FROM friends a JOIN friends b ON b.user_id = a.friend_id AND b.friend_id = a.user_id WHERE a.user_id = ?)
       ORDER BY f.at DESC LIMIT ?`,
    ).bind(now - FEED_KEEP_MS, user.id, FEED_READ).all<{ user: string; kind: string; data: string; at: number }>();
    return json({ events: rows.results.map(r => ({ user: r.user, kind: r.kind, data: JSON.parse(r.data) as Record<string, string | number>, at: r.at })) });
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

/** Admin: bug reports, notices and the daily stats. */
async function handleAdmin(req: Request, env: Env, path: string, method: string): Promise<Response> {
  if (path === '/stats' && method === 'GET') {
    // Every player's daily summaries summed per day (test accounts left out): players, TP by source, plays by content.
    const days = Math.max(1, Math.min(60, Number(new URL(req.url).searchParams.get('days')) || 14));
    const from = Math.floor(Date.now() / 864e5) + 1 - days;
    const rows = await env.DB.prepare('SELECT d.day, d.tp, d."use" AS use FROM daily_stats d JOIN users u ON u.id = d.user_id WHERE u.is_test = 0 AND d.day >= ?')
      .bind(from).all<{ day: number; tp: string; use: string }>();
    return json({ days: sumDays(rows.results) });
  }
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
    if (!b || b.kind !== 'notice' || !b.startsAt || !b.endsAt || b.endsAt <= b.startsAt) return fail(400, '이벤트 정보가 올바르지 않아요.');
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

// 고스트 배틀 (migration 0008): each player's saved team, fought by others while they are away.
interface GhostRow { user_id: number; team: string; name: string; avatar: string; wins: number; losses: number; updated_at: number }
async function handleGhost(req: Request, env: Env, user: { id: number; username: string }, path: string, method: string): Promise<Response | null> {
  const now = Date.now();
  const day = Math.floor(now / 864e5);
  if (path === '/ghost' && method === 'PUT') {
    const b = await body<{ team?: unknown; name?: string; avatar?: string }>(req);
    const r = checkGhostTeam(b?.team);
    if ('error' in r) return fail(400, r.error);
    await env.DB.prepare(
      'INSERT INTO ghosts (user_id, team, size, name, avatar, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET team = excluded.team, size = excluded.size, name = excluded.name, avatar = excluded.avatar, updated_at = excluded.updated_at',
    ).bind(user.id, r.team, r.size, str(b?.name, 12) || user.username, /^[a-z0-9_]{1,24}$/.test(b?.avatar ?? '') ? b!.avatar : '', now).run();
    return json({ ok: true, updatedAt: now });
  }
  if (path === '/ghost' && method === 'GET') {
    // My ghost's record while I was away, and who fought it lately.
    const row = await env.DB.prepare('SELECT wins, losses, size, updated_at FROM ghosts WHERE user_id = ?').bind(user.id).first<{ wins: number; losses: number; size: number; updated_at: number }>();
    if (!row) return json({ ghost: null });
    const recent = await env.DB.prepare('SELECT COALESCE(g.name, u.username) AS name, f.ghost_won AS won, f.at FROM ghost_fights f JOIN users u ON u.id = f.by_user LEFT JOIN ghosts g ON g.user_id = f.by_user WHERE f.ghost_user = ? ORDER BY f.at DESC LIMIT 10')
      .bind(user.id).all<{ name: string; won: number; at: number }>();
    return json({ ghost: { wins: row.wins, losses: row.losses, size: row.size, updatedAt: row.updated_at, recent: recent.results.map(r => ({ name: r.name, won: !!r.won, at: r.at })) } });
  }
  if (path === '/ghost/opponent' && method === 'GET') {
    // A random ghost that isn't mine (nor the one just skipped), leaning toward a record like my own ghost's.
    const skip = Number(new URL(req.url).searchParams.get('skip')) || 0;
    const mine = await env.DB.prepare('SELECT wins, losses FROM ghosts WHERE user_id = ?').bind(user.id).first<{ wins: number; losses: number }>();
    const rows = await env.DB.prepare('SELECT user_id, team, name, avatar, wins, losses, updated_at FROM ghosts WHERE user_id != ? AND user_id != ? ORDER BY RANDOM() LIMIT 20')
      .bind(user.id, skip).all<GhostRow>();
    let list = rows.results;
    if (!list.length && skip) list = (await env.DB.prepare('SELECT user_id, team, name, avatar, wins, losses, updated_at FROM ghosts WHERE user_id = ?').bind(skip).all<GhostRow>()).results;
    if (!list.length) return json({ ghost: null });
    const target = mine ? ghostRate(mine.wins, mine.losses) : 0.5;
    list.sort((a, b) => Math.abs(ghostRate(a.wins, a.losses) - target) - Math.abs(ghostRate(b.wins, b.losses) - target));
    const g = list[Math.floor(Math.random() * Math.min(5, list.length))];
    return json({ ghost: { id: g.user_id, name: g.name, avatar: g.avatar, team: JSON.parse(g.team), wins: g.wins, losses: g.losses, updatedAt: g.updated_at } });
  }
  if (path === '/ghost/list' && method === 'GET') {
    // Opponents to pick from: my mutual friends' ghosts first, then players whose ghost's record is near my own ghost's.
    const mine = await env.DB.prepare('SELECT wins, losses FROM ghosts WHERE user_id = ?').bind(user.id).first<{ wins: number; losses: number }>();
    const friends = await env.DB.prepare(
      'SELECT g.user_id, g.team, g.name, g.avatar, g.wins, g.losses, g.updated_at FROM ghosts g JOIN friends a ON a.user_id = ? AND a.friend_id = g.user_id JOIN friends b ON b.user_id = g.user_id AND b.friend_id = ? ORDER BY g.updated_at DESC LIMIT 12',
    ).bind(user.id, user.id).all<GhostRow>();
    const fids = new Set(friends.results.map(r => r.user_id));
    const rows = await env.DB.prepare('SELECT user_id, team, name, avatar, wins, losses, updated_at FROM ghosts WHERE user_id != ? ORDER BY RANDOM() LIMIT 40')
      .bind(user.id).all<GhostRow>();
    const target = mine ? ghostRate(mine.wins, mine.losses) : 0.5;
    const others = rows.results.filter(r => !fids.has(r.user_id))
      .sort((a, b) => Math.abs(ghostRate(a.wins, a.losses) - target) - Math.abs(ghostRate(b.wins, b.losses) - target)).slice(0, 8);
    const out = (g: GhostRow, friend: boolean) => ({ id: g.user_id, name: g.name, avatar: g.avatar, team: JSON.parse(g.team), wins: g.wins, losses: g.losses, updatedAt: g.updated_at, friend });
    return json({ ghosts: [...friends.results.map(g => out(g, true)), ...others.map(g => out(g, false))] });
  }
  if (path === '/ghost/result' && method === 'POST') {
    // A fight against ghost `id` ended (`won` = the challenger won). Counted a few times a day per challenger only.
    const b = await body<{ id?: number; won?: boolean }>(req);
    const id = Number(b?.id);
    if (!Number.isInteger(id) || id === user.id || typeof b?.won !== 'boolean') return fail(400, '결과가 올바르지 않아요.');
    const counts = await env.DB.prepare('SELECT COUNT(*) AS n, SUM(ghost_user = ?) AS same FROM ghost_fights WHERE by_user = ? AND day = ?').bind(id, user.id, day).first<{ n: number; same: number | null }>();
    if ((counts?.n ?? 0) >= GHOST_RESULTS_PER_DAY || (counts?.same ?? 0) >= GHOST_RESULTS_PER_GHOST) return json({ ok: true, counted: false });
    const r = await env.DB.prepare(`UPDATE ghosts SET ${b.won ? 'losses = losses + 1' : 'wins = wins + 1'} WHERE user_id = ?`).bind(id).run();
    if (!r.meta.changes) return json({ ok: true, counted: false });
    await env.DB.prepare('INSERT INTO ghost_fights (ghost_user, by_user, ghost_won, day, at) VALUES (?, ?, ?, ?, ?)').bind(id, user.id, b.won ? 0 : 1, day, now).run();
    await env.DB.prepare('DELETE FROM ghost_fights WHERE at < ?').bind(now - 30 * 864e5).run();
    return json({ ok: true, counted: true });
  }
  return null;
}

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, '');
  const method = req.method;
  // Only the latest build plays online (owner's call): logins, saves and rooms from an older page are turned away and the
  // page updates itself (client ui/pwa.ts on `update`). Room sockets carry the build in ?b=.
  const gated = path === '/signup' || path === '/login' || path === '/rooms' || /^\/(rooms|presence)\/[^/]+\/ws$/.test(path)
    || (path.startsWith('/slots') && method !== 'GET') || path.startsWith('/mine/') || path.startsWith('/forge/') || path.startsWith('/raid/') || ((path.startsWith('/home') || path.startsWith('/ghost') || path === '/feed' || path.startsWith('/gifts')) && method !== 'GET');
  if (env.BUILD && gated && (req.headers.get('x-build') ?? url.searchParams.get('b')) !== env.BUILD)
    return json({ error: '새 버전이 나왔어요. 업데이트한 뒤 다시 시도해 주세요.', update: true }, 426);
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
    if (!text.trim()) return fail(400, '내용을 적어 주세요.');
    const who = await userFromToken(env, bearer(req));
    const context = JSON.stringify(b?.context ?? {}).slice(0, who ? 1_200_000 : 200_000); // anonymous: a smaller attachment
    // Limits: 20 a day per account; reports without an account share 30 an hour.
    const since = Date.now() - (who ? 864e5 : 36e5);
    const n = await env.DB.prepare(who ? 'SELECT COUNT(*) AS n FROM reports WHERE user_id = ? AND created_at > ?' : 'SELECT COUNT(*) AS n FROM reports WHERE user_id IS NULL AND created_at > ?')
      .bind(...(who ? [who.id, since] : [since])).first<{ n: number }>();
    if ((n?.n ?? 0) >= (who ? 20 : 30)) return fail(429, '신고가 너무 많아요. 잠시 뒤에 다시 보내 주세요.');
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
  if (path === '/stats/day' && method === 'POST') {
    // This player's summary of one local day (client game/dailyStats.ts), replacing what was sent before for that day.
    const r = checkDay(await body<unknown>(req), Math.floor(Date.now() / 864e5));
    if ('error' in r) return fail(400, r.error);
    const tp = JSON.stringify(r.tp), use = JSON.stringify(r.use);
    if (tp.length + use.length > 16_000) return fail(413, '통계가 너무 커요.');
    await env.DB.prepare('INSERT INTO daily_stats (user_id, day, tp, "use", updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, day) DO UPDATE SET tp = excluded.tp, "use" = excluded."use", updated_at = excluded.updated_at')
      .bind(user.id, r.day, tp, use, Date.now()).run();
    return json({ ok: true });
  }
  if (path === '/ping' && method === 'POST') {
    await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), user.id).run();
    return json({ ok: true });
  }
  const social = await handleSocial(req, env, user, path, method);
  if (social) return social;
  const ghost = await handleGhost(req, env, user, path, method);
  if (ghost) return ghost;
  if (path === '/logout' && method === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(bearer(req)).run();
    return json({ ok: true });
  }
  if (path === '/slots' && method === 'GET') {
    // `slots` (the data) is all old clients read; `info` carries each slot's revision for sync.
    const rows = await env.DB.prepare('SELECT slot, data, updated_at, rev, device, device_name FROM slots WHERE user_id = ?').bind(user.id).all<SlotRow & { slot: number }>();
    const slots: (string | null)[] = [null, null, null];
    const info: (ReturnType<typeof slotInfo> | null)[] = [null, null, null];
    for (const r of rows.results) if (r.slot >= 0 && r.slot < 3) { slots[r.slot] = r.data; info[r.slot] = slotInfo(r); }
    return json({ slots, info });
  }
  if (path === '/slots/info' && method === 'GET') {
    // A cheap look for saves made on other devices (no save data).
    const rows = await env.DB.prepare('SELECT slot, updated_at, rev, device, device_name FROM slots WHERE user_id = ?').bind(user.id).all<SlotRow & { slot: number }>();
    const info: (ReturnType<typeof slotInfo> | null)[] = [null, null, null];
    for (const r of rows.results) if (r.slot >= 0 && r.slot < 3) info[r.slot] = slotInfo(r);
    return json({ info });
  }
  const slotMatch = /^\/slots\/([0-2])$/.exec(path);
  if (slotMatch) {
    const slot = +slotMatch[1];
    if (method === 'PUT') {
      const b = await body<{ data?: string; updatedAt?: number; baseRev?: number; device?: string; deviceName?: string }>(req);
      if (!b?.data || typeof b.data !== 'string') return fail(400, '저장할 데이터가 없어요.');
      if (b.data.length > MAX_SLOT_BYTES) return fail(413, '세이브 데이터가 너무 커요.');
      if (slot !== 0) return fail(400, '기록은 하나만 저장할 수 있어요.');
      if (!currentSave(b.data)) return fail(426, '예전 버전의 기록은 저장할 수 없어요. 새로고침해 주세요.');
      const updatedAt = Number(b.updatedAt) || Date.now();
      if (typeof b.baseRev !== 'number') {
        // Old clients (no revision): the later save time wins, stale writes from another device are ignored.
        await backupSlot(env, user.id, slot);
        await env.DB.prepare(
          'INSERT INTO slots (user_id, slot, data, updated_at, rev) VALUES (?, ?, ?, ?, 1) ON CONFLICT(user_id, slot) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, rev = slots.rev + 1, device = NULL, device_name = NULL WHERE excluded.updated_at >= slots.updated_at',
        ).bind(user.id, slot, b.data, updatedAt).run();
        return json({ ok: true });
      }
      // Sync clients: a write lands only on top of the revision it was made from; otherwise 409 with the newer save.
      const device = str(b.device, 40), deviceName = str(b.deviceName, 40);
      const conflict = async () => {
        const cur = await env.DB.prepare('SELECT data, updated_at, rev, device, device_name FROM slots WHERE user_id = ? AND slot = ?').bind(user.id, slot).first<SlotRow>();
        return cur ? json({ error: '다른 기기에서 저장한 기록이 있어요.', conflict: true, data: cur.data, ...slotInfo(cur) }, 409) : fail(409, '다시 시도해 주세요.');
      };
      const cur = await env.DB.prepare('SELECT rev FROM slots WHERE user_id = ? AND slot = ?').bind(user.id, slot).first<{ rev: number }>();
      if (cur && cur.rev !== b.baseRev) return conflict();
      if (cur) {
        await backupSlot(env, user.id, slot);
        const r = await env.DB.prepare('UPDATE slots SET data = ?, updated_at = ?, rev = rev + 1, device = ?, device_name = ? WHERE user_id = ? AND slot = ? AND rev = ?')
          .bind(b.data, updatedAt, device, deviceName, user.id, slot, cur.rev).run();
        if (!r.meta.changes) return conflict();
        return json({ ok: true, rev: cur.rev + 1 });
      }
      // Nothing on the server (a new slot, or deleted elsewhere): this copy starts it.
      const r = await env.DB.prepare('INSERT INTO slots (user_id, slot, data, updated_at, rev, device, device_name) VALUES (?, ?, ?, ?, 1, ?, ?) ON CONFLICT(user_id, slot) DO NOTHING')
        .bind(user.id, slot, b.data, updatedAt, device, deviceName).run();
      if (!r.meta.changes) return conflict();
      return json({ ok: true, rev: 1 });
    }
    if (method === 'DELETE') {
      await backupSlot(env, user.id, slot, '삭제 전');
      await env.DB.prepare('DELETE FROM slots WHERE user_id = ? AND slot = ?').bind(user.id, slot).run();
      return json({ ok: true });
    }
  }
  if (path === '/mine' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT spot, taken_at, claim_user, claim_until FROM mine_spots').all<MineRow>();
    const now = Date.now();
    return json({ now, spots: Object.fromEntries(rows.results.map(r => [r.spot, mineView(r, user.id, now)])) });
  }
  const mineMatch = /^\/mine\/(claim|done)$/.exec(path);
  if (mineMatch && method === 'POST') {
    const b = await body<{ spot?: string }>(req);
    const spot = String(b?.spot ?? '');
    if (!MINE_SPOT.test(spot)) return fail(400, '알 수 없는 자리예요.');
    const now = Date.now();
    if (mineMatch[1] === 'claim') {
      // Free (nobody else digging there) and grown back since it was last taken: it is yours while you work it.
      const r = await env.DB.prepare(
        'INSERT INTO mine_spots (spot, taken_at, claim_user, claim_until) VALUES (?, 0, ?, ?) ON CONFLICT(spot) DO UPDATE SET claim_user = excluded.claim_user, claim_until = excluded.claim_until WHERE (mine_spots.claim_until <= ? OR mine_spots.claim_user = excluded.claim_user) AND mine_spots.taken_at + ? <= ?',
      ).bind(spot, user.id, now + MINE_CLAIM_MS, now, mineRespawn(spot), now).run();
      if (r.meta.changes) return json({ ok: true, now });
      const cur = await env.DB.prepare('SELECT spot, taken_at, claim_user, claim_until FROM mine_spots WHERE spot = ?').bind(spot).first<MineRow>();
      const view = cur ? mineView(cur, user.id, now) : null;
      return json({ error: view?.busy ? '다른 사람이 먼저 캐고 있어요.' : '누군가 방금 캐 갔어요.', now, spot: view }, 409);
    }
    // Done: taken now (it grows back from here). Only the one who claimed it.
    await env.DB.prepare('UPDATE mine_spots SET taken_at = ?, claim_user = NULL, claim_until = 0 WHERE spot = ? AND claim_user = ?').bind(now, spot, user.id).run();
    return json({ ok: true, now });
  }
  // 대장간 의뢰 게시판 (migration 0012; client game/forgeBoard.ts): first come first served.
  // 레이드 존: the openings somebody has won. A den won is gone for everybody until it opens next (owner's rule).
  if (path === '/raid' && method === 'GET') {
    const now = Date.now();
    if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM raid_clears WHERE at < ?').bind(now - 6 * RAID_PERIOD).run();
    const rows = await env.DB.prepare('SELECT id FROM raid_clears WHERE at > ?').bind(now - 2 * RAID_PERIOD).all<{ id: string }>();
    return json({ now, gone: rows.results.map(r => r.id) });
  }
  if (path === '/raid/clear' && method === 'POST') {
    const b = await body<{ id?: string }>(req), id = String(b?.id ?? ''), m = RAID_DEN.exec(id), now = Date.now(), epoch = Math.floor(now / RAID_PERIOD);
    if (!m || Number(m[1]) > epoch || Number(m[1]) < epoch - 2) return fail(400, '알 수 없는 레이드 존이에요.');
    await env.DB.prepare('INSERT INTO raid_clears (id, user_id, at) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING').bind(id, user.id, now).run();
    return json({ ok: true });
  }
  if (path === '/forge' && method === 'GET') {
    const now = Date.now();
    if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM forge_board WHERE (done_at > 0 AND done_at < ?) OR (done_at = 0 AND claim_until < ?)').bind(now - FORGE_KEEP_MS, now - FORGE_KEEP_MS).run();
    const rows = await env.DB.prepare('SELECT id, user_id, claim_until, done_at FROM forge_board WHERE done_at > ? OR claim_until > ?').bind(now - FORGE_KEEP_MS, now).all<{ id: string; user_id: number; claim_until: number; done_at: number }>();
    return json({
      now,
      done: rows.results.filter(r => r.done_at).map(r => r.id),
      busy: rows.results.filter(r => !r.done_at && r.claim_until > now && r.user_id !== user.id).map(r => r.id),
    });
  }
  const forgeMatch = /^\/forge\/(claim|take)$/.exec(path);
  if (forgeMatch && method === 'POST') {
    const b = await body<{ id?: string }>(req);
    const id = String(b?.id ?? '');
    if (!FORGE_ID.test(id)) return fail(400, '알 수 없는 의뢰예요.');
    const now = Date.now();
    const claim = forgeMatch[1] === 'claim';
    // Free (not done, nobody else working it) or already mine: a claim holds it while a repair is worked; take = done.
    const r = await env.DB.prepare(
      'INSERT INTO forge_board (id, user_id, claim_until, done_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id, claim_until = excluded.claim_until, done_at = excluded.done_at WHERE forge_board.done_at = 0 AND (forge_board.claim_until <= ? OR forge_board.user_id = excluded.user_id)',
    ).bind(id, user.id, claim ? now + FORGE_CLAIM_MS : 0, claim ? 0 : now, now).run();
    if (r.meta.changes) return json({ ok: true, now });
    const cur = await env.DB.prepare('SELECT done_at FROM forge_board WHERE id = ?').bind(id).first<{ done_at: number }>();
    return json({ error: cur?.done_at ? '다른 사람이 먼저 맡았어요.' : '다른 사람이 지금 하고 있어요.', now }, 409);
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
