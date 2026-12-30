// 타워 광장 laid out as a city (owner's call, 2026-12: bigger, really a town, joined to the places round it). 73 x 56 cells; the middle column (36) = the tower's door.
// Ground: r roadway · z crossing · _ pavement · - square · b market brick · : gravel · . lawn · d dirt · i mine rails · a sand · p the beach's pale road · k planks · ~ lake · S sea · v steps · w a wall's top (its railing)
// Things: # wood · W tower · H house · y closed yard · f fence · h hedge · F flowers · t street tree · c bench · o lamp · O fountain · n board · s sign · P gate pillar · u café table · e pavilion · q crate · Q rock · X an ore cart · j the rails' end (C U N = the second cell of a bench, a table, a board)
export const PW = 73, PH = 56, PAD = 18, TW = PW + PAD * 2, TH = PH + PAD * 2, G = 16, MID = 36;
const g = Array.from({ length: PH }, () => Array(PW).fill('.')), r = (c, x0, y0, x1 = x0, y1 = y0) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; }, dots = (c, l) => { for (const [x, y] of l) { r(c, x, y); if ('cun'.includes(c)) r(c.toUpperCase(), x + 1, y); } };
/** what is built on the four rows from y: kind, left cell, width in cells (their doors: `houses.mjs`) */
export const HOUSES = [
  ['row1', 8, 16, 5], ['post', 13, 16, 4], ['corner', 17, 16, 7], ['mart', 49, 16, 4], ['cafe', 53, 16, 5], ['florist', 58, 16, 4], ['row2', 62, 16, 3],
  ['row3', 8, 31, 4], ['books', 12, 31, 4], ['row4', 16, 31, 3], ['lab', 19, 31, 5], ['smithy', 49, 31, 4], ['row5', 53, 31, 3], ['row6', 56, 31, 4], ['bike', 60, 31, 5]];
// Laid out for steps of one tile and a low camera (owner's call, 2026-12): lanes are two cells wide with nothing in them, what stands about stands in a strip of its own, and no open cell lies behind a roof or a crown (city.mjs checks: seen.mjs).
// ---- the woods and the tower
r('#', 0, 0, 72, 2); r('#', 0, 3, 5, 20); r('#', 67, 3, 72, 21); r('#', 0, 25, 5, 28); r('#', 67, 24, 72, 37); r('W', 28, 0, 44, 14);
// ---- streets: the avenue from gate to gate, the lower street, the lanes round the blocks (two cells each)
r('_', 6, 3, 7, 37); r('_', 65, 6, 66, 37); r('_', 24, 3, 25, 37); r('_', 47, 6, 48, 37); r('_', 6, 20, 66, 21); r('r', 6, 22, 66, 23); r('r', 6, 35, 66, 36); r('r', 6, 24, 7, 34); r('r', 65, 24, 66, 34);
// closed yards behind the shops (a roof hides some ten rows behind its front), a flower strip before them
r('y', 8, 10, 23, 15); r('y', 49, 11, 64, 15); r('h', 8, 10, 23, 10); r('h', 49, 11, 64, 11);
r('F', 8, 24, 23, 24); r('F', 49, 24, 64, 24); r('h', 8, 25, 23, 25); r('h', 49, 25, 64, 25); r('y', 8, 26, 23, 30); r('y', 49, 26, 64, 30);
for (const x of [8, 23, 49, 64]) { r('h', x, 11, x, 15); r('h', x, 26, x, 30); } // hedged at their sides: nothing by a lane looks open that is not
for (const [, x, y, w] of HOUSES) r('H', x, y, x + w - 1, y + 3);
// ---- the great square, the tower's forecourt a flight above it
r('-', 28, 20, 44, 37); r('-', 26, 15, 46, 18); r('w', 26, 19, 46, 19); r('v', 31, 19, 41, 19); r('h', 26, 15, 26, 18); r('h', 46, 15, 46, 18); dots('n', [[29, 16]]); dots('F', [[27, 15], [28, 15], [44, 15], [45, 15]]);
for (const x of [26, 45]) { r('F', x, 20, x + 1, 20); r('_', x, 21, x + 1, 21); } for (const x of [24, 47]) { r('z', x, 22, x + 1, 23); r('z', x, 35, x + 1, 36); } // the crossings carry the lanes on
// a green strip on both sides of it: a hedge towards the lane, beds, and between them a paved niche with a bench; a lamp at each end
for (const [h, x] of [[26, 27], [46, 44]]) { r('F', 26 + (x === 44 ? 18 : 0), 24, 28 + (x === 44 ? 18 : 0), 24); r('F', 26 + (x === 44 ? 18 : 0), 34, 28 + (x === 44 ? 18 : 0), 34); r('h', h, 25, h, 33); r('F', x, 25, x + 1, 26); r('-', x, 27, x + 1, 30); r('F', x, 31, x + 1, 33); dots('c', [[x, 29]]); } dots('o', [[28, 26], [44, 26], [28, 34], [44, 34]]); // (a lamp stands at a strip's south end, open ground before it: never behind a bed or a bench, which would swallow its foot)
// ---- north-west: the flower garden (a gate to each lane); north-east: the market street
r('#', 26, 3, 27, 14); r('#', 45, 3, 46, 14); r('.', 8, 3, 23, 9); r('f', 8, 3, 23, 9); r(':', 9, 4, 22, 8); r(':', 8, 6, 8, 7); r(':', 23, 6, 23, 7);
r('F', 10, 4, 12, 4); r('F', 15, 4, 16, 4); r('F', 19, 4, 21, 4); r('O', 15, 6, 16, 7); dots('c', [[13, 4], [17, 4]]); r('F', 9, 9, 22, 9);
r('b', 47, 3, 66, 9); r('_', 65, 10, 66, 10); r('_', 47, 10, 48, 19);
export const STALLS = [['tools', 48, 3], ['garden', 53, 3], ['ore', 58, 3], ['decor', 63, 3]]; // 4 x 3 cells each, side by side along the street
r('h', 47, 3, 47, 5); r('h', 52, 3); r('h', 57, 3); r('h', 62, 3); r('h', 52, 4); r('h', 57, 4); r('h', 62, 4); dots('q', [[52, 5], [57, 5], [62, 5]]); r('F', 49, 10, 64, 10); r('_', 45, 20); r('s', 46, 20);
// ---- the avenue's furniture: lamps in the flower strips
dots('o', [[8, 24], [16, 24], [23, 24], [49, 24], [57, 24], [64, 24]]); r('s', 52, 21);
// the lower street's edge: a strip along the wall with its lamps and signs
r('F', 10, 37, 27, 37); r('F', 56, 37, 64, 37); r('F', 55, 37); dots('o', [[11, 37], [19, 37], [59, 37], [63, 37]]); dots('s', [[27, 37], [56, 37]]); r('_', 26, 37); r('-', 28, 37, 44, 37); r('_', 6, 37, 9, 37); r('_', 65, 37, 66, 37); r('h', 45, 37, 48, 37);
// ---- the terrace wall, the park below it: what is tall stands against the wall, the walk before it, the pond and the flower court beyond
r('w', 6, 38, 66, 38); r('v', 8, 38, 9, 38); r('v', 31, 38, 41, 38); r('h', 5, 52, 48, 52); r('#', 5, 53, 48, 55); r('w', 5, 39, 5, 51);
r(':', 6, 39, 48, 41); r(':', 6, 42, 9, 51); r(':', 6, 49, 47, 51); r('~', 10, 42, 31, 48); r('k', 19, 42, 21, 44); r(':', 32, 42, 47, 51); /* gravel right round the pond: no strip of lawn under it (owner's report) */
r('h', 10, 39, 30, 39); dots('F', [[12, 39], [22, 39], [44, 39]]); /* low things only: a crown here would lie over the railing of the street above */ dots('c', [[14, 39], [24, 39]]); r(':', 17, 39, 19, 39); r('s', 18, 39); dots('o', [[10, 39], [20, 39], [30, 39]]); r('h', 42, 39, 47, 39); r('F', 44, 39); r('o', 42, 39);
for (const x of [34, 38]) { r('F', x, 43, x, 45); r('F', x, 47, x, 49); } r('F', 42, 43, 45, 45); r('F', 45, 48); r('F', 6, 43, 6, 45); dots('c', [[42, 47]]); r('F', 45, 47);
r('h', 48, 39, 48, 52);
// ---- the mine road: a ramp from the lower street down into the quarry, the mine's mouth in the wall under the town
r('w', 49, 38, 49, 47); r('r', 50, 37, 53, 47); r('w', 54, 38, 54, 47); r('d', 50, 48, 66, 51); r('d', 55, 39, 66, 51); r('#', 49, 52, 72, 55); r('#', 49, 48, 49, 51); r('w', 55, 38, 66, 38); r('#', 67, 38, 72, 55); r('i', 60, 39, 60, 44); r('i', 60, 44, 64, 44); r('j', 65, 44); r('h', 50, 52, 66, 52); dots('q', [[55, 39], [56, 39], [57, 39], [65, 39], [66, 39]]); r('X', 62, 44, 63, 44); r('Q', 55, 40); r('o', 66, 42); r('Q', 66, 47); r('Q', 66, 45); r('o', 55, 47);
// ---- the gates and the country beyond: a pale road and the sea in the west, a forest path in the east
r('p', 0, 22, 5, 23); r('h', 0, 21, 4, 21); r('.', 0, 24, 5, 27); r('a', 0, 28, 5, 33); r('a', 0, 34, 4, 36); r('S', 0, 37, 4, 55); r('h', 5, 24, 5, 36); r('h', 5, 3, 5, 21); r('w', 5, 37, 5, 51); r('d', 67, 22, 72, 23);
for (const x of [5, 67]) { r('P', x, 21); r('P', x, 24); } r('F', 2, 21, 4, 21); r('s', 3, 21); r('h', 71, 21, 72, 21); r('F', 68, 21, 70, 21); r('s', 69, 21); r('h', 68, 24, 72, 24); r('h', 0, 24, 4, 24); /* beyond these hedges the country is only looked at */ r('P', 49, 37); r('P', 54, 37); 
export const GRID = g.map(a => a.join(''));
/** the shoreline under the west road: its row at the column u (one slow curve) */
export const coast = u => { const t = Math.max(0, Math.min(1, (u + 15) / 18)); return 32.9 + 4.1 * t * t * (3 - 2 * t); };
/** the plan's cell, and what lies beyond its edges */
export const at = (x, y) => { const u = x - PAD, v = y - PAD; if (u >= 0 && v >= 0 && u < PW && v < PH) return g[v][u]; if (v >= 28 && u < 0) return v + 0.5 > coast(u + 0.5) ? 'S' : 'a'; if (v >= PH && u < 5) return 'S'; if (u < 0 && v >= 21) return v === 22 || v === 23 ? 'p' : v === 21 || v === 24 ? 'h' : '.'; if (u >= PW && v > 20 && v < 25) return v === 22 || v === 23 ? 'd' : 'h'; return '#'; };
/** the shore under the west road: seen over a hedge, never walked */
export const shore = (x, y) => x < 5 && y > 23 && y < 37;
export const PAVED = new Set('rz_-b:dipkav'), OPEN = new Set('rz_-b:dipkav.');
export const DROP = 11;
/** how high a cell lies: [its north edge, its south edge] in px (11 = one flight; the town = 11, the park = 0, the quarry = -22, the shore = -9) */
export const height = (a, b) => { const c = g[b]?.[a];
  if (a >= 26 && a <= 46 && b >= 15 && b <= 19) return c === 'v' ? [22, 11] : [22, 22]; if (a >= 28 && a <= 44 && b < 15) return [22, 22];
  if (a < 5 || (a === 5 && b < 38 && b > 23)) { const q = b < 27 ? 0 : b > 33 ? 1 : (b - 27) / 7, n = b < 27 ? 0 : b >= 33 ? 1 : (b - 26) / 7, h = t => 11 - 20 * Math.min(1, t); return a === 5 ? [11, 11] : [h(q), h(n)]; }
  if (b <= 37) return [11, 11]; if (a >= 67) return [11, 11];
  if (a >= 50 && a <= 53 && b <= 47) { const f = t => 11 - 33 * Math.min(1, t / 10); return [f(b - 38), f(b - 37)]; }
  if (a === 49 && b <= 47) return b === 38 ? [11, 11] : [0, 0];
  if (b === 38) return c === 'v' ? [11, 0] : [11, 11]; if (a >= 49) return [-22, -22]; return [0, 0]; };
export const flat = (a, b) => { const [n, s] = height(a, b); return (n + s) / 2; };
export const MINE = [60, 38]; // the mouth's cell in the wall (2 cells wide from here), entered from the south
{ // nothing cut off, every door open
  const seen = new Set(['36,22']), q = [[36, 22]], stall = (x, y) => STALLS.some(s => x >= s[1] && x < s[1] + 4 && y >= s[2] && y < s[2] + 3), ok = (x, y) => OPEN.has(g[y]?.[x]) && !stall(x, y) && !shore(x, y); while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, k = `${X},${Y}`; if (seen.has(k) || !ok(X, Y)) continue; const h0 = height(x, y), h1 = height(X, Y), d = b > 0 ? h0[1] - h1[0] : b < 0 ? h0[0] - h1[1] : flat(x, y) - flat(X, Y); if (Math.abs(d) > 3) continue; seen.add(k); q.push([X, Y]); } }
  const lost = []; g.forEach((a, y) => a.forEach((c, x) => ok(x, y) && !seen.has(`${x},${y}`) && lost.push([x, y, c]))); if (process.argv[1]?.endsWith('plan.mjs')) { console.log('    ' + Array.from({ length: PW }, (_, i) => i % 10).join('')); console.log(GRID.map((a, i) => String(i).padStart(3) + ' ' + a).join('\n')); console.log('lost', JSON.stringify(lost)); } else if (lost.length) throw new Error('cut off: ' + JSON.stringify(lost)); }
