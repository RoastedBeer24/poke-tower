import type { Pokemon as SimPokemon } from '@pkmn/sim';
import type { BattleSession, SlotChoice, SideId } from './engine';
import { Rng } from '../rng';

/** Rough damage estimate used to rank moves (not exact; the sim does the real math). */
function scoreMove(session: BattleSession, user: SimPokemon, moveId: string, target: SimPokemon | undefined): number {
  const dex = session.battle.dex;
  const move = dex.moves.get(moveId);
  if (!target) return 1;
  if (move.category === 'Status') {
    // Prefer setup / status early when healthy, otherwise low.
    let s = 15;
    if (move.status && target.status) s = 0;
    if (move.boosts && move.target === 'self' && user.hp / user.maxhp < 0.5) s = 3;
    if (move.heal && user.hp / user.maxhp < 0.45) s = 60;
    if (move.heal && user.hp / user.maxhp > 0.8) s = 0;
    if (move.id === 'protect' || move.id === 'detect') s = 5;
    return s;
  }
  if (!dex.getImmunity(move.type, target.getTypes())) return 0;
  let bp = move.basePower || 60;
  if (move.ohko) bp = 0;
  const eff = Math.pow(2, dex.getEffectiveness(move.type, target.getTypes()));
  const stab = user.hasType(move.type) ? 1.5 : 1;
  const atk = move.category === 'Physical' ? user.getStat('atk', false, true) : user.getStat('spa', false, true);
  const def = move.category === 'Physical' ? target.getStat('def', false, true) : target.getStat('spd', false, true);
  const acc = move.accuracy === true ? 1 : move.accuracy / 100;
  return bp * eff * stab * (atk / Math.max(1, def)) * acc;
}

export function chooseAI(session: BattleSession, side: SideId, rng: Rng, skill: number): SlotChoice[] {
  const s = session.side(side);
  const req = s.activeRequest as unknown as {
    forceSwitch?: boolean[];
    active?: { moves: { id: string; disabled?: boolean; pp: number }[]; canMegaEvo?: boolean; canTerastallize?: string; canDynamax?: boolean; canZMove?: unknown[] }[];
    wait?: boolean;
  };
  if (!req || req.wait) return [];
  const foes = s.foe.active.filter(p => p && !p.fainted);
  const bench = s.pokemon.map((p, i) => [p, i] as const).filter(([p]) => !p.fainted && !p.isActive);

  if (req.forceSwitch) {
    const used = new Set<number>();
    return req.forceSwitch.map(need => {
      if (!need) return { kind: 'pass' as const };
      // Pick the bench member that hits the current foe hardest.
      let best = -1;
      let bestScore = -1;
      for (const [p, i] of bench) {
        if (used.has(i)) continue;
        const sc = Math.max(0, ...p.moveSlots.map(m => scoreMove(session, p, m.id, foes[0]))) + rng.next() * (40 / skill);
        if (sc > bestScore) {
          bestScore = sc;
          best = i;
        }
      }
      if (best < 0) return { kind: 'pass' as const };
      used.add(best);
      return { kind: 'switch' as const, to: best };
    });
  }

  return (req.active ?? []).map((a, slotIdx) => {
    const user = s.active[slotIdx];
    if (!user || user.fainted) return { kind: 'pass' as const };
    let bestSlot = 0;
    let bestScore = -1;
    let bestTarget = 1;
    a.moves.forEach((m, i) => {
      if (m.disabled || m.pp <= 0) return;
      foes.forEach((foe) => {
        const noise = 1 + (rng.next() - 0.5) * (1.2 / skill);
        const sc = scoreMove(session, user, m.id, foe) * noise;
        if (sc > bestScore) {
          bestScore = sc;
          bestSlot = i;
          bestTarget = foe.position + 1;
        }
      });
    });
    // Skill 4 (high ascension bosses): switch out of a bad matchup into a teammate that
    // takes the foe's attacks better and still hits back.
    if (skill >= 4 && s.active.length === 1 && foes[0] && bench.length && !(a as { trapped?: boolean }).trapped && rng.chance(0.75)) {
      const foe = foes[0];
      const threat = (p: typeof user) => Math.max(0, ...foe.moveSlots.map(m => scoreMove(session, foe, m.id, p)));
      const offense = (p: typeof user) => Math.max(0, ...p.moveSlots.map(m => scoreMove(session, p, m.id, foe)));
      const here = threat(user);
      let pick = -1;
      let pickThreat = Infinity;
      for (const [p, i] of bench) {
        const t = threat(p);
        if (t < pickThreat && offense(p) >= bestScore * 0.8) {
          pickThreat = t;
          pick = i;
        }
      }
      if (pick >= 0 && here > pickThreat * 1.8 && here > 0) return { kind: 'switch' as const, to: pick };
    }
    let gimmick: 'mega' | 'zmove' | 'dynamax' | 'terastallize' | undefined;
    // Trainers always use the gimmicks they have. Mega and Z right away; Tera and Dynamax
    // are saved for the ace (the last Pokemon left), like gym leaders in the games.
    const lastOne = bench.length === 0;
    if (a.canMegaEvo) gimmick = 'mega';
    else if (a.canZMove && (a.canZMove as unknown[])[bestSlot]) gimmick = 'zmove';
    else if (a.canTerastallize && lastOne) gimmick = 'terastallize';
    else if (a.canDynamax && lastOne) gimmick = 'dynamax';
    const doubles = s.active.length > 1;
    return { kind: 'move' as const, slot: bestSlot, target: doubles ? bestTarget : undefined, gimmick };
  });
}
