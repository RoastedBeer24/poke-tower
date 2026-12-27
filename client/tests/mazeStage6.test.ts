// 시공의 미궁 6단계: two events a room, the 도감, the 끝없는 미궁. `MAZEDEEP=1 [N=6] npx vitest run tests/mazeStage6.test.ts -t measure` = TP a minute of fighting, a run next to the laps behind it.
import { describe, expect, it } from 'vitest';
import { Bot, CAREFUL, fight, manage, playRun } from '../src/game/games/maze/bot';
import { RUN_ZONES, ZONES } from '../src/game/games/maze/foes';
import { Session } from '../src/game/games/maze/session';
import { answer, cleanRun, clearRoom, deeper, depthOf, dexAll, dexOk, ENDLESS_PAY, EVENTS, goOn, newRun, noteDex, noteRoom, optsOf, roomPay, STEPS, type Run } from '../src/game/games/maze/run';
import { mergeSaves } from '../src/game/saveSync';
import { compactSave } from '../src/game/saveSize';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

const env = (k: string) => (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env[k];
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** A run that has just beaten its 최종 보스 (built by hand: the fight itself is mazeFinal's). */
function wonRun(seed = 9): Run { const r = newRun(seed, ['bulbasaur'], 0); r.zone = RUN_ZONES - 1; r.path = [0, 1, 2, 3]; r.step = STEPS - 1; r.gate = { kind: 'final' }; r.room = 'final:mew'; r.cleared = true; r.gates = []; r.state = 'won'; const p = r.ps[0]!; p.stage = 2; p.max = 150; p.hp = 150; p.ready = true; return r; }
const eventRoom = (seed: number) => { const r = newRun(seed, ['ralts'], 0); r.gates = [{ kind: 'event' }]; r.cleared = true; r.ps[0]!.ready = true; goOn(r, 0); return r; };

describe('시공의 미궁: 이벤트 · 도감 · 끝없는 미궁', () => {
  it('fourteen events, none leading to another; a room shows two and each player answers one', () => {
    expect(Object.keys(EVENTS).length).toBe(14); const seen = new Set<string>();
    for (let s = 1; s < 40; s++) { const r = eventRoom(s); expect(r.gate.kind).toBe('event'); expect(r.ev && r.ev2 && r.ev !== r.ev2, String(s)).toBeTruthy(); seen.add(r.ev!); seen.add(r.ev2!); expect(cleanRun(copy(r))).toBeTruthy(); }
    expect(seen.size).toBe(14);
    const r = eventRoom(3); r.coins = 300; const k = EVENTS[r.ev2!]!.opts.length - 1, said = answer(r, 0, k, 1); expect(said).toBeTruthy(); expect(r.ps[0]!.ev).toBe(r.ev2); expect(answer(r, 0, 0, 0)).toBeNull(); expect(r.met).toContain('e:' + r.ev2);
  });
  it('every answer of every event, as either of the two: words, a hero still standing, a run that can be kept', () => {
    for (const id of Object.keys(EVENTS)) for (let k = 0; k < EVENTS[id]!.opts.length; k++) for (const w of [0, 1]) { const r = newRun(5, ['ralts'], 0), p = r.ps[0]!; r.coins = 400; r.ev = w ? 'altar' : id; r.ev2 = w ? id : 'bag'; p.gems = { fire1: 1, water2: 2 }; p.items = ['leftovers']; const o = EVENTS[id]!.opts[k]!; if (o.can && !o.can(r, p)) throw new Error(`${id} ${k} cannot be taken in the test's state`); const s = answer(r, 0, k, w); expect(s && /[가-힣]/.test(s), `${id} ${k}`).toBeTruthy(); expect(p.hp).toBeGreaterThan(0); expect(p.max).toBeGreaterThanOrEqual(20); expect(p.hp).toBeLessThanOrEqual(p.max); expect(r.coins).toBeGreaterThanOrEqual(0); expect(cleanRun(copy(r)), `${id} ${k}`).toBeTruthy(); }
  });
  it('the session lays both events out and takes an answer for either; a second player answers its own', () => {
    const r = newRun(11, ['ralts', 'riolu'], 0); r.gates = [{ kind: 'event' }]; r.cleared = true; for (const p of r.ps) p.ready = true; goOn(r, 0); const s = new Session(r); expect(s.g.spots.filter(q => q.k === 'event').map(q => q.tag)).toEqual([r.ev, r.ev2]);
    const last = (id: string) => EVENTS[id]!.opts.length - 1; expect(s.ask(0, { k: 'answer', n: last(r.ev!), e: 0 })).toBe(true); expect(s.ask(1, { k: 'answer', n: last(r.ev2!), e: 1 })).toBe(true); expect(s.ask(1, { k: 'answer', n: 0, e: 0 })).toBe(false); expect(r.ps.map(p => p.ev)).toEqual([r.ev, r.ev2]);
  });
  it('미궁 도감: what a run met and what a player holds, merged as a set and bounded', () => {
    const A = dexAll(); expect(A.f.length).toBeGreaterThanOrEqual(ZONES.length * 9); expect(A.b.length).toBe(ZONES.length * 8); expect(A.e.length).toBe(14); for (const k of Object.keys(A) as (keyof typeof A)[]) for (const id of A[k]) expect(dexOk(`${k}:${id}`), `${k}:${id}`).toBe(true); expect(dexOk('f:missingno')).toBe(false); expect(dexOk('x:fire1')).toBe(false);
    const r = newRun(4, ['ralts'], 0), p = r.ps[0]!, meta = {} as Meta; p.gems = { fire1: 1 }; p.items = ['leftovers', '#sash']; p.rare = 'echo'; r.met = ['f:' + A.f[0], 'b:' + A.b[0], 'e:altar']; noteDex(meta, r, 0);
    expect(new Set(meta.maze!.dex)).toEqual(new Set(['f:' + A.f[0], 'b:' + A.b[0], 'e:altar', 'g:fire1', 'i:leftovers', 'r:echo']));
    const a = { maze: { dex: ['g:fire1'] } } as Meta, b = { maze: { dex: ['g:water1'], deep: 9 } } as Meta, c = { maze: { dex: ['e:altar'], deep: 4 } } as Meta, m = mergeSaves({ meta: a } as never, { meta: b } as never, { meta: c } as never);
    expect(new Set((m.slot.meta as Meta).maze!.dex)).toEqual(new Set(['g:water1', 'e:altar'])); expect((m.slot.meta as Meta).maze!.deep).toBe(9);
    const big = { maze: { dex: [...Array.from({ length: 2000 }, (_, i) => 'g:x' + i), 'bad', 'g:fire1'] } } as unknown as Meta; compactSave({ meta: big } as never); expect(big.maze!.dex!.length).toBeLessThanOrEqual(700);
  });
  it('끝없는 미궁: on past the 최종 보스, a zone a lap, sturdier each lap, paid less a room than the last tier', () => {
    const r = wonRun(), base = copy(r); expect(deeper(copy(newRun(3, ['ralts'], 0)))).toBe(false); expect(deeper(r)).toBe(true); expect(deeper(r)).toBe(false);
    expect(r.state).toBe('room'); expect(r.endless).toBe(1); expect(r.step).toBe(0); expect(r.zone).toBe(RUN_ZONES - 1); expect(base.path).not.toContain(r.path[r.zone]); expect(cleanRun(copy(r))).toBeTruthy(); expect(depthOf(r)).toBe(1);
    const plain = copy(r); delete plain.endless; expect(optsOf(r).hpk).toBeGreaterThan(optsOf(plain).hpk); expect(optsOf(r).pow).toBeGreaterThan(optsOf(plain).pow); expect(roomPay(r)).toBe(Math.round(roomPay(plain) * ENDLESS_PAY));
    let laps = 0, was = optsOf(r).hpk; const meta = {} as Meta;
    for (let n = 0; n < 40 && laps < 2; n++) { clearRoom(r); noteRoom(meta, r, 0, 0); for (const p of r.ps) { p.offers = []; p.ready = true; } const boss = r.gate.kind === 'boss'; if (boss) { expect(r.gates.length).toBe(3); expect(r.gates.every(g => g.zone !== undefined && g.zone !== r.path[r.zone])).toBe(true); } const m = goOn(r, 0); expect(m, `room ${n}`).toBeTruthy(); expect(r.state).toBe('room'); expect(m!.final).toBeUndefined(); expect(cleanRun(copy(r)), `room ${n}`).toBeTruthy(); if (boss) { laps++; expect(r.endless).toBe(1 + laps); expect(r.step).toBe(0); } }
    expect(laps).toBe(2); expect(depthOf(r)).toBe(2 * STEPS + 1); expect(meta.maze!.deep).toBe(2 * STEPS); r.gate = { kind: 'fight', prize: 'gem' }; expect(optsOf(r).hpk).toBeGreaterThan(was);
  });
  it('the session goes on into it when the first player asks, and only then', () => {
    const r = wonRun(21), s = new Session(r); expect(s.ask(1, { k: 'deeper' })).toBe(false); expect(s.ask(0, { k: 'deeper' })).toBe(true); expect(r.state).toBe('room'); expect(s.drain().some(e => e.k === 'moved' && e.m.endless)).toBe(true); expect(s.g.foes.length + s.g.o.waves.length).toBeGreaterThan(0); for (let n = 0; n < 120; n++) s.step([{ mx: 0, my: 0 }]); expect(r.state).toBe('room');
  });
  it.skipIf(!env('MAZEDEEP'))('measure', () => {
    const N = Number(env('N') ?? 6); let runPay = 0, runT = 0, deepPay = 0, deepT = 0, rooms = 0, laps: number[] = [];
    for (let s = 0; s < N; s++) {
      let base: Run | null = null, pay = 0; const seed = 5000 + s * 11;
      playRun(seed, ['bulbasaur'], 0, CAREFUL, (r, _g, won) => { if (won) { const g = copy(r.gate); pay += roomPay(r); void g; } if (won && r.gate.kind === 'boss' && r.zone === RUN_ZONES - 1) base = copy(r); });
      if (!base) continue; const r: Run = base; runPay += pay; runT += r.time; clearRoom(r); for (const p of r.ps) { p.offers = []; p.ready = true; } goOn(r, 0); r.cleared = true; r.state = 'won'; const t0 = r.time; if (!deeper(r)) throw new Error('no way on'); const rng = new Rng(seed), bots = [new Bot(seed + 1, CAREFUL)]; let got = 0;
      for (let n = 0; n < 70; n++) { const { won } = fight(r, bots); if (!won) break; got += roomPay(r); rooms++; clearRoom(r); manage(r, 0, rng); for (const p of r.ps) { p.offers = []; p.ready = true; } goOn(r, 0); }
      deepPay += got; deepT += r.time - t0; laps.push(depthOf(r));
    }
    console.log(`run ${Math.round(runPay / (runT / 60))} TP/min of fighting (${Math.round(runT / N)}s a run, without the 최종 보스) · 끝없는 미궁 ${Math.round(deepPay / Math.max(1, deepT / 60))} TP/min (${rooms} rooms, reached ${laps.join(' ')})`); expect(deepPay / Math.max(1, deepT)).toBeLessThanOrEqual((runPay / runT) * 1.6);
  }, 900_000);
});
