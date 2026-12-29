#!/usr/bin/env node
// Bakes the move effects in recipes.mjs into client/public/movefx: one PNG per layer (the frames' colour on top, their
// additive light below, both cropped to what the effect ever draws) and index.json for ui/battleAnim.ts.
//
//   node tools/movefx/build.mjs            every move
//   node tools/movefx/build.mjs itsen      some
//   PREVIEW=1 ...                          also a contact sheet per move in tools/movefx/preview/
//
// pixelfx (MIT, https://github.com/patch-gg/pixelfx) is cloned into tools/movefx/pixelfx on first use.
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';
import { MOVES as BATTLE } from './recipes.mjs';
import { FORGE } from './forgefx.mjs';
import { PARTY } from './partyfx.mjs';
import { MINI } from './minifx.mjs';
import { SEAL } from './sealfx.mjs';
// FX_SET=forge bakes the forge minigame's effects (forgefx.mjs) into client/public/forge/fx instead; FX_SET=mini the
// other town minigames' (minifx.mjs) into client/public/minifx/fx; FX_SET=seal the ball stickers' (sealfx.mjs) into client/public/sealfx/fx; FX_SET=party 포켓몬 파티's (partyfx.mjs).
const SET = process.env.FX_SET;
const MOVES = SET === 'forge' ? FORGE : SET === 'mini' ? MINI : SET === 'seal' ? SEAL : SET === 'party' ? PARTY : BATTLE;

const HERE = dirname(fileURLToPath(import.meta.url));
const PFX = join(HERE, 'pixelfx');
if (!existsSync(join(PFX, 'src/core/index.js'))) execSync(`git clone --depth 1 https://github.com/patch-gg/pixelfx "${PFX}"`, { stdio: 'inherit' });
for (const d of readdirSync(join(HERE, 'own'))) cpSync(join(HERE, 'own', d), join(PFX, 'src/fx', d), { recursive: true });   // this game's own effects, among the library's (as vendor.mjs does)
const core = await import(pathToFileURL(join(PFX, 'src/core/index.js')).href);
const { encodePNG } = await import(pathToFileURL(join(PFX, 'tools/lib/png.mjs')).href);
const OUT = join(HERE, SET === 'forge' ? '../../client/public/forge/fx' : SET === 'mini' ? '../../client/public/minifx/fx' : SET === 'seal' ? '../../client/public/sealfx/fx' : SET === 'party' ? '../../client/public/party/fx' : '../../client/public/movefx');
mkdirSync(OUT, { recursive: true });
const BASE_FPS = 24;
// Effects made to hover over a floor: their shadow (a line hanging in the air here) starts this far above the origin,
// the pool of light on it (if any) that far.
const HOVER = { 'pickups/power-star': [5, 0], 'pickups/heart-pickup': [5, 0], 'pickups/crystal-shard': [5, 9], 'water/water-orb': [8, 24] };
// Bursts whose middle is this far above their origin (the floor). The minigames play an effect AT a point (a card, the struck
// metal), and mix these with ones drawn round their origin (sunbursts), so their pivot moves up to the middle; `foot: true`
// keeps it on the floor. The battle moves place each layer by its own `dy` instead (recipes.mjs).
const MIDDLE = { 'pickups/collect-burst': 31, 'pickups/power-star': 26, 'impacts/hit-spark': 21, 'impacts/crit-hit': 27, 'ice/snowflake-burst': 51, 'ui/confetti': 45 };
// Effects acted out by pixelfx's stock character: his figure would be baked in.
const ACTED = ['holy/heal', 'spawn/soul-rise', 'spawn/respawn-beam', 'spawn/dissolve-burn', 'spawn/shatter-death', 'spawn/disintegrate', 'holy/resurrection', 'impacts/hit-flash'];

/** Render one layer: frames of colour and light (RGBA), cropped, with the pivot moved along. */
async function renderLayer(L) {
  if (ACTED.includes(L.fx)) throw new Error(`${L.fx} draws the stock character`);
  const mod = await import(pathToFileURL(join(PFX, 'src/fx', L.fx + '.js')).href);
  const meta = { fps: 30, loop: false, duration: 1, ...mod.meta };
  const [W, H] = meta.size, [OX, OY] = meta.origin, up = SET && !L.foot ? MIDDLE[L.fx] ?? 0 : 0;
  const speed = L.speed ?? 1;
  const skip = L.skip ?? 0; // start this many seconds into the effect (steam without the puff's flash)
  const span = (Math.min(L.cut ?? meta.duration, meta.duration) - skip) / speed; // seconds on screen
  const FPS = L.fps ?? BASE_FPS;   // long ambient loops are baked with fewer frames a second (해저's fish)
  const n = Math.max(1, Math.round(span * FPS) + (L.loop ? 0 : 1));   // a loop's last frame is its first
  // a palette may be named after one of pixelfx's ramps ('ice', 'metal'...)
  const opts = Object.fromEntries(Object.entries(L.opts ?? {}).map(([k, v]) => [k, typeof v === 'string' && core.PAL[v] ? core.PAL[v] : v]));
  const fx = core.createFx(mod, { x: OX, y: OY, ...opts });
  const frame = core.createFrame(W, H);
  const frames = [];
  for (let k = 0; k < Math.round(skip * FPS); k++) fx.update(1 / FPS);
  for (let i = 0; i < n; i++) {
    if (i > 0) fx.update(speed / FPS);
    core.clearFrame(frame);
    fx.draw(frame);
    // fade the last quarter when the effect is cut short (or is one round of a loop: it has no end of its own)
    const fade = ((L.cut && L.cut < meta.duration) || (meta.loop && !L.loop) ? Math.min(1, (n - 1 - i) / Math.max(1, n * 0.25)) : 1)
      * ((meta.loop && !L.loop) || skip ? Math.min(1, (i + 1) / 3) : 1); // a loop starts mid-cycle: let it come in (unless played as a loop)
    const col = new Uint8ClampedArray(W * H * 4), lit = new Uint8ClampedArray(W * H * 4);
    for (let p = 0; p < W * H; p++) {
      const c = frame.color[p], l = frame.light[p];
      col[p * 4] = c & 255; col[p * 4 + 1] = (c >>> 8) & 255; col[p * 4 + 2] = (c >>> 16) & 255; col[p * 4 + 3] = ((c >>> 24) & 255) * fade;
      const lr = (l & 255) * fade, lg = ((l >>> 8) & 255) * fade, lb = ((l >>> 16) & 255) * fade;
      if (lr + lg + lb >= 3) { lit[p * 4] = lr; lit[p * 4 + 1] = lg; lit[p * 4 + 2] = lb; lit[p * 4 + 3] = 255; }
    }
    if (L.only === 'color') lit.fill(0);   // without its light (a scene's shafts and glows)
    if (L.only === 'light') col.fill(0);   // without the thing itself (a beam's dropped sword)
    if (L.solid) for (let p = 3; p < col.length; p += 4) if (col[p] < 200 * fade) col[p] = 0;   // only what is drawn solid (no see-through backdrop)
    if (HOVER[L.fx]) { col.fill(0, (OY - HOVER[L.fx][0]) * W * 4); if (HOVER[L.fx][1]) lit.fill(0, (OY - HOVER[L.fx][1]) * W * 4); }   // no floor shadow under a thing in the air
    if (L.noSmoke) for (let p = 0; p < col.length; p += 4) if (Math.max(col[p], col[p + 1], col[p + 2]) < 110 && Math.max(col[p], col[p + 1], col[p + 2]) - Math.min(col[p], col[p + 1], col[p + 2]) < 40) col[p + 3] = 0;   // dark grey smudges
    if (L.clip) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < L.clip[0] || y < L.clip[1] || x > L.clip[2] || y > L.clip[3]) for (const a of [col, lit]) a.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 4);
    frames.push({ col, lit });
  }
  // crop to everything ever drawn
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (const f of frames) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = (y * W + x) * 4;
    if (f.col[p + 3] || f.lit[p + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const cols = Math.min(n, Math.max(1, Math.ceil(Math.sqrt((n * h) / w)))), rows = Math.ceil(n / cols);
  const SW = cols * w, SH = rows * h * 2;
  const sheet = new Uint8ClampedArray(SW * SH * 4);
  frames.forEach((f, i) => {
    const cx = (i % cols) * w, cy = Math.floor(i / cols) * h;
    for (const [src, oy] of [[f.col, 0], [f.lit, rows * h]])
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const s = (((L.flip ? h - 1 - y : y) + y0) * W + x + x0) * 4, d = ((cy + oy + y) * SW + cx + x) * 4;
        sheet[d] = src[s]; sheet[d + 1] = src[s + 1]; sheet[d + 2] = src[s + 2]; sheet[d + 3] = src[s + 3];
      }
  });
  return { png: encodePNG(SW, SH, sheet), w, h, n, cols, rows, pivot: [OX - x0, L.flip ? h - 1 - (OY - up - y0) : OY - up - y0], frames, x0, y0, W, H };
}

const only = process.argv.slice(2);
const indexFile = join(OUT, 'index.json');
const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {};
for (const [id, m] of Object.entries(MOVES)) {
  if (only.length && !only.includes(id)) continue;
  const layers = [];
  for (const [i, L] of m.layers.entries()) {
    const r = await renderLayer(L);
    const img = `${id}-${i}.png`;
    writeFileSync(join(OUT, img), r.png);
    layers.push({ img, w: r.w, h: r.h, n: r.n, cols: r.cols, rows: r.rows, fps: L.fps ?? BASE_FPS, pivot: r.pivot, at: L.at, anchor: L.anchor ?? 'center',
      t: L.t ?? 0, scale: L.scale ?? 1, ...(L.under ? { under: true } : {}), ...(L.loop ? { loop: true } : {}), dir: !!L.dir, aim: !!L.aim, dx: L.dx ?? 0, dy: L.dy ?? 0 });
    process.stdout.write(`${id}[${i}] ${L.fx} ${r.w}x${r.h} x${r.n}  `);
  }
  index[id] = { layers, ...(m.dash ? { dash: true } : {}), ...(m.shake !== undefined ? { shake: m.shake } : {}) };
  console.log();
}
writeFileSync(indexFile, JSON.stringify(index));
console.log(`${Object.keys(index).length} effects -> ${OUT}`);
