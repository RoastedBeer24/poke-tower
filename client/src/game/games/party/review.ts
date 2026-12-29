// 경기 돌아보기, the reading of it (shown by ui/components/party/Review.tsx).
import { rankOf, ranking, type Match } from './match';
import { iga } from '../../battle/josa';

/** places after each round, and at the very end: [column][seat] */
export function placesOf(m: Match): number[][] { const l = (m.log ?? []).map(r => [0, 1, 2, 3].map(k => 1 + [0, 1, 2, 3].filter(j => r[j * 2]! > r[k * 2]! || (r[j * 2] === r[k * 2] && r[j * 2 + 1]! > r[k * 2 + 1]!)).length)); return [...l, [0, 1, 2, 3].map(k => rankOf(m, k))]; }
/** the one sentence of the match */
export function turningPoint(m: Match, cols = placesOf(m)): string {
  const w = ranking(m)[0]!, n = cols.length - 1, name = iga(m.p[w]!.name); let r = n; while (r > 0 && cols[r - 1]![w] === 1) r--;
  if (r === 0) return `${name} 처음부터 끝까지 1등 자리를 지켰어요.`; if (r === n) return `${name} 마지막 보너스 리본으로 뒤집었어요!`; const from = cols[r - 1]![w]!;
  return `승부처는 ${r + 1}라운드! ${name} ${from}위에서 1위로 올라서 끝까지 지켰어요.`;
}
