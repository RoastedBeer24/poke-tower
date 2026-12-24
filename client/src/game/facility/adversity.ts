// 하나의 난관 (Gen 5 Black City / White Forest, as a roguelike): your own three Pokemon climb floor by floor.
// Each floor offers doors: a trainer, a strong trainer (a reward after the win) or a rest. HP and status
// carry over between battles. Every 10th floor a named trainer waits. Black: all battle gimmicks;
// White: no gimmicks and no passives. Both are equally hard.
import type { Mon } from '../types';
import { Rng } from '../rng';
import { makeTeam, makeBossTeam } from './sets';
import { calcStats, maxPP } from '../mon';
import { species } from '../dex';
import { REGIONS } from '../regions';
import { CLASSES, NAMES, STYLES, type Opponent } from './facility';
import type { FacilityLevel } from './rules';

export type AdvMode = 'black' | 'white';
export type DoorKind = 'battle' | 'elite' | 'rest' | 'boss';
export interface AdvState { mode: AdvMode; floor: number; doors: DoorKind[]; current?: DoorKind; reward?: string[]; giveItem?: string }

export const ADV_ITEMS = ['leftovers', 'lifeorb', 'choiceband', 'choicespecs', 'choicescarf', 'focussash', 'expertbelt', 'assaultvest', 'sitrusberry', 'lumberry', 'weaknesspolicy', 'rockyhelmet', 'shellbell', 'scopelens', 'quickclaw', 'kingsrock', 'brightpowder', 'blacksludge'];
export const isBossFloor = (floor: number) => floor % 10 === 9;

/** The doors of a floor (the same for this seed and floor). */
export function makeDoors(seed: number, floor: number): DoorKind[] {
  if (isBossFloor(floor)) return ['boss'];
  const rng = new Rng(seed * 131 + floor * 7);
  const out: DoorKind[] = ['battle'];
  out.push(rng.chance(0.6) ? 'elite' : 'battle');
  out.push(rng.chance(0.45) ? 'rest' : rng.chance(0.5) ? 'elite' : 'battle');
  return rng.shuffle(out);
}

/** Difficulty grows with the floor: stronger pools and smarter trainers. */
const tierOf = (floor: number) => Math.min(3, Math.floor(floor / 7));
const BOSSES = Object.values(REGIONS).flatMap(r => [...r.elite4, r.champion].map(b => ({ ...b, title: `${r.name} ${b.title}` })));

export function advOpponent(seed: number, floor: number, kind: DoorKind, level: FacilityLevel, avoid: string[]): Opponent {
  const rng = new Rng(seed * 7919 + floor * 104729 + (kind === 'elite' ? 3 : 0));
  if (kind === 'boss') {
    const b = rng.pick(BOSSES);
    // Their signature Pokemon, fully evolved.
    const finals = b.team.map(id => { let s = species(id); while (s.evos?.length) s = species(s.evos[0]); return s.id; }).slice(0, 3);
    return { name: b.name, title: b.title, sprite: b.sprite, team: makeBossTeam(rng, finals, level), boss: true, skill: 4, intro: '여기까지 오다니 대단하군. 하지만 난관은 지금부터다!' };
  }
  const [title, sprite] = rng.pick(CLASSES);
  const elite = kind === 'elite';
  const tier = Math.min(3, tierOf(floor) + (elite ? 1 : 0));
  return { name: rng.pick(NAMES), title: elite ? `강한 ${title}` : title, sprite, team: makeTeam(rng, 3, tier, level, avoid), skill: Math.min(4, 2 + Math.floor(floor / 10) + (elite ? 1 : 0)), style: rng.pick(STYLES) };
}

/** After a strong trainer: three rewards to choose from (an item to hold, a full heal, TP). */
export function rewardChoices(seed: number, floor: number): string[] {
  const rng = new Rng(seed * 17 + floor * 31);
  return [...rng.shuffle([...ADV_ITEMS]).slice(0, 2).map(i => `item:${i}`), rng.pick(['heal', 'bp'])];
}

export const advBp = (floor: number, kind: DoorKind) => 120 * (2 + Math.floor(floor / 5) + (kind === 'elite' ? 3 : 0) + (kind === 'boss' ? 15 + floor : 0));

/** Rest: everyone gets back half their max HP and is cured of status. */
export function rest(team: Mon[]) {
  for (const m of team) {
    const max = calcStats(m).hp;
    if (m.hp <= 0) continue;
    m.hp = Math.min(max, m.hp + Math.ceil(max / 2));
    m.status = undefined;
  }
}
export function fullHeal(team: Mon[]) {
  for (const m of team) { m.hp = calcStats(m).hp; m.status = undefined; for (const mv of m.moves) mv.pp = maxPP(mv.id); }
}
