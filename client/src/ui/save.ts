import { resetForFarm } from '../game/farm/refund';
import { api, getToken, setToken, type ApiError, type SlotConflict, type SlotInfo } from '../net/api';
import { getState, setState, subscribe, toast } from './store';
import { mergeSaves, same } from '../game/saveSync';
import type { Meta, SaveSlot } from '../game/types';
import { cleanAugments } from '../game/augments/run';
import { cleanLuckAugs } from '../game/facility/luck';
import { cleanFactory } from '../game/facility/facility';
import { STARTERS } from '../game/starters';
import { species } from '../game/dex';
import { migrateDig } from '../game/dig';
import { backfillSizes } from '../game/catch';
import { migrateChef } from '../game/chef';
import { backfillHeroes } from '../game/games/maze/records';
import { migrateSkills, SKILLS_VERSION } from '../game/skills';
import { giveSkillGift, sendMail } from '../game/inbox';
import { normalizeHome } from '../game/home';
import { settleBoxes } from '../game/storage';
import { syncDex } from '../game/charm';
import { migrateForge } from '../game/forge';
import { migrateTools, TOOLS_MARK } from '../game/bazaar';
import { compactSave } from '../game/saveSize';
import { uploadStats } from './statsUpload';

// One save per account (the story is gone; the tower is all there is). Keys carry the `pt5` prefix: the
// overhaul reset every save, and older keys (`pt:slots:*`, ...) are cleared once (`purgeOld`).
const LOCAL_KEY = (user: string) => `pt5:save:${user}`;
const BACKUP_KEY = (user: string, slot: number) => `pt5:bak:${user}:${slot}`;
/** The only save index. Arrays indexed by slot keep length 1. */
export const SLOTS = [0];
/** Saves from before the overhaul (version < WIPE_VERSION) are not loaded anywhere. */
export const WIPE_VERSION = 5;
const OLD_KEYS = /^pt:(slots|bak|sync|base|pend|dun):/; // `pt:dun:*` = runs of the removed 불가사의 던전
let purged = false;
function purgeOld() {
  if (purged) return;
  purged = true;
  try {
    const old: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && OLD_KEYS.test(k)) old.push(k); }
    for (const k of old) localStorage.removeItem(k);
  } catch { /* storage blocked */ }
}

/** Save format version. Bump it with a step in `migrate` when the shape of a save changes. */
export const SAVE_VERSION = 5;
const BACKUP_EVERY = 10 * 60_000; // a local backup at most every 10 minutes per slot
const BACKUPS_KEPT = 3;

/** Bring an older save up to the current format (and fill fields older builds never wrote). */
export function migrate(s: SaveSlot): SaveSlot {
  const v = s.version ?? 0;
  // before the defaults below fill meta.skills: a save from before the skill remake has none
  if (s.meta) migrateSkills(s.meta, giveSkillGift);
  migrateTools(s.meta); // no tools at the start: the old free ones are taken back (stall purchases refunded)
  s.meta = { ...emptyMeta(), ...s.meta };
  sendMail(s.meta); // gifts to everybody, each once
  s.slot = 0;
  if (s.meta) backfillHeroes(s.meta); // 시공의 미궁 숙련 기록: what the older records tell of each hero
  migrateChef(s.meta); // 요리사: what was cooked before the profession counts as experience
  cleanAugments(s.run);
  if (s.facility) { cleanLuckAugs(s.facility); cleanFactory(s.facility); }
  unMega(s);
  migrateDig(s.meta);
  backfillSizes(s.meta);
  syncDex(s.meta); // the dex counts the box, the ranch and wild catches too
  if (s.meta.storage?.mons?.length) settleBoxes(s.meta); // 30 a box: an overfull box passes the rest on
  if (!s.meta.farm) { keepOldHome(s); resetForFarm(s.meta); } // the new farm: everything of the old one paid back, once
  if (s.meta.home) normalizeHome(s.meta.home); // furniture stranded in a room the house no longer has
  migrateForge(s.meta); // the smithy upgrades moved to the private smithy at 마이 하우스
  // the avatar picks the protagonist (owner's call 2026-12: no separate switch)
  const hero = /^hero_([mf])(_ms)?$/.exec(s.character?.avatar ?? '')?.[1] as 'm' | 'f' | undefined;
  if (hero) s.meta.townLook = hero;
  compactSave(s); // drop what only grows and is no longer needed (game/saveSize.ts, docs/save-size.md)
  s.version = Math.max(v, SAVE_VERSION);
  return s;
}
/** The save as it was before the new farm took the old home's place, once per name on this device (nothing reads it; it is there to look at if something was paid back wrongly). */
function keepOldHome(s: SaveSlot): void {
  try { const k = `pt5:prefarm:${s.character?.name ?? ''}`; if (s.meta.home && !localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ at: Date.now(), tp: s.meta.tp, home: s.meta.home, works: s.meta.works, skills: s.meta.skills })); } catch { /* no room or no storage: the server's backups remain */ }
}
/** For a while the Mega-Z forms (battle/champions.ts) could be drawn as Pokemon of their own (scout, rentals):
 * any kept Pokemon (a `Mon`: uid + species + moves) that is a Mega form goes back to the form it evolves from. */
function unMega(x: unknown, depth = 0): void {
  if (!x || typeof x !== 'object' || depth > 12) return;
  if (Array.isArray(x)) { for (const y of x) unMega(y, depth + 1); return; }
  const o = x as Record<string, unknown>;
  if (typeof o.uid === 'string' && typeof o.species === 'string' && Array.isArray(o.moves)) {
    const sp = species(o.species);
    if (sp.exists && /Mega/.test(sp.forme) && sp.battleOnly) o.species = species(Array.isArray(sp.battleOnly) ? sp.battleOnly[0] : sp.battleOnly).id;
    return;
  }
  for (const v of Object.values(o)) unMega(v, depth + 1);
}
/** A slot that is safe to load. */
const valid = (s: unknown): s is SaveSlot => !!s && typeof s === 'object' && !!(s as SaveSlot).character && !!(s as SaveSlot).meta && Array.isArray((s as SaveSlot).meta.caught) && ((s as SaveSlot).version ?? 0) >= WIPE_VERSION;

// ---------------------------------------------------------------------------------------------------
// Cloud sync (several devices, several tabs).
//
// Every slot on the server has a revision (`rev`) that each write bumps. A device remembers, per slot, the
// revision its copy is built on (`SyncRec.rev`), whether it has changes the server has not seen (`dirty`),
// and the server's copy at that revision (the *base*, `pt:base:*`). Uploads are conditional: the server
// takes a write only on top of that revision, otherwise answers 409 with its newer copy. Then:
//  - no local changes -> take the server's copy;
//  - local changes -> three-way merge (game/saveSync.ts) of base / this copy / server copy. A clean merge
//    is kept and uploaded (the copy before the merge goes to the backups); a merge that cannot be done
//    safely asks the player which copy to keep (SaveSync.tsx), and the other one is kept as a backup.
// Saves are checked on start, when the connection comes back, when the window comes to the front and every
// few minutes. Two tabs of one browser: the tab that opens a slot last owns it, the other stops saving it.
// ---------------------------------------------------------------------------------------------------

// rev: the server revision this copy is built on; dirty: changes the server has not taken yet; known: false when
// this device has no record (first sync after the update, storage cleared); deleted: deleted here, not yet on the
// server; pending: the write id of an upload whose answer never came (it may or may not have landed; its data
// is kept under PEND_KEY until the server's copy tells: every upload adds its id to `SaveSlot.writes`).
interface SyncRec { rev: number; dirty: boolean; known: boolean; deleted?: boolean; pending?: string }
const SYNC_KEY = (user: string, slot: number) => `pt5:sync:${user}:${slot}`;
const BASE_KEY = (user: string, slot: number) => `pt5:base:${user}:${slot}`;
const PEND_KEY = (user: string, slot: number) => `pt5:pend:${user}:${slot}`;
const WRITES_KEPT = 32;
function readSync(user: string, slot: number): SyncRec {
  try {
    const r = JSON.parse(localStorage.getItem(SYNC_KEY(user, slot)) ?? 'null') as SyncRec | null;
    if (r && typeof r.rev === 'number') return { ...r, known: true };
  } catch { /* fall through */ }
  return { rev: 0, dirty: true, known: false };
}
function writeSync(user: string, slot: number, r: Omit<SyncRec, 'known'> | null) {
  try {
    if (r) localStorage.setItem(SYNC_KEY(user, slot), JSON.stringify(r));
    else { localStorage.removeItem(SYNC_KEY(user, slot)); localStorage.removeItem(BASE_KEY(user, slot)); }
    if (!r?.pending) localStorage.removeItem(PEND_KEY(user, slot));
  } catch { /* storage blocked: the next sync starts over (two-way merge) */ }
}
const readBase = (user: string, slot: number) => { try { return localStorage.getItem(BASE_KEY(user, slot)); } catch { return null; } };
function writeBase(user: string, slot: number, data: string) {
  try { localStorage.setItem(BASE_KEY(user, slot), data); } catch {
    // No room for the base copy: merges with this slot fall back to two-way (more questions, nothing lost).
    try { localStorage.removeItem(BASE_KEY(user, slot)); } catch { /* ignore */ }
  }
}

/** This browser / app install (kept in local storage), and a name for it the player recognises. */
let memDevice = '';
export function deviceId(): string {
  try {
    let d = localStorage.getItem('pt:device');
    if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('pt:device', d); }
    return d;
  } catch {
    return (memDevice ||= Math.random().toString(36).slice(2, 10));
  }
}
export function deviceName(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  if (ua.includes('PokeTowerDesktop')) return 'PC 앱';
  if (/iPad|Tablet/i.test(ua)) return '태블릿';
  if (/Android|iPhone|Mobile/i.test(ua)) return '휴대폰';
  return '브라우저';
}

/** Parse a save from the server for slot `i` (null if unreadable). */
function parseSlot(data: string | null | undefined, i: number): SaveSlot | null {
  if (!data) return null;
  try {
    const d = JSON.parse(data) as SaveSlot;
    if (!valid(d)) return null;
    d.slot = i;
    return migrate(d);
  } catch {
    return null;
  }
}
/** Same game state, whatever the save time / slot index / upload ids say. */
const sameSave = (a: SaveSlot, b: SaveSlot) => same({ ...a, updatedAt: 0, slot: 0, version: 0, writes: 0 }, { ...b, updatedAt: 0, slot: 0, version: 0, writes: 0 });

export interface LocalBackup { at: number; data: string }
export function localBackups(user: string, slot: number): LocalBackup[] {
  try { return JSON.parse(localStorage.getItem(BACKUP_KEY(user, slot)) ?? '[]') as LocalBackup[]; } catch { return []; }
}
function backupLocal(user: string, slot: number, data: SaveSlot, force = false) {
  const list = localBackups(user, slot);
  if (!force && list[0] && Date.now() - list[0].at < BACKUP_EVERY) return;
  let next = [{ at: Date.now(), data: JSON.stringify(data) }, ...list].slice(0, BACKUPS_KEPT);
  // If storage is tight, keep fewer backups rather than none.
  while (next.length) {
    try { localStorage.setItem(BACKUP_KEY(user, slot), JSON.stringify(next)); return; } catch { next = next.slice(0, next.length - 1); }
  }
}
/** Put a local backup back into a slot. */
export function restoreLocalBackup(index: number, at: number): boolean {
  const acc = getState().account;
  if (!acc) return false;
  const b = localBackups(acc.username, index).find(x => x.at === at);
  if (!b) return false;
  const s = JSON.parse(b.data) as SaveSlot;
  if (!valid(s)) return false;
  const slots = [...getState().slots];
  slots[index] = migrate(s);
  setState({ slots });
  persistSlot(index);
  return true;
}

export function emptyMeta(): Meta {
  return { seen: [], caught: [], starters: [...STARTERS], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, skills: { v: SKILLS_VERSION }, works: { flags: [TOOLS_MARK] } };
}

function readLocal(user: string): (SaveSlot | null)[] {
  try {
    const arr = JSON.parse(localStorage.getItem(LOCAL_KEY(user)) ?? '[]') as (SaveSlot | null)[];
    return SLOTS.map(i => fromLocal(user, i, arr[i] ?? null));
  } catch {
    // The whole store is unreadable: rebuild each slot from its newest local backup.
    return SLOTS.map(i => fromLocal(user, i, null, true));
  }
}
/** A slot as stored, or its newest good backup if the stored copy is damaged. */
function fromLocal(user: string, i: number, s: SaveSlot | null, broken = false): SaveSlot | null {
  if (s && valid(s)) return migrate(s);
  if (!s && !broken) return null;
  for (const b of localBackups(user, i)) {
    try { const d = JSON.parse(b.data) as SaveSlot; if (valid(d)) { console.warn(`slot ${i} damaged, restored the backup from`, new Date(b.at)); return migrate(d); } } catch { /* try older */ }
  }
  return null;
}
/** One slot as this browser has it now (another tab may have written it since). */
function readLocalSlot(user: string, i: number): SaveSlot | null {
  try {
    const arr = JSON.parse(localStorage.getItem(LOCAL_KEY(user)) ?? '[]') as (SaveSlot | null)[];
    const s = arr[i] ?? null;
    return s && valid(s) ? migrate(s) : null;
  } catch {
    return null;
  }
}
/** Write one slot, leaving the others as stored (another tab may be playing them). */
function writeLocalSlot(user: string, i: number, slot: SaveSlot | null) {
  try {
    let arr: (SaveSlot | null)[] = [];
    try { arr = JSON.parse(localStorage.getItem(LOCAL_KEY(user)) ?? '[]') as (SaveSlot | null)[]; } catch { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    while (arr.length < SLOTS.length) arr.push(null);
    arr[i] = slot;
    localStorage.setItem(LOCAL_KEY(user), JSON.stringify(arr));
  } catch {
    /* storage full or blocked */
  }
}

/** First load after logging in: this device's copies at once, then the server's view of each slot. */
export async function loadSlots() {
  const acc = getState().account;
  if (!acc) return;
  purgeOld();
  setState({ slots: readLocal(acc.username), saveConflict: null, saveLocked: null });
  if (acc.offline) return;
  await syncAll();
  void uploadStats(true);
}

/** Screens where a climb / battle is held in memory: a copy changed under them sends the player to the lobby. */
const CALM = ['title', 'auth', 'slots', 'create', 'lobby', 'settings', 'dex', 'achievements', 'history', 'storage', 'bpshop', 'passives', 'card', 'collection', 'records', 'augdex', 'uniquedex', 'friends'];
/** Put a copy that came from elsewhere into slot `i` (null = the slot is gone). */
function apply(user: string, i: number, slot: SaveSlot | null) {
  const st = getState();
  const prev = st.slots[i];
  const slots = [...st.slots];
  slots[i] = slot;
  writeLocalSlot(user, i, slot);
  announce({ t: 'saved', slot: i });
  if (st.slot === i && !slot) { setState({ slots, screen: 'create', modal: null }); return; }
  const moved = st.slot === i && !CALM.includes(st.screen) && !!prev && !!slot && (!same(prev.run, slot.run) || !same(prev.facility, slot.facility) || !same(prev.ghostBattle, slot.ghostBattle));
  setState(moved ? { slots, screen: 'lobby', modal: null } : { slots });
  if (moved) toast('다른 기기에서 진행한 기록을 받아와서 로비로 돌아왔어요.');
}
/** Take the server's copy as it is. */
function adopt(user: string, i: number, remote: SaveSlot | null, data: string, rev: number) {
  writeSync(user, i, { rev, dirty: false });
  writeBase(user, i, data);
  if (remote) apply(user, i, remote);
}

/** The server has a different copy of slot `i` than the one this device built on: decide what to keep. */
async function reconcile(i: number, r: SlotConflict) {
  const acc = getState().account;
  if (!acc) return;
  const u = acc.username;
  if (heldElsewhere(i)) return;
  const local = freshest(u, i);
  const remote = parseSlot(r.data, i);
  const sync = readSync(u, i);
  if (!remote) {
    // The server's copy is unreadable: this device's copy replaces it (the server keeps a backup).
    writeSync(u, i, { rev: r.rev, dirty: true });
    if (local) schedulePush(i, 0);
    return;
  }
  if (!local || (sync.known && !sync.dirty)) { adopt(u, i, remote, r.data, r.rev); return; }
  if (sameSave(local, remote)) { writeSync(u, i, { rev: r.rev, dirty: false }); writeBase(u, i, r.data); return; }
  let baseData = sync.known ? readBase(u, i) : null;
  // An upload whose answer was lost: if the server's copy descends from it, that upload is the common base
  // (otherwise its changes would count twice); if not, it never landed and the old base stands.
  if (sync.pending && remote.writes?.includes(sync.pending)) {
    try { baseData = localStorage.getItem(PEND_KEY(u, i)); } catch { baseData = null; }
  }
  const base = baseData ? parseSlot(baseData, i) : null;
  // The base and the server copy went through migrate (compactSave): the local copy is compacted the same way, so a
  // finished climb dropped there isn't taken for a change made here.
  const res = mergeSaves(base, compactSave(structuredClone(local)), remote);
  if (!res.clean) {
    console.warn(`slot ${i}: copies differ in`, res.conflicts.slice(0, 20));
    const prev = getState().saveConflict;
    setState({ saveConflict: { slot: i, remote, remoteData: r.data, remoteRev: r.rev, remoteDevice: r.deviceName, hidden: prev?.slot === i && prev.hidden } });
    return;
  }
  if (sameSave(res.slot, remote)) { adopt(u, i, remote, r.data, r.rev); return; }
  // Merged: keep the copy from before the merge, then upload the merged one on top of the server's.
  backupLocal(u, i, local, true);
  void api.keepBackup(i, JSON.stringify(local), local.updatedAt, '합치기 전 · 이 기기', deviceName()).catch(() => undefined);
  writeSync(u, i, { rev: r.rev, dirty: true });
  writeBase(u, i, r.data);
  res.slot.updatedAt = Math.max(Date.now(), local.updatedAt, remote.updatedAt);
  if (!sameSave(res.slot, local)) {
    apply(u, i, res.slot);
    toast(`${r.deviceName ?? '다른 기기'}에서 한 진행을 이 기록에 합쳤어요.`);
  }
  schedulePush(i, 0);
}

/** The player's choice in a conflict: keep this device's copy or the server's; the other becomes a backup. */
export async function resolveConflict(keep: 'local' | 'remote') {
  const st = getState();
  const c = st.saveConflict;
  const acc = st.account;
  if (!c || !acc) return;
  const u = acc.username;
  setState({ saveConflict: null });
  const local = freshest(u, c.slot);
  if (keep === 'local' && local) {
    await api.keepBackup(c.slot, c.remoteData, c.remote.updatedAt, '충돌 · 고르지 않은 기록', c.remoteDevice ?? '다른 기기').catch(() => undefined);
    writeSync(u, c.slot, { rev: c.remoteRev, dirty: true });
    writeBase(u, c.slot, c.remoteData);
    void push(c.slot);
  } else {
    if (local) {
      backupLocal(u, c.slot, local, true);
      await api.keepBackup(c.slot, JSON.stringify(local), local.updatedAt, '충돌 · 고르지 않은 기록', deviceName()).catch(() => undefined);
    }
    adopt(u, c.slot, c.remote, c.remoteData, c.remoteRev);
  }
  toast('기록을 골랐어요. 다른 쪽은 백업에 남겨 두었어요.');
}
export const hideConflict = (hidden: boolean) => setState(s => (s.saveConflict ? { saveConflict: { ...s.saveConflict, hidden } } : {}));

/** In-memory copy of slot `i`, or this browser's stored one when another tab saved it later. */
function freshest(user: string, i: number): SaveSlot | null {
  const st = getState();
  const mem = st.slots[i];
  const owned = st.slot === i && st.saveLocked !== i;
  if (owned) return mem;
  const stored = readLocalSlot(user, i);
  if (stored && (!mem || stored.updatedAt > mem.updatedAt)) {
    const slots = [...st.slots];
    slots[i] = stored;
    setState({ slots });
    return stored;
  }
  return mem;
}

const inflight = new Set<number>();
const again = new Set<number>();
const edits: number[] = [0, 0, 0]; // local saves per slot, to tell whether one came in during an upload
/** Upload slot `i` on top of the revision this device has. */
async function push(i: number): Promise<void> {
  const st = getState();
  const acc = st.account;
  if (!acc || acc.offline || st.saveLocked === i || st.saveConflict?.slot === i || heldElsewhere(i)) return;
  if (inflight.has(i)) { again.add(i); return; }
  const u = acc.username;
  const sync = readSync(u, i);
  // Where this copy stands is unknown (no record, or an upload with no answer): compare with the server first.
  if (!sync.known || sync.pending) { void syncAll(); return; }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return; // sent when the connection is back
  const slot = freshest(u, i);
  if (!slot) return;
  inflight.add(i);
  const n = edits[i];
  const wid = Math.random().toString(36).slice(2, 10);
  slot.writes = [wid, ...(slot.writes ?? [])].slice(0, WRITES_KEPT);
  const data = JSON.stringify(slot);
  try { localStorage.setItem(PEND_KEY(u, i), data); } catch { /* no room: a lost answer then merges two-way */ }
  writeSync(u, i, { rev: sync.rev, dirty: true, pending: wid });
  try {
    const r = await api.putSlot(i, data, slot.updatedAt, sync.rev, deviceId(), deviceName());
    writeSync(u, i, { rev: r.rev, dirty: edits[i] !== n });
    writeBase(u, i, data);
  } catch (e) {
    const err = e as ApiError;
    const body = err?.body as SlotConflict | undefined;
    // An answer from the server means the write did not land; only a lost connection leaves it pending.
    if (typeof err?.status === 'number') writeSync(u, i, { rev: sync.rev, dirty: true });
    if (err?.status === 409 && body?.conflict) await reconcile(i, body);
    // Otherwise (offline, server trouble) the slot stays dirty and goes up with the next save or check.
  } finally {
    inflight.delete(i);
    if (again.delete(i)) void push(i);
  }
}
const timers: Record<number, ReturnType<typeof setTimeout>> = {};
function schedulePush(i: number, ms: number) {
  clearTimeout(timers[i]);
  timers[i] = setTimeout(() => void push(i), ms);
}

let syncing: Promise<void> | null = null;
/** Compare every slot with the server and settle the differences. */
export function syncAll(): Promise<void> {
  return (syncing ??= doSyncAll().finally(() => { syncing = null; }));
}
async function doSyncAll() {
  const acc = getState().account;
  if (!acc || acc.offline) return;
  const u = acc.username;
  let res: Awaited<ReturnType<typeof api.slots>>;
  try { res = await api.slots(); } catch { return; }
  if (getState().account?.username !== u) return;
  if (!res.info) { legacySync(u, res.slots); return; }
  for (const i of SLOTS) await syncOne(u, i, res.slots[i] ?? null, res.info[i] ?? null);
}
async function syncOne(u: string, i: number, data: string | null, info: SlotInfo | null) {
  if (heldElsewhere(i)) return; // another tab plays this slot and syncs it
  const c = getState().saveConflict;
  if (c?.slot === i && info?.rev === c.remoteRev) return; // still waiting for the player's choice
  const s = readSync(u, i);
  const local = freshest(u, i);
  if (s.deleted) {
    // Deleted here while the server could not be reached.
    if (info) await api.deleteSlot(i).then(() => writeSync(u, i, null), () => undefined);
    else writeSync(u, i, null);
    return;
  }
  if (!info || !data) {
    if (!local) { writeSync(u, i, null); return; }
    if (s.known && s.rev > 0 && !s.dirty && getState().slot !== i) {
      // Deleted on another device: follow, but keep this copy among the local backups.
      backupLocal(u, i, local, true);
      writeSync(u, i, null);
      apply(u, i, null);
      return;
    }
    writeSync(u, i, { rev: 0, dirty: true });
    await push(i);
    return;
  }
  if (s.known && info.rev === s.rev) {
    if (s.pending) writeSync(u, i, { rev: s.rev, dirty: true }); // the server never moved: that upload did not land
    if (!local) adopt(u, i, parseSlot(data, i), data, info.rev);
    else if (s.dirty) await push(i);
    return;
  }
  await reconcile(i, { ...info, conflict: true, data });
}
/** A server that does not know revisions yet (only during a deploy): the newer save time wins, as before. */
function legacySync(u: string, remoteData: (string | null)[]) {
  const slots = SLOTS.map(i => {
    const r = parseSlot(remoteData[i], i);
    const l = freshest(u, i);
    if (l && (!r || l.updatedAt > r.updatedAt)) {
      void api.putSlot(i, JSON.stringify(l), l.updatedAt, 0, deviceId(), deviceName()).catch(() => undefined);
      return l;
    }
    if (r) writeLocalSlot(u, i, r);
    return r;
  });
  setState({ slots });
}

/** A light look at the server's revisions; a full sync only when something moved or waits to go up. */
export async function checkRemote() {
  const acc = getState().account;
  if (!acc || acc.offline || syncing) return;
  let info: (SlotInfo | null)[];
  try { ({ info } = await api.slotInfo()); } catch { return; }
  const u = acc.username;
  const stale = SLOTS.some(i => {
    if (heldElsewhere(i)) return false;
    const s = readSync(u, i);
    const x = info[i] ?? null;
    if (!x) return !!getState().slots[i] || !!s.deleted;
    return !s.known || s.dirty || !!s.deleted || x.rev !== s.rev;
  });
  if (stale) await syncAll();
}

const lastPersist: (number | undefined)[] = [];
const PLAY_GAP = 2 * 60_000; // play time counts at most this much between two saves
/** Persist a slot locally now and to the server shortly after (debounced). */
export function persistSlot(index: number) {
  const st = getState();
  const acc = st.account;
  const slot = st.slots[index];
  if (!acc || !slot || st.saveLocked === index) return;
  const now = Date.now();
  const last = lastPersist[index];
  lastPersist[index] = now;
  if (last) slot.meta.playMs = (slot.meta.playMs ?? 0) + Math.min(now - last, PLAY_GAP);
  slot.updatedAt = now;
  slot.version = SAVE_VERSION;
  edits[index]++;
  writeLocalSlot(acc.username, index, slot);
  backupLocal(acc.username, index, slot);
  announce({ t: 'saved', slot: index });
  if (acc.offline) return;
  const s = readSync(acc.username, index);
  if (s.known && !s.dirty) writeSync(acc.username, index, { rev: s.rev, dirty: true });
  schedulePush(index, 800);
  void uploadStats();
}

export function updateSlot(fn: (s: SaveSlot) => void) {
  const st = getState();
  if (st.slot === null) return;
  const slots = [...st.slots];
  const s = slots[st.slot];
  if (!s) return;
  fn(s);
  slots[st.slot] = { ...s };
  setState({ slots });
  persistSlot(st.slot);
}

export async function deleteSlot(index: number) {
  const st = getState();
  const old = st.slots[index];
  const slots = [...st.slots];
  slots[index] = null;
  setState({ slots });
  if (!st.account) return;
  const u = st.account.username;
  if (old) backupLocal(u, index, old, true);
  writeLocalSlot(u, index, null);
  announce({ t: 'saved', slot: index });
  if (st.account.offline) return;
  clearTimeout(timers[index]);
  try {
    await api.deleteSlot(index);
    writeSync(u, index, null);
  } catch {
    writeSync(u, index, { rev: 0, dirty: false, deleted: true }); // sent with the next sync
  }
}

/** After logging in: the one save opens (or a new one is made). */
export function enterGame() {
  const st = getState();
  setState({ slot: 0, screen: st.slots[0] ? 'lobby' : 'create', modal: null });
}

/** The startup login check: the title waits for it when 시작하기 is pressed (it never opens the game by itself). */
let restoring: Promise<boolean> = Promise.resolve(false);
export function startRestore() { restoring = restoreSession(); }
export const sessionRestored = () => restoring;

export async function restoreSession(): Promise<boolean> {
  if (!getToken()) return false;
  try {
    const me = await api.me();
    // A slow answer: the player went in another way meanwhile (offline, a login): never switch the account under them.
    if (getState().account) return false;
    setState({ account: { username: me.username, offline: false, admin: me.admin } });
    await loadSlots();
    return true;
  } catch (e) {
    // Only a refused session ends it: no network at start (or a server hiccup) keeps the login for the next try.
    if ((e as ApiError | undefined)?.status === 401) setToken(null);
    return false;
  }
}

export function exportSlot(index: number): string {
  const s = getState().slots[index];
  return s ? btoa(unescape(encodeURIComponent(JSON.stringify(s)))) : '';
}
export function importSlot(index: number, code: string): boolean {
  try {
    const s = JSON.parse(decodeURIComponent(escape(atob(code.trim())))) as SaveSlot;
    if (!valid(s)) return false;
    s.slot = index;
    const slots = [...getState().slots];
    slots[index] = migrate(s); // a code from an older build gets the same upgrades as any loaded save
    setState({ slots });
    persistSlot(index);
    return true;
  } catch {
    return false;
  }
}

/** Replace a slot with one of the server's backups. */
export async function restoreBackup(index: number, savedAt: number) {
  const acc = getState().account;
  if (!acc || acc.offline) return false;
  const { data, updatedAt, rev } = await api.restore(index, savedAt, deviceId(), deviceName());
  const slot = parseSlot(data, index);
  if (!slot) return false;
  slot.updatedAt = updatedAt;
  if (rev !== undefined) { writeSync(acc.username, index, { rev, dirty: false }); writeBase(acc.username, index, data); }
  const slots = [...getState().slots];
  slots[index] = slot;
  writeLocalSlot(acc.username, index, slot);
  announce({ t: 'saved', slot: index });
  setState({ slots });
  return true;
}

// ---- tabs: one browser, one owner per slot ----
// The tab that opens a slot owns it: it says so (`claim`, repeated every HOLD_EVERY while open, `release` when
// it leaves), other tabs with the slot open stop saving it (`saveLocked`), and no other tab syncs it meanwhile.
type TabMsg = { t: 'claim' | 'release' | 'saved'; slot: number; user?: string; tab?: string };
const TAB = Math.random().toString(36).slice(2);
let chan: BroadcastChannel | null = null;
const HOLD_EVERY = 30_000;
const othersHold = new Map<number, number>(); // slot -> when another tab last said it holds it
const heldElsewhere = (i: number) => Date.now() - (othersHold.get(i) ?? 0) < HOLD_EVERY * 3;
function announce(m: TabMsg) {
  const u = getState().account?.username;
  try { chan?.postMessage({ ...m, user: u, tab: TAB }); } catch { /* closed */ }
}
/** "이 창에서 계속하기": take the slot back from the other tab, with what that tab saved. */
export function takeOverSlot() {
  const st = getState();
  const i = st.saveLocked;
  if (i === null || i === undefined || !st.account) return;
  const fresh = readLocalSlot(st.account.username, i);
  const slots = [...st.slots];
  if (fresh) slots[i] = fresh;
  lastPersist[i] = undefined;
  othersHold.delete(i);
  setState({ slots, saveLocked: null, screen: CALM.includes(st.screen) ? st.screen : 'lobby', modal: null });
  announce({ t: 'claim', slot: i });
}

let started = false;
/** Start the background parts of sync (once, from App). */
export function startSync() {
  if (started || typeof window === 'undefined') return;
  started = true;
  if (typeof BroadcastChannel !== 'undefined') {
    chan = new BroadcastChannel('pt:saves');
    chan.onmessage = (e: MessageEvent<TabMsg>) => {
      const m = e.data;
      const st = getState();
      if (!m || m.tab === TAB || !st.account || m.user !== st.account.username) return;
      if (m.t === 'claim') {
        othersHold.set(m.slot, Date.now());
        if (st.slot === m.slot && st.saveLocked !== m.slot) {
          clearTimeout(timers[m.slot]);
          setState({ saveLocked: m.slot });
        }
      } else if (m.t === 'release') {
        othersHold.delete(m.slot);
      } else if (m.t === 'saved' && (st.slot !== m.slot || st.saveLocked === m.slot)) {
        // Keep the list (모험 기록, previews) in step with what the other tab saved.
        const slots = [...st.slots];
        slots[m.slot] = readLocalSlot(st.account.username, m.slot);
        if (!same(slots[m.slot], st.slots[m.slot])) setState({ slots });
      }
    };
  }
  // Opening a slot claims it from other tabs, with the newest copy this browser has; then a look at the server.
  let open: number | null = getState().slot;
  subscribe(() => {
    const st = getState();
    const s = st.slot;
    if (s === open) return;
    if (open !== null) announce({ t: 'release', slot: open });
    open = s;
    if (s === null || !st.account) return;
    lastPersist[s] = undefined;
    othersHold.delete(s);
    const stored = readLocalSlot(st.account.username, s);
    const mem = st.slots[s];
    if (stored && mem && stored.updatedAt > mem.updatedAt) {
      const slots = [...st.slots];
      slots[s] = stored;
      setState({ slots });
    }
    announce({ t: 'claim', slot: s });
    void checkRemote();
  });
  setInterval(() => {
    const st = getState();
    if (st.slot !== null && st.saveLocked !== st.slot) announce({ t: 'claim', slot: st.slot });
  }, HOLD_EVERY);
  window.addEventListener('pagehide', () => { const s = getState().slot; if (s !== null && getState().saveLocked !== s) announce({ t: 'release', slot: s }); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void checkRemote(); });
  setInterval(() => { if (document.visibilityState === 'visible') void checkRemote(); }, 3 * 60_000);
}
