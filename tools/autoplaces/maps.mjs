// 오토배틀's fields. One field = the picture AND the cells: `rows` is what the painter draws from and what the game reads (client/src/data/automaps.json).
// Cell letters: client/src/game/games/front/maps.ts (`.` road one may stand on, `:` road only, `^` 언덕, R where foes come in, B what is defended, `#` nothing).
// The first is the shared battle's own `meadow` (front/maps.ts MAPS.meadow), cell for cell. The looks (`theme`) are the tower defense's (tools/tdplaces/build.mjs THEMES).
// After changing one: `sh tools/autoplaces/all.sh`, then `cd client && npx vitest run tests/autobattle.test.ts` and the balance again (docs/auto-balance.md): a longer road
// gives more time and more foes by itself (auto/waves.ts WALK_*).
export const MAPS = [
  { id: 'meadow', ko: '바람 부는 초원', theme: 'meadow', rows: [
    '#############',
    'R:......^^^^#',
    '#^^^^^^.^^^^#',
    '#^.......^^^#',
    '#^.^^^^^^^^^#',
    '#^.........:B',
    '#############'], routes: [[[0, 1], [7, 1], [7, 3], [2, 3], [2, 5], [12, 5]]] },
  { id: 'auto_fork', ko: '두 갈래 숲길', theme: 'forest', rows: [
    '#############',
    'R:....^^^^^^#',
    '#^^^^.^^^^^^#',
    '#^^^^......:B',
    '#^^^^.^^^^^^#',
    'R:....^^^^^^#',
    '#############'], routes: [[[0, 1], [5, 1], [5, 3], [12, 3]], [[0, 5], [5, 5], [5, 3], [12, 3]]] },
  { id: 'auto_twin', ko: '쌍둥이 유적길', theme: 'ruins', rows: [
    '#############',
    'R:...^^^...:B',
    '#^^^.^^^.^^^#',
    '#^^^.....^^^#',
    '#^^^.^^^.^^^#',
    'R:...^^^...:B',
    '#############'], routes: [[[0, 1], [4, 1], [4, 3], [8, 3], [8, 1], [12, 1]], [[0, 5], [4, 5], [4, 3], [8, 3], [8, 5], [12, 5]]] },
  { id: 'auto_ridge', ko: '굽이진 눈길', theme: 'snow', rows: [
    'R:........^^#',
    '#^^^^^^^^.^^#',
    '#^^.......^^#',
    '#^^.^^^^^^^^#',
    '#^^.......^^#',
    '#^^^^^^^^.^^#',
    '#^^^^^^^^..:B'], routes: [[[0, 0], [9, 0], [9, 2], [3, 2], [3, 4], [9, 4], [9, 6], [12, 6]]] },
];
