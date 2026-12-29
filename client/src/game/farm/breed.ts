// 품종 개량 (owner's call): a 프리즘별 crop can be turned into seeds of a variety with one small lasting effect more than its parent had (성장 속도 +0.5%...). Generation after generation the effects add up, never by leaps.
import { CROPS, type CropId } from '../home';
import type { Ranks } from '../skills';
import { lvOf } from './build';
import { countKey, lotKey, sum, take } from './goods';
import { BREED_MS, SEED_MS, gainXp, log, rnd } from './engine';
import type { FarmSave, Trait, Variety } from './types';

/** each effect: how much one generation adds (percent, least and most) and where it stops */
export const TRAITS: Record<Trait, { ko: string; lo: number; hi: number; max: number; what: string }> = {
  speed: { ko: '성장 속도', lo: 0.3, hi: 0.9, max: 20, what: '자라는 시간이 짧아진다' },
  yield: { ko: '수확량', lo: 0.4, hi: 1.2, max: 25, what: '거둘 때 하나 더 나올 확률' },
  star: { ko: '별 확률', lo: 0.2, hi: 0.6, max: 12, what: '은별 확률. 금별과 프리즘별에도 조금 더해진다' },
  dry: { ko: '물 지님', lo: 0.6, hi: 1.6, max: 30, what: '물이 다음 단계까지 남을 확률' },
  seed: { ko: '씨앗 수', lo: 0.8, hi: 2, max: 40, what: '씨앗을 받을 때 하나 더 나올 확률' },
  season: { ko: '계절 적응', lo: 0.4, hi: 1.2, max: 20, what: '제철에 더 빨리 자란다' },
  xp: { ko: '경험치', lo: 1, hi: 3, max: 40, what: '농사 경험치를 더 준다' },
};
export const TRAIT_IDS = Object.keys(TRAITS) as Trait[];
/** seeds a prism crop gives; crops a sowing's worth of seeds takes */
export const PRISM_SEEDS = 6, VARS_MAX = 40;
export const traitText = (v: Pick<Variety, 'fx'>) => TRAIT_IDS.filter(t => v.fx[t]).map(t => `${TRAITS[t].ko} +${v.fx[t]!.toFixed(1)}%`).join(', ');
/** Start: `parent` = the variety it was picked from (none = an ordinary crop's). Why not, or ''. */
export function startPrism(f: FarmSave, c: CropId, parent?: string): string {
  if (lvOf(f, 'compost') < 2) return '퇴비장을 2단계로 올려야 품종 씨앗을 받을 수 있어요.';
  if (f.breed) return '지금 받고 있는 씨앗이 있어요.';
  if (f.vars.length >= VARS_MAX) return `품종은 ${VARS_MAX}개까지 둘 수 있어요. 안 쓰는 품종을 지워 주세요.`;
  if (parent && !f.vars.some(v => v.id === parent && v.c === c)) return '그 품종이 없어요.';
  if (parent && (f.done[`pv:${parent}`] ?? 0) <= 0) return '그 품종에서 나온 프리즘별 작물이 없어요.';
  if (!sum(take(f.farm, lotKey(c, 3), 1))) return '프리즘별 작물이 없어요.';
  if (parent) f.done[`pv:${parent}`]!--;
  f.breed = { c, k: 'prism', left: BREED_MS, ...(parent ? { v: parent } : {}) }; return '';
}
/** 채종: three crops of a variety's kind give one more seed of it. */
export function startSeeds(f: FarmSave, v: string, crops = 3): string {
  const q = f.vars.find(x => x.id === v); if (!q) return '그 품종이 없어요.'; if (lvOf(f, 'compost') < 2) return '퇴비장을 2단계로 올려야 해요.'; if (f.breed) return '지금 받고 있는 씨앗이 있어요.';
  if (countKey(f.farm, q.c) < crops) return `${CROPS[q.c].name} ${crops}개가 필요해요.`;
  take(f.farm, q.c, crops); f.breed = { c: q.c, v, k: 'seed', left: SEED_MS }; return '';
}
export function breedDone(f: FarmSave, b: NonNullable<FarmSave['breed']>, t: number, sk: Ranks) {
  const old = b.v ? f.vars.find(v => v.id === b.v) : undefined;
  if (b.k === 'seed') { if (old) { const n = 2 + (rnd(f) * 100 < (old.fx.seed ?? 0) ? 1 : 0); f.seeds[`v:${old.id}`] = (f.seeds[`v:${old.id}`] ?? 0) + n; log(f, t, 'breed', old.name, 'seed', n); } return; }
  const id = `${b.c.slice(0, 3)}${(Math.floor(rnd(f) * 46656)).toString(36).padStart(3, '0')}${f.vars.length}`, fx: Variety['fx'] = { ...(old?.fx ?? {}) };
  for (let k = 0; k < (rnd(f) < 0.12 ? 2 : 1); k++) { const tr = TRAIT_IDS[Math.floor(rnd(f) * TRAIT_IDS.length)]!, d = TRAITS[tr], add = (d.lo + (d.hi - d.lo) * rnd(f)) * (1 + 0.1 * (sk.breeder ?? 0)); fx[tr] = Math.min(d.max, Math.round(((fx[tr] ?? 0) + add) * 10) / 10); }
  const gen = (old?.gen ?? 0) + 1, v: Variety = { id, c: b.c, gen, fx, at: t, name: `${CROPS[b.c].name} ${gen}세대`, ...(old ? { from: old.id } : {}) };
  f.vars.push(v); f.seeds[`v:${id}`] = PRISM_SEEDS + (rnd(f) * 100 < (old?.fx.seed ?? 0) ? 1 : 0); log(f, t, 'breed', v.name, traitText(v), gen); gainXp(f, 60, t);
}
/** Drop a variety nobody grows any more (its seeds go with it). */
export function dropVar(f: FarmSave, id: string): string {
  if (Object.values(f.cells).some(l => l?.some(c => c.v === id))) return '밭에서 자라고 있는 품종이에요.';
  f.vars = f.vars.filter(v => v.id !== id); delete f.seeds[`v:${id}`]; for (const ls of Object.values(f.cfg.lines)) for (const l of ls ?? []) l.c = l.c.filter(s => s !== `v:${id}`); return '';
}
