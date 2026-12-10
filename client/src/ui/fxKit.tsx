// Presentation kit of the town minigames: pixelfx effect sheets (colour frames on top, additive light below, baked by
// tools/movefx/build.mjs) and ElevenLabs sound effects, loaded from public/<dir>/fx and public/<dir>/sfx on first use.
// Everything fails silently: the games play the same without it. The forge (forgeFx.ts) and the other minigames
// (miniFx.ts) each make one kit.
import { useEffect, useRef } from 'react';
import { vol } from './audio';

export type FxLayer = { img: string; w: number; h: number; n: number; cols: number; rows: number; fps: number; pivot: [number, number]; t: number; scale: number; loop?: boolean };
/** One running effect: a set of layers started at `start` (ms), drawn centred on (x, y) in canvas pixels. */
export type Playing = { layers: FxLayer[]; start: number; x: number; y: number; k: number; alpha?: number };

/** Draws the effects on a colour canvas and a light canvas (the light one is blended with plus-lighter by CSS). Returns
 * the effects still running. */
export function drawFx(g: CanvasRenderingContext2D, lg: CanvasRenderingContext2D, list: Playing[], now: number, image: (f: string) => HTMLImageElement): Playing[] {
  const keep: Playing[] = [];
  for (const p of list) {
    let alive = false;
    for (const L of p.layers) {
      const t = (now - p.start) / 1000 - L.t;
      if (t < 0) { alive = true; continue; }
      let f = Math.floor(t * L.fps);
      if (L.loop) f %= L.n; else if (f >= L.n) continue;
      alive = true;
      const im = image(L.img);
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

let ctx: AudioContext | null = null;
function audio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
/** A short buzz on phones that have one. */
export const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

/** A kit for public/<dir>: `sounds` = each sound's volume (0-1). */
export function makeFxKit<S extends string>(dir: string, sounds: Record<S, number>) {
  const BASE = import.meta.env.BASE_URL + dir + '/';
  type Index = Record<string, { layers: FxLayer[] }>;
  let index: Promise<Index | null> | null = null;
  const images = new Map<string, HTMLImageElement>();
  const fxIndex = (): Promise<Index | null> => (index ??= fetch(BASE + 'fx/index.json').then(r => (r.ok ? (r.json() as Promise<Index>) : null)).catch(() => null));
  const fxImage = (file: string) => {
    let im = images.get(file);
    if (!im) { im = new Image(); im.src = BASE + 'fx/' + file; images.set(file, im); }
    return im;
  };
  const bufs = new Map<S, Promise<AudioBuffer | null>>();
  const buffer = (s: S) => {
    let b = bufs.get(s);
    if (!b) {
      const c = audio();
      b = !c ? Promise.resolve(null) : fetch(`${BASE}sfx/${s}.mp3`).then(r => r.arrayBuffer()).then(a => c.decodeAudioData(a)).catch(() => null);
      bufs.set(s, b);
    }
    return b;
  };
  /** Start loading every sheet and sound (a game opens this before its first effect). */
  const preload = async () => {
    for (const k of Object.keys(sounds) as S[]) void buffer(k);
    const ix = await fxIndex();
    if (ix) for (const e of Object.values(ix)) for (const L of e.layers) fxImage(L.img);
  };
  /** Plays a sound once. */
  const sound = (s: S, gain = 1) => {
    const v = vol('sfx') * sounds[s] * gain;
    if (v <= 0) return;
    void buffer(s).then(b => {
      const c = audio();
      if (!b || !c) return;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = b; g.gain.value = v;
      src.connect(g).connect(c.destination);
      src.start();
    });
  };
  /** A looping sound whose volume can follow the game (the fire, the grindstone); stop() fades it out. */
  const loop = (s: S) => {
    let src: AudioBufferSourceNode | null = null, g: GainNode | null = null, level = 0, stopped = false;
    void buffer(s).then(b => {
      const c = audio();
      if (!b || !c || stopped) return;
      src = c.createBufferSource(); g = c.createGain();
      src.buffer = b; src.loop = true;
      // mp3 frames pad both ends a little: loop inside them so there's no click
      src.loopStart = Math.min(0.06, b.duration / 4); src.loopEnd = Math.max(src.loopStart + 0.1, b.duration - 0.06);
      g.gain.value = level * vol('sfx') * sounds[s];
      src.connect(g).connect(c.destination);
      src.start(0, src.loopStart);
    });
    return {
      set(v: number) {
        level = v;
        if (g && ctx) g.gain.setTargetAtTime(v * vol('sfx') * sounds[s], ctx.currentTime, 0.08);
      },
      stop() {
        stopped = true;
        if (src && g && ctx) { g.gain.setTargetAtTime(0, ctx.currentTime, 0.1); const x = src; setTimeout(() => { try { x.stop(); } catch { /* already stopped */ } }, 600); }
      },
    };
  };
  return { fxIndex, fxImage, preload, sound, loop, draw: (g: CanvasRenderingContext2D, lg: CanvasRenderingContext2D, list: Playing[], now: number) => drawFx(g, lg, list, now, fxImage) };
}
/** What an overlay needs of a kit (any kit, whatever its sounds). */
export type FxKit = Pick<ReturnType<typeof makeFxKit<string>>, 'fxIndex' | 'preload' | 'draw'>;

/** An effects overlay over a DOM element (the Game Corner tables, the scout cards): render `layer` inside a
 *  `position: relative` box and call play(name, x, y) with x, y in CSS pixels of that box (or play(name, element)). */
export function useFxOverlay(kit: FxKit) {
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null), lcv = useRef<HTMLCanvasElement>(null);
  const list = useRef<Playing[]>([]);
  const ix = useRef<Record<string, { layers: FxLayer[] }> | null>(null);
  const raf = useRef(0);
  useEffect(() => {
    void kit.preload();
    void kit.fxIndex().then(x => { ix.current = x; });
    return () => cancelAnimationFrame(raf.current);
  }, [kit]);
  const tick = () => {
    const c = cv.current, l = lcv.current, b = box.current;
    if (!c || !l || !b) return;
    const w = b.clientWidth, h = b.clientHeight;
    for (const x of [c, l]) if (x.width !== w || x.height !== h) { x.width = w; x.height = h; }
    const g = c.getContext('2d')!, lg = l.getContext('2d')!;
    g.clearRect(0, 0, w, h); lg.clearRect(0, 0, w, h);
    list.current = kit.draw(g, lg, list.current, performance.now());
    if (list.current.length) raf.current = requestAnimationFrame(tick);
  };
  const play = (name: string, at: number | Element, y = 0, k = 2) => {
    const e = ix.current?.[name], b = box.current;
    if (!e || !b) return;
    let x = typeof at === 'number' ? at : 0;
    if (typeof at !== 'number') { const r = at.getBoundingClientRect(), br = b.getBoundingClientRect(); x = r.left - br.left + r.width / 2; y = r.top - br.top + r.height / 2; }
    const idle = !list.current.length;
    list.current.push({ layers: e.layers, start: performance.now(), x, y, k });
    if (idle) raf.current = requestAnimationFrame(tick);
  };
  const style = { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', imageRendering: 'pixelated', zIndex: 5 } as const;
  const layer = (
    <>
      <canvas ref={cv} style={style} aria-hidden />
      <canvas ref={lcv} style={{ ...style, mixBlendMode: 'plus-lighter' }} aria-hidden />
    </>
  );
  return { box, layer, play };
}
