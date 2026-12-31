// 시공의 미궁 2.0: every picture an effect is made of, drawn by pixelfx (src/vendor/pixelfx) once, frame by frame, into one texture. Clips = the library's effects with options; puffs, glows and motes = the painter's own discs. A few frames a picture while there is time (`work`), the ones a fight needs asked for beforehand (`want`).
import { clearFrame, createFrame, createFx, painterFor, boxOf, type Frame, type LiveFx } from '../../../vendor/pixelfx/index.js';
import { rgbOf } from './look';

/** a picture on the sheet: place, size, and where its own (0, 0) lies in it */
export interface Cel { u: number; v: number; w: number; h: number; ox: number; oy: number }
export interface Clip { cels: (Cel | null)[]; fps: number; secs: number; loop: boolean; ready: number }
interface Job { clip: Clip; id: string; step: (f: Frame, i: number) => void; frame: () => Frame }
type Meta = { size: [number, number]; origin: [number, number]; duration: number; loop?: boolean; options?: Record<string, unknown> };
const FILES = import.meta.glob('../../../vendor/pixelfx/fx/**/*.js') as Record<string, () => Promise<{ meta: Meta }>>, HEAD = '../../../vendor/pixelfx/fx/';
const EMPTY: Cel = { u: 0, v: 0, w: 0, h: 0, ox: 0, oy: 0 };
export const SIZE = 2048;
export class Sheet {
  readonly tex: WebGLTexture; private clips = new Map<string, Clip>(); private jobs: Job[] = []; private x = 2; private y = 2; private row = 0; /** the sheet has filled up: it begins anew */ private full = false;
  constructor(private gl: WebGL2RenderingContext) { const t = this.tex = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, SIZE, SIZE); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b); }
  dispose() { this.gl.deleteTexture(this.tex); this.jobs = []; }
  /** a library effect (`fire/fireball`) with its options; null until its file is in, then with its frames filling up */
  clip(id: string, options: Record<string, unknown> = {}, fps = 20, secs = 0): Clip {
    const key = `${id}|${JSON.stringify(options)}|${fps}|${secs}`, was = this.clips.get(key); if (was) return was; const clip: Clip = { cels: [], fps, secs: secs || 0.5, loop: false, ready: 0 }; this.clips.set(key, clip);
    const load = FILES[`${HEAD}${id}.js`]; if (!load) { console.warn('no effect', id); return clip; }
    void load().then(mod => { const m = mod.meta, D = secs || m.duration, n = Math.max(1, Math.round(D * fps)); clip.loop = !!m.loop && !secs; clip.secs = D; clip.cels = Array(n).fill(null); let fx: LiveFx | null = null, at = 0; const f = createFrame(m.size[0], m.size[1], -m.origin[0], -m.origin[1]); this.jobs.push({ clip, id, frame: () => f, step: (q, i) => { fx ??= createFx(mod as never, { ...options, x: 0, y: 0 } as never) as LiveFx; const t = (i + 0.35) / fps; while (at < t - 1e-6) { const d = Math.min(1 / 30, t - at); fx.update(d); at += d; } fx.draw(q); } }); }, e => console.warn(e));
    return clip;
  }
  /** drawn by the painter itself: n frames of w x h, its middle the origin */
  own(key: string, w: number, h: number, n: number, fps: number, draw: (p: ReturnType<typeof painterFor>, u: number, i: number) => void, loop = false): Clip {
    const was = this.clips.get(key); if (was) return was; const clip: Clip = { cels: Array(n).fill(null), fps, secs: n / fps, loop, ready: 0 }; this.clips.set(key, clip); const f = createFrame(w, h, -w / 2, -h / 2); this.jobs.unshift({ clip, id: key, frame: () => f, step: (q, i) => { const p = painterFor(q); p.place(0, 0); p.fade = 1; p.lightK = 1; draw(p, n > 1 ? i / (n - 1) : 0, i); } }); return clip;
  }
  get busy() { return this.jobs.length; }
  /** a few milliseconds of drawing */
  work(ms = 2.5) { const t0 = performance.now(); while (this.jobs.length && performance.now() - t0 < ms) { const j = this.jobs[0]!, i = j.clip.ready; if (i >= j.clip.cels.length) { this.jobs.shift(); continue; } const f = clearFrame(j.frame()); try { j.step(f, i); } catch (e) { console.warn(j.id, e); this.jobs.shift(); continue; } j.clip.cels[i] = this.lay(f); j.clip.ready++; } }
  private lay(f: Frame): Cel {
    const a = boxOf(f, 0), b = boxOf(f, 1); if (!a && !b) return EMPTY; const x0 = Math.max(0, Math.min(a?.[0] ?? 1e9, b?.[0] ?? 1e9)), y0 = Math.max(0, Math.min(a?.[1] ?? 1e9, b?.[1] ?? 1e9)), x1 = Math.min(f.w, Math.max(a?.[2] ?? 0, b?.[2] ?? 0)), y1 = Math.min(f.h, Math.max(a?.[3] ?? 0, b?.[3] ?? 0)), w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) return EMPTY;
    if (this.x + w + 2 > SIZE) { this.x = 2; this.y += this.row + 2; this.row = 0; } if (this.y + h + 2 > SIZE) { if (!this.full) { this.full = true; console.warn('maze2: the sheet of effects is full'); } return EMPTY; }
    const px = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y0 + y) * f.w + x0 + x, c = f.color[i]!, l = f.light[i]!, A = c >>> 24, o = (y * w + x) * 4; px[o] = Math.min(255, (c & 255) * A / 255 + (l & 255)); px[o + 1] = Math.min(255, ((c >> 8) & 255) * A / 255 + ((l >> 8) & 255)); px[o + 2] = Math.min(255, ((c >> 16) & 255) * A / 255 + ((l >> 16) & 255)); px[o + 3] = A; }
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, this.x, this.y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const c: Cel = { u: this.x, v: this.y, w, h, ox: x0 + f.ox, oy: y0 + f.oy }; this.x += w + 2; this.row = Math.max(this.row, h); return c;
  }
}
/** the frame of a clip at a moment (null = over, or not drawn yet) */
export function celAt(c: Clip, t: number): Cel | null { if (!c.cels.length) return null; const n = c.cels.length; let i = Math.floor(t * c.fps); if (c.loop) i %= n; else if (i >= n) return null; const q = c.cels[i] ?? (c.loop ? c.cels[0] : null); return q && q.w ? q : null; }
const num = (h: string, k = 1) => { const [r, g, b] = rgbOf(h); return ((Math.round(r * 255 * k)) | (Math.round(g * 255 * k) << 8) | (Math.round(b * 255 * k) << 16) | (255 << 24)) >>> 0; };
/** a billow: hot at first, cooling through the ramp, thinning at the end */
export const puff = (s: Sheet, ramp: string[], smoke: string | undefined, r = 9, seed = 1): Clip => s.own(`puff|${ramp[3]}|${smoke}|${r}|${seed}`, r * 2 + 10, r * 2 + 10, 9, 18, (p, u) => {
  const R = r * (0.45 + 0.55 * Math.sqrt(u)), k = u < 0.12 ? 6 : u < 0.28 ? 5 : u < 0.45 ? 4 : u < 0.62 ? 3 : 2, al = u < 0.5 ? 0.95 : 0.95 * (1 - (u - 0.5) / 0.55), body = u > 0.55 && smoke ? num(smoke) : num(ramp[Math.max(1, k - 1)]!), lit = u > 0.55 && smoke ? num(smoke, 1.5) : num(ramp[k]!);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + seed * 2.1, d = R * 0.42 * (0.6 + u * 0.7); p.disc(Math.cos(a) * d, Math.sin(a) * d, R * (0.5 + 0.12 * Math.sin(i * 2.3 + seed)), body, al * 0.8); } p.disc(-R * 0.16, -R * 0.2, R * 0.52, lit, al); if (u < 0.5) p.glow(0, 0, R * 1.35, num(ramp[4]!), 0.5 * (1 - u * 2)); });
/** soft light and nothing else */
export const glow = (s: Sheet, c: string, r = 24): Clip => s.own(`glow|${c}|${r}`, r * 2, r * 2, 1, 1, p => p.glow(0, 0, r - 1, num(c), 0.8), true);
/** a mote: a bright grain with a little light round it */
export const mote = (s: Sheet, ramp: string[], n = 1): Clip => s.own(`mote|${ramp[4]}|${n}`, 12, 12, 1, 1, p => { p.glow(0, 0, 3 + n, num(ramp[3]!), 0.55); p.disc(0, 0, n * 0.8, num(ramp[6]!), 1); if (n > 1) p.disc(0.4, 0.4, n * 0.5, num(ramp[5]!), 1); }, true);
/** a drop, a grain of earth: a solid speck lit from above */
export const speck = (s: Sheet, ramp: string[], r = 1.4): Clip => s.own(`speck|${ramp[3]}|${r}`, 10, 10, 1, 1, p => { p.disc(0, 0, r, num(ramp[2]!), 1); p.disc(-0.4, -0.5, r * 0.6, num(ramp[5]!), 1); }, true);
