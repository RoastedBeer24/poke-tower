// 걸작 제작 (masterpieces, the private smithy only): a piece made over several real days in stages.
//  0. 재료 바치기: rare materials (bars, deep-room ores, gems, coal) handed in a kind at a time, as you gather them;
//  1. 단조: one run of the forge minigame (ForgeGame) on a hard virtual recipe (narrow heat band, much work); its score,
//     plus the smith's quality bonus, is the piece's quality so far. It is noted before the minigame starts (quality 0),
//     so a reload can't re-roll it;
//  2. 숙성: the piece rests in the embers for real hours (`MASTERS[..].hours`, shown with time left);
//  3. 마무리: a finishing choice (plain / gilded / inlaid: `FINISHES`, more materials for more quality);
//  then it is done: a forged house furniture piece (`DECOR` decor_m_<id>, forged: never sold), counted in `made` / `best`
//  (achievements master-*). One masterpiece at a time; each can be made again for another piece.
// State: meta.works.forge.master (saveSync: cur = the further stage wins, fin = set of finished project keys, made count,
// best max). A project whose key is in `fin` is over (two devices that both had it: the finished copy wins).
import type { Meta } from './types';
import { addTp } from './tp';
import { noteStat } from './stats';
import { levelOf } from './forgeLevel';
import { gainXp } from './skills';
import { homeOf } from './home';
import {
  forgeOf, homeSmithy, hasOres, takeOres, smithTuning, gradeOf, GRADES, ORES, costText, INGOT_LEVEL,
  type Ore, type Recipe,
} from './forge';

export type MasterId = 'blade' | 'shield' | 'statue' | 'crown';
type Cost = Partial<Record<Ore, number>>;
export interface MasterDef {
  name: string; desc: string;
  /** private smithy step (forge.home) and smith level (0-based, as recipes) it needs */
  home: number; level: number;
  needs: Cost;
  /** the forging: colour band and work (ForgeGame), the goods icon it turns into */
  heat: [number, number]; strikes: number; icon: string;
  /** hours it rests after the forging */
  hours: number;
}
export const MASTERS: Record<MasterId, MasterDef> = {
  blade: { name: '명검', desc: '화산석의 불로 며칠을 벼린 칼. 칼날에 은빛 물결무늬가 흐른다.', home: 2, level: 5,
    needs: { bar_iron: 12, bar_silver: 4, magma: 4, coal: 30 }, heat: [64, 74], strikes: 18, icon: 'sword', hours: 12 },
  shield: { name: '강철 대방패', desc: '철 주괴를 겹겹이 두드려 붙인 커다란 방패. 월장석 징이 박혀 있다.', home: 2, level: 5,
    needs: { bar_iron: 16, bar_copper: 8, moon: 2, coal: 30 }, heat: [60, 70], strikes: 18, icon: 'shield', hours: 12 },
  statue: { name: '청동 수호상', desc: '구리 주괴를 부어 깎아 낸 수호상. 보석 눈이 집을 지킨다.', home: 2, level: 7,
    needs: { bar_copper: 14, gem: 4, moon: 3, coal: 30 }, heat: [50, 60], strikes: 20, icon: 'statue', hours: 18 },
  crown: { name: '황금 왕관', desc: '금 주괴와 보석, 월장석으로 짠 왕관. 명장의 대장간에서만 만들 수 있다.', home: 3, level: 9,
    needs: { bar_gold: 8, bar_silver: 4, gem: 6, moon: 4, coal: 30 }, heat: [42, 50], strikes: 22, icon: 'crown', hours: 24 },
};
export const MASTER_IDS = Object.keys(MASTERS) as MasterId[];
export const decorOfMaster = (id: MasterId) => `decor_m_${id}`;

export type FinishId = 'plain' | 'gild' | 'inlay';
export const FINISHES: Record<FinishId, { name: string; desc: string; tp: number; needs: Cost; q: number }> = {
  plain: { name: '손으로 광내기', desc: '재료 없이 정성껏 닦아 마무리한다.', tp: 0, needs: {}, q: 0 },
  gild: { name: '금박 무늬 새기기', desc: '금 주괴를 얇게 펴 무늬를 새긴다. 품질 +6점.', tp: 1500, needs: { bar_gold: 2 }, q: 6 },
  inlay: { name: '보석 박아 넣기', desc: '보석과 월장석을 박아 넣는다. 품질 +10점.', tp: 2500, needs: { gem: 3, moon: 1 }, q: 10 },
};
export const FINISH_IDS = Object.keys(FINISHES) as FinishId[];

/** The project on the anvil: `stage` 0 재료 / 1 단조 / 2 숙성 / 3 마무리; `given` = materials handed in; `q` = quality after
 *  the forging (smith's bonus included); `ready` = when the rest ends (ms); `key` = this project (finished ones in `fin`). */
export interface MasterCur { id: MasterId; key: string; stage: 0 | 1 | 2 | 3; given: Cost; q?: number; ready?: number }
export interface MasterSave { cur?: MasterCur; fin?: string[]; made?: Partial<Record<MasterId, number>>; best?: Partial<Record<MasterId, number>> }
const FIN_KEEP = 20;

export function masterOf(meta: Meta): MasterSave {
  const f = forgeOf(meta), m = (f.master ??= {});
  if (m.cur && (m.fin ?? []).includes(m.cur.key)) delete m.cur;   // finished on another device
  return m;
}
/** The project in progress (read only; no save change). */
export const masterCur = (meta: Meta): MasterCur | null => {
  const m = meta.works?.forge?.master;
  return m?.cur && !(m.fin ?? []).includes(m.cur.key) ? m.cur : null;
};
/** Pieces of a kind made, and the best grade (-1 = never). */
export const madeOf = (meta: Meta, id: MasterId) => meta.works?.forge?.master?.made?.[id] ?? 0;
export const bestOf = (meta: Meta, id: MasterId) => meta.works?.forge?.master?.best?.[id] ?? -1;

/** Why this masterpiece can't be started now, or null. */
export function masterBlock(meta: Meta, id: MasterId): string | null {
  const d = MASTERS[id];
  if (masterCur(meta)) return '만들던 걸작부터 마쳐요.';
  if (homeSmithy(meta) < d.home) return d.home >= 3 ? '명장의 대장간부터' : '대장간 증축부터';
  if (levelOf(forgeOf(meta).xp) < d.level) return `대장장이 Lv.${d.level + 1}부터`;
  return null;
}
export function startMaster(meta: Meta, id: MasterId, now = Date.now()): boolean {
  if (masterBlock(meta, id)) return false;
  masterOf(meta).cur = { id, key: `${now.toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`, stage: 0, given: {} };
  return true;
}
/** What is still to hand in. */
export function stillNeeded(cur: MasterCur): Cost {
  const out: Cost = {};
  for (const [o, n] of Object.entries(MASTERS[cur.id].needs) as [Ore, number][]) { const left = n - (cur.given[o] ?? 0); if (left > 0) out[o] = left; }
  return out;
}
/** Hand in what the ore store holds of one material (up to what is still needed; `o` omitted = every material).
 *  Returns how many went in; once nothing is missing the project moves on to the forging. */
export function handIn(meta: Meta, o?: Ore): number {
  const cur = masterOf(meta).cur;
  if (!cur || cur.stage !== 0) return 0;
  const f = forgeOf(meta);
  let put = 0;
  for (const [k, left] of Object.entries(stillNeeded(cur)) as [Ore, number][]) {
    if (o && k !== o) continue;
    const n = Math.min(left, f.ore[k] ?? 0);
    if (n <= 0) continue;
    f.ore[k] = (f.ore[k] ?? 0) - n;
    cur.given = { ...cur.given, [k]: (cur.given[k] ?? 0) + n };
    put += n;
  }
  if (!Object.keys(stillNeeded(cur)).length) cur.stage = 1;
  return put;
}
/** Give the project up: before the forging the materials handed in come back; after it, nothing does. */
export function abandonMaster(meta: Meta): boolean {
  const m = masterOf(meta), cur = m.cur;
  if (!cur) return false;
  if (cur.stage === 0) { const f = forgeOf(meta); for (const [o, n] of Object.entries(cur.given) as [Ore, number][]) f.ore[o] = (f.ore[o] ?? 0) + n; }
  delete m.cur;
  return true;
}

/** The forging run: a hard virtual recipe (no liquid, no counter price). */
export function masterRecipe(id: MasterId): Recipe {
  const d = MASTERS[id];
  return { id: `m_${id}`, name: d.name, desc: d.desc, needs: {}, price: 0, level: Math.max(d.level, INGOT_LEVEL), heat: d.heat, strikes: d.strikes, icon: d.icon, master: id };
}
/** The forging starts: noted at once at quality 0 and the rest begins, so leaving mid-way never re-rolls it. */
export function beginForging(meta: Meta, now = Date.now()): Recipe | null {
  const cur = masterOf(meta).cur;
  if (!cur || cur.stage !== 1) return null;
  cur.stage = 2; cur.q = 0; cur.ready = now + MASTERS[cur.id].hours * 3600_000;
  return masterRecipe(cur.id);
}
/** The forging's score (0-100) comes in: the smith's quality bonus (skills, the private smithy's trough) is added. */
export function forged(meta: Meta, score: number): number {
  const cur = masterOf(meta).cur;
  if (!cur || cur.stage !== 2) return 0;
  cur.q = Math.max(0, Math.round(score)) + smithTuning(meta, 'home').qBonus;
  return cur.q;
}
/** The rest is over: on to the finishing. */
export function restLeft(cur: MasterCur, now = Date.now()) { return Math.max(0, (cur.ready ?? 0) - now); }
export function settleRest(meta: Meta, now = Date.now()): boolean {
  const cur = masterOf(meta).cur;
  if (!cur || cur.stage !== 2 || restLeft(cur, now) > 0) return false;
  cur.stage = 3;
  return true;
}
export function finishBlock(meta: Meta, fin: FinishId): string | null {
  const cur = masterCur(meta), d = FINISHES[fin];
  if (!cur || cur.stage !== 3) return '아직 마무리할 때가 아니에요.';
  if ((meta.tp ?? 0) < d.tp) return 'TP가 모자라요.';
  if (!hasOres(meta, d.needs)) return '재료가 모자라요.';
  return null;
}
export const finishCost = (fin: FinishId) => costText(FINISHES[fin].tp, FINISHES[fin].needs);
/** The final quality and grade a finishing would give. */
export function finalGrade(meta: Meta, q: number, fin: FinishId): { q: number; g: number } {
  const total = q + FINISHES[fin].q;
  return { q: total, g: gradeOf(total, smithTuning(meta, 'home').masterAt) };
}
/** Finish the piece: it goes into the house's furniture (and 5 + grade smith experience). Returns its grade, or -1. */
export function finishMaster(meta: Meta, fin: FinishId): number {
  if (finishBlock(meta, fin)) return -1;
  const m = masterOf(meta), cur = m.cur!, d = FINISHES[fin];
  if (d.tp) addTp(meta, -d.tp, 'forge');
  takeOres(meta, d.needs);
  const { g } = finalGrade(meta, cur.q ?? 0, fin);
  const h = homeOf(meta), deco = decorOfMaster(cur.id);
  h.decor[deco] = (h.decor[deco] ?? 0) + 1;
  m.made = { ...(m.made ?? {}), [cur.id]: (m.made?.[cur.id] ?? 0) + 1 };
  m.best = { ...(m.best ?? {}), [cur.id]: Math.max(m.best?.[cur.id] ?? -1, g) };
  m.fin = [...(m.fin ?? []).filter(k => k !== cur.key), cur.key].slice(-FIN_KEEP);
  delete m.cur;
  noteStat(meta, 'masterpiece');
  gainXp(meta, 'smith', 5 + g);   // a big piece: more smith experience than any one forging
  return g;
}
export const gradeName = (g: number) => GRADES[g] ?? '';
export const needText = (c: Cost) => Object.entries(c).map(([o, n]) => `${ORES[o as Ore].name} ${n}`).join(' · ');
/** "3시간 20분" / "12분" */
export function hoursText(ms: number): string {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`;
}
