// 메타몽 주사위 (sic bo): three dice. Bets and what they return (stake included), as on a Macau table:
// big (11-17) / small (4-10) x2, both lost on any triple; a number x2 / x3 / x4 for one / two / three dice showing it;
// a total 4-17 (x61 down to x7); a double (two of a number) x11; a given triple x181; any triple x31.
export type SicBet = string; // 'big' | 'small' | 'n:<1-6>' | 't:<4-17>' | 'dbl:<1-6>' | 'tri:<1-6>' | 'anytri'
export const TOTAL_MULT: Record<number, number> = { 4: 61, 5: 31, 6: 18, 7: 13, 8: 9, 9: 7, 10: 7, 11: 7, 12: 7, 13: 9, 14: 13, 15: 18, 16: 31, 17: 61 };
export const SIC_CHIPS = [10, 50, 100, 500] as const;
export const SIC_MAX = 5000;
export type Dice = [number, number, number];
export const rollDice = (r: () => number = Math.random): Dice => [0, 0, 0].map(() => 1 + Math.floor(r() * 6)) as Dice;
const isTriple = (d: Dice) => d[0] === d[1] && d[1] === d[2];
/** What one bet returns per TP staked on these dice (0 = lost). */
export function sicMult(bet: SicBet, d: Dice): number {
  const sum = d[0] + d[1] + d[2];
  const count = (k: number) => d.filter(x => x === k).length;
  if (bet === 'big') return !isTriple(d) && sum >= 11 ? 2 : 0;
  if (bet === 'small') return !isTriple(d) && sum <= 10 ? 2 : 0;
  if (bet === 'anytri') return isTriple(d) ? 31 : 0;
  const [kind, v] = bet.split(':') as [string, string];
  const k = Number(v);
  if (kind === 'n') { const c = count(k); return c ? 1 + c : 0; }
  if (kind === 't') return sum === k ? TOTAL_MULT[k] ?? 0 : 0;
  if (kind === 'dbl') return count(k) >= 2 ? 11 : 0;
  if (kind === 'tri') return count(k) === 3 ? 181 : 0;
  return 0;
}
export function sicPay(bets: Record<SicBet, number>, d: Dice): number {
  let out = 0;
  for (const [k, v] of Object.entries(bets)) if (v > 0) out += v * sicMult(k, d);
  return Math.round(out);
}
export function sicLabel(bet: SicBet): string {
  if (bet === 'big') return '대 (11~17)';
  if (bet === 'small') return '소 (4~10)';
  if (bet === 'anytri') return '아무 트리플';
  const [kind, v] = bet.split(':');
  return kind === 'n' ? `숫자 ${v}` : kind === 't' ? `합 ${v}` : kind === 'dbl' ? `${v} 더블` : kind === 'tri' ? `${v} 트리플` : bet;
}
