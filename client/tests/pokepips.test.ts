import { describe, expect, it } from 'vitest';
import {
  PIPS_LEVELS, answerPlaced, condText, condsFor, countPips, coverOf, groupMeets, makePips, meets, pipsDailySeed, pipsMon, pipsPay, pipsPool, pipsSolved,
  placeProblem, regionStates, type PipsLevel, type Placed,
} from '../src/game/games/pokepips';
import { species } from '../src/game/dex';

describe('포케핍스', () => {
  it('reads the Pokemon facts the conditions ask about', () => {
    const ids = new Set(pipsPool().map(m => m.id));
    expect(ids.has('rattataalola') && ids.has('ursalunabloodmoon')).toBe(true);
    expect([...ids].some(id => /Mega|Pomona|Gmax/.test(species(id).forme ?? ''))).toBe(false);
    expect(pipsMon('rattataalola').gen).toBe(1);
    expect(pipsMon('goodrahisui').gen).toBe(6);
    expect(pipsMon('ursalunabloodmoon').gen).toBe(9);
    expect(meets({ k: 'item', item: 'thunderstone' }, pipsMon('raichu'))).toBe(true);
    expect(meets({ k: 'item', item: 'thunderstone' }, pipsMon('pikachu'))).toBe(false);
    expect(meets({ k: 'trade' }, pipsMon('alakazam'))).toBe(true);
    expect(meets({ k: 'trade' }, pipsMon('kadabra'))).toBe(false);
    expect(meets({ k: 'evio', yes: true }, pipsMon('monferno'))).toBe(true);
    expect(meets({ k: 'evio', yes: false }, pipsMon('heracross'))).toBe(true);
    expect(meets({ k: 'baby' }, pipsMon('pichu'))).toBe(true);
    expect(meets({ k: 'x4', t: 'Grass' }, pipsMon('swampert'))).toBe(true);
    expect(meets({ k: 'x14', t: 'Fighting' }, pipsMon('crobat'))).toBe(true); // Poison/Flying: x0.5 x0.5
    expect(meets({ k: 'x14', t: 'Fighting' }, pipsMon('zubat'))).toBe(true);
    expect(meets({ k: 'x14', t: 'Fire' }, pipsMon('charizard'))).toBe(false);
  });

  it('checks relations as the site words them', () => {
    const m = (id: string) => pipsMon(id);
    expect(groupMeets({ k: 'sameType' }, [m('muk'), m('beedrill'), m('gengar')])).toBe(true); // all Poison
    expect(groupMeets({ k: 'sameType' }, [m('quagsire'), m('marill')])).toBe(true); // Water
    expect(groupMeets({ k: 'sameType' }, [m('pikachu'), m('marill')])).toBe(false);
    expect(groupMeets({ k: 'diffType' }, [m('pikachu'), m('marill')])).toBe(true);
    expect(groupMeets({ k: 'diffType' }, [m('quagsire'), m('marill')])).toBe(false);
    expect(groupMeets({ k: 'sameGen' }, [m('pikachu'), m('mew')])).toBe(true);
    expect(groupMeets({ k: 'diffGen' }, [m('pikachu'), m('mew')])).toBe(false);
    expect(groupMeets({ k: 'diffGen' }, [m('pikachu'), m('chikorita'), m('treecko')])).toBe(true);
    expect(condsFor([m('pikachu')]).some(c => c.k === 'sameType')).toBe(false); // no relations on one cell
    expect(condText({ k: 'item', item: 'thunderstone' })).toBe('천둥의돌로 진화함');
    expect(condText({ k: 'gen', op: '<=', g: 4 })).toBe('4세대 이하');
  });

  const seeds = (lv: PipsLevel) => (lv === 'normal' ? 12 : 5);
  it('makes boards of the right size with exactly one placement', () => {
    for (const lv of ['normal', 'hard'] as PipsLevel[]) {
      const L = PIPS_LEVELS[lv];
      for (let s = 1; s <= seeds(lv); s++) {
        const p = makePips(lv, s * 7907);
        expect(p.dominoes.length).toBe(L.dominoes);
        expect(p.cells.length).toBe(L.dominoes * 2);
        expect(p.conds.length).toBeGreaterThanOrEqual(L.regions[0]);
        expect(p.conds.length).toBeLessThanOrEqual(L.regions[1]);
        // every region joined and never holding both cells of an answer domino
        for (const [a, b] of p.answer) expect(p.region[p.cells.indexOf(a)]).not.toBe(p.region[p.cells.indexOf(b)]);
        // a one-cell region has no relation, and its condition fits at least two of the board's Pokemon
        const board = p.dominoes.flat().map(pipsMon);
        p.conds.forEach((c, r) => {
          if (p.region.filter(x => x === r).length > 1 || c.k === 'free') return;
          expect(['sameType', 'sameGen', 'diffType', 'diffGen']).not.toContain(c.k);
          expect(board.filter(m => meets(c, m)).length).toBeGreaterThanOrEqual(2);
        });
        expect(pipsSolved(p, answerPlaced(p))).toBe(true);
        expect(countPips(p, 2, 1e8)).toBe(1);
      }
    }
  });

  it('is fast enough and the same for the same seed (dailies)', () => {
    const t = performance.now();
    const a = makePips('hard', pipsDailySeed(20000, 'hard'));
    expect(performance.now() - t).toBeLessThan(5000);
    expect(makePips('hard', pipsDailySeed(20000, 'hard'))).toEqual(a);
    expect(pipsDailySeed(20000, 'normal')).not.toBe(pipsDailySeed(20000, 'hard'));
  });

  it('places, refuses overlaps and the board edge, and judges regions only when full', () => {
    const p = makePips('normal', 4242);
    const empty: Placed[] = p.dominoes.map(() => ({ at: null, rot: 0 }));
    expect(regionStates(p, empty).every(s => s === 'open')).toBe(true);
    const ans = answerPlaced(p);
    ans.forEach((pl, d) => expect(coverOf(p, pl.at!, pl.rot)).toEqual(p.answer[d]));
    const one = empty.slice(); one[0] = ans[0]!;
    expect(placeProblem(p, one, 1, ans[0]!.at!, ans[0]!.rot)).toBe('overlap');
    expect(placeProblem(p, one, 0, ans[0]!.at!, ans[0]!.rot)).toBe(''); // moving onto itself
    const outside = Array.from({ length: p.w * p.h }, (_, g) => g).find(g => !p.cells.includes(g));
    if (outside !== undefined) expect(placeProblem(p, empty, 0, outside, 0)).toBe('out');
    expect(pipsSolved(p, empty)).toBe(false);
    // a domino turned around breaks the answer (the generator rules that out)
    const turned = ans.slice(); turned[0] = { at: p.answer[0]![1], rot: (ans[0]!.rot + 2) % 4 };
    expect(coverOf(p, turned[0]!.at!, turned[0]!.rot)).toEqual([p.answer[0]![1], p.answer[0]![0]]);
    expect(pipsSolved(p, turned)).toBe(false);
  });

  it('pays by difficulty and time, dailies a quarter more', () => {
    expect(pipsPay('normal', 240, false)).toBe(560);
    expect(pipsPay('hard', 600, true)).toBe(1750);
    expect(pipsPay('hard', 99999, false)).toBe(700);
  });
});
