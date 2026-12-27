// Sounds of the 전설 보스전: the real moves' own (PokeRogue's battle sounds), by how an attack looks: the first bosses' looks by name, `<shape>.<element>` by what it does.
import { playSe } from '../../battleAnim';
type S = [string, number, number]; // file, volume, pitch
const SE: Record<string, S> = {
  quake: ['Earthquake1', 100, 100], spike: ['Rock Smash', 70, 80], spikefield: ['Earthquake2', 100, 90], blast: ['Fire Blast', 90, 100], slam: ['Hammer Arm2', 100, 90], meteor: ['Eruption2', 60, 115], solar: ['Solar Beam2', 100, 100],
  jet: ['Hydro Pump', 90, 100], lane: ['Origin Pulse2', 90, 100], icebeam: ['Ice Beam', 90, 100], whirl: ['Whirlpool', 70, 100], breach: ['Dive3', 100, 90], wave: ['Surf', 90, 100], bolt: ['Thunder', 70, 110], drop: ['Dive2', 30, 130],
  shadow: ['Shadow Ball1', 45, 115], aura: ['Aura Sphere2', 70, 100], cut: ['Psycho Cut', 85, 100], shard: ['Psystrike2', 60, 110], crystal: ['Psychic', 55, 130], psyring: ['Psystrike1', 60, 90], psyshot: ['Shadow Ball2', 40, 125],
  blink: ['Teleport', 60, 120], copies: ['Double Team', 90, 100], mega: ['Mega Evolution1', 90, 100], charge: ['Charge', 70, 80], guard: ['Light Screen', 70, 110], swap: ['Teleport', 40, 150], heal: ['Recover', 90, 100], crack: ['Rock Smash', 60, 130], broke: ['Power Gem1', 80, 90], ward: ['Light Screen', 60, 90],
};
// per element: something bursts, a ray, a blade or a breath, a small thing flies, a wave runs along the ground
const EL: Record<string, [string, string, string, string, string]> = {
  fire: ['Fire Blast', 'Flamethrower', 'Heat Wave', 'Flame Burst', 'Lava Plume'], bluefire: ['Blue Flare2', 'Blue Flare1', 'Heat Wave', 'Flame Burst', 'Inferno'], lava: ['Eruption1', 'Magma Storm1', 'Heat Wave', 'Eruption2', 'Lava Plume'],
  water: ['Dive3', 'Hydro Pump', 'Aqua Jet', 'Bubblebeam', 'Surf'], grass: ['Energy Ball2', 'Solar Beam2', 'Razor Leaf1', 'Magical Leaf1', 'Petal Blizzard1'], volt: ['Thunder', 'Zap Cannon2', 'Spark1', 'Electro Ball2', 'Discharge'], ice: ['Icicle Crash1', 'Ice Beam', 'Icy Wind1', 'Ice Shard', 'Blizzard'],
  psy: ['Psystrike2', 'Psybeam', 'Psycho Cut', 'Psychic', 'Psystrike1'], ghost: ['Shadow Ball2', 'Night Shade', 'Shadow Claw1', 'Shadow Ball1', 'Hex'], dark: ['Night Daze2', 'Dark Pulse1', 'Night Slash1', 'Foul Play1', 'Night Daze1'], dragon: ['Draco Meteor2', 'Dragon Pulse', 'Dragon Claw', 'Dragon Breath', 'Dragon Rush1'],
  fairy: ['Moonblast2', 'Dazzling Gleam', 'Fairy Wind', 'Magical Leaf2', 'Dazzling Gleam'], poison: ['Sludge Bomb2', 'Gunk Shot', 'Poison Jab1', 'Acid', 'Sludge Wave'], ground: ['Earth Power', 'Sand Tomb', 'Sandstorm', 'Rock Tomb', 'Earthquake1'], rock: ['Rock Tomb', 'Power Gem1', 'Ancient Power1', 'Rock Blast', 'Bulldoze'],
  steel: ['Meteor Mash2', 'Flash Cannon', 'Iron Tail1', 'Magnet Bomb1', 'Gyro Ball1'], fight: ['Focus Blast1', 'Aura Sphere2', 'Sacred Sword1', 'Vacuum Wave1', 'Close Combat'], normal: ['Giga Impact1', 'Hyper Beam', 'Slash', 'Swift1', 'Boomburst'], wind: ['Hurricane', 'Aeroblast', 'Air Slash1', 'Air Slash2', 'Gust'], bug: ['Megahorn2', 'Signal Beam', 'X Scissor', 'Fury Cutter', 'Bug Buzz'],
  gold: ['Judgment', 'Photon Guyser2', 'Sacred Sword2', 'Swift2', 'Sacred Fire1'], moon: ['Moonblast1', 'Luster Purge2', 'Moonlight', 'Mist Ball1', 'Moonlight'], space: ['Spacial Rend', 'Prismatic Laser2', 'Psycho Cut', 'Power Gem1', 'Gravity'], time: ['Future Sight2', 'Prismatic Laser1', 'Psycho Cut', 'Power Gem1', 'Wonder Room'], light: ['Judgment', 'Prismatic Laser3', 'Psycho Cut', 'Swift1', 'Dazzling Gleam'],
  rainbow: ['Judgment', 'Prismatic Laser1', 'Dazzling Gleam', 'Swift2', 'Geomancy'], blood: ['Night Daze2', 'Dark Pulse2', 'Night Slash2', 'Foul Play1', 'Night Daze1'], neon: ['Zap Cannon3', 'Signal Beam', 'Psycho Cut', 'Charge Beam', 'Discharge'],
};
const KIND: Record<string, [number, number]> = { // shape: which of the five, how loud
  spike: [0, 70], blast: [0, 90], fall: [0, 60], bolt: [0, 75], pillar: [0, 80], bloom: [0, 65], slam: [0, 95], field: [0, 100], zone: [4, 45], pool: [4, 40], vortex: [4, 70], wave: [4, 85], tide: [4, 85], beam: [1, 95], lane: [1, 80], lance: [1, 85], trail: [1, 75], cut: [2, 70], slash: [2, 80], claw: [2, 90], breath: [2, 90], dash: [2, 55],
};
const last = new Map<string, number>();
/** Plays it unless the same one has just begun (rows of blades, volleys of orbs). */
export function legendSe(k: string, gap = 140) {
  { const j = k.indexOf(':'), d = k.indexOf('.'); if (j > 0 && d > j) k = k.slice(0, j) + k.slice(d); } // a move's own shape sounds as its kind
  const i = k.indexOf('.'); let s = SE[k];
  if (i > 0) { const st = k.slice(0, i), q = KIND[st] ?? [3, 42], f = (EL[k.slice(i + 1)] ?? EL.normal!)[q[0]]!; s = [f, q[1], st === 'fall' ? 115 : 100]; if (q[0] === 3) { gap = 260; k = 'shot' + k.slice(i); } }
  if (!s) return; const now = performance.now(); if (now - (last.get(k) ?? -1e9) < gap) return; last.set(k, now); playSe(`PRSFX- ${s[0]}.wav`, s[1], s[2]);
}
