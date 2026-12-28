// The battle of a facility streak: both teams and the controller config, from the facility state alone. The screen
// (ui/screens/Facility.tsx) builds it again after a reload with the save in `st.save`, so the same state must give the
// same teams and rules (tests/fuzzBattles.test.ts plays it with saves and reloads).
import type { Mon } from '../types';
import { calcStats, maxPP } from '../mon';
import type { ControllerConfig } from '../battle/controller';
import { isDoubles, type FacilityState } from './facility';
import { rouletteBattle } from './roulette';
import { augSides } from './luck';

export function facilityBattle(st: FacilityState): { p1: Mon[]; p2: Mon[]; cfg: ControllerConfig } {
  // Multi battles: slot A is yours, slot B the partner's.
  const mine = st.team.map(m => ({ ...m, owner: 'me' as string | undefined }));
  // 하나의 난관: fainted Pokemon stay fainted; the first one still standing leads.
  if (st.adv) mine.sort((x, y) => Number(y.hp > 0) - Number(x.hp > 0));
  const p1 = st.partner ? [mine[0], { ...st.partner.team[0], owner: 'npc' }, ...mine.slice(1), ...st.partner.team.slice(1).map(m => ({ ...m, owner: 'npc' }))] : mine;
  // The opponent always starts a battle fresh (full HP, no status, full PP): a team stored with less (an older save's NPC
  // whose HP effort values changed after its HP was set) would show a foe's HP bar short of full before anything happened.
  // Roulette effects that start the foe lower come after this.
  const p2 = st.opponent.team.map(m => ({ ...m, hp: calcStats(m).hp, status: undefined, moves: m.moves.map(x => ({ id: x.id, pp: maxPP(x.id) })) }));
  const extra = st.id === 'roulette' ? rouletteBattle(st, p1, p2) : undefined;
  // 하나의 난관 (White): no gimmicks and no passives on either side.
  const white = st.adv?.mode === 'white';
  if (white) for (const m of [...p1, ...p2]) m.passive = undefined;
  // 배틀팩토리: none either, as in the original games (a battle saved before that rule goes on as it began: the simulator's
  // save remembers which gimmicks it had).
  const began = (st.save?.sim as { gimmicks?: { mega?: boolean } } | undefined)?.gimmicks?.mega;
  const plain = white || (st.id === 'factory' && !began);
  const cfg: ControllerConfig = {
    canForfeit: true,
    p1,
    p2,
    kind: 'trainer',
    doubles: isDoubles(st),
    gimmicks: plain ? { mega: false, z: false, dmax: false, tera: false } : { mega: true, z: true, dmax: true, tera: true },
    enemyGimmicks: !plain,
    ai: { p2: st.opponent.skill },
    aiStyle: { p2: st.opponent.style },
    allyAi: st.partner ? { owner: 'npc', skill: 3, style: st.partner.style } : undefined,
    trainers: { p2: { name: st.opponent.name, title: st.opponent.title, sprite: st.opponent.sprite, augments: st.opponent.augs, boss: st.opponent.boss } },
    luck: st.id === 'luck',
    augments: st.id === 'luck' ? augSides(p1, st.augs ?? [], p2, st.opponent.augs ?? []) : undefined,
    resume: st.save,
    ...extra,
  };
  return { p1, p2, cfg };
}
