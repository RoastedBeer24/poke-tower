// Cloud save sync: merging two copies of one save slot that were played apart (pure, no UI / network).
//
// `mergeSaves(base, local, remote)` is a three-way merge when `base` (the last copy both devices agreed on,
// i.e. the server's copy at the revision this device last synced) is known, and a two-way merge otherwise.
// Each field follows a rule from RULES below. A field that cannot be merged safely is a *conflict*: the
// result then takes the newer copy's value there and `clean` is false, so the caller asks the player
// which whole save to keep (the other is kept as a backup) instead of using the merged one.
//
// Rules:
//  newer   take the copy from the side whose save is newer (positions, looks, daily caps, choices);
//          both values are fine, losing the older one costs nothing.
//  atomic  one value that only makes sense whole (a climb in progress, the forge, the day-care, stocks):
//          if both sides changed it, conflict.
//  max/min best records (best stage, race times, berry/ore "last picked day").
//  or      flags that only ever turn on.
//  count   event counters (clears, wins, play time): three-way = base + both deltas (both devices'
//          events happened); two-way = max (we cannot tell what was shared).
//  spend   spendable amounts (BP, 원, bag counts, cargo): three-way = base + both deltas, so nothing is
//          duplicated or lost; if that would go below zero (both spent the same coins) -> conflict.
//          Two-way: different values -> conflict (we cannot tell what was spent where).
//  set     sets that only grow (dex seen/caught, achievements, story flags, badges): union.
//  set3    sets that also shrink: three-way honours removals; two-way: union when one side holds all of
//          the other's items, otherwise conflict.
//  history finished climbs: union by id, newest first, capped.
//  ids     upload ids: union, capped.
//  mons    box Pokemon by uid (see mergeMons): added on either side -> kept; removed on one side and
//          untouched on the other -> removed; removed on one and changed on the other -> conflict;
//          changed on both -> field-wise with MON rules.
//  {..}    an object merged field by field; '*' = rule for every key of a record.
// Fields with no rule: objects merge key by key, anything else is `atomic`.
import type { SaveSlot } from './types';

type Rule = 'newer' | 'atomic' | 'max' | 'min' | 'or' | 'count' | 'spend' | 'set' | 'set3' | 'history' | 'ids' | 'mons' | 'local' | `maxBy:${string}`;
interface Tree { [key: string]: Rule | Tree }

/** Box Pokemon (Mon) fields. */
const MON: Tree = {
  level: 'max', exp: 'max', friendship: 'max', // grows on either device
  evBought: 'count', // effort values bought with BP on each device (each paid)
  learned: 'set', ribbons: 'set',
  rec: { kos: 'count', clears: 'count' },
  hp: 'newer', status: 'newer', moves: 'newer', evs: 'newer', // the player's latest arrangement
  nickname: 'newer', box: 'newer', marks: 'newer', fav: 'newer', cond: 'newer', noEvolve: 'newer',
  // species (evolution), ability, item, passive, nature, teraType...: atomic (both changed -> conflict)
};

export const RULES: Tree = {
  slot: 'local',
  character: 'newer',
  updatedAt: 'max',
  version: 'max',
  writes: 'ids', // upload ids (ui/save.ts): both histories
  run: 'atomic', // the climb in progress: both devices climbing apart cannot be joined
  facility: 'atomic',
  luckRoom: 'newer',
  meta: {
    seen: 'set', caught: 'set', starters: 'set', eggMoves: 'set', achievements: 'set', shinyDex: 'set',
    cardThemes: 'set', seenHelp: 'set', passives: 'set', trades: 'set', dexClaims: 'set', raids: 'set',
    starterPrefs: { '*': 'newer' },
    bp: 'spend',
    itemBag: { '*': 'spend' },
    title: 'newer', card: 'newer', townLook: 'newer', townPos: 'newer', teamPresets: 'newer',
    clears: 'count', bestStage: 'max', dexRewards: 'max', ascensionCleared: 'max', boxEv: 'max', boxLegal: 'max',
    playMs: 'count',
    history: 'history',
    storage: { capacity: 'count', mons: 'mons', boxes: 'newer' }, // capacity: box expansions bought on each device
    pvp: { wins: 'count', losses: 'count' },
    raidGen: { '*': 'maxBy:gen' },
    quiz: 'newer', walk: 'newer', petDay: 'newer', slots: 'newer', // daily caps: the newer day wins
    stocks: 'atomic', market: 'atomic', // shares bought with 원: both traded -> conflict
    corner: { profit: 'count', jackpots: 'count', spins: 'count' },
    houseSeen: { '*': 'max' },
    oddDex: { '*': 'newer' },
    luckAch: { stats: { '*': 'count' }, got: 'set' },
    facilities: { '*': { best: 'max', silver: 'or', gold: 'or', total: 'count', titles: 'count', floor: 'max' } },
    augStats: { '*': { picked: 'count', cleared: 'count' } },
    asdal: {
      woke: 'or', starter: 'newer',
      money: 'spend', balls: 'spend', bag: { '*': 'spend' }, cargo: { '*': 'spend' },
      flags: 'set', badges: 'set',
      berryDay: { '*': 'max' }, oreDay: { '*': 'max' }, starNight: 'max',
      contest: { '*': 'max' }, race: { '*': 'min' }, fishRec: { '*': 'maxBy:cm' },
      museum: 'set3',
      ugReturn: 'newer', center: 'newer', safari: 'newer', chain: 'newer', riding: 'newer', registered: 'newer',
      meal: 'newer', radio: 'newer',
      // inventories and machines with their own internal bookkeeping: both changed -> conflict
      forge: 'atomic', dig: 'atomic', daycare: 'atomic', eggs: 'atomic', blocks: 'atomic', base: 'atomic',
      garden: 'atomic', ranch: 'atomic',
    },
  },
};
const HISTORY_CAP = 50; // game/run.ts keeps 50

export interface MergeResult {
  slot: SaveSlot;
  /** True when every field merged safely; false = ask the player (see `conflicts`). */
  clean: boolean;
  /** Paths that could not be merged, e.g. "meta.bp", "run". */
  conflicts: string[];
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    return a.length === bb.length && a.every((x, i) => same(x, bb[i]));
  }
  const ao = a as Record<string, unknown>, bo = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(ao), ...Object.keys(bo)]);
  for (const k of keys) if (!same(ao[k], bo[k])) return false;
  return true;
}
const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

interface Ctx { three: boolean; aNewer: boolean; conflicts: string[] }

function merge(path: string, rule: Rule | Tree | undefined, base: unknown, a: unknown, b: unknown, c: Ctx): unknown {
  if (rule === 'local') return a;
  // Equal on both sides: one value, unless both moved an amount away from the base (each device spent 100 BP,
  // each cleared the tower once): then both deltas count, so records and amounts recurse / add up.
  const additive = rule === 'spend' || rule === 'count' || typeof rule === 'object' || (rule === undefined && isObj(a));
  if (same(a, b) && !(c.three && additive && !same(a, base))) return a;
  if (c.three && same(a, base)) return b;
  if (c.three && same(b, base)) return a;
  const newer = c.aNewer ? a : b;
  const conflict = () => { c.conflicts.push(path); return newer; };
  if (rule === undefined) rule = isObj(a) && isObj(b) ? {} : 'atomic';
  if (typeof rule === 'object') {
    // A record only one side has yet merges with an empty one (its counters, sets... still follow their rules).
    if ((a !== undefined && !isObj(a)) || (b !== undefined && !isObj(b))) return conflict();
    const ao = (a ?? {}) as Record<string, unknown>, bo2 = (b ?? {}) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    const bo = isObj(base) ? base : {};
    for (const k of new Set([...Object.keys(ao), ...Object.keys(bo2)])) {
      const sub = (rule[k] ?? rule['*']) as Rule | Tree | undefined;
      const v = merge(path ? `${path}.${k}` : k, sub, bo[k], ao[k], bo2[k], c);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  const num = (v: unknown) => (typeof v === 'number' ? v : 0);
  switch (rule) {
    case 'newer': return newer;
    case 'atomic': return conflict();
    case 'max': return a === undefined ? b : b === undefined ? a : Math.max(num(a), num(b));
    case 'min': return a === undefined ? b : b === undefined ? a : Math.min(num(a), num(b));
    case 'or': return !!a || !!b;
    case 'count': return c.three ? num(base) + (num(a) - num(base)) + (num(b) - num(base)) : Math.max(num(a), num(b));
    case 'spend': {
      if (!c.three) return conflict();
      const v = num(base) + (num(a) - num(base)) + (num(b) - num(base));
      if (v < 0) { conflict(); return 0; }
      return v;
    }
    case 'set': {
      const first = (c.aNewer ? a : b) as unknown[] | undefined, second = (c.aNewer ? b : a) as unknown[] | undefined;
      return union(first ?? [], second ?? []);
    }
    case 'set3': {
      const aa = (a ?? []) as unknown[], bb = (b ?? []) as unknown[];
      if (c.three) {
        const was = new Set((base ?? []) as unknown[]);
        const gone = new Set([...was].filter(x => !aa.includes(x) || !bb.includes(x)));
        return union(aa, bb).filter(x => !(was.has(x) && gone.has(x)));
      }
      if (aa.every(x => bb.includes(x)) || bb.every(x => aa.includes(x))) return union(aa, bb);
      return conflict();
    }
    case 'ids': return union((c.aNewer ? a : b) as string[] ?? [], (c.aNewer ? b : a) as string[] ?? []).slice(0, 64);
    case 'history': {
      const all = union<{ id: string; endedAt: number }>((a ?? []) as { id: string; endedAt: number }[], (b ?? []) as { id: string; endedAt: number }[], r => r.id);
      return all.sort((x, y) => y.endedAt - x.endedAt).slice(0, HISTORY_CAP);
    }
    case 'mons': return mergeMons(path, base as Mon[] | undefined, (a ?? []) as Mon[], (b ?? []) as Mon[], c);
    default: {
      if (rule.startsWith('maxBy:')) {
        const f = rule.slice(6);
        const va = isObj(a) ? num(a[f]) : -Infinity, vb = isObj(b) ? num(b[f]) : -Infinity;
        return va === vb ? newer : va > vb ? a : b;
      }
      return conflict();
    }
  }
}

function union<T>(first: T[], second: T[], key: (x: T) => unknown = x => x): T[] {
  const seen = new Set(first.map(key));
  return [...first, ...second.filter(x => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; })];
}

type Mon = { uid: string } & Record<string, unknown>;
function mergeMons(path: string, base: Mon[] | undefined, a: Mon[], b: Mon[], c: Ctx): Mon[] {
  const byUid = (l: Mon[] | undefined) => new Map((l ?? []).map(m => [m.uid, m]));
  const A = byUid(a), B = byUid(b), O = byUid(base);
  const order = union(c.aNewer ? a : b, c.aNewer ? b : a, m => m.uid).map(m => m.uid);
  const out: Mon[] = [];
  for (const uid of order) {
    const ma = A.get(uid), mb = B.get(uid), mo = O.get(uid);
    const p = `${path}[${uid}]`;
    if (ma && mb) { out.push(same(ma, mb) ? ma : (merge(p, MON, mo, ma, mb, c) as Mon)); continue; }
    const only = (ma ?? mb)!;
    if (!c.three) {
      // Two-way: added on one side, or released / traded on the other? We cannot tell.
      c.conflicts.push(p);
      out.push(only);
      continue;
    }
    if (!mo) { out.push(only); continue; } // new on that side
    if (same(only, mo)) continue; // the other side let it go and this side never touched it
    c.conflicts.push(p); // let go on one side, changed on the other
    out.push(only);
  }
  return out;
}

/**
 * Merge two copies of a save. `local` is this device's copy, `remote` the server's; `base` is the copy both
 * started from (null if unknown: two-way merge). The result is a fresh object; inputs are not changed.
 */
export function mergeSaves(base: SaveSlot | null, local: SaveSlot, remote: SaveSlot): MergeResult {
  const c: Ctx = { three: !!base, aNewer: (local.updatedAt ?? 0) >= (remote.updatedAt ?? 0), conflicts: [] };
  const slot = clone(merge('', RULES, base, local, remote, c)) as SaveSlot;
  slot.slot = local.slot;
  return { slot, clean: c.conflicts.length === 0, conflicts: c.conflicts };
}

/** What the conflict screen shows for one copy. */
export interface SaveSummary {
  name: string;
  updatedAt: number;
  playMs: number;
  badges: number;
  caught: number;
  boxMons: number;
  clears: number;
  bp: number;
  money: number;
  flags: number;
  climbing: boolean;
}
export function summarize(s: SaveSlot): SaveSummary {
  const m = s.meta;
  return {
    name: s.character?.name ?? '',
    updatedAt: s.updatedAt ?? 0,
    playMs: m.playMs ?? 0,
    badges: m.asdal?.badges?.length ?? 0,
    caught: m.caught?.length ?? 0,
    boxMons: m.storage?.mons?.length ?? 0,
    clears: m.clears ?? 0,
    bp: m.bp ?? 0,
    money: m.asdal?.money ?? 0,
    flags: m.asdal?.flags?.length ?? 0,
    climbing: s.run?.status === 'active',
  };
}
/** A rough amount of progress, to recommend one copy over the other. */
export function progressScore(s: SaveSlot): number {
  const x = summarize(s);
  return x.badges * 1000 + x.flags * 20 + x.caught * 10 + x.boxMons * 5 + x.clears * 50 + x.playMs / 60_000;
}
