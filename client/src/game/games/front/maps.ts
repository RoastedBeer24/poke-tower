// 전선: a field. Rows of cells: the same text is what tools/tdplaces draws the picture from, where one may stand and where the foes walk.
//   # nothing   . ground one can stand on and walk over   : road (walked, never stood on)   ^ 언덕 (stood on, never walked)   R where foes come in   B what is defended
//   g 풀숲 (ground; whoever stands in it is not shot at unless it blocks)   ~ water (walked slowly; only Water types stand in it)   o 구덩이 (a foe pushed in is gone)   l lava (burns foes that cross and whoever stands there)
//   i ice (foes slide faster)   q deep sand (foes are slow)   e 전기 장벽 (on and off: a foe crossing while it is on is shocked)
export interface Cell { walk: boolean; put: 'ground' | 'high' | null; slow?: number; ail?: [string, number]; pit?: boolean; bush?: boolean; water?: boolean; gate?: boolean }
export const CELLS: Record<string, Cell> = {
  '#': { walk: false, put: null }, '.': { walk: true, put: 'ground' }, ':': { walk: true, put: null }, '^': { walk: false, put: 'high' }, R: { walk: true, put: null }, B: { walk: true, put: null },
  g: { walk: true, put: 'ground', bush: true }, '~': { walk: true, put: 'ground', slow: 0.75, water: true }, o: { walk: false, put: null, pit: true }, l: { walk: true, put: 'ground', ail: ['brn', 260] }, i: { walk: true, put: 'ground', slow: 1.4 }, q: { walk: true, put: 'ground', slow: 0.7 },
  e: { walk: true, put: null, gate: true, ail: ['par', 520] },
};
export interface FrontMap { id: string; ko: string; theme: string; rows: string[]; /** each route: the cells a foe goes by, in order (straight lines between them) */ routes: [number, number][][] }
export const cellAt = (m: FrontMap, x: number, y: number): Cell => CELLS[m.rows[y]?.[x] ?? '#'] ?? CELLS['#']!;
export const charAt = (m: FrontMap, x: number, y: number): string => m.rows[y]?.[x] ?? '#';
export const mapW = (m: FrontMap) => m.rows[0]!.length, mapH = (m: FrontMap) => m.rows.length;
/** Every cell a route passes, in order (each once in a row). */
export function routeCells(r: [number, number][]): [number, number][] {
  const out: [number, number][] = [[r[0]![0], r[0]![1]]];
  for (let i = 1; i < r.length; i++) { let [x, y] = r[i - 1]!; const [tx, ty] = r[i]!; while (x !== tx || y !== ty) { x += Math.sign(tx - x); y += Math.sign(ty - y); out.push([x, y]); } }
  return out;
}
/** What is wrong with a map, if anything: a route off the road, a turn that is not straight, no way in or out. */
export function mapProblem(m: FrontMap): string | null {
  const w = mapW(m); if (m.rows.some(r => r.length !== w)) return 'rows differ'; if (!m.routes.length) return 'no route';
  for (const r of m.routes) {
    if (charAt(m, r[0]![0], r[0]![1]) !== 'R') return `route starts at ${r[0]}`; const e = r[r.length - 1]!; if (charAt(m, e[0], e[1]) !== 'B') return `route ends at ${e}`;
    for (let i = 1; i < r.length; i++) if (r[i]![0] !== r[i - 1]![0] && r[i]![1] !== r[i - 1]![1]) return `route turns askew at ${r[i]}`;
    for (const [x, y] of routeCells(r)) if (!cellAt(m, x, y).walk) return `route off the road at ${x},${y}`;
  }
  return null;
}
/** Fields both games may use. The tower defense's own are in game/games/defense. */
export const MAPS: Record<string, FrontMap> = {
  meadow: { id: 'meadow', ko: '바람 부는 초원', theme: 'meadow', rows: [
    '#############',
    'R:......^^^^#',
    '#^^^^^^.^^^^#',
    '#^.......^^^#',
    '#^.^^^^^^^^^#',
    '#^.........:B',
    '#############'], routes: [[[0, 1], [7, 1], [7, 3], [2, 3], [2, 5], [12, 5]]] },
};
