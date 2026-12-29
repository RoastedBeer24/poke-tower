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
//  spend   spendable amounts (TP, 원, bag counts, cargo): three-way = base + both deltas, so nothing is
//          duplicated or lost; if that would go below zero (both spent the same coins) -> conflict.
//          Two-way: different values -> conflict (we cannot tell what was spent where).
//  set     sets that only grow (dex seen/caught, achievements, story flags, badges): union.
//  set3    sets that also shrink: three-way honours removals; two-way: union when one side holds all of
//          the other's items, otherwise conflict.
//  history finished climbs: union by id, newest first, capped.
//  ids     upload ids: union, capped.
//  diary   a box Pokemon's 일기 (game/diary.ts): every entry of both sides, by date, capped.
//  mons    box Pokemon by uid (see mergeMons): added on either side -> kept; removed on one side and
//          untouched on the other -> removed; removed on one and changed on the other -> conflict;
//          changed on both -> field-wise with MON rules.
//  daily:f,g  today's record of a daily cap ({ day, ... }): a different day -> the newer copy; the same day -> the
//          listed fields (numbers or number records) count both devices' plays (base only if it is from that day).
//  inbox   알림함 notices (game/inbox.ts): union by id, by time, capped.
//  {..}    an object merged field by field; '*' = rule for every key of a record.
// Fields with no rule: objects merge key by key, anything else is `atomic`.
import { BIKES } from './bike';
import { sealDef } from './seals';
import { STEPS } from './guide';
import { WALLS } from './boxWalls';
import { fixGiftMerge } from './gifts';
import type { SaveSlot, DiaryEntry } from './types';
import { mergeDiary } from './diary';
import { mergeInbox, type InboxItem } from './inbox';
import { achDef, tierTp } from './achievements';
import { fixHomeMerge } from './homeSync';
import { fixFarmMerge } from './farm/sync';
import { LUCK_ACH } from './facility/luckAch';
import { dexRewards } from './dexRewards';
import { SP_TOTAL, SP_TP } from './storage';

type Rule = 'tplog' | 'inbox' | 'newer' | 'atomic' | 'max' | 'min' | 'or' | 'count' | 'spend' | 'set' | 'set3' | 'history' | 'ids' | 'byid' | 'mons' | 'diary' | 'local' | `maxBy:${string}` | `daily:${string}`;
interface Tree { [key: string]: Rule | Tree }

/** Box Pokemon (Mon) fields. */
const MON: Tree = {
  level: 'max', exp: 'max', friendship: 'max', // grows on either device
  refresh: 'newer', plan: 'newer', // 포켓리프레: today's count (friendship itself is 'max')
  spBought: 'count', // stat points bought with TP on each device (each paid)
  learned: 'set', ribbons: 'set', diary: 'diary',
  rec: { kos: 'count', clears: 'count', battles: 'count', wins: 'count', streak: 'max' },
  hp: 'newer', status: 'newer', moves: 'newer', evs: 'newer', sp: 'newer', // the player's latest arrangement
  nickname: 'newer', box: 'newer', seals: 'newer', marks: 'newer', fav: 'newer', cond: 'newer', noEvolve: 'newer',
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
  ghostBattle: 'atomic', // 고스트 배틀 in progress
  luckRoom: 'newer',
  meta: {
    seen: 'set', caught: 'set', starters: 'set', eggMoves: 'set', achievements: 'set', shinyDex: 'set',
    cardThemes: 'set', seenHelp: 'set', passives: 'set', trades: 'set', coopPaid: 'set', dexClaims: 'set',
    uniqueSeen: 'set', // 고유 요소 도감's seen marks
    starterPrefs: { '*': 'newer' },
    tp: 'spend',
    auto: { best: { '*': 'max' }, clears: { '*': 'count' }, plans: { '*': 'count' }, dex: 'set', hidden: 'count', plays: 'count', top: 'max', quick: { best: { '*': 'max' }, clears: { '*': 'count' }, plays: 'count' }, duo: { best: { '*': 'max' }, clears: { '*': 'count' }, plays: 'count' } },
    td: { wins: 'count', runs: 'count', diff: 'max', ends: 'set', seen: 'set', evs: 'set', boss: 'set', floor: 'max', kills: 'count' },
    maze: { best: 'max', clears: 'count', runs: 'count', kills: 'count', top: 'max', heroes: 'set', start: 'newer', duo: 'count', finals: 'set', dex: 'set', deep: 'max', by: { '*': { runs: 'count', wins: 'count', was: 'max', room: 'max', top: 'max', t: 'min', deep: 'max', duo: 'count', fin: 'set' } }, inId: 'newer', outId: 'newer' },
    hide: { best: 'max' },
    sketch: { '*': 'max' },
    golf: { best: { '*': 'min' }, ball: 'newer' },
    legend: { '*': { n: 'count', t: 'min', t2: 'min' } },
    pleague: { stage: 'max', score: 'max', chain: 'max', mon: 'newer' },
    gp: 'spend', prizes: 'set', capsule: { got: 'set', pieces: 'spend' }, poffins: 'byid', poffinUsed: 'set', roam: { '*': { n: 'count', c: 'max', seen: 'newer' } }, bike: { own: 'set', on: 'newer', last: 'newer' }, seals: { own: 'set', kits: 'newer', all: 'newer' }, // 게임 포인트 · 경품 · 캡슐 (game/games/gp.ts)
    // Today's list and rerolls from the newer copy; signed / tried from both (each signing was paid on its device).
    scout: { day: 'newer', list: 'newer', rolls: 'newer', signed: 'set', tried: 'set' },
    scoutFree: 'count', // free signings used on each device
    scoutTicket: { got: 'count', pieces: 'count', used: 'count' }, // 스카우트 티켓 (game/tickets.ts): both devices' count
    scoutSalt: 'newer', // only seeds the daily list
    wildSalt: 'newer', // only seeds this player's wild visitors
    // 마이 하우스: amounts add up (each device's picks / purchases happened), arrangements from the newer copy;
    // field (plot by plot, by its last event), machines / made (the 가공기's batches) and sprSpare are then redone by
    // game/homeSync.ts fixHomeMerge, which also counts once what both copies did to the same thing (see there).
    home: {
      level: 'max', plots: 'max', land: 'max', hoe: 'max', v: 'max', can: 'max', xp: 'count', helpSeen: 'max', petTick: 'max',
      field: 'newer', machines: 'newer', redo: 'newer', made: 'set', sprSpare: 'newer',
      sprinklers: 'newer', placed: 'newer', layouts: { '*': 'newer' }, pets: 'newer', visit: 'newer', seed: 'newer',
      bag: 'newer', bagLv: 'max', sel: 'newer', water: 'newer', wide: 'newer', tileAt: 'max', // the bag: redone by fixHomeMerge (mergeBag)
      seeds: { '*': 'spend' }, goods: { '*': 'spend' }, forged: { '*': 'spend' }, stars: 'newer', fert: { '*': 'spend' }, fertOn: 'newer', green: 'max', hives: 'max', casks: 'max', aging: 'newer', store: 'max', lots: 'newer', skins: 'set', mown: 'set', weeds: { '*': 'max' }, skin: 'newer', music: 'newer', pond: 'newer', thief: 'newer', log: 'byid', logSeen: 'max', thiefDex: { '*': { n: 'max', c: 'max', k: 'max', d: 'max' } }, auto: 'newer', rainPet: 'newer', petDone: 'max', coolAt: 'max', bowl: 'newer', bonds: { '*': 'max' }, asks: 'newer', askDone: { '*': 'max' }, keeps: 'byid', mill: 'max', barn: 'max', barnMons: 'newer', fodder: 'spend', barnDay: 'max', barnOut: 'newer', fed: { '*': 'max' }, barnTook: 'newer', mush: 'max', hum: 'newer', logs: 'newer', mushMons: 'newer', logDone: 'newer', line: { own: { '*': 'count' }, fuel: 'spend', off: 'newer', skip: 'newer', replant: 'newer', cook: 'newer', keep: 'newer', age: 'newer', star: 'newer', hum: 'newer' }, hiveDay: 'max', shipped: { '*': 'max' }, decor: { '*': 'count' }, petDay: { '*': 'max' }, petGot: 'newer',
      ship: 'daily:tp',
    },
    farm: 'newer', // 새 농장: one copy whole, the other's TP and gifts made good (game/farm/sync.ts fixFarmMerge)
    tpCarry: { day: 'max', by: { '*': 'spend' } }, // cut-off TP waiting for the next day (added on either device)
    tpLog: 'tplog', // TP 수첩: both devices' TP of a day add up (per source)
    inbox: 'inbox', inboxRead: 'max', // 알림함 (game/inbox.ts)
    usage: { '*': { '*': { n: 'count', w: 'count' } } },
    ranked: 'newer',
    itemBag: { '*': 'spend' },
    spa: 'newer', // 화산 온천
    dowse: { day: 'max', got: 'set' }, // 다우징: ids carry their day
    sightings: { '*': { n: 'count', d: 'min', w: 'max', shiny: 'or', c: 'count', big: 'max', small: 'min', heavy: 'max', light: 'min' } }, // 목격 도감 (c = caught; big / small = 포획 크기 기록판)
    catchBalls: { '*': 'count' }, // 야외용 볼
    // the tries on visitors, kept by visitor id: throws and the last-seen minute the most, gone / woken / beaten ones from either
    wildTried: { v: 'max', w: 'max', n: { '*': 'max' }, ws: { '*': 'max' }, done: 'set', woke: 'set', beat: 'set', fed: { '*': 'newer' }, pof: { '*': 'newer' } },
    guide: { got: 'set', off: 'newer' }, // 시작 길잡이 (a step finished on both devices is paid once: mergeSaves)
    expedition: { trips: { '*': 'newer' }, got: 'set' }, // 파견 원정: a trip collected on either device is gone (got)
    title: 'newer', card: 'newer', townLook: 'newer', townPos: 'newer', teamPresets: 'newer',
    clears: 'count', bestStage: 'max', dexRewards: 'max', ascensionCleared: 'max',
    playMs: 'count',
    history: 'history',
    storage: { capacity: 'count', mons: 'mons', ranch: 'mons', boxes: 'newer', walls: 'set' }, // capacity: box expansions bought on each device
    pvp: { wins: 'count', losses: 'count', streak: 'newer' },
    ghost: { uids: 'newer', sent: 'newer', wins: 'count', losses: 'count', streak: 'newer', daily: 'daily:tp' }, // 고스트 배틀
    quiz: 'daily:bp', slots: 'daily:spins', games: 'daily:plays,net', // daily caps: both devices' plays of the day count
    stocks: 'atomic', market: 'atomic', // shares bought with TP: both traded -> conflict
    corner: { profit: 'count', jackpots: 'count', spins: 'count' },
    houseSeen: { '*': 'max' },
    oddDex: { '*': 'newer' },
    fishDex: { '*': { n: 'count', best: 'max', shiny: 'or', fast: 'min' } },
    explorer: { xp: 'count' },
    chef: { xp: 'count', dex: { '*': 'count' } }, // 요리사: both devices' cooking counts
    petFind: { at: 'max' }, // 동행 포켓몬 줍기: the later handover
    giftOut: { '*': 'newer' }, giftGot: 'set', // 친구 선물 (game/gifts.ts): each gift by its latest state; taken ids union
    meal: 'newer', // 샌드위치 식사 파워: the last one eaten // 탐험가: both devices' photos / catches count
    angler: { xp: 'count' }, // 낚시꾼: both devices' catches count
    tackle: { rod: 'max', bait: { '*': 'spend' }, baitOn: 'newer', gear: 'set', use: 'newer', boss: { '*': 'max' } }, // 낚시 장비 (bought on each device)
    skills: { v: 'max', '*': 'atomic' }, // 직업 기술 (game/skills.ts): a tree changed on both devices -> conflict
    luckAch: { stats: { '*': 'count' }, got: 'set' },
    stats: { '*': 'count' }, // game/stats.ts lifetime counters
    useLog: { '*': { '*': 'count' } }, // plays per content by day (game/stats.ts noteUse): both devices' plays count
    facilities: { '*': { best: 'max', silver: 'or', gold: 'or', total: 'count', titles: 'count', floor: 'max' } },
    augStats: { '*': { picked: 'count', cleared: 'count' } },
    works: {
      flags: 'set', mine: { taken: { '*': 'max' }, veins: 'count', best: 'max', xp: 'count' },
      // inventories with their own internal bookkeeping: both changed -> conflict. 걸작 (game/masterpiece.ts): the project at the
      // further stage wins (a finished one, its key in `fin`, is over on both); 원석 감정's open stone: the newer copy's.
      forge: { ore: { '*': 'spend' }, master: { cur: 'maxBy:stage', fin: 'set', made: { '*': 'count' }, best: { '*': 'max' } }, crack: 'newer', '*': 'atomic' }, dig: 'atomic', // ores come from many places (dowsing, trips, rocks): added up
    },
  },
};
const HISTORY_CAP = 50; // game/run.ts keeps 50

export interface MergeResult {
  slot: SaveSlot;
  /** True when every field merged safely; false = ask the player (see `conflicts`). */
  clean: boolean;
  /** Paths that could not be merged, e.g. "meta.tp", "run". */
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
  // Equal on both sides: one value, unless both moved an amount away from the base (each device spent 100 TP,
  // each cleared the tower once): then both deltas count, so records and amounts recurse / add up.
  const additive = rule === 'spend' || rule === 'count' || (typeof rule === 'string' && rule.startsWith('daily:')) || typeof rule === 'object' || (rule === undefined && isObj(a));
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
  if (rule.startsWith('daily:')) {
    if (!isObj(a) || !isObj(b)) return newer;
    // Different days: the later day's record (an older save may still hold yesterday's), never simply the newer save.
    if (a.day !== b.day) { const d = (v: unknown) => (typeof v === 'number' ? v : Date.parse(String(v)) || 0); return d(a.day) >= d(b.day) ? a : b; }
    const bs = isObj(base) && base.day === a.day ? base : {};
    const sum = (x: unknown, y: unknown, z: unknown) => (c.three ? num(z) + (num(x) - num(z)) + (num(y) - num(z)) : Math.max(num(x), num(y)));
    const out = clone(newer) as Record<string, unknown>;
    for (const f of rule.slice(6).split(',')) {
      const x = a[f], y = b[f], z = bs[f];
      if (isObj(x) || isObj(y)) {
        const xo = isObj(x) ? x : {}, yo = isObj(y) ? y : {}, zo = isObj(z) ? z : {};
        const r: Record<string, number> = {};
        for (const k of new Set([...Object.keys(xo), ...Object.keys(yo)])) r[k] = sum(xo[k], yo[k], zo[k]);
        out[f] = r;
      } else if (x !== undefined || y !== undefined) out[f] = sum(x, y, z);
    }
    return out;
  }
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
    case 'byid': return union<{ id: string }>((a ?? []) as { id: string }[], (b ?? []) as { id: string }[], r => r.id); // objects by their id (poffins; eaten ones are filtered by a tombstone set)
    case 'ids': return union((c.aNewer ? a : b) as string[] ?? [], (c.aNewer ? b : a) as string[] ?? []).slice(0, 64);
    case 'history': {
      const all = union<{ id: string; endedAt: number }>((a ?? []) as { id: string; endedAt: number }[], (b ?? []) as { id: string; endedAt: number }[], r => r.id);
      return all.sort((x, y) => y.endedAt - x.endedAt).slice(0, HISTORY_CAP);
    }
    case 'diary': return mergeDiary(a as DiaryEntry[] | undefined, b as DiaryEntry[] | undefined);
    case 'tplog': {
      type Log = { day: number; by: Record<string, number> }[];
      const at = (l: unknown) => new Map(((l ?? []) as Log).map(r => [r.day, r.by ?? {}]));
      const B = at(c.three ? base : undefined), A = at(a), Bb = at(b);
      const days = [...new Set([...A.keys(), ...Bb.keys()])].sort((x, y) => x - y);
      return days.map(day => {
        const o = B.get(day) ?? {}, x = A.get(day) ?? {}, y = Bb.get(day) ?? {}, by: Record<string, number> = {};
        for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
          const v = c.three ? (x[k] ?? 0) + (y[k] ?? 0) - (o[k] ?? 0) : Math.max(x[k] ?? 0, y[k] ?? 0); // no base: the copies may share the day
          if (v) by[k] = v;
        }
        return { day, by };
      });
    }
    case 'inbox': return mergeInbox(a as InboxItem[] | undefined, b as InboxItem[] | undefined);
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
  fixHomeMerge(base, local, remote, slot, c.aNewer);
  fixFarmMerge(base, local, remote, slot);
  // An achievement earned on both devices since the base paid its tier TP on each: the added-up TP keeps it once.
  if (base) {
    // An inbox gift claimed on both devices since the base: its TP counted once.
    const claimed = (m: SaveSlot['meta'] | undefined, id: string) => !!m?.inbox?.some(i => i.id === id && i.got);
    for (const g of slot.meta?.inbox ?? []) if ((g.gift || g.ore) && g.got && !claimed(base.meta, g.id) && claimed(local.meta, g.id) && claimed(remote.meta, g.id)) {
      slot.meta.tp = Math.max(0, (slot.meta.tp ?? 0) - (g.gift ?? 0));
      const o = slot.meta.works?.forge?.ore as Record<string, number> | undefined; if (o) for (const k in g.ore ?? {}) o[k] = Math.max(0, (o[k] ?? 0) - g.ore![k]!);
    }
    // Yesterday's carried TP settled on both devices: paid once.
    // (A side settled it if its carry is gone or is a newer day's, cut off after the settling.)
    const bc = base.meta?.tpCarry;
    const settled = (m?: SaveSlot['meta']) => !m?.tpCarry || m.tpCarry.day > (bc?.day ?? 0);
    if (bc && settled(local.meta) && settled(remote.meta) && slot.meta) {
      const pend = Object.values(bc.by ?? {}).reduce((x: number, y) => x + (y ?? 0), 0);
      if (pend > 0) slot.meta.tp = Math.max(0, (slot.meta.tp ?? 0) - pend);
      // What is left to carry = only the newer days' cut-offs (each made on one device since the base).
      const fresh = [local.meta?.tpCarry, remote.meta?.tpCarry].filter((x): x is NonNullable<typeof x> => !!x);
      if (!fresh.length) delete slot.meta.tpCarry;
      else {
        const by: Record<string, number> = {};
        for (const f of fresh) for (const [k, v] of Object.entries(f.by ?? {})) by[k] = (by[k] ?? 0) + (v ?? 0);
        slot.meta.tpCarry = { day: Math.max(...fresh.map(f => f.day)), by } as typeof slot.meta.tpCarry;
      }
    }
    const had = new Set(base.meta?.achievements ?? []), there = new Set(remote.meta?.achievements ?? []);
    let twice = 0;
    for (const id of local.meta?.achievements ?? []) if (!had.has(id) && there.has(id)) { const a = achDef(id); if (a) twice += tierTp(a); }
    // The same for 운빨 achievements and dex rewards (each paid its TP once per device).
    const both = (get: (m?: SaveSlot['meta']) => string[] | undefined) => {
      const was = new Set(get(base.meta) ?? []), other = new Set(get(remote.meta) ?? []);
      return (get(local.meta) ?? []).filter(id => !was.has(id) && other.has(id));
    };
    for (const id of both(m => m?.luckAch?.got)) twice += LUCK_ACH.find(a => a.id === id)?.bp ?? 0;
    const dexTwice = both(m => m?.dexClaims);
    if (dexTwice.length && slot.meta) {
      const all = dexRewards(slot.meta), steps = [...all.regions.flatMap(x => x.steps), ...all.shiny.steps];
      for (const id of dexTwice) twice += steps.find(x => x.id === id)?.bp ?? 0;
    }
    for (const id of both(m => m?.guide?.got)) twice += STEPS.find(x => x.id === id)?.tp ?? 0;
    if (twice && slot.meta) slot.meta.tp = Math.max(0, (slot.meta.tp ?? 0) - twice);
    if (slot.meta) fixGiftMerge(slot.meta, base.meta, local.meta, remote.meta);
    // Things kept once (a bike, a box wallpaper) bought on both devices since the base: one purchase is paid back.
    let back = 0, backGp = 0;
    for (const id of both(m => m?.bike?.own)) back += BIKES[id as keyof typeof BIKES]?.price ?? 0;
    for (const id of both(m => m?.seals?.own)) back += sealDef(id)?.price ?? 0;
    for (const id of both(m => m?.storage?.walls)) { const w = WALLS.find(x => x.id === id); back += w?.tp ?? 0; backGp += w?.gp ?? 0; }
    if (back && slot.meta) slot.meta.tp = (slot.meta.tp ?? 0) + back;
    if (backGp && slot.meta) slot.meta.gp = (slot.meta.gp ?? 0) + backGp;
  }
  // Stat points bought for the same Pokemon on both devices can pass the 66 a Pokemon may have: the extra is refunded.
  if (slot.meta) for (const mon of [...(slot.meta.storage?.mons ?? []), ...(slot.meta.storage?.ranch ?? [])]) {
    const over = (mon.spBought ?? 0) - SP_TOTAL;
    if (over > 0) { mon.spBought = SP_TOTAL; slot.meta.tp = (slot.meta.tp ?? 0) + over * SP_TP; }
  }
  // The quiz's best streak lives in its daily record, which the newer copy wins: keep the best of all copies.
  if (slot.meta?.quiz) {
    for (const k of ['best', 'cry'] as const) {
      const best = Math.max(...[base, local, remote].map(x => (x?.meta?.quiz as Record<string, number | undefined> | undefined)?.[k] ?? 0));
      if (best > (slot.meta.quiz[k] ?? 0)) slot.meta.quiz[k] = best;
    }
  }
  return { slot, clean: c.conflicts.length === 0, conflicts: c.conflicts };
}

/** What the conflict screen shows for one copy. */
export interface SaveSummary {
  name: string;
  updatedAt: number;
  playMs: number;
  caught: number;
  boxMons: number;
  clears: number;
  tp: number;
  climbing: boolean;
}
export function summarize(s: SaveSlot): SaveSummary {
  const m = s.meta;
  return {
    name: s.character?.name ?? '',
    updatedAt: s.updatedAt ?? 0,
    playMs: m.playMs ?? 0,
    caught: m.caught?.length ?? 0,
    boxMons: m.storage?.mons?.length ?? 0,
    clears: m.clears ?? 0,
    tp: m.tp ?? 0,
    climbing: s.run?.status === 'active',
  };
}
/** A rough amount of progress, to recommend one copy over the other. */
export function progressScore(s: SaveSlot): number {
  const x = summarize(s);
  return x.caught * 10 + x.boxMons * 5 + x.clears * 50 + x.playMs / 60_000;
}
