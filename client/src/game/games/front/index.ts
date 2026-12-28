// 전선 (front): the battle both the tower defense and the autobattle are played on. Rules only: pure, seeded, fixed steps of 1/30 s, no DOM. It knows nothing of either game's run.
// The screen that draws a battle is ui/components/front (FrontScene). Exported names stay as they are: things are added, never renamed.
//
// THE API
//   A battle
//     newBattle(cfg: BattleCfg): Battle        cfg = { map, seed, team: Member[], waves: Wave[], units?: Placed[], auto?, cost0?, costRate?, limit?, lives?, foe?, rules?, minion? }
//                                               units = stood up before the first step for free (the autobattle's board); auto = every 기술 fires by itself (기술3 and 기술4 too).
//     step(b): FEvent[]                         one step of DT = 1/30 s; what happened (also b.ev until the next step). Nothing happens once b.over is 'win' | 'lose'.
//     run(cfg, maxT?, each?): Result            to the end with nobody at the controls; `each(b)` may act before every step (a bot).
//     result(b): Result                         { win, over, t, lives, lost, kills, leaked, total, prizes, team: Tally[] = [{ mon, form, dealt, healed, taken, kills, blocked }] }
//     tallyOf(b): Tally[]                       the same numbers of a battle still going on; addTally(sum, team, same?) adds battles up, topOf(rows, col) = the best of a column (tally.ts); ui/components/front/TallyTable shows them
//   Acting in it (all return false / a reason when the rules say no; none of them steps the battle)
//     placeProblem(b, i, x, y): null | 'wait' | 'out' | 'cost' | 'limit' | 'cell' | 'busy'      i = index in cfg.team
//     place(b, i, x, y, dir): boolean           dir 0 right, 1 down, 2 left, 3 up (subs.ts DIRS)
//     retreat(b, unitId): boolean               half its first cost comes back; it can be placed again after its 세부 포지션's wait, dearer (x1.5, then x2)
//     useSkill(b, unitId, 3 | 4): boolean       a full 기술 by hand; ready(unit, slot) says whether it is full and open
//     setAuto(b, unitId, on)                    whether 기술3 fires by itself
//     priceOf(b, i): number                     what placing costs now
//   Reading it
//     b.t, b.cost, b.lives, b.limit, b.over, b.units: Unit[], b.foes: Foe[], b.zones: Zone[] (traps, what a 우두머리 warns of), b.bench: Bench[] (state 'ready' | 'out' | 'wait', wait, uid, tallies), b.si / b.total
//     Unit: id, i (team index), mon, sub, e, form (species shown), x, y, dir, high, hp, max, cells (reached, y * b.w + x), g[0..2] (기술2-4: sp, on, armed), sk[0..3] (Skill), by (foes it holds), at / ax / ay (last attack)
//     Foe: id, d (FoeDef), x, y (cells, fractions), fx / fy (heading), hp, max, by (who holds it), fly, hid, stun, ail (build-up), ailT (what burst and still lasts)
//     reachCells(map, sub, e, x, y, dir): [x, y][]   the cells a row would reach from a cell (before it is put down)
//     unitStats(mon, e, k?), knobs(mon, extra?), formOf(member), typeK(attackType, defenderTypes), open(unit, slot)
//   Data
//     subs.ts    POS, POS_KO, SUBS / SUB_LIST (74 세부 포지션; set 1 = handed out), SHAPES + shape(id) + reach(sub, e), STEP_K, type K = Record<string, number>
//     roster.ts  MONS / MON_LIST: { id, sub, stages[3], moves[4], ability, rare 0-3, why, branch?, flat? }, subOf(mon), rosterSpecies()
//     skills.ts  skillOf(move, slot, sub): Skill, skillText(skill, sub), skillName(skill), typeAil(type), AIL_KO
//     talents.ts TALENTS[ability] = { k, text }, talentName(ability)
//     foes.ts    FOES / FOE_LIST: FoeDef (sp, hp, atk, def, res, spd, int, w, dmg, type, range, fly, leak, bw, tier 1-3, ail?, k)
//     maps.ts    FrontMap { id, ko, theme, rows, routes }, CELLS, cellAt, charAt, mapW, mapH, routeCells, mapProblem, MAPS (fields both games may use)
//   Numbers a game may add to a member (Member.k) or that a 특성 / 세부 포지션 sets, read by name in engine.ts:
//     hp atk def aspd (fractions: 0.1 = +10%), block, costCut, crit, dr, dodge, regen, thorns, pierce, skillK, tech, stab, lowAtk, guts, moxie, killCost, hitCost, trickle, refund, noHeal, hitHeal, sweep, splash, splashR,
//     hitBlocked, farK, freeK, frontK, twice, ailHit, ailBlock, burstK, chain, chainK, zap, ramp, rampMax, store, ammo, ammoK, after, targets, ward, cleanse, leech, slow, slowT, weaken, weakenT, bard, inspire, cheer, cover, mend,
//     fear, snare, drag, seer, air, float, firm, sturdy, fat, fullDr, magic, grace, sync, shed, openK, openT, hide, link, lens, contrary, noRecoil, sp3, spBlock, f_punch f_bite f_pulse f_contact f_slicing f_sound, ab_<Type>
//   Battle-wide numbers (cfg.rules): rangeCut (everybody reaches one column short), redeploy (x the wait), refund (x what comes back).
//   A new 세부 포지션 of the second set = its rule in engine.ts, `set: 1` in subs.ts, rows in roster.ts. A new foe = a row in foes.ts (+ its sprite: tools/front.py).
export * from './subs';
export * from './skills';
export * from './talents';
export * from './foes';
export * from './maps';
export * from './roster';
export * from './engine';
export * from './tally';
