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

/** Expected share of the target's current HP a move takes (rough damage formula, 0..many). */
function damageShare(session: BattleSession, user: SimPokemon, moveId: string, target: SimPokemon): number {
  const move = session.battle.dex.moves.get(moveId);
  if (move.category === 'Status' || !target.hp) return 0;
  const raw = scoreMove(session, user, moveId, target); // bp * mods * atk/def * acc
  const dmg = (((2 * user.level) / 5 + 2) * raw) / 50 + 2;
  return (dmg * 0.925) / target.hp;
}
const best = (xs: number[]) => (xs.length ? Math.max(...xs) : 0);
const speed = (p: SimPokemon) => p.getStat('spe', false, true);

/** Trainer personalities: how much they like attacking, stalling or setting up. */
export type AiStyle = 'balanced' | 'aggro' | 'stall' | 'setup';
export const AI_STYLE_KO: Record<AiStyle, string> = { balanced: '균형형', aggro: '공격형', stall: '견제형', setup: '설치기형' };

function styleBonus(session: BattleSession, user: SimPokemon, moveId: string, style: AiStyle, base: number): number {
  if (style === 'balanced') return base;
  const mv = session.battle.dex.moves.get(moveId);
  const hp = user.hp / user.maxhp;
  if (mv.category !== 'Status') return style === 'aggro' ? base * 1.15 : base;
  if (style === 'aggro') return base * 0.3;
  if (style === 'stall') {
    if (mv.heal && hp < 0.7) return 90;
    if (['protect', 'detect', 'kingsshield', 'spikyshield', 'banefulbunker'].includes(mv.id)) return 25;
    if (mv.status || mv.volatileStatus || mv.sideCondition) return base * 2.5 + 20;
    return base * 1.5;
  }
  // setup: boost while healthy and not boosted much yet
  const boosted = Object.values(user.boosts).reduce((a, b) => a + Math.max(0, b), 0);
  if (mv.boosts && mv.target === 'self' && hp > 0.6 && boosted < 2) return 160;
  if (mv.sideCondition && ['stealthrock', 'spikes', 'toxicspikes', 'stickyweb'].includes(mv.id)) return 70;
  return base;
}

export function chooseAI(session: BattleSession, side: SideId, rng: Rng, skill: number, style: AiStyle = 'balanced'): SlotChoice[] {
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
        const sc = styleBonus(session, user, m.id, style, scoreMove(session, user, m.id, foe)) * noise;
        if (sc > bestScore) {
          bestScore = sc;
          bestSlot = i;
          bestTarget = foe.position + 1;
        }
      });
    });
    const foe = foes[0];
    const singles = s.active.length === 1;
    const ra = a as { trapped?: boolean; maybeTrapped?: boolean };
    const trapped = !!(ra.trapped || ra.maybeTrapped || user.trapped || user.volatiles['partiallytrapped'] || user.volatiles['trapped']);
    const usable = a.moves.map((m, i) => [m, i] as const).filter(([m]) => !m.disabled && m.pp > 0);
    if (singles && foe) {
      const myHits = (p: SimPokemon) => best(p.moveSlots.map(m => damageShare(session, p, m.id, foe)));
      const theirHits = (p: SimPokemon) => best(foe.moveSlots.map(m => damageShare(session, foe, m.id, p)));
      const iKo = myHits(user) >= 1;
      const fasterThanFoe = speed(user) > speed(foe);
      const threat = theirHits(user);

      // Finish: a move that knocks out first wins over everything; priority if we are slower and in danger.
      if (iKo && (fasterThanFoe || threat < 1)) {
        const ko = usable.filter(([m]) => damageShare(session, user, m.id, foe) >= 1).sort((x, y) => scoreMove(session, user, y[0].id, foe) - scoreMove(session, user, x[0].id, foe))[0];
        if (ko) { bestSlot = ko[1]; bestScore = Math.max(bestScore, 1); }
      } else if (skill >= 3 && !fasterThanFoe && threat >= 1) {
        const prio = usable.find(([m]) => { const mv = session.battle.dex.moves.get(m.id); return mv.priority > 0 && mv.category !== 'Status' && damageShare(session, user, m.id, foe) >= 1; });
        if (prio) return { kind: 'move' as const, slot: prio[1] };
      }

      // Switching: every trainer leaves a hopeless matchup sometimes; better trainers do it more and earlier.
      const base = [null, { ratio: 3, chance: 0.35 }, { ratio: 2.2, chance: 0.55 }, { ratio: 1.8, chance: 0.75 }, { ratio: 1.6, chance: 0.85 }][Math.min(4, Math.max(1, skill))]!;
      // Aggressive trainers stay in; stall trainers pivot more.
      const sw = style === 'aggro' ? { ratio: base.ratio * 1.5, chance: base.chance * 0.5 } : style === 'stall' ? { ratio: base.ratio * 0.8, chance: Math.min(0.95, base.chance * 1.2) } : base;
      if (!trapped && bench.length && !(iKo && fasterThanFoe) && threat > 0.5 && rng.chance(sw.chance)) {
        let pick = -1;
        let pickThreat = Infinity;
        for (const [p, i] of bench) {
          const t = theirHits(p);
          if (t < pickThreat && myHits(p) >= myHits(user) * 0.6) {
            pickThreat = t;
            pick = i;
          }
        }
        if (pick >= 0 && threat > pickThreat * sw.ratio) return { kind: 'switch' as const, to: pick };
      }

      // Skill 4 reads the opponent: when they are in a losing matchup they will probably switch,
      // so sometimes aim at the Pokemon most likely to come in instead of the one on the field.
      if (skill >= 4 && !iKo && myHits(user) > theirHits(user) && rng.chance(0.45)) {
        const theirBench = s.foe.pokemon.filter(p => !p.fainted && !p.isActive);
        const switchIn = theirBench
          .map(p => ({ p, takes: best(user.moveSlots.map(m => damageShare(session, user, m.id, p))) }))
          .sort((x, y) => x.takes - y.takes)[0]?.p;
        if (switchIn) {
          let pick = bestSlot;
          let pickScore = -1;
          for (const [m, i] of usable) {
            const sc = Math.min(scoreMove(session, user, m.id, foe), scoreMove(session, user, m.id, switchIn) * 1.2);
            if (sc > pickScore) { pickScore = sc; pick = i; }
          }
          bestSlot = pick;
        }
        // Protect to scout a likely gimmick or a slower hard hitter.
        const protect = usable.find(([m]) => ['protect', 'detect', 'spikyshield', 'kingsshield', 'banefulbunker', 'silktrap', 'burningbulwark'].includes(m.id));
        const lastMove = (user as unknown as { lastMove?: { id: string } }).lastMove?.id;
        if (protect && lastMove !== protect[0].id && threat >= 0.8 && rng.chance(0.3)) return { kind: 'move' as const, slot: protect[1] };
      }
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
