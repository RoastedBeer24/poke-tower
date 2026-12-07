import { describe, it, expect } from 'vitest';
import { rankOf, applyResult, newRank, seasonReset, MASTER_AT, RANKED_OPEN, RANK_POINTS } from '../src/game/rank';

describe('ranked ladder (locked)', () => {
  it('is not open yet', () => expect(RANKED_OPEN).toBe(false));
  it('ranks count down inside a tier', () => {
    expect(rankOf(0).label).toBe('몬스터볼급 4랭크');
    expect(rankOf(399).label).toBe('몬스터볼급 1랭크');
    expect(rankOf(400).label).toBe('슈퍼볼급 4랭크');
    expect(rankOf(MASTER_AT).label).toBe('마스터볼급');
  });
  it('wins climb with a streak bonus, losses never drop a tier', () => {
    let s = newRank('2026-12');
    s = applyResult(s, true); s = applyResult(s, true); s = applyResult(s, true);
    expect(s.points).toBe(25 + 30 + 35);
    s = applyResult(s, false);
    expect(s.points).toBe(90); // no loss in 몬스터볼급
    s = { ...s, points: 4 * RANK_POINTS + 5 };
    s = applyResult(s, false);
    expect(s.points).toBe(4 * RANK_POINTS);
  });
  it('마스터볼급 uses a rating', () => {
    let s = { ...newRank('2026-12'), points: MASTER_AT };
    s = applyResult(s, true, 1500);
    expect(s.rating).toBe(1516);
    expect(s.points).toBe(MASTER_AT);
  });
  it('a new season starts one tier lower', () => {
    expect(seasonReset({ ...newRank('2026-11'), points: MASTER_AT }, '2026-12').points).toBe(8 * RANK_POINTS); // 하이퍼볼급
    expect(seasonReset({ ...newRank('2026-11'), points: 450 }, '2026-12').points).toBe(0);
    expect(seasonReset({ ...newRank('2026-11'), points: 50 }, '2026-12').points).toBe(0);
  });
});
