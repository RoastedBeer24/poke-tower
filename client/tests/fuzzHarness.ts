// Battle fuzzer: drives real battles (BattleController, the same class every screen uses) with random legal choices,
// gimmicks, switches and items, takes the save point the screens take at every request, and checks that
//  - the simulator never breaks (`battle error`, "이어 갈 수 없어": the battle ended judged by HP),
//  - no side waits for a choice it is never asked for (a stuck turn),
//  - the battle reaches its end,
//  - every save goes through JSON and resumes to the same request, and saving the resumed battle gives the same save,
//  - a battle saved and reloaded at every turn plays out exactly like one never reloaded (same requests, same random
//    rolls, same result): a resume must not change behaviour (state kept only in closures would).
import { BattleController, type Action, type ControllerConfig, type ControllerSave, type SideRequest } from '../src/game/battle/controller';
import type { SideId } from '../src/game/battle/engine';
import { Rng } from '../src/game/rng';
import { itemDef } from '../src/game/items';
import { makeTeam } from '../src/game/facility/sets';
import { startFacility, makeOpponent, pickRentals, FACILITIES, type FacilityId, type FacilityState } from '../src/game/facility/facility';
import { facilityBattle } from '../src/game/facility/battle';

export interface FuzzSpec {
  /** A fresh config (fresh team copies, like a screen after a reload). */
  make: () => ControllerConfig;
  /** Sides the fuzzer plays (default: every side without an AI). */
  humans?: SideId[];
  /** The player's bag (items / balls) for p1. */
  bag?: Record<string, number>;
  /** Chance of a switch when one is possible (default 0.15). */
  switchRate?: number;
  /** Chance of a gimmick when one is offered (default 0.35). */
  gimmickRate?: number;
  /** Wild battles: sometimes try to run. */
  flee?: boolean;
  maxSteps?: number;
}

export interface FuzzResult {
  done: boolean;
  steps: number;
  reloads: number;
  problems: string[];
  trace: string[];
  end: string;
  msgs: string[];
}

const strip = (r: SideRequest | null) => r && JSON.stringify({ f: r.forceSwitch, rv: r.revive, s: r.slots, a: r.active, t: r.team });

/** What a step looks like: the request, the simulator's random state and everyone's HP / status / boosts. */
function digest(ctl: BattleController): string {
  const b = ctl.s.battle;
  const sides = b.sides.map(sd => sd.pokemon.map(p => `${p.name}:${p.species.id}:${p.hp}/${p.maxhp}:${p.status}:${Object.values(p.boosts).join('')}:${p.isActive ? 'A' : ''}`).join(','));
  return `t${b.turn}|${(b.prng as unknown as { getSeed: () => unknown }).getSeed()}|${b.field.weather}|${b.field.terrain}|${sides.join('#')}|r${ctl.rng.state}`;
}

/** First difference between two JSON values (for a readable failure). */
export function jsonDiff(a: unknown, b: unknown, path = ''): string | null {
  if (a === b) return null;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return `${path}: ${JSON.stringify(a)?.slice(0, 120)} != ${JSON.stringify(b)?.slice(0, 120)}`;
  const ka = Object.keys(a as object), kb = Object.keys(b as object);
  for (const k of new Set([...ka, ...kb])) {
    const d = jsonDiff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`);
    if (d) return d;
  }
  return null;
}

const BAG_KINDS = new Set(['heal', 'revive', 'status', 'pp']);

function pickAction(req: SideRequest, slot: number, rng: Rng, spec: FuzzSpec, bag: Record<string, number> | undefined, wild: boolean, doubles: boolean): Action {
  if (req.forceSwitch?.[slot]) {
    const opts = req.team.map((t, i) => ({ t, i })).filter(x => (req.revive ? x.t.fainted : !x.t.active && !x.t.fainted) && !x.t.chosen);
    return { kind: 'switch', to: opts.length ? rng.pick(opts).i : 0 };
  }
  const a = req.active?.[slot];
  const r = rng.next();
  if (spec.flee && wild && r < 0.02) return { kind: 'flee' };
  const items = bag ? Object.keys(bag).filter(k => bag[k] > 0) : [];
  const meds = items.filter(k => BAG_KINDS.has(itemDef(k).kind));
  const balls = wild ? items.filter(k => itemDef(k).kind === 'ball') : [];
  if (meds.length && r < 0.08) return { kind: 'item', key: rng.pick(meds), target: rng.pick(req.team).index };
  if (balls.length && r > 0.94) return { kind: 'ball', key: rng.pick(balls) };
  const bench = req.team.map((t, i) => ({ t, i })).filter(x => !x.t.active && !x.t.fainted && !x.t.chosen);
  if (bench.length && !a?.trapped && rng.next() < (spec.switchRate ?? 0.15)) return { kind: 'switch', to: rng.pick(bench).i };
  const moves = (a?.moves ?? []).map((m, i) => ({ m, i })).filter(x => !x.m.disabled);
  const mi = moves.length ? rng.pick(moves).i : 0;
  let gimmick: 'mega' | 'ultra' | 'zmove' | 'dynamax' | 'terastallize' | undefined;
  if (a && rng.next() < (spec.gimmickRate ?? 0.35)) {
    const g: (typeof gimmick)[] = [];
    if (a.canMegaEvo) g.push('mega');
    if (a.canUltraBurst) g.push('ultra');
    if (a.canZMove?.[mi]) g.push('zmove');
    if (a.canDynamax) g.push('dynamax');
    if (a.canTerastallize) g.push('terastallize');
    if (g.length) gimmick = rng.pick(g);
  }
  return { kind: 'move', slot: mi, ...(doubles ? { target: rng.pick([1, 2, 1, 2, -1, -2]) } : {}), ...(gimmick ? { gimmick } : {}) };
}

/**
 * Play one battle. `reloadEvery`: 0 = never reload (but still take the save points, as the screens do), n = rebuild the
 * battle from its save at every n-th fresh request.
 */
export function fuzzBattle(spec: FuzzSpec, seed: number, reloadEvery: number): FuzzResult {
  const problems: string[] = [];
  const trace: string[] = [];
  const msgs: string[] = [];
  const origError = console.error;
  console.error = (...a: unknown[]) => { problems.push('console.error: ' + a.map(x => (x instanceof Error ? x.stack?.split('\n').slice(0, 4).join(' / ') : String(x))).join(' ')); };
  const reqs: Record<SideId, SideRequest | null> = { p1: null, p2: null };
  let reloads = 0;
  let steps = 0;
  let ctl!: BattleController;
  try {
    // Screens leave the seed out (a random one); the two plays of a pair need the same.
    const first = { ...spec.make(), seed: undefined as number | undefined };
    first.seed = seed;
    const humans = spec.humans ?? (['p1', 'p2'] as const).filter(s => !first.ai[s]);
    const listen = (c: BattleController) => c.on((side, evs) => {
      for (const e of evs) {
        if (e.t === 'request') reqs[side] = e.req;
        if (e.t === 'msg' && side === humans[0]) { msgs.push(e.text); if (e.text.includes('이어 갈 수 없어')) problems.push('judged by HP: ' + e.text); }
      }
    });
    ctl = new BattleController(first);
    if (spec.bag) ctl.bag.p1 = { ...spec.bag };
    listen(ctl);
    ctl.start();
    const wild = first.kind === 'wild';
    const max = spec.maxSteps ?? 600;
    let fresh = 0;
    let reloaded = false;
    while (steps < max && !ctl.done) {
      const side = humans.find(s => reqs[s]?.slots.length);
      if (!side) {
        const waiting = (['p1', 'p2'] as const).filter(s => ctl.needs(s));
        problems.push(`stuck at turn ${ctl.s.battle.turn}: no request to answer (needs: ${waiting.join(',') || 'none'}, ended: ${ctl.s.ended})`);
        break;
      }
      const pend = (ctl as unknown as { pending: Record<SideId, Map<number, unknown>> }).pending;
      if (!reloaded && humans.every(s => pend[s].size === 0)) {
        // A save point, as every screen takes one when it is asked for a choice.
        trace.push(`${side}${reqs[side]!.slots.join('')} ${digest(ctl)} ${strip(reqs[side])}`);
        let save: ControllerSave;
        try { save = JSON.parse(JSON.stringify(ctl.snapshot())); } catch (e) { problems.push(`snapshot failed at turn ${ctl.s.battle.turn}: ${(e as Error).message}`); break; }
        fresh++;
        if (reloadEvery && fresh % reloadEvery === 0) {
          const before = { p1: strip(ctl.requestFor('p1')), p2: strip(ctl.requestFor('p2')) };
          const bag = ctl.bag.p1;
          reqs.p1 = reqs.p2 = null;
          ctl = new BattleController({ ...spec.make(), resume: save });
          ctl.bag.p1 = bag;
          if (!ctl.s.resumed) problems.push(`save unreadable at turn ${save && (save.sim as { turn?: number }).turn}`);
          listen(ctl);
          ctl.start();
          reloads++;
          for (const s of ['p1', 'p2'] as const) {
            const now = strip(ctl.requestFor(s));
            if (now !== before[s]) problems.push(`resume changed the ${s} request at turn ${ctl.s.battle.turn}: ${jsonDiff(JSON.parse(before[s] ?? 'null'), JSON.parse(now ?? 'null'))}`);
          }
          const again = JSON.parse(JSON.stringify(ctl.snapshot()));
          const d = jsonDiff(save, again);
          if (d) problems.push(`save of the resumed battle differs at turn ${ctl.s.battle.turn}: ${d}`);
          if (ctl.done) break;
          reloaded = true;
          continue;
        }
      }
      reloaded = false;
      const q = reqs[side]!;
      reqs[side] = null;
      const rng = new Rng(seed * 7919 + steps * 104729 + 13);
      const act = pickAction(q, q.slots[0], rng, spec, side === 'p1' ? ctl.bag.p1 : undefined, wild, !!first.doubles);
      ctl.choose(side, q.slots[0], act);
      steps++;
    }
    if (!ctl.done && !problems.length) problems.push(`no end after ${steps} steps (turn ${ctl.s.battle.turn})`);
  } catch (e) {
    problems.push('threw: ' + ((e as Error).stack ?? String(e)).split('\n').slice(0, 5).join(' / '));
  } finally {
    console.error = origError;
  }
  const o = ctl?.outcome;
  const end = o ? `${o.winner}|${o.fled}|${o.caught?.index ?? ''}|${ctl.cfg.p1.map(m => `${m.hp}${m.status ?? ''}`).join(',')}|${ctl.cfg.p2.map(m => `${m.hp}${m.status ?? ''}`).join(',')}` : 'none';
  return { done: !!ctl?.done, steps, reloads, problems, trace, end, msgs };
}

/** Play a battle twice, never reloaded and reloaded at every save point; both must be clean and the same. */
export function fuzzPair(spec: FuzzSpec, seed: number, reloadEvery = 1): string[] {
  const a = fuzzBattle(spec, seed, 0);
  const b = fuzzBattle(spec, seed, reloadEvery);
  const out = [...a.problems.map(p => 'straight: ' + p), ...b.problems.map(p => 'reloaded: ' + p)];
  if (!out.length) {
    const i = a.trace.findIndex((t, k) => t !== b.trace[k]);
    if (i >= 0 || a.trace.length !== b.trace.length) {
      const k = i >= 0 ? i : Math.min(a.trace.length, b.trace.length);
      out.push(`reloading changed the battle at save ${k}:\n  straight ${a.trace[k]?.slice(0, 400)}\n  reloaded ${b.trace[k]?.slice(0, 400)}\n  before   ${a.trace[k - 1]?.slice(0, 200)}`);
    } else if (a.end !== b.end) out.push(`reloading changed the result: ${a.end} vs ${b.end}`);
  }
  return out;
}

// ---- shared by the fuzz suites ----
export const SLOW = !!process.env.FUZZ;
export const seeds = (fast: number, slow: number) => (SLOW ? slow : fast);
export const ALL_ON = { mega: true, z: true, dmax: true, tera: true };
export const clone = <T,>(x: T): T => structuredClone(x);

/** Play `spec` with this seed (straight and reloaded); adds the problems found, labelled. */
export function check(label: string, spec: FuzzSpec, seed: number, out: string[]) {
  for (const p of fuzzPair(spec, seed)) out.push(`${label} (seed ${seed}): ${p}`);
}

/** A facility state ready for a battle: own team or rentals, the given streak (boss battles at their wins). */
export function facility(id: FacilityId, seed: number, wins: number, extra: (s: FacilityState) => void = () => undefined): FacilityState {
  const rng = new Rng(seed);
  const own = makeTeam(rng, FACILITIES[id].size, 3, 50);
  const st = startFacility(id, 50, own, seed % 3, seed, seed % 2 ? 'white' : 'black', id === 'luck' && seed % 3 === 0);
  if (st.rentalOffer) pickRentals(st, st.rentalOffer.map((_, i) => i).slice(0, id === 'luck' && st.rules?.doubles ? 4 : 3));
  st.wins = wins;
  extra(st);
  st.opponent = makeOpponent(st);
  return st;
}
export const facilitySpec = (st: FacilityState): FuzzSpec => ({ make: () => facilityBattle(clone(st)).cfg });

