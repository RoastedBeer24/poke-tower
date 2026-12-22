import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mergeSaves, summarize, progressScore, same } from '../src/game/saveSync';
import type { Meta, Mon, SaveSlot } from '../src/game/types';
import {
  newHome as rawHome, plant, harvest, tick, homeOf, totalMs, CROPS, startBatch, applyHelp, upgradeHouse, buyLand, placeSprinklerAt, buySprinkler, fromShed, giveItem, bagCount, haveGood, oldPlotId, sprinklersOwned,
  weatherAt, HOUSE_LEVELS, LANDS, SPRINKLER_PRICE, type HomeSave,
} from '../src/game/home';

/** A home whose whole first field is tilled (the hoe's work), for tests about growing. */
const P = (k: number) => oldPlotId(k);
const newHome = () => { const h = rawHome(); for (let k = 0; k < 36; k++) h.field[P(k)] = { t: 1 }; return h; };

// ---------------------------------------------------------------------------------------------------
// Pure merge rules
// ---------------------------------------------------------------------------------------------------
const mon = (uid: string, extra: Partial<Mon> = {}): Mon => ({ uid, species: 'pikachu', level: 10, exp: 100, nature: 'hardy', ability: 'static', moves: [{ id: 'thunderbolt', pp: 15 }], evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, hp: 30, teraType: 'Electric', gender: 'M', shiny: false, ...extra });
function save(meta: Partial<Meta> = {}, rest: Partial<SaveSlot> = {}): SaveSlot {
  return {
    slot: 0,
    character: { name: '레드', avatar: 'hero_m' },
    meta: { seen: [], caught: [], starters: ['bulbasaur'], eggMoves: [], tp: 100, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, ...meta },
    updatedAt: 1000,
    version: 5,
    ...rest,
  };
}
const edit = (s: SaveSlot, at: number, fn: (s: SaveSlot) => void): SaveSlot => {
  const c = JSON.parse(JSON.stringify(s)) as SaveSlot;
  fn(c);
  c.updatedAt = at;
  return c;
};

describe('mergeSaves: the 마이 하우스 reset', () => {
  it('a home from before the reset never mixes with a reset one', () => {
    const old = { ...newHome(), v: 2, level: 3, xp: 900 };
    const base = save({ home: structuredClone(old) });
    const a = edit(base, 2000, s => { s.meta.home = newHome(); s.meta.home.xp = 10; });   // this device reset
    const b = edit(base, 3000, s => { s.meta.home!.xp = 950; });                         // the other played on
    const r = mergeSaves(base, a, b).slot.meta.home!;
    expect(r.v).toBe(4); expect(r.level).toBe(0); expect(r.xp).toBe(10);
  });
});

describe('mergeSaves: daily caps', () => {
  it('both devices playing on the same day add up; a new day takes the newer copy', () => {
    const base = save({ games: { day: 'D1', plays: { blackjack: 2 }, net: { blackjack: 100 }, vf: 3 }, quiz: { day: 'D1', bp: 1 } });
    const a = edit(base, 2000, s => { s.meta.games!.plays.blackjack = 5; s.meta.games!.net.blackjack = 400; s.meta.quiz!.bp = 3; });
    const b = edit(base, 3000, s => { s.meta.games!.plays.blackjack = 4; s.meta.games!.plays.race = 1; s.meta.games!.net.blackjack = 300; s.meta.games!.vf = 4; s.meta.quiz!.bp = 2; });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.games).toMatchObject({ day: 'D1', plays: { blackjack: 7, race: 1 }, net: { blackjack: 600 }, vf: 4 });
    expect(r.slot.meta.quiz!.bp).toBe(4);
    // yesterday's base: both of today's records count from zero
    const c = edit(base, 2000, s => { s.meta.games = { day: 'D2', plays: { race: 2 }, net: {} }; });
    const d = edit(base, 3000, s => { s.meta.games = { day: 'D2', plays: { race: 3 }, net: {} }; });
    expect(mergeSaves(base, c, d).slot.meta.games!.plays.race).toBe(5);
  });
});

describe('mergeSaves: three-way', () => {
  const base = save({ works: { flags: ['woke'], mine: { taken: { r1: 1 } } }, storage: { capacity: 30, mons: [mon('a'), mon('b')] } });

  it('only one side changed: takes it whole (fast-forward)', () => {
    const b = edit(base, 2000, s => { s.meta.tp = 50; s.meta.works!.flags!.push('ch1'); });
    const r = mergeSaves(base, base, b);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.tp).toBe(50);
    expect(r.slot.meta.works!.flags).toEqual(['woke', 'ch1']);
  });

  it('spendable currencies add both deltas: nothing duplicated, nothing lost', () => {
    const a = edit(base, 2000, s => { s.meta.tp += 40; });
    const b = edit(base, 3000, s => { s.meta.tp -= 30; });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.tp).toBe(110); // 100 + 40 - 30
  });

  it('spending the same coins on both devices is a conflict, never a negative balance', () => {
    const a = edit(base, 2000, s => { s.meta.tp = 0; });
    const b = edit(base, 3000, s => { s.meta.tp = 10; });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(false);
    expect(r.conflicts).toContain('meta.tp');
    expect(r.slot.meta.tp).toBe(0);
  });

  it('work flags, dex and achievements are unions', () => {
    const a = edit(base, 2000, s => { s.meta.works!.flags!.push('a1'); s.meta.caught.push('pidgey'); s.meta.achievements.push('x'); });
    const b = edit(base, 3000, s => { s.meta.works!.flags!.push('b1'); s.meta.caught.push('rattata'); s.meta.seen.push('zubat'); });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    expect(new Set(r.slot.meta.works!.flags)).toEqual(new Set(['woke', 'a1', 'b1']));
    expect(new Set(r.slot.meta.caught)).toEqual(new Set(['pidgey', 'rattata']));
    expect(r.slot.meta.seen).toEqual(['zubat']);
    expect(r.slot.meta.achievements).toEqual(['x']);
  });

  it('counters add both sides, best records keep the best', () => {
    const b0 = edit(base, 1000, s => { s.meta.clears = 5; s.meta.playMs = 60_000; s.meta.bestStage = 4; s.meta.works!.mine = { taken: { r1: 1 }, veins: 1 }; s.meta.pvp = { wins: 1, losses: 1 }; });
    const a = edit(b0, 2000, s => { s.meta.clears = 6; s.meta.playMs = 120_000; s.meta.bestStage = 7; s.meta.works!.mine = { taken: { r1: 5 }, veins: 3 }; s.meta.pvp = { wins: 2, losses: 1 }; });
    const b = edit(b0, 3000, s => { s.meta.clears = 7; s.meta.playMs = 90_000; s.meta.bestStage = 6; s.meta.works!.mine = { taken: { r1: 3, r2: 4 }, veins: 2 }; s.meta.pvp = { wins: 1, losses: 3 }; });
    const r = mergeSaves(b0, a, b);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.clears).toBe(8);
    expect(r.slot.meta.playMs).toBe(150_000);
    expect(r.slot.meta.bestStage).toBe(7);
    expect(r.slot.meta.works!.mine).toEqual({ taken: { r1: 5, r2: 4 }, veins: 4 });
    expect(r.slot.meta.pvp).toEqual({ wins: 2, losses: 3 });
  });

  it('positions and looks take the newer side without asking', () => {
    const a = edit(base, 2000, s => { s.meta.townPos = { map: 'corner', x: 1, y: 1, dir: 'up' }; s.character.name = '레드A'; });
    const b = edit(base, 3000, s => { s.meta.townPos = { map: 'towerlobby', x: 5, y: 5, dir: 'down' }; s.character.name = '레드B'; });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.townPos!.map).toBe('towerlobby');
    expect(r.slot.character.name).toBe('레드B');
  });

  it('box Pokemon: catches on both sides are kept, releases are honoured', () => {
    const a = edit(base, 2000, s => { s.meta.storage!.mons.push(mon('c')); s.meta.storage!.mons = s.meta.storage!.mons.filter(m => m.uid !== 'b'); });
    const b = edit(base, 3000, s => { s.meta.storage!.mons.push(mon('d')); });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.storage!.mons.map(m => m.uid).sort()).toEqual(['a', 'c', 'd']);
  });

  it('a Pokemon trained on both devices merges field-wise (level up here, ability bought there)', () => {
    const a = edit(base, 2000, s => { const m = s.meta.storage!.mons[0]; m.level = 15; m.exp = 500; m.hp = 10; });
    const b = edit(base, 3000, s => { const m = s.meta.storage!.mons[0]; m.level = 12; m.exp = 300; m.ability = 'lightningrod'; m.hp = 40; });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    const m = r.slot.meta.storage!.mons[0];
    expect([m.level, m.exp, m.ability, m.hp]).toEqual([15, 500, 'lightningrod', 40]);
  });

  it('released on one device but trained on the other is a conflict', () => {
    const a = edit(base, 2000, s => { s.meta.storage!.mons = s.meta.storage!.mons.filter(m => m.uid !== 'a'); });
    const b = edit(base, 3000, s => { s.meta.storage!.mons[0].level = 20; });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(false);
    expect(r.conflicts).toContain('meta.storage.mons[a]');
  });

  it('the same Pokemon given different held items on both is a conflict (no item duplicated)', () => {
    const a = edit(base, 2000, s => { s.meta.storage!.mons[0].item = 'leftovers'; });
    const b = edit(base, 3000, s => { s.meta.storage!.mons[0].item = 'lifeorb'; });
    expect(mergeSaves(base, a, b).clean).toBe(false);
  });

  it('a climb in progress changed on both devices is a conflict; on one device it carries over', () => {
    const run = { id: 'r1', stage: 1 } as unknown as SaveSlot['run'];
    const b0 = edit(base, 1000, s => { s.run = run; });
    const a = edit(b0, 2000, s => { (s.run as { stage: number }).stage = 2; });
    const b = edit(b0, 3000, s => { (s.run as { stage: number }).stage = 3; });
    expect(mergeSaves(b0, a, b).conflicts).toContain('run');
    const onlyB = mergeSaves(b0, edit(b0, 2000, s => { s.meta.tp = 1; }), b);
    expect(onlyB.clean).toBe(true);
    expect((onlyB.slot.run as { stage: number }).stage).toBe(3);
  });

  it('finished climbs: union by id, newest first', () => {
    const rec = (id: string, endedAt: number) => ({ id, endedAt } as NonNullable<Meta['history']>[number]);
    const b0 = edit(base, 1000, s => { s.meta.history = [rec('x', 10)]; });
    const a = edit(b0, 2000, s => { s.meta.history = [rec('a', 30), ...s.meta.history!]; });
    const b = edit(b0, 3000, s => { s.meta.history = [rec('b', 20), ...s.meta.history!]; });
    expect(mergeSaves(b0, a, b).slot.meta.history!.map(r => r.id)).toEqual(['a', 'b', 'x']);
  });

  it('machines with their own bookkeeping (forge, day-care, stocks) conflict when both changed', () => {
    const a = edit(base, 2000, s => { s.meta.stocks = { poke: { n: 1, cost: 10 } as never }; });
    const b = edit(base, 3000, s => { s.meta.stocks = { poke: { n: 2, cost: 20 } as never }; });
    expect(mergeSaves(base, a, b).conflicts).toContain('meta.stocks');
  });

  it('does not change its inputs and keeps the local slot index', () => {
    const a = edit(base, 2000, s => { s.meta.tp = 1; s.slot = 2; });
    const b = edit(base, 3000, s => { s.meta.caught.push('mew'); });
    const ca = JSON.stringify(a), cb = JSON.stringify(b), co = JSON.stringify(base);
    const r = mergeSaves(base, a, b);
    expect(r.slot.slot).toBe(2);
    expect([JSON.stringify(a), JSON.stringify(b), JSON.stringify(base)]).toEqual([ca, cb, co]);
  });
});

describe('mergeSaves: two-way (no common base known)', () => {
  it('identical saves are clean', () => {
    const s = save();
    expect(mergeSaves(null, s, edit(s, 5000, () => undefined)).clean).toBe(true);
  });
  it('grow-only sets and records still merge', () => {
    const a = save({ caught: ['a'], bestStage: 3, works: { flags: ['x'] } }, { updatedAt: 1 });
    const b = save({ caught: ['b'], bestStage: 5, works: { flags: ['y'] } }, { updatedAt: 2 });
    const r = mergeSaves(null, a, b);
    expect(r.clean).toBe(true);
    expect(new Set(r.slot.meta.caught)).toEqual(new Set(['a', 'b']));
    expect(r.slot.meta.bestStage).toBe(5);
  });
  it('different currencies or box contents need the player', () => {
    const a = save({ tp: 10 }, { updatedAt: 1 });
    const b = save({ tp: 20 }, { updatedAt: 2 });
    expect(mergeSaves(null, a, b).conflicts).toContain('meta.tp');
    const c = save({ storage: { capacity: 30, mons: [mon('a')] } });
    const d = save({ storage: { capacity: 30, mons: [mon('b')] } });
    expect(mergeSaves(null, c, d).clean).toBe(false);
  });
});

describe('summaries', () => {
  it('counts what the conflict screen shows', () => {
    const s = save({ caught: ['a', 'b'], playMs: 3_600_000, storage: { capacity: 30, mons: [mon('a')] } });
    expect(summarize(s)).toMatchObject({ caught: 2, boxMons: 1, playMs: 3_600_000 });
    expect(progressScore(s)).toBeGreaterThan(progressScore(save()));
  });
  it('same() compares deeply and ignores key order', () => {
    expect(same({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true);
    expect(same({ a: 1 }, { a: 1, b: undefined })).toBe(true);
    expect(same([1, 2], [2, 1])).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------------
// Sync flow (ui/save.ts) against a fake server with revisions, several "devices"
// ---------------------------------------------------------------------------------------------------
interface Row { data: string; rev: number; updatedAt: number; deviceName: string | null; device?: string | null }
interface Dev { name: string; mem: Map<string, string>; state: Record<string, unknown>; online: boolean; toasts: string[]; mod?: typeof import('../src/ui/save') }
const g = globalThis as unknown as { __dev: Dev; __drop?: boolean; __cut?: boolean; __srv: { rows: (Row | null)[]; backups: { slot: number; note: string; data: string }[] } };

vi.mock('../src/net/api', () => {
  const srv = () => g.__srv;
  const net = () => { if (!g.__dev.online) throw new TypeError('Failed to fetch'); };
  const info = (r: Row | null) => (r ? { rev: r.rev, updatedAt: r.updatedAt, device: r.device ?? null, deviceName: r.deviceName } : null);
  return {
    getToken: () => 'tok', setToken: () => undefined,
    api: {
      me: async () => { net(); return { username: 'kim' }; },
      slots: async () => { net(); return { slots: srv().rows.map(r => r?.data ?? null), info: srv().rows.map(info) }; },
      slotInfo: async () => { net(); return { info: srv().rows.map(info) }; },
      putSlot: async (i: number, data: string, updatedAt: number, baseRev: number, device: string, deviceName: string) => {
        net();
        if (g.__cut) { g.__cut = false; throw new TypeError('connection lost'); } // never reached the server
        const cur = srv().rows[i];
        if (cur && cur.rev !== baseRev) throw Object.assign(new Error('conflict'), { status: 409, body: { conflict: true, data: cur.data, ...info(cur) } });
        const rev = (cur?.rev ?? 0) + 1;
        srv().rows[i] = { data, rev, updatedAt, deviceName, device };
        if (g.__drop) { g.__drop = false; throw new TypeError('connection lost'); } // landed, answer lost
        return { ok: true, rev };
      },
      keepBackup: async (slot: number, data: string, _u: number, note: string) => { net(); srv().backups.push({ slot, note, data }); return { ok: true }; },
      deleteSlot: async (i: number) => { net(); srv().rows[i] = null; return { ok: true }; },
    },
  };
});
vi.mock('../src/ui/store', () => ({
  getState: () => g.__dev.state,
  setState: (p: Record<string, unknown> | ((s: Record<string, unknown>) => Record<string, unknown>)) => { g.__dev.state = { ...g.__dev.state, ...(typeof p === 'function' ? p(g.__dev.state) : p) }; },
  subscribe: () => () => undefined,
  toast: (m: string) => { g.__dev.toasts.push(m); },
}));
vi.stubGlobal('navigator', { get onLine() { return g.__dev?.online ?? true; }, userAgent: 'test' });
vi.stubGlobal('localStorage', {
  getItem: (k: string) => g.__dev.mem.get(k) ?? null,
  setItem: (k: string, v: string) => void g.__dev.mem.set(k, v),
  removeItem: (k: string) => void g.__dev.mem.delete(k),
});

async function device(name: string): Promise<Dev> {
  const d: Dev = { name, mem: new Map(), state: { account: { username: 'kim', offline: false }, slots: [null, null, null], slot: null, screen: 'slots' }, online: true, toasts: [] };
  g.__dev = d;
  vi.resetModules();
  d.mod = await import('../src/ui/save');
  return d;
}
/** Run `fn` as device `d`, then let its debounced uploads finish. */
async function as<T>(d: Dev, fn: (m: typeof import('../src/ui/save')) => T | Promise<T>): Promise<T> {
  g.__dev = d;
  const out = await fn(d.mod!);
  for (let k = 0; k < 6; k++) await vi.advanceTimersByTimeAsync(1000);
  return out;
}
const slot0 = (d: Dev) => (d.state.slots as (SaveSlot | null)[])[0]!;
const play = (d: Dev, fn: (s: SaveSlot) => void) => as(d, m => { d.state.slot = 0; d.state.screen = 'lobby'; m.updateSlot(fn); });
const remote0 = () => JSON.parse(g.__srv.rows[0]!.data) as SaveSlot;

describe('cloud sync between devices', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    g.__srv = { rows: [null, null, null], backups: [] };
  });
  afterEach(() => vi.useRealTimers());

  async function twoDevices() {
    const A = await device('pc');
    await as(A, m => { A.state.slots = [save({ tp: 100, works: { flags: ['woke'] } }), null, null]; A.state.slot = 0; m.persistSlot(0); });
    expect(g.__srv.rows[0]?.rev).toBe(1);
    const B = await device('phone');
    await as(B, m => m.loadSlots());
    expect(slot0(B).meta.tp).toBe(100);
    return { A, B };
  }

  it('a new device downloads the save; later saves go up on top of the revision', async () => {
    const { B } = await twoDevices();
    await play(B, s => { s.meta.tp += 5; });
    expect(g.__srv.rows[0]!.rev).toBe(2);
    expect(remote0().meta.tp).toBe(105);
  });

  it('A plays offline, B plays online, A comes back: both progress kept, nothing overwritten', async () => {
    const { A, B } = await twoDevices();
    A.online = false;
    vi.setSystemTime(2_000_000);
    await play(A, s => { s.meta.tp += 50; s.meta.works!.flags!.push('pc_flag'); s.meta.caught.push('pidgey'); });
    vi.setSystemTime(3_000_000);
    await play(B, s => { s.meta.tp -= 30; s.meta.works!.flags!.push('phone_flag'); });
    expect(remote0().meta.tp).toBe(70);
    A.online = true;
    await as(A, m => m.syncAll());
    const r = remote0();
    expect(r.meta.tp).toBe(120); // 100 + 50 - 30
    expect(new Set(r.meta.works!.flags)).toEqual(new Set(['woke', 'pc_flag', 'phone_flag', 'tools3']));
    expect(r.meta.caught).toContain('pidgey');
    expect(slot0(A).meta.tp).toBe(120);
    expect(A.state.saveConflict ?? null).toBe(null);
    expect(g.__srv.backups.some(b => b.note.includes('합치기 전'))).toBe(true);
    // B picks the merge up on its next check, without a conflict.
    await as(B, m => m.checkRemote());
    expect(slot0(B).meta.tp).toBe(120);
  });

  it('a stale copy on startup never overwrites the newer server save', async () => {
    const { A, B } = await twoDevices();
    vi.setSystemTime(5_000_000);
    await play(A, s => { s.meta.works!.flags!.push('later'); s.meta.tp = 999; });
    // B opens again with its old local copy (and, say, a clock that runs ahead).
    vi.setSystemTime(9_000_000);
    await as(B, m => m.loadSlots());
    expect(slot0(B).meta.tp).toBe(999);
    expect(remote0().meta.tp).toBe(999);
  });

  it('both spent the same BP: the player chooses, the other copy stays in the backups', async () => {
    const { A, B } = await twoDevices();
    A.online = false;
    vi.setSystemTime(2_000_000);
    await play(A, s => { s.meta.tp -= 100; s.meta.itemBag = { leftovers: 1 }; });
    vi.setSystemTime(3_000_000);
    await play(B, s => { s.meta.tp -= 100; s.meta.itemBag = { lifeorb: 1 }; });
    A.online = true;
    await as(A, m => m.syncAll());
    const c = A.state.saveConflict as { slot: number; remoteRev: number } | null;
    expect(c?.slot).toBe(0);
    expect(remote0().meta.itemBag).toEqual({ lifeorb: 1 }); // nothing went up meanwhile
    await play(A, s => { s.meta.seen.push('still_local'); }); // keeps saving locally, does not upload
    expect(remote0().meta.seen).not.toContain('still_local');
    await as(A, m => m.resolveConflict('remote'));
    expect(slot0(A).meta.itemBag).toEqual({ lifeorb: 1 });
    expect(A.state.saveConflict).toBe(null);
    const kept = g.__srv.backups.find(b => b.note.includes('충돌'));
    expect((JSON.parse(kept!.data) as SaveSlot).meta.itemBag).toEqual({ leftovers: 1 });
  });

  it('choosing this device\'s copy uploads it and backs up the server\'s', async () => {
    const { A, B } = await twoDevices();
    A.online = false;
    await play(A, s => { s.meta.tp = 0; });
    await play(B, s => { s.meta.tp = 1; });
    A.online = true;
    await as(A, m => m.syncAll());
    await as(A, m => m.resolveConflict('local'));
    expect(remote0().meta.tp).toBe(0);
    expect((JSON.parse(g.__srv.backups.find(b => b.note.includes('충돌'))!.data) as SaveSlot).meta.tp).toBe(1);
  });

  it('first sync after the update: identical copies just take the revision, no question', async () => {
    const A = await device('pc');
    const s = save({ tp: 7 });
    g.__srv.rows[0] = { data: JSON.stringify(s), rev: 0, updatedAt: s.updatedAt, deviceName: null };
    A.mem.set('pt5:save:kim', JSON.stringify([s, null, null]));
    await as(A, m => m.loadSlots());
    expect(A.state.saveConflict ?? null).toBe(null);
    await play(A, x => { x.meta.tp = 8; });
    expect(g.__srv.rows[0]!.rev).toBe(1);
    expect(remote0().meta.tp).toBe(8);
  });

  it('a slot deleted on another device is followed (a local backup is kept)', async () => {
    const { A, B } = await twoDevices();
    await as(B, m => m.deleteSlot(0));
    expect(g.__srv.rows[0]).toBe(null);
    A.state.slot = null;
    await as(A, m => m.syncAll());
    expect(slot0Maybe(A)).toBe(null);
    expect(A.mod!.localBackups('kim', 0).length).toBeGreaterThan(0);
  });

  it('a delete made offline is sent later', async () => {
    const { B } = await twoDevices();
    B.online = false;
    await as(B, m => m.deleteSlot(0));
    expect(g.__srv.rows[0]).not.toBe(null);
    B.online = true;
    await as(B, m => m.syncAll());
    expect(g.__srv.rows[0]).toBe(null);
  });

  it('counts play time between saves (capped per gap)', async () => {
    const { B } = await twoDevices();
    await play(B, () => undefined);
    vi.setSystemTime(Date.now() + 60_000);
    await play(B, () => undefined);
    vi.setSystemTime(Date.now() + 60 * 60_000); // an hour away from the game counts only the cap
    await play(B, () => undefined);
    const ms = slot0(B).meta.playMs ?? 0;
    expect(ms).toBeGreaterThanOrEqual(60_000 + 120_000);
    expect(ms).toBeLessThan(60_000 + 120_000 + 20_000);
  });
});
const slot0Maybe = (d: Dev) => (d.state.slots as (SaveSlot | null)[])[0];

describe('device names', () => {
  it('names the PC app, phones and browsers', async () => {
    const { deviceName } = await import('../src/ui/save');
    expect(deviceName('Mozilla/5.0 PokeTowerDesktop/1.2')).toBe('PC 앱');
    expect(deviceName('Mozilla/5.0 (Linux; Android 14) Mobile')).toBe('휴대폰');
    expect(deviceName('Mozilla/5.0 (Windows NT 10.0) Chrome/120')).toBe('브라우저');
  });
});

describe('lost answers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    g.__srv = { rows: [null, null, null], backups: [] };
  });
  afterEach(() => vi.useRealTimers());

  it('an upload that landed but whose answer was lost is not counted twice', async () => {
    const A = await device('pc');
    await as(A, m => { A.state.slots = [save({ tp: 100 }), null, null]; A.state.slot = 0; m.persistSlot(0); });
    g.__drop = true;
    await play(A, s => { s.meta.tp += 50; });
    expect(g.__srv.rows[0]!.rev).toBe(2);
    await play(A, s => { s.meta.tp += 1; });
    expect(remote0().meta.tp).toBe(151);
    expect(slot0(A).meta.tp).toBe(151);
    expect(A.state.saveConflict ?? null).toBe(null);
  });

  it('lost answer and another device wrote on top of it: its changes still count once', async () => {
    const A = await device('pc');
    await as(A, m => { A.state.slots = [save({ tp: 100 }), null, null]; A.state.slot = 0; m.persistSlot(0); });
    const B = await device('phone');
    await as(B, m => m.loadSlots());
    g.__drop = true;
    await play(A, s => { s.meta.tp += 50; }); // landed as rev 2, A never heard
    await as(B, m => m.syncAll());
    await play(B, s => { s.meta.caught.push('mew'); }); // rev 3 on top of A's
    await play(A, s => { s.meta.tp += 1; });
    expect(A.state.saveConflict ?? null).toBe(null);
    expect(remote0().meta.tp).toBe(151);
    expect(remote0().meta.caught).toContain('mew');
  });

  it('an upload that never reached the server is sent again, nothing lost', async () => {
    const A = await device('pc');
    await as(A, m => { A.state.slots = [save({ tp: 100 }), null, null]; A.state.slot = 0; m.persistSlot(0); });
    g.__cut = true;
    await play(A, s => { s.meta.tp += 50; });
    expect(g.__srv.rows[0]!.rev).toBe(1);
    await play(A, s => { s.meta.tp += 1; });
    expect(g.__srv.rows[0]!.rev).toBe(2);
    expect(remote0().meta.tp).toBe(151);
  });
});

describe('mergeSaves: audit fixes', () => {
  it('a different day keeps the later day, even from the older save', () => {
    const base = save({ games: { day: 'Mon Dec 07 2026', plays: {}, net: {} } });
    const phone = edit(base, 3000, s => { s.meta.games = { day: 'Wed Dec 09 2026', plays: { blackjack: 30 }, net: { blackjack: 1500 } }; });
    const pc = edit(base, 4000, s => { s.meta.games = { day: 'Tue Dec 08 2026', plays: { blackjack: 5 }, net: {} }; });
    expect(mergeSaves(base, pc, phone).slot.meta.games!.plays.blackjack).toBe(30);
    expect(mergeSaves(base, phone, pc).slot.meta.games!.plays.blackjack).toBe(30);
  });
  it('scout: signings from both devices are kept, free signings used on both add up', () => {
    const base = save({ scoutFree: 3, scout: { day: 5, rolls: 0, list: [], signed: [], tried: [] } });
    const a = edit(base, 2000, s => { s.meta.scoutFree = 5; s.meta.scout!.signed.push('U'); });
    const b = edit(base, 3000, s => { s.meta.scoutFree = 6; s.meta.scout!.tried.push('V'); s.meta.scoutSalt = 7; });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    expect(r.slot.meta.scout!.signed).toEqual(['U']);
    expect(r.slot.meta.scout!.tried).toEqual(['V']);
    expect(r.slot.meta.scoutFree).toBe(8);
  });
});

describe('mergeSaves: achievements earned on both devices', () => {
  it('a tier earned offline on both pays its TP once', async () => {
    const { ACHIEVEMENTS, tierTp } = await import('../src/game/achievements');
    const a = ACHIEVEMENTS.find(x => tierTp(x) > 0)!;
    const base = save();
    const one = edit(base, 2000, s => { s.meta.achievements!.push(a.id); s.meta.tp! += tierTp(a); });
    const two = edit(base, 3000, s => { s.meta.achievements!.push(a.id); s.meta.tp! += tierTp(a); });
    const r = mergeSaves(base, one, two);
    expect(r.slot.meta.tp).toBe(100 + tierTp(a));
    expect(r.slot.meta.achievements).toEqual([a.id]);
  });
});

describe('mergeSaves: 마이 하우스', () => {
  const H = 3600_000, D = 86400_000;
  /** Noon of a dry June day (no rain that day or the next). */
  const dry = () => { let t = new Date(2031, 5, 1, 12).getTime(); while (weatherAt(t) === 'rain' || weatherAt(t + D) === 'rain') t += D; return t; };
  const t0 = dry();
  const withHome = (fn: (h: HomeSave) => void = () => undefined) => { const h = newHome(); fn(h); return save({ home: h, tp: 100000 }); };
  const ripe = (h: HomeSave, i: number, c: 'leek' | 'tartapple') => { giveItem(h, `seed:${c}`, 1); plant(h, P(i), c, t0 - 10 * H); h.field[P(i)]!.g = totalMs(c); h.field[P(i)]!.u = t0 - H; };
  const ticked = (s: SaveSlot, at: number, now: number) => edit(s, at, x => { tick(x.meta, now); });

  it('a pick on one device and a tick on the other: picked once, not ripe again', () => {
    const base = withHome(h => ripe(h, 0, 'leek'));
    const a = edit(base, 2000, s => { harvest(homeOf(s.meta), P(0), t0, () => 0); });
    const b = ticked(base, 3000, t0 + 5 * 60_000); // newer save, only growth bookkeeping
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    const h = r.slot.meta.home!;
    expect(haveGood(h, 'leek')).toBe(haveGood(a.meta.home!, 'leek'));
    expect(h.field[P(0)]!.c).toBeUndefined();
    expect(h.xp).toBe(CROPS.leek.xp);
  });
  it('a planting on one device and a tick on the other: the planting stays (the seed was spent)', () => {
    const base = withHome();
    const a = edit(base, 2000, s => { plant(homeOf(s.meta), P(2), 'leek', t0); });
    const b = ticked(base, 3000, t0 + 60_000);
    const h = mergeSaves(base, a, b).slot.meta.home!;
    expect(h.field[P(2)]!.c).toBe('leek');
    expect(bagCount(h, 'seed:leek')).toBe(5);
  });
  it('a house Pokemon talked to on both devices the same day: its gift once', () => {
    const base = withHome();
    const put = (s: typeof base, g: 'honey' | 'pearl', d: number) => { const h = homeOf(s.meta); h.pets = ['p1']; h.petDay = { p1: d }; h.petGot = { p1: g }; h.goods[g] = (h.goods[g] ?? 0) + 1; };
    const a = edit(base, 2000, s => put(s, 'pearl', 500));
    const b = edit(base, 3000, s => put(s, 'honey', 500));
    const h = mergeSaves(base, a, b).slot.meta.home!;
    expect(h.goods.honey).toBe(1); // the newer copy's gift
    expect(h.goods.pearl ?? 0).toBe(0);
  });
  it('the same plot planted on both: the later planting stays, the other seed comes back', () => {
    const base = withHome();
    const a = edit(base, 2000, s => { plant(homeOf(s.meta), P(2), 'leek', t0); });
    const b = edit(base, 3000, s => { plant(homeOf(s.meta), P(2), 'mushroom', t0 + 60_000); });
    const h = mergeSaves(base, a, b).slot.meta.home!;
    expect(h.field[P(2)]!.c).toBe('mushroom');
    expect(bagCount(h, 'seed:leek')).toBe(6); expect(bagCount(h, 'seed:mushroom')).toBe(5);
  });
  it('the same ripe crop picked on both devices counts once', () => {
    const base = withHome(h => { ripe(h, 0, 'leek'); ripe(h, 1, 'tartapple'); });
    const a = edit(base, 2000, s => { const h = homeOf(s.meta); harvest(h, P(0), t0, () => 0); harvest(h, P(1), t0, () => 0); });
    const b = edit(base, 3000, s => { const h = homeOf(s.meta); harvest(h, P(0), t0 + 60_000, () => 0); harvest(h, P(1), t0 + 60_000, () => 0); });
    const r = mergeSaves(base, a, b);
    const h = r.slot.meta.home!;
    expect(haveGood(h, 'leek')).toBe(haveGood(a.meta.home!, 'leek'));
    expect(haveGood(h, 'tartapple')).toBe(haveGood(a.meta.home!, 'tartapple'));
    expect(h.xp).toBe(CROPS.leek.xp + CROPS.tartapple.xp);
    expect(h.field[P(1)]!.n).toBe(1); // the regrowing crop: picked once
  });
  it('a friend\'s help picked on both devices counts once', () => {
    const base = withHome(h => { ripe(h, 0, 'leek'); h.visit = 'harvest'; });
    const help = [{ id: 9, from: 'f', kind: 'harvest' as const, plots: [P(0)], at: t0 }];
    const a = edit(base, 2000, s => { applyHelp(s.meta, help, t0); });
    const b = edit(base, 3000, s => { applyHelp(s.meta, help, t0 + 30_000); });
    const h = mergeSaves(base, a, b).slot.meta.home!;
    expect(haveGood(h, 'leek')).toBe(haveGood(a.meta.home!, 'leek'));
    expect(h.helpSeen).toBe(9);
  });
  it('a 가공기 batch started on one device is kept; one taken on both gives its product once', () => {
    const base = withHome(h => { h.goods.leek = 6; startBatch(h, 'pickle', 'leek', t0 - 2 * H); });
    const a = edit(base, 2000, s => { startBatch(homeOf(s.meta), 'pickle', 'leek', t0); }); // a second one, running
    const b = ticked(base, 3000, t0 + 60_000); // takes the finished first one
    const r = mergeSaves(base, a, b);
    const h = r.slot.meta.home!;
    expect(h.machines!.length).toBe(1); // a's running batch; the taken one stays taken
    expect(haveGood(h, 'pickle')).toBe(1);
    expect(haveGood(h, 'leek')).toBe(0);
    // both take the first one
    const c = ticked(base, 2000, t0), d = ticked(base, 3000, t0 + 60_000);
    const h2 = mergeSaves(base, c, d).slot.meta.home!;
    expect(haveGood(h2, 'pickle')).toBe(1);
    expect(h2.machines ?? []).toEqual([]);
    // and the merged copy merged again with a stale one still holding the batch: not taken twice
    const h3 = mergeSaves(base, { ...r.slot, updatedAt: 4000 }, c).slot.meta.home!;
    expect(haveGood(h3, 'pickle')).toBe(1);
  });
  it('the same upgrade bought on both devices is paid once; sprinklers bought on both are all kept', () => {
    const base = withHome();
    const a = edit(base, 2000, s => { upgradeHouse(s.meta); s.meta.home!.xp = 1e6; buyLand(s.meta); buySprinkler(s.meta); placeSprinklerAt(s.meta, P(0), t0); });
    const b = edit(base, 3000, s => { upgradeHouse(s.meta); buySprinkler(s.meta); placeSprinklerAt(s.meta, P(5), t0); });
    const r = mergeSaves(base, a, b);
    expect(r.clean).toBe(true);
    const h = r.slot.meta.home!;
    expect(h.level).toBe(1); expect(h.land).toBe(1);
    expect(r.slot.meta.tp).toBe(100000 - HOUSE_LEVELS[1]!.price - LANDS[1]!.price - 2 * SPRINKLER_PRICE);
    expect(sprinklersOwned(h)).toBe(2);
    expect(h.sprinklers).toEqual([P(5)]); // the newer copy's layout; the other one is spare, placed again for free
    const m = { ...r.slot.meta, tp: 0 } as Meta;
    expect(fromShed(homeOf(m), 'spr')).toBe(1);
    expect(placeSprinklerAt(m, P(1), t0)).toBe('');
    expect(homeOf(m).sprinklers).toEqual([P(5), P(1)]);
  });
});

describe('audit fixes', () => {
  it("yesterday's carry settled on both devices, then a new carry: paid once, the new one kept", async () => {
    const { mergeSaves } = await import('../src/game/saveSync');
    const mk = (tp: number, carry?: { day: number; by: Record<string, number> }) => ({ slot: 0, updatedAt: 1, meta: { tp, ...(carry ? { tpCarry: carry } : {}) } }) as never;
    const base = mk(1000, { day: 10, by: { home: 500 } });
    const a = mk(1500 + 0, { day: 11, by: { fishing: 300 } });
    const b = mk(1500);
    const r = mergeSaves(base, a, b);
    const m = (r.slot as unknown as { meta: { tp: number; tpCarry?: { by: Record<string, number> } } }).meta;
    expect(m.tp).toBe(1500);
    expect(m.tpCarry?.by).toEqual({ fishing: 300 });
  });
});
