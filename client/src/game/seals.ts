// 볼 꾸미기 (owner's pick, 2026-12): Platinum's Ball Capsule. Up to eight seals (stickers) on a Pokemon's ball; each lets its effect out when the
// ball opens (ui/sealFx.ts). A kind is bought once (`meta.seals.own`) and may then be used on any number of balls, as often as wanted.
// The order of `SEALS` is the order of the pictures in public/balls/seals.png (tools/ballseals.py).
import { species, TYPES, toID } from './dex';
import { payTp } from './tp';
import type { Meta, Mon } from './types';

/** One sticker on the ball: its id and where, -100..100 from the ball's middle (y down), inside the round face. */
export type Seal = [id: string, x: number, y: number];
export interface SealSave {
  own?: string[];
  /** arrangements kept under a name (Platinum's capsules) */
  kits?: { n: string; s: Seal[] }[];
  /** for every Pokemon of mine without its own (climb and rental Pokemon too); only I see it */
  all?: Seal[];
}
export const SEAL_MAX = 8;
export const KIT_MAX = 12;
/** The round face: a sticker's middle stays this near the ball's. */
export const SEAL_R = 86;

export interface SealDef { id: string; ko: string; fam: string; price: number; i: number }
const FAMS: [fam: string, key: string, marks: string, price: number][] = [
  ['하트실', 'heart', 'abcdef', 300], ['스타실', 'star', 'abcdef', 300], ['라인실', 'line', 'abcd', 300], ['스모크실', 'smoke', 'abcd', 300], ['전기실', 'ele', 'abcd', 400],
  ['거품실', 'foamy', 'abcd', 400], ['불꽃실', 'fire', 'abcd', 400], ['파티실', 'party', 'abcd', 500], ['꽃잎실', 'flora', 'abcdef', 500], ['음표실', 'song', 'abcdefg', 500],
];
const TYPE_KO: Record<string, string> = { normal: '노말', fighting: '격투', flying: '비행', poison: '독', ground: '땅', rock: '바위', bug: '벌레', ghost: '고스트', steel: '강철', fire: '불꽃', water: '물', grass: '풀', electric: '전기', psychic: '에스퍼', ice: '얼음', dragon: '드래곤', dark: '악', fairy: '페어리' };
const list: Omit<SealDef, 'i'>[] = [];
for (const [fam, key, marks, price] of FAMS) for (const m of marks) list.push({ id: `${key}_${m}`, ko: `${fam}${m.toUpperCase()}`, fam, price });
for (const m of 'abcdefghijklmnopqrstuvwxyz') list.push({ id: m, ko: `글자실 ${m.toUpperCase()}`, fam: '글자실', price: 200 });
list.push({ id: 'shock', ko: '글자실 !', fam: '글자실', price: 200 }, { id: 'mystery', ko: '글자실 ?', fam: '글자실', price: 200 });
for (const [id, ko] of [['liquid', '물방울실'], ['burst', '폭발실'], ['twinkle', '반짝임실']] as const) list.push({ id, ko, fam: '특별실', price: 800 });
for (const [t, ko] of Object.entries(TYPE_KO)) list.push({ id: `t_${t}`, ko: `${ko}타입실`, fam: '타입실', price: 1000 });
for (const [id, ko] of [['x_comet', '별똥별실'], ['x_snow', '눈보라실'], ['x_aurora', '무지개빛실'], ['x_petal', '꽃보라실'], ['x_curse', '저주실'], ['x_moon', '월식실'], ['x_firework', '불꽃놀이실'], ['x_whirl', '소용돌이실']] as const) list.push({ id, ko, fam: '특별실', price: 2500 });
export const SEALS: SealDef[] = list.map((s, i) => ({ ...s, i }));
export const SEAL_FAMS = [...FAMS.map(f => f[0]), '글자실', '타입실', '특별실'];
const BY = new Map(SEALS.map(s => [s.id, s]));
export const sealDef = (id: string) => BY.get(id);

export const sealsOf = (meta: Meta): SealSave => (meta.seals ??= {});
export const hasSeal = (meta: Meta, id: string) => !!meta.seals?.own?.includes(id);
/** Buy kinds not owned yet; all or nothing. */
export function buySeals(meta: Meta, ids: string[]): boolean {
  const want = [...new Set(ids)].filter(id => BY.has(id) && !hasSeal(meta, id));
  const cost = want.reduce((n, id) => n + BY.get(id)!.price, 0);
  if (!want.length || meta.tp < cost) return false;
  payTp(meta, cost, 'box');
  const s = sealsOf(meta);
  s.own = [...(s.own ?? []), ...want];
  return true;
}

/** Keeps a sticker on the round face. */
export function onBall(x: number, y: number): [number, number] {
  const d = Math.hypot(x, y), k = d > SEAL_R ? SEAL_R / d : 1;
  return [Math.round(x * k), Math.round(y * k)];
}
/** Whatever another device or an old save says, only real stickers in real places come through. */
export function cleanSeals(raw: unknown): Seal[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Seal[] = [];
  for (const r of raw.slice(0, SEAL_MAX)) {
    if (!Array.isArray(r) || typeof r[0] !== 'string' || !BY.has(r[0]) || !Number.isFinite(r[1]) || !Number.isFinite(r[2])) continue;
    out.push([r[0], ...onBall(r[1] as number, r[2] as number)]);
  }
  return out.length ? out : undefined;
}
/** Put this arrangement on a Pokemon (none = plain ball). Every kind must be owned. */
export function setSeals(meta: Meta, mon: Mon, seals: Seal[]): boolean {
  if (seals.some(s => !hasSeal(meta, s[0]))) return false;
  const s = cleanSeals(seals);
  if (s) mon.seals = s; else delete mon.seals;
  return true;
}
/** A trainer who announces themselves (gym leaders and up) dresses the balls in the Pokemon's own types. */
export function bossSeals(sp: string): Seal[] {
  const t = species(sp).types.filter(x => (TYPES as readonly string[]).includes(x)).map(x => `t_${toID(x)}`);
  if (!t.length) return [];
  return [0, 1, 2, 3].map(i => { const a = (i / 4 + 0.125) * Math.PI * 2; return [t[i % t.length]!, Math.round(Math.cos(a) * 70), Math.round(Math.sin(a) * 70)] as Seal; });
}
