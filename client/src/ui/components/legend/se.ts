// Sounds of the 전설 보스전: the real moves' own (PokeRogue's battle sounds), by how an attack looks.
import { playSe } from '../../battleAnim';
const SE: Record<string, [string, number, number]> = { // file, volume, pitch
  quake: ['Earthquake1', 100, 100], spike: ['Rock Smash', 70, 80], spikefield: ['Earthquake2', 100, 90], blast: ['Fire Blast', 90, 100], slam: ['Hammer Arm2', 100, 90], meteor: ['Eruption2', 60, 115], solar: ['Solar Beam2', 100, 100],
  jet: ['Hydro Pump', 90, 100], lane: ['Origin Pulse2', 90, 100], icebeam: ['Ice Beam', 90, 100], whirl: ['Whirlpool', 70, 100], breach: ['Dive3', 100, 90], wave: ['Surf', 90, 100], bolt: ['Thunder', 70, 110], drop: ['Dive2', 30, 130],
  shadow: ['Shadow Ball1', 45, 115], aura: ['Aura Sphere2', 70, 100], cut: ['Psycho Cut', 85, 100], shard: ['Psystrike2', 60, 110], crystal: ['Psychic', 55, 130], psyring: ['Psystrike1', 60, 90], psyshot: ['Shadow Ball2', 40, 125],
  blink: ['Teleport', 60, 120], copies: ['Double Team', 90, 100], mega: ['Mega Evolution1', 90, 100], charge: ['Charge', 70, 80], guard: ['Light Screen', 70, 110], swap: ['Teleport', 40, 150], heal: ['Recover', 90, 100],
};
const last = new Map<string, number>();
/** Plays it unless the same one has just begun (rows of blades, volleys of orbs). */
export function legendSe(k: string, gap = 140) { const s = SE[k]; if (!s) return; const now = performance.now(); if (now - (last.get(k) ?? -1e9) < gap) return; last.set(k, now); playSe(`PRSFX- ${s[0]}.wav`, s[1], s[2]); }
