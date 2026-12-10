// The forge minigame's presentation: pixelfx effects baked by `FX_SET=forge node tools/movefx/build.mjs` into
// public/forge/fx (sheets: colour frames on top, additive light below, like the move effects) and sound effects made with
// ElevenLabs in public/forge/sfx. Everything loads on first use and fails silently (the game plays the same without it).
import { vol } from './audio';

const BASE = import.meta.env.BASE_URL + 'forge/';

export type FxLayer = { img: string; w: number; h: number; n: number; cols: number; rows: number; fps: number; pivot: [number, number]; t: number; scale: number; loop?: boolean };
export type FxName = 'fire' | 'perfect' | 'good' | 'miss' | 'quench' | 'grade0' | 'grade1' | 'grade2' | 'grade3';
let index: Promise<Record<string, { layers: FxLayer[] }> | null> | null = null;
const images = new Map<string, HTMLImageElement>();
export function fxIndex() {
  index ??= fetch(BASE + 'fx/index.json').then(r => (r.ok ? r.json() : null)).catch(() => null);
  return index;
}
export function fxImage(file: string) {
  let im = images.get(file);
  if (!im) { im = new Image(); im.src = BASE + 'fx/' + file; images.set(file, im); }
  return im;
}
/** Start loading every sheet (the minigame opens this before the first strike). */
export async function preloadForgeFx() {
  const ix = await fxIndex();
  if (ix) for (const e of Object.values(ix)) for (const L of e.layers) fxImage(L.img);
  for (const k of Object.keys(SOUNDS)) void buffer(k as Sound);
}

/** One running effect: a set of layers started at `start` (ms), drawn centred on (x, y) in canvas pixels. */
export type Playing = { layers: FxLayer[]; start: number; x: number; y: number; k: number; alpha?: number };
/** Draws the effects on a colour canvas and a light canvas (the light one is blended with plus-lighter by CSS). Returns
 * the effects still running. */
export function drawFx(g: CanvasRenderingContext2D, lg: CanvasRenderingContext2D, list: Playing[], now: number): Playing[] {
  const keep: Playing[] = [];
  for (const p of list) {
    let alive = false;
    for (const L of p.layers) {
      const t = (now - p.start) / 1000 - L.t;
      if (t < 0) { alive = true; continue; }
      let f = Math.floor(t * L.fps);
      if (L.loop) f %= L.n; else if (f >= L.n) continue;
      alive = true;
      const im = fxImage(L.img);
      if (!im.complete || !im.naturalWidth) continue;
      const sx = (f % L.cols) * L.w, sy = Math.floor(f / L.cols) * L.h, k = p.k * L.scale;
      for (const [c, oy] of [[g, 0], [lg, L.rows * L.h]] as const) {
        c.save();
        c.globalAlpha = p.alpha ?? 1;
        c.imageSmoothingEnabled = false;
        c.drawImage(im, sx, sy + oy, L.w, L.h, p.x - L.pivot[0] * k, p.y - L.pivot[1] * k, L.w * k, L.h * k);
        c.restore();
      }
    }
    if (alive) keep.push(p);
  }
  return keep;
}

// ---------------- sounds ----------------
const SOUNDS = { clang: 1, clank: 0.9, tick: 0.8, quench: 0.9, bellows: 0.7, jingle: 0.8, fire: 0.45, grind: 0.5 } as const;
export type Sound = keyof typeof SOUNDS;
let ctx: AudioContext | null = null;
const bufs = new Map<Sound, Promise<AudioBuffer | null>>();
function audio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
function buffer(s: Sound) {
  let b = bufs.get(s);
  if (!b) {
    const c = audio();
    b = !c ? Promise.resolve(null) : fetch(`${BASE}sfx/${s}.mp3`).then(r => r.arrayBuffer()).then(a => c.decodeAudioData(a)).catch(() => null);
    bufs.set(s, b);
  }
  return b;
}
/** Plays a sound once. */
export function forgeSound(s: Sound, gain = 1) {
  const v = vol('sfx') * SOUNDS[s] * gain;
  if (v <= 0) return;
  void buffer(s).then(b => {
    const c = audio();
    if (!b || !c) return;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = b; g.gain.value = v;
    src.connect(g).connect(c.destination);
    src.start();
  });
}
/** A looping sound whose volume can follow the game (the fire, the grindstone); stop() fades it out. */
export function forgeLoop(s: Sound) {
  let src: AudioBufferSourceNode | null = null, g: GainNode | null = null, level = 0, stopped = false;
  void buffer(s).then(b => {
    const c = audio();
    if (!b || !c || stopped) return;
    src = c.createBufferSource(); g = c.createGain();
    src.buffer = b; src.loop = true;
    // mp3 frames pad both ends a little: loop inside them so there's no click
    src.loopStart = Math.min(0.06, b.duration / 4); src.loopEnd = Math.max(src.loopStart + 0.1, b.duration - 0.06);
    g.gain.value = level * vol('sfx') * SOUNDS[s];
    src.connect(g).connect(c.destination);
    src.start(0, src.loopStart);
  });
  return {
    set(v: number) {
      level = v;
      if (g && ctx) g.gain.setTargetAtTime(v * vol('sfx') * SOUNDS[s], ctx.currentTime, 0.08);
    },
    stop() {
      stopped = true;
      if (src && g && ctx) { g.gain.setTargetAtTime(0, ctx.currentTime, 0.1); const x = src; setTimeout(() => { try { x.stop(); } catch { /* already stopped */ } }, 600); }
    },
  };
}
/** A short buzz on phones that have one. */
export const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
