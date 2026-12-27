// 타워 광장 laid out as a city (owner's call, 2026-12: bigger, really a town, joined to the places round it). 73 x 56 cells; the middle column (36) = the tower's door.
// Ground: r roadway · z crossing · _ pavement · - square · b market brick · : gravel · . lawn · d dirt · i mine rails · a sand · p the beach's pale road · k planks · ~ lake · S sea · v steps · w a wall's top (its railing)
// Things: # wood · W tower · H house · y closed yard · f fence · h hedge · F flowers · t street tree · c bench · o lamp · O fountain · n board · s sign · P gate pillar · u café table · e pavilion · q crate · Q rock · X an ore cart · j the rails' end (C U N = the second cell of a bench, a table, a board)
export const PW = 73, PH = 56, PAD = 18, TW = PW + PAD * 2, TH = PH + PAD * 2, G = 16, MID = 36;
const g = Array.from({ length: PH }, () => Array(PW).fill('.')), r = (c, x0, y0, x1 = x0, y1 = y0) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; }, dots = (c, l) => { for (const [x, y] of l) { r(c, x, y); if ('cun'.includes(c)) r(c.toUpperCase(), x + 1, y); } };
/** what is built on the four rows from y: kind, left cell, width in cells (their doors: `houses.mjs`) */
export const HOUSES = [
  ['row1', 8, 16, 5], ['post', 13, 16, 4], ['corner', 17, 16, 7], ['mart', 49, 16, 4], ['cafe', 53, 16, 5], ['florist', 58, 16, 4], ['row2', 62, 16, 3],
  ['row3', 8, 30, 4], ['books', 12, 30, 4], ['row4', 16, 30, 3], ['lab', 19, 30, 5], ['smithy', 49, 30, 4], ['row5', 53, 30, 3], ['row6', 56, 30, 4], ['bike', 60, 30, 5]];
// ---- the woods and the tower
r('#', 0, 0, 72, 2); r('#', 0, 3, 5, 20); r('#', 67, 3, 72, 21); r('#', 0, 25, 5, 28); r('#', 67, 24, 72, 37); r('W', 28, 0, 44, 14);
// ---- streets: the avenue from gate to gate, the lower street, the lanes round the blocks
r('_', 6, 11, 7, 37); r('_', 65, 11, 66, 37); r('_', 6, 11, 27, 12); r('_', 24, 11, 27, 37); r('_', 45, 3, 48, 37); r('_', 6, 20, 66, 21); r('_', 6, 24, 66, 25); r('r', 6, 22, 66, 23); r('_', 6, 34, 66, 34); r('r', 6, 35, 66, 36); r('r', 6, 24, 7, 36); r('r', 65, 24, 66, 36); r('_', 6, 37, 66, 37);
r('y', 8, 13, 23, 15); r('y', 49, 13, 64, 15); r('y', 8, 26, 23, 29); r('y', 49, 26, 64, 29); for (const [a, b] of [[8, 23], [49, 64]]) { r('h', a, 13, b, 13); r('h', a, 26, b, 26); }
for (const [, x, y, w] of HOUSES) r('H', x, y, x + w - 1, y + 3);
// ---- the great square, the tower's forecourt a flight above it
r('-', 28, 20, 44, 37); r('-', 26, 15, 46, 18); r('w', 26, 19, 46, 19); r('v', 31, 19, 41, 19); r('h', 26, 15, 26, 18); r('h', 46, 15, 46, 18); dots('n', [[29, 16]]); dots('F', [[27, 15], [28, 15], [44, 15], [45, 15]]);
for (const x of [26, 45]) { r('z', x, 22, x + 1, 23); r('z', x, 35, x + 1, 36); }
for (const [x, m] of [[28, 1], [44, -1]]) { r('F', x, 26); r('F', x, 30); dots('c', [[x === 44 ? 43 : x, 28]]); r('o', x, 25); r('o', x, 34); void m; }
// the shady strips beside it
for (const x of [26, 46]) { dots('t', [[x, 27], [x, 30], [x, 33]]); } 
// ---- north-west: the flower garden; north-east: the market street
r('.', 6, 3, 23, 10); r('f', 8, 3, 23, 10); r(':', 9, 4, 22, 9); r(':', 15, 10, 16, 10); r('_', 6, 3, 7, 10); r('.', 24, 3, 27, 10); dots('t', [[24, 9], [26, 7], [25, 5], [27, 10]]); r('#', 24, 3, 27, 3);
r('F', 10, 5, 13, 5); r('F', 18, 5, 21, 5); r('F', 10, 9, 13, 9); r('F', 18, 9, 21, 9); r('.', 10, 6, 13, 8); r('.', 18, 6, 21, 8); r('O', 15, 6, 16, 7); dots('c', [[11, 7], [19, 7]]); r('t', 9, 4); r('t', 22, 4);
r('b', 47, 3, 66, 12); r('_', 45, 3, 46, 12); r('.', 45, 3, 46, 8); r('t', 45, 5); r('t', 46, 8);
export const STALLS = [['tools', 48, 4], ['garden', 53, 4], ['ore', 58, 4], ['decor', 63, 4]]; // 4 x 3 cells each, side by side along the street
r('h', 47, 3, 66, 3); r('h', 52, 4); r('h', 57, 4); r('h', 62, 4); dots('q', [[52, 5], [57, 5], [62, 5]]); dots('c', [[49, 11], [55, 11], [61, 11]]); dots('o', [[51, 11], [57, 11], [63, 11]]); dots('F', [[52, 11], [53, 11], [58, 11], [59, 11], [64, 11], [65, 11]]);
// ---- the avenue's furniture: lamps on the shops' side, trees on the other
dots('o', [[24, 21], [48, 21], [13, 24], [58, 24]]); dots('t', [[8, 24], [18, 24], [55, 24]]); r('s', 64, 24); dots('c', [[10, 24], [15, 24], [52, 24]]);
dots('o', [[11, 37], [19, 37], [59, 37], [64, 37]]); dots('s', [[28, 37], [56, 37]]);
// ---- the terrace wall, the park below it
r('w', 6, 38, 66, 38); r('v', 8, 38, 9, 38); r('v', 31, 38, 41, 38); r('.', 5, 39, 48, 52); r('#', 5, 53, 48, 55); r('#', 5, 52, 5, 52); r('w', 5, 39, 5, 51);
r(':', 6, 39, 48, 40); r(':', 6, 41, 8, 51); r(':', 8, 50, 47, 51); r(':', 31, 41, 41, 41); r(':', 34, 41, 38, 51); r('~', 10, 42, 31, 48); r('k', 19, 41, 21, 44); r('k', 9, 45, 11, 45); r('.', 9, 41, 18, 41); r('.', 22, 41, 30, 41);
r(':', 39, 42, 47, 49); r('e', 41, 43, 45, 47); r(':', 42, 41, 47, 41); r(':', 36, 46, 39, 47);
dots('F', [[34, 43], [34, 44], [34, 48], [34, 49], [38, 42], [38, 43], [38, 49]]); dots('t', [[12, 41], [27, 41], [9, 48], [32, 45], [40, 42], [47, 42], [40, 49], [47, 49], [9, 42]]); dots('c', [[15, 41], [24, 41], [42, 41], [42, 49]]); dots('o', [[10, 40], [23, 40], [30, 40], [42, 40],  [7, 46], [20, 51], [30, 51], [44, 51]]); r('s', 18, 40); dots('c', [[7, 43], [7, 47]]);
r('h', 48, 41, 48, 51); r(':', 47, 39, 47, 41); r('h', 48, 39, 48, 40);
// ---- the mine road: a ramp from the lower street down into the quarry, the mine's mouth in the wall under the town
r('w', 49, 38, 49, 47); r('r', 50, 37, 53, 47); r('w', 54, 38, 54, 46); r('d', 50, 48, 66, 51); r('d', 55, 39, 66, 51); r('#', 49, 52, 72, 55); r('#', 49, 48, 49, 51); r('w', 55, 38, 66, 38); r('#', 67, 38, 72, 55); r('i', 60, 39, 60, 44); r('i', 60, 44, 64, 44); r('j', 65, 44); dots('q', [[56, 40], [57, 40], [64, 40], [65, 41], [65, 46], [64, 50], [65, 50]]); r('X', 63, 44, 64, 44); r('Q', 58, 45); r('Q', 63, 47); r('Q', 56, 42); r('o', 58, 39); r('o', 62, 39); r('d', 54, 47);
// ---- the gates and the country beyond: a pale road and the sea in the west, a forest path in the east
r('p', 0, 22, 5, 23); r('.', 0, 21, 4, 21); r('.', 0, 24, 5, 27); r('a', 0, 28, 5, 33); r('a', 0, 34, 4, 36); r('S', 0, 37, 4, 55); r('h', 5, 24, 5, 36); r('h', 5, 3, 5, 21); r('w', 5, 37, 5, 51); r('d', 67, 22, 72, 23);
for (const x of [5, 67]) { r('P', x, 21); r('P', x, 24); } r('s', 3, 21); r('.', 68, 21, 71, 21); r('.', 68, 20, 70, 20); r('s', 69, 21); r('P', 49, 37); r('P', 54, 37); dots('t', [[0, 26]]);
export const GRID = g.map(a => a.join(''));
/** the plan's cell, and what lies beyond its edges */
export const at = (x, y) => { const u = x - PAD, v = y - PAD; if (u >= 0 && v >= 0 && u < PW && v < PH) return g[v][u]; if (v >= 28 && u < 0) return v < 34 ? (u > -4 ? 'a' : v < 30 ? 'a' : 'S') : v < 37 && u > -3 ? 'a' : 'S'; if (v >= PH && u < 5) return 'S'; if (u < 0 && v >= 21) return v === 22 || v === 23 ? 'p' : '.'; if (u >= PW && (v === 22 || v === 23)) return 'd'; return '#'; };
export const PAVED = new Set('rz_-b:dipkav'), OPEN = new Set('rz_-b:dipkav.');
export const DROP = 11;
/** how high a cell lies: [its north edge, its south edge] in px (11 = one flight; the town = 11, the park = 0, the quarry = -22, the shore = -9) */
export const height = (a, b) => { const c = g[b]?.[a];
  if (a >= 26 && a <= 46 && b >= 15 && b <= 19) return c === 'v' ? [22, 11] : [22, 22]; if (a >= 28 && a <= 44 && b < 15) return [22, 22];
  if (a < 5 || (a === 5 && b < 38 && b > 23)) { const q = b < 27 ? 0 : b > 33 ? 1 : (b - 27) / 7, n = b < 27 ? 0 : b >= 33 ? 1 : (b - 26) / 7, h = t => 11 - 20 * Math.min(1, t); return a === 5 ? [11, 11] : [h(q), h(n)]; }
  if (b <= 37) return [11, 11]; if (a >= 67) return [11, 11];
  if (a >= 50 && a <= 53 && b <= 47) { const f = t => 11 - 33 * Math.min(1, t / 10); return [f(b - 38), f(b - 37)]; } if (a === 54 && b <= 46) { const f = t => 11 - 33 * Math.min(1, t / 10); return [f(b - 38) + 7, f(b - 37) + 7]; }
  if (a === 49 && b <= 47) return b === 38 ? [11, 11] : [0, 0];
  if (b === 38) return c === 'v' ? [11, 0] : [11, 11]; if (a >= 49) return [-22, -22]; return [0, 0]; };
export const flat = (a, b) => { const [n, s] = height(a, b); return (n + s) / 2; };
export const MINE = [60, 38]; // the mouth's cell in the wall (2 cells wide from here), entered from the south
{ // nothing cut off, every door open
  const seen = new Set(['36,22']), q = [[36, 22]], stall = (x, y) => STALLS.some(s => x >= s[1] && x < s[1] + 4 && y >= s[2] && y < s[2] + 3), ok = (x, y) => OPEN.has(g[y]?.[x]) && !stall(x, y); while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, k = `${X},${Y}`; if (seen.has(k) || !ok(X, Y)) continue; const h0 = height(x, y), h1 = height(X, Y), d = b > 0 ? h0[1] - h1[0] : b < 0 ? h0[0] - h1[1] : flat(x, y) - flat(X, Y); if (Math.abs(d) > 3) continue; seen.add(k); q.push([X, Y]); } }
  const lost = []; g.forEach((a, y) => a.forEach((c, x) => ok(x, y) && !seen.has(`${x},${y}`) && lost.push([x, y, c]))); if (process.argv[1]?.endsWith('plan.mjs')) { console.log('    ' + Array.from({ length: PW }, (_, i) => i % 10).join('')); console.log(GRID.map((a, i) => String(i).padStart(3) + ' ' + a).join('\n')); console.log('lost', JSON.stringify(lost)); } else if (lost.length) throw new Error('cut off: ' + JSON.stringify(lost)); }
