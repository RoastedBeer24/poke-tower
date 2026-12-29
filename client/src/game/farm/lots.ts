// Where a building of the new farm may stand (the yard of data/farmplan.json): on open yard cells, over no other building and no furniture, every door front free and every door reached from the taxi stand.
import { BUILDS, PLAN, doorOf } from './build';
import type { BuildId, FarmSave } from './types';

const key = (x: number, y: number) => `${x},${y}`;
export const lotCells = (b: BuildId, x: number, y: number): [number, number][] => { const d = BUILDS[b], out: [number, number][] = []; for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) out.push([x + i, y + j]); return out; };
/** The cells every building stands on (all but `skip`). */
export function builtCells(f: Pick<FarmSave, 'build'>, skip?: BuildId): Set<string> { const s = new Set<string>(); for (const b of Object.keys(f.build) as BuildId[]) if (b !== skip) for (const c of lotCells(b, f.build[b]!.x, f.build[b]!.y)) s.add(key(c[0], c[1])); return s; }
const yard = (x: number, y: number) => PLAN.yard[y]?.[x] === '1';
/** Why it can't stand there ('' = it can). `taken` = furniture cells "x,y". */
export function lotWhy(f: Pick<FarmSave, 'build'>, b: BuildId, x: number, y: number, taken: ReadonlySet<string>): string {
  const others = builtCells(f, b), mine = new Set(lotCells(b, x, y).map(c => key(c[0], c[1])));
  for (const [i, j] of lotCells(b, x, y)) { if (!yard(i, j)) return '건물 구역 밖이에요.'; if (others.has(key(i, j))) return '다른 건물과 겹쳐요.'; if (taken.has(key(i, j))) return '가구가 놓여 있어요.'; if (i === PLAN.taxi[0] && j >= PLAN.taxi[1] - 1) return '택시가 서는 자리예요.'; }
  const next = { build: { ...f.build, [b]: { lv: 1, x, y } } }, shut = (i: number, j: number) => others.has(key(i, j)) || mine.has(key(i, j)) || taken.has(key(i, j));
  const fronts = (Object.keys(next.build) as BuildId[]).map(q => ({ q, at: doorOf(next, q) }));
  for (const d of fronts) if (shut(d.at[0], d.at[1])) return d.q === b ? '문 앞이 막혀요.' : `${BUILDS[d.q].name}의 문 앞을 막아요.`;
  // every front can be walked to from the taxi: a flood fill over the yard and the paths round it
  const seen = new Set<string>(), go: [number, number][] = [[PLAN.taxi[0], PLAN.taxi[1] + 1]]; const box = [24, 10, 52, 37];
  while (go.length) { const [i, j] = go.pop()!; const k = key(i, j); if (seen.has(k) || i < box[0]! || j < box[1]! || i > box[2]! || j > box[3]! || shut(i, j)) continue; seen.add(k); go.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  for (const d of fronts) if (!seen.has(key(d.at[0], d.at[1]))) return d.q === b ? '문까지 갈 길이 없어요.' : `${BUILDS[d.q].name}까지 가는 길이 막혀요.`;
  return '';
}
/** The first free place (rows from the north). */
export function freeLot(f: Pick<FarmSave, 'build'>, b: BuildId, taken: ReadonlySet<string>): [number, number] | null {
  for (let gap = 1; gap >= 0; gap--) for (let y = 14; y < 32; y++) for (let x = 26; x < 50; x++) if (yard(x, y) && !lotWhy(f, b, x, y, taken) && (!gap || !near(f, b, x, y))) return [x, y]; return null;
}
const near = (f: Pick<FarmSave, 'build'>, b: BuildId, x: number, y: number) => { const s = builtCells(f, b); for (let j = y - 1; j <= y + BUILDS[b].h + 1; j++) for (let i = x - 1; i <= x + BUILDS[b].w; i++) if (s.has(key(i, j))) return true; return false; };
/** The drawing of a building at its step. */
/** The building's body as it looks now: under snow in winter. */
export const prefabNow = (b: BuildId, lv: number, winter: boolean, has: object) => { const k = prefabFor(b, lv), w = `${k}_winter`; return winter && w in has ? w : k; };
export const prefabFor = (b: BuildId, lv: number) => { const g = BUILDS[b].gfx; return g[Math.min(g.length, Math.max(1, lv)) - 1]!; };
