import { describe, expect, it } from 'vitest';
import { Rng } from '../src/game/rng';
import { eggMoves, isParadox, koMove, levelMoves, ORIGINAL_SPECIES, species, tmMoves } from '../src/game/dex';
import { banned, limited } from '../src/game/facility/rules';
import { ABILITY_RACE, COURSES, KINDS, makeCard, SURFACE_KO, TYPE_RACES, type Card, type KindId } from '../src/game/games/raceTrack';
import { RACE_SKILLS } from '../src/game/games/raceSkills';
import { ctxOf, estimate, headOf, makeField, raceMovesOf, raceStats, runRace, type Runner } from '../src/game/games/raceSim';
import {
  addTicket, BET_KINDS, BETS, crowdShare, dividends, hits, makeRace, margin, MAX_TICKETS, oddsOf, placesOf, poolOf, racePay, startRace,
  TICKET_TP, ticketCount, ticketPay, timeText, type BetKind, type Race,
} from '../src/game/games/race';
import { Dex } from '@pkmn/sim';
import index from '../public/town/follow/index.json';
import arenas from '../src/data/gen/assets.json';

const KIND_IDS = Object.keys(KINDS) as KindId[];
const cards = (n: number, seed: number) => { const r = new Rng(seed); return Array.from({ length: n }, () => makeCard(r)); };
const allPicks = (q: Race, kind: BetKind) => {
  const out: number[][] = [], b = BETS[kind], n = q.field.length;
  const walk = (p: number[]) => { if (p.length === b.n) { out.push(p); return; } for (let i = 0; i < n; i++) if (!p.includes(i) && (b.ordered || !p.length || i > p[p.length - 1]!)) walk([...p, i]); };
  walk([]);
  return out;
};

describe('포켓몬 레이스: 경주와 출전', () => {
  it('every kind of race on every course has a full, fitting field with sprites', () => {
    const r = new Rng(11);
    for (const kind of KIND_IDS) for (let k = 0; k < 12; k++) {
      const c = makeCard(r, [], [kind]), f = makeField(c), K = KINDS[kind];
      expect(c.n).toBeGreaterThanOrEqual(K.n[0]); expect(c.n).toBeLessThanOrEqual(K.n[1]);
      expect(f.length, `${kind} ${c.type ?? ''}`).toBe(c.n);
      expect(new Set(f.map(x => x.id)).size).toBe(f.length);
      for (const x of f) {
        const s = species(x.id);
        expect(s.id in index, x.id).toBe(true);
        expect(!!s.nfe).toBe(!!K.nfe);
        if (c.type) expect(s.types).toContain(c.type);
        expect(x.id).not.toMatch(/pomona/);
        expect(x.kg >= 48 && x.kg <= 62).toBe(true);
        if (kind !== 'handicap') expect(x.kg).toBe(54);
      }
    }
  });
  it('every type race has enough runners', () => { for (const type of TYPE_RACES) { const c: Card = { ...makeCard(new Rng(3), [], ['type']), type, n: KINDS.type.n[1] }; expect(makeField(c).length, type).toBe(c.n); } });
  it('courses: known arenas, laps, hills inside the race, a name for each surface', () => {
    const list = (arenas as unknown as { arenas: string[] }).arenas;
    for (const c of COURSES) {
      expect(list, c.arena).toContain(c.arena); expect(SURFACE_KO[c.surface]).toBeTruthy(); expect(c.dists.length).toBeGreaterThan(1);
      for (const [a, b] of c.hills) { expect(a).toBeLessThan(b); expect(b).toBeLessThanOrEqual(1); }
    }
    expect(new Set(cards(400, 5).map(c => c.course.id)).size).toBe(COURSES.length);
    expect(new Set(cards(400, 5).map(c => c.kind)).size).toBe(KIND_IDS.length);
  });
  it('every ability in the table exists (or is one of ours)', () => { for (const id of Object.keys(ABILITY_RACE)) expect(Dex.abilities.get(id).exists, id).toBe(true); });
});

describe('포켓몬 레이스: 달리기', () => {
  const base: Card = { course: COURSES[0]!, kind: 'open', dist: 1600, weather: 'cloud', going: 0, n: 8, seed: 9 };
  const run = (id: string, more: Partial<Runner> = {}): Runner => ({ id, ability: 'none', style: 2, kg: 54, skills: [], ...more });
  const wins = (c: Card, a: Runner, b: Runner) => estimate(c, [a, b, a, b, a, b], 400, 4).reduce((s, x, i) => s + (i % 2 ? 0 : x[0]!), 0);
  it('the same seed gives the same race; it ends in order', () => {
    const f = makeField(base), a = runRace(base, f, 77), b = runRace(base, f, 77);
    expect(a.order).toEqual(b.order); expect(a.time).toEqual(b.time);
    for (let i = 1; i < a.order.length; i++) expect(a.time[a.order[i]!]!).toBeGreaterThanOrEqual(a.time[a.order[i - 1]!]!);
    expect(a.time[a.order[0]!]!).toBeGreaterThan(80); expect(a.time[a.order[0]!]!).toBeLessThan(120); // a mile at about 16 m/s
    expect(a.pos[0]!.every(x => x === 0)).toBe(true);
    for (let t = 1; t < a.pos.length; t++) a.pos[t]!.forEach((x, i) => expect(x).toBeGreaterThanOrEqual(a.pos[t - 1]![i]!));
  });
  it('stats, load, moves and abilities all matter', () => {
    expect(raceStats('jolteon').spe).toBe(130);
    expect(wins(base, run('jolteon'), run('vaporeon'))).toBeGreaterThan(0.6); // Speed
    expect(wins(base, run('arcanine', { skills: ['agility', 'extremespeed'] }), run('arcanine'))).toBeGreaterThan(0.6); // moves
    expect(headOf(base, run('alakazam')).skill).toBeGreaterThan(headOf(base, run('snorlax')).skill); expect(headOf(base, run('rampardos')).wild).toBeGreaterThan(headOf(base, run('alakazam')).wild); // wits
    expect(headOf(base, run('rampardos', { ability: 'innerfocus' })).wild).toBe(0);
    expect(wins(base, run('eevee', { kg: 50 }), run('eevee', { kg: 60 }))).toBeGreaterThan(0.6);
    const desert: Card = { ...base, course: COURSES.find(c => c.id === 'desert')!, dist: 1800, weather: 'sand' };
    expect(wins(desert, run('sandslash', { ability: 'sandrush' }), run('sandslash'))).toBeGreaterThan(0.6);
    expect(wins(base, run('sandslash', { ability: 'sandrush' }), run('sandslash'))).toBeCloseTo(0.5, 1);
    const long: Card = { ...base, course: COURSES[1]!, dist: 3200 };
    expect(wins(long, run('eevee', { ability: 'stamina' }), run('eevee'))).toBeGreaterThan(0.55);
  });
  it('runners bring up to three moves they can really learn, of use on that track; they use them and sometimes run wild', () => {
    let used = 0, wild = 0, n = 0;
    for (const c of cards(50, 8)) {
      const f = makeField(c), w = runRace(c, f, 3); n += f.length;
      for (const x of f) {
        expect(x.skills.length).toBeLessThanOrEqual(3); expect(new Set(x.skills.map(k => RACE_SKILLS[k]!.on)).size).toBe(x.skills.length);
        const can = new Set([...levelMoves(x.id).map(m => m[1]), ...eggMoves(x.id), ...tmMoves(x.id)]);
        for (const k of x.skills) { expect(can.has(k), `${x.id} ${k}`).toBe(true); expect(RACE_SKILLS[k]!.ok?.(ctxOf(c)) ?? true).toBe(true); }
      }
      for (const e of w.events) { if (e.id) { used++; expect(f[e.i]!.skills).toContain(e.id); } else wild++; }
    }
    expect(used / n).toBeGreaterThan(0.9); expect(used / n).toBeLessThan(2.2); expect(wild / n).toBeGreaterThan(0.1); expect(wild / n).toBeLessThan(0.4);
    for (const [k, a] of Object.entries(RACE_SKILLS)) { expect(/[가-힣]/.test(koMove(k)), k).toBe(true); expect(a.text, k).toBeTruthy(); expect(ORIGINAL_SPECIES.some(id => raceMovesOf(id).some(m => m[0] === k)), k).toBe(true); }
  }, 30000);
  it('all twenty Paradox Pokemon are of one class: one a team, not banned', () => {
    const p = ORIGINAL_SPECIES.filter(isParadox); expect(p).toHaveLength(20);
    for (const id of p) { expect(banned(id), id).toBe(false); expect(limited(id), id).toBe(true); }
  });
  it('no running style is a way to win by itself', () => {
    const s = [0, 1, 2, 3].map(() => [0, 0]);
    for (const c of cards(90, 21)) { const f = makeField(c); estimate(c, f, 60, 5).forEach((e, i) => { const a = s[f[i]!.style]!; a[0]! += e[0]! * f.length; a[1]!++; }); }
    for (const a of s) { expect(a[0]! / a[1]!).toBeGreaterThan(0.65); expect(a[0]! / a[1]!).toBeLessThan(1.4); }
  });
});

describe('포켓몬 레이스: 마권과 배당', () => {
  const small = makeRace({ ...makeCard(new Rng(1), [], ['hurdle']), n: 7 }), big = makeRace({ ...makeCard(new Rng(2), [], ['open']), n: 10 });
  it('seven kinds of ticket win as their names say', () => {
    const o = [4, 2, 0, 1, 3, 5, 6, 7];
    expect(hits('win', [4], o)).toBe(true); expect(hits('win', [2], o)).toBe(false);
    expect(hits('place', [0], o)).toBe(true); expect(hits('place', [1], o)).toBe(false);
    expect(hits('wide', [0, 4], o)).toBe(true); expect(hits('wide', [0, 1], o)).toBe(false);
    expect(hits('quinella', [2, 4], o)).toBe(true); expect(hits('quinella', [0, 4], o)).toBe(false);
    expect(hits('exacta', [4, 2], o)).toBe(true); expect(hits('exacta', [2, 4], o)).toBe(false);
    expect(hits('trio', [0, 2, 4], o)).toBe(true); expect(hits('trifecta', [4, 2, 0], o)).toBe(true); expect(hits('trifecta', [4, 0, 2], o)).toBe(false);
    expect(placesOf(7)).toBe(2); expect(placesOf(8)).toBe(3);
    expect(hits('place', [0], o.slice(0, 7))).toBe(false); // 7 runners: the first two only
  });
  it('the crowd puts all of each pool on some bet', () => {
    for (const q of [small, big]) for (const k of BET_KINDS) expect(allPicks(q, k).reduce((a, p) => a + crowdShare(q, k, p), 0), k).toBeCloseTo(1, 5);
  });
  it('a pool never pays more than its part of the money in it, apart from the 1.0 floor; big bets lower their own odds', () => {
    for (const q of [small, big]) for (let s = 1; s <= 25; s++) {
      const o = startRace(q, s).order;
      for (const k of BET_KINDS) for (const n of [1, 200, MAX_TICKETS]) {
        const p = dividends(q, [], o).find(d => d.kind === k)!.picks, ts = addTicket([], k, p, n), odds = oddsOf(q, k, p, ts);
        expect(odds).toBeGreaterThanOrEqual(1);
        const paid = ticketPay(q, ts, ts[0]!, o);
        if (odds > 1) expect(paid).toBeLessThanOrEqual((BETS[k].back * (poolOf(q, k) + n) * TICKET_TP) + 1);
        expect(odds).toBeLessThanOrEqual(oddsOf(q, k, p) + 1) // (the first ticket on a bet nobody made only adds to the pool);
      }
    }
  });
  it('tickets: 1,000 a race, the same bet adds up, bad picks are refused; the pay adds up', () => {
    let ts = addTicket([], 'quinella', [3, 1], 10); ts = addTicket(ts, 'quinella', [1, 3], 5);
    expect(ts).toHaveLength(1); expect(ts[0]!.n).toBe(15);
    ts = addTicket(ts, 'exacta', [1, 3], 5000); expect(ticketCount(ts)).toBe(MAX_TICKETS);
    expect(addTicket(ts, 'win', [0], 1)).toEqual(ts); expect(addTicket([], 'exacta', [2, 2], 1)).toEqual([]); expect(addTicket([], 'trio', [1, 2], 1)).toEqual([]);
    const o = startRace(big, 3).order, mine = BET_KINDS.reduce((a, k) => addTicket(a, k, o.slice(0, BETS[k].n), 3), [] as typeof ts);
    expect(racePay(big, mine, o)).toBe(mine.reduce((a, t) => a + ticketPay(big, mine, t, o), 0)); expect(racePay(big, mine, o)).toBeGreaterThan(0);
    expect(dividends(big, [], o)).toHaveLength(11); expect(dividends(small, [], startRace(small, 1).order)).toHaveLength(10);
  });
  it('words for the board', () => { expect(margin(0.005)).toBe('코차'); expect(margin(0.3)).toBe('2마신'); expect(margin(3)).toBe('대차'); expect(timeText(95.34)).toBe('1분 35.3초'); });
  it('backing the favourite, an outsider or everything loses in the long run', () => {
    const got: Record<string, number[]> = {}, add = (k: string, x: number) => (got[k] ??= []).push(x);
    cards(60, 33).forEach((c, g) => {
      const q = makeRace(c), by = q.crowd.map((_, i) => i).sort((a, b) => q.crowd[b]! - q.crowd[a]!), e = estimate(c, q.field, 300, g + 900), n = q.field.length;
      const pl = (i: number) => (e[i]![0]! + e[i]![1]! + (placesOf(n) === 3 ? e[i]![2]! : 0)) * oddsOf(q, 'place', [i]);
      add('fav', e[by[0]!]![0]! * oddsOf(q, 'win', [by[0]!])); add('mark', e[q.marks.indexOf('◎')]![0]! * oddsOf(q, 'win', [q.marks.indexOf('◎')]));
      add('fav place', pl(by[0]!)); add('outsider place', pl(by[n - 1]!)); add('favwin', e[by[0]!]![0]!);
      q.field.forEach((_, i) => add('all', e[i]![0]! * oddsOf(q, 'win', [i])));
    });
    const mean = (k: string) => got[k]!.reduce((a, b) => a + b, 0) / got[k]!.length;
    for (const k of ['fav', 'mark', 'fav place', 'outsider place', 'all']) expect(mean(k), k).toBeLessThan(0.96);
    expect(mean('fav')).toBeGreaterThan(0.65);
    expect(mean('favwin')).toBeGreaterThan(0.28); expect(mean('favwin')).toBeLessThan(0.5);
  }, 60000);
});
