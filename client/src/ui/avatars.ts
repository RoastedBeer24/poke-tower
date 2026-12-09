export { AVATARS } from './assets';
import type { Meta } from '../game/types';

/** The protagonist (남 'm' / 여 'f'), chosen at new game. */
export type Hero = 'm' | 'f';
export const heroOf = (meta: Meta): Hero => (meta.townLook === 'f' ? 'f' : 'm');
export const HERO_NAME: Record<Hero, string> = { m: '남자 주인공', f: '여자 주인공' };
/** Trainer card portrait (tools/town/hero.py). */
export const heroPortrait = (h: Hero) => `${import.meta.env.BASE_URL}portraits/hero_${h}.png`;
/** Hat-to-shoulders square crop (tools/town/hero.py), for avatars and the dialogue box. */
export const heroBust = (h: Hero) => `${import.meta.env.BASE_URL}portraits/hero_${h}_bust.png`;

/** Pokemon Masters EX's 심향 / 금선 icon (tools/town/hero.py), the second portrait choice. */
export const heroMasters = (h: Hero) => `${import.meta.env.BASE_URL}portraits/hero_${h}_ms.png`;

/** A protagonist's avatar id -> which one, else null: 'hero_m' / 'hero_f' (the illustrated portrait) or
 *  'hero_m_ms' / 'hero_f_ms' (the Masters portrait); both use the same battle and field sprites. */
export const heroAvatar = (avatar: string): Hero | null => (/^hero_([mf])(_ms)?$/.exec(avatar)?.[1] as Hero | undefined) ?? null;
/** The small portrait of a protagonist avatar. */
export const heroAvatarBust = (avatar: string): string | null => {
  const h = heroAvatar(avatar);
  return !h ? null : avatar.endsWith('_ms') ? heroMasters(h) : heroBust(h);
};
/** Turns a protagonist avatar to the other protagonist, keeping the portrait style. */
export const swapHeroAvatar = (avatar: string, to: Hero): string => (heroAvatar(avatar) ? `hero_${to}${avatar.endsWith('_ms') ? '_ms' : ''}` : avatar);
