// The forge minigame's presentation: pixelfx effects baked by `FX_SET=forge node tools/movefx/build.mjs` into
// public/forge/fx and sound effects made with ElevenLabs in public/forge/sfx (see fxKit.tsx).
import { makeFxKit, type Playing } from './fxKit';
export { buzz, type FxLayer, type Playing } from './fxKit';

export type FxName = 'fire' | 'perfect' | 'good' | 'miss' | 'quench' | 'grade0' | 'grade1' | 'grade2' | 'grade3'
  | 'hot' | 'warm' | 'crack' | 'over' | 'burn' | 'pull' | 'bubbles' | 'steam' | 'grind' | 'scorch' | 'shaped';
// thud = a strike on hot metal, ping = on cold metal, crack, pull (out of the coals), burn (white heat), soak (under water,
// looped), press (blade on the grindstone, looped): the 2026-12 minigame (ForgeGame.tsx).
const kit = makeFxKit('forge', { clang: 1, clank: 0.9, tick: 0.8, quench: 0.9, bellows: 0.7, jingle: 0.8, fire: 0.45, grind: 0.5,
  thud: 1, ping: 0.7, crack: 0.9, pull: 0.8, burn: 0.6, soak: 0.55, press: 0.6 });
export type Sound = 'clang' | 'clank' | 'tick' | 'quench' | 'bellows' | 'jingle' | 'fire' | 'grind' | 'thud' | 'ping' | 'crack' | 'pull' | 'burn' | 'soak' | 'press';
export const fxIndex = kit.fxIndex;
export const fxImage = kit.fxImage;
export const preloadForgeFx = kit.preload;
export const forgeSound = kit.sound;
export const forgeLoop = kit.loop;
export const drawFx = (g: CanvasRenderingContext2D, lg: CanvasRenderingContext2D, list: Playing[], now: number) => kit.draw(g, lg, list, now);
