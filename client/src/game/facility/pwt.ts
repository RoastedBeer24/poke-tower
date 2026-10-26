// 포켓몬 월드 토너먼트: 8-entrant brackets (8강 · 4강 · 결승) against named trainers of the whole series
// with their own signature Pokemon. Solo it repeats tournament after tournament; in a room, players
// enter the same bracket together (player vs player = live battle) and named trainers fill the rest.
import { Rng } from '../rng';
import { species } from '../dex';
import { makeBossTeam } from './sets';
import { banned } from './rules';
import type { FacilityLevel } from './rules';
import type { Opponent } from './facility';
import { STYLES } from './facility';
import type { LuckNpc } from './luck';

export const PWT_ROUNDS = ['8강', '4강', '결승'];
export const PWT_SIZE = 8;

/** A trainer's signature Pokemon, fully evolved, legal for the facility, three of them. */
function signature(rng: Rng, ids: string[]): string[] {
  const out: string[] = [];
  for (const id of rng.shuffle([...ids])) {
    let s = species(id);
    while (s.evos?.length && species(s.evos[0]).exists) s = species(s.evos[0]);
    if (!banned(s.id) && !out.includes(s.id)) out.push(s.id);
    if (out.length === 3) break;
  }
  return out;
}

export function pwtOpponent(seed: number, round: number, who: LuckNpc, level: FacilityLevel, key = 0): Opponent {
  const rng = new Rng(seed * 6007 + round * 104729 + key * 37 + 11);
  const ids = signature(rng, who.team ?? ['snorlax', 'dragonite', 'gyarados']);
  return { name: who.name, title: `${PWT_ROUNDS[round]} · ${who.title}`, sprite: who.sprite, team: makeBossTeam(rng, ids, level), skill: round >= 2 ? 4 : 3, style: rng.pick(STYLES), boss: round === 2 };
}
