// Wild battles (one wild Pokemon, no partner): moves that would switch a Pokemon out end the battle instead, as in the games.
// Roar / Whirlwind (and Dragon Tail / Circle Throw after their damage) blow the target away, failing when the user's level is
// lower than the target's; Teleport gets the user away unless it is trapped. Either side may do it.
// The simulator would drag in a bench Pokemon or fail for want of one; this changes that for the battle it is installed on
// only, by wrapping a few of its methods (no extra event handlers, so the random rolls of other battles stay as they were).
// The end is logged as "|-escape|<who>|blown" or "|-escape|<who>|teleport", followed by a tie: the controller counts it as a
// flee (no experience, nothing caught).
import type { Battle, Pokemon, Side } from '@pkmn/sim';

const PHAZE = new Set(['roar', 'whirlwind', 'dragontail', 'circlethrow']);

/** Held in place by Mean Look, Bind, Arena Trap... (also by a trap set earlier this turn). Ghost types are never trapped. */
function trapped(p: Pokemon): boolean {
  const v = p.volatiles;
  return !!(p.trapped || v['trapped'] || v['octolock'] || v['noretreat'] || (v['partiallytrapped'] && !p.hasType('Ghost')));
}

export function installWildEscape(battle: Battle) {
  const b = battle as unknown as { canSwitch(side: Side): number; runAction(action: unknown): boolean | undefined };
  const actions = battle.actions;
  let pending: { who: Pokemon; how: 'blown' | 'teleport' } | null = null;

  const canSwitch = b.canSwitch.bind(b);
  b.canSwitch = (side: Side) => {
    const move = battle.activeMove, user = battle.activePokemon;
    if (move && user && !battle.ended) {
      // Roar and the like: no bench needed; the user's level must reach the target's.
      if (PHAZE.has(move.id) && side !== user.side) {
        const target = side.active.find(p => p && !p.fainted);
        return target && user.level >= target.level ? 1 : 0;
      }
      if (move.id === 'teleport' && side === user.side) return trapped(user) ? 0 : 1;
    }
    return canSwitch(side);
  };

  // Roar's target would be flagged to be dragged out at the end of the action: it is blown away instead.
  const forceSwitch = actions.forceSwitch.bind(actions);
  actions.forceSwitch = (damage, targets, source, move) => {
    const out = forceSwitch(damage, targets, source, move);
    for (const t of targets) {
      if (!t || !t.forceSwitchFlag) continue;
      t.forceSwitchFlag = false;
      pending ??= { who: t, how: 'blown' };
    }
    return out;
  };

  // Teleport would ask for a switch: the user gets away instead.
  const runMoveEffects = actions.runMoveEffects.bind(actions);
  actions.runMoveEffects = (damage, targets, source, move, moveData, isSecondary, isSelf) => {
    const out = runMoveEffects(damage, targets, source, move, moveData, isSecondary, isSelf);
    if (move.id === 'teleport' && source.switchFlag === 'teleport') {
      source.switchFlag = false;
      pending ??= { who: source, how: 'teleport' };
    }
    return out;
  };

  // Once the move is over (its damage, items and fainting done), the battle ends.
  const runAction = b.runAction.bind(b);
  b.runAction = action => {
    const out = runAction(action);
    const p = pending;
    pending = null;
    if (p && !battle.ended && p.who.isActive && p.who.hp > 0) {
      battle.add('-escape', p.who, p.how);
      battle.win();
    }
    return out;
  };
}
