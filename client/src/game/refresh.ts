// 포켓리프레 (owner's pick 15; X/Y's Pokémon-Amie, Sun/Moon's Pokémon Refresh, friendship only: no battle effects):
// pet a box Pokemon, feed it treats made from farm goods, play ball with it. Each raises its friendship (Mon.friendship,
// 0-255, the main games' value) up to REFRESH_DAY points a day per Pokemon (`Mon.refresh` = { d: day, n: gained }).
// A treat of the flavour its nature likes counts more (the main games' nature table, game/games/cafe.ts natureTaste).
// Heart levels (0-5) show in the window; a new heart level is noted in the diary; 발자국리본 at 200 and 절친리본 at 255
// (official ribbon names, PKHeX text_Ribbons_ko). Pure rules; ui/components/Refresh.tsx draws it.
import type { Mon, Meta } from './types';
import { today } from './tp';
import { addRibbon } from './mon';
import { noteDiary } from './diary';
import { homeOf, haveGood, takeGood, type GoodId } from './home';
import { natureTaste, type Flavor } from './games/cafe';
import { noteStat } from './stats';
import { usePoffin, poffinGain } from './poffin';

export const REFRESH_DAY = 30;
export const HEARTS = [0, 50, 100, 150, 200, 255];   // friendship at which each heart lights (5 hearts at 255)
export const heartsOf = (f = 70) => HEARTS.filter((h, i) => i > 0 && f >= h).length;
export const RIBBONS: [number, string][] = [[200, '발자국리본'], [255, '절친리본']];

export type RefreshAct = 'pet' | 'treat' | 'ball';
export const ACT_GAIN: Record<RefreshAct, number> = { pet: 1, treat: 5, ball: 3 };
/** Treats: farm goods and the flavour each tastes of. */
export const TREATS: { good: GoodId; flavor: Flavor }[] = [
  { good: 'cheriberry', flavor: 'spicy' }, { good: 'chestoberry', flavor: 'dry' }, { good: 'pechaberry', flavor: 'sweet' },
  { good: 'rawstberry', flavor: 'bitter' }, { good: 'aspearberry', flavor: 'sour' },
  { good: 'honey', flavor: 'sweet' }, { good: 'strawberry', flavor: 'sweet' }, { good: 'jam', flavor: 'sweet' },
  { good: 'pepper', flavor: 'spicy' }, { good: 'tea', flavor: 'bitter' }, { good: 'pickle', flavor: 'sour' }, { good: 'herb', flavor: 'bitter' },
];
export type Taste = 'liked' | 'disliked' | 'plain';
export function tasteOf(m: Mon, flavor: Flavor): Taste {
  const t = natureTaste((m.nature ?? '').toLowerCase());
  return !t ? 'plain' : t.likes === flavor ? 'liked' : t.dislikes === flavor ? 'disliked' : 'plain';
}
const TASTE_MULT: Record<Taste, number> = { liked: 1.6, plain: 1, disliked: 0.4 };

/** How much more friendship it can gain today. */
export const leftToday = (m: Mon, day = today()) => (m.refresh?.d === day ? Math.max(0, REFRESH_DAY - m.refresh.n) : REFRESH_DAY);

/** Can it still grow closer today? */
export const canGain = (m: Mon, day = today()) => leftToday(m, day) > 0 && (m.friendship ?? 70) < 255;

export interface RefreshResult { gain: number; hearts: number; newHeart: boolean; ribbon?: string; taste?: Taste; capped: boolean }
/** Does one act. `good` = the treat for 'treat' (taken from the bag / shed). Null = nothing happened (no treat). */
export function refresh(meta: Meta, m: Mon, act: RefreshAct, good?: GoodId | `poffin:${string}`, day = today()): RefreshResult | null {
  let taste: Taste | undefined;
  let fixed = 0;   // a poffin's own gain (game/poffin.ts poffinGain)
  // nothing more to gain today (or already best friends): a treat is not used up for nothing
  if (act === 'treat' && !canGain(m, day)) return null;
  if (act === 'treat' && good?.startsWith('poffin:')) {
    const p = usePoffin(meta, good.slice(7));
    if (!p) return null;
    const t = natureTaste((m.nature ?? '').toLowerCase());
    fixed = poffinGain(p, t?.likes, t?.dislikes);
    taste = p.f[0] ? tasteOf(m, p.f[0]) : 'disliked';
  } else if (act === 'treat') {
    const t = TREATS.find(x => x.good === (good as GoodId));
    const h = homeOf(meta);
    if (!t || haveGood(h, t.good) < 1) return null;
    takeGood(h, t.good, 1);
    taste = tasteOf(m, t.flavor);
  }
  const left = leftToday(m, day);
  const before = m.friendship ?? 70, was = heartsOf(before);
  const want = fixed || Math.max(1, Math.round(ACT_GAIN[act] * (taste ? TASTE_MULT[taste] : 1)));
  const gain = Math.min(want, left, 255 - before);
  m.friendship = before + gain;
  m.refresh = { d: day, n: (m.refresh?.d === day ? m.refresh.n : 0) + gain };
  const hearts = heartsOf(m.friendship);
  if (hearts > was) noteDiary(m, 'refresh', String(hearts), day);
  let ribbon: string | undefined;
  for (const [k, r] of RIBBONS) if (m.friendship >= k && !(m.ribbons ?? []).includes(r)) { addRibbon(m, r); ribbon = r; }
  noteStat(meta, 'refresh');
  return { gain, hearts, newHeart: hearts > was, ribbon, taste, capped: gain < want };
}

/** Its line after an act (no battle talk: only how it feels). */
export function refreshLine(name: string, act: RefreshAct, r: RefreshResult, josaIga: (w: string) => string): string {
  if (act === 'treat') {
    if (r.taste === 'liked') return `${josaIga(name)} 무척 맛있게 먹었다!`;
    if (r.taste === 'disliked') return `${josaIga(name)} 조금 떨떠름한 얼굴로 먹었다.`;
    return `${josaIga(name)} 냠냠 맛있게 먹었다.`;
  }
  if (act === 'ball') return `${josaIga(name)} 공을 쫓아 신나게 뛰어다녔다!`;
  return r.hearts >= 4 ? `${josaIga(name)} 기분 좋은 듯 몸을 비벼 왔다.` : r.hearts >= 2 ? `${josaIga(name)} 눈을 가늘게 뜨고 좋아한다.` : `${josaIga(name)} 조금 쑥스러워하는 것 같다.`;
}
