// 랭크 배틀 (Pokémon Champions style ladder). Built but not open yet (RANKED_OPEN): the screen shows the ladder and the
// rules, matching stays locked until a later update (it needs server matchmaking, see docs/future-work.md).
// Ladder: 몬스터볼급 → 슈퍼볼급 → 하이퍼볼급 (4 ranks each, 100 points a rank) → 마스터볼급 (rating).
export const RANKED_OPEN = false;
/** Restricted legendaries / mythicals in a ranked team (Champions-style regulation): one. */
export const RANKED_LEGENDS: import('./facility/rules').LegendRule = 'one';

export interface RankTier { id: 'poke' | 'great' | 'ultra' | 'master'; name: string; ranks: number; ball: string }
export const RANK_TIERS: RankTier[] = [
  { id: 'poke', name: '몬스터볼급', ranks: 4, ball: 'pokeball' },
  { id: 'great', name: '슈퍼볼급', ranks: 4, ball: 'greatball' },
  { id: 'ultra', name: '하이퍼볼급', ranks: 4, ball: 'ultraball' },
  { id: 'master', name: '마스터볼급', ranks: 0, ball: 'masterball' },
];
export const RANK_POINTS = 100; // points in one rank
export const WIN_POINTS = 25, LOSS_POINTS = 20, STREAK_BONUS = 5, STREAK_MAX = 3;
/** Points where 마스터볼급 starts. */
export const MASTER_AT = RANK_TIERS.reduce((a, t) => a + t.ranks, 0) * RANK_POINTS;
export const MASTER_START = 1500, ELO_K = 32;

export interface RankState { season: string; points: number; rating: number; streak: number; wins: number; losses: number; best: number }
/** Seasons run a calendar month. */
export const seasonOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const newRank = (season = seasonOf()): RankState => ({ season, points: 0, rating: MASTER_START, streak: 0, wins: 0, losses: 0, best: 0 });

/** Where `points` stands: tier, rank (4 = lowest .. 1) and points inside the rank. */
export function rankOf(points: number): { tier: RankTier; rank: number; inRank: number; label: string } {
  let left = Math.max(0, points);
  for (const tier of RANK_TIERS) {
    if (!tier.ranks || left < tier.ranks * RANK_POINTS) {
      if (!tier.ranks) return { tier, rank: 0, inRank: 0, label: tier.name };
      const step = Math.floor(left / RANK_POINTS);
      const rank = tier.ranks - step;
      return { tier, rank, inRank: left - step * RANK_POINTS, label: `${tier.name} ${rank}랭크` };
    }
    left -= tier.ranks * RANK_POINTS;
  }
  return { tier: RANK_TIERS[RANK_TIERS.length - 1], rank: 0, inRank: 0, label: RANK_TIERS[RANK_TIERS.length - 1].name };
}
/** First point of the tier `points` is in (losses never drop you out of a tier you reached). */
const tierFloor = (points: number) => {
  let at = 0;
  for (const t of RANK_TIERS) { if (!t.ranks || points < at + t.ranks * RANK_POINTS) return at; at += t.ranks * RANK_POINTS; }
  return at;
};

/** Apply one ranked result (opponent's rating for 마스터볼급). */
export function applyResult(s: RankState, won: boolean, oppRating = MASTER_START): RankState {
  const r = { ...s };
  const master = r.points >= MASTER_AT;
  if (won) { r.wins++; r.streak = Math.max(0, r.streak) + 1; } else { r.losses++; r.streak = Math.min(0, r.streak) - 1; }
  if (master) {
    const expect = 1 / (1 + 10 ** ((oppRating - r.rating) / 400));
    r.rating = Math.round(r.rating + ELO_K * ((won ? 1 : 0) - expect));
  } else if (won) {
    r.points += WIN_POINTS + STREAK_BONUS * Math.min(STREAK_MAX, r.streak - 1);
    if (r.points >= MASTER_AT) { r.points = MASTER_AT; r.rating = MASTER_START; }
  } else if (rankOf(r.points).tier.id !== 'poke') {
    r.points = Math.max(tierFloor(r.points), r.points - LOSS_POINTS);
  }
  r.best = Math.max(r.best, r.points);
  return r;
}

/** A new season starts one tier lower (몬스터볼급 stays at its start). */
export function seasonReset(s: RankState, season = seasonOf()): RankState {
  if (s.season === season) return s;
  const floor = tierFloor(Math.min(s.points, MASTER_AT));
  let prev = 0, at = 0;
  for (const t of RANK_TIERS) { if (at >= floor) break; prev = at; at += t.ranks * RANK_POINTS; }
  return { ...newRank(season), points: floor > 0 ? prev : 0 };
}
