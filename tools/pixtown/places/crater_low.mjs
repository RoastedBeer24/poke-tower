// 대공동 하층: the crystal cavern at the bottom of the great crater. You come out of a tunnel in the north wall onto a gallery; a seep falls down that wall, runs south over two ledges and into a still pool
// whose water glows; in the pool, on an islet joined to the south shore by a neck of rock, stands the great crystal. Crystals line every wall and light the place (it is dark: `gloom`).
// The crystals that stand on a cell of their own are listed in client/src/data/crater.json (the town makes them glint: ui/screens/TownLobby.tsx).
import { bedrock, blend, col, land, MAT, mix, N, P, path, rand, water } from '../land.mjs'; import { Sketch } from '../design.mjs'; import { nz } from '../kit.mjs'; import { sign } from '../cells.mjs'; import { writeFileSync } from 'node:fs';
const RK = blend(col('navy'), col('slate'), 0.52), FL = blend(RK, col('plum'), 0.18), TQ = blend(col('aqua'), col('jade'), 0.3), VI = blend(col('lilac'), col('violet'), 0.35), DU = blend(FL, TQ, 0.42), WT = blend(col('aqua'), col('teal'), 0.35), PA = blend(FL, col('frost'), 0.34);
const W = 50, H = 46, s = new Sketch(W, H, '^', { wall: '^', open: '.:=/H', keep: '~' });
// the gallery (2), the main floor (1) and the pool's shore (0); the cavern's wall stands over them in the north and at the sides
s.z.rect(1, 0, 0, W, 31).blob(1, 49, 31, 3, 2.2, { seed: 3 }).blob(0, 24, 31, 8, 1.6, { seed: 2 });   // the pool's bay reaches under the main floor's edge
s.z.rect(2, 0, 0, W, 17).blob(2, 6, 17, 4, 2.2, { seed: 4 }).blob(2, 27, 17, 7, 2.6, { seed: 5 });
s.z.rect(5, 0, 0, W, 6).blob(5, 30, 6, 7, 1.8, { seed: 6 }).blob(5, 0, 12, 3.4, 12, { seed: 7 }).blob(5, W, 12, 3.4, 12, { seed: 8 });
s.blob('.', 17, 11, 11, 4.2, { seed: 2 }).blob('.', 33, 11.6, 5, 3.2, { seed: 3 }).blob('.', 45, 11.6, 2.6, 2.4, { seed: 4 });
s.blob('.', 14, 24.4, 9.6, 4.4, { seed: 5 }).blob('.', 27, 23.6, 6, 3, { seed: 6 }).blob('.', 44.6, 24.4, 2.8, 4.6, { seed: 7 });
s.blob('.', 9, 38, 5.6, 3.6, { seed: 8 }).blob('.', 42, 38, 5.6, 3.6, { seed: 9 }).blob('.', 25, 42.6, 14, 1.7, { seed: 3 });
// the seep, the stream and the pool
s.run('~', [[41, -2], [41, 4], [40.6, 8]], 3, { rough: 0.2 }).blob('~', 40.4, 8.8, 2.8, 1.5, { rough: 0.2, seed: 3 });
s.run('~', [[40.4, 9.6], [39.6, 13], [39.6, 17], [39.4, 21], [38.6, 25], [36, 28.4], [33, 30.6], [31, 33]], 3, { rough: 0.2 });
s.blob('~', 25, 36.6, 10.4, 4.4, { rough: 0.2, seed: 5 });
s.blob('.', 25, 35.8, 3.2, 1.9, { on: '~', seed: 6 }).run('.', [[25, 37], [25, 41.4]], 2.2, { on: '~' });   // the islet and the neck of rock out to it
s.rect('.', 11, 6, 8, 3, '^'); s.block(11, 6, 3, 1).block(16, 6, 3, 1);   // the tunnel's mouth
s.trail([[14.5, 6.7], [14.5, 9], [13, 12.6], [14, 16.4]], 22, 3.4).trail([[14, 21], [13.4, 24], [10.6, 27.4], [10, 30.4]], 22, 3.4).trail([[10, 35], [10.4, 39], [15, 42.4], [25, 42.8], [35, 42.4], [41.6, 39.6], [43, 35]], 22, 3.2);
s.trail([[43, 30.4], [44.4, 26.6], [43.4, 23.4], [42.4, 23]], 22, 3.2).trail([[35.6, 23], [30, 23.6], [24, 23.4], [18, 24], [13.6, 24.2]], 22, 3.2).trail([[15.6, 11.6], [22, 12], [30, 12], [36.6, 12]], 20, 3.2).trail([[43.4, 12], [45.4, 12]], 20, 2.6).trail([[25, 42.6], [25, 38], [25, 36.8]], 18, 0);
s.ramp(13, 17, 3, 4); s.ramp(9, 31, 3, 4); s.ramp(42, 31, 3, 4);
s.deck(37, 11, 6, 2, 'x').deck(36, 22, 6, 2, 'x');
s.block(35, 13, 2, 1).block(43, 13, 2, 1).block(34, 24, 2, 1).block(42, 24, 2, 1);   // nothing stands at a bridge's foot
s.block(24, 34, 3, 1);   // the great crystal
s.block(36, 17, 2, 2).block(42, 17, 2, 2).block(27, 31, 3, 2).block(34, 30, 3, 3);   // nor beside a fall
// floors of crystal, and the crystals that stand along the walls: each on a cell of its own
s.blob(':', 25, 36.6, 2.4, 1.2, { on: '.' }).blob(':', 20, 12.6, 3, 1.4, { on: '.', seed: 2 }).blob(':', 8, 24, 2.4, 1.8, { on: '.', seed: 3 }).blob(':', 45, 21.6, 1.8, 1.6, { on: '.', seed: 4 }).blob(':', 44, 39.4, 2.6, 1.4, { on: '.', seed: 5 }).blob(':', 7, 39.6, 2.2, 1.4, { on: '.', seed: 6 }).blob(':', 45.4, 11, 1.6, 1.2, { on: '.', seed: 7 });
const isOpen = (x, y) => '.:=/H'.includes(s.at(x, y)), by = (x, y, f) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => f(x + i, y + j)), keepOff = (x, y) => s.ramps.some(q => x >= q.x - 2 && x <= q.x + q.w + 1 && y >= q.y - 2 && y <= q.y + q.n + 1) || s.decks.some(d => x >= d.x - 2 && x <= d.x + d.w + 1 && y >= d.y - 2 && y <= d.y + d.h + 1) || (y < 10 && x > 9 && x < 20);
for (let y = 7; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (s.at(x, y) === '^' && by(x, y, isOpen) && !keepOff(x, y) && rand(x, y, 41) < 0.3) s.set(x, y, 'c');
s.way(14, 6, 'asdal/crater_mid', 2, 'down').way(15, 6, 'asdal/crater_mid', 3, 'down'); s.spawn = { x: 14, y: 8 };
s.sign(18, 9, '대공동 하층\n\n구덩이 바닥의 수정 동굴.\n수정이 스스로 빛을 낸다.\n굴 밖: 대공동 중층').sign(28, 42, '빛의 못\n\n못 한가운데에 선 큰 수정은\n언제부터 있었는지 아무도 모른다.');
s.spots = { mouth: [14, 7], heart: [25, 36], alcove: [45, 12] }; s.finish();
const CRY = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.at(x, y) === 'c') CRY.push([x, y]); for (const x of [24, 25, 26]) CRY.push([x, 34]);
const low = (a, b) => s.walk[b - 1]?.[a] === '1';   // someone can stand right behind it: it stays short
if (process.argv.includes('--plan')) { console.log(s.text()); console.log(`${CRY.length} crystals`); } else {
  land('crater_low', { sketch: s, title: '대공동 하층', outdoor: false, seed: 43, wet: '~', fish: 0, cliff: { R: RK, tex: { sy: 1.2, band: 0.22 } }, sky: [9, 11, 22], json: () => ({ gloom: 0.46 }),
    of: { '.': 'floor', s: 'floor', '/': 'floor', ':': 'facet', '^': 'rock', c: 'rock', '~': 'pool', H: 'pool' },
    mat: { floor: { level: 2, R: FL, f: bedrock(FL, DU, 4, { drift: 0.6 }), rim: 1, face: RK, drop: { pool: 5 } }, facet: { level: 2.05, R: TQ, soft: 4, f: (g => (x, y, d) => (d < 2 ? DU[3] : mix(g(x, y), FL[3], 0.34)))(MAT.facet(TQ, 3)), rim: 0, face: RK, drop: { pool: 5 } },
      rock: { level: 2.1, R: RK, soft: 4, f: (g => (x, y) => { const c = mix(g(x, y), RK[1], 0.3); return nz(x, y, 30, 5) > 0.66 ? mix(c, DU[3], 0.3) : c; })(bedrock(RK, null, 6)), rim: 1, face: RK, drop: { pool: 8 } },
      pool: { level: 0, wet: 1, alone: 1, R: WT, soft: 6, f: water(WT, { still: 1, shallow: 6, deep: 15, bed: TQ[5] }) }, path: { level: 1.9, R: PA, f: path(PA), rim: 0, soft: 6, drop: { pool: 4 }, face: PA } },
    put: { s: sign,
      c: (S, x, y, a, b) => { const R = nz(a * 16, b * 16, 150, 7) > 0.6 ? VI : TQ, lw = low(a, b), big = !lw && rand(a, b, 9) < 0.4, w = lw ? 13 : big ? 18 : 15, h = lw ? 14 + (a % 2) * 3 : big ? 38 + ((a + b) % 3) * 6 : 24 + ((a * 3 + b) % 3) * 5, p = P.crystal(R, w, h, a * 7 + b); S.put(p, x + 8 - p.w / 2, y + 14, { shade: 0.3 }); if (big || (a + b) % 3 === 0) S.lights.push([x + 8, y + 8, S.zb(x + 8, y + 8) + h * 0.5, big ? 46 : 30, big ? 0.5 : 0.36, 0]); },
      '.': (S, x, y, a, b, n, r) => { const q = r.next(); if (q < 0.03) S.put(N.rock(RK, 9, 7, b % 5), x + 3, y + 12, { shade: 0.3 }); else if (q < 0.055) S.put(P.crystal(q < 0.045 ? TQ : VI, 7, 9, a + b), x + 3, y + 12, { shade: 0 }); },
      '~': (S, x, y, a, b, n, r) => { const q = r.next(), z = S.zb(x + 8, y + 8) + 1; if (q < 0.05) S.fx.push(['glint', x + 8, y + 8, z]); else if (q < 0.09) S.fx.push(['drip', x + 8, y + 8, z]); } },
    wood: [{ on: '^', gap: 84, sizes: [1, 0.66, 0.44], kinds: [{ w: 34, h: 56, n: 3, trunk: 0, pic: (w, h, q) => P.crystal(q % 3 === 2 ? VI : TQ, w, h, q + 3) }, { w: 40, h: 30, n: 2, trunk: 0, pic: (w, h, q) => N.rock(RK, w, h, q) }],
      bush: r => (r.next() < 0.14 ? N.rock(RK, 14 + Math.floor(r.next() * 3) * 4, 11 + Math.floor(r.next() * 2) * 3, 1 + Math.floor(r.next() * 4)) : r.next() < 0.1 ? P.crystal(TQ, 9, 12, Math.floor(r.next() * 9)) : null) }],
    after: S => { const m = P.caveMouth(RK, 126, 78, 36, null, col('night')); S.put(m, S.px(15) - m.w / 2, S.py(6) + 2, { shade: 0, tall: 1, z: 2 * 28 });
      const g = P.crystal(TQ, 44, 72, 5); S.put(g, S.px(25) + 8 - g.w / 2, S.py(34) + 14, { shade: 0.4, tall: 1 }); S.lights.push([S.px(25) + 8, S.py(34), 40, 96, 0.62, 0], [S.px(25) + 8, S.py(37), 6, 120, 0.3, 0], [S.px(15), S.py(7), 2 * 28 + 10, 60, 0.3, 0]); S.fx.push(['magic', S.px(25) + 8, S.py(34) - 4, 30, 1.5]); },
  });
  writeFileSync(new URL('../../../client/src/data/crater.json', import.meta.url), JSON.stringify({ crystals: CRY, glints: CRY.map(([x, y]) => (low(x, y) ? [x, y] : [x, y - 1])) }) + '\n');
}
void mix;
