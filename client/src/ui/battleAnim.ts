// Plays PokeRogue's move animations (converted from the original RPG Maker / Showdown anims)
// on a canvas laid over the arena. Coordinates in the data put the user at (0,0) and the
// target at (128,-64) on PokeRogue's 320x180 screen; we map that line onto the real sprites.
import { getState, battleSpeed } from './store';

const BASE = 'https://raw.githubusercontent.com/pagefaultgames/pokerogue-assets/beta';
const FRAME_MS = 50; // 3 game frames at 60 fps, like PokeRogue
const CELL = 96;

interface AnimFrame { x: number; y: number; zoomX: number; zoomY: number; angle?: number; visible: boolean; target: number; graphicFrame: number; opacity: number; blendType?: number; focus?: number; mirror?: boolean }
interface AnimData { graphic: string; frames: AnimFrame[][]; frameTimedEvents?: Record<string, { eventType: string; resourceName?: string; volume?: number; pitch?: number }[]> }

const jsonCache = new Map<string, Promise<AnimData | null>>();
const imgCache = new Map<string, Promise<HTMLImageElement | null>>();

export const animFile = (move: string) => move.toLowerCase().replace(/['.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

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

function playSe(name: string, volume = 100, pitch = 100) {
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

function overlay(arena: HTMLElement) {
  const c = document.createElement('canvas');
  c.className = 'anim-layer';
  c.width = arena.clientWidth;
  c.height = arena.clientHeight;
  arena.appendChild(c);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

/** Fetch a move's animation data and graphic so the first use plays without a pause. */
export function preloadMoveAnim(moveName: string) {
  void loadAnim(animFile(moveName)).then(d => { if (d?.graphic) void loadImg(`${BASE}/images/battle_anims/${encodeURIComponent(d.graphic)}.png`); });
}

/**
 * Play a move's animation. Resolves false when there is no animation for it
 * (the caller then falls back to a simple flash).
 */
export async function playMoveAnim(arena: HTMLElement, user: HTMLElement, target: HTMLElement | null, moveName: string): Promise<boolean> {
  const data = await timeout(loadAnim(animFile(moveName)), 1500, null);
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
  const flip = dx < 0; // foe attacking the player: mirror sprite offsets
  const { c, g } = overlay(arena);
  const cols = sheet ? Math.max(1, Math.floor(sheet.width / CELL)) : 1;
  const els: [HTMLElement | null, number, number][] = [[user, 0, 0], [tgt, sx, sy]];
  try {
    for (let i = 0; i < data.frames.length; i++) {
      for (const ev of data.frameTimedEvents?.[i] ?? []) if (ev.eventType === 'AnimTimedSoundEvent' && ev.resourceName) playSe(ev.resourceName, ev.volume, ev.pitch);
      g.clearRect(0, 0, c.width, c.height);
      for (const f of data.frames[i]) {
        if (f.target === 0 || f.target === 1) {
          const [el, bx, by] = els[f.target];
          if (!el) continue;
          const ox = (f.x - bx) * px * (flip ? -1 : 1), oy = (f.y - by) * px * (flip ? -1 : 1);
          el.style.translate = `${ox}px ${oy}px`;
          el.style.opacity = f.visible ? String(f.opacity / 255) : '0';
          continue;
        }
        if (!sheet || !f.visible) continue;
        const p = map(f.x, f.y);
        const w = CELL * px * (f.zoomX / 100), h = CELL * px * (f.zoomY / 100);
        g.save();
        g.globalAlpha = Math.max(0, Math.min(1, f.opacity / 255));
        g.globalCompositeOperation = f.blendType === 1 ? 'lighter' : f.blendType === 2 ? 'difference' : 'source-over';
        g.translate(p.x, p.y);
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
