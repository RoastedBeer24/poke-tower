// Effects of the town minigames (dig, Game Corner, scout, quiz), made with pixelfx like the forge's:
// `FX_SET=mini node tools/movefx/build.mjs` bakes them into client/public/minifx/fx, played by ui/miniFx.ts.
import { PAL } from './recipes.mjs';

const GOLD = ['#2a1404', '#5e3208', '#a8620e', '#e8a218', '#ffd23c', '#fff08a', '#fffbe0', '#ffffff'];
const STONE = ['#1c1814', '#3a322a', '#5e5246', '#8a7c6a', '#b4a690', '#d8ccb4'];
const SHINE = ['#203050', '#3c64a0', '#6aa0e0', '#a8d4ff', '#e0f2ff', '#ffffff'];
const BALL = ['#3a0a0a', '#8a1c1c', '#e0403a', '#ff8a7a', '#ffd8d0', '#ffffff'];
const LEAF = ['#0c2a10', '#1e5a22', '#3c9a3a', '#7ad860', '#c8f8a8', '#ffffff'];
const STEAM = ['#a8b4bc', '#c4ced4', '#dce4e8', '#eef3f5', '#ffffff'];
const SPRING = ['#4a90c8', '#6ab0e0', '#8accf6', '#b0e0fc', '#dcf4ff', '#ffffff'];
const DEEP = ['#2a1480', '#3c22a0', '#5a3cc0', '#7a5ce0', '#a890f8', '#d0c0ff', '#f0e8ff'];
const ROSE = ['#3a0a2c', '#7a1c5c', '#c83c94', '#ff7ac8', '#ffc0e8', '#ffffff'];
// achievement tiers (game/achievements.ts TIER_COLOR): plain, 동, 은, 금, 백금
const TIER = [
  ['#14161e', '#2c3040', '#4c5468', '#7a849c', '#a8b0c4', '#d4d8e4', '#f2f4f8', '#ffffff'],
  ['#1e0c04', '#46200a', '#7a3e14', '#b0642a', '#d88a48', '#f0b47a', '#ffe0c0', '#ffffff'],
  ['#14181e', '#30384a', '#58647a', '#8896ac', '#b8c4d4', '#dce4ee', '#f4f8fc', '#ffffff'],
  GOLD,
  ['#081820', '#103a4a', '#1e6a7e', '#38a4b8', '#8fe0f0', '#c4f4ff', '#f0fcff', '#ffffff'],
];
/** An achievement badge landing: rays behind it, a sparkle burst around it (gold and up: a second burst, 백금 confetti). */
const ach = (t) => ({ layers: [
  { fx: 'holy/sunburst', opts: { palette: TIER[t], rays: t >= 3 ? 12 : 8 }, speed: 1.3, cut: 1.5, scale: 0.9 + t * 0.08 },
  { fx: 'pickups/collect-burst', opts: { palette: TIER[t] }, t: 0.02, scale: 0.8 },
  ...(t >= 3 ? [{ fx: 'pickups/collect-burst', opts: { palette: TIER[t] }, t: 0.25, scale: 0.65 }] : []),
  ...(t >= 4 ? [{ fx: 'ui/confetti', only: 'color', noSmoke: true, clip: [37, 0, 162, 200], t: 0.1, speed: 1.4, scale: 0.6 }] : []),
] });
export const MINI = {
  // 발굴: a pick tap, a hammer blow, a blow on bedrock, a treasure dug out, the wall caving in
  dig_pick: { layers: [{ fx: 'spawn/poof', opts: { palette: STONE }, speed: 2, cut: 0.6, scale: 0.35 }] },
  dig_hammer: { layers: [
    { fx: 'spawn/poof', opts: { palette: STONE }, speed: 1.6, cut: 0.8, scale: 0.6 },
    { fx: 'impacts/hit-spark', opts: { palette: STONE }, speed: 1.4, scale: 0.7 },
  ] },
  dig_rock: { layers: [{ fx: 'impacts/hit-spark', opts: { palette: PAL.white }, speed: 1.4, scale: 0.6 }] },
  dig_find: { layers: [
    { fx: 'pickups/collect-burst', opts: { palette: GOLD } },
    { fx: 'pickups/power-star', opts: { palette: GOLD }, t: 0.1, speed: 1.6, scale: 0.8 },
  ] },
  dig_collapse: { layers: [
    { fx: 'spawn/poof', opts: { palette: STONE }, speed: 0.9, scale: 1.6 },
    { fx: 'spawn/poof', opts: { palette: STONE }, t: 0.15, speed: 0.8, scale: 1.2 },
  ] },
  // Game Corner and the quiz: a win, a big win, a loss
  win: { layers: [{ fx: 'pickups/collect-burst', opts: { palette: GOLD } }] },
  bigwin: { layers: [
    { fx: 'holy/sunburst', opts: { palette: PAL.volt }, speed: 1.2, cut: 1.0 },
    { fx: 'ui/confetti', only: 'color', noSmoke: true, clip: [37, 0, 162, 200], t: 0.05, speed: 1.5 },
    { fx: 'pickups/collect-burst', opts: { palette: GOLD }, t: 0.15 },
  ] },
  lose: { layers: [{ fx: 'spawn/poof', opts: { palette: PAL.dust }, speed: 1.4, cut: 0.8, scale: 0.6 }] },
  // 스카우트: signing, a shiny, a special individual
  sign: { layers: [{ fx: 'pickups/collect-burst', opts: { palette: PAL.white } }] },
  shiny: { layers: [
    { fx: 'pickups/power-star', opts: { palette: SHINE }, speed: 1.6 },
    { fx: 'pickups/collect-burst', opts: { palette: SHINE }, t: 0.1 },
  ] },
  special: { layers: [
    { fx: 'holy/sunburst', opts: { palette: PAL.volt }, speed: 1.2, cut: 1.0 },
    { fx: 'holy/holy-pillar', opts: { palette: GOLD }, t: 0.05, speed: 1.8, cut: 1.8 },
    { fx: 'pickups/power-star', opts: { palette: GOLD }, t: 0.3, speed: 1.6 },
  ] },
  // 낚시터 (Fishing.tsx): the bobber landing, the bite, bubbles in the bar, the catch (+ perfect), a snapped line, a treasure
  fish_cast: { layers: [{ fx: 'water/splash', opts: { palette: 'water', stone: false }, speed: 1.6, cut: 1.4, scale: 0.55 }] },
  fish_bite: { layers: [
    { fx: 'water/splash', opts: { palette: 'water', stone: false, seed: 5 }, speed: 1.8, cut: 1.3, scale: 0.8 },
    { fx: 'water/ripples', opts: { palette: 'water' }, solid: true, t: 0.05, speed: 1.4, cut: 1.4, scale: 0.9 },
  ] },
  fish_bubble: { layers: [{ fx: 'water/bubbles', opts: { palette: 'water' }, only: 'color', solid: true, clip: [30, 18, 76, 92], speed: 2.2, cut: 1.8, scale: 0.45 }] },
  fish_catch: { layers: [
    { fx: 'water/geyser', opts: { palette: 'water', height: 70 }, t: 0, speed: 3.2, cut: 3.2, scale: 0.75 },
    { fx: 'pickups/collect-burst', opts: { palette: SHINE }, t: 0.35, scale: 0.9 },
  ] },
  fish_perfect: { layers: [
    { fx: 'holy/sunburst', opts: { palette: GOLD, rays: 10 }, speed: 1.3, cut: 1.4 },
    { fx: 'pickups/power-star', opts: { palette: GOLD }, t: 0.1, speed: 1.6, scale: 0.8 },
  ] },
  fish_snap: { layers: [
    { fx: 'impacts/hit-spark', opts: { palette: PAL.white }, speed: 1.2, scale: 0.6 },
    { fx: 'water/splash', opts: { palette: 'water', stone: false, seed: 8 }, t: 0.05, speed: 2, cut: 1.2, scale: 0.5 },
  ] },
  fish_treasure: { layers: [
    { fx: 'pickups/collect-burst', opts: { palette: GOLD }, scale: 0.6 },
    { fx: 'pickups/power-star', opts: { palette: GOLD }, t: 0.05, speed: 1.8, scale: 0.5 },
  ] },
  // 야생 포획 (CatchGame.tsx): the ball opening on the Pokemon, a good throw's shine, a curveball's trail, the ball landing,
  // the catch, breaking out, a ball knocked away
  catch_open: { layers: [
    { fx: 'holy/sunburst', opts: { palette: PAL.white, rays: 12 }, speed: 2.2, cut: 1.3, scale: 0.75 },
    { fx: 'pickups/collect-burst', opts: { palette: BALL }, t: 0.03, speed: 1.4, scale: 0.8 },
  ] },
  catch_nice: { layers: [{ fx: 'pickups/collect-burst', opts: { palette: LEAF }, scale: 0.8 }] },
  catch_great: { layers: [
    { fx: 'pickups/collect-burst', opts: { palette: GOLD } },
    { fx: 'pickups/power-star', opts: { palette: GOLD }, t: 0.05, speed: 2, scale: 0.6 },
  ] },
  catch_excellent: { layers: [
    { fx: 'holy/sunburst', opts: { palette: ROSE, rays: 14 }, speed: 1.6, cut: 1.5, scale: 1.05 },
    { fx: 'pickups/collect-burst', opts: { palette: ROSE }, t: 0.05, scale: 1.2 },
    { fx: 'pickups/collect-burst', opts: { palette: GOLD }, t: 0.18, scale: 0.8 },
  ] },
  catch_trail: { layers: [{ fx: 'pickups/collect-burst', opts: { palette: GOLD }, speed: 2.6, scale: 0.22 }] },
  catch_land: { layers: [{ fx: 'spawn/poof', opts: { palette: PAL.dust }, speed: 2, cut: 0.8, scale: 0.4 }] },
  catch_star: { layers: [
    { fx: 'pickups/power-star', opts: { palette: GOLD }, speed: 1.6, scale: 0.7 },
    { fx: 'pickups/collect-burst', opts: { palette: GOLD }, t: 0.05, scale: 0.7 },
  ] },
  catch_out: { layers: [
    { fx: 'holy/sunburst', opts: { palette: PAL.white, rays: 8 }, speed: 2.4, cut: 1.2, scale: 0.6 },
    { fx: 'impacts/hit-spark', opts: { palette: BALL }, speed: 1.2, scale: 1 },
  ] },
  catch_knock: { layers: [
    { fx: 'impacts/hit-spark', opts: { palette: PAL.white }, speed: 1.1, scale: 1 },
    { fx: 'spawn/poof', opts: { palette: PAL.dust }, t: 0.03, speed: 2, cut: 0.7, scale: 0.35 },
  ] },
  // 농장 포켓몬의 일 (ui/home/farmWork.ts), one per type, on a tile of the farm (Town townFx)
  farm_water: { layers: [
    { fx: 'water/splash', opts: { palette: 'water', stone: false, seed: 3 }, speed: 1.6, cut: 1.4, scale: 0.55 },
    { fx: 'water/splash', opts: { palette: 'water', stone: false, seed: 9 }, t: 0.35, speed: 1.8, cut: 1.2, scale: 0.4 },
  ] },
  farm_leaf: { layers: [{ fx: 'nature/leaf-storm', opts: { palette: LEAF }, speed: 1.6, cut: 1.6, scale: 0.55 }] },
  farm_fire: { layers: [
    { fx: 'fire/spirit-flame', opts: { palette: ['#1a0a04', '#5e1c08', '#a83410', '#e8601a', '#ff9a2a', '#ffc850', '#fff0a0', '#ffffff'] }, speed: 1.4, cut: 1.5, scale: 0.55 },
    { fx: 'pickups/collect-burst', opts: { palette: PAL.sandsear }, t: 0.4, scale: 0.4 },
  ] },
  farm_spark: { layers: [
    { fx: 'lightning/zap-hit', opts: { palette: PAL.voltBolt }, speed: 1.2, cut: 0.55, scale: 0.6 },
    { fx: 'pickups/collect-burst', opts: { palette: PAL.volt }, t: 0.2, scale: 0.4 },
  ] },
  farm_frost: { layers: [{ fx: 'ice/snowflake-burst', speed: 1.4, cut: 1.6, scale: 0.55 }] },
  farm_punch: { layers: [
    { fx: 'impacts/hit-spark', opts: { palette: PAL.fighting }, speed: 1.2, scale: 0.7 },
    { fx: 'spawn/poof', opts: { palette: LEAF }, t: 0.05, speed: 1.6, cut: 0.8, scale: 0.4 },
  ] },
  farm_poison: { layers: [
    { fx: 'spawn/poof', opts: { palette: PAL.toxic }, speed: 1.2, cut: 1, scale: 0.35 },
    { fx: 'pickups/collect-burst', opts: { palette: PAL.toxic }, t: 0.2, scale: 0.55 },
  ] },
  farm_soil: { layers: [
    { fx: 'spawn/poof', opts: { palette: PAL.sandsear }, speed: 1.4, cut: 0.9, scale: 0.5 },
    { fx: 'spawn/poof', opts: { palette: PAL.dust }, t: 0.25, speed: 1.4, cut: 0.9, scale: 0.4 },
  ] },
  farm_feather: { layers: [{ fx: 'holy/feather-burst', opts: { palette: PAL.sky }, speed: 1.3, cut: 1.6, scale: 0.6 }] },
  farm_psy: { layers: [
    { fx: 'holy/sunburst', opts: { palette: PAL.psychic, rays: 10 }, speed: 1.4, cut: 1.4, scale: 0.45 },
    { fx: 'pickups/collect-burst', opts: { palette: PAL.psychic }, t: 0.3, scale: 0.55 },
  ] },
  farm_pollen: { layers: [
    { fx: 'pickups/collect-burst', opts: { palette: GOLD }, speed: 0.9, scale: 0.6 },
    { fx: 'pickups/collect-burst', opts: { palette: PAL.bug }, t: 0.25, speed: 0.9, scale: 0.45 },
  ] },
  farm_wisp: { layers: [{ fx: 'fire/spirit-flame', opts: { palette: PAL.ghost }, speed: 1.2, cut: 1.6, scale: 0.5 }] },
  farm_aura: { layers: [
    { fx: 'lightning/charge-up', opts: { palette: PAL.dragon }, speed: 1.4, cut: 1.5, scale: 0.55 },
    { fx: 'pickups/collect-burst', opts: { palette: PAL.dragon }, t: 0.6, scale: 0.55 },
  ] },
  farm_clang: { layers: [
    { fx: 'impacts/hit-spark', opts: { palette: PAL.white }, speed: 1.1, scale: 0.7 },
    { fx: 'impacts/hit-spark', opts: { palette: GOLD }, t: 0.45, speed: 1.1, scale: 0.55 },
  ] },
  farm_fairy: { layers: [
    { fx: 'pickups/power-star', opts: { palette: ROSE }, speed: 1.3, scale: 0.45 },
    { fx: 'pickups/collect-burst', opts: { palette: PAL.fairy }, t: 0.25, scale: 0.6 },
  ] },
  farm_heart: { layers: [{ foot: true, fx: 'pickups/heart-pickup', opts: { palette: ROSE }, speed: 1.3, cut: 1.5, scale: 0.6 }] },
  farm_chase: { layers: [
    { fx: 'impacts/hit-spark', opts: { palette: GOLD }, speed: 1.1, scale: 0.8 },
    { fx: 'spawn/poof', opts: { palette: PAL.dust }, t: 0.1, speed: 1.4, cut: 0.9, scale: 0.45 },
  ] },
  // 화산 온천 (ui/screens/useTownLife.ts)
  spa_ripple: { layers: [{ fx: 'water/ripples', opts: { palette: SPRING }, solid: true, speed: 1, cut: 1.9, scale: 0.8 }] },
  spa_heart: { layers: [
    { foot: true, fx: 'pickups/heart-pickup', opts: { palette: ROSE }, speed: 1.1, cut: 1.7, scale: 0.8 },
    { fx: 'pickups/collect-burst', opts: { palette: ROSE }, t: 0.35, scale: 0.7 },
  ] },
  // 해저 (ui/screens/useSeaLife.ts): bubbles from whoever dives, the light under a way up, a school, a jellyfish, the
  // swirl round still water between the currents, the splash of a dive
  sea_bubble: { layers: [{ fx: 'water/bubbles', opts: { palette: SPRING }, only: 'color', solid: true, clip: [30, 18, 76, 92], speed: 1.2, cut: 2.6, scale: 0.4 }] },
  sea_light: { layers: [{ fx: 'pickups/loot-beam', opts: { palette: SPRING }, only: 'light', loop: true, fps: 12, scale: 1 }] },
  sea_swirl: { layers: [{ fx: 'water/whirlpool', opts: { palette: DEEP }, loop: true, fps: 12, scale: 1 }] },
  sea_dive: { layers: [
    { fx: 'water/splash', opts: { palette: SPRING, stone: false }, speed: 1.2, scale: 0.8 },
    { fx: 'water/ripples', opts: { palette: SPRING }, solid: true, t: 0.15, speed: 1.2, cut: 1.8, scale: 0.8 },
  ] },
  // walking in shallow water (ui/screens/Town.tsx wadeFx), in the map's own pixels: stepping in, each step after that
  wade_in: { layers: [{ fx: 'water/wade', opts: { kind: 'spray', power: 1 } }, { fx: 'water/wade', opts: { kind: 'ring', power: 1 } }] },
  wade: { layers: [{ fx: 'water/wade', opts: { kind: 'spray', power: 0.3, seed: 11 }, cut: 0.5 }, { fx: 'water/wade', opts: { kind: 'ring', power: 0.75, seed: 9 } }] },
  // 포켓몬 카드 배틀 (ui/components/games/TcgBoard.tsx): an attack landing, by the move's type; a PP put on
  tcg_G: { layers: [{ fx: 'nature/leaf-storm', speed: 2.2, t: 0.02, skip: 0.5, cut: 0.9, scale: 0.8 }, { fx: 'impacts/hit-spark', opts: { palette: LEAF }, speed: 1.2, scale: 0.8 }] },
  tcg_R: { layers: [{ fx: 'explosions/small-explosion', noSmoke: true, speed: 1.6, cut: 0.9, scale: 0.55 }] },
  tcg_W: { layers: [{ fx: 'water/splash', opts: { palette: SPRING, stone: false }, speed: 1.5, scale: 0.9 }, { fx: 'impacts/hit-spark', opts: { palette: SPRING }, speed: 1.2, scale: 0.7 }] },
  tcg_L: { layers: [{ fx: 'lightning/zap-hit', speed: 1.1, scale: 1 }] },
  tcg_P: { layers: [{ fx: 'arcane/mana-burst', speed: 1.7, cut: 0.9, scale: 0.75 }] },
  tcg_F: { layers: [{ fx: 'explosions/dirt-explosion', noSmoke: true, speed: 1.7, cut: 0.9, scale: 0.6 }, { fx: 'impacts/hit-spark', opts: { palette: STONE }, speed: 1.2, scale: 0.8 }] },
  tcg_D: { layers: [{ fx: 'shadow/dark-explosion', noSmoke: true, speed: 2, cut: 0.95, scale: 0.55 }] },
  tcg_M: { layers: [{ fx: 'impacts/parry', opts: { palette: SHINE }, speed: 1.1, scale: 1 }] },
  tcg_N: { layers: [{ fx: 'impacts/crit-hit', opts: { palette: GOLD }, speed: 1.2, scale: 0.9 }, { fx: 'pickups/collect-burst', opts: { palette: DEEP }, t: 0.05, scale: 0.8 }] },
  tcg_C: { layers: [{ fx: 'impacts/hit-spark', opts: { palette: STEAM }, speed: 1.1, scale: 1 }] },
  tcg_I: { layers: [{ fx: 'ice/snowflake-burst', speed: 1.9, cut: 0.95, scale: 0.8 }] },
  tcg_S: { layers: [{ fx: 'arcane/mana-burst', opts: { palette: ['#1c0a2a', '#4a1c5e', '#8a3aa0', '#c06ad0', '#e0a8f0', '#ffffff'] }, speed: 1.7, cut: 0.9, scale: 0.75 }] },
  tcg_V: { layers: [{ fx: 'holy/feather-burst', opts: { palette: STEAM }, noSmoke: true, speed: 2, cut: 0.95, scale: 0.7 }, { fx: 'impacts/hit-spark', opts: { palette: SHINE }, speed: 1.2, scale: 0.8 }] },
  tcg_Y: { layers: [{ fx: 'arcane/mana-burst', opts: { palette: ROSE }, speed: 1.7, cut: 0.9, scale: 0.75 }] },
  tcg_en: { layers: [{ fx: 'pickups/collect-burst', opts: { palette: SHINE }, speed: 1.2, scale: 0.7 }] },
  // 업적 달성 (ui/AchieveFx.tsx): one per tier, 0 = a single (untiered) achievement
  ach_0: ach(0), ach_1: ach(1), ach_2: ach(2), ach_3: ach(3), ach_4: ach(4),
};
