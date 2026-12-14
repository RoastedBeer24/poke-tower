// The other town minigames' presentation (dig, Game Corner, quiz, scout): pixelfx effects baked by
// `FX_SET=mini node tools/movefx/build.mjs` (tools/movefx/minifx.mjs) into public/minifx/fx, and ElevenLabs sound effects
// in public/minifx/sfx (see fxKit.tsx).
import { makeFxKit } from './fxKit';
export { buzz, useFxOverlay, type Playing } from './fxKit';

export type MiniFx = 'dig_pick' | 'dig_hammer' | 'dig_rock' | 'dig_find' | 'dig_collapse' | 'win' | 'bigwin' | 'lose' | 'sign' | 'shiny' | 'special';
export const mini = makeFxKit('minifx', { pick: 0.8, hammer: 0.9, rock: 0.6, find: 0.9, collapse: 0.9, coin: 0.8, jackpot: 0.9, lose: 0.55, card: 0.7, shine: 0.8, sign: 0.8, spin: 0.7, dice: 0.8, rift: 0.8 });
export type MiniSound = Parameters<typeof mini.sound>[0];
