// The other town minigames' presentation (dig, Game Corner, quiz, scout; also the achievement unlock, AchieveFx.tsx): pixelfx effects baked by
// `FX_SET=mini node tools/movefx/build.mjs` (tools/movefx/minifx.mjs) into public/minifx/fx, and ElevenLabs sound effects
// in public/minifx/sfx (see fxKit.tsx).
import { makeFxKit } from './fxKit';
export { buzz, useFxOverlay, type Playing } from './fxKit';

export type MiniFx = 'tcg_G' | 'tcg_R' | 'tcg_W' | 'tcg_L' | 'tcg_P' | 'tcg_F' | 'tcg_D' | 'tcg_M' | 'tcg_N' | 'tcg_C' | 'tcg_I' | 'tcg_S' | 'tcg_V' | 'tcg_Y' | 'tcg_en' | 'ach_0' | 'ach_1' | 'ach_2' | 'ach_3' | 'ach_4' | 'dig_pick' | 'dig_hammer' | 'dig_rock' | 'dig_find' | 'dig_collapse' | 'win' | 'bigwin' | 'lose' | 'sign' | 'shiny' | 'special'
  | 'catch_open' | 'catch_nice' | 'catch_great' | 'catch_excellent' | 'catch_trail' | 'catch_land' | 'catch_star' | 'catch_out' | 'catch_knock'
  | 'farm_water' | 'farm_leaf' | 'farm_fire' | 'farm_spark' | 'farm_frost' | 'farm_punch' | 'farm_poison' | 'farm_soil' | 'farm_feather' | 'farm_psy' | 'farm_pollen' | 'farm_wisp' | 'farm_aura' | 'farm_clang' | 'farm_fairy' | 'farm_heart' | 'farm_chase'
  | 'spa_ripple' | 'spa_heart' | 'wade' | 'wade_in'
  | 'sea_bubble' | 'sea_light' | 'sea_swirl' | 'sea_dive'
  | 'fish_cast' | 'fish_bite' | 'fish_bubble' | 'fish_catch' | 'fish_perfect' | 'fish_snap' | 'fish_treasure';
export const mini = makeFxKit('minifx', { pick: 0.8, hammer: 0.9, rock: 0.6, find: 0.9, collapse: 0.9, coin: 0.8, jackpot: 0.9, lose: 0.55, card: 0.7, shine: 0.8, sign: 0.8, spin: 0.7, dice: 0.8, rift: 0.8, achieve: 0.8, splash: 0.8, snap: 0.8, reelin: 0.8, reel: 0.45 });
export type MiniSound = Parameters<typeof mini.sound>[0];
