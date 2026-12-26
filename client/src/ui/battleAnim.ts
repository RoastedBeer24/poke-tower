// Plays PokeRogue's move animations (converted from the original RPG Maker / Showdown anims)
// on a canvas laid over the arena. Coordinates in the data put the user at (0,0) and the
// target at (128,-64) on PokeRogue's 320x180 screen; we map that line onto the real sprites.
import { ballSheet } from '../game/balls';
import type { Seal } from '../game/seals';
import { getState, battleSpeed } from './store';

const BASE = 'https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/beta';
const FRAME_MS = 50; // 3 game frames at 60 fps, like PokeRogue
const CELL = 96;

interface AnimFrame { x: number; y: number; zoomX: number; zoomY: number; angle?: number; visible: boolean; target: number; graphicFrame: number; opacity: number; blendType?: number; focus?: number; mirror?: boolean }
interface AnimData { graphic: string; frames: AnimFrame[][]; frameTimedEvents?: Record<string, { eventType: string; resourceName?: string; volume?: number; pitch?: number }[]> }

const jsonCache = new Map<string, Promise<AnimData | null>>();
const imgCache = new Map<string, Promise<HTMLImageElement | null>>();

// Moves with no PokeRogue anim of their own borrow the closest one by meaning (every other usable move has a file).
const ALIAS: Record<string, string> = {
  snowscape: 'hail', 'tera-blast': 'hyper-beam',
  // This game's own moves (game/battle/custom.ts)
  'meteor-barrage': 'comet-punch', 'love-wave': 'water-pulse', 'acrobatic-dance': 'aqua-step',
  // Legends Z-A's Mega Zygarde move
  'nihil-light': 'core-enforcer', 'triple-unit': 'flash-cannon', 'dempsey-roll': 'mach-punch', 'sand-tempest': 'sandsear-storm',
  // The owner's new moves (game/battle/newMoves.ts)
  'bugs-struggle': 'first-impression', itsen: 'volt-tackle', 'thunder-reverb': 'discharge', 'purify-bubble': 'bubble-beam', 'wave-slice': 'razor-shell',
  'insight-strike': 'psyshock', 'aero-turn': 'u-turn', 'freeze-growl': 'icy-wind', 'strange-lamp': 'will-o-wisp', 'ice-dance': 'aurora-beam',
  'jet-wing': 'megahorn', 'king-sword': 'behemoth-blade', 'flash-bang': 'zap-cannon', 'storm-dive': 'brave-bird', 'stealth-flying': 'aerial-ace',
  'crimson-lotus': 'blast-burn', 'psycho-jump': 'psybeam', 'cure-rain': 'water-pulse', 'thunder-arrow': 'charge-beam', 'psych-out': 'psychic-noise',
  'night-veil': 'wonder-room', 'verdant-storm': 'leaf-storm', 'polar-spear': 'icicle-crash', 'mystic-return': 'dazzling-gleam', 'pierce-drill': 'drill-run',
  'sudden-eater': 'crunch', 'time-recall': 'roar-of-time', 'frost-sword': 'ice-spinner', 'terror-gas': 'poison-gas', 'throw-shuriken': 'water-shuriken',
  'hot-toxic': 'flamethrower', forestrap: 'power-whip', 'rip-off': 'knock-off', stealsteel: 'stealth-rock', 'magical-melody': 'sing',
  // PokeRogue's files for these have no frames: Rest falls asleep, Secret Power is Body Slam off-terrain (as in Gen 4+ buildings)
  rest: 'common-sleep', 'secret-power': 'body-slam',
  // Hidden Power of each type, and the CAP moves
  ...Object.fromEntries(['bug', 'dark', 'dragon', 'electric', 'fighting', 'fire', 'flying', 'ghost', 'grass', 'ground', 'ice', 'poison', 'psychic', 'rock', 'steel', 'water'].map(t => [`hidden-power-${t}`, 'hidden-power'])),
  'paleo-wave': 'ancient-power', 'shadow-strike': 'shadow-claw', 'polar-flare': 'ice-burn',
  // Max moves: the type's most spectacular strike, matched to what the move looks like
  'max-strike': 'hyper-beam', 'max-flare': 'blast-burn', 'max-geyser': 'water-spout', 'max-lightning': 'thunder', 'max-overgrowth': 'frenzy-plant',
  'max-hailstorm': 'blizzard', 'max-knuckle': 'dynamic-punch', 'max-ooze': 'sludge-bomb', 'max-quake': 'lands-wrath', 'max-airstream': 'bleakwind-storm',
  'max-mindstorm': 'psycho-boost', 'max-flutterby': 'bug-buzz', 'max-rockfall': 'rock-slide', 'max-phantasm': 'astral-barrage', 'max-wyrmwind': 'dragon-energy',
  'max-darkness': 'night-daze', 'max-steelspike': 'steel-beam', 'max-starfall': 'moonblast', 'max-guard': 'protect',
  // G-Max moves: the Pokemon's own signature move, else the move with the same effect
  'g-max-vine-lash': 'power-whip', 'g-max-wildfire': 'heat-wave', 'g-max-cannonade': 'hydro-cannon', 'g-max-befuddle': 'silver-wind', 'g-max-volt-crash': 'pika-papow',
  'g-max-gold-rush': 'make-it-rain', 'g-max-chi-strike': 'cross-chop', 'g-max-terror': 'spirit-shackle', 'g-max-foam-burst': 'bubble-beam', 'g-max-resonance': 'aurora-beam',
  'g-max-cuddle': 'veevee-volley', 'g-max-replenish': 'body-slam', 'g-max-malodor': 'gunk-shot', 'g-max-meltdown': 'double-iron-bash', 'g-max-drum-solo': 'drum-beating',
  'g-max-fireball': 'pyro-ball', 'g-max-hydrosnipe': 'snipe-shot', 'g-max-wind-rage': 'hurricane', 'g-max-gravitas': 'gravity', 'g-max-stonesurge': 'stone-axe',
  'g-max-volcalith': 'diamond-storm', 'g-max-tartness': 'apple-acid', 'g-max-sweetness': 'grav-apple', 'g-max-sandblast': 'sand-tomb', 'g-max-stun-shock': 'overdrive',
  'g-max-centiferno': 'fire-spin', 'g-max-smite': 'strange-steam', 'g-max-snooze': 'yawn', 'g-max-finale': 'decorate', 'g-max-steelsurge': 'heavy-slam',
  'g-max-depletion': 'dragon-pulse', 'g-max-one-blow': 'wicked-blow', 'g-max-rapid-flow': 'surging-strikes',
  // Z-moves: type Z-moves by look, exclusive ones from their base move
  'breakneck-blitz': 'giga-impact', 'all-out-pummeling': 'close-combat', 'supersonic-skystrike': 'sky-attack', 'acid-downpour': 'sludge-wave',
  'tectonic-rage': 'precipice-blades', 'continental-crush': 'rock-wrecker', 'savage-spin-out': 'string-shot', 'never-ending-nightmare': 'shadow-force',
  'corkscrew-crash': 'gyro-ball', 'inferno-overdrive': 'overheat', 'hydro-vortex': 'whirlpool', 'bloom-doom': 'seed-flare', 'gigavolt-havoc': 'zap-cannon',
  'shattered-psyche': 'psychic', 'subzero-slammer': 'sheer-cold', 'devastating-drake': 'dragon-rush', 'black-hole-eclipse': 'dark-void', 'twinkle-tackle': 'spirit-break',
  '10-000-000-volt-thunderbolt': 'thunderbolt', 'stoked-sparksurfer': 'electro-drift', 'genesis-supernova': 'expanding-force', 'guardian-of-alola': 'natures-madness',
  'lets-snuggle-forever': 'play-rough', 'malicious-moonsault': 'darkest-lariat', 'menacing-moonraze-maelstrom': 'moongeist-beam', 'searing-sunraze-smash': 'sunsteel-strike',
  'soul-stealing-7-star-strike': 'spectral-thief', 'splintered-stormshards': 'stone-edge', 'clangorous-soulblaze': 'clanging-scales',
};
export const animFile = (move: string) => { const f = move.toLowerCase().replace(/['.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return ALIAS[f] ?? f; };

function loadAnim(name: string): Promise<AnimData | null> {
  let p = jsonCache.get(name);
  if (!p) {
    p = fetch(`${BASE}/battle-anims/${name}.json`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => (Array.isArray(d) ? d[0] : d) as AnimData | null)
      .catch(() => null);
    jsonCache.set(name, p);
  }
  return p;
}
export function loadImg(src: string): Promise<HTMLImageElement | null> {
  let p = imgCache.get(src);
  if (!p) {
    p = new Promise(res => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    });
    imgCache.set(src, p);
  }
  return p;
}
const timeout = <T,>(p: Promise<T>, ms: number, v: T) => Promise.race([p, new Promise<T>(r => setTimeout(() => r(v), ms))]);

/** The first sound of a move's animation (전설 보스전: the player's own moves). */
export async function moveSe(name: string, volume = 100) { const d = await loadAnim(animFile(name)); for (const l of Object.values(d?.frameTimedEvents ?? {})) for (const e of l) if (e.eventType === 'AnimTimedSoundEvent' && e.resourceName) { playSe(e.resourceName, Math.min(volume, e.volume ?? 100), e.pitch); return; } }
export function playSe(name: string, volume = 100, pitch = 100) {
  const s = getState().settings;
  const v = Math.max(0, Math.min(1, s.master * s.sfx)) * (volume / 100) * 0.6;
  if (v <= 0) return;
  try {
    const el = new Audio(`${BASE}/audio/battle_anims/${encodeURIComponent(name)}`);
    el.volume = Math.min(1, v);
    el.playbackRate = pitch / 100;
    void el.play().catch(() => undefined);
  } catch {
    /* audio unavailable */
  }
}

/** Centre of an element relative to the arena, in arena pixels. */
function centre(arena: HTMLElement, el: HTMLElement) {
  const a = arena.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2 };
}

/** `under` = on the ground: behind both sides' Pokemon, over the platforms. */
function overlay(arena: HTMLElement, under = false) {
  const c = document.createElement('canvas');
  c.className = 'anim-layer';
  c.width = arena.clientWidth;
  c.height = arena.clientHeight;
  const mon = under ? [...arena.children].find(e => e.classList.contains('mon')) : undefined;
  if (mon) { c.style.zIndex = '0'; arena.insertBefore(c, mon); } else arena.appendChild(c);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

// ---- This game's own move effects, baked from pixelfx (tools/movefx: recipes.mjs, build.mjs) ----
interface FxLayer { img: string; w: number; h: number; n: number; cols: number; rows: number; fps: number; pivot: [number, number];
  at: 'user' | 'target' | 'travel' | 'center'; anchor: 'center' | 'feet'; t: number; scale: number; dir: boolean; aim?: boolean; dx: number; dy: number;
  /** lies on the ground: drawn behind the Pokemon */ under?: boolean }
interface FxMove { layers: FxLayer[]; dash?: boolean; shake?: number }
const FX_ROOT = `${import.meta.env.BASE_URL}movefx/`;
let fxIndex: Promise<Record<string, FxMove> | null> | null = null;
const loadFxIndex = () => (fxIndex ??= fetch(`${FX_ROOT}index.json`).then(r => (r.ok ? r.json() : null)).catch(() => null));
const fxKey = (moveName: string) => moveName.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Where a Pokemon stands in the arena: its centre and the line under it. */
function spot(arena: HTMLElement, el: HTMLElement) {
  const a = arena.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2, feet: r.top - a.top + r.height * 0.92 };
}

async function playFxMove(arena: HTMLElement, user: HTMLElement, target: HTMLElement | null, m: FxMove): Promise<boolean> {
  const imgs = await Promise.all(m.layers.map(L => timeout(loadImg(FX_ROOT + L.img), 2500, null)));
  if (imgs.some(i => !i)) return false;
  const tgt = target && target !== user ? target : null;
  const u = spot(arena, user);
  const t = tgt ? spot(arena, tgt) : { x: u.x + (u.x < arena.clientWidth / 2 ? 1 : -1) * arena.clientWidth * 0.35, y: u.y - arena.clientHeight * 0.35, feet: u.feet - arena.clientHeight * 0.35 };
  const px = arena.clientHeight / 180;
  const side = t.x >= u.x ? 1 : -1; // which way the target is
  const ang = Math.atan2(t.y - u.y, t.x - u.x);
  const span = (L: FxLayer) => L.n / L.fps;
  const total = Math.max(...m.layers.map(L => L.t + span(L)), m.dash ? 0.45 : 0, m.shake !== undefined ? m.shake + 0.3 : 0);
  // the light goes on a canvas of its own, added to everything under it (an additive draw on a transparent canvas would
  // only turn the canvas black where the glow is dim); what lies on the ground has its own pair behind the Pokemon
  const pair = (under: boolean) => {
    const col = overlay(arena, under), lit = overlay(arena, under);
    lit.c.style.mixBlendMode = CSS.supports('mix-blend-mode', 'plus-lighter') ? 'plus-lighter' : 'screen';
    lit.g.globalCompositeOperation = 'lighter';
    return [col, lit] as const;
  };
  const over = pair(false), low = m.layers.some(L => L.under) ? pair(true) : null;
  const all = [...over, ...(low ?? [])];
  const start = performance.now();
  try {
    await new Promise<void>(done => {
      const tick = () => {
        const e = ((performance.now() - start) / 1000) * battleSpeed();
        for (const o of all) o.g.clearRect(0, 0, o.c.width, o.c.height);
        // the user's lunge and the target's shake
        if (m.dash) {
          const k = e < 0.1 ? e / 0.1 : e < 0.2 ? 1 : Math.max(0, 1 - (e - 0.2) / 0.25);
          user.style.translate = k > 0 ? `${(t.x - u.x) * 0.55 * k}px ${(t.y - u.y) * 0.55 * k}px` : '';
          user.style.opacity = k > 0 && k < 1 ? '0.45' : '';
        }
        if (tgt && m.shake !== undefined) {
          const s = e - m.shake;
          tgt.style.translate = s > 0 && s < 0.3 ? `${Math.round(Math.sin(s * 70) * 3 * px * (1 - s / 0.3))}px 0px` : '';
        }
        m.layers.forEach((L, i) => {
          const le = e - L.t;
          if (le < 0 || le >= span(L)) return;
          const f = Math.min(L.n - 1, Math.floor(le * L.fps));
          let x: number, y: number, rot = 0, flip = L.dir && side < 0;
          if (L.at === 'travel') {
            const k = le / span(L);
            x = u.x + (t.x - u.x) * k + L.dx * px * L.scale; y = u.y + (t.y - u.y) * k + L.dy * px * L.scale;
            if (L.dir) { rot = ang; flip = false; }
          } else if (L.at === 'center') {
            x = (u.x + t.x) / 2 + L.dx * px * L.scale; y = (u.y + t.y) / 2 + L.dy * px * L.scale;
          } else {
            const p = L.at === 'user' ? u : t;
            // pointed at the target, kept upright: drawn facing right, turned, mirrored when it points left
            if (L.aim) { rot = side < 0 ? ang - Math.PI : ang; flip = side < 0; }
            x = p.x + L.dx * px * L.scale * (L.dir ? side : 1);
            y = (L.anchor === 'feet' ? p.feet : p.y) + L.dy * px * L.scale;
          }
          const sx = (f % L.cols) * L.w, sy = Math.floor(f / L.cols) * L.h;
          const k = px * L.scale;
          const img = imgs[i]!;
          const [col, lit] = L.under && low ? low : over;
          for (const [cx, oy] of [[col.g, 0], [lit.g, L.rows * L.h]] as const) {
            cx.save();
            cx.translate(x, y);
            if (rot) cx.rotate(rot);
            if (flip) cx.scale(-1, 1);
            cx.drawImage(img, sx, sy + oy, L.w, L.h, -L.pivot[0] * k, -L.pivot[1] * k, L.w * k, L.h * k);
            cx.restore();
          }
        });
        if (e >= total) done();
        else setTimeout(tick, 16); // timers, not animation frames: a hidden tab must not hold the battle up
      };
      tick();
    });
  } finally {
    for (const o of all) o.c.remove();
    user.style.translate = ''; user.style.opacity = '';
    if (tgt) tgt.style.translate = '';
  }
  return true;
}

/** Fetch a move's animation data and graphic so the first use plays without a pause. */
export function preloadMoveAnim(moveName: string) {
  void loadFxIndex().then(ix => { for (const L of ix?.[fxKey(moveName)]?.layers ?? []) void loadImg(FX_ROOT + L.img); });
  void loadAnim(animFile(moveName)).then(d => { if (d?.graphic) void loadImg(`${BASE}/images/battle_anims/${encodeURIComponent(d.graphic)}.png`); });
}

/** Moves that only call another move: nothing of their own (and no fallback). */
const NO_ANIM = new Set(['nature-power']);

/**
 * Play a move's animation. Resolves false when there is no animation for it
 * (the caller then falls back to a simple flash).
 */
export async function playMoveAnim(arena: HTMLElement, user: HTMLElement, target: HTMLElement | null, moveName: string, fallback?: string): Promise<boolean> {
  if (NO_ANIM.has(animFile(moveName))) return true; // the move it calls animates instead
  const own = (await timeout(loadFxIndex(), 1500, null))?.[fxKey(moveName)];
  if (own && (await playFxMove(arena, user, target, own).catch(() => false))) return true;
  let data = await timeout(loadAnim(animFile(moveName)), 1500, null);
  if (!data?.frames?.length && fallback) data = await timeout(loadAnim(fallback), 1500, null);
  if (!data?.frames?.length) return false;
  const sheet = data.graphic ? await timeout(loadImg(`${BASE}/images/battle_anims/${encodeURIComponent(data.graphic)}.png`), 1500, null) : null;
  const tgt = target && target !== user ? target : null;
  const u = centre(arena, user);
  const t = tgt ? centre(arena, tgt) : { x: u.x + (u.x < arena.clientWidth / 2 ? 1 : -1) * arena.clientWidth * 0.35, y: u.y - arena.clientHeight * 0.35 };
  const px = arena.clientHeight / 180;
  // Similarity transform taking (0,0)->(128,-64) onto user->target.
  const sx = 128, sy = -64;
  const dx = t.x - u.x, dy = t.y - u.y;
  const den = sx * sx + sy * sy;
  const a = (dx * sx + dy * sy) / den, b = (dy * sx - dx * sy) / den;
  const map = (x: number, y: number) => ({ x: u.x + a * x - b * y, y: u.y + b * x + a * y });
  // Where a frame point lands, by its focus (PokeRogue's getGraphicFrameData): 1 = offset from the target,
  // 2 = offset from the user (both unrotated; x mirrored when the foe is the user, y never, so rising things rise),
  // 3 = along the user->target line, 4 = a fixed spot on PokeRogue's 320x180 screen (the arena is 16:9 too).
  const foeUser = user.classList.contains('foe') || (!user.classList.contains('me') && dx < 0);
  const mx = foeUser ? -1 : 1;
  const tf = tgt ? t : u; // a move on itself: PokeRogue's target is the user (the line stays a virtual one for focus 3)
  const at = (focus: number | undefined, x: number, y: number) =>
    focus === 1 ? { x: tf.x + (x - sx) * px * mx, y: tf.y + (y - sy) * px }
      : focus === 2 ? { x: u.x + x * px * mx, y: u.y + y * px }
        : focus === 4 ? { x: ((x + 106) / 320) * arena.clientWidth, y: ((y + 116) / 180) * arena.clientHeight }
          : map(x, y);
  // Graphics are mirrored when their positions are: focus 1/2 with the foe as user, focus 3 when the line runs right to left.
  const mirrored = (focus: number | undefined) => (focus === 1 || focus === 2 ? foeUser : focus === 4 ? false : dx < 0);
  const { c, g } = overlay(arena);
  const cols = sheet ? Math.max(1, Math.floor(sheet.width / CELL)) : 1;
  const els: [HTMLElement | null, { x: number; y: number }][] = [[user, u], [tgt, t]];
  try {
    for (let i = 0; i < data.frames.length; i++) {
      for (const ev of data.frameTimedEvents?.[i] ?? []) if (ev.eventType === 'AnimTimedSoundEvent' && ev.resourceName) playSe(ev.resourceName, ev.volume, ev.pitch);
      g.clearRect(0, 0, c.width, c.height);
      for (const f of data.frames[i]) {
        if (f.target === 0 || f.target === 1) {
          // The Pokemon themselves: moved by the same focus rules, relative to where they stand.
          const [el, home] = els[f.target];
          if (!el) continue;
          const p = at(f.focus ?? (f.target === 0 ? 2 : 1), f.x, f.y);
          el.style.translate = `${p.x - home.x}px ${p.y - home.y}px`;
          el.style.opacity = f.visible ? String(f.opacity / 255) : '0';
          continue;
        }
        if (!sheet || !f.visible) continue;
        const p = at(f.focus, f.x, f.y);
        const w = CELL * px * (f.zoomX / 100), h = CELL * px * (f.zoomY / 100);
        g.save();
        g.globalAlpha = Math.max(0, Math.min(1, f.opacity / 255));
        g.globalCompositeOperation = f.blendType === 1 ? 'lighter' : f.blendType === 2 ? 'difference' : 'source-over';
        g.translate(p.x, p.y);
        if (mirrored(f.focus)) g.scale(-1, 1);
        if (f.angle) g.rotate((-f.angle * Math.PI) / 180);
        if (f.mirror) g.scale(-1, 1);
        const n = f.graphicFrame;
        g.drawImage(sheet, (n % cols) * CELL, Math.floor(n / cols) * CELL, CELL, CELL, -w / 2, -h / 2, w, h);
        g.restore();
      }
      await new Promise(r => setTimeout(r, FRAME_MS / battleSpeed()));
    }
  } finally {
    c.remove();
    for (const [el] of els) if (el) { el.style.translate = ''; el.style.opacity = ''; }
  }
  return true;
}

const BALL_SPRITE: Record<string, string> = { pokeball: 'pb', greatball: 'gb', ultraball: 'ub', masterball: 'mb', luxuryball: 'lb', rogueball: 'rb' };
export const ballSprite = (key: string) => `${BASE}/images/pokeball/${BALL_SPRITE[key] ?? 'pb'}`;
const se = (name: string) => {
  const s = getState().settings;
  const v = Math.max(0, Math.min(1, s.master * s.sfx)) * 0.6;
  if (v <= 0) return;
  try {
    const el = new Audio(`${BASE}/audio/se/${name}.wav`);
    el.volume = v;
    void el.play().catch(() => undefined);
  } catch {
    /* audio unavailable */
  }
};

/** Throw a ball at the target: arc, open and swallow the target, fall, shake, then click or burst. */
export async function playBallAnim(arena: HTMLElement, target: HTMLElement, key: string, shakes: number, caught: boolean) {
  const base = ballSprite(key);
  const [closed, opening, open] = await Promise.all(['', '_opening', '_open'].map(s => timeout(loadImg(`${base}${s}.png`), 1500, null)));
  if (!closed) return;
  const px = arena.clientHeight / 180;
  const { c, g } = overlay(arena);
  const t = centre(arena, target);
  const groundY = target.getBoundingClientRect().bottom - arena.getBoundingClientRect().top - 8 * px;
  const start = { x: arena.clientWidth * 0.1, y: arena.clientHeight * 0.9 };
  const draw = (im: HTMLImageElement | null, x: number, y: number, rot = 0, flashR = 0) => {
    g.clearRect(0, 0, c.width, c.height);
    if (flashR > 0) {
      const gr = g.createRadialGradient(x, y, 0, x, y, flashR);
      gr.addColorStop(0, 'rgba(255,255,255,.95)');
      gr.addColorStop(1, 'rgba(255,120,120,0)');
      g.fillStyle = gr;
      g.fillRect(x - flashR, y - flashR, flashR * 2, flashR * 2);
    }
    const img = im ?? closed;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.drawImage(img, (-img.width / 2) * px, (-img.height / 2) * px, img.width * px, img.height * px);
    g.restore();
  };
  const tween = (ms: number, step: (k: number) => void) =>
    new Promise<void>(res => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const k = Math.min(1, ((now - t0) * battleSpeed()) / ms);
        step(k);
        if (k < 1) requestAnimationFrame(tick);
        else res();
      };
      requestAnimationFrame(tick);
    });
  try {
    se('pb_throw');
    await tween(550, k => draw(closed, start.x + (t.x - start.x) * k, start.y + (t.y - start.y) * k - Math.sin(k * Math.PI) * 50 * px, k * 12));
    se('pb_rel');
    draw(opening, t.x, t.y);
    await tween(350, k => {
      draw(open, t.x, t.y, 0, 40 * px * k);
      target.style.transform = `scale(${1 - k})`;
      target.style.filter = `brightness(${1 + k * 3}) sepia(1) hue-rotate(-50deg) saturate(4)`;
      target.style.transformOrigin = '50% 60%';
    });
    target.style.opacity = '0';
    await tween(400, k => draw(closed, t.x, t.y + (groundY - t.y) * Math.min(1, k * 1.2) - Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k) * 18 * px));
    se('pb_bounce_1');
    for (let s = 0; s < shakes; s++) {
      await new Promise(r => setTimeout(r, 350 / battleSpeed()));
      se('pb_move');
      await tween(400, k => draw(closed, t.x, groundY, Math.sin(k * Math.PI * 2) * 0.45));
    }
    await new Promise(r => setTimeout(r, 400 / battleSpeed()));
    if (caught) {
      se('pb_lock');
      draw(closed, t.x, groundY);
      g.fillStyle = 'rgba(255,255,255,.9)';
      for (const [ox, oy] of [[-8, -8], [8, -10], [0, -14]]) g.fillRect(t.x + ox * px, groundY + oy * px, 2 * px, 2 * px);
      await new Promise(r => setTimeout(r, 500 / battleSpeed()));
    } else {
      se('pb_rel');
      target.style.opacity = '';
      await tween(300, k => {
        draw(open, t.x, groundY, 0, 40 * px * (1 - k));
        target.style.transform = `scale(${k})`;
        target.style.filter = `brightness(${4 - k * 3})`;
      });
    }
  } finally {
    c.remove();
    if (!caught) { target.style.transform = ''; target.style.filter = ''; target.style.opacity = ''; }
  }
}

/** Closed and open sprites: PokeRogue's for the balls it has, else the item icon (no open frame). */
async function ballImgs(key: string): Promise<[HTMLImageElement | null, HTMLImageElement | null]> {
  if (BALL_SPRITE[key]) {
    const base = ballSprite(key);
    const [a, b] = await Promise.all(['', '_open'].map(s => timeout(loadImg(`${base}${s}.png`), 800, null)));
    return [a, b];
  }
  // The games' battle sprites: one 16x16 frame each for closed / opening / open.
  const sheet = await timeout(loadImg(ballSheet(key)), 800, null);
  if (!sheet) return [null, null];
  const frame = (n: number) => {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 16;
    const g = c.getContext('2d')!;
    g.drawImage(sheet, 0, n * 16, 16, 16, 0, 0, 16, 16);
    // Some sheets leave the open frame empty.
    const empty = !g.getImageData(0, 0, 16, 16).data.some((v, i) => i % 4 === 3 && v > 0);
    return empty ? null : (c as unknown as HTMLImageElement);
  };
  return [frame(0), frame(2) ?? frame(1)];
}

/** How each ball's sparks look, as frames of pokeemerald's ball-open particle sheet (public/balls/particles.png, 8x8 each:
 *  0-2 bars, 3 star, 4 glow, 5 heart, 6 sparkle, 7 dot; tools/balls.py): hearts from a Love Ball, stars from luxury balls... */
type Shape = 'square' | 'heart' | 'star' | 'bubble' | 'leaf' | 'smoke' | 'bolt' | 'ring';
const SHAPE: Record<string, Shape> = {
  loveball: 'heart', friendball: 'leaf', healball: 'heart', cherishball: 'star', premierball: 'star', masterball: 'star', luxuryball: 'star', moonball: 'star', dreamball: 'star',
  diveball: 'bubble', netball: 'bubble', lureball: 'bubble', duskball: 'smoke', beastball: 'ring', quickball: 'bolt', fastball: 'bolt', levelball: 'ring', timerball: 'ring', repeatball: 'ring',
  safariball: 'leaf', sportball: 'leaf', parkball: 'leaf', nestball: 'leaf', heavyball: 'smoke',
};
const FRAMES: Record<Shape, number[]> = { square: [0, 1, 2], heart: [5], star: [3], bubble: [4], ring: [4, 7], leaf: [6, 7], smoke: [4], bolt: [3, 1] };
let particles: HTMLImageElement | null = null;
void loadImg(`${import.meta.env.BASE_URL}balls/particles.png`).then(im => { particles = im; });
function shape(g: CanvasRenderingContext2D, kind: Shape, x: number, y: number, sz: number, i = 0) {
  if (!particles) return;
  const f = FRAMES[kind][i % FRAMES[kind].length], d = sz * 2.6;
  g.imageSmoothingEnabled = false;
  g.drawImage(particles, 0, f * 8, 8, 8, x - d / 2, y - d / 2, d, d);
}

/** Sparks out of an opening ball. */
function burst(g: CanvasRenderingContext2D, x: number, y: number, k: number, px: number, kind: Shape = 'square') {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + k * 0.6;
    const r = (6 + 30 * k) * px;
    g.globalAlpha = Math.max(0, 1 - k);
    const sz = (i % 2 ? 2.5 : 3.5) * px;
    shape(g, kind, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7 - (kind === 'bubble' || kind === 'smoke' ? k * 12 * px : 0), sz, i);
  }
  g.globalAlpha = 1;
}

/** Shiny Pokemon: stars burst out around it and twinkle, like the games. */
export async function playShiny(arena: HTMLElement, target: HTMLElement) {
  const px = arena.clientHeight / 180;
  const { c, g } = overlay(arena);
  const t = centre(arena, target);
  const t0 = performance.now(), ms = 1000;
  await new Promise<void>(res => {
    const tick = (now: number) => {
      const k = Math.min(1, ((now - t0) * battleSpeed()) / ms);
      g.clearRect(0, 0, c.width, c.height);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + k * 1.2;
        const r = (10 + 28 * Math.min(1, k * 1.6)) * px;
        g.globalAlpha = Math.max(0, Math.min(1, (1 - k) * 1.6)) * (0.6 + 0.4 * Math.sin(k * 20 + i));
        shape(g, 'star', t.x + Math.cos(a) * r, t.y + Math.sin(a) * r * 0.8, (i % 2 ? 3 : 4.5) * px);
      }
      g.globalAlpha = 1;
      if (k < 1) requestAnimationFrame(tick); else res();
    };
    requestAnimationFrame(tick);
  });
  c.remove();
}

/** Send out: the ball flies in from the trainer's side, opens with its sparks and the Pokemon appears in a flash. */
export async function playSendOut(arena: HTMLElement, target: HTMLElement, key: string, foe: boolean, onOpen?: () => void, seals?: Seal[]) {
  const [closed, open] = await ballImgs(key);
  const px = arena.clientHeight / 180;
  const { c, g } = overlay(arena);
  const t = centre(arena, target);
  // 볼 꾸미기: the stickers' effects start as the ball opens and end by themselves (nothing waits for them).
  const fx = seals?.length ? import('./sealFx').then(m => { m.preloadSeals(seals); return m; }).catch(() => null) : null;
  const start = foe ? { x: arena.clientWidth * 1.05, y: arena.clientHeight * 0.05 } : { x: -arena.clientWidth * 0.05, y: arena.clientHeight * 0.75 };
  const img = (im: HTMLImageElement | null, x: number, y: number, rot = 0) => {
    if (!im) return;
    g.save(); g.translate(x, y); g.rotate(rot);
    g.drawImage(im, (-im.width / 2) * px, (-im.height / 2) * px, im.width * px, im.height * px);
    g.restore();
  };
  const tween = (ms: number, step: (k: number) => void) => new Promise<void>(res => {
    const t0 = performance.now();
    const tick = (now: number) => { const k = Math.min(1, ((now - t0) * battleSpeed()) / ms); step(k); if (k < 1) requestAnimationFrame(tick); else res(); };
    requestAnimationFrame(tick);
  });
  target.style.opacity = '0';
  try {
    se('pb_throw');
    // Slower than move animations so the throw reads at 1x: arc in, a short bounce, then open.
    await tween(650, k => { g.clearRect(0, 0, c.width, c.height); img(closed, start.x + (t.x - start.x) * k, start.y + (t.y - start.y) * k - Math.sin(k * Math.PI) * 40 * px, k * 12); });
    await tween(220, k => { g.clearRect(0, 0, c.width, c.height); img(closed, t.x, t.y - Math.sin(k * Math.PI) * 6 * px, Math.sin(k * Math.PI * 2) * 0.3); });
    se('pb_rel');
    void fx?.then(m => m?.playSeals(arena, t.x, t.y, seals!, px)).catch(() => undefined);
    onOpen?.();
    target.style.opacity = '';
    target.style.transformOrigin = '50% 85%';
    await tween(700, k => {
      g.clearRect(0, 0, c.width, c.height);
      const gr = g.createRadialGradient(t.x, t.y, 0, t.x, t.y, 34 * px * (0.4 + k));
      gr.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - k)})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      burst(g, t.x, t.y, k, px, SHAPE[key]);
      if (k < 0.5) img(open, t.x, t.y);
      target.style.transform = `scale(${0.15 + 0.85 * Math.min(1, k * 1.4)})`;
      target.style.filter = `brightness(${1 + 3 * (1 - k)})`;
    });
  } finally {
    c.remove();
    target.style.transform = ''; target.style.filter = ''; target.style.opacity = ''; target.style.transformOrigin = '';
  }
}

/** Recall: a red beam pulls the Pokemon into its ball, which goes back to the trainer. */
export async function playRecall(arena: HTMLElement, target: HTMLElement, key: string, foe: boolean) {
  const [closed, open] = await ballImgs(key);
  const px = arena.clientHeight / 180;
  const { c, g } = overlay(arena);
  const t = centre(arena, target);
  const bx = t.x + (foe ? 26 : -26) * px, by = t.y - 30 * px;
  const end = foe ? { x: arena.clientWidth * 1.05, y: arena.clientHeight * 0.05 } : { x: -arena.clientWidth * 0.05, y: arena.clientHeight * 0.75 };
  const img = (im: HTMLImageElement | null, x: number, y: number) => { if (im) g.drawImage(im, x - (im.width / 2) * px, y - (im.height / 2) * px, im.width * px, im.height * px); };
  const tween = (ms: number, step: (k: number) => void) => new Promise<void>(res => {
    const t0 = performance.now();
    const tick = (now: number) => { const k = Math.min(1, ((now - t0) * battleSpeed()) / ms); step(k); if (k < 1) requestAnimationFrame(tick); else res(); };
    requestAnimationFrame(tick);
  });
  try {
    se('pb_rel');
    target.style.transformOrigin = '50% 60%';
    await tween(600, k => {
      g.clearRect(0, 0, c.width, c.height);
      g.strokeStyle = `rgba(255,70,70,${0.8 * (1 - k * 0.5)})`;
      g.lineWidth = 4 * px;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(t.x, t.y); g.stroke();
      img(open, bx, by);
      target.style.filter = `brightness(${1 + k}) sepia(1) hue-rotate(-50deg) saturate(${1 + k * 5})`;
      target.style.transform = `scale(${1 - k}) translate(${(bx - t.x) * k / px / 2}px, ${(by - t.y) * k / px / 2}px)`;
    });
    target.style.opacity = '0';
    await tween(450, k => { g.clearRect(0, 0, c.width, c.height); img(closed, bx + (end.x - bx) * k, by + (end.y - by) * k); });
  } finally {
    c.remove();
    target.style.transform = ''; target.style.filter = ''; target.style.transformOrigin = '';
  }
}

// Moves without an animation of their own (Max / Z moves, newer moves) borrow a strong move of their type.
const TYPE_ANIM: Record<string, [string, string]> = {
  Normal: ['giga-impact', 'hyper-beam'], Fire: ['flare-blitz', 'fire-blast'], Water: ['waterfall', 'hydro-pump'],
  Electric: ['wild-charge', 'thunder'], Grass: ['wood-hammer', 'solar-beam'], Ice: ['icicle-crash', 'blizzard'],
  Fighting: ['close-combat', 'focus-blast'], Poison: ['gunk-shot', 'sludge-bomb'], Ground: ['earthquake', 'earth-power'],
  Flying: ['brave-bird', 'hurricane'], Psychic: ['zen-headbutt', 'psychic'], Bug: ['megahorn', 'bug-buzz'],
  Rock: ['stone-edge', 'power-gem'], Ghost: ['shadow-claw', 'shadow-ball'], Dragon: ['outrage', 'draco-meteor'],
  Dark: ['crunch', 'dark-pulse'], Steel: ['iron-head', 'flash-cannon'], Fairy: ['play-rough', 'moonblast'],
  Stellar: ['tera-starstorm', 'tera-starstorm'],
};
export function fallbackAnim(type: string, category: string): string | undefined {
  if (category === 'Status') return 'protect';
  const t = TYPE_ANIM[type];
  return t ? t[category === 'Physical' ? 0 : 1] : undefined;
}

export const TYPE_COLOR: Record<string, string> = {
  Normal: '#c8c8a8', Fire: '#ff7b4a', Water: '#5aa9ff', Electric: '#ffe14a', Grass: '#6fdc5a', Ice: '#9ff3ff', Fighting: '#e05a3a',
  Poison: '#c063d6', Ground: '#e0c068', Flying: '#a890f0', Psychic: '#ff6fa8', Bug: '#b8d040', Rock: '#c8a848', Ghost: '#a07ad0',
  Dragon: '#7d8bff', Dark: '#8a6a6a', Steel: '#c0c8e0', Fairy: '#ff9ff0', Stellar: '#ffffff',
};

/** A short-lived effect element over a Pokemon or the whole arena (CSS does the animating). */
function layer(arena: HTMLElement, cls: string, at?: HTMLElement | null, color?: string) {
  const d = document.createElement('div');
  d.className = 'gx ' + cls;
  if (color) d.style.setProperty('--c', color);
  if (at) {
    const a = arena.getBoundingClientRect(), r = at.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 1.6;
    Object.assign(d.style, { left: `${r.left - a.left + r.width / 2 - size / 2}px`, top: `${r.top - a.top + r.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
  }
  arena.appendChild(d);
  return d;
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms / battleSpeed()));

/**
 * Battle gimmick effects. `swap` runs at the moment the Pokemon changes (new sprite / size),
 * so the change happens inside the flash.
 */
export async function playGimmick(arena: HTMLElement, mon: HTMLElement, kind: 'mega' | 'primal' | 'ultra' | 'tera' | 'dmax' | 'dmaxEnd' | 'zpower', type?: string, swap?: () => void) {
  const done: HTMLElement[] = [];
  const add = (cls: string, at?: HTMLElement | null, color?: string) => { const d = layer(arena, cls, at, color); done.push(d); return d; };
  try {
    if (kind === 'mega' || kind === 'primal' || kind === 'ultra') {  // Ultra Burst: the same light, Necrozma's own forme
      // Keystone light streaks into the Pokemon, it turns white inside a rainbow sphere, then bursts out.
      playSe('PRSFX- Mega Evolution1.wav');
      add(kind === 'primal' ? 'primal-orb' : 'mega-orb', mon);
      mon.dataset.gx = 'whiteout';
      await sleep(1100);
      swap?.();
      add('burst', mon, kind === 'primal' ? '#ff5a3a' : kind === 'ultra' ? '#fff3a0' : '#ffffff');
      add('screen-flash', null, '#ffffff');
      await sleep(250);
      delete mon.dataset.gx;
      await sleep(450);
    } else if (kind === 'tera') {
      const c = TYPE_COLOR[type ?? ''] ?? '#9ff3ff';
      add('tera-shell', mon, c);
      const played = await playMoveAnim(arena, mon, null, 'common-terastallize').catch(() => false);
      if (!played) await sleep(900);
      swap?.();
      add('shatter', mon, c);
      add('screen-flash', null, c);
      await sleep(500);
    } else if (kind === 'dmax') {
      // Red energy pulls the Pokemon back into the ball, it comes back out giant.
      playSe('PRSFX- Charge.wav', 100, 70);
      add('dmax-cloud', null);
      add('dmax-beam', mon);
      mon.dataset.gx = 'dmaxing';
      arena.classList.add('shake');
      await sleep(1000);
      swap?.();
      await sleep(300);
      arena.classList.remove('shake');
      delete mon.dataset.gx;
      await sleep(200);
    } else if (kind === 'dmaxEnd') {
      add('burst', mon, '#ff3b5c');
      mon.dataset.gx = 'dmax-end';
      swap?.();
      await sleep(700);
      delete mon.dataset.gx;
    } else if (kind === 'zpower') {
      playSe('PRSFX- Charge.wav');
      add('z-dim', null);
      add('z-aura', mon);
      await sleep(1100);
    }
  } finally {
    for (const d of done) d.remove();
    delete mon.dataset.gx;
  }
}

/** Extra screen effect on top of a Max / Z move. */
export async function playBigMove(arena: HTMLElement, kind: 'max' | 'z', type: string) {
  const d = layer(arena, kind === 'max' ? 'max-move' : 'z-move', null, TYPE_COLOR[type] ?? '#fff');
  arena.classList.add('shake');
  await sleep(700);
  arena.classList.remove('shake');
  d.remove();
}
