// 농장 자동 설비 (owner's pick 11, 2026-12): units forged at the private smithy (forge.ts Recipe.unit) that link the farm's work into
// one line: 자동 수확기 (ripe crops into the shed) → 가공 연결관 (the shed's crops into the 가공기) → 숙성 연결관 (products into the casks,
// aged ones back out) → the shed (보관 상자 = more room). 자동 분무기 keeps the 버섯 재배장 at a set humidity. It runs on coal: one
// lump = COAL_HOURS hours in which it really did something. It works on the hour, also while you are away: home.ts petsWater replays
// the hours and calls lineHour for each (nothing here may use `meta`, as homeNews runs it on a copy).
// home.ts and this file import each other: nothing of home.ts may be read while this file loads.
import { addLog, EXTRA_TEXT } from './farmLog';
import {
  AGEABLE, CASKS, RECIPES, agedStar, agingOf, basketFull, batchesOf, collectBatches, cropWorth, dayOf, emptyCask, fillCask, harvest, homeOf, machineSlots, plotIds, plotState, replant, startBatch, tick,
  type CropId, type GoodId, type Helpers, type HomeSave, type ProductId,
} from './home';
import { MIST, humidity, mushLevel, settleMush } from './mushroom';
import type { Meta } from './types';
import type { Ranks } from './skills';

export type UnitId = 'harvester' | 'feeder' | 'casker' | 'mister' | 'chest';
export const UNITS: Record<UnitId, { name: string; max: number; what: string }> = {
  harvester: { name: '자동 수확기', max: 3, what: '한 시간에 한 대가 익은 작물 6칸을 거둬 창고에 넣어요. (농사 경험은 절반)' },
  feeder: { name: '가공 연결관', max: 1, what: '창고의 작물을 가공기에 넣고, 다 되면 꺼내 창고로 보내요.' },
  casker: { name: '숙성 연결관', max: 1, what: '가공품을 빈 숙성통에 채우고, 정한 별이 되면 꺼내 창고로 보내요.' },
  mister: { name: '자동 분무기', max: 1, what: '버섯 재배장의 습도가 정한 값 아래로 내려가면 다시 맞춰요.' },
  chest: { name: '보관 상자', max: 3, what: '하나마다 창고에 300개를 더 넣어 둘 수 있어요. 석탄이 들지 않아요.' },
};
export const UNIT_IDS = Object.keys(UNITS) as UnitId[];
export const PICKS = 6, CHEST_ROOM = 300, COAL_HOURS = 3;
export interface LineSave {
  own?: Partial<Record<UnitId, number>>;
  /** working hours of coal left */
  fuel?: number;
  off?: 1;
  /** crops the harvester leaves alone; the same seed planted back from the shed */
  skip?: CropId[]; replant?: 1;
  /** what the 가공기 makes, first choice first */
  cook?: { p: ProductId; g: GoodId }[];
  /** ordinary ones of each good always left in the shed */
  keep?: number;
  /** what goes into the casks, and the star they come out at */
  age?: GoodId[]; star?: 1 | 2;
  /** the mister's humidity */
  hum?: number;
}
export const lineOf = (h: HomeSave): LineSave => h.line ?? {};
export const unitN = (h: HomeSave, u: UnitId) => Math.min(UNITS[u].max, Math.max(0, h.line?.own?.[u] ?? 0));
export const chestRoom = (h: HomeSave) => unitN(h, 'chest') * CHEST_ROOM;
/** Whether the line works in an hour. */
export const lineRuns = (h: HomeSave) => !!h.line && !h.line.off && (h.line.fuel ?? 0) > 0 && (['harvester', 'feeder', 'casker', 'mister'] as UnitId[]).some(u => unitN(h, u) > 0);
export function addUnit(h: HomeSave, u: UnitId): boolean {
  if (unitN(h, u) >= UNITS[u].max) return false;
  const l = (h.line ??= {});
  l.own = { ...(l.own ?? {}), [u]: unitN(h, u) + 1 };
  return true;
}
/** Coal from the smithy's ore into the line. */
export function addCoal(meta: Meta, n: number, now = Date.now()): boolean {
  const ore = meta.works?.forge?.ore, k = Math.floor(n);
  if (!ore || k < 1 || (ore.coal ?? 0) < k) return false;
  tick(meta, now);
  ore.coal = ore.coal! - k;
  const l = (homeOf(meta).line ??= {});
  l.fuel = (l.fuel ?? 0) + k * COAL_HOURS;
  return true;
}
/** Change a setting (the hours so far are worked with the old one). */
export function setLine(meta: Meta, f: (l: LineSave) => void, now = Date.now()) { tick(meta, now); f((homeOf(meta).line ??= {})); }
/** Ordinary (starless) ones of a good in the shed. */
const plain = (h: HomeSave, g: GoodId) => Math.max(0, (h.goods[g] ?? 0) - (h.stars?.[g]?.[0] ?? 0) - (h.stars?.[g]?.[1] ?? 0));

/** One hour of the line at `t` (every plot already settled to `t`). */
export function lineHour(h: HomeSave, t: number, hp: Helpers) {
  if (!lineRuns(h)) return;
  const l = h.line!, d = dayOf(t), keep = Math.max(0, l.keep ?? 0);
  let did = false;
  const note = (v: string, g: string, n: number) => { did = true; addLog(h, { id: `line:${d}:${v}:${g}`, t, k: 'line', g, n, v }); };
  // 숙성통 out, finished batches out
  if (unitN(h, 'casker')) agingOf(h).forEach((a, i) => { if (a && agedStar(a, t) >= (l.star ?? 2)) { const r = emptyCask(h, i, t); if (r) note(`out${r[2]}`, r[0], r[1]); } });
  if (unitN(h, 'feeder') && batchesOf(h).some(b => b.end <= t)) for (const [g, n] of Object.entries(collectBatches(h, t))) note('made', g, n!);
  // ripe crops into the shed, the dear ones first
  const picks = unitN(h, 'harvester') * PICKS;
  if (picks) {
    const skip = new Set(l.skip ?? []);
    const ripe = plotIds(h).filter(i => { const p = h.field[i]; return !!p?.c && !skip.has(p.c) && (p.e ?? 0) <= t && (p.u ?? 0) <= t && plotState(h, i, t) === 'ripe'; });
    ripe.sort((a, b) => cropWorth(h.field[b]!.c!) - cropWorth(h.field[a]!.c!) || a - b);
    for (const i of ripe.slice(0, picks)) {
      if (basketFull(h)) break;
      const r = harvest(h, i, t, Math.random, { ...hp.sk, _auto: 1 } as Ranks, true);
      if (!r) continue;
      note('pick', r.good, r.n);
      if (l.replant) replant(h, i, r.good, t);
    }
  }
  if (unitN(h, 'feeder')) {
    while (batchesOf(h).length < machineSlots(h.level, hp.sk)) {
      const c = (l.cook ?? []).find(x => RECIPES[x.p]?.from.includes(x.g) && plain(h, x.g) - keep >= RECIPES[x.p].n && (!RECIPES[x.p].mill || h.mill));
      if (!c || startBatch(h, c.p, c.g, t, hp.sk)) break;
      note('cook', c.p, 1);
    }
  }
  if (unitN(h, 'casker')) agingOf(h).forEach((a, i) => {
    if (a) return;
    const g = (l.age ?? []).find(x => AGEABLE[x] && plain(h, x) - keep >= CASKS.hold);
    if (g && !fillCask(h, i, g, CASKS.hold, t)) note('age', g, CASKS.hold);
  });
  if (unitN(h, 'mister') && mushLevel(h) && l.hum) {
    settleMush(h, t, hp.spore);
    if (h.hum && h.hum.at <= t && humidity(h) <= l.hum - MIST / 2) { h.hum = { ...h.hum, w: l.hum }; note('mist', '', 1); }
  }
  if (did) l.fuel = Math.max(0, (l.fuel ?? 0) - 1);
}
EXTRA_TEXT.line = (e, g) => {
  const n = e.n ?? 0;
  switch (e.v) {
    case 'pick': return `자동 수확기가 ${g} ${n}개를 거뒀다.`;
    case 'cook': return `가공 연결관이 ${g} 만들기를 ${n}번 시작했다.`;
    case 'made': return `가공 연결관이 다 된 ${g} ${n}개를 창고로 보냈다.`;
    case 'age': return `숙성 연결관이 ${g} ${n}개를 숙성통에 채웠다.`;
    case 'mist': return `자동 분무기가 재배장의 습도를 ${n}번 맞췄다.`;
    default: return `숙성 연결관이 ${e.v === 'out2' ? '금별 ' : e.v === 'out1' ? '은별 ' : ''}${g} ${n}개를 꺼내 창고로 보냈다.`;
  }
};
