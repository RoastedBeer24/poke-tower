// Move effects made with pixelfx (https://github.com/patch-gg/pixelfx, MIT): which effects each move plays, where and when.
// `node tools/movefx/build.mjs` bakes them into client/public/movefx (sheets + index.json); `ui/battleAnim.ts` plays them.
//
// A move: { layers, dash?, shake? }
//   dash: the user lunges at the target (a contact move); shake: seconds after the start when the target shakes.
// A layer: { fx, opts, at, t, speed, cut, scale, dir, dx, dy }
//   fx: a pixelfx effect id; opts: its options (a palette may be a pixelfx ramp name: 'ice', 'metal'...);
//   at: 'user' | 'target' | 'travel' (flies user -> target) | 'center' (between the two, for field effects);
//   aim: a directional effect turns to point at the target (breath, jets), kept upright;
//   anchor: 'center' (default) or 'feet' (the effect's ground line under the Pokemon); t: start (s); speed: playback rate;
//   cut: seconds of the effect to keep (faded out at the end); scale: size (1 = one pixelfx pixel per arena pixel of
//   PokeRogue's 320x180 screen); dir: the effect faces the target (mirrored when the target is to the left);
//   dx, dy: offset in those pixels (dx toward the target); flip: upside down (the lower jaw of a bite).

export const PAL = {
  volt: ['#24160a', '#5e3a0c', '#a8680f', '#e8a218', '#ffd23c', '#fff08a', '#ffffff'],
  voltBolt: ['#24160a', '#5e3a0c', '#a8680f', '#e8a218', '#ffd23c', '#fff08a', '#fffbe0', '#ffffff'],
  crimson: ['#1a0408', '#4a0a14', '#8c1020', '#c81a2a', '#f0303a', '#ff6a5a', '#ffb09a', '#fff0e6', '#ffffff'],
  sparksVolt: ['#fffbe0', '#fff08a', '#ffd23c', '#e8a218'],
  bug: ['#0c1a06', '#1f3a0c', '#3e6a14', '#6a9a1e', '#9ccc2a', '#d0f05a', '#f4ffb0', '#ffffff'],
  psychic: ['#1a0616', '#4a0e3a', '#8a1a6a', '#c8309a', '#f060c0', '#ff9ee0', '#ffd8f2', '#ffffff'],
  fighting: ['#1a0a06', '#4a1a0c', '#8a3414', '#c85a1e', '#f08a2a', '#ffc070', '#fff0d0', '#ffffff'],
  sky: ['#0a1426', '#18305a', '#2c5a96', '#5a8ccc', '#94c0ec', '#cce6ff', '#f0f8ff', '#ffffff'],
  fairy: ['#1e0a1a', '#4a1640', '#8a2e72', '#d05aa8', '#f590cc', '#ffc4e4', '#fff0f8', '#ffffff'],
  toxic: ['#14061a', '#3a0c4a', '#6a1a7a', '#9a2ea0', '#c84ac0', '#e888d8', '#ffc8f0', '#ffffff'],
  ghost: ['#08060e', '#160e26', '#2a1648', '#44206e', '#6a30a0', '#9a58d0', '#c896f0', '#f0dcff'],
  sparksIce: ['#ffffff', '#d8f4ff', '#9bdcff', '#58b4ec'],
  sparksMetal: ['#ffffff', '#d0d8e6', '#9aa6ba', '#6e7a90'],
  sparksGreen: ['#ffffff', '#f4ffb0', '#d0f05a', '#9ccc2a'],
  sparksPink: ['#ffffff', '#ffd8f2', '#ff9ee0', '#f060c0'],
  prism: ['#140a2a', '#2a1a5a', '#3a4ab0', '#38a0d8', '#5ae0c8', '#f0e060', '#ff9ad0', '#ffffff'],
  sparksPrism: ['#ffffff', '#ff9ad0', '#5ae0c8', '#f0e060'],
  zygarde: ['#061408', '#0c2e12', '#14501c', '#1e8a2a', '#3ccc3a', '#9af060', '#e0ffc0', '#ffffff'],
  dust: ['#1a120a', '#3a2a18', '#5e4a2e', '#8a7048', '#b49a6a', '#d8c49a', '#f4ead0', '#ffffff'],
  syrup: ['#1a0604', '#3e0e08', '#6e1c10', '#a8341a', '#d8602a', '#f09a4a', '#ffd49a', '#fff4e0'],
  dragon: ['#0a0620', '#181050', '#2a1e8a', '#4a3ac8', '#7a6af0', '#b0a6ff', '#e2dcff', '#ffffff'],
  sandsear: ['#1a0a04', '#4a1e08', '#8a3a0e', '#c86418', '#e89a3a', '#f4c878', '#fff0c8', '#ffffff'],
  white: ['#1a1a22', '#3a3a48', '#6a6a7a', '#9a9aaa', '#c4c4d0', '#e4e4ec', '#f6f6fa', '#ffffff'],
};

export const MOVES = {
  // 일섬: an unseen electric dash, a crossing cut and a jolt
  itsen: {
    dash: true, shake: 0.12,
    layers: [
      { fx: 'melee/double-slash', opts: { palette: PAL.volt, sparks: PAL.sparksVolt }, at: 'target', t: 0.05, dir: true, dx: -30, dy: 26, speed: 1.2, scale: 1.3 },
      { fx: 'lightning/zap-hit', opts: { palette: PAL.voltBolt }, at: 'target', t: 0.15, dir: true, cut: 0.7 },
    ],
  },
  // 홍련의불꽃: a ring of crimson fire round the target, then a pillar of it
  crimsonlotus: {
    shake: 0.45,
    layers: [
      { fx: 'fire/fire-ring', opts: { palette: PAL.crimson, reach: 70 }, at: 'target', anchor: 'feet', t: 0, speed: 1.8, cut: 2.6 },
      { fx: 'fire/flame-pillar', opts: { palette: PAL.crimson, height: 84 }, at: 'target', anchor: 'feet', t: 0.25, speed: 1.8, cut: 3.2 },
    ],
  },
  // 타임리콜: a clock face over the user, its hands running back, then it breaks into light
  timerecall: {
    layers: [
      { fx: 'arcane/time-stop', at: 'user', t: 0, speed: 1.7, dy: 50, scale: 1.2 },
    ],
  },
  // 썬더애로: a bolt of lightning shot like an arrow, sparks where it lands
  thunderarrow: {
    shake: 0.32,
    layers: [
      { fx: 'projectiles/laser-bolt', opts: { palette: PAL.voltBolt, length: 34 }, at: 'travel', t: 0, cut: 0.32, dir: true, scale: 1.4 },
      { fx: 'impacts/hit-spark', opts: { palette: PAL.volt }, at: 'target', t: 0.3, dir: true, dx: -20, dy: 10, scale: 1.5 },
    ],
  },

  // 벌레의발악: a lunge and three raking cuts
  bugsstruggle: {
    dash: true, shake: 0.12,
    layers: [
      { fx: 'melee/claw-swipe', opts: { palette: PAL.bug, sparks: PAL.sparksGreen }, at: 'target', t: 0.05, dir: true, dx: -24, dy: 30, scale: 1.2, speed: 1.3 },
      { fx: 'impacts/hit-spark', opts: { palette: PAL.bug }, at: 'target', t: 0.15, dir: true, dx: -18, dy: 10, scale: 1.3 },
    ],
  },
  // 천둥의울림: a roar of thunder round the user, bolts crashing on the foe
  thunderreverb: {
    shake: 0.35,
    layers: [
      { fx: 'lightning/thunderclap', opts: { palette: PAL.voltBolt }, at: 'user', anchor: 'feet', t: 0, speed: 1.4, cut: 0.7 },
      { fx: 'lightning/zap-hit', opts: { palette: PAL.voltBolt }, at: 'target', t: 0.3, dir: true, cut: 0.7, scale: 1.2 },
    ],
  },
  // 정화의물방울: a clear bubble floats over and bursts on the foe
  purifybubble: {
    shake: 0.55,
    layers: [
      { fx: 'water/water-orb', opts: { palette: 'water', radius: 12 }, at: 'travel', t: 0, dy: 50, cut: 0.55 },
      { fx: 'water/splash', opts: { palette: 'water', stone: false }, at: 'target', anchor: 'center', t: 0.5, dy: 30, speed: 1.6, cut: 1.3 },
    ],
  },
  // 파도가르기: a cut made of water, then the wave breaks
  waveslice: {
    shake: 0.15,
    layers: [
      { fx: 'melee/sword-slash', opts: { palette: 'water', sparks: PAL.sparksIce }, at: 'target', t: 0.05, dir: true, dx: -30, dy: 30, scale: 1.4 },
      { fx: 'water/splash', opts: { palette: 'water', stone: false }, at: 'target', t: 0.15, dy: 34, speed: 1.6, cut: 1.2 },
    ],
  },
  // 통찰의일격: the user reads the foe, then a psychic burst on it
  insightstrike: {
    shake: 0.3,
    layers: [
      { fx: 'arcane/mana-burst', opts: { palette: PAL.psychic }, at: 'target', t: 0, dy: 34, speed: 1.5, cut: 1.4 },
    ],
  },
  // 에어로턴: a hit and away
  aeroturn: {
    dash: true, shake: 0.12,
    layers: [
      { fx: 'melee/uppercut', opts: { palette: PAL.fighting }, at: 'target', t: 0.05, dir: true, dx: -20, dy: 40, scale: 1.2, speed: 1.2 },
      { fx: 'impacts/blunt-hit', opts: { palette: PAL.fighting }, at: 'target', t: 0.12, dir: true, dx: -10, dy: 20, scale: 1.2 },
    ],
  },
  // 서리광격: wrapped in cold, it lashes out wildly: frost claws from every side, then a burst of frost shards
  frostfrenzy: {
    dash: true, shake: 0.1,
    layers: [
      { fx: 'ice/frost-nova', opts: { palette: 'ice' }, at: 'user', anchor: 'feet', t: 0, speed: 2, cut: 0.6, scale: 0.8 },
      { fx: 'melee/claw-swipe', opts: { palette: 'ice', sparks: PAL.sparksIce }, at: 'target', t: 0.08, dir: true, dx: -26, dy: 18, scale: 1.1, speed: 1.6 },
      { fx: 'melee/claw-swipe', opts: { palette: 'ice', sparks: PAL.sparksIce }, at: 'target', t: 0.16, dx: -18, dy: 34, scale: 1.0, speed: 1.6 },
      { fx: 'melee/double-slash', opts: { palette: 'ice', sparks: PAL.sparksIce }, at: 'target', t: 0.26, dir: true, dx: -16, dy: 26, scale: 1.1, speed: 1.6 },
      { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'target', t: 0.36, dy: 47, speed: 2.2, cut: 2.2, scale: 0.9 },
    ],
  },
  // 퀸즈힐 (달코퀸 포모나): a jewelled heel kick that always crits, with a flash of gems
  // 결전대비: a sand whirl and ghostly flames rise around the user, then a golden burst (Anubis braces for the last battle)
  finalstand: {
    shake: 0.3,
    layers: [
      { fx: 'nature/tornado', opts: { palette: PAL.dust }, at: 'user', anchor: 'feet', t: 0, cut: 0.9, scale: 0.9 },
      { fx: 'shadow/shadow-flames', opts: { palette: PAL.ghost }, at: 'user', anchor: 'feet', t: 0.25, speed: 1.4, cut: 1.1 },
      { fx: 'holy/sunburst', opts: { palette: PAL.volt }, at: 'user', t: 0.6, speed: 1.6, cut: 0.6, scale: 0.8 },
    ],
  },
  queensheels: {
    dash: true, shake: 0.1,
    layers: [
      { fx: 'impacts/blunt-hit', opts: { palette: PAL.fairy, dust: '#ffe6f4', clod: '#f5c9e2' }, at: 'target', t: 0.04, dir: true, dx: -8, dy: 14, scale: 1.2, speed: 1.4 },
      { fx: 'impacts/crit-hit', opts: { palette: PAL.fairy }, at: 'target', t: 0.1, dir: true, dy: 24, scale: 1.0 },
      { fx: 'pickups/crystal-shard', opts: { palette: PAL.fairy }, at: 'target', t: 0.16, dx: 14, dy: 12, speed: 1.6, cut: 0.9, scale: 0.9 },
      { fx: 'holy/sunburst', opts: { palette: PAL.fairy }, at: 'target', t: 0.2, speed: 1.6, cut: 0.6, scale: 0.7 },
    ],
  },
  // 차가운울음: a freezing howl blown at the foes
  freezegrowl: {
    shake: 0.4,
    layers: [
      { fx: 'ice/frost-breath', opts: { palette: 'ice' }, at: 'user', t: 0, aim: true, dx: 10, cut: 0.9, scale: 1.2 },
      { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'target', t: 0.35, dy: 47, speed: 2, cut: 2.4 },
    ],
  },
  // 괴상한등불: an eerie lamp-flame hangs over the foe
  strangelamp: {
    layers: [
      { fx: 'fire/spirit-flame', at: 'target', t: 0, dy: 10, cut: 1.4, scale: 1.2 },
    ],
  },
  // 빙설의춤: a snow whirl round the user, snowflakes bursting on the foe
  icedance: {
    shake: 0.55,
    layers: [
      { fx: 'ice/blizzard-vortex', opts: { palette: 'ice' }, at: 'user', anchor: 'feet', t: 0, cut: 0.8 },
      { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'target', t: 0.5, dy: 47, speed: 2, cut: 2.4 },
    ],
  },
  // 제트윙: an all-out charge and a green blast
  jetwing: {
    dash: true, shake: 0.12,
    layers: [
      { fx: 'impacts/crit-hit', opts: { palette: PAL.bug }, at: 'target', t: 0.08, dir: true, dy: 24, scale: 1.1 },
      { fx: 'explosions/plasma-explosion', opts: { palette: PAL.bug, accent: PAL.sparksGreen }, at: 'target', t: 0.12, dy: 2, scale: 0.8, speed: 1.3 },
    ],
  },
  // 왕의검: a golden overhead cleave
  kingsword: {
    shake: 0.25,
    layers: [
      { fx: 'melee/heavy-cleave', opts: { palette: 'gold' }, at: 'target', t: 0, dir: true, dx: -40, dy: 40, speed: 1.6, cut: 0.6 },
      { fx: 'impacts/hit-spark', opts: { palette: 'gold' }, at: 'target', t: 0.3, dir: true, dx: -10, dy: 10, scale: 1.4 },
    ],
  },
  // 섬광탄: a ball of light thrown at the foe that bursts in a flash
  flashbang: {
    layers: [
      { fx: 'projectiles/plasma-shot', opts: { palette: PAL.voltBolt }, at: 'travel', t: 0, dir: true, cut: 0.4 },
      { fx: 'explosions/plasma-explosion', opts: { palette: 'holy', accent: PAL.sparksVolt }, at: 'target', t: 0.38, dy: 2, scale: 0.9, speed: 1.3 },
    ],
  },
  // 스톰다이브: wrapped in a storm, it dives onto the foe
  stormdive: {
    dash: true, shake: 0.15,
    layers: [
      { fx: 'nature/tornado', opts: { palette: PAL.sky }, at: 'target', anchor: 'feet', t: 0, cut: 0.8, scale: 0.9 },
      { fx: 'impacts/blunt-hit', opts: { palette: PAL.sky }, at: 'target', t: 0.15, dir: true, dy: 20, scale: 1.3 },
    ],
  },
  // 은밀비행: silent cuts from every side
  stealthflying: {
    dash: true, shake: 0.1,
    layers: [
      { fx: 'melee/dagger-flurry', opts: { palette: PAL.sky }, at: 'target', t: 0.05, dir: true, dx: -30, dy: 30, scale: 1.2 },
    ],
  },
  // 사이코점프: a psychic burst, and away
  psychojump: {
    shake: 0.3,
    layers: [
      { fx: 'arcane/mana-burst', opts: { palette: PAL.psychic }, at: 'target', t: 0, dy: 34, speed: 1.7, cut: 1.2, scale: 0.9 },
      { fx: 'arcane/blink-in', opts: { palette: PAL.psychic }, at: 'user', t: 0.4, dy: 30, speed: 1.4 },
    ],
  },
  // 큐어레인: a stream of water, then drops falling
  curerain: {
    shake: 0.4,
    layers: [
      { fx: 'water/water-jet', opts: { palette: 'water' }, at: 'user', t: 0, aim: true, dx: 10, cut: 0.6, scale: 1.1 },
      { fx: 'water/splash', opts: { palette: 'water', stone: false }, at: 'target', t: 0.35, dy: 34, speed: 1.6, cut: 1.2 },
    ],
  },
  // 사이코아웃: a high-pitched pulse on the foes
  psychout: {
    shake: 0.3,
    layers: [
      { fx: 'scifi/emp-blast', noSmoke: true, opts: { palette: PAL.psychic }, at: 'target', t: 0, dy: 40, speed: 2, cut: 2.6 },
    ],
  },
  // 밤의장막: an eclipse darkens the field
  nightveil: {
    layers: [
      { fx: 'shadow/hex-sigil', opts: { palette: 'shadow' }, at: 'user', anchor: 'feet', t: 0, cut: 1.4, scale: 1.3 },
      { fx: 'shadow/shadow-tendrils', opts: { palette: 'shadow' }, at: 'target', anchor: 'feet', t: 0.35, cut: 1.2 },
    ],
  },
  // 신록의폭풍: a whirlwind full of leaves on the foe
  verdantstorm: {
    shake: 0.3,
    layers: [
      { fx: 'nature/tornado', opts: { palette: 'leaf' }, at: 'target', anchor: 'feet', t: 0, cut: 1.2 },
      { fx: 'nature/leaf-storm', opts: { palette: 'leaf' }, at: 'target', anchor: 'feet', t: 0.1, cut: 1.1, scale: 1.3 },
    ],
  },
  // 폴라스피어: a spear of ice hurled at the foe, frost bursting
  polarspear: {
    shake: 0.35,
    layers: [
      { fx: 'ice/ice-lance', opts: { palette: 'ice' }, at: 'travel', t: 0, dir: true, cut: 0.35, scale: 1.3 },
      { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'target', t: 0.33, dy: 47, speed: 2, cut: 2.4 },
    ],
  },
  // 미스틱리턴: a dazzling pink sunburst in the foe's eyes
  mysticreturn: {
    shake: 0.3,
    layers: [
      { fx: 'holy/sunburst', opts: { palette: PAL.fairy }, at: 'target', t: 0, cut: 0.9, scale: 1.1 },
      { fx: 'arcane/blink-in', opts: { palette: PAL.fairy }, at: 'user', t: 0.5, dy: 30, speed: 1.4 },
    ],
  },
  // 관통드릴: a piercing, spinning thrust
  piercedrill: {
    dash: true, shake: 0.12,
    layers: [
      { fx: 'melee/thrust', opts: { palette: 'metal', sparks: PAL.sparksMetal }, at: 'target', t: 0.05, dir: true, dx: -60, dy: 20, scale: 1.1 },
      { fx: 'impacts/hit-spark', opts: { palette: 'metal' }, at: 'target', t: 0.12, dir: true, dx: -10, dy: 10, scale: 1.4 },
    ],
  },
  // 서든이터: steel fangs, and the stolen strength flows back
  suddeneater: {
    dash: true, shake: 0.12,
    layers: [
      { fx: 'melee/claw-swipe', opts: { palette: 'metal', sparks: PAL.sparksMetal }, at: 'target', t: 0.05, dir: true, dx: -24, dy: 30, scale: 1.2, speed: 1.3 },
      { fx: 'holy/heal-aoe', under: true, opts: { palette: 'heal' }, at: 'user', anchor: 'feet', t: 0.5, speed: 1.8, scale: 0.6 },
    ],
  },
  // 드래곤팽: two rows of dragon teeth close from above and below, then the jaws snap in a burst of dragon light
  dragonchomp: {
    dash: true, shake: 0.2,
    layers: [
      { fx: 'melee/claw-swipe', opts: { palette: PAL.dragon, sparks: PAL.sparksIce }, at: 'target', t: 0.02, dir: true, dx: -40, dy: 22, scale: 1.3, speed: 1.1 },
      { fx: 'melee/claw-swipe', opts: { palette: PAL.dragon, sparks: PAL.sparksIce }, at: 'target', t: 0.05, dir: true, dx: -40, dy: -22, scale: 1.3, speed: 1.1, flip: true },
      { fx: 'impacts/crit-hit', opts: { palette: PAL.dragon }, at: 'target', t: 0.2, dir: true, dy: 22, scale: 0.9 },
    ],
  },
  // 서리의검: a frosted blade
  frostsword: {
    shake: 0.15,
    layers: [
      { fx: 'melee/sword-slash', opts: { palette: 'ice', sparks: PAL.sparksIce }, at: 'target', t: 0.05, dir: true, dx: -30, dy: 30, scale: 1.4 },
      { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'target', t: 0.2, dy: 47, speed: 2.2, cut: 2.2, scale: 0.8 },
    ],
  },
  // 공포가스: a creeping ghostly fog with shadow fire in it
  terrorgas: {
    layers: [
      { fx: 'nature/poison-cloud', opts: { palette: PAL.ghost }, at: 'target', anchor: 'feet', t: 0, cut: 1.5 },
      { fx: 'shadow/shadow-flames', opts: { palette: 'shadow' }, at: 'target', anchor: 'feet', t: 0.2, cut: 1.1 },
    ],
  },
  // 기습수리검: a whirling throwing star
  throwshuriken: {
    shake: 0.3,
    layers: [
      { fx: 'projectiles/energy-disc', opts: { palette: 'metal' }, at: 'travel', t: 0, dir: true, cut: 0.3 },
      { fx: 'impacts/hit-spark', opts: { palette: 'metal' }, at: 'target', t: 0.28, dir: true, dx: -16, dy: 10, scale: 1.3 },
    ],
  },
  // 고열맹독: a jet of burning venom
  hottoxic: {
    shake: 0.4,
    layers: [
      { fx: 'fire/flamethrower', opts: { palette: PAL.toxic }, at: 'user', t: 0, aim: true, dx: 10, cut: 0.8, scale: 1.1 },
      { fx: 'nature/acid-splash', opts: { palette: PAL.toxic }, at: 'target', t: 0.35, dy: 30, speed: 1.8, cut: 1.6 },
    ],
  },
  // 포레스트랩: roots and thorns burst up round the foe
  forestrap: {
    shake: 0.3,
    layers: [
      { fx: 'nature/thorns', opts: { palette: 'leaf' }, at: 'target', anchor: 'feet', t: 0, speed: 1.6, cut: 1.6 },
      { fx: 'nature/root-snare', opts: { palette: 'wood' }, at: 'target', anchor: 'feet', t: 0.2, speed: 1.3, cut: 1.6 },
    ],
  },
  // 잡아뜯기: a tearing grab
  ripoff: {
    dash: true, shake: 0.12,
    layers: [
      { fx: 'melee/claw-swipe', opts: { palette: 'metal', sparks: PAL.sparksMetal }, at: 'target', t: 0.05, dir: true, dx: -24, dy: 30, scale: 1.3, speed: 1.2 },
      { fx: 'impacts/crit-hit', opts: { palette: 'metal' }, at: 'target', t: 0.15, dir: true, dy: 24, scale: 0.9 },
    ],
  },
  // 스텔스틸: shards of steel rain down round the foes
  stealsteel: {
    layers: [
      { fx: 'arcane/star-fall', opts: { palette: 'metal' }, at: 'target', anchor: 'feet', t: 0, speed: 1.4, cut: 1.7 },
    ],
  },
  // 매지컬멜로디: a glowing circle of runes rises round the user
  magicalmelody: {
    layers: [
      { fx: 'arcane/magic-circle-cast', under: true, opts: { palette: PAL.fairy }, at: 'user', anchor: 'feet', t: 0, speed: 2, cut: 3.4, scale: 0.9 },
    ],
  },

  // ---- The owner's earlier own moves (game/battle/custom.ts) and moves PokeRogue has no animation for ----
  // 유성연타: a rain of falling stars and three quick punches
  meteorbarrage: {
    dash: true, shake: 0.1,
    layers: [
      { fx: 'arcane/star-fall', opts: { palette: PAL.sky }, at: 'target', anchor: 'feet', t: 0, speed: 1.8, cut: 1.3 },
      { fx: 'impacts/blunt-hit', opts: { palette: PAL.sky }, at: 'target', t: 0.08, dir: true, dx: -14, dy: 14, scale: 1.1 },
      { fx: 'impacts/blunt-hit', opts: { palette: PAL.sky }, at: 'target', t: 0.26, dir: true, dx: -4, dy: -6, scale: 1.1 },
      { fx: 'impacts/crit-hit', opts: { palette: PAL.sky }, at: 'target', t: 0.44, dir: true, dy: 22, scale: 0.9 },
    ],
  },
  // 러브웨이브: a wave breaks on the foe and a heart beats over it
  lovewave: {
    shake: 0.35,
    layers: [
      { fx: 'water/wave-crash', opts: { palette: 'water' }, at: 'target', anchor: 'feet', t: 0, dir: true, dx: -30, speed: 2, cut: 2.6, scale: 1.3 },
      { fx: 'pickups/heart-pickup', opts: { palette: PAL.fairy }, at: 'target', t: 0.7, dy: -34, cut: 1.2, scale: 1.5 },
    ],
  },
  // 곡예춤: a water whirl swirls round the dancer
  acrobaticdance: {
    layers: [
      { fx: 'water/whirlpool', under: true, solid: true, opts: { palette: 'water' }, at: 'user', anchor: 'feet', t: 0, speed: 1.6, cut: 1.4, scale: 0.9 },
      { fx: 'water/splash', opts: { palette: 'water', stone: false }, at: 'user', t: 0.5, dy: 30, speed: 1.6, cut: 1.2 },
      { fx: 'holy/blessing', opts: { palette: 'water' }, at: 'user', anchor: 'feet', t: 0.6, speed: 1.6, cut: 1.2 },
    ],
  },
  // 트리플유닛: three steel units shot one after another
  tripleunit: {
    shake: 0.25,
    layers: [
      { fx: 'projectiles/plasma-shot', opts: { palette: 'metal', size: 5 }, at: 'travel', t: 0, dir: true, cut: 0.25 },
      { fx: 'projectiles/plasma-shot', opts: { palette: 'metal', size: 5 }, at: 'travel', t: 0.15, dir: true, cut: 0.25 },
      { fx: 'projectiles/plasma-shot', opts: { palette: 'metal', size: 6 }, at: 'travel', t: 0.3, dir: true, cut: 0.25 },
      { fx: 'impacts/hit-spark', opts: { palette: 'metal' }, at: 'target', t: 0.24, dir: true, dx: -14, dy: 12, scale: 1.1 },
      { fx: 'impacts/hit-spark', opts: { palette: 'metal' }, at: 'target', t: 0.4, dir: true, dx: -6, dy: -4, scale: 1.2 },
      { fx: 'impacts/crit-hit', opts: { palette: 'metal' }, at: 'target', t: 0.55, dir: true, dy: 22, scale: 0.9 },
    ],
  },
  // 뎀프시롤: weaving in, a storm of hooks and a finishing blow
  dempseyroll: {
    dash: true, shake: 0.1,
    layers: [
      { fx: 'impacts/blunt-hit', opts: { palette: PAL.fighting }, at: 'target', t: 0.05, dir: true, dx: -12, dy: 16, scale: 1.1 },
      { fx: 'impacts/blunt-hit', opts: { palette: PAL.fighting }, at: 'target', t: 0.18, dir: true, dx: -2, dy: -4, scale: 1.1 },
      { fx: 'impacts/blunt-hit', opts: { palette: PAL.fighting }, at: 'target', t: 0.31, dir: true, dx: -14, dy: 2, scale: 1.1 },
      { fx: 'melee/uppercut', opts: { palette: PAL.fighting }, at: 'target', t: 0.42, dir: true, dx: -20, dy: 40, scale: 1.3, speed: 1.3 },
      { fx: 'impacts/crit-hit', opts: { palette: PAL.fighting }, at: 'target', t: 0.5, dir: true, dy: 22, scale: 1.1 },
    ],
  },
  // 모래폭풍: a whirlwind of sand and stones on the foe
  sandtempest: {
    shake: 0.3,
    layers: [
      { fx: 'nature/tornado', opts: { palette: PAL.dust }, at: 'target', anchor: 'feet', t: 0, cut: 1.3 },
      { fx: 'explosions/dirt-explosion', at: 'target', anchor: 'feet', t: 0.35, speed: 1.6, cut: 1.0, scale: 0.8 },
    ],
  },
  // 무의광선 (Mega Zygarde): a green core charges, fires, and the order blast erupts
  nihillight: {
    shake: 0.45,
    layers: [
      { fx: 'lightning/charge-up', opts: { palette: PAL.zygarde }, at: 'user', t: 0, dy: 16, speed: 1.6, cut: 0.6 },
      { fx: 'projectiles/laser-bolt', opts: { palette: PAL.zygarde, length: 40 }, at: 'travel', t: 0.3, cut: 0.32, dir: true, scale: 1.6 },
      { fx: 'explosions/plasma-explosion', opts: { palette: PAL.zygarde, accent: PAL.bug }, at: 'target', t: 0.55, speed: 1.3, cut: 1.2 },
    ],
  },
  // 설경: snow falls over the whole field
  snowscape: {
    layers: [
      { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'center', t: 0, dy: -20, speed: 1.6, cut: 2.4, scale: 1.6 },
      { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'user', t: 0.25, dy: 47, speed: 1.8, cut: 2.2 },
      { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'target', t: 0.4, dy: 47, speed: 1.8, cut: 2.2 },
    ],
  },
  // 테라버스트: the crystal light gathers and bursts on the foe
  terablast: {
    shake: 0.55,
    layers: [
      { fx: 'holy/sunburst', opts: { palette: PAL.prism }, at: 'user', t: 0, speed: 1.4, cut: 0.6, scale: 0.9 },
      { fx: 'projectiles/laser-bolt', opts: { palette: PAL.prism, length: 40 }, at: 'travel', t: 0.3, cut: 0.3, dir: true, scale: 1.6 },
      { fx: 'explosions/plasma-explosion', opts: { palette: PAL.prism, accent: PAL.fairy }, at: 'target', t: 0.55, speed: 1.3, cut: 1.2 },
    ],
  },

  // ---- Original moves whose PokeRogue animation is borrowed from another move or too plain ----
  psyblade: { dash: true, shake: 0.12, layers: [
    { fx: 'melee/sword-slash', opts: { palette: PAL.psychic, sparks: PAL.sparksPink }, at: 'target', t: 0.05, dir: true, dx: -30, dy: 30, scale: 1.4 },
    { fx: 'impacts/hit-spark', opts: { palette: PAL.psychic }, at: 'target', t: 0.15, dir: true, dx: -14, dy: 10, scale: 1.3 } ] },
  tachyoncutter: { shake: 0.22, layers: [
    { fx: 'projectiles/energy-disc', opts: { palette: 'metal' }, at: 'travel', t: 0, dir: true, dy: -8, cut: 0.25 },
    { fx: 'projectiles/energy-disc', opts: { palette: 'metal' }, at: 'travel', t: 0.14, dir: true, dy: 8, cut: 0.25 },
    { fx: 'impacts/hit-spark', opts: { palette: 'metal' }, at: 'target', t: 0.22, dir: true, dx: -14, dy: 4, scale: 1.2 },
    { fx: 'impacts/hit-spark', opts: { palette: 'metal' }, at: 'target', t: 0.36, dir: true, dx: -8, dy: 18, scale: 1.2 } ] },
  hyperdrill: { dash: true, shake: 0.12, layers: [
    { fx: 'melee/spin-slash', opts: { palette: PAL.white, sparks: PAL.sparksMetal }, at: 'target', t: 0.05, dy: 10, speed: 1.4, scale: 1.1 },
    { fx: 'impacts/crit-hit', opts: { palette: PAL.white }, at: 'target', t: 0.2, dir: true, dy: 22, scale: 0.9 } ] },
  twinbeam: { shake: 0.25, layers: [
    { fx: 'projectiles/laser-bolt', opts: { palette: PAL.psychic, length: 34 }, at: 'travel', t: 0, cut: 0.3, dir: true, dy: -10, scale: 1.4 },
    { fx: 'projectiles/laser-bolt', opts: { palette: PAL.psychic, length: 34 }, at: 'travel', t: 0.12, cut: 0.3, dir: true, dy: 10, scale: 1.4 },
    { fx: 'impacts/hit-spark', opts: { palette: PAL.psychic }, at: 'target', t: 0.3, dir: true, dx: -16, dy: 8, scale: 1.4 } ] },
  tripledive: { dash: true, shake: 0.1, layers: [
    { fx: 'water/splash', opts: { palette: 'water', stone: false }, at: 'target', t: 0.05, dy: 30, speed: 2, cut: 0.8, scale: 0.8 },
    { fx: 'water/splash', opts: { palette: 'water', stone: false }, at: 'target', t: 0.22, dx: -10, dy: 30, speed: 2, cut: 0.8, scale: 0.9 },
    { fx: 'water/splash', opts: { palette: 'water', stone: false }, at: 'target', t: 0.39, dy: 30, speed: 2, cut: 1.0, scale: 1.1 } ] },
  burningbulwark: { layers: [
    { fx: 'holy/divine-shield', opts: { palette: 'fire' }, at: 'user', t: 0, dy: 20, speed: 1.4, cut: 1.2 },
    { fx: 'fire/fire-ring', opts: { palette: 'fire', reach: 50 }, at: 'user', anchor: 'feet', t: 0.2, speed: 1.8, cut: 1.0 } ] },
  mountaingale: { shake: 0.35, layers: [
    { fx: 'ice/icicle-fall', opts: { palette: 'ice' }, at: 'target', anchor: 'feet', t: 0, speed: 1.4, cut: 1.3 },
    { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'target', t: 0.4, dy: 47, speed: 2, cut: 2.2 } ] },
  electroshot: { shake: 0.5, layers: [
    { fx: 'lightning/charge-up', opts: { palette: PAL.voltBolt }, at: 'user', t: 0, dy: 16, speed: 1.6, cut: 0.6 },
    { fx: 'projectiles/laser-bolt', opts: { palette: PAL.voltBolt, length: 40 }, at: 'travel', t: 0.3, cut: 0.3, dir: true, scale: 1.7 },
    { fx: 'lightning/zap-hit', opts: { palette: PAL.voltBolt }, at: 'target', t: 0.5, dir: true, cut: 0.8, scale: 1.3 } ] },
  syrupbomb: { shake: 0.35, layers: [
    { fx: 'water/water-orb', opts: { palette: PAL.syrup, radius: 11 }, at: 'travel', t: 0, dy: 50, cut: 0.4 },
    { fx: 'nature/acid-splash', opts: { palette: PAL.syrup }, at: 'target', t: 0.35, dy: 30, speed: 1.8, cut: 1.6 } ] },
  mightycleave: { shake: 0.2, layers: [
    { fx: 'melee/heavy-cleave', opts: { palette: 'stone' }, at: 'target', t: 0, dir: true, dx: -40, dy: 40, speed: 1.6, cut: 0.6 },
    { fx: 'impacts/crit-hit', opts: { palette: 'stone' }, at: 'target', t: 0.25, dir: true, dy: 24, scale: 1 } ] },
  temperflare: { dash: true, shake: 0.12, layers: [
    { fx: 'impacts/blunt-hit', opts: { palette: 'fire', dust: '#efe6d8', clod: '#c8b8a4' }, at: 'target', t: 0.05, dir: true, dx: -10, dy: 14, scale: 1.2 },
    { fx: 'explosions/small-explosion', opts: { palette: 'fire', stone: '#9a6a4a' }, at: 'target', t: 0.12, dy: 10, speed: 1.4, cut: 0.4 } ] },
  clangoroussoul: { layers: [
    { fx: 'arcane/spell-charge', opts: { palette: PAL.dragon }, at: 'user', t: 0, dy: 18, speed: 1.4, cut: 1.2 },
    { fx: 'holy/blessing', opts: { palette: PAL.dragon }, at: 'user', anchor: 'feet', t: 0.5, speed: 1.6, cut: 1.1 } ] },
  spicyextract: { shake: 0.3, layers: [
    { fx: 'nature/acid-splash', opts: { palette: PAL.crimson }, at: 'target', t: 0, dy: 30, speed: 1.8, cut: 1.4 },
    { fx: 'fire/fire-ring', opts: { palette: PAL.crimson, reach: 46 }, at: 'target', anchor: 'feet', t: 0.25, speed: 2, cut: 0.9 } ] },
  psychicnoise: { shake: 0.3, layers: [
    { fx: 'scifi/emp-blast', noSmoke: true, opts: { palette: PAL.psychic }, at: 'target', t: 0, dy: 40, speed: 1.3, cut: 1.1 } ] },
  mortalspin: { shake: 0.2, layers: [
    { fx: 'melee/spin-slash', opts: { palette: PAL.toxic, sparks: PAL.sparksPink }, at: 'user', t: 0, dy: 34, speed: 1.3, scale: 1.2 },
    { fx: 'nature/poison-cloud', opts: { palette: PAL.toxic }, at: 'target', anchor: 'feet', t: 0.25, speed: 1.6, cut: 1.0, scale: 0.8 } ] },
  ficklebeam: { shake: 0.4, layers: [
    { fx: 'projectiles/laser-bolt', opts: { palette: PAL.dragon, length: 40 }, at: 'travel', t: 0, cut: 0.32, dir: true, scale: 1.6 },
    { fx: 'explosions/plasma-explosion', opts: { palette: PAL.dragon, accent: PAL.psychic }, at: 'target', t: 0.28, speed: 1.4, cut: 1.0, scale: 0.8 } ] },
  ivycudgel: { shake: 0.2, layers: [
    { fx: 'melee/hammer-smash', opts: { palette: 'leaf', stone: '#6a9a1e' }, at: 'target', t: 0, dir: true, dx: -30, dy: 40, speed: 1.4, cut: 0.8 },
    { fx: 'nature/thorns', opts: { palette: 'leaf' }, at: 'target', anchor: 'feet', t: 0.25, speed: 2, cut: 1.0, scale: 0.8 } ] },
  hydrosteam: { shake: 0.4, layers: [
    { fx: 'water/water-jet', opts: { palette: 'water' }, at: 'user', t: 0, aim: true, dx: 10, cut: 0.8, scale: 1.1 },
    { fx: 'water/splash', opts: { palette: 'water', stone: false }, at: 'target', t: 0.35, dy: 30, speed: 1.8, cut: 1.1 } ] },
  malignantchain: { shake: 0.25, layers: [
    { fx: 'melee/whip-crack', opts: { palette: PAL.toxic, sparks: PAL.sparksPink }, at: 'target', t: 0, dir: true, dx: -40, dy: 20, speed: 1.3 },
    { fx: 'nature/poison-cloud', opts: { palette: PAL.toxic }, at: 'target', anchor: 'feet', t: 0.3, speed: 1.6, cut: 1.0, scale: 0.8 } ] },
  upperhand: { dash: true, shake: 0.1, layers: [
    { fx: 'melee/uppercut', opts: { palette: PAL.fighting }, at: 'target', t: 0.02, dir: true, dx: -20, dy: 40, scale: 1.2, speed: 1.5 },
    { fx: 'impacts/hit-spark', opts: { palette: PAL.fighting }, at: 'target', t: 0.1, dir: true, dx: -12, dy: 6, scale: 1.3 } ] },
  hardpress: { dash: true, shake: 0.15, layers: [
    { fx: 'impacts/ground-slam', opts: { palette: 'metal', stone: '#9a8e80' }, at: 'target', anchor: 'feet', t: 0.08, speed: 1.4, cut: 0.45 },
    { fx: 'impacts/blunt-hit', opts: { palette: 'metal', dust: '#efe6d8', clod: '#c8b8a4' }, at: 'target', t: 0.08, dir: true, dy: -6, scale: 1.3 } ] },
  bleakwindstorm: { shake: 0.3, layers: [
    { fx: 'nature/tornado', opts: { palette: PAL.sky, dust: PAL.sparksIce }, at: 'target', anchor: 'feet', t: 0, cut: 1.2 },
    { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'target', t: 0.3, dy: 47, speed: 2, cut: 2.2 } ] },
  sandsearstorm: { shake: 0.3, layers: [
    { fx: 'nature/tornado', opts: { palette: PAL.sandsear }, at: 'target', anchor: 'feet', t: 0, cut: 1.2 },
    { fx: 'fire/fire-ring', opts: { palette: 'fire', reach: 56 }, at: 'target', anchor: 'feet', t: 0.3, speed: 1.8, cut: 1.0 } ] },
  springtidestorm: { shake: 0.3, layers: [
    { fx: 'nature/tornado', opts: { palette: PAL.fairy }, at: 'target', anchor: 'feet', t: 0, cut: 1.2 },
    { fx: 'nature/leaf-storm', opts: { palette: PAL.fairy }, at: 'target', anchor: 'feet', t: 0.1, cut: 1.1, scale: 1.2 } ] },
  wildboltstorm: { shake: 0.35, layers: [
    { fx: 'nature/tornado', opts: { palette: PAL.volt }, at: 'target', anchor: 'feet', t: 0, cut: 1.2 },
    { fx: 'lightning/lightning-strike', solid: true, opts: { palette: PAL.voltBolt }, at: 'target', anchor: 'feet', t: 0.25, speed: 1.3, cut: 0.9 } ] },
  bulletpunch: { dash: true, shake: 0.08, layers: [
    { fx: 'impacts/blunt-hit', opts: { palette: 'metal', dust: '#efe6d8', clod: '#c8b8a4' }, at: 'target', t: 0.03, dir: true, dx: -10, dy: 12, scale: 1.2, speed: 1.4 },
    { fx: 'impacts/hit-spark', opts: { palette: 'metal' }, at: 'target', t: 0.06, dir: true, dx: -14, dy: 10, scale: 1.3 } ] },
  machpunch: { dash: true, shake: 0.08, layers: [
    { fx: 'impacts/blunt-hit', opts: { palette: PAL.fighting, dust: '#efe6d8', clod: '#c8b8a4' }, at: 'target', t: 0.03, dir: true, dx: -10, dy: 12, scale: 1.2, speed: 1.4 },
    { fx: 'impacts/hit-spark', opts: { palette: PAL.fighting }, at: 'target', t: 0.05, dir: true, dx: -12, dy: 6, scale: 1.3 } ] },
  tripleaxel: { dash: true, shake: 0.1, layers: [
    { fx: 'impacts/blunt-hit', opts: { palette: 'ice', dust: '#efe6d8', clod: '#c8b8a4' }, at: 'target', t: 0.05, dir: true, dx: -12, dy: 20, scale: 0.9 },
    { fx: 'impacts/blunt-hit', opts: { palette: 'ice', dust: '#efe6d8', clod: '#c8b8a4' }, at: 'target', t: 0.2, dir: true, dx: -2, dy: 4, scale: 1.1 },
    { fx: 'impacts/crit-hit', opts: { palette: 'ice' }, at: 'target', t: 0.36, dir: true, dy: 24, scale: 0.9 },
    { fx: 'ice/snowflake-burst', opts: { palette: 'ice' }, at: 'target', t: 0.4, dy: 47, speed: 2.2, cut: 2 } ] },
  axekick: { dash: true, shake: 0.15, layers: [
    { fx: 'impacts/blunt-hit', opts: { palette: PAL.fighting, dust: '#efe6d8', clod: '#c8b8a4' }, at: 'target', t: 0.05, dir: true, dy: 0, scale: 1.3 },
    { fx: 'impacts/ground-slam', opts: { palette: PAL.fighting, stone: '#9a8e80' }, at: 'target', anchor: 'feet', t: 0.12, speed: 1.4, cut: 0.45 } ] },
  lastrespects: { shake: 0.45, layers: [
    { fx: 'fire/spirit-flame', opts: { palette: PAL.ghost }, at: 'user', anchor: 'feet', t: 0, dx: -30, dy: -4, speed: 1.6, cut: 1.2, scale: 0.8 },
    { fx: 'fire/spirit-flame', opts: { palette: PAL.ghost }, at: 'user', anchor: 'feet', t: 0.08, dx: 30, dy: -8, speed: 1.6, cut: 1.2, scale: 0.8 },
    { fx: 'fire/spirit-flame', opts: { palette: PAL.ghost }, at: 'user', anchor: 'feet', t: 0.16, dx: 0, dy: 2, speed: 1.6, cut: 1.2, scale: 1 },
    { fx: 'shadow/shadow-flames', opts: { palette: 'shadow' }, at: 'target', anchor: 'feet', t: 0.4, speed: 1.4, cut: 1.0 } ] },
  populationbomb: { dash: true, shake: 0.1, layers: [
    { fx: 'melee/dagger-flurry', opts: { palette: PAL.white, sparks: PAL.sparksMetal }, at: 'target', t: 0.03, dir: true, dx: -26, dy: 26, speed: 1.2, scale: 1.2 },
    { fx: 'impacts/hit-spark', opts: { palette: PAL.white }, at: 'target', t: 0.15, dir: true, dx: -12, dy: 14, scale: 1.1 },
    { fx: 'impacts/hit-spark', opts: { palette: PAL.white }, at: 'target', t: 0.35, dir: true, dx: -4, dy: -6, scale: 1.1 } ] },
  rockblast: { shake: 0.2, layers: [
    { fx: 'nature/boulder', opts: { palette: 'stone', size: 5 }, at: 'travel', t: 0, cut: 0.25 },
    { fx: 'nature/boulder', opts: { palette: 'stone', size: 6 }, at: 'travel', t: 0.15, dy: -8, cut: 0.25 },
    { fx: 'nature/boulder', opts: { palette: 'stone', size: 7 }, at: 'travel', t: 0.3, dy: 6, cut: 0.25 },
    { fx: 'impacts/hit-spark', opts: { palette: 'stone' }, at: 'target', t: 0.25, dir: true, dx: -10, dy: 10, scale: 1.2 },
    { fx: 'impacts/crit-hit', opts: { palette: 'stone' }, at: 'target', t: 0.5, dir: true, dy: 22, scale: 0.9 } ] },
  headsmash: { dash: true, shake: 0.12, layers: [
    { fx: 'impacts/crit-hit', opts: { palette: 'stone' }, at: 'target', t: 0.05, dir: true, dy: 24, scale: 1.3 },
    { fx: 'impacts/ground-slam', opts: { palette: 'stone', stone: '#9a8e80' }, at: 'target', anchor: 'feet', t: 0.1, speed: 1.4, cut: 0.45 } ] },
  lowkick: { dash: true, shake: 0.1, layers: [
    { fx: 'impacts/blunt-hit', opts: { palette: PAL.fighting, dust: '#efe6d8', clod: '#c8b8a4' }, at: 'target', t: 0.05, dir: true, dx: -10, dy: 36, scale: 1.3 },
    { fx: 'impacts/hit-spark', opts: { palette: PAL.fighting }, at: 'target', t: 0.08, dir: true, dx: -12, dy: 30, scale: 1.3 } ] },
  aquacutter: { shake: 0.25, layers: [
    { fx: 'projectiles/energy-disc', opts: { palette: 'water' }, at: 'travel', t: 0, dir: true, cut: 0.26 },
    { fx: 'melee/sword-slash', opts: { palette: 'water', sparks: PAL.sparksIce }, at: 'target', t: 0.22, dir: true, dx: -30, dy: 30, scale: 1.2 } ] },
};
