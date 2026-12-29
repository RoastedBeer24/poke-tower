// The tilted world (owner's call, 2026-12: every map in the look of the city trial, tools/pixtown). A map with a scene
// file (public/scenes/<key>.bin, written by tools/pixtown/pack.mjs) is drawn here with WebGL under one fixed tilted
// camera: the ground and buildings are solids with pictures, trees and people are cards that face the eye and stand on
// their foot. Coordinates: x east, y south (px, 16 a tile, the map's own padded tiles), z up.
// The people come from the town's own 2D drawing code (Town.tsx): each is painted into a cell of one small canvas every
// frame (`stand`), marks lying on the ground into another (`ground`), and both go up as textures. Everything that floats
// over the world (balloons, names, weather) stays on Town's 2D canvas, placed with `project`.
export let TILT = 42 * Math.PI / 180;
const FOV = 18 * Math.PI / 180, T = 16;
let SIN = Math.sin(TILT), COS = Math.cos(TILT);
/** the camera's tilt in degrees (only the HD trial changes it: hd.ts) */
export const setTilt = (deg: number) => { TILT = deg * Math.PI / 180; SIN = Math.sin(TILT); COS = Math.cos(TILT); };

export interface SceneDoor { /** padded tile */ x: number; y: number; /** south-west foot of the leaf, its size */ X: number; Y: number; Z: number; w: number; h: number; /** its place in the atlas */ u: number; v: number; two?: boolean }
export interface SceneHead {
  aw: number; ah: number; n: number; /** bytes of the picture at the file's end */ img: number; /** quads that can hide someone come first */ tall: number;
  /** the height grid: its first tile and its size */ gx: number; gy: number; gw: number; gh: number;
  /** what the camera may show (px) */ view: [number, number, number, number];
  /** colour beyond the scene and of the far haze */ sky: [number, number, number]; haze?: [number, number, number, number];
  doors?: SceneDoor[]; /** lamps and windows at night: x, y, z, radius, strength, warm (1) or cool (0) */ lights?: number[][];
  /** what rises, sprays or glints (life.ts `drawAir`): kind, x, y, z, how much */ fx?: (string | number)[][];
  /** a building that stands where it is put (tools/pixtown/prefab.mjs): its lot in tiles, the shadows it lays on the ground (x, y, rx, ry, how dark; from its south-west foot),
   *  a wheel of pictures turning on it (town/chars/<pic>.png: n frames of w x w; its middle at x, y, z; ms a frame) */
  lot?: [number, number]; /** the column of its lot that its spot stands on (default: the middle one) */ anchor?: number; shade?: number[][]; spin?: { pic: string; n: number; w: number; x: number; y: number; z: number; ms: number };
}
export interface SceneData { head: SceneHead; z: Int16Array; verts: ArrayBuffer; img: HTMLImageElement }

const SCENES = import.meta.env.BASE_URL + 'scenes/';
const cache = new Map<string, Promise<SceneData>>(), ready = new Map<string, SceneData>();
const fileOf = (key: string) => key.replace(/\//g, '_');
async function read(key: string, v: string): Promise<SceneData> {
  const [season, mark] = v.includes(':') ? v.split(':') as [string, string] : ['', v];   // a place drawn once a season: 'spring:<mark>'
  const r = await fetch(`${SCENES}${fileOf(key)}${season ? '_' + season : ''}.bin?v=${mark}`);
  if (!r.ok || !r.body) throw new Error('scene ' + key);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as SceneHead;
  const o = 4 + n, zl = head.gw * head.gh * 4, vl = head.n * 64, url = URL.createObjectURL(new Blob([new Uint8Array(buf, o + zl + vl, head.img)], { type: 'image/webp' }));
  const im = new Image(); im.src = url; await im.decode(); URL.revokeObjectURL(url);
  return { head, z: new Int16Array(buf.slice(o, o + zl)), verts: buf.slice(o + zl, o + zl + vl), img: im };
}
/** v = the scene's own mark (the map file's `scene`): a new drawing is never mixed up with a cached one. */
export const loadScene = (key: string, v: string, as = key) => {
  let p = cache.get(as);
  if (!p) { p = read(key, v); cache.set(as, p); p.then(d => ready.set(as, d), () => cache.delete(as)); }
  return p;
};
export const sceneNow = (key: string) => ready.get(key) ?? null;
/** another drawing of a map under its own name (hd.ts) */
export const adoptScene = (name: string, d: SceneData) => { ready.set(name, d); };
export const dropScene = (name: string) => { ready.delete(name); };
/** A room drawn once a wallpaper (the map file's `variants`, tools/pixtown/rooms/house.mjs): its drawing under another name, `<key>|<variant>`. */
export const variantName = (key: string, variant: string) => `${key}|${variant}`;
/** Is `d` a drawing of this map (its plain one or any variant)? */
export const sceneIsOf = (key: string, d: SceneData | null | undefined) => { if (!d) return false; for (const [k, v] of ready) if (v === d && (k === key || k.startsWith(key + '|'))) return true; return false; };

/** Seeing through what hides you (owner's call, 2026-12: only the thing that covers you turns half there; you and everybody else stay as they are). `part` 0 = draw as usual, 1 = leave out what stands nearer than you round your body (so all that lies behind it,
 *  and you, are drawn whole), 2 = only that, half there. see = the middle of your body on the screen (px of the picture, from below), .w = how far it has come; seeR = how wide, how high, how near one must be to count.
 *  It fades out at your foot line: the ground before you is never touched. Grass (kind 4) stays as it is. */
export const SEE = `uniform vec4 see;uniform vec3 seeR;uniform float part;
float hole(float f,float K){if(f>seeR.z||(K>3.5&&K<4.5))return 0.;vec2 v=(gl_FragCoord.xy-see.xy)/seeR.xy;if(v.y<0.)v.y*=2.1;return (1.-smoothstep(.55,1.,length(v)))*see.w;}`;
export const SEE_K = 0.36;

const VS = `#version 300 es
in vec3 a;in vec2 t;in vec2 l;in vec2 h;uniform float q;uniform vec3 c;uniform vec3 off;uniform float mir;uniform vec4 k;uniform vec2 s;uniform float now;uniform vec4 me;out vec2 u;out float L;out float F;out vec3 W;flat out float K;
/* k: sin, cos, distance, focal; l: light (128 = 1), kind: 0 still, 1 a card, 2 still water, 3 a card that sways (trees), 4 one that bends (grass, flowers; also away from whoever walks through: me), 5 one afloat, 6 a waterfall, 7 the sea, 8 lava */
void main(){vec3 p=a*q;vec2 f=h*q;if(mir>0.){p.x=mir-p.x;f.x=mir-f.x;}p+=off;f+=off.xz;float cd=(l.y>.5&&l.y<1.5)||(l.y>2.5&&l.y<5.5)?1.:0.;
if(now>0.&&l.y>2.5&&l.y<4.5){float H=max(0.,p.z-f.y),g=pow(max(0.,sin(now*.42-f.x*.011-p.y*.004)),3.),w=sin(now*1.7+f.x*.09+p.y*.05)*.55+sin(now*.83+f.x*.031)*.45;if(l.y<3.5)p.x+=pow(H/56.,1.4)*(w*.9+g*2.4);else{p.x+=pow(min(H,24.)/13.,1.2)*(w*.8+g*2.2);vec2 v=vec2(f.x-me.x,(p.y-me.y)*1.3);float r=length(v);if(me.z>.5&&r<15.)p.x+=(v.x<0.?-1.:1.)*(1.-r/15.)*min(H,16.)*.34;}}
if(now>0.&&l.y>4.5&&l.y<5.5)p.z+=sin(now*1.25+f.x*.07)*1.3+sin(now*.7+p.y*.1)*.7;
vec3 r=p-c;r.z/=k.y;float d=k.z+(-r.y*k.y-r.z*k.x);float up=-r.y*k.x+r.z*k.y;gl_Position=vec4(r.x*k.w/s.x,up*k.w/s.y,d*1.0512821-205.12821,d);
/* depth is the usual 1/d kind (near 100, far 4000): the rasterizer interpolates it in screen space, and only that kind stays right across a big quad seen in perspective (a d-linear one put the sea over the middle of a long jetty from some camera places) */
/* (zn: no two cards share a depth, or trees standing in one row fight for each pixel as the camera moves; a tree also wins against the hedge it grows in) */
/* a card stands on its foot (f.x, p.y, f.y): square to the eye, but as deep as if it stood upright */
if(cd>.5){vec3 e=vec3(f.x,p.y,f.y)-c;e.z/=k.y;float g=k.z+(-e.y*k.y-e.z*k.x),v=-e.y*k.x+e.z*k.y,dd=d-fract(f.x*.07317)-(l.y>2.5&&l.y<3.5?5.:0.),zn=1.0512821-205.12821/dd;gl_Position=vec4((e.x+p.x-f.x)*k.w/s.x,(v+p.z-f.y)*k.w/s.y,zn*g,g);d=g;}
u=t*q;L=l.x/128.;F=d/k.z;W=p;K=l.y;}`;
const FS = `#version 300 es
precision highp float;in vec2 u;in float L;in float F;in vec3 W;flat in float K;uniform float cloud;uniform sampler2D m;uniform vec2 z;uniform float cut;uniform float al;uniform vec4 tint;uniform vec4 haze;uniform float now;out vec4 o;
${SEE}
float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}
void main(){float hf=0.;if(part>.5){hf=hole(F,K);if((part<1.5)==(hf>0.))discard;}vec2 w=max(fwidth(u),vec2(1e-4)),e=floor(u+.5),p=e+clamp((u-e)/w,-.5,.5);vec4 c=texture(m,p/z);
if(cut>.5){float a=clamp((c.a-.5)/max(fwidth(c.a),.001)+.5,0.,1.);if(a<.02||c.a<.12)discard;c=vec4(min(c.rgb/c.a,vec3(1.)),a);}else c=vec4(min(c.rgb/max(c.a,.02),vec3(1.)),c.a);
bool wet=(K>1.5&&K<2.5)||(K>6.5&&K<7.5);
if(wet&&now>0.){vec2 g=floor(W.xy);float a=N(vec2(g.x/13.+now*.22,g.y/5.-now*.13)),b=N(vec2(g.x/9.-now*.19,g.y/4.+now*.1)),r=abs(a-b);c.rgb*=1.+(a+b-1.)*.10;if(r<.022)c.rgb=mix(c.rgb,vec3(1.),.34);else if(r<.05)c.rgb=mix(c.rgb,vec3(1.),.10);if(K>6.5){float s=fract(g.y*.0125+N(g/64.)*1.5-N(g/19.)*.14-now*.075);if(s<.03)c.rgb=mix(c.rgb,vec3(1.),.42*step(.34,N(vec2(g.x/21.+floor(now*.075)*7.,g.y/90.))));else if(s<.11)c.rgb*=1.05;}}
if(K>5.5&&K<6.5&&now>0.){float x=floor(W.x)*.83+floor(W.y*.5),v=N(vec2(x,(W.z+now*52.)/9.)),q=N(vec2(x*.37,(W.z+now*40.)/16.));if(v>.66)c.rgb=mix(c.rgb,vec3(1.),.55);else if(q<.3)c.rgb*=.88;}
if(K>7.5&&K<8.5&&now>0.){vec2 g=floor(W.xy);float a=N(vec2(g.x/17.+now*.10,g.y/11.-now*.06)),b=N(vec2(g.x/11.-now*.08,g.y/9.+now*.05)),r=abs(a-b);c.rgb*=.94+.16*sin(now*.9+a*6.);if(r<.03)c.rgb=mix(c.rgb,vec3(1.,.93,.5),.7);else if(r<.08)c.rgb=mix(c.rgb,vec3(1.,.7,.2),.35);}
/* 9: the tops of clouds, drifting (they run out into the haze at the far edge of the scene, below) */
if(K>8.5&&now>0.){vec2 g=floor(W.xy/3.)*3.,h=vec2(g.x+now*6.,g.y*1.35)*.52;float n=N(h/86.)*.6+N((h+now*2.)/33.)*.28+N(h/13.)*.12,e=N((h+vec2(-7.,-9.))/86.)*.6+N((h+now*2.+vec2(-7.,-9.))/33.)*.28+N((h+vec2(-7.,-9.))/13.)*.12;float t=floor(clamp(n*.75+(n-e)*2.6+.18,0.,1.)*7.)/7.;c.rgb=mix(c.rgb,mix(vec3(.60,.74,.90),vec3(1.),t),.86);}
if(cloud>0.&&K<7.5){vec2 g=floor(W.xy)*vec2(1.,1.35)+vec2(now*11.,now*4.);float n=N(g/210.)*.62+N(g/90.)*.28+N(g/38.)*.10;c.rgb*=1.-cloud*smoothstep(.53,.62,n);}
c.rgb*=L;c.rgb=mix(c.rgb,tint.rgb,tint.a);c.rgb=mix(c.rgb,haze.rgb,clamp((F-1.25)*.34,0.,haze.a));if(K>8.5)c.rgb=mix(c.rgb,haze.rgb,floor((1.-smoothstep(-84.,60.,W.y+N(W.xy/40.)*40.-20.))*8.+.5)/8.);c.a*=al;if(part>1.5)c.a*=mix(1.,${SEE_K},hf);o=c;}`;

/** A cell of the frame's canvas: where it lies there, and the world it stands for. */
export interface Cell { sx: number; sy: number; w: number; h: number }
export interface Stand { c: Cell; /** in water: how many of its picture's lowest rows are under the face of it (hd.ts draws those through the water, with a ring round the body) */ wet?: number; /** half the ring's width */ ring?: number; /** it moves: the ring is livelier */ stir?: boolean; x: number; /** its foot line on the ground, the ground there, how far its picture's lowest row hangs over it */ y: number; z: number; up: number; add?: boolean; me?: boolean; /** drawn this much smaller (or bigger) about the middle of its foot line */ k?: number }
type Paint = (g: CanvasRenderingContext2D) => void;

export const SHEET = 1024;
export class Scene3 {
  protected gl: WebGL2RenderingContext;
  protected prog: WebGLProgram;
  protected loc: Record<string, WebGLUniformLocation | null> = {};
  protected vaoS: WebGLVertexArrayObject; protected vaoD: WebGLVertexArrayObject;
  protected bufS: WebGLBuffer; protected bufD: WebGLBuffer; protected bufI: WebGLBuffer; protected quadsI = 0;
  protected texS: WebGLTexture; protected texD: WebGLTexture; protected texG: WebGLTexture;
  protected sheet = document.createElement('canvas'); protected sg: CanvasRenderingContext2D;
  protected groundCv = document.createElement('canvas'); protected gg: CanvasRenderingContext2D;
  protected cur: SceneData | null = null;
  protected row = { x: 0, y: 0, h: 0 };
  protected stands: Stand[] = []; protected blobs: [number, number, number, number, number][] = [];
  protected placed: { d: SceneData; x: number; y: number; z: number; flip?: boolean }[] = []; protected builds = new Map<SceneData, { vao: WebGLVertexArrayObject; tex: WebGLTexture }>();
  /** how far outside the picture a building is still drawn */ protected reach = 16;
  protected groundUsed = false; protected gbox = { x: 0, y: 0, w: 0, h: 0 };
  protected cam = { x: 0, y: 0, z: 0 }; protected camZ: number | null = null;
  protected dist = 1; protected focal = 1; protected zoom = 1; protected cw = 1; protected ch = 1;
  /** a door in motion: how far open (0-1) */
  door: { d: SceneDoor; k: number } | null = null;
  lost = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) throw new Error('no webgl2');
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) ?? 'shader'); return o; };
    const p = this.prog = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    ['a', 't', 'l', 'h'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p); gl.useProgram(p);
    for (const n of ['q', 'c', 'k', 's', 'z', 'cut', 'al', 'tint', 'haze', 'now', 'me', 'cloud', 'off', 'mir', 'see', 'seeR', 'part']) this.loc[n] = gl.getUniformLocation(p, n);
    this.bufS = gl.createBuffer()!; this.bufD = gl.createBuffer()!; this.bufI = gl.createBuffer()!;
    this.vaoS = this.packed(this.bufS);
    this.vaoD = this.vao(this.bufD, 36, [[0, 3, 0], [1, 2, 12], [2, 2, 20], [3, 2, 28]], () => gl.FLOAT);
    this.texS = this.tex(); this.texD = this.tex(); this.texG = this.tex();
    this.sheet.width = SHEET; this.sheet.height = 256; this.sg = this.sheet.getContext('2d')!; this.gg = this.groundCv.getContext('2d')!;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.DEPTH_TEST);
    this.room(2000);
  }
  protected vao(b: WebGLBuffer, st: number, at: [number, number, number][], type: (i: number) => number) {
    const gl = this.gl, v = gl.createVertexArray()!;
    gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    at.forEach(([, n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type(i), false, st, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufI);
    return v;
  }
  /** the vertices of a scene file (16 bytes each) */
  protected packed(b: WebGLBuffer) { const gl = this.gl; return this.vao(b, 16, [[0, 3, 0], [1, 2, 6], [2, 2, 10], [3, 2, 12]], i => (i === 1 ? gl.UNSIGNED_SHORT : i === 2 ? gl.UNSIGNED_BYTE : gl.SHORT)); }
  /** A building's own files, uploaded once. */
  protected built(d: SceneData) {
    let b = this.builds.get(d);
    if (!b) {
      const gl = this.gl, buf = gl.createBuffer()!, vao = this.packed(buf), tex = this.tex();
      gl.bufferData(gl.ARRAY_BUFFER, d.verts, gl.STATIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d.img);
      this.room(d.head.n);
      this.builds.set(d, b = { vao, tex });
    }
    return b;
  }
  /** The buildings put down this frame, drawn as the solids they are (they hide and are hidden like the scene's own). */
  protected drawBuilt() {
    const gl = this.gl;
    for (const p of this.placed) { const b = this.built(p.d); this.use(b.tex, p.d.head.aw, p.d.head.ah, b.vao, 1 / 8); gl.uniform3f(this.loc.off!, p.x, p.y, p.z); gl.uniform1f(this.loc.mir!, p.flip ? (p.d.head.lot?.[0] ?? 1) * T : 0); this.tri(p.d.head.n, 0); }
    gl.uniform3f(this.loc.off!, 0, 0, 0); gl.uniform1f(this.loc.mir!, 0);
  }
  protected tex() {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    return t;
  }
  protected room(n: number) {
    if (n <= this.quadsI) return;
    const I = new Uint32Array(n * 6), gl = this.gl;
    for (let i = 0; i < n; i++) I.set([0, 1, 2, 0, 2, 3].map(v => v + i * 4), i * 6);
    gl.bindVertexArray(this.vaoS); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    this.quadsI = n;
  }
  /** The scene to draw from now on (its files uploaded once). */
  show(s: SceneData) {
    if (s === this.cur) return;
    const gl = this.gl;
    this.cur = s; this.camZ = null; this.door = null;
    gl.bindTexture(gl.TEXTURE_2D, this.texS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.img);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufS); gl.bufferData(gl.ARRAY_BUFFER, s.verts, gl.STATIC_DRAW);
    this.room(s.head.n);
  }
  get scene() { return this.cur; }
  /** The ground's height (px) at a point. */
  zAt(X: number, Y: number): number {
    const s = this.cur; if (!s) return 0;
    const h = s.head, a = Math.max(0, Math.min(h.gw - 1, Math.floor(X / T) - h.gx)), y = Y / T - h.gy, b = Math.max(0, Math.min(h.gh - 1, Math.floor(y))), i = (b * h.gw + a) * 2, n = s.z[i]! / 8, m = s.z[i + 1]! / 8;
    return n + (m - n) * Math.max(0, Math.min(1, y - b));
  }
  /** World to the 2D canvas's own units (css px / zoom from its top left). */
  project(X: number, Y: number, Z: number): { x: number; y: number } {
    const x = X - this.cam.x, y = Y - this.cam.y, z = (Z - this.cam.z) / COS, d = this.dist + (-y * COS - z * SIN), k = this.focal / d;
    return { x: this.cw / 2 / this.zoom + x * k / this.zoom, y: this.ch / 2 / this.zoom - (-y * SIN + z * COS) * k / this.zoom };
  }
  /** How large things are drawn at a point, against the middle of the view. */
  scaleAt(Y: number, Z: number) { return this.dist / (this.dist + (-(Y - this.cam.y) * COS - (Z - this.cam.z) / COS * SIN)); }
  /** The ground under a point of the canvas (css px from its top left). */
  pick(px: number, py: number): { X: number; Y: number } {
    const u = (px - this.cw / 2) / this.focal, v = -(py - this.ch / 2) / this.focal;
    let X = 0, Y = 0, z = 0;
    for (let i = 0; i < 6; i++) {   // the ground's height there, closing in
      // eye at distance `dist` looking down: up = -y*SIN + z*COS, d = dist - y*COS - z*SIN, up = v*d
      const Q = z / COS, y = (v * (this.dist - Q * SIN) - Q * COS) / (v * COS - SIN), d = this.dist - y * COS - Q * SIN;
      X = this.cam.x + u * d; Y = this.cam.y + y; z = this.zAt(X, Y) - this.cam.z;
    }
    return { X, Y };
  }
  /** The point at height Z (px) a point of the canvas looks at, whatever lies there. */
  pickAt(px: number, py: number, Z: number): { X: number; Y: number } {
    const u = (px - this.cw / 2) / this.focal, v = -(py - this.ch / 2) / this.focal, Q = (Z - this.cam.z) / COS, y = (v * (this.dist - Q * SIN) - Q * COS) / (v * COS - SIN);
    return { X: this.cam.x + u * (this.dist - y * COS - Q * SIN), Y: this.cam.y + y };
  }
  /** Start a frame: the camera looks at (X, Y) as near as the scene's edges let it. far = the eye stands that far off instead (px; a window that shows a whole map: its rows hardly
   *  narrow with distance). */
  begin(X: number, Y: number, zoom: number, dpr: number, cw: number, ch: number, snap: boolean, far?: number, ground?: number) {
    const s = this.cur!, [x0, y0, x1, y1] = s.head.view;
    const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.cw = cw; this.ch = ch; this.zoom = zoom;
    if (far) { this.dist = far; this.focal = far * zoom; } else { this.focal = ch / 2 / Math.tan(FOV / 2); this.dist = this.focal / zoom; }
    const hw = cw / 2 / zoom, hh = ch / 2 / zoom / SIN;
    const fit = (v: number, a: number, b: number, h: number) => (b - a <= h * 2 ? (a + b) / 2 : Math.max(a + h, Math.min(b - h, v)));
    this.cam.x = fit(X, x0, x1, hw); this.cam.y = fit(Y, y0, y1, hh);
    const z = (ground ?? this.zAt(X, Y)) + 6;   // ground = under a bridge: the height one walks at, not the deck's
    this.camZ = this.camZ === null || snap ? z : this.camZ + (z - this.camZ) * 0.12;
    this.cam.z = this.camZ;
    this.stands.length = 0; this.blobs.length = 0; this.placed.length = 0; this.row = { x: 0, y: 0, h: 0 }; this.groundUsed = false;
    this.sg.setTransform(1, 0, 0, 1, 0, 0); this.sg.clearRect(0, 0, SHEET, this.sheet.height); this.sg.imageSmoothingEnabled = false;
    // the ground seen (whole tiles)
    // (a corner may land on a wall's top, whose ground lies far south of the floor seen beside it: so the edges are
    // asked at several points, on the ground as it is and on the level the camera stands on, and the widest box is taken)
    const level = (px: number, py: number) => { const u = (px - cw / 2) / this.focal, v = -(py - ch / 2) / this.focal, y = v * this.dist / (v * COS - SIN); return { X: this.cam.x + u * (this.dist - y * COS), Y: this.cam.y + y }; };
    const at = [0, 0.25, 0.5, 0.75, 1].flatMap(k => [this.pick(cw * k, 0), this.pick(cw * k, ch), level(cw * k, 0), level(cw * k, ch)]);
    const gx = Math.floor(Math.min(...at.map(q => q.X)) / T) * T - T, gy = Math.floor(Math.min(...at.map(q => q.Y)) / T) * T - T, B = T * 4;
    this.gbox = { x: gx, y: gy, w: Math.ceil((Math.max(...at.map(q => q.X)) - gx + T) / B) * B, h: Math.ceil((Math.max(...at.map(q => q.Y)) - gy + T) / B) * B };
  }
  /** What the camera sees of the ground, px (for culling). */
  get seen() { return this.gbox; }
  protected cell(w: number, h: number): Cell | null {
    const r = this.row; w = Math.ceil(w); h = Math.ceil(h);
    if (r.x + w + 2 > SHEET) { r.x = 0; r.y += r.h; r.h = 0; }
    if (r.y + h + 2 > this.sheet.height) {
      if (this.sheet.height >= 2048 || w + 2 > SHEET) return null;
      const old = document.createElement('canvas'); old.width = SHEET; old.height = this.sheet.height; old.getContext('2d')!.drawImage(this.sheet, 0, 0);
      this.sheet.height *= 2; this.sg.drawImage(old, 0, 0); this.sg.imageSmoothingEnabled = false;
    }
    const c = { sx: r.x + 1, sy: r.y + 1, w, h }; r.x += w + 2; r.h = Math.max(r.h, h + 2);
    return c;
  }
  /** Something standing: `box` = x, y, w, h where the old flat town would have drawn it, `foot` = its foot line there (px);
   *  paint draws it with those same coordinates. back = px behind (< 0) or before its foot line, lift = px above the ground. */
  stand(box: [number, number, number, number], foot: number, paint: Paint, o: { lift?: number; add?: boolean; me?: boolean; dy?: number; k?: number; wet?: { ring: number; stir?: boolean } } = {}) {
    const [x, y, w, h] = box, g = this.sg;
    if (x + w < this.gbox.x || x > this.gbox.x + this.gbox.w || foot < this.gbox.y - 16 || foot - h > this.gbox.y + this.gbox.h + 60 + (o.lift ?? 0) * 1.5) return;
    const c = this.cell(w, h);
    if (!c) return;
    g.save(); g.beginPath(); g.rect(c.sx, c.sy, c.w, c.h); g.clip(); g.translate(c.sx - x, c.sy - y); paint(g); g.restore();
    // a picture that goes on below its foot line stands that much nearer to us instead of sinking into the ground
    const low = Math.max(0, y + h - foot), at = foot + (o.dy ?? 0);
    this.stands.push({ c, x, y: at - 3 + low / SIN, z: this.zAt(x + w / 2, at - 4), up: Math.max(0, foot - y - h) + (o.lift ?? 0), add: o.add, me: o.me, k: o.k, ...(o.wet && low > 0 ? { wet: Math.min(c.h - 2, Math.round(low)), ring: o.wet.ring, stir: o.wet.stir } : {}) });
  }
  /** A building of its own drawing (a prefab scene) with its footprint's south-west corner at (x, y) on the ground, for this frame. */
  place(d: SceneData, x: number, y: number, flip = false) {
    const [w, h] = d.head.lot ?? [1, 1], b = this.gbox;
    const r = this.reach; if (x + w * T + r < b.x || x - r > b.x + b.w || y < b.y - r || y - h * T > b.y + b.h + 120) return false;
    this.placed.push({ d, x, y, z: this.zAt(x + w * T / 2, y - 4), flip });
    return true;
  }
  /** A crop (its picture's name) with its foot at (x, y), and dug soil by tile (y * 4096 + x): true = drawn as bodies of their own (the HD look, hd.ts); false = the caller draws their pictures. */
  plant(_name: string, _x: number, _y: number, _flip = false): boolean { return false; }
  dig(_at: Map<number, 'dry' | 'wet'>): boolean { return false; }
  /** The scene's lamps and what rises from it, with those of the buildings put down this frame. */
  get lights(): number[][] { const a = this.cur?.head.lights ?? []; return this.placed.length ? [...a, ...this.placed.flatMap(p => (p.d.head.lights ?? []).map(([x, y, z, ...r]) => [(p.flip ? (p.d.head.lot?.[0] ?? 1) * T - x! : x!) + p.x, y! + p.y, z! + p.z, ...r]))] : a; }
  get fx(): (string | number)[][] { const a = this.cur?.head.fx ?? []; return this.placed.length ? [...a, ...this.placed.flatMap(p => (p.d.head.fx ?? []).map(([k, x, y, z, ...r]) => [k!, (p.flip ? (p.d.head.lot?.[0] ?? 1) * T - (x as number) : x as number) + p.x, (y as number) + p.y, (z as number) + p.z, ...r]))] : a; }
  /** The soft shadow under someone whose tile's left top is (x, y). */
  blob(x: number, y: number, rx = 10, ry = 4) { this.blobs.push([x + 8, y + 13, rx, ry, this.zAt(x + 8, y + 12)]); }
  /** Marks on the ground, painted with the map's own px. */
  ground(paint: Paint) {
    const b = this.gbox, g = this.gg;
    if (!this.groundUsed) {
      this.groundUsed = true;
      if (this.groundCv.width !== b.w || this.groundCv.height !== b.h) { this.groundCv.width = b.w; this.groundCv.height = b.h; } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, b.w, b.h); }
      g.imageSmoothingEnabled = false;
    }
    g.save(); g.setTransform(1, 0, 0, 1, -b.x, -b.y); paint(g); g.restore();
  }
  protected uniforms() {
    const gl = this.gl, L = this.loc;
    gl.uniform3f(L.c!, this.cam.x, this.cam.y, this.cam.z); gl.uniform4f(L.k!, SIN, COS, this.dist, this.focal); gl.uniform2f(L.s!, this.cw / 2, this.ch / 2);
  }
  protected solid() { const gl = this.gl, L = this.loc; gl.uniform1f(L.cut!, 1); gl.uniform1f(L.al!, 1); gl.uniform4f(L.tint!, 0, 0, 0, 0); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
  protected veil(add = false) { const gl = this.gl; gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(this.loc.cut!, 0); }
  protected tri(n: number, o: number) { if (n > 0) this.gl.drawElements(this.gl.TRIANGLES, n * 6, this.gl.UNSIGNED_INT, o * 24); }
  protected use(tex: WebGLTexture, w: number, h: number, vao: WebGLVertexArrayObject, q: number) { const gl = this.gl; gl.bindVertexArray(vao); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform2f(this.loc.z!, w, h); gl.uniform1f(this.loc.q!, q); }
  // ---- seeing through what hides you: how far it has come (0-1), and the graphics card's own answer whether your upper body is covered
  protected veilK = 0; private veilOn = false; private veilAt = 0; private veilOff = 0; private q: WebGLQuery | null = null; private qWait = false;
  /** Your upper body as a quad of its own (put into the frame's list by the caller): what is asked about. */
  protected chest(q: Stand): { P: number[][]; U: number[]; f: [number, number] } {
    const { sx, sy, w, h } = q.c, b0 = q.z + q.up, m = w / 2, a = 4, z0 = 9, z1 = 20, v = (z: number) => sy + h - (z - q.up), x = q.x + m;
    return { P: [[x - a, q.y, b0 - q.up + z1], [x + a, q.y, b0 - q.up + z1], [x + a, q.y, b0 - q.up + z0], [x - a, q.y, b0 - q.up + z0]], U: [sx + m - a, v(z1), sx + m + a, v(z1), sx + m + a, v(z0), sx + m - a, v(z0)], f: [x, q.z] };
  }
  /** Where the hole is this frame: the uniforms `see` and `seeR` (null = nothing to see through). */
  protected seeing(on: boolean, me: Stand | undefined): { see: [number, number, number, number]; r: [number, number, number] } | null {
    const gl = this.gl, t = performance.now(), dt = Math.min(100, t - this.veilAt); this.veilAt = t;
    if (this.q && this.qWait && gl.getQueryParameter(this.q, gl.QUERY_RESULT_AVAILABLE)) { this.qWait = false; if (gl.getQueryParameter(this.q, gl.QUERY_RESULT)) { this.veilOn = true; this.veilOff = t; } else if (t - this.veilOff > 160) this.veilOn = false; }
    const want = on && me && this.veilOn ? 1 : 0;
    this.veilK = want > this.veilK ? Math.min(1, this.veilK + dt / 170) : Math.max(0, this.veilK - dt / 260);
    if (!me || this.veilK <= 0.01) return null;
    const x = me.x + me.c.w / 2, p = this.project(x, me.y, me.z + Math.min(0, me.up) + 11), dpr = this.canvas.width / this.cw, y = me.y - this.cam.y, d = this.dist + (-y * COS - (me.z - this.cam.z) / COS * SIN), k = this.focal / d * dpr;
    return { see: [p.x * this.zoom * dpr, this.canvas.height - p.y * this.zoom * dpr, 0, this.veilK * this.veilK * (3 - 2 * this.veilK)], r: [25 * k, 27 * k, (d - 1.2) / this.dist] };
  }
  /** Ask whether the quad `at` (chest) is covered by what has been drawn: only the depth is looked at. */
  protected askHidden(at: number) {
    const gl = this.gl; if (this.qWait) return;
    this.q ??= gl.createQuery();
    if (!this.q) return;
    gl.colorMask(false, false, false, false); gl.depthMask(false); gl.depthFunc(gl.GREATER); gl.beginQuery(gl.ANY_SAMPLES_PASSED, this.q); this.tri(1, at); gl.endQuery(gl.ANY_SAMPLES_PASSED); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); this.qWait = true;
  }
  /** The box of the screen the hole lies in (nothing else is drawn in part 2). */
  protected scissor(s: { see: number[]; r: number[] }) { const gl = this.gl; gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(s.see[0]! - s.r[0]!), Math.floor(s.see[1]! - s.r[1]! / 2), Math.ceil(s.r[0]! * 2) + 2, Math.ceil(s.r[1]! * 1.5) + 2); }
  /** Draw the frame. ghost = what hides you may be seen through; water = it moves. */
  end(o: { ghost: boolean; water: boolean; /** how dark a cloud's shadow is (0 = none) */ cloud?: number; /** who bends the grass (feet) */ me?: { x: number; y: number } }) {
    const gl = this.gl, s = this.cur; if (!s || this.lost) return;
    const h = s.head, L = this.loc;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.depthMask(true); gl.clearColor(h.sky[0] / 255, h.sky[1] / 255, h.sky[2] / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog); this.uniforms(); gl.uniform3f(L.off!, 0, 0, 0);
    const z = h.haze ?? [153, 189, 199, 0.42]; gl.uniform4f(L.haze!, z[0] / 255, z[1] / 255, z[2] / 255, z[3]); gl.uniform1f(L.now!, o.water ? performance.now() / 1000 % 4000 + 1 : 0); gl.uniform1f(L.cloud!, o.water ? o.cloud ?? 0 : 0); gl.uniform4f(L.me!, o.me?.x ?? 0, o.me?.y ?? 0, o.me ? 1 : 0, 0);
    // the moving things' quads: ground marks, door, shadows, you, the others, glows
    const v: number[] = [], put = (P: number[][], U: number[], l: number, k: number, f = [0, 0]) => { for (let i = 0; i < 4; i++) v.push(P[i]![0]!, P[i]![1]!, P[i]![2]!, U[i * 2]!, U[i * 2 + 1]!, l, k, f[0]!, f[1]!); };
    const count = () => v.length / 36, uv = (a: number, b: number, w: number, hh: number) => [a, b, a + w, b, a + w, b + hh, a, b + hh];
    if (this.groundUsed) {
      const b = this.gbox, i = (x: number, y: number) => { const a = Math.max(0, Math.min(h.gw - 1, x / T - h.gx)), c = Math.max(0, Math.min(h.gh - 1, y / T - h.gy)); return (c * h.gw + a) * 2; };
      for (let y = b.y; y < b.y + b.h; y += T) for (let x = b.x, x0 = x; x < b.x + b.w; x += T) {
        const p = i(x, y), q = i(x + T, y);
        if (x + T < b.x + b.w && s.z[p] === s.z[q] && s.z[p + 1] === s.z[q + 1]) continue;
        const a = s.z[p]! / 8 + 0.3, c = s.z[p + 1]! / 8 + 0.3, x1 = x + T;
        put([[x0, y, a], [x1, y, a], [x1, y + T, c], [x0, y + T, c]], uv(x0 - b.x, y - b.y, x1 - x0, T), 128, 0); x0 = x1;
      }
    }
    const nG = count();
    const bl = this.cell(24, 12);
    if (bl) {
      const g = this.sg; g.fillStyle = 'rgba(10,16,30,.34)';
      for (let y = 0; y < 8; y++) { const w = Math.round(10 * Math.sqrt(1 - ((y - 3.5) / 4) ** 2)); g.fillRect(bl.sx + 10 - w, bl.sy + y, w * 2, 1); }
      for (const [x, y, rx, ry] of this.blobs) { const z0 = this.zAt(x, y - ry) + 0.4, z1 = this.zAt(x, y + ry) + 0.4; put([[x - rx, y - ry, z0], [x + rx, y - ry, z0], [x + rx, y + ry, z1], [x - rx, y + ry, z1]], uv(bl.sx, bl.sy, 20, 8), 128, 0); }
    }
    const nB = count() - nG;
    const card = (q: Stand) => { const { sx, sy, w, h: hh } = q.c, k = q.k ?? 1, b0 = q.z + q.up * k, x0 = q.x + w * (1 - k) / 2, x1 = x0 + w * k; put([[x0, q.y, b0 + hh * k], [x1, q.y, b0 + hh * k], [x1, q.y, b0], [x0, q.y, b0]], uv(sx, sy, w, hh), 128, 1, [q.x + w / 2, q.z]); };
    const mine = this.stands.filter(q => q.me && !q.add), rest = this.stands.filter(q => !q.me && !q.add), glow = this.stands.filter(q => q.add);
    mine.forEach(card); rest.forEach(card); glow.forEach(card);
    const nS = count() + 1, chest = mine[0] ? this.chest(mine[0]) : null;
    if (chest) put(chest.P, chest.U, 128, 1, chest.f); else put([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], uv(0, 0, 0, 0), 128, 1);
    gl.bindTexture(gl.TEXTURE_2D, this.texD); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sheet);
    if (this.groundUsed) { gl.bindTexture(gl.TEXTURE_2D, this.texG); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.groundCv); }
    // a door on its way: the dark inside, and its leaves (from the atlas) drawn over it
    let nD = 0;
    if (this.door) {
      const { d, k } = this.door, y = d.Y + 0.35;
      const leaf = (x: number, w: number, u: number, uw: number, l: number) => { if (w > 0.4) { put([[x, y + 0.2, d.Z + d.h], [x + w, y + 0.2, d.Z + d.h], [x + w, y + 0.2, d.Z], [x, y + 0.2, d.Z]], uv(d.u + u, d.v, uw, d.h), l, 0); nD++; } };
      put([[d.X, y, d.Z + d.h], [d.X + d.w, y, d.Z + d.h], [d.X + d.w, y, d.Z], [d.X, y, d.Z]], uv(d.u, d.v, d.w, d.h), 13, 0); nD++;
      if (d.two) { const m = d.w / 2, w = m * (1 - k * 0.86); leaf(d.X, w, m - w, w, 128); leaf(d.X + d.w - w, w, m, w, 128); } else { const w = d.w * (1 - k * 0.78); leaf(d.X, w, 0, d.w, 128 - k * 38); }
    }
    gl.bindVertexArray(this.vaoD); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufD); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); this.room(Math.max(this.quadsI, count()));
    const stat = () => this.use(this.texS, h.aw, h.ah, this.vaoS, 1 / 8), dyn = () => this.use(this.texD, SHEET, this.sheet.height, this.vaoD, 1);
    const see = this.seeing(o.ghost, mine[0]), part = (n: number) => gl.uniform1f(L.part!, n), all = () => { stat(); this.tri(h.n, 0); if (this.placed.length) this.drawBuilt(); };
    if (see) { gl.uniform4f(L.see!, ...see.see); gl.uniform3f(L.seeR!, ...see.r); part(1); } else part(0);
    this.solid(); all();                                                          // the place, and what is built on it
    part(0);
    if (nD) { this.use(this.texS, h.aw, h.ah, this.vaoD, 1); this.tri(nD, nS); }
    if (nG) { this.use(this.texG, this.groundCv.width, this.groundCv.height, this.vaoD, 1); this.veil(); this.tri(nG, 0); }
    dyn(); this.veil(); this.tri(nB, nG);
    this.solid(); this.tri(mine.length, nG + nB);
    if (see) {
      this.tri(rest.length, nG + nB + mine.length);                               // whoever else stands behind it, too
      // what hides you: its depth first (so only its nearest face is seen), then itself, half there
      part(2); this.scissor(see); gl.colorMask(false, false, false, false); all(); gl.colorMask(true, true, true, true);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); all(); gl.disable(gl.SCISSOR_TEST); part(0);
    }
    dyn(); this.solid(); if (chest) this.askHidden(nS - 1);
    this.tri(rest.length, nG + nB + mine.length);
    if (glow.length) { dyn(); this.veil(true); this.tri(glow.length, nG + nB + mine.length + rest.length); }
    gl.depthMask(true);
  }
  /** The whole scene, small, for the big map: drawn once into a picture of w x h px (world box `b`), seen with the same tilt. */
  overview(b: [number, number, number, number], w: number, h: number, built: { d: SceneData; x: number; y: number }[] = []): HTMLCanvasElement {
    const keep = { cam: { ...this.cam }, d: this.dist, f: this.focal, z: this.zoom, cw: this.cw, ch: this.ch }, cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const s = this.cur!, H = s.head, gl = this.gl, sc = w / (b[2] - b[0]);
    this.canvas.width = w; this.canvas.height = h; this.cw = w; this.ch = h; this.zoom = sc; this.dist = 3000; this.focal = 3000 * sc; this.cam = { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, z: 0 };
    gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clearColor(H.sky[0] / 255, H.sky[1] / 255, H.sky[2] / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog); this.uniforms(); gl.uniform4f(this.loc.haze!, 0, 0, 0, 0); gl.uniform1f(this.loc.now!, 0);
    gl.uniform3f(this.loc.off!, 0, 0, 0);
    this.solid(); this.use(this.texS, H.aw, H.ah, this.vaoS, 1 / 8); this.tri(H.tall, 0);
    if (built.length) { const was = this.placed; this.placed = built.map(p => ({ ...p, z: this.zAt(p.x + 8, p.y - 4) })); this.drawBuilt(); this.placed = was; }
    this.use(this.texS, H.aw, H.ah, this.vaoS, 1 / 8); this.tri(H.n - H.tall, H.tall);
    cv.getContext('2d')!.drawImage(this.canvas, 0, 0);
    this.cam = keep.cam; this.dist = keep.d; this.focal = keep.f; this.zoom = keep.z; this.cw = keep.cw; this.ch = keep.ch;
    return cv;
  }
  destroy() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
