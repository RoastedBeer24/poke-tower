// 배틀 토토, 몬스터볼 룰렛, 메타몽 주사위, 기라티나 하강: pays, house edges, fixed tournaments, watched = unwatched.
import { describe, it, expect } from 'vitest';
import { Rng } from '../src/game/rng';
import { rentalInfo } from '../src/game/facility/factoryView';
import { weakPoints } from '../src/game/facility/factoryPool';
import { BattleController } from '../src/game/battle/controller';
import { makeToto, playMatch, pairOf, champChances, entrantTeam, winChance, oddsFor, betsReturn, TOTO_SKILL } from '../src/game/games/toto';
import { covers, wheelPay, betMult, WHEEL_BALLS, ballOf, colourOf, WHEEL_ORDER } from '../src/game/games/wheel';
import { sicMult, sicPay, type Dice } from '../src/game/games/sicbo';
import { crashBack, crashPay, crashPoint, multAt, refundRate, surviveTo, timeOf, CRASH_EDGE, CRASH_MAX } from '../src/game/games/crash';

describe('몬스터볼 룰렛', () => {
  it('37 pockets, each ball twice, 18 red and 18 blue', () => {
    expect(new Set(WHEEL_ORDER).size).toBe(37);
    for (const b of WHEEL_BALLS) expect(Array.from({ length: 36 }, (_, i) => i + 1).filter(n => ballOf(n) === b).length).toBe(2);
    expect(Array.from({ length: 36 }, (_, i) => colourOf(i + 1)).filter(c => c === 'red').length).toBe(18);
  });
  it('every bet returns 36/37 on average (2.7% house edge)', () => {
    for (const bet of ['n:0', 'n:17', 'b:ultraball', 'd2', 'red', 'blue', 'odd', 'even', 'low', 'high']) {
      let back = 0;
      for (let n = 0; n <= 36; n++) back += wheelPay({ [bet]: 100 }, n);
      expect(back / 37 / 100).toBeCloseTo(36 / 37, 5);
      expect(covers(bet).length * betMult(bet)).toBe(36);
    }
    expect(wheelPay({ red: 100, 'n:0': 10 }, 0)).toBe(360);
  });
});

describe('메타몽 주사위', () => {
  const all: Dice[] = [];
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) all.push([a, b, c]);
  const ret = (bet: string) => all.reduce((s, d) => s + sicMult(bet, d), 0) / all.length;
  it('house edges like a Macau table (all under 20%, big/small 2.8%)', () => {
    expect(ret('big')).toBeCloseTo(1 - 0.0278, 3);
    expect(ret('small')).toBeCloseTo(1 - 0.0278, 3);
    expect(ret('n:3')).toBeCloseTo(1 - 0.0787, 3);
    for (const bet of ['anytri', 'tri:6', 'dbl:2', ...Array.from({ length: 14 }, (_, i) => `t:${i + 4}`)]) {
      expect(ret(bet)).toBeLessThan(1);
      expect(ret(bet)).toBeGreaterThan(0.8);
    }
  });
  it('a triple loses big and small; numbers pay per die', () => {
    expect(sicPay({ big: 100, small: 100, 'tri:5': 10 }, [5, 5, 5])).toBe(1810);
    expect(sicPay({ 'n:2': 100 }, [2, 2, 4])).toBe(300);
  });
});

describe('기라티나 하강', () => {
  it('the crash point keeps 3% whatever the target, what a crash gives back counted in', () => {
    const r = new Rng(5), N = 200000;
    const pts = Array.from({ length: N }, () => crashPoint(() => r.next()));
    expect(pts.reduce((a, b) => Math.max(a, b), 0)).toBe(CRASH_MAX);
    for (const x of [1.01, 1.1, 1.25, 1.5, 2, 5, 10, CRASH_MAX]) {
      expect(pts.filter(p => p >= x).length / N).toBeCloseTo(surviveTo(x), 2);
      const back = pts.reduce((a, p) => a + (p >= x ? x : refundRate(p)), 0) / N;
      expect(back).toBeGreaterThan(1 - CRASH_EDGE - 0.03);
      expect(back).toBeLessThan(1 - CRASH_EDGE + 0.03);
    }
  });
  it('a crash gives back half at x1.00 down to nothing at x1.50; x20 is the top', () => {
    expect([1, 1.1, 1.25, 1.4, 1.5, 3].map(x => crashBack(1000, x))).toEqual([500, 400, 250, 100, 0, 0]);
    expect(crashPay(1000, CRASH_MAX)).toBe(20000); expect(multAt(1e9)).toBe(CRASH_MAX);
  });
  it('multiplier and time agree', () => {
    expect(multAt(0)).toBe(1);
    expect(multAt(timeOf(2) + 1)).toBeGreaterThanOrEqual(2);
    expect(timeOf(2)).toBeGreaterThan(5000);
  });
});

describe('배틀 토토', () => {
  it('a tournament is fixed by its seed; a watched match ends like the unwatched one', () => {
    const t = makeToto(1234), u = makeToto(1234);
    expect(u.results).toEqual(t.results);
    expect(t.trainers.length).toBe(8);
    expect(new Set(t.trainers.flatMap(x => x.team.map(m => m.species))).size).toBe(24);
    for (let r = 0; r < 3; r++) for (let m = 0; m < 4 >> r; m++) {
      const [a, b] = pairOf(t, r, m);
      expect([a, b]).toContain(t.results[r]![m]);
      const w = playMatch(t, r, m, a, b, true);
      expect(w.winner).toBe(t.results[r]![m]);
      expect(w.events.some(e => e.t === 'end')).toBe(true);
      expect(w.events.filter(e => e.t === 'request').length).toBe(0);
      const last = w.events.filter(e => e.t === 'msg').pop() as { text: string };
      expect(last.text).toMatch(/의 승리!$/);
    }
  });
  it('entrants come from the 배틀팩토리 pool: sound builds only, varied from one tournament to the next', () => {
    const seen = new Set<string>();
    let spread = 0;
    for (let k = 0; k < 300; k++) {
      const r = new Rng(k), used: string[] = [], teams = [];
      for (let i = 0; i < 8; i++) { const t = entrantTeam(r, used); used.push(...t.map(m => m.species)); teams.push(t); }
      expect(new Set(used).size).toBe(24);
      for (const m of teams.flat()) { seen.add(m.species); expect(weakPoints(m), m.species).toEqual([]); expect(rentalInfo(m)).toBeTruthy(); }
      if (k < 25) { const c = champChances(teams.map(team => ({ name: '', title: '', sprite: '', team }))); if (Math.max(...c) > Math.min(...c) * 2) spread++; }
    }
    expect(seen.size).toBeGreaterThan(400);
    expect(spread).toBeGreaterThan(20);   // favourites and outsiders in almost every bracket
  });
  it('champion chances add up to 1; odds keep the edge', () => {
    const t = makeToto(99);
    const c = champChances(t.trainers);
    expect(c.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(oddsFor(0.5)).toBe(1.8);
    expect(oddsFor(0.99)).toBe(1.05);
  });
  it('bets pay by the decided results', () => {
    const t = makeToto(7);
    const champ = t.results[2]![0]!;
    const loser = [0, 1, 2, 3, 4, 5, 6, 7].find(i => i !== champ)!;
    expect(betsReturn(t, { champ: { pick: champ, amt: 100, odds: 5 }, rounds: [] })).toBe(500);
    expect(betsReturn(t, { champ: { pick: loser, amt: 100, odds: 5 }, rounds: [[{ pick: t.results[0]![0]!, amt: 100, odds: 1.5 }]] })).toBe(150);
  });
  // The model against real battles (slow: TOTOCAL=1).
  it.runIf(process.env.TOTOCAL)('the model is calibrated', () => {
    const G = { mega: false, z: false, dmax: false, tera: false };
    const bins = Array.from({ length: 10 }, () => [0, 0]);
    for (let i = 0; i < Number(process.env.N ?? 1500); i++) {
      const r = new Rng(50000 + i);
      const A = entrantTeam(r), B = entrantTeam(r, A.map(m => m.species));
      const p = winChance(A, B);
      const ctl = new BattleController({ p1: A, p2: B, kind: 'trainer', gimmicks: G, ai: { p1: TOTO_SKILL, p2: TOTO_SKILL }, seed: i * 13 + 1 });
      ctl.start();
      const b = bins[Math.min(9, Math.floor(p * 10))]!; b[0]!++; if (ctl.outcome?.winner === 'p1') b[1]!++;
    }
    for (const [i, [n, w]] of bins.entries()) if (n! >= 80) expect(Math.abs(w! / n! - (i + 0.5) / 10)).toBeLessThan(0.1);
  }, 600000);
});
