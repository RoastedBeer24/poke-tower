// Raid / pyramid fuzz: real-time raids (Tera and Dynamax) on a simulated clock with a person acting at random (moves,
// the Tera Orb / Dynamax, cheers), seats taken over by bots and given back. No raid may throw, log a simulator error,
// leave a seat whose turn never resolves (a stuck 1-vs-1 battle), or run past its clock. FUZZ=1 plays many more.
import { it, expect } from 'vitest';
import { RaidEngine, botMon, BOT_NAMES, type RaidAction } from '../src/game/raidEngine';
import { activeRaids } from '../src/game/raid';
import { newAdventure, rentals, chamberBoss, helperMon, CHAMBER_MS } from '../src/game/pyramid';
import { makeTeam } from '../src/game/facility/sets';
import { Rng } from '../src/game/rng';
import type { BattleSession } from '../src/game/battle/engine';

const SLOW = !!process.env.FUZZ;

type Seat = { id: string; sim: BattleSession; downUntil: number };

function playRaid(eng: RaidEngine, t0: number, seed: number, label: string, out: string[]) {
  const rng = new Rng(seed);
  const seats = (eng as unknown as { seats: Seat[] }).seats;
  const errors: string[] = [];
  const orig = console.error;
  console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  // Every seat's own battle must go on: a turn that asked both sides and did not resolve is stuck.
  const watch = () => {
    for (const s of seats) {
      if (s.downUntil || s.sim.ended) continue;
      for (const sd of ['p1', 'p2'] as const) {
        const r = s.sim.request(sd) as { wait?: boolean } | null;
        if (!r || r.wait) continue;
        if (s.sim.side(sd).isChoiceDone()) errors.push(`${s.id}: ${sd} chose but the turn did not resolve (turn ${s.sim.battle.turn})`);
      }
    }
  };
  try {
    let now = t0;
    while (eng.phase === 'fight' && now < eng.endsAt + 60_000) {
      now += 250;
      if (eng.ready('me', now)) {
        const r = rng.next();
        const act: RaidAction = r < 0.12 ? { kind: 'cheer', cheer: rng.pick(['atk', 'def', 'heal'] as const) } : { kind: 'move', slot: rng.int(0, 3), tera: rng.chance(0.5) };
        const s = seats.find(x => x.id === 'me')!;
        const sim = s.sim, turn = sim.battle.turn;
        eng.act('me', act, now);
        if (act.kind === 'move' && s.sim === sim && !sim.ended && !s.downUntil && sim.battle.turn === turn) errors.push(`me: a move did not play a turn (turn ${turn})`);
      }
      if (rng.chance(0.003)) eng.autopilot('me', now);
      if (rng.chance(0.004)) eng.release('me');
      eng.tick(now);
      watch();
      if (errors.length) break;
    }
    if (eng.phase === 'fight') errors.push('still fighting after its clock');
  } catch (e) {
    errors.push('threw: ' + ((e as Error).stack ?? String(e)).split('\n').slice(0, 4).join(' / '));
  } finally {
    console.error = orig;
  }
  for (const e of errors.slice(0, 3)) out.push(`${label} (seed ${seed}): ${e}`);
}

it('Tera raids of every star and Dynamax pyramid chambers play to their end', () => {
  const out: string[] = [];
  const n = SLOW ? 40 : 8;
  for (let i = 0; i < n; i++) {
    const t0 = Date.UTC(2026, 9, 1) + i * 7 * 3600_000;
    const raids = activeRaids(t0);
    const boss = raids[(i * 5) % raids.length]!;
    const rng = new Rng(i + 1);
    const me = makeTeam(rng, 1, 3, 100)[0]!;
    me.level = Math.max(20, Math.min(100, boss.level));
    const eng = new RaidEngine(boss, [{ id: 'me', name: 'me', bot: false, mon: me }, ...[1, 2, 3].map(k => ({ id: 'b' + k, name: BOT_NAMES[k]!, bot: true, mon: botMon(boss, rng) }))], t0, i + 7);
    playRaid(eng, t0, 500 + i, `raid ★${boss.stars} ${boss.species}`, out);
  }
  for (let i = 0; i < (SLOW ? 30 : 6); i++) {
    const a = newAdventure(60 + i, rentals(60 + i)[i % 3]!);
    const boss = chamberBoss(a, i % 4 === 3 ? a.legend : a.forks[i % 4]![i % 2]!.species);
    const t0 = 2_000_000 + i;
    const eng = new RaidEngine(boss, [{ id: 'me', name: 'me', bot: false, mon: a.rental }, ...[1, 2, 3].map(k => ({ id: 'b' + k, name: 'b' + k, bot: true, mon: helperMon(60 + i, k) }))], t0, 42 + i, { max: true, ms: CHAMBER_MS });
    playRaid(eng, t0, 700 + i, `pyramid ${boss.species}`, out);
  }
  expect(out).toEqual([]);
}, 120_000);
