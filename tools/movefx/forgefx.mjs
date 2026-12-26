// The forge minigame's effects (ui/components/Forge.tsx), made with pixelfx like the move effects:
// `FX_SET=forge node tools/movefx/build.mjs` bakes them into client/public/forge/fx. Same layer fields as recipes.mjs;
// `at` is ignored (each effect plays over the minigame's picture), `loop: true` keeps a looping effect's frames whole.
import { PAL } from './recipes.mjs';

const GOLD = ['#2a1404', '#5e3208', '#a8620e', '#e8a218', '#ffd23c', '#fff08a', '#fffbe0', '#ffffff'];
const STEAM = ['#3a4048', '#6a7480', '#9aa4b0', '#c4ccd6', '#e4eaf0', '#ffffff'];
export const FORGE = {
  // the furnace fire, looped; Forge.tsx sizes and brightens it with the heat
  fire: { layers: [{ fx: 'fire/campfire', loop: true, speed: 2 }] },
  // hammer strikes: perfect, good, miss
  perfect: { layers: [
    { fx: 'impacts/crit-hit', opts: { palette: PAL.fighting }, speed: 1.4 },
    { fx: 'impacts/hit-spark', opts: { palette: GOLD }, t: 0.05, speed: 1.2, scale: 1.2 },
  ] },
  good: { layers: [{ fx: 'impacts/hit-spark', opts: { palette: PAL.fighting }, speed: 1.2 }] },
  miss: { layers: [{ fx: 'spawn/poof', opts: { palette: PAL.dust }, speed: 1.6, cut: 0.8, scale: 0.6 }] },
  // quench: the splash and a cloud of steam
  quench: { layers: [
    { fx: 'water/splash', opts: { stone: false }, speed: 1.4, cut: 1.2, scale: 0.8 },
    { fx: 'spawn/poof', opts: { palette: STEAM }, skip: 0.3, t: 0.12, speed: 0.8, scale: 1.3 },
  ] },
  // the 2026-12 minigame (game/forgeGame.ts): a strike on hot / warm metal, a crack on cold metal, a strike on a
  // finished part, white-hot metal burning in the fire, the piece pulled out, under water, on the grindstone
  hot: { layers: [
    { fx: 'impacts/hit-spark', opts: { palette: GOLD }, speed: 1.3, scale: 1.3 },
    { fx: 'explosions/firework-burst', opts: { palette: PAL.fighting }, speed: 1.8, cut: 0.7, scale: 0.55 },
  ] },
  warm: { layers: [{ fx: 'impacts/hit-spark', opts: { palette: PAL.fighting }, speed: 1.3, scale: 0.9 }] },
  crack: { layers: [
    { fx: 'ice/ice-shatter', opts: { palette: PAL.white }, skip: 0.7, speed: 1.5, scale: 0.7 },
    { fx: 'spawn/poof', opts: { palette: PAL.dust }, t: 0.05, speed: 1.6, cut: 0.8, scale: 0.5 },
  ] },
  over: { layers: [{ fx: 'spawn/poof', opts: { palette: PAL.dust }, speed: 1.8, cut: 0.7, scale: 0.45 }] },
  burn: { layers: [{ fx: 'explosions/firework-burst', opts: { palette: PAL.white }, speed: 1.6, cut: 0.8, scale: 0.6 }] },
  pull: { layers: [{ fx: 'pickups/collect-burst', opts: { palette: PAL.sandsear }, speed: 1.4, scale: 0.8 }] },
  bubbles: { layers: [{ fx: 'water/bubbles', only: 'color', solid: true, clip: [30, 18, 76, 92], loop: true, speed: 1.4 }] },
  steam: { layers: [{ fx: 'spawn/poof', opts: { palette: STEAM }, skip: 0.3, speed: 0.9, scale: 0.9 }] },
  grind: { layers: [{ fx: 'explosions/firework-burst', opts: { palette: GOLD }, speed: 2, cut: 0.6, scale: 0.45 }] },
  scorch: { layers: [{ fx: 'spawn/poof', opts: { palette: PAL.ghost }, speed: 1.4, cut: 0.8, scale: 0.5 }] },
  shaped: { layers: [{ fx: 'pickups/collect-burst', opts: { palette: GOLD }, speed: 1.2, scale: 0.9 }] },
  // the finished piece, by grade
  grade0: { layers: [{ fx: 'spawn/poof', opts: { palette: PAL.dust }, speed: 1.2, scale: 0.8 }] },
  grade1: { layers: [{ fx: 'pickups/collect-burst', opts: { palette: PAL.white } }] },
  grade2: { layers: [{ fx: 'pickups/collect-burst', opts: { palette: GOLD } }] },
  grade3: { layers: [
    { fx: 'holy/sunburst', opts: { palette: PAL.volt }, speed: 1.2, cut: 1.0 },
    { fx: 'pickups/collect-burst', opts: { palette: GOLD }, t: 0.15 },
    { fx: 'pickups/power-star', opts: { palette: GOLD }, t: 0.25 },
  ] },
};
