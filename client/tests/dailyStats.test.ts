// Admin stats: the client's daily summaries (game/dailyStats.ts) and the server's checks and per-day sums
// (server/src/stats.ts).
import { describe, it, expect } from 'vitest';
import { daySummary, summariesToSend, summaryPrint } from '../src/game/dailyStats';
import { noteStat, noteUse, USE_LOG_DAYS } from '../src/game/stats';
import { logTp } from '../src/game/tp';
import { noteBattle } from '../src/game/growth';
import { checkDay, cleanCounts, sumDays } from '../../server/src/stats';
import type { Meta } from '../src/game/types';

const D = 20_800;
const meta = (): Meta => ({ seen: [], caught: [], starters: [], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0 });

describe('daily summaries (client)', () => {
  it('collects TP by source and plays by content per day', () => {
    const m = meta();
    logTp(m, 'slots', 500, D);
    logTp(m, 'slots', -200, D);
    logTp(m, 'climb', 3000, D - 1);
    noteUse(m, 'play:blackjack', 1, D);
    noteUse(m, 'play:blackjack', 2, D);
    noteUse(m, 'dig', 1, D - 1);
    expect(daySummary(m, D)).toEqual({ day: D, tp: { slots: 300 }, use: { 'play:blackjack': 3 } });
    expect(daySummary(m, D - 1)).toEqual({ day: D - 1, tp: { climb: 3000 }, use: { dig: 1 } });
    expect(daySummary(m, D - 2)).toBeNull();
  });

  it('noteStat and noteBattle count as plays of today', () => {
    const m = meta();
    noteStat(m, 'play:picross');
    noteBattle(m, 'tower', [], true);
    const row = Object.values(m.useLog ?? {})[0];
    expect(row).toEqual({ 'play:picross': 1, 'battle:tower': 1 });
    expect(m.stats).toEqual({ 'play:picross': 1 });
  });

  it('keeps a week of plays and sends only the days that changed', () => {
    const m = meta();
    for (let d = D - 10; d <= D; d++) noteUse(m, 'quiz', 1, d);
    expect(Object.keys(m.useLog!).map(Number)).toEqual(Array.from({ length: USE_LOG_DAYS }, (_, i) => D - USE_LOG_DAYS + 1 + i));
    const all = summariesToSend(m, {}, D);
    expect(all.map(s => s.day)).toEqual(Object.keys(m.useLog!).map(Number));
    const sent = Object.fromEntries(all.map(s => [s.day, summaryPrint(s)]));
    expect(summariesToSend(m, sent, D)).toEqual([]);
    noteUse(m, 'quiz', 1, D);
    expect(summariesToSend(m, sent, D).map(s => s.day)).toEqual([D]);
  });
});

describe('daily stats (server)', () => {
  it('cleans uploads', () => {
    expect(cleanCounts({ climb: 10.4, 'play:slots': 3, 'bad key!': 5, zero: 0, str: 'x', inf: Infinity })).toEqual({ climb: 10, 'play:slots': 3 });
    expect(cleanCounts([1])).toBeNull();
    expect(checkDay({ day: D, tp: { climb: 1 }, use: {} }, D)).toEqual({ day: D, tp: { climb: 1 }, use: {} });
    expect(checkDay({ day: D + 1, tp: {}, use: {} }, D)).not.toHaveProperty('error'); // a timezone ahead of UTC
    expect(checkDay({ day: D + 2, tp: {}, use: {} }, D)).toHaveProperty('error');
    expect(checkDay({ day: D - 30, tp: {}, use: {} }, D)).toHaveProperty('error');
    expect(checkDay({ day: 'x' }, D)).toHaveProperty('error');
    expect(checkDay({ day: D, tp: 5 }, D)).toHaveProperty('error');
  });

  it('sums every player per day, newest first, counting players', () => {
    const rows = [
      { day: D, tp: JSON.stringify({ climb: 100, slots: -50 }), use: JSON.stringify({ 'play:slots': 4 }) },
      { day: D, tp: JSON.stringify({ climb: 300 }), use: JSON.stringify({ 'play:slots': 1, dig: 2 }) },
      { day: D - 1, tp: '{}', use: JSON.stringify({ dig: 1 }) },
      { day: D - 1, tp: 'not json', use: '{}' },
    ];
    expect(sumDays(rows)).toEqual([
      { day: D, users: 2, tp: { climb: 400, slots: -50 }, use: { 'play:slots': 5, dig: 2 } },
      { day: D - 1, users: 2, tp: {}, use: { dig: 1 } },
    ]);
  });
});
