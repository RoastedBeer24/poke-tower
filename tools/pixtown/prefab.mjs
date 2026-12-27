// A building that stands where the player puts it (마이 하우스's farm: game/homeLots.ts). It is drawn once on its own, its footprint's south-west corner at (0, 0, 0): x east, y south (so the
// footprint lies at y < 0), z up, and packed as a scene file of its own (public/scenes/prefab_<id>.bin). The game stands it at the lot's place (scene3.ts `place`), with what the head says besides:
// `shade` = the shadows it lays on the ground (ellipses: x, y, rx, ry, how dark), `spin` = a wheel of pictures that turns on it, lights for the night, smoke.
// How high it may be: a point z px up hides the ground z / sin(42°) px north of it, and whatever is behind a building must stay seen (crops, people): keep z <= 0.669 x (px from the footprint's
// north edge + 9), which `fits` checks for every corner of every solid (a narrow tip may be let through with `over`).
// A piece of furniture is made the same way (prefabs/decor.mjs): `anchor` = the column of its lot that the piece's own tile is (default the middle one), and no height rule (`over`: it is no
// higher than whoever stands beside it). A piece that is walked over (a path, a paddling pool) is laid flat just over the ground.
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { pack } from './pack.mjs'; import { kinds, pics, quads, reset } from './solids.mjs';
const MARKS = new URL('../../client/src/data/prefabs.json', import.meta.url);
/** client/src/data/prefabs.json: every drawing's mark (the scripts each add their own). */
export const saveMarks = made => { const all = { ...(existsSync(MARKS) ? JSON.parse(readFileSync(MARKS, 'utf8')) : {}), ...made }; writeFileSync(MARKS, JSON.stringify(Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1))))); };
export function prefab(id, [w, h], build, { over = 0, anchor = null } = {}) {
  reset(); const S = { lights: [], fx: [], shades: [], more: {}, base: () => 0, shade: (...a) => S.shades.push(a.map(v => Math.round(v * 100) / 100)) }; build(S);
  // every opaque px of every picture, where it stands (a wall's picture may be cut to the roof's line)
  let worst = 0; for (const [id2, [u0, v0, qw, qh], c] of quads) { const P = pics[id2]; for (let j = 0; j < qh; j++) for (let i = 0; i < qw; i++) { if (!P.d[(Math.floor(v0) + j) * P.w + Math.floor(u0) + i]) continue; const s2 = (i + 0.5) / qw, t = (j + 0.5) / qh, at = k => (c[k] * (1 - s2) + c[3 + k] * s2) * (1 - t) + (c[9 + k] * (1 - s2) + c[6 + k] * s2) * t, x = at(0), y = at(1), z = at(2);
    worst = Math.max(worst, z - 0.669 * (h * 16 + y + 9)); if (x < -6 || x > w * 16 + 6 || y > 6) throw new Error(`${id}: a px at ${x.toFixed(0)},${y.toFixed(0)} lies outside its lot`); } }
  if (worst > over + 0.01) throw new Error(`${id}: ${worst.toFixed(1)} px too high for what stands behind it`);
  void kinds; return pack('prefab/' + id, { tall: new Set(quads.keys()), heights: [[[0, 0]]], view: [0, 0, 0, 0], sky: [0, 0, 0], lights: S.lights, fx: S.fx, more: { lot: [w, h], ...(anchor === null ? {} : { anchor }), shade: S.shades, ...S.more } }); }
