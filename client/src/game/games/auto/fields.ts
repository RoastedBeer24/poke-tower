// 오토배틀: the fields a game is played on, in the shared battle's own form (front maps.ts: `.` ground one stands on and foes walk
// over, `:` road only, `^` 언덕 for those who stand high, R where foes come in, B what is defended). One is the shared `meadow`.
import { MAPS, mapProblem, type FrontMap } from '../front';

const F = (id: string, ko: string, theme: string, rows: string[], routes: [number, number][][]): FrontMap => ({ id, ko, theme, rows, routes });
export const FIELDS: FrontMap[] = [
  MAPS.meadow!,
  F('auto_fork', '두 갈래 길', 'meadow', [
    '#############',
    'R:....^^^^^^#',
    '#^^^^.^^^^^^#',
    '#^^^^......:B',
    '#^^^^.^^^^^^#',
    'R:....^^^^^^#',
    '#############'], [[[0, 1], [5, 1], [5, 3], [12, 3]], [[0, 5], [5, 5], [5, 3], [12, 3]]]),
  F('auto_twin', '쌍둥이 길', 'meadow', [
    '#############',
    'R:...^^^...:B',
    '#^^^.^^^.^^^#',
    '#^^^.....^^^#',
    '#^^^.^^^.^^^#',
    'R:...^^^...:B',
    '#############'], [[[0, 1], [4, 1], [4, 3], [8, 3], [8, 1], [12, 1]], [[0, 5], [4, 5], [4, 3], [8, 3], [8, 5], [12, 5]]]),
  F('auto_ridge', '굽이진 언덕길', 'meadow', [
    'R:........^^#',
    '#^^^^^^^^.^^#',
    '#^^.......^^#',
    '#^^.^^^^^^^^#',
    '#^^.......^^#',
    '#^^^^^^^^.^^#',
    '#^^^^^^^^..:B'], [[[0, 0], [9, 0], [9, 2], [3, 2], [3, 4], [9, 4], [9, 6], [12, 6]]]),
];
for (const f of FIELDS) { const why = mapProblem(f); if (why) throw new Error(`auto field ${f.id}: ${why}`); }
export const FIELD_IDS = FIELDS.map(f => f.id);
export const fieldOfId = (id: string): FrontMap => FIELDS.find(f => f.id === id) ?? FIELDS[0]!;
