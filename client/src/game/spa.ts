// 화산 온천 (owner's pick 13, 2026-12): the hot spring at 불꽃산 기슭 (tools/region/maps/volcano.py). Up to three box Pokemon
// soak in it in real time: one friendship every SPA_STEP ms, SPA_DAY a Pokemon a day (apart from 포켓리프레's). How each takes to
// the water goes by its type (`moodOf`): water lovers swim, most soak, Ice ones get dizzy, water haters only dip their feet.
// Pure rules; the bathers are town spots (ui/screens/useTownLife.ts), the window is ui/components/Spa.tsx.
import { spotAt, spotsAt } from './spots';
import type { Meta, Mon } from './types';
import { today } from './tp';
import { species } from './dex';
import { addRibbon } from './mon';
import { noteDiary } from './diary';
import { noteStat } from './stats';
import { RIBBONS, heartsOf } from './refresh';

export const SPA_MAP = 'asdal/volcano', SPA_SLOTS = 3, SPA_STEP = 4 * 60_000, SPA_DAY = 15;
/** In the water / at its edge, one place per slot (unpadded). */
export const SPA_WATER: [number, number][] = spotsAt(SPA_MAP, 'spaWater');
/** The cells of the spring a swimmer moves in: its back row, from the first bather's place to the last. */
export const inSpa = (x: number, y: number) => SPA_WATER.some(w => w[1] === y || w[1] + 1 === y) && x >= Math.min(...SPA_WATER.map(w => w[0])) && x <= Math.max(...SPA_WATER.map(w => w[0]));
export const SPA_EDGE: [number, number][] = spotsAt(SPA_MAP, 'spaEdge');
export const SPA_KEEPER: [number, number] = spotAt(SPA_MAP, 'spaKeeper');
/** The rock rim's cells you can talk to the spring from (its south and west sides). */
export const SPA_RIM: [number, number][] = spotsAt(SPA_MAP, 'spaRim');
export interface SpaSave { in: { uid: string; at: number }[]; day?: number; got?: Record<string, number> }

export type SpaMood = 'swim' | 'soak' | 'dizzy' | 'feet';
const HATERS = ['Fire', 'Ground', 'Rock'];
export function moodOf(sp: string): SpaMood {
  const t: readonly string[] = species(sp).types;
  return t.includes('Water') ? 'swim' : t.some(x => HATERS.includes(x)) ? 'feet' : t.includes('Ice') ? 'dizzy' : 'soak';
}
const LINE: Record<string, string> = {
  Grass: '머리의 잎까지 푹 적시고 꾸벅꾸벅 졸고 있다.', Electric: '물이 찌릿찌릿하다. 가까이 가지 않는 게 좋겠다.', Ghost: '물결 하나 일으키지 않고 떠 있다…', Psychic: '눈을 감고 명상에 잠겼다.',
  Dragon: '눈을 가늘게 뜨고 낮게 그르렁거린다.', Bug: '더듬이만 내놓고 가만히 있다.', Poison: '물빛이 조금 변한 것 같기도 하다.', Steel: '몸이 데워져 따끈따끈하다. 녹슬지는 않는 모양이다.',
  Fairy: '물방울을 튀기며 콧노래를 부른다.', Dark: '남들이 안 볼 때만 흐뭇한 얼굴을 한다.', Fighting: '어깨까지 담그고 훈련의 피로를 풀고 있다.', Flying: '날개를 퍼덕이며 물을 끼얹는다.', Normal: '세상 편한 얼굴로 몸을 담그고 있다.',
};
export const MOOD_KO: Record<SpaMood, string> = { swim: '헤엄치는 중', soak: '몸을 담그는 중', dizzy: '살짝 어질어질', feet: '발만 담그는 중' };
export function spaLine(sp: string): string {
  const m = moodOf(sp);
  if (m === 'swim') return '신이 나서 온천을 헤엄쳐 다닌다!';
  if (m === 'dizzy') return '따뜻한 물이 낯선지 얼굴이 발그레하다. 그래도 나올 생각은 없어 보인다.';
  if (m === 'feet') return '물에 들어가긴 싫은지, 물가에 앉아 발만 담그고 있다.';
  const t = species(sp).types.find(x => LINE[x]);
  return LINE[t ?? 'Normal']!;
}
/** The balloon it shows now and then (ui/screens/Town.tsx EMOTIONS): happy, music, love, neutral. */
export const spaEmote = (sp: string) => ({ swim: 9, soak: 0, dizzy: 1, feet: 0 })[moodOf(sp)];

const monOf = (meta: Meta, uid: string): Mon | undefined => (meta.storage?.mons ?? []).find(m => m.uid === uid);
/** Who is in the bath now (one gone from the box has left it). */
export const bathers = (meta: Meta): { mon: Mon; at: number; slot: number }[] => (meta.spa?.in ?? []).slice(0, SPA_SLOTS).map((b, slot) => ({ mon: monOf(meta, b.uid)!, at: b.at, slot })).filter(b => b.mon);
export const spaLeft = (meta: Meta, uid: string, day = today()) => (meta.spa?.day === day ? Math.max(0, SPA_DAY - (meta.spa.got?.[uid] ?? 0)) : SPA_DAY);
/** Friendship it would come out with now. */
export function spaGain(meta: Meta, uid: string, now = Date.now(), day = today()): number {
  const b = meta.spa?.in.find(x => x.uid === uid), m = monOf(meta, uid);
  return b && m ? Math.max(0, Math.min(Math.floor((now - b.at) / SPA_STEP), spaLeft(meta, uid, day), 255 - (m.friendship ?? 70))) : 0;
}
/** Nothing more to gain by staying. */
export const spaFull = (meta: Meta, uid: string, now = Date.now(), day = today()) => { const m = monOf(meta, uid); return !!m && spaGain(meta, uid, now, day) >= Math.min(spaLeft(meta, uid, day), 255 - (m.friendship ?? 70)); };
/** Why it can't go in ('' = it can). */
export function spaBlock(meta: Meta, uid: string): string {
  const m = monOf(meta, uid);
  if (!m || m.trialDay !== undefined) return '들어갈 수 없는 포켓몬이에요.';
  if (meta.spa?.in.some(b => b.uid === uid)) return '이미 들어가 있어요.';
  if (bathers(meta).length >= SPA_SLOTS) return `한 번에 ${SPA_SLOTS}마리까지예요.`;
  if (meta.farm?.crew.some(w => w.u === uid) || meta.farm?.barn.some(b => b.u === uid)) return '마이 하우스에 가 있어요.';
  return '';
}
export function spaIn(meta: Meta, uid: string, now = Date.now()): boolean {
  if (spaBlock(meta, uid)) return false;
  const s = (meta.spa ??= { in: [] });
  s.in = [...bathers(meta).map(b => ({ uid: b.mon.uid, at: b.at })), { uid, at: now }];
  noteStat(meta, 'spa');
  return true;
}
export function spaOut(meta: Meta, uid: string, now = Date.now(), day = today()): { gain: number; newHeart: boolean; ribbon?: string } | null {
  const s = meta.spa, m = monOf(meta, uid);
  if (!s?.in.some(b => b.uid === uid)) return null;
  const gain = spaGain(meta, uid, now, day);
  s.in = s.in.filter(b => b.uid !== uid);
  if (!m) return { gain: 0, newHeart: false };
  if (s.day !== day) { s.day = day; s.got = {}; }
  (s.got ??= {})[uid] = (s.got[uid] ?? 0) + gain;
  const was = heartsOf(m.friendship);
  m.friendship = Math.min(255, (m.friendship ?? 70) + gain);
  if (gain && !m.diary?.some(e => e.k === 'spa')) noteDiary(m, 'spa', undefined, day);
  let ribbon: string | undefined;
  for (const [k, r] of RIBBONS) if (m.friendship >= k && !(m.ribbons ?? []).includes(r)) { addRibbon(m, r); ribbon = r; }
  return { gain, newHeart: heartsOf(m.friendship) > was, ribbon };
}
