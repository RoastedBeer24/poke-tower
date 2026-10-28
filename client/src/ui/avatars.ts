export { AVATARS } from './assets';
import type { Meta } from '../game/types';

/** The protagonist (남 'm' / 여 'f'), chosen at new game; old saves' 'brendan' / 'may' looks map onto them. */
export type Hero = 'm' | 'f';
export const heroOf = (meta: Meta): Hero => (meta.townLook === 'f' || meta.townLook === 'may' ? 'f' : 'm');
export const HERO_NAME: Record<Hero, string> = { m: '남자 주인공', f: '여자 주인공' };
/** Trainer card portrait (tools/town/hero.py). */
export const heroPortrait = (h: Hero) => `${import.meta.env.BASE_URL}portraits/hero_${h}.png`;
/** Hat-to-shoulders square crop (tools/town/hero.py), for avatars and the dialogue box. */
export const heroBust = (h: Hero) => `${import.meta.env.BASE_URL}portraits/hero_${h}_bust.png`;

/** A protagonist's avatar id ('hero_m' / 'hero_f') -> which one, else null. */
export const heroAvatar = (avatar: string): Hero | null => (avatar === 'hero_m' ? 'm' : avatar === 'hero_f' ? 'f' : null);
