// What the fights' pictures (components/legend/scene.ts and those built on it: raids, the maze, the tower defense, the autobattle) are drawn with. Two of them with one face: the graphics card (WebGL2), or the old canvas
// where there is none. The card takes over what used to cost the most: glows (worked out pixel by pixel before: `frame.glows`, filled by pixelfx's painter), putting the painted layers on the screen, tinted sprites. A picture
// comes out the same either way (tests/pen.test.ts, `?pen=2d`).
import type { Frame } from '../../vendor/pixelfx/index.js';
import type { Model } from './mon3d';
import { boxOf } from '../../vendor/pixelfx/index.js';
import { LIST, PATCH, PATCH_FS, PATCH_VS, TEXS, WARNS, type Patch } from './patch';

/** as much of a canvas's context as the scenes use, and what they need besides */
export interface Pen {
  /** true = glows are the card's */ readonly gpu: boolean;
  globalAlpha: number; fillStyle: string;
  begin(): void; /** everything from here on is drawn this much to the side (a shaking field) */ shift(x: number, y: number): void; /** everything drawn since `begin` goes to the screen */ end(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  drawImage(im: CanvasImageSource, x: number, y: number): void; drawImage(im: CanvasImageSource, x: number, y: number, w: number, h: number): void;
  drawImage(im: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): void;
  /** a piece of a sheet, mirrored and / or in one colour (0xBBGGRR) */
  sprite(im: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number, a: number, flip: boolean, tint: number): void;
  /** a Pokemon's body (scene/monFight.ts): its `n` posed faces, seen from above at a slant, its feet at (x, y); returns how high it stands */ body?(m: Model, v: Float32Array, n: number, x: number, y: number, a: number, tint: number, clip?: number): number;
  /** words with a dark rim, their middle at x */ label(s: string, x: number, y: number, c: string, px: number): void;
  /** a painted frame (colour, then its light) with its corner (ox, oy) where the picture's corner is (cx, cy); `again` = the same as the last time, not looked at anew */
  layer(slot: number, f: Frame, cx: number, cy: number, again?: boolean): void;
  /** the two maps the ground's patterns read, 128 x 128 (noise -1 to 1, how far from a crack) */ maps(noise: Float32Array, crack: Float32Array): void;
  /** the pixels of a canvas that changes */ fresh(cv: HTMLCanvasElement, data?: ImageData): void;
  /** have a picture ready before it is first needed */ warm(im: HTMLImageElement): boolean;
}
export const FONT = (px: number) => `700 ${px}px "Galmuri11", "NeoDunggeunmo", sans-serif`;

class Pen2d implements Pen {
  readonly gpu = false; private g: CanvasRenderingContext2D; private bufs = new Map<number, CanvasRenderingContext2D>(); private tint = document.createElement('canvas'); private tg: CanvasRenderingContext2D; private ims = new Map<Uint32Array, ImageData>();
  constructor(cv: HTMLCanvasElement) { this.g = cv.getContext('2d')!; this.tint.width = this.tint.height = 128; this.tg = this.tint.getContext('2d', { willReadFrequently: true })!; }
  get globalAlpha() { return this.g.globalAlpha; } set globalAlpha(v) { this.g.globalAlpha = v; }
  get fillStyle() { return this.g.fillStyle as string; } set fillStyle(v) { this.g.fillStyle = v; }
  shift(x: number, y: number) { this.g.setTransform(1, 0, 0, 1, x, y); }
  begin() { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  end() { /* it is there already */ }
  warm() { return true; }
  maps() { /* the scene reads them itself */ }
  fillRect(x: number, y: number, w: number, h: number) { this.g.fillRect(x, y, w, h); }
  drawImage(im: CanvasImageSource, ...a: number[]) { (this.g.drawImage as (im: CanvasImageSource, ...a: number[]) => void)(im, ...a); }
  sprite(im: CanvasImageSource, sx: number, sy: number, w: number, h: number, X: number, Y: number, W: number, H: number, a: number, flip: boolean, tint: number) {
    const g = this.g; g.globalAlpha = a; let src = im;
    if (tint >= 0) { const t = this.tg; if (w > this.tint.width || h > this.tint.height) { this.tint.width = Math.max(w, this.tint.width); this.tint.height = Math.max(h, this.tint.height); } t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, this.tint.width, this.tint.height); t.drawImage(im, sx, sy, w, h, 0, 0, w, h); t.globalCompositeOperation = 'source-atop'; t.fillStyle = `rgb(${tint & 255},${(tint >>> 8) & 255},${(tint >>> 16) & 255})`; t.fillRect(0, 0, w, h); src = this.tint; sx = 0; sy = 0; }
    if (flip) { g.save(); g.translate(X + W, Y); g.scale(-1, 1); g.drawImage(src, sx, sy, w, h, 0, 0, W, H); g.restore(); } else g.drawImage(src, sx, sy, w, h, X, Y, W, H); g.globalAlpha = 1;
  }
  label(s: string, x: number, y: number, c: string, px: number) { const g = this.g; g.font = FONT(px); g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#140a12'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
  fresh(cv: HTMLCanvasElement, data?: ImageData) { if (data) cv.getContext('2d')!.putImageData(data, 0, 0); }
  layer(_slot: number, f: Frame, cx: number, cy: number) { this.part(f, 0, f.ox - cx, f.oy - cy); this.g.globalCompositeOperation = 'lighter'; this.part(f, 1, f.ox - cx, f.oy - cy); this.g.globalCompositeOperation = 'source-over'; }
  /** only the box something was drawn in, through a buffer no larger than that box needs (a quarter of the width and an eighth of the height at a time): sending every layer whole was most of a frame's cost */
  private part(f: Frame, which: 0 | 1, dx: number, dy: number) {
    const box = boxOf(f, which); if (!box) return; const A = which ? f.light : f.color; let im = this.ims.get(A); if (!im) { im = new ImageData(new Uint8ClampedArray(A.buffer as ArrayBuffer), f.w, f.h); this.ims.set(A, im); }
    const w = f.w, h = f.h, [x0, y0, x1, y1] = box, rw = x1 - x0, rh = y1 - y0, kw = Math.ceil((rw * 4) / w), kh = Math.ceil((rh * 8) / h), key = kw * 16 + kh; let q = this.bufs.get(key);
    if (!q) { const c = document.createElement('canvas'); c.width = Math.ceil((w * kw) / 4); c.height = Math.ceil((h * kh) / 8); q = c.getContext('2d')!; this.bufs.set(key, q); }
    q.putImageData(im, -x0, -y0, x0, y0, rw, rh); this.g.drawImage(q.canvas, 0, 0, rw, rh, x0 + dx, y0 + dy, rw, rh);
  }
}

const VS = `#version 300 es
layout(location=0) in vec4 d; layout(location=1) in vec4 u; layout(location=2) in vec4 c; layout(location=3) in vec4 m; uniform vec2 S; out vec2 U; out vec2 X; flat out vec4 C; flat out vec4 M; flat out vec4 G;
void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); X = d.xy + q * d.zw; U = u.xy + q * u.zw; C = c; M = m; G = u; gl_Position = vec4(X.x / S.x * 2. - 1., 1. - X.y / S.y * 2., 0., 1.); }`;
// colours go out premultiplied: alpha 0 with a colour = light added on top, so one blend serves all of it. M.x: 0 a picture, 1 in one colour, 2 added, 3 plain colour, 4 glow round a line (a point), 5 round a circle
const FS = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 U; in vec2 X; flat in vec4 C; flat in vec4 M; flat in vec4 G; uniform sampler2D T; out vec4 o;
void main() { int m = int(M.x + .5);
  if (m == 3) { o = vec4(C.rgb * C.a, C.a); return; }
  if (m == 4 || m == 5) { float d; if (m == 4) { vec2 b = G.zw - G.xy, p = X - G.xy; d = length(p - b * clamp(dot(p, b) / max(dot(b, b), 1e-9), 0., 1.)); } else d = abs(length(X - G.xy) - M.z); d /= M.y; if (d >= 1.) discard; float f = 1. - d; o = vec4(C.rgb * (f * f * C.a), 0.); return; }
  if (m == 6) { ivec2 z = textureSize(T, 0), q = ivec2(U * vec2(z)); vec4 b = texelFetch(T, q, 0); if (b.a > .03) { o = vec4(mix(b.rgb, C.rgb * b.a, M.y), b.a) * C.a; return; }
    float e = 0.; for (int i = 0; i < 4; i++) { ivec2 r = q + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0); if (r.x >= 0 && r.y >= 0 && r.x < z.x && r.y < z.y) e = max(e, texelFetch(T, r, 0).a); } if (e < .5) discard; o = (M.y > .5 ? vec4(C.rgb, 1.) : vec4(.05, .035, .07, 1.)) * .82 * C.a; return; }
  vec4 t = textureLod(T, U, 0.); if (t.a == 0.) discard; if (m == 1) t.rgb = C.rgb; o = vec4(t.rgb * t.a, m == 2 ? 0. : t.a) * C.a; }`;
// a body: seen from `SLANT` above; the light falls from the upper left, what shines by itself (texel alpha 247) is whole
export const SLANT = (32 * Math.PI) / 180;
const BVS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 u; layout(location=2) in vec3 n; uniform vec4 B; uniform vec2 K; uniform vec2 Z; out vec2 U; out vec3 N;
void main() { float y = p.y * K.x - p.z * K.y; gl_Position = vec4((p.x - B.x) / B.z * 2. - 1., (y - B.y) / B.w * 2. - 1., -(p.y * K.y + p.z * K.x) / 900., 1.); U = u / Z; N = n; }`, BFS = `#version 300 es
precision highp float; in vec2 U; in vec3 N; uniform sampler2D T; uniform float thin; out vec4 o;
void main() { vec4 t = textureLod(T, U, 0.); float a = floor(t.a * 255. + .5); if (a < 20. || (thin < .5 && a < 128.)) discard; vec3 n = normalize(N); float l = .66 + .3 * max(0., dot(n, vec3(-.42, .5, .757))) + .14 * n.z; vec3 c = a == 247. ? t.rgb * 1.32 : t.rgb * l * vec3(1.03, 1., 1.02); float q = a > 190. ? 1. : t.a; o = vec4(min(c, 1.) * q, q); }`;
interface Tex { t: WebGLTexture; w: number; h: number }
const F = 16, BIG = 1.6e6, css = new Map<string, [number, number, number, number]>();
/** '#rgb', '#rrggbb', '#rrggbbaa', 'rgb(..)', 'rgba(..)' */
export function colour(s: string): [number, number, number, number] {
  let v = css.get(s); if (v) return v;
  if (s[0] === '#') { const q = s.length < 6 ? [...s.slice(1)].map(c => c + c).join('') : s.slice(1); v = [0, 2, 4, 6].map(i => (i < q.length ? parseInt(q.slice(i, i + 2), 16) / 255 : 1)) as [number, number, number, number]; }
  else { const n = (s.match(/[\d.]+/g) ?? ['0', '0', '0']).map(Number); v = [n[0]! / 255, n[1]! / 255, n[2]! / 255, n[3] ?? 1]; }
  if (css.size > 400) css.clear(); css.set(s, v); return v;
}
class PenGl implements Pen {
  readonly gpu = true; globalAlpha = 1; fillStyle = '#000'; private prog!: WebGLProgram; private vao!: WebGLVertexArrayObject; private buf!: WebGLBuffer; private uS!: WebGLUniformLocation | null; private none!: Tex;
  private A = new Float32Array(F * 1024); private n = 0; private runs: { t: Tex | null; from: number; p?: { q: Patch; dx: number; dy: number; a: number } }[] = []; private pp!: WebGLProgram; private pu!: Record<'B' | 'S' | 'D' | 'M' | 'K' | 'X' | 'O' | 'N' | 'C' | 'R' | 'RN' | 'Z' | 'ZN' | 'T' | 'A' | 'H' | 'HN', WebGLUniformLocation | null>; private mapT: Tex | null = null; private mapPx: Uint8Array | null = null; private bare!: WebGLVertexArrayObject; private tex = new WeakMap<object, Tex>(); private rings: { t: Tex; at: number }[][] = []; private words = new Map<string, HTMLCanvasElement>(); private last: { box: (readonly number[] | null)[]; ox: number; oy: number; t: (Tex | null)[]; glows: number[]; patches: Patch[] }[] = []; 
  constructor(private cv: HTMLCanvasElement, private gl: WebGL2RenderingContext) {
    this.init(); cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { this.tex = new WeakMap(); this.bits = new WeakMap(); this.frames = new WeakMap(); this.rings = []; this.last = []; this.init(); });
  }
  private made!: (v: string, f: string) => WebGLProgram;
  private init() {
    this.bp = null; this.rooms = []; this.skins = new Map();
    const gl = this.gl, sh = (k: number, s: string) => { const q = gl.createShader(k)!; gl.shaderSource(q, s); gl.compileShader(q); return q; }, made = this.made = (v: string, f: string) => { const p = gl.createProgram()!, a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`pen: ${gl.getProgramInfoLog(p)} ${gl.getShaderInfoLog(b)}`); return p; };
    const p = (this.prog = made(VS, FS)), q = (this.pp = made(PATCH_VS, PATCH_FS)); this.pu = Object.fromEntries(['B', 'S', 'D', 'M', 'K', 'X', 'O', 'N', 'C', 'R', 'RN', 'Z', 'ZN', 'T', 'A', 'H', 'HN'].map(k => [k, gl.getUniformLocation(q, k)])) as typeof this.pu; this.bare = gl.createVertexArray()!; this.mapT = null;
    this.uS = gl.getUniformLocation(p, 'S'); this.vao = gl.createVertexArray()!; this.buf = gl.createBuffer()!; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); this.none = this.make(1, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
  }
  private make(w: number, h: number): Tex { const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); return { t, w, h }; }
  /** Pictures from files are unpacked away from the main thread (a sheet may be 2,000 x 7,000 pixels: unpacking it in the middle of a fight stood the game still, and thirteen of them were more than the browser keeps ready, so they
   * were unpacked again and again). A sheet over `BIG` pixels stays in the main memory and only the frames that are really shown go to the card. */
  private bits = new WeakMap<object, ImageBitmap | 0>(); private frames = new WeakMap<object, Map<number, Tex>>(); private sent = 0;
  private unpack(im: HTMLImageElement) {
    if (this.bits.has(im)) return; this.bits.set(im, 0); const plain = () => this.whole(im);
    if (typeof createImageBitmap === 'undefined') { plain(); return; }
    void fetch(im.src).then(r => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status))))).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(q => { this.bits.set(im, q); }, plain);
  }
  private whole(im: TexImageSource & { width: number; height: number }, key: object = im) { const t = this.make(im.width, im.height), gl = this.gl; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im); this.tex.set(key, t); return t; }
  /** the texture of a whole picture, or null: not here yet, or a big sheet (then `cut`) */
  private of(im: CanvasImageSource, now = true): Tex | null {
    const had = this.tex.get(im as object); if (had) return had; if (!(im instanceof HTMLImageElement)) { const c = im as HTMLCanvasElement; return c.width && c.height ? this.whole(c) : null; }
    if (!im.complete || !im.naturalWidth) return null; const q = this.bits.get(im); if (q === undefined) this.unpack(im); if (!q || q.width * q.height > BIG || (!now && this.sent)) return null; this.sent++; const t = this.whole(q, im); q.close(); return t;
  }
  private cut(im: CanvasImageSource, sx: number, sy: number, sw: number, sh: number): Tex | null {
    const q = this.bits.get(im as object); if (!q || q.width * q.height <= BIG || sw < 1 || sh < 1) return null; let m = this.frames.get(im as object); if (!m) this.frames.set(im as object, (m = new Map())); const key = sy * 16384 + sx, had = m.get(key); if (had && had.w >= sw && had.h >= sh) return had;
    const gl = this.gl, W = Math.min(sw, q.width - sx), H = Math.min(sh, q.height - sy); if (W < 1 || H < 1 || sx < 0 || sy < 0) return null; const t = this.make(sw, sh); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, sx); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, sy); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); m.set(key, t); return t;
  }
  // ---- bodies: each into a picture of its own (with a depth), then laid like any other
  private bp: { p: WebGLProgram; u: Record<'B' | 'K' | 'Z' | 'T' | 'thin', WebGLUniformLocation | null>; vao: WebGLVertexArrayObject; v: WebGLBuffer; i: WebGLBuffer; n: number } | null = null; private rooms: { f: WebGLFramebuffer; t: Tex; d: WebGLRenderbuffer }[] = []; private roomN = 0; private skins = new Map<Model, { t: Tex; at: number }>(); private age = 0;
  private bodies() {
    if (this.bp) return this.bp; const gl = this.gl, p = this.made(BVS, BFS), vao = gl.createVertexArray()!, v = gl.createBuffer()!, i = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, v); for (const [l, s, at] of [[0, 3, 0], [1, 2, 12], [2, 3, 20]] as const) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 44, at); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bindVertexArray(null);
    return (this.bp = { p, u: Object.fromEntries(['B', 'K', 'Z', 'T', 'thin'].map(k => [k, gl.getUniformLocation(p, k)])) as NonNullable<typeof this.bp>['u'], vao, v, i, n: 0 });
  }
  body(m: Model, v: Float32Array, n: number, x: number, y: number, a: number, tint: number, clip?: number): number {
    const gl = this.gl; if (gl.isContextLost()) return 1; const S = Math.sin(SLANT), C = Math.cos(SLANT); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n * 44; i += 11) { const X = v[i]!, Y = v[i + 1]! * S - v[i + 2]! * C; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
    x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; const W = Math.min(900, Math.ceil(x1) + 2 - x0), H = Math.min(900, Math.ceil(y1) + 2 - y0), X = Math.round(x) + x0, Y = Math.round(y) + y0; if (a <= 0 || X + this.dx >= this.cv.width || Y + this.dy >= this.cv.height || X + W + this.dx <= 0 || Y + H + this.dy <= 0) return -y0;
    const P = this.bodies(); let room = this.rooms[this.roomN]; if (!room || room.t.w < W || room.t.h < H) { const w = Math.ceil(Math.max(W, room?.t.w ?? 0) / 48) * 48, h = Math.ceil(Math.max(H, room?.t.h ?? 0) / 48) * 48; if (room) { gl.deleteTexture(room.t.t); gl.deleteRenderbuffer(room.d); gl.deleteFramebuffer(room.f); } const t = this.make(w, h), d = gl.createRenderbuffer()!, f = gl.createFramebuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); room = this.rooms[this.roomN] = { f, t, d }; } this.roomN++;
    let skin = this.skins.get(m); if (!skin) { if (this.skins.size > 24) for (const [k, q] of this.skins) if (this.age - q.at > 1200) { gl.deleteTexture(q.t.t); this.skins.delete(k); } const t = this.make(m.w, m.h * 2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.w, m.h * 2, gl.RGBA, gl.UNSIGNED_BYTE, m.pic); this.skins.set(m, (skin = { t, at: 0 })); } skin.at = this.age;
    gl.bindFramebuffer(gl.FRAMEBUFFER, room.f); gl.viewport(0, 0, room.t.w, room.t.h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.useProgram(P.p); gl.uniform4f(P.u.B, x0, y0, room.t.w, room.t.h); gl.uniform2f(P.u.K, S, C); gl.uniform2f(P.u.Z, m.w, m.h * 2); gl.uniform1i(P.u.T, 0); gl.uniform1f(P.u.thin, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, skin.t.t); gl.bindVertexArray(P.vao); gl.bindBuffer(gl.ARRAY_BUFFER, P.v); gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, n * 44), gl.STREAM_DRAW);
    if (P.n < n) { P.n = Math.ceil(n * 1.3); const I = new Uint32Array(P.n * 6); for (let i = 0; i < P.n; i++) I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); }
    const thin = m.thin ?? 0; gl.enable(gl.CULL_FACE); /* (from the front only: hd.ts beasts) */ gl.drawElements(gl.TRIANGLES, (n - thin) * 6, gl.UNSIGNED_INT, 0); gl.enable(gl.BLEND); if (thin) { gl.depthMask(false); gl.uniform1f(P.u.thin, 1); gl.drawElements(gl.TRIANGLES, thin * 6, gl.UNSIGNED_INT, (n - thin) * 24); gl.depthMask(true); }
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const one = tint >= 0, h = clip === undefined ? H : Math.max(0, Math.min(H, Math.round(clip) - y0)); if (h) this.quad(room.t, X, Y, W, h, 0, 0, W / room.t.w, h / room.t.h, one ? (tint & 255) / 255 : 1, one ? ((tint >>> 8) & 255) / 255 : 1, one ? ((tint >>> 16) & 255) / 255 : 1, a, 6, one ? (tint === 0xffffff ? 0.6 : 1) : 0); return -y0;
  }
  maps(noise: Float32Array, crack: Float32Array) { if (this.mapPx) return; const a = (this.mapPx = new Uint8Array(noise.length * 4)); for (let i = 0; i < noise.length; i++) { const n = Math.round((noise[i]! + 1) * 32767); a[i * 4] = n >> 8; a[i * 4 + 2] = n & 255; a[i * 4 + 1] = Math.min(255, Math.round(crack[i]! * 10)); a[i * 4 + 3] = 255; } }
  private patch(q: Patch, dx: number, dy: number, a: number) {
    const gl = this.gl, u = this.pu, W = this.cv.width, H = this.cv.height, x0 = Math.max(0, Math.floor(q.box[0] + dx)), y0 = Math.max(0, Math.floor(q.box[1] + dy)), x1 = Math.min(W, Math.ceil(q.box[2] + dx)), y1 = Math.min(H, Math.ceil(q.box[3] + dy)); if (x1 <= x0 || y1 <= y0) return;
    if (!this.mapT) { if (!this.mapPx) return; this.mapT = this.make(128, 128); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, this.mapPx); }
    const rgb = (l: readonly number[]) => l.flatMap(c => [(c & 255) / 255, ((c >>> 8) & 255) / 255, ((c >>> 16) & 255) / 255]), n = new Float32Array(12); n.set(q.n.slice(0, 12));
    gl.bindTexture(gl.TEXTURE_2D, this.mapT.t); gl.uniform4f(u.B, x0 - dx, y0 - dy, x1 - x0, y1 - y0); gl.uniform2f(u.S, W, H); gl.uniform2f(u.D, dx, dy); gl.uniform1i(u.K, PATCH.indexOf(q.k)); gl.uniform1i(u.X, Math.max(0, TEXS.indexOf((q.tex ?? 'crack') as (typeof TEXS)[number]))); gl.uniform2f(u.O, q.x, q.y); gl.uniform4fv(u.N, n); if (q.c) gl.uniform3fv(u.C, rgb(q.c)); if (q.ramp) { gl.uniform3fv(u.R, rgb(q.ramp.slice(0, 8))); gl.uniform1i(u.RN, Math.min(8, q.ramp.length)); }
    const l = q.list ?? []; gl.uniform1i(u.ZN, Math.min(LIST, l.length)); if (l.length) gl.uniform3fv(u.Z, l.slice(0, LIST).flat()); if (q.warns) { gl.uniform4fv(u.H, new Float32Array(q.warns.slice(0, WARNS * 8))); gl.uniform1i(u.HN, Math.min(WARNS, q.warns.length / 8)); } gl.uniform1f(u.T, q.T); gl.uniform1f(u.A, a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  warm(im: HTMLImageElement) { if (this.tex.has(im)) return true; const q = this.bits.get(im); if (q && q.width * q.height > BIG) return true; return !!this.of(im, false); }
  fresh(cv: HTMLCanvasElement, data?: ImageData) { const had = this.tex.get(cv), gl = this.gl; if (!had || had.w !== cv.width || had.h !== cv.height) { if (had) gl.deleteTexture(had.t); const t = this.make(cv.width, cv.height); this.tex.set(cv, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, data ?? cv); return; } gl.bindTexture(gl.TEXTURE_2D, had.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, data ?? cv); }
  private dx = 0; private dy = 0;
  shift(x: number, y: number) { this.dx = x; this.dy = y; }
  begin() { this.dx = this.dy = 0; this.roomN = 0; this.age++; this.sent = 0; this.n = 0; this.runs.length = 0; this.globalAlpha = 1; }
  /** a quad: where, from where in the picture (or a glow's two ends), colour and strength, kind and its numbers */
  private quad(t: Tex | null, x: number, y: number, w: number, h: number, u: number, v: number, uw: number, vh: number, r: number, g: number, b: number, a: number, m: number, p = 0, q = 0) {
    if (t) { const e = this.runs[this.runs.length - 1]; if (!e || e.p || (e.t && e.t !== t)) this.runs.push({ t, from: this.n }); else e.t = t; } else { const e = this.runs[this.runs.length - 1]; if (!e || e.p) this.runs.push({ t: null, from: this.n }); }
    let i = this.n++ * F; if (i + F > this.A.length) { const B = new Float32Array(this.A.length * 2); B.set(this.A); this.A = B; }
    const A = this.A, glow = m === 4 || m === 5; A[i++] = x + this.dx; A[i++] = y + this.dy; A[i++] = w; A[i++] = h; A[i++] = glow ? u + this.dx : u; A[i++] = glow ? v + this.dy : v; A[i++] = glow ? uw + this.dx : uw; A[i++] = glow ? vh + this.dy : vh; A[i++] = r; A[i++] = g; A[i++] = b; A[i++] = a; A[i++] = m; A[i++] = p; A[i++] = q; A[i] = 0;
  }
  fillRect(x: number, y: number, w: number, h: number) { const c = colour(this.fillStyle); this.quad(null, x, y, w, h, 0, 0, 0, 0, c[0], c[1], c[2], c[3] * this.globalAlpha, 3); }
  drawImage(im: CanvasImageSource, ...a: number[]) { const q = im as HTMLImageElement & HTMLCanvasElement, W = q.naturalWidth ?? q.width, H = q.naturalHeight ?? q.height; if (a.length === 8) this.sprite(im, a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!, a[6]!, a[7]!, this.globalAlpha, false, -1, true); else this.sprite(im, 0, 0, W, H, a[0]!, a[1]!, a[2] ?? W, a[3] ?? H, this.globalAlpha, false, -1, true); }
  sprite(im: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number, a: number, flip: boolean, tint: number, keep = false) {
    if (!keep) this.globalAlpha = 1; if (a <= 0) return; let t = this.of(im); if (!t) { t = this.cut(im, sx, sy, sw, sh); if (!t) return; sx = sy = 0; }
    if (sx < 0) { const k = w / sw; x -= sx * k; w += sx * k; sw += sx; sx = 0; } if (sy < 0) { const k = h / sh; y -= sy * k; h += sy * k; sh += sy; sy = 0; } if (sx + sw > t.w) { const v = t.w - sx; w *= v / sw; sw = v; } if (sy + sh > t.h) { const v = t.h - sy; h *= v / sh; sh = v; } if (sw <= 0 || sh <= 0) return;
    if (x + this.dx >= this.cv.width || y + this.dy >= this.cv.height || x + w + this.dx <= 0 || y + h + this.dy <= 0) return; const one = tint >= 0;
    this.quad(t, x, y, w, h, (flip ? sx + sw : sx) / t.w, sy / t.h, (flip ? -sw : sw) / t.w, sh / t.h, one ? (tint & 255) / 255 : 1, one ? ((tint >>> 8) & 255) / 255 : 1, one ? ((tint >>> 16) & 255) / 255 : 1, a, one ? 1 : 0);
  }
  label(s: string, x: number, y: number, c: string, px: number) {
    const key = `${px}|${c}|${s}`; let q = this.words.get(key);
    if (!q) { q = document.createElement('canvas'); let g = q.getContext('2d')!; g.font = FONT(px); const w = Math.ceil(g.measureText(s).width) + 8; q.width = w + (w & 1); q.height = Math.ceil(px * 1.6) + 6; g = q.getContext('2d')!; g.font = FONT(px); g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#140a12'; const by = px + 5; g.strokeText(s, q.width / 2, by); g.fillStyle = c; g.fillText(s, q.width / 2, by); if (this.words.size > 160) for (const k of this.words.keys()) { this.words.delete(k); if (this.words.size < 100) break; } this.words.set(key, q); }
    this.drawImage(q, Math.round(x - q.width / 2), Math.round(y - px - 5));
  }
  layer(slot: number, f: Frame, cx: number, cy: number, again = false) {
    const gl = this.gl; let L = this.last[slot];
    if (!again || !L) {
      L = this.last[slot] = { box: [null, null], ox: f.ox, oy: f.oy, t: [null, null], glows: [], patches: [] }; if (f.glows) { L.glows = f.glows; f.glows = []; } if (f.patches) { L.patches = f.patches; f.patches = []; }
      for (const k of [0, 1] as const) {
        const box = boxOf(f, k); if (!box) continue; const s = slot * 2 + k, ring = (this.rings[s] ??= []); let t = ring.length >= 3 && ring[0]!.t.w === f.w && ring[0]!.t.h === f.h ? ring.shift()!.t : null; if (!t) { if (ring.length >= 3) for (const o of ring.splice(0)) gl.deleteTexture(o.t.t); t = this.make(f.w, f.h); } else gl.bindTexture(gl.TEXTURE_2D, t.t); ring.push({ t, at: 0 });   // (three in turn: never written while the card still reads it)
        const [x0, y0, x1, y1] = box, A = k ? f.light : f.color; gl.pixelStorei(gl.UNPACK_ROW_LENGTH, f.w); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0, y1 - y0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(A.buffer, A.byteOffset), (y0 * f.w + x0) * 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); L.box[k] = box; L.t[k] = t;
      }
    }
    const dx = L.ox - cx, dy = L.oy - cy, a = this.globalAlpha; for (const q of L.patches) this.runs.push({ t: null, from: this.n, p: { q, dx: this.dx - cx, dy: this.dy - cy, a } });
    for (const k of [0, 1] as const) { const b = L.box[k], t = L.t[k]; if (b && t) this.quad(t, b[0]! + dx, b[1]! + dy, b[2]! - b[0]!, b[3]! - b[1]!, b[0]! / t.w, b[1]! / t.h, (b[2]! - b[0]!) / t.w, (b[3]! - b[1]!) / t.h, 1, 1, 1, a, k ? 2 : 0); }
    const W = this.cv.width, H = this.cv.height, q = L.glows; for (let i = 0; i < q.length; i += 8) {
      const x0 = q[i]! - cx, y0 = q[i + 1]! - cy, x1 = q[i + 2]! - cx, y1 = q[i + 3]! - cy, r = q[i + 4]!, R = q[i + 5]!, c = q[i + 6]!, E = r + Math.max(0, R), X = Math.max(0, Math.floor(Math.min(x0, x1) - E)), Y = Math.max(0, Math.floor(Math.min(y0, y1) - E)), X2 = Math.min(W, Math.ceil(Math.max(x0, x1) + E)), Y2 = Math.min(H, Math.ceil(Math.max(y0, y1) + E)); if (X2 <= X || Y2 <= Y) continue;
      this.quad(null, X, Y, X2 - X, Y2 - Y, x0, y0, x1, y1, (c & 255) / 255, ((c >>> 8) & 255) / 255, ((c >>> 16) & 255) / 255, q[i + 7]! * a, R >= 0 ? 5 : 4, r, R);
    }
  }
  end() {
    const gl = this.gl; if (gl.isContextLost()) return; gl.viewport(0, 0, this.cv.width, this.cv.height); gl.useProgram(this.prog); gl.uniform2f(this.uS, this.cv.width, this.cv.height); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.A.subarray(0, this.n * F), gl.STREAM_DRAW);
    let mine = true; this.runs.forEach((r, i) => {
      if (r.p) { if (mine) { mine = false; gl.useProgram(this.pp); gl.bindVertexArray(this.bare); } this.patch(r.p.q, r.p.dx, r.p.dy, r.p.a); return; } const to = this.runs[i + 1]?.from ?? this.n; if (to <= r.from) return;
      if (!mine) { mine = true; gl.useProgram(this.prog); gl.bindVertexArray(this.vao); } gl.bindTexture(gl.TEXTURE_2D, (r.t ?? this.none).t); for (let k = 0; k < 4; k++) gl.vertexAttribPointer(k, 4, gl.FLOAT, false, F * 4, r.from * F * 4 + k * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - r.from);
    });
  }
}
const FORCE = typeof location === 'undefined' ? null : /[?&]pen=(2d|gl)\b/.exec(location.search)?.[1] ?? null;
let good: boolean | null = null;
/** tried once on a canvas of its own: one that has given WebGL can't go back */
function works() { if (good === null) { good = false; try { const c = document.createElement('canvas'), gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: FORCE !== 'gl' }); if (gl) { new PenGl(c, gl); good = true; gl.getExtension('WEBGL_lose_context')?.loseContext(); } } catch (e) { console.error(e); } } return good; }
const pens = new WeakMap<HTMLCanvasElement, Pen>();
export const pen2d = (cv: HTMLCanvasElement): Pen => new Pen2d(cv);
/** The one pen of a canvas (a canvas keeps the first kind of context it gave). */
export function penOf(cv: HTMLCanvasElement): Pen {
  const had = pens.get(cv); if (had) return had; if (cv.dataset.pen === '2d') { const q = new Pen2d(cv); pens.set(cv, q); return q; } let p: Pen | null = null;
  // (failIfMajorPerformanceCaveat: no graphics card behind it = the canvas is quicker)
  if (FORCE !== '2d' && works()) try { const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: FORCE !== 'gl' }); if (gl) p = new PenGl(cv, gl); } catch (e) { console.error(e); }
  p ??= new Pen2d(cv); pens.set(cv, p); return p;
}
