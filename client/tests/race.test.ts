import { describe, expect, it } from 'vitest';
import { addTicket, BET_KINDS, BETS, chanceOf, drawOrder, hits, makeRace, MAX_ODDS, MAX_TICKETS, oddsOf, RACE_BACK, RACE_LEN, racePay, runRace, RUNNERS, ticketCost, type BetKind } from '../src/game/games/race';
import { Rng } from '../src/game/rng';

const combos = (k: BetKind): number[][] => {
  const { n, ordered } = BETS[k], out: number[][] = [];
  const go = (p: number[]) => { if (p.length === n) { out.push(p); return; } for (let i = 0; i < RUNNERS; i++) if (!p.includes(i) && (ordered || !p.length || i > p[p.length - 1]!)) go([...p, i]); };
  go([]); return out;
};
const r = new Rng(11), rnd = () => r.next();

describe('포켓몬 레이스', () => {
  it('seven kinds win as at the track', () => {
    const top = [3, 0, 5];
    const won = (k: BetKind, ...p: number[]) => hits(k, p, top);
    expect([won('win', 3), won('win', 0), won('place', 5), won('place', 1)]).toEqual([true, false, true, false]);
    expect([won('wide', 5, 3), won('wide', 3, 1), won('quinella', 0, 3), won('quinella', 3, 5)]).toEqual([true, false, true, false]);
    expect([won('exacta', 3, 0), won('exacta', 0, 3)]).toEqual([true, false]);
    expect([won('trio', 5, 3, 0), won('trio', 5, 3, 1), won('trifecta', 3, 0, 5), won('trifecta', 3, 5, 0)]).toEqual([true, false, true, false]);
  });
  it('the chances of each kind add up, and no bet pays more than RACE_BACK on average', () => {
    const sum: Record<BetKind, number> = { win: 1, place: 3, wide: 3, quinella: 1, exacta: 1, trio: 1, trifecta: 1 };
    const best: Record<string, [number, number]> = {}; let capped = 0, all = 0;
    for (let n = 0; n < 12; n++) {
      const rs = makeRace(rnd); expect(rs).toHaveLength(RUNNERS); expect(new Set(rs.map(x => x.id)).size).toBe(RUNNERS);
      for (const k of BET_KINDS) {
        const cs = combos(k); let p = 0;
        for (const c of cs) {
          const q = chanceOf(rs, k, c), o = oddsOf(rs, k, c); p += q;
          expect(o).toBeLessThanOrEqual(MAX_ODDS); expect(o * q, `${k} ${c}`).toBeLessThanOrEqual(Math.max(RACE_BACK, 1.01 * q) + 1e-9); expect(o * q).toBeLessThan(1);
          const b = (best[k] ??= [Infinity, 0]); b[0] = Math.min(b[0], o); b[1] = Math.max(b[1], o);
          if (k === 'trifecta') { all++; if (o >= MAX_ODDS) capped++; }
        }
        expect(p, k).toBeCloseTo(sum[k], 6);
      }
    }
    if (process.env.RACEBAL) console.log('odds', JSON.stringify(best), 'capped trifecta', (capped / all).toFixed(2));
  });
  it('the drawn orders come as often as the odds say; the run shows that order', () => {
    const rs = makeRace(rnd), N = 40000, n = rs.map(() => [0, 0]);
    for (let k = 0; k < N; k++) { const o = drawOrder(rs, rnd); n[o[0]!]![0]!++; o.slice(0, 3).forEach(i => { n[i]![1]!++; }); }
    rs.forEach((_, i) => { expect(n[i]![0]! / N).toBeCloseTo(chanceOf(rs, 'win', [i]), 1.7); expect(n[i]![1]! / N).toBeCloseTo(chanceOf(rs, 'place', [i]), 1.7); });
    let changes = 0;
    for (let k = 0; k < 40; k++) {
      const o = drawOrder(rs, rnd), t = runRace(o, rnd), done = o.map(i => t.findIndex(x => x[i]! >= RACE_LEN - 1e-9));
      expect(done.every((d, j) => d > 0 && (!j || d >= done[j - 1]!)), done.join()).toBe(true); expect(t[t.length - 1]!.every(x => Math.abs(x - RACE_LEN) < 1e-6)).toBe(true);
      for (let j = 1; j < t.length; j++) t[j]!.forEach((x, i) => expect(x).toBeGreaterThanOrEqual(t[j - 1]![i]! - 1e-6));
      let lead = -1; for (const x of t.slice(5)) { const l = x.indexOf(Math.max(...x)); if (l !== lead) { if (lead >= 0) changes++; lead = l; } }
    }
    expect(changes / 40).toBeGreaterThan(1); // the lead changes hands on the way
  });
  it('tickets: the same bet adds up, 1,000 a race at most, only winning ones pay', () => {
    const rs = makeRace(rnd); let t = addTicket([], 'quinella', [2, 5], 3); t = addTicket(t, 'quinella', [5, 2], 4); expect(t).toHaveLength(1); expect(t[0]!.n).toBe(7);
    t = addTicket(t, 'exacta', [2, 5], 1); t = addTicket(t, 'exacta', [5, 2], 1); expect(t).toHaveLength(3); expect(ticketCost(t)).toBe(900);
    expect(racePay(rs, t, [5, 2, 0])).toBe(Math.round(700 * oddsOf(rs, 'quinella', [2, 5])) + Math.round(100 * oddsOf(rs, 'exacta', [5, 2]))); expect(racePay(rs, t, [0, 1, 2])).toBe(0);
    t = addTicket(t, 'win', [0], 5000); expect(ticketCost(t)).toBe(MAX_TICKETS * 100); expect(addTicket(t, 'win', [1], 1)).toEqual(t); expect(addTicket([], 'trio', [1, 1, 2], 1)).toEqual([]);
  });
});
