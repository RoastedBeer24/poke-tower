// Per-Pokemon lifetime records: where it joined, knockouts and tower clears.
import type { Mon, Run } from './types';
import { REGIONS } from './regions';

/** Remember where a Pokemon joined (only the first time). */
export function markOrigin(m: Mon, from: string) {
  if (m.rec?.from) return;
  m.rec = { ...m.rec, from, at: Date.now() };
}
/** "관동 스테이지 2 · 5층" for the current run position. */
export function runPlace(run: Run): string {
  const floor = run.pos ? run.map.nodes[run.pos].row + 1 : 0;
  return `${REGIONS[run.region].name} 스테이지 ${run.stage}${floor ? ` · ${floor}층` : ''}`;
}
export function addKo(m: Mon) {
  m.rec = { ...m.rec, kos: (m.rec?.kos ?? 0) + 1 };
}
export function addClear(m: Mon) {
  m.rec = { ...m.rec, clears: (m.rec?.clears ?? 0) + 1 };
}
/** Lines for the Pokemon detail screens. */
export function recordLines(m: Mon): string[] {
  const r = m.rec;
  const out: string[] = [];
  if (r?.from) out.push(`만난 곳: ${r.from}${r.at ? ` (${new Date(r.at).toLocaleDateString('ko-KR')})` : ''}`);
  out.push(`쓰러뜨린 포켓몬 ${r?.kos ?? 0}마리 · 함께 정복 ${r?.clears ?? 0}회`);
  if (r?.battles) out.push(`시설·대전 ${r.battles}전 ${r.wins ?? 0}승 (승률 ${Math.round(100 * (r.wins ?? 0) / r.battles)}%) · 최고 ${r.streak ?? 0}연승`);
  return out;
}
