// This game's own ball stickers (볼 꾸미기): what each one lets out when the ball opens. `FX_SET=seal node tools/movefx/build.mjs` bakes them
// into client/public/sealfx/fx, played by client/src/ui/sealFx.ts. The Platinum stickers use the original particle settings instead
// (tools/ballseals.py). Each effect plays AT its sticker's place, so they stay small and short.
import { PAL } from './recipes.mjs';
const GOLD = ['#2a1404', '#5e3208', '#a8620e', '#e8a218', '#ffd23c', '#fff08a', '#fffbe0', '#ffffff'];
const LEAF = ['#0c2a10', '#1e5a22', '#3c9a3a', '#7ad860', '#c8f8a8', '#ffffff'];
const FIRE = ['#1a0a04', '#5e1c08', '#a83410', '#e8601a', '#ff9a2a', '#ffc850', '#fff0a0', '#ffffff'];
const ROSE = ['#3a0a2c', '#7a1c5c', '#c83c94', '#ff7ac8', '#ffc0e8', '#ffffff'];
const ROCK = ['#1c1814', '#3a322a', '#5e5246', '#8a7c6a', '#b4a690', '#d8ccb4'];
const DARK = ['#08080c', '#16141e', '#2a2436', '#443a58', '#6a5a86', '#9a86b8', '#cabce0'];
const burst = (palette, t = 0, scale = 0.6) => ({ fx: 'pickups/collect-burst', opts: { palette }, t, scale });
export const SEAL = {
  t_normal: { layers: [burst(PAL.white, 0, 0.7), burst(PAL.white, 0.2, 0.5)] },
  t_fighting: { layers: [{ fx: 'impacts/crit-hit', opts: { palette: PAL.fighting }, speed: 1.2, cut: 0.9, scale: 0.6 }] },
  t_flying: { layers: [{ fx: 'holy/feather-burst', opts: { palette: PAL.sky }, speed: 1.3, cut: 1.7, scale: 0.65 }] },
  t_poison: { layers: [{ fx: 'spawn/poof', opts: { palette: PAL.toxic }, speed: 1.1, cut: 1.1, scale: 0.45 }, burst(PAL.toxic, 0.15)] },
  t_ground: { layers: [{ fx: 'spawn/poof', opts: { palette: PAL.sandsear }, speed: 1.2, cut: 1, scale: 0.6 }, { fx: 'impacts/hit-spark', opts: { palette: PAL.sandsear }, t: 0.05, scale: 0.6 }] },
  t_rock: { layers: [{ fx: 'spawn/poof', opts: { palette: ROCK }, speed: 1.3, cut: 1, scale: 0.5 }, { fx: 'impacts/hit-spark', opts: { palette: ROCK }, t: 0, speed: 0.9, scale: 0.8 }] },
  t_bug: { layers: [burst(PAL.bug, 0, 0.7), burst(GOLD, 0.25, 0.45)] },
  t_ghost: { layers: [{ fx: 'fire/spirit-flame', opts: { palette: PAL.ghost }, speed: 1.2, cut: 1.7, scale: 0.6 }] },
  t_steel: { layers: [{ fx: 'impacts/hit-spark', opts: { palette: PAL.white }, speed: 1, scale: 0.8 }, { fx: 'pickups/power-star', opts: { palette: PAL.white }, t: 0.2, speed: 1.6, scale: 0.45 }] },
  t_fire: { layers: [{ fx: 'fire/spirit-flame', opts: { palette: FIRE }, speed: 1.3, cut: 1.7, scale: 0.65 }, burst(FIRE, 0.1, 0.5)] },
  t_water: { layers: [{ fx: 'water/splash', opts: { palette: 'water', stone: false, seed: 3 }, speed: 1.3, cut: 1.5, scale: 0.6 }] },
  t_grass: { layers: [{ fx: 'nature/leaf-storm', opts: { palette: LEAF }, speed: 1.6, cut: 1.8, scale: 0.6 }] },
  t_electric: { layers: [{ fx: 'lightning/zap-hit', opts: { palette: PAL.voltBolt }, speed: 1, cut: 0.7, scale: 0.75 }, burst(PAL.volt, 0.15, 0.5)] },
  t_psychic: { layers: [{ fx: 'holy/sunburst', opts: { palette: PAL.psychic, rays: 10 }, speed: 1.3, cut: 1.4, scale: 0.5 }, burst(PAL.psychic, 0.2)] },
  t_ice: { layers: [{ fx: 'ice/snowflake-burst', speed: 1.3, cut: 1.7, scale: 0.6 }] },
  t_dragon: { layers: [{ fx: 'lightning/charge-up', opts: { palette: PAL.dragon }, speed: 1.5, cut: 1.5, scale: 0.6 }, burst(PAL.dragon, 0.5)] },
  t_dark: { layers: [{ fx: 'shadow/shadow-flames', opts: { palette: DARK }, speed: 1.4, cut: 1.7, scale: 0.55 }] },
  t_fairy: { layers: [{ fx: 'pickups/heart-pickup', opts: { palette: ROSE }, speed: 1.3, cut: 1.4, scale: 0.55 }, burst(PAL.fairy, 0.2)] },
  // special ones: a shooting star, whirling snow, an aurora, falling petals, a curse, the moon's eclipse, a firework, a whirlpool
  x_comet: { layers: [{ fx: 'arcane/star-fall', speed: 1.5, cut: 2.2, scale: 0.6 }] },
  x_snow: { layers: [{ fx: 'ice/blizzard-vortex', speed: 1.6, cut: 2.2, scale: 0.6 }] },
  x_aurora: { layers: [{ fx: 'holy/sunburst', opts: { palette: PAL.prism, rays: 14 }, speed: 1, cut: 1.7, scale: 0.8 }, burst(PAL.prism, 0.2, 0.8)] },
  x_petal: { layers: [{ fx: 'nature/leaf-storm', opts: { palette: ROSE, leaves: ['#7a1c4c', '#e0609c', '#ff9ac8', '#ffe0f0', '#8a2c5c', '#f080b0', '#ffb8d8', '#fff0f8', '#a03c6c', '#f898c0', '#ffc8e0', '#ffffff'] }, speed: 1.2, cut: 2, scale: 0.75 }] },
  x_curse: { layers: [{ fx: 'shadow/hex-sigil', speed: 1.4, cut: 2, scale: 0.6 }] },
  x_moon: { layers: [{ fx: 'shadow/eclipse', speed: 1.6, cut: 2.2, scale: 0.42 }] },
  x_firework: { layers: [{ fx: 'explosions/firework-burst', speed: 1.2, cut: 1.9, scale: 0.6 }] },
  x_whirl: { layers: [{ fx: 'water/whirlpool', speed: 1.8, cut: 2, scale: 0.6 }] },
};
