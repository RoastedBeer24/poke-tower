// 텍사스 홀덤: heads-up fixed-limit against the dealer. Blinds 5/10, bets 10 before the turn and 20 after, four bets a
// round at most. The player buys in with TP and cashes the chips back when leaving the table.
import { deck, type PCard } from './cards';

export const HE_BUYIN = 300;
export const HE_HOUSE = 600; // the dealer's stack: break it and the table closes for the round
export const HE_SB = 5, HE_BB = 10, HE_CAP = 4;
/** Table stakes (free stakes, 2026-12): the buy-in, the dealer's stack, blinds and bets all x the table's unit. */
export const HE_UNITS = [1, 10, 100, 1000] as const;
export const betSize = (street: number) => (street >= 2 ? 20 : 10);
export const STREET_KO = ['프리플롭', '플롭', '턴', '리버'];
export const HAND_KO = ['하이 카드', '원 페어', '투 페어', '트리플', '스트레이트', '플러시', '풀하우스', '포카드', '스트레이트 플러시'];

/** A comparable score for the best five of these cards: [category, ...tiebreak ranks]. */
export function handScore(cards: PCard[]): number[] {
  const counts = new Map<number, number>();
  for (const c of cards) counts.set(c.r, (counts.get(c.r) ?? 0) + 1);
  const bySuit = new Map<string, number[]>();
  for (const c of cards) bySuit.set(c.s, [...(bySuit.get(c.s) ?? []), c.r]);
  const straightTop = (ranks: number[]): number => {
    const u = new Set(ranks);
    if (u.has(14)) u.add(1);
    for (let top = 14; top >= 5; top--) if ([0, 1, 2, 3, 4].every(k => u.has(top - k))) return top;
    return 0;
  };
  for (const rs of bySuit.values()) if (rs.length >= 5) { const t = straightTop(rs); if (t) return [8, t]; }
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const desc = [...counts.keys()].sort((a, b) => b - a);
  if (groups[0]![1] === 4) return [7, groups[0]![0], desc.find(r => r !== groups[0]![0])!];
  if (groups[0]![1] === 3 && (groups[1]?.[1] ?? 0) >= 2) return [6, groups[0]![0], groups[1]![0]];
  for (const rs of bySuit.values()) if (rs.length >= 5) return [5, ...rs.sort((a, b) => b - a).slice(0, 5)];
  const st = straightTop(desc);
  if (st) return [4, st];
  if (groups[0]![1] === 3) return [3, groups[0]![0], ...desc.filter(r => r !== groups[0]![0]).slice(0, 2)];
  if (groups[0]![1] === 2 && groups[1]?.[1] === 2) {
    const [a, b] = [groups[0]![0], groups[1]![0]];
    return [2, a, b, desc.find(r => r !== a && r !== b)!];
  }
  if (groups[0]![1] === 2) return [1, groups[0]![0], ...desc.filter(r => r !== groups[0]![0]).slice(0, 3)];
  return [0, ...desc.slice(0, 5)];
}
export function cmpScore(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? 0) - (b[i] ?? 0); if (d) return d; }
  return 0;
}
/** Chance to win (ties half) with `hole` on `board` against one random hand, by `n` random run-outs. */
export function equity(hole: PCard[], board: PCard[], n = 300, r: () => number = Math.random): number {
  const used = new Set([...hole, ...board].map(c => c.r + c.s));
  const rest = deck(1, r).filter(c => !used.has(c.r + c.s));
  let score = 0;
  for (let k = 0; k < n; k++) {
    // partial shuffle: the 2 + (5 - board) cards we need
    const need = 2 + 5 - board.length;
    for (let i = 0; i < need; i++) { const j = i + Math.floor(r() * (rest.length - i)); [rest[i], rest[j]] = [rest[j]!, rest[i]!]; }
    const opp = rest.slice(0, 2), run = [...board, ...rest.slice(2, need)];
    const d = cmpScore(handScore([...hole, ...run]), handScore([...opp, ...run]));
    score += d > 0 ? 1 : d === 0 ? 0.5 : 0;
  }
  return score / n;
}

export type Act = 'fold' | 'check' | 'call' | 'bet' | 'raise';
/** The dealer's move: equity against pot odds, with a little bluffing and slow-playing. */
export function dealerAct(o: { hole: PCard[]; board: PCard[]; toCall: number; pot: number; raises: number; street: number }, r: () => number = Math.random): Act {
  const eq = equity(o.hole, o.board, 250, r);
  const bet = betSize(o.street);
  const canRaise = o.raises < HE_CAP;
  const bluff = r() < 0.08;
  if (o.toCall === 0) {
    if ((eq > 0.62 || bluff) && canRaise) return r() < 0.15 && eq > 0.85 ? 'check' : 'bet';
    return 'check';
  }
  const odds = o.toCall / (o.pot + o.toCall);
  if (eq > 0.7 && canRaise && r() < 0.75) return 'raise';
  if (eq >= odds + 0.04 || (o.street === 0 && eq > 0.4) || r() < 0.05) return 'call';
  void bet;
  return 'fold';
}
