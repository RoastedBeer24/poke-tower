import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { noteBattle, topUsage, WIN_RIBBONS } from '../src/game/growth';
import { addTp, tpSummary, logTp, TP_LOG_DAYS } from '../src/game/tp';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { applySpPreset, buySp, deposit, storageOf, spUsed, SP_TOTAL } from '../src/game/storage';

const meta = () => ({ tp: 100000 } as unknown as Meta);

describe('TP 수첩', () => {
  it('logs net TP by source and day, keeps two weeks', () => {
    const mt = meta();
    addTp(mt, 500, 'facility');
    addTp(mt, 30, 'quiz');
    addTp(mt, -200, 'stocks');
    addTp(mt, 700, 'stocks');
    addTp(mt, 1000); // no source: not logged
    expect(tpSummary(mt)).toEqual({ facility: 500, quiz: 30, stocks: 500 });
    for (let d = 0; d < 30; d++) logTp(mt, 'dig', 1, 100 + d);
    expect(mt.tpLog!.length).toBe(TP_LOG_DAYS);
    expect(tpSummary(mt, 7, 129).dig).toBe(7);
  });
});

describe('성장 기록 / 사용 통계', () => {
  it('counts battles and wins per mode and on the box Pokemon, with ribbons', () => {
    const mt = meta();
    deposit(mt, [createMon('garchomp', { level: 50, rng: new Rng(1) }), createMon('rotomwash', { level: 50, rng: new Rng(2) })]);
    const team = storageOf(mt).mons.map(m => structuredClone(m));
    for (let i = 0; i < 10; i++) noteBattle(mt, 'tower', team, true, i + 1);
    noteBattle(mt, 'tower', team, false, 0);
    const g = storageOf(mt).mons[0];
    expect(g.rec?.battles).toBe(11);
    expect(g.rec?.wins).toBe(10);
    expect(g.rec?.streak).toBe(10);
    expect(g.ribbons).toContain(WIN_RIBBONS[0][1]);
    expect(g.ribbons).toContain('7연승 리본');
    expect(topUsage(mt, 'tower')[0]).toEqual(['garchomp', 11, 10]);
    noteBattle(mt, 'climb', team, true);
    expect(storageOf(mt).mons[0].rec?.battles).toBe(11); // the climb doesn't count on box records
    expect(topUsage(mt, 'climb').length).toBe(2);
  });
  it('stat point presets fill what was bought', () => {
    const mt = meta();
    deposit(mt, [createMon('garchomp', { level: 50, rng: new Rng(1) })]);
    const m = storageOf(mt).mons[0];
    buySp(mt, m, SP_TOTAL);
    applySpPreset(m, ['atk', 'spe', 'hp']);
    expect(m.sp).toMatchObject({ atk: 32, spe: 32, hp: 2 });
    expect(spUsed(m)).toBe(SP_TOTAL);
    expect(m.evs.atk).toBe(252);
  });
});
