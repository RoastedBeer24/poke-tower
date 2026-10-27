import { useEffect, useRef, useState } from 'react';

// Draws TexturePacker atlases (PokeRogue sprites) as looping pixel animations on a canvas.
interface Frame {
  filename: string;
  frame: { x: number; y: number; w: number; h: number };
  spriteSourceSize: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
}
interface Atlas {
  img: HTMLImageElement;
  frames: Frame[];
  w: number;
  h: number;
}

const cache = new Map<string, Promise<Atlas>>();
/** Start downloading an atlas ahead of time (e.g. the Pokemon in the next battle). */
export const preloadAtlas = (base: string) => void load(base).catch(() => undefined);
/** Resolves once an atlas has loaded (or failed). */
export const atlasReady = (base: string) => load(base).then(() => undefined, () => undefined);
function load(base: string): Promise<Atlas> {
  let p = cache.get(base);
  if (!p) {
    p = (async () => {
      const res = await fetch(base + '.json');
      if (!res.ok) throw new Error('missing');
      const json = (await res.json()) as { textures?: { image: string; frames: Frame[] }[]; frames?: Frame[] };
      const tex = json.textures?.[0];
      const frames = (tex?.frames ?? json.frames ?? []).slice().sort((a, b) => a.filename.localeCompare(b.filename, undefined, { numeric: true }));
      if (!frames.length) throw new Error('empty');
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = base + '.png';
      await img.decode();
      const w = Math.max(...frames.map(f => f.sourceSize.w));
      // Height ends at the lowest visible pixel so feet touch the ground (atlases pad the bottom).
      const h = Math.max(...frames.map(f => f.spriteSourceSize.y + f.spriteSourceSize.h));
      return { img, frames, w, h };
    })();
    p.catch(() => cache.delete(base));
    cache.set(base, p);
  }
  return p;
}

// One shared animation clock for every sprite on screen.
const subs = new Set<(tick: number) => void>();
let tick = 0;
let running = false;
function loop() {
  tick++;
  subs.forEach(s => s(tick));
  if (subs.size) setTimeout(loop, 1000 / 12);
  else running = false;
}
function subscribe(cb: (t: number) => void) {
  subs.add(cb);
  if (!running) {
    running = true;
    setTimeout(loop, 1000 / 12);
  }
  return () => {
    subs.delete(cb);
  };
}

export interface AtlasProps {
  urls: string[]; // atlas bases to try in order
  /** Fit inside a square box of this many CSS pixels. */
  box?: number;
  /** Or draw at this many CSS pixels per sprite pixel (keeps relative sizes between Pokemon). */
  scale?: number;
  still?: boolean; // first frame only
  fallback?: string; // plain image used when no atlas loads
  className?: string;
  style?: React.CSSProperties;
  alt?: string;
}

export function AtlasSprite({ urls, box, scale, still, fallback, className = '', style, alt }: AtlasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [failed, setFailed] = useState(false);
  const key = urls.join('|');

  useEffect(() => {
    let alive = true;
    setAtlas(null);
    setFailed(false);
    (async () => {
      for (const u of urls) {
        try {
          const a = await load(u);
          if (alive) setAtlas(a);
          return;
        } catch {
          /* try the next one */
        }
      }
      if (alive) setFailed(true);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!atlas || !canvas.current) return;
    const ctx = canvas.current.getContext('2d')!;
    const draw = (t: number) => {
      const f = atlas.frames[still ? 0 : t % atlas.frames.length];
      ctx.clearRect(0, 0, atlas.w, atlas.h);
      const ox = Math.floor((atlas.w - f.sourceSize.w) / 2) + f.spriteSourceSize.x;
      const oy = f.spriteSourceSize.y;
      ctx.drawImage(atlas.img, f.frame.x, f.frame.y, f.frame.w, f.frame.h, ox, oy, f.frame.w, f.frame.h);
    };
    draw(0);
    if (still || atlas.frames.length < 2) return;
    return subscribe(draw);
  }, [atlas, still]);

  if (failed) {
    if (fallback) return <img src={fallback} alt={alt ?? ''} className={'px ' + className} style={{ width: box, height: box, objectFit: 'contain', ...style }} />;
    return <div style={{ width: box, height: box }} />;
  }
  const w = atlas?.w ?? 1;
  const h = atlas?.h ?? 1;
  const s = scale ?? (box ? Math.min(box / w, box / h) : 1);
  return (
    <canvas
      ref={canvas}
      width={w}
      height={h}
      role="img"
      aria-label={alt}
      className={'px ' + className}
      style={{ width: atlas ? w * s : box, height: atlas ? h * s : box, imageRendering: 'pixelated', display: 'block', ...style }}
    />
  );
}

/** Head-and-shoulders crop of the first frame, found from the sprite's own pixels (dialogue portraits). */
export function AtlasBust({ url, box }: { url: string; box: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    load(url).then(a => {
      const c = canvas.current;
      if (!live || !c) return;
      const f = a.frames[0];
      const off = document.createElement('canvas');
      off.width = f.frame.w; off.height = f.frame.h;
      const og = off.getContext('2d')!;
      og.drawImage(a.img, f.frame.x, f.frame.y, f.frame.w, f.frame.h, 0, 0, f.frame.w, f.frame.h);
      const px = og.getImageData(0, 0, off.width, off.height).data;
      const opaque = (x: number, y: number) => px[(y * off.width + x) * 4 + 3] > 40;
      let top = 0;
      outer: for (; top < off.height; top++) for (let x = 0; x < off.width; x++) if (opaque(x, top)) break outer;
      let bottom = off.height - 1;
      outer2: for (; bottom > top; bottom--) for (let x = 0; x < off.width; x++) if (opaque(x, bottom)) break outer2;
      // Head and shoulders: centre on the median of the top band (head and hat, so a ponytail or a
      // held item does not pull it sideways), with room for the shoulders.
      const height = bottom - top;
      const band: number[] = [];
      for (let y = top; y < Math.min(off.height, top + Math.max(6, Math.round(height * 0.22))); y++) for (let x = 0; x < off.width; x++) if (opaque(x, y)) band.push(x);
      band.sort((p, q) => p - q);
      const cx = band.length ? band[band.length >> 1] : off.width / 2;
      const spread = band.length ? band[band.length - 1] - band[0] : 0;
      const side = Math.round(Math.max(30, Math.min(height * 0.62, Math.max(height * 0.48, spread * 1.25))));
      const sx = Math.round(cx - side / 2), sy = Math.max(0, top - Math.round(side * 0.06));
      const dpr = window.devicePixelRatio || 1;
      c.width = box * dpr; c.height = box * dpr;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(off, sx, sy, side, side, 0, 0, c.width, c.height);
    }, () => undefined);
    return () => { live = false; };
  }, [url, box]);
  return <canvas ref={canvas} style={{ width: box, height: box, imageRendering: 'pixelated', display: 'block' }} />;
}
