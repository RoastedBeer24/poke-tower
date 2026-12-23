// 포켓몬 레이스: five Pokemon run 100 m; bet on the winner at odds fixed before the start (from simulated chances, the
// house keeping ~12%). Runners are fast-ish fully evolved Pokemon; each has a pace from its Speed and a random form.
import { ORIGINAL_SPECIES as ALL_SPECIES, species } from '../dex';
import { shuffle } from './common';

export const RACE_BETS = [10, 30, 50, 100] as const;
export const RACE_LEN = 100;
const EDGE = 0.88;
export interface Runner { id: string; pace: number; form: number; odds: number }

const POOL = () => ALL_SPECIES.filter(id => { const s = species(id); return !s.nfe && s.baseStats.spe >= 60 && s.baseStats.spe <= 130 && !s.tags.length; });
/** One race's positions, tick by tick (until someone finishes); the winner is the first past RACE_LEN. */
export function runRace(rs: Runner[], r: () => number = Math.random): { ticks: number[][]; winner: number } {
  const pos = rs.map(() => 0);
  const ticks: number[][] = [];
  const stamina = rs.map(() => 1);
  for (let t = 0; t < 400; t++) {
    rs.forEach((x, i) => {
      const roll = r();
      const burst = roll < 0.07 ? 2.2 : roll > 0.97 ? 0.2 : 1; // a sudden dash, a stumble
      const tired = t > 15 ? stamina[i]! : 1;
      pos[i] = pos[i]! + x.pace * x.form * tired * (0.4 + r() * 1.2) * burst;
      if (r() < 0.05) stamina[i] = Math.max(0.85, stamina[i]! - 0.04); // flagging
    });
    ticks.push(pos.slice());
    const best = Math.max(...pos);
    if (best >= RACE_LEN) return { ticks, winner: pos.indexOf(best) };
  }
  return { ticks, winner: pos.indexOf(Math.max(...pos)) };
}
const paceOf = (id: string) => 1 + species(id).baseStats.spe / 700;
/** Five runners with odds from 1,500 simulated races. */
export function makeRace(r: () => number = Math.random): Runner[] {
  const ids = shuffle(POOL(), r).slice(0, 5);
  const rs: Runner[] = ids.map(id => ({ id, pace: paceOf(id), form: 0.95 + r() * 0.1, odds: 0 }));
  const wins = rs.map(() => 0);
  const N = 1500;
  for (let k = 0; k < N; k++) wins[runRace(rs, r).winner]!++;
  for (let i = 0; i < rs.length; i++) {
    const p = Math.max(wins[i]! / N, 0.015);
    rs[i]!.odds = Math.max(1.05, Math.floor((EDGE / p) * 10) / 10);
  }
  return rs;
}
/** Form as words (the paddock tip). */
export const formWord = (f: number) => (f >= 1.05 ? '최상' : f >= 1.0 ? '좋음' : f >= 0.96 ? '보통' : '나쁨');
