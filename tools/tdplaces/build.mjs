// Draws the tower defense's fields with the pixelfx toolkit (the grounds, colours and props of tools/legendplaces): node tools/tdplaces/build.mjs [id ...] → client/public/front/maps/<id>.png.
// One cell = 40 pixels. What is drawn is read off the same rows the game plays on (maps.mjs): the road is where a route runs, a 언덕 is a raised block with a cliff under it, `#` is what
// the theme surrounds the field with (woods, water, lava, sky) and the only place props stand, so nothing ever covers a cell one can use. all.sh also writes the cells (cells.mjs).
import { mkdirSync, writeFileSync } from 'fs';
import { clamp, MAT, mix, nz, Pic, png, ramp, rand, Rng, step } from '../legendplaces/lib.mjs';
import { PROPS } from '../legendplaces/props.mjs';
import { C } from '../legendplaces/places.mjs';
import { MAPS } from './maps.mjs';
const OUT = new URL('../../client/public/front/maps/', import.meta.url).pathname, S = 40;
const C2 = { rind: [0.33, 0.34, 0.05, 0.42], deepgr: [0.4, 0.4, 0.06, 0.5], abyss: [0.7, 0.4, 0.05, 0.5], astral: [0.72, 0.46, 0.1, 0.8], cave: [0.63, 0.26, 0.06, 0.56], cloud: [0.58, 0.3, 0.5, 0.99] };
const col = n => { const c = C2[n] ?? C[n]; if (!c) throw new Error('no colour ' + n); return ramp(...c); };
MAT.rock = (R, s) => (x, y) => { const v = nz(x * 1.9, y * 0.5, 15, s), w = nz(x, y, 9, s + 4); return step(R, 0.34 + (v - 0.5) * 0.7 + (w > 0.62 ? 0.12 : 0) - (Math.abs(v - 0.5) < 0.02 ? 0.18 : 0), x, y, 0.3); };
MAT.brush = (R, s) => (x, y) => step(R, 0.2 + (nz(x * 2.4, y, 9, s) - 0.5) * 0.8, x, y, 0.4);
MAT.water = (R, s) => (x, y) => { const w = y + Math.sin(x * 0.05 + s) * 3 + nz(x, y, 30, s) * 14, u = ((w % 9) + 9) % 9, k = nz(x, y, 46, s + 2); return u < 1 && k > 0.5 ? R[5] : u < 2.2 && k > 0.58 ? R[4] : k < 0.42 ? R[2] : R[3]; };
MAT.lava = (R, s) => (x, y) => { const v = nz(x, y, 22, s), w = Math.abs(nz(x, y, 12, s + 3) - 0.5); return w < 0.02 ? R[6] : w < 0.05 ? R[5] : v > 0.56 ? R[4] : v < 0.42 ? R[2] : R[3]; };
MAT.cloud = (R, s) => (x, y) => { const v = nz(x, y * 1.8, 48, s) * 0.7 + nz(x, y * 1.8, 17, s + 4) * 0.3; return v > 0.6 ? R[6] : v > 0.52 ? R[5] : v > 0.45 ? R[4] : R[3]; };
const mat = (t, seed) => { const [m, c] = t.split('.'); if (!MAT[m]) throw new Error('no ground ' + m); return MAT[m](col(c), seed); };
/** ground · road · the top and the face of a 언덕 · what lies round the field · props for it (tall ones only where nothing is behind them) · what a pit shows */
const TH = (g, road, top, face, out, props, pit = 'coal', dark = 0.82, bush = 'leaf.rose', slow = 'sand.gold') => ({ g, road, top, face, out, props: props.split(' '), pit, dark, bush, slow });
const THEMES = {
  meadow: TH('grass.leaf', 'dirt.earth', 'grass.lime', 'rock.earth', 'moss.pinegr', 'tree.leaf.wood tree.moss.wood bush.leaf.rose bush.moss.yellow rock.grey flowers.leaf.yellow'),
  forest: TH('grass.pinegr', 'dirt.bark', 'moss.moss', 'rock.bark', 'brush.deepgr', 'tree.deepgr.wood pine.pinegr.wood tree.moss.wood mushroom.red.cream bush.moss.rose log.wood.moss', 'coal', 0.72),
  brook: TH('grass.lime', 'dirt.sand', 'grass.jade', 'rock.grey', 'water.sea', 'rock.grey reeds.leaf.wood stones.grey rock.slate reeds.lime.wood', 'navy', 1),
  cave: TH('cobble.cave', 'shard.dusk', 'facet.slate', 'rock.coal', 'rock.coal', 'stalag.cave crystal.aqua crystal.violet rock.slate shardlet.aqua spire.slate', 'void', 0.8, 'moss.aqua', 'mud.mud'),
  desert: TH('sand.sand', 'dirt.clay', 'shard.clay', 'rock.rust', 'sand.gold', 'cactus.moss.red rock.clay boulder.clay ribs.bone skull.bone stones.clay', 'bark', 0.86),
  shore: TH('sand.cream', 'plank.wood', 'cobble.grey', 'rock.slate', 'water.aqua', 'rock.deep shell.cream coral.red rock.slate stones.grey coral.pink', 'navy', 1),
  volcano: TH('ash.ash', 'basalt.rust', 'basalt.coal', 'rock.coal', 'lava.lava', 'spire.rust boulder.ash rock.rust stones.ash spire.ash', 'lava', 1),
  snow: TH('snow.snow', 'slab.frost', 'snow.white', 'rock.frost', 'snow.frost', 'pine.frost.wood pine.snow.wood icicles.ice rock.snow crystal.ice dead.bark.bark', 'deep', 0.84, 'frost.white', 'snow.sky'),
  ruins: TH('slab.warm', 'tile.sand', 'marble.cream', 'brick.bone', 'moss.olive', 'pillar.warm statue.warm.gold monolith.grey.gold bush.olive.rose vine.moss.wood stump.warm', 'coal', 0.8, 'moss.yellow'),
  den: TH('cobble.dusk', 'dirt.ash', 'slab.iron', 'rock.coal', 'rock.void', 'spire.dusk brazier.iron.fire skull.bone ribs.bone rock.dusk boulder.coal', 'void', 0.9),
  summit: TH('marble.pearl', 'tile.gold', 'marble.white', 'brick.sky', 'cloud.cloud', 'pillar.white banner.iron.sky crystal.sky pillar.pearl stump.white', 'sky', 1),
  rift: TH('facet.violet', 'tile.dusk', 'slab.night', 'brick.abyss', 'stars.space', 'crystal.violet monolith.dusk.lilac shardlet.lilac spire.night crystal.astral', 'void', 1),
};
const dark = (c, k) => mix(c, 0xff000000, 1 - k), light = (c, k) => mix(c, 0xffffffff, k);
const seg = (x, y, a, b, c, d) => { const p = c - a, q = d - b, t = p || q ? clamp(((x - a) * p + (y - b) * q) / (p * p + q * q)) : 0; return Math.hypot(x - a - p * t, y - b - q * t); };
function draw(m, n) {
  const T = THEMES[m.theme]; if (!T) throw new Error(m.id + ': no theme ' + m.theme); const w = m.rows[0].length, h = m.rows.length, W = w * S, H = h * S, pic = new Pic(W, H), seed = 11 + n * 7, rng = new Rng(seed);
  const at = (cx, cy) => (cx < 0 || cy < 0 || cx >= w || cy >= h ? '#' : m.rows[cy][cx]), G = mat(T.g, seed), ROAD = mat(T.road, seed + 1), TOP = mat(T.top, seed + 2), FACE = mat(T.face, seed + 3), OUTM = mat(T.out, seed + 4);
  const WATER = MAT.water(col('sea'), seed + 5), LAVA = MAT.lava(col('lava'), seed + 6), ICE = MAT.ice(col('ice'), seed + 7), DEEP = mat(T.slow, seed + 8), pitR = col(T.pit), red = col('red'), blue = col('sky'), volt = col('volt'), steel = col('steel');
  const segs = []; for (const r of m.routes) for (let i = 1; i < r.length; i++) segs.push([r[i - 1][0] * S + S / 2, r[i - 1][1] * S + S / 2, r[i][0] * S + S / 2, r[i][1] * S + S / 2]);
  const ends = m.routes.flatMap(r => [[r[0], 'R'], [r[r.length - 1], 'B']]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = (nz(x, y, 17, seed) - 0.5) * 9, wy = (nz(x, y, 17, seed + 9) - 0.5) * 9, cx = Math.floor(x / S), cy = Math.floor(y / S), ch = at(cx, cy), u = x - cx * S, v = y - cy * S;
    const soft = at(Math.floor((x + wx) / S), Math.floor((y + wy) / S)), high = ch === '^'; let c;
    if (high) { // a block: crisp, lit from the top left
      const below = at(cx, cy + 1) !== '^', above = at(cx, cy - 1) !== '^', left = at(cx - 1, cy) !== '^', right = at(cx + 1, cy) !== '^';
      if (below && v >= S - 9) c = v === S - 9 ? dark(FACE(x, y), 0.55) : dark(FACE(x, y * 2.2), v > S - 3 ? 0.62 : 0.86);
      else { c = TOP(x, y); if (above && v < 2) c = light(c, v === 0 ? 0.3 : 0.14); if (left && u < 2) c = light(c, 0.16); if (right && u >= S - 2) c = dark(c, 0.72); if ((u === 0 && !left) || (v === 0 && !above)) c = dark(c, 0.9); }
    } else {
      let d = 1e9; for (const s of segs) d = Math.min(d, seg(x, y, ...s)); const onRoad = d < 14.5 + (nz(x, y, 11, seed + 12) - 0.5) * 6 && soft !== '#' && soft !== '^';
      const k = soft === '#' && ch !== '#' ? ch : soft === '^' ? ch : soft; // the ragged edge runs between ground and what surrounds it
      if (ch === '#' || (k === '#' && !onRoad)) c = dark(OUTM(x, y), T.dark);
      else if (ch === 'o') { const r = Math.hypot(u - S / 2, (v - S / 2) * 1.25) + (nz(x, y, 7, seed) - 0.5) * 5; c = r < 11 ? pitR[0] : r < 13.5 ? pitR[1] : r < 15.5 ? dark(G(x, y), 0.6) : G(x, y); }
      else if (ch === '~') c = onRoad ? mix(WATER(x, y), ROAD(x, y), 0.3) : WATER(x, y);
      else if (ch === 'l') c = onRoad && d < 8 ? mix(LAVA(x, y), ROAD(x, y), 0.45) : LAVA(x, y);
      else if (ch === 'i') c = ICE(x, y);
      else if (ch === 'q') c = dark(DEEP(x, y), 0.92);
      else c = onRoad ? ROAD(x, y) : G(x, y);
      if (onRoad && d > 12 && ch !== '~' && ch !== 'l' && ch !== 'i') c = dark(c, 0.86); // the road's rim
      if (at(cx, cy - 1) === '^' && v < 5 && ch !== '#') c = dark(c, 0.72 + v * 0.05); // a block's shadow
      if (ch !== '#' && ch !== 'o' && ((u === 0 && at(cx - 1, cy) !== '#' && at(cx - 1, cy) !== '^') || (v === 0 && at(cx, cy - 1) !== '#' && at(cx, cy - 1) !== '^'))) c = dark(c, 0.9); // the cells, faintly
    }
    pic.set(x, y, c);
  }
  // what is on the ground: where the foes come in (red), what is defended (blue), the 풀숲, the 전기 장벽's posts
  for (const [[cx, cy], k] of ends) { const R = k === 'R' ? red : blue, X = cx * S + S / 2, Y = cy * S + S / 2; for (let y = -15; y <= 15; y++) for (let x = -18; x <= 18; x++) { const r = Math.hypot(x / 17, y / 12); if (r < 1 && r > 0.72) pic.set(X + x, Y + y, R[r > 0.9 ? 2 : k === 'R' ? 4 : 5]); else if (r <= 0.72 && k === 'R') pic.set(X + x, Y + y, r < 0.45 ? 0xff120a0c : red[1]); else if (r <= 0.72 && (x + y) % 2 === 0) pic.set(X + x, Y + y, blue[4]); } }
  const things = [];
  for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) { const ch = at(cx, cy);
    if (ch === 'g') for (const [dx, dy] of [[11, 18], [28, 22], [19, 34]]) things.push(['bush.' + T.bush, cx * S + dx, cy * S + dy + 4]);
    if (ch === 'e') for (const dy of [3, S - 9]) for (let j = 0; j < 6; j++) for (let i = 0; i < 12; i++) pic.set(cx * S + 14 + i, cy * S + dy + j, j === 0 ? steel[5] : i === 0 || i === 11 || j === 5 ? steel[1] : (i === 5 || i === 6) && j > 1 && j < 4 ? volt[5] : steel[3]);
    if (ch === '#') { const edge = cx === 0 || cy === 0 || cx === w - 1 || cy === h - 1, n2 = rng.next() < (edge ? 0.8 : 0.6) ? 1 + (rng.next() < 0.35 ? 1 : 0) : 0;
      for (let i = 0; i < n2; i++) { const name = T.props[Math.floor(rng.next() * T.props.length)], [p, a, b] = name.split('.'), o = PROPS[p](col(a), col(b ?? a)), tall = o.h > 46; if (tall && at(cx, cy - 1) !== '#') { i--; if (rng.next() < 0.3) break; continue; }
        things.push([name, cx * S + 8 + rng.next() * 24, cy * S + 22 + rng.next() * 16, o]); } }
  }
  things.sort((a, b) => a[2] - b[2]);
  for (const [name, x, y, made] of things) { const [p, a, b] = name.split('.'), o = (made ?? PROPS[p](col(a), col(b ?? a))).crop(), X = Math.round(x - o.w / 2), Y = Math.round(y - o.h);
    for (let j = 0; j < 5; j++) for (let i = -o.w / 2 + j; i < o.w / 2 - j; i++) { const px = Math.round(x + i), py = Math.round(y - 2 + j * 0.6); if (pic.get(px, py) && at(Math.floor(px / S), Math.floor(py / S)) !== '^') pic.set(px, py, dark(pic.get(px, py), 0.7)); }
    pic.put(o, X, Y, rand(X, Y, 3) > 0.5); }
  return pic;
}
mkdirSync(OUT, { recursive: true }); const only = process.argv.slice(2);
MAPS.forEach((m, n) => { if (only.length && !only.includes(m.id)) return; const p = draw(m, n), buf = png(p); writeFileSync(OUT + m.id + '.png', buf); console.log(m.id, p.w + 'x' + p.h, Math.round(buf.length / 1024) + ' KB'); });
