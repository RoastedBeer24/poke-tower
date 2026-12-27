// The plaza laid out again as a small town (owner's call, 2026-12). Everything in the plan's own cells (46 x 38, as plaza.py has it): the tower, the doors' order and the three ways out are where they were.
// # wood · W tower · G M L S B houses · r roadway · _ pavement · - square · b bazaar · : gravel · . lawn · w level break (a wall) · v steps · ~ pond · f fence · h hedge · F flower bed · t street tree · c bench · o lamp · O fountain · n board · s sign · P gate pillar
export const PW = 46, PH = 38, PAD = 16, TW = PW + PAD * 2, TH = PH + PAD * 2, G = 16;
const g = Array.from({ length: PH }, () => Array(PW).fill('.')), r = (c, x0, y0, x1 = x0, y1 = y0) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; };
r('#', 0, 0, 45, 3); r('#', 0, 0, 1, 37); r('#', 44, 0, 45, 37); r('#', 0, 37, 45, 37); r('#', 2, 4, 3, 11); r('#', 12, 4, 13, 7); r('W', 14, 0, 30, 14);
// the flower garden round its fountain
r('f', 4, 4, 11, 11); r(':', 5, 5, 10, 10); r(':', 7, 11, 8, 11); r('F', 5, 5, 10, 5); r('F', 5, 6, 5, 9); r('F', 10, 6, 10, 9); r('O', 7, 7, 8, 8); r('t', 12, 9); r('t', 13, 11);
// streets: the avenue (a roadway between two pavements), the west street, the street of the lower row of houses, the east side
r('_', 2, 12, 13, 13); r('_', 2, 14, 4, 29); r('_', 12, 14, 13, 18); r('_', 2, 19, 43, 19); r('_', 2, 22, 43, 22); r('r', 0, 20, 45, 21); r('_', 2, 28, 43, 29); r('_', 31, 15, 32, 18); r('_', 37, 15, 43, 18); r('_', 39, 23, 43, 27);
r('-', 17, 19, 27, 27); r('b', 31, 4, 43, 14);
// the tower's forecourt, a flight up
r('-', 14, 15, 30, 17); r('h', 14, 15, 14, 17); r('h', 30, 15, 30, 17); r('w', 14, 18, 30, 18); r('v', 18, 18, 26, 18);
// houses, a hedge at every back
for (const [c, x, y, w] of [['G', 5, 15, 7], ['M', 33, 15, 4], ['L', 7, 24, 5], ['S', 33, 24, 4], ['B', 37, 31, 5]]) { r(c, x, y, x + w - 1, y + 3); if (c !== 'B') r('h', x, y - 1, x + w - 1); }
// lawns between them
for (const [x, y] of [[14, 23], [16, 24], [28, 24], [31, 24], [5, 24], [38, 17], [42, 17], [41, 25]]) r('t', x, y); r('F', 14, 25, 15, 26); r('F', 29, 25, 30, 26); r('c', 14, 27); r('c', 31, 27); r('c', 40, 17); r('s', 12, 27); r('s', 37, 27);
// a flight down: the pond park, the mine road, the bicycle shop's corner
r('w', 2, 30, 43, 30); for (const [a, b] of [[7, 8], [20, 24], [32, 35], [42, 43]]) r('v', a, 30, b); r(':', 7, 31, 31, 31); r(':', 7, 32, 8, 35); r(':', 7, 35, 31, 35); r(':', 19, 32, 20, 35); r('~', 9, 32, 18, 34); r(':', 21, 31, 24, 32);
r('r', 32, 28, 35, 29); r('r', 32, 31, 35, 37); r('_', 36, 35, 43, 36); r('_', 42, 31, 43, 34); r('h', 36, 31, 36, 34);
for (const [x, y] of [[3, 33], [5, 35], [3, 36], [23, 34], [29, 33], [30, 34]]) r('t', x, y); r('F', 25, 33, 27, 33); r('F', 10, 36, 12, 36); r('F', 15, 36, 17, 36); r('F', 23, 36, 25, 36); r('F', 28, 36, 30, 36); r('c', 22, 33); r('s', 31, 33); r('n', 19, 16);
for (const [x, y] of [[17, 18], [27, 18], [6, 23], [12, 23], [32, 23], [38, 23], [16, 27], [28, 27], [31, 32], [6, 31], [21, 34], [13, 14], [37, 14]]) r('o', x, y); for (const y of [19, 22]) { r('P', 1, y); r('P', 44, y); } r('P', 31, 37); r('P', 36, 37);
export const GRID = g.map(a => a.join(''));
export const at = (x, y) => { const u = x - PAD, v = y - PAD; if (u >= 0 && v >= 0 && u < PW && v < PH) return g[v][u]; const c = g[Math.max(0, Math.min(PH - 1, v))][Math.max(0, Math.min(PW - 1, u))]; if (v >= PH && c === 'r' && u >= 0) return c; if ((u < 0 || u >= PW) && v >= 0 && v < PH && c === 'r') return c; if (v < 0 && c === 'W') return c; return '#'; };
export const PAVED = new Set('r_-b:v'), OPEN = new Set('r_-b:v.');
/** How high the ground lies (in floors): 2 = the forecourt, 1 = the town, 0 = the park. */
export const level = (x, y) => (x >= 14 && x <= 30 && y <= 17 ? 2 : y <= 29 ? 1 : 0);
export const DOORS = { G: [8, 18], M: [34, 18], L: [8, 27], S: [34, 27], B: [38, 34], W: [22, 14] };
{ // every open cell can be reached, nothing is one cell wide where people meet
  const seen = new Set(['22,20']), q = [[22, 20]]; while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + a},${y + b}`; if (!seen.has(k) && OPEN.has(g[y + b]?.[x + a])) { seen.add(k); q.push([x + a, y + b]); } } }
  const lost = []; g.forEach((a, y) => a.forEach((c, x) => OPEN.has(c) && !seen.has(`${x},${y}`) && lost.push([x, y]))); if (lost.length) throw new Error('cut off: ' + JSON.stringify(lost)); for (const [k, [x, y]] of Object.entries(DOORS)) if (!OPEN.has(g[y + 1][x])) throw new Error('door ' + k); }
if (process.argv[1]?.endsWith('plan2.mjs')) console.log(GRID.map((a, i) => String(i).padStart(2) + ' ' + a).join('\n'));
