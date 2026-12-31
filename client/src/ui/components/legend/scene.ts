// The picture of the 전설 보스전 (game/legend/engine.ts), drawn at the game's own pixel size: the place, everybody on it by who stands in front, and pixelfx (vendor/pixelfx) live in
// two frames: one on the ground (what is about to be hit, exactly as the engine measures it; ripples, scorch marks) and one over everybody (beams, bursts, numbers).
import places from '../../../data/legendplaces.json';
import monData from '../../../data/legendmons.json';
import { angleOf, covers, lit, radiusOf, wallAt, wrap, type Ally, type Fight, type Haz, type LEvent } from '../../../game/legend/engine';
import { species } from '../../../game/dex';
import { bits, EL, endLook, frontLook, groundLook, liveLook, runLook, split, TEXF, texOf, thingAir, thingPic, type El } from './looks';
import { followerSprite } from '../../follow';
import { hex, hyp } from './hexc';
import { penOf, type Pen } from '../../scene/pen';
import { modelOf, mon3dOn, monId } from '../../scene/mon3d';
import { FightMons, bossSize, type Beat, type Spots } from '../../scene/monFight';
import { beatOf, left, leaves, riseOf, type Rise } from './outOf';
import { LIST, WARNS, type Patch } from '../../scene/patch';
import { at, bolt, createFrame, createFx, crystal, forks, FX, Lights, mark, wipeFrame, P, painterFor, Particles, PF, RAMP, Rng, sparkle, tileFbm, WHITE, type Frame, type LiveFx, type Painter } from '../../../vendor/pixelfx/index.js';

export { at, hex, P, painterFor, wipeFrame, WHITE, type Painter };
const NOTELL = new Set(['pool', 'body', 'none']);
const ELEMENT: Record<string, string> = { Fire: 'fire', Water: 'water', Grass: 'grass', Electric: 'volt', Ice: 'ice', Psychic: 'psy', Ghost: 'ghost', Dark: 'dark', Dragon: 'dragon', Fairy: 'fairy', Poison: 'poison', Ground: 'ground', Rock: 'rock', Steel: 'steel', Fighting: 'fight', Normal: 'normal', Flying: 'wind', Bug: 'bug' };
const BASE = import.meta.env.BASE_URL, TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const CHECK = typeof location !== 'undefined' && /[?&]e2e\b/.test(location.search) && /[?&]spans\b/.test(location.search);
export type Sheet = [number, Record<string, number[]>];
const MONS = monData as unknown as Record<string, Sheet>;
export interface PlaceInfo { cut: Record<string, number[]>; props: [string, number, number][]; sea: string; air?: string }
const PLACES = places as unknown as Record<string, PlaceInfo>;
export const legendSheet = (form: string): string | null => { if (MONS[form]) return form; const b = species(form); const base = species(b.baseSpecies).id; return MONS[base] ? base : null; };
export const TYPE_RAMP: Record<string, string> = { Fire: 'fire', Water: 'water', Grass: 'leaf', Electric: 'volt', Ice: 'ice', Psychic: 'neon', Ghost: 'shadow', Dark: 'shadow', Dragon: 'arcane', Fairy: 'neon', Poison: 'poison', Ground: 'earth', Rock: 'stone', Steel: 'metal', Fighting: 'ember', Normal: 'bone', Flying: 'cyber', Bug: 'leaf' };
const ramp = (t: string) => RAMP[TYPE_RAMP[t] ?? 'bone']!;
const alpha = (c: number, a: number) => ((c & 0xffffff) | (Math.round(clamp(a) * 255) << 24)) >>> 0;

// ---- pictures
const pics = new Map<string, HTMLImageElement>();
/** pictures asked for that the graphics card hasn't got yet (Scene.draw hands them over one a frame, so none of them comes in the middle of a blow) */
const waiting = new Set<HTMLImageElement>();
export function pic(src: string) { let im = pics.get(src); if (!im) { im = new Image(); im.src = src; pics.set(src, im); waiting.add(im); } return im; }
export const ok = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;

// ---- textures of the ground: 128 px, seamless
const N = 128, noiseMap = new Float32Array(N * N), crackMap = new Float32Array(N * N);
let mapsMade = false;
function makeMaps() {
  if (mapsMade) return; mapsMade = true;
  const r = new Rng(11), pts: number[][] = []; for (let i = 0; i < 34; i++) pts.push([r.next() * N, r.next() * N]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    noiseMap[y * N + x] = tileFbm(x / 16, y / 16, 8, 8, 5, 3);
    let a = 1e9, b = 1e9; for (const p of pts) { let dx = Math.abs(p[0]! - x), dy = Math.abs(p[1]! - y); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const d = hyp(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    crackMap[y * N + x] = b - a;
  }
}
const nz = (x: number, y: number) => noiseMap[((y | 0) & 127) * N + ((x | 0) & 127)]!;
const ck = (x: number, y: number) => crackMap[((y | 0) & 127) * N + ((x | 0) & 127)]!;

// ---- how each attack is shown before it lands: edge, inside, the bright part, the pattern of the ground
export interface Sea { ramp: number[]; hot: number; rim: number; rim2: number; kind: 'lava' | 'sea' | 'dark' | 'cloud' }
const seaOf = (ramp: string[], hot: string, rim: string, rim2: string, kind: Sea['kind'] = 'sea'): Sea => ({ ramp: ramp.map(hex), hot: hex(hot), rim: hex(rim), rim2: hex(rim2), kind });
/** What lies round the ground of a place (legendplaces.json `sea`). */
export const SEAS: Record<string, Sea> = {
  lava: { ramp: RAMP.lava!, hot: hex('#ffd25a'), rim: hex('#5a2416'), rim2: hex('#3a1410'), kind: 'lava' },
  water: { ramp: RAMP.water!, hot: hex('#c4ecff'), rim: hex('#22384c'), rim2: hex('#16283a'), kind: 'sea' },
  dark: seaOf(['#05040f', '#0a0820', '#120f34', '#1b184a', '#2a2566', '#4a3f96', '#8a7cd8'], '#6a5cc0', '#28243f', '#1a1730', 'dark'),
  ice: seaOf(['#0c1c3c', '#143058', '#1c487c', '#2868a4', '#4490c8', '#84c4e8', '#d8f4ff'], '#ffffff', '#4c6c90', '#304a6c'),
  sky: seaOf(['#3a6cb4', '#4a80c8', '#5c94d8', '#74a8e4', '#94c0f0', '#c4e0fc', '#ffffff'], '#ffffff', '#8c8478', '#5c5650', 'cloud'),
  night: seaOf(['#0a1030', '#101840', '#182454', '#20306c', '#304488', '#5468b0', '#a0b4e8'], '#a0b4e8', '#3c4058', '#262a40', 'cloud'),
  dusk: seaOf(['#4a2050', '#6c2c60', '#983c64', '#c85860', '#f08460', '#ffb87c', '#ffe8b8'], '#ffe8b8', '#6c4a48', '#482c38', 'cloud'),
  forest: seaOf(['#08200f', '#0c2c14', '#123a1a', '#1a4a20', '#245c28', '#3a7a34', '#68a848'], '#68a848', '#4a3420', '#2e2014', 'dark'),
  swamp: seaOf(['#1a1a10', '#262a14', '#36401a', '#4a5820', '#66742c', '#92a040', '#ccd870'], '#ccd870', '#443826', '#2c2418'),
  poison: seaOf(['#1a0a24', '#2c103c', '#461a5c', '#682880', '#9440a8', '#c870d4', '#f4b8f8'], '#f4b8f8', '#3c2844', '#261830'),
  sand: seaOf(['#7a5830', '#94703e', '#ac864c', '#c49e60', '#d8b678', '#ecd098', '#fff0c8'], '#fff0c8', '#7c5c3c', '#584028', 'dark'),
  void: seaOf(['#030208', '#08040f', '#10081c', '#1c0c2e', '#301448', '#5c2478', '#b050c8'], '#b050c8', '#2a1c38', '#180f22', 'dark'),
  space: seaOf(['#020410', '#050a20', '#0a1234', '#101c4c', '#1c2c70', '#4058b0', '#b8ccff'], '#8ca4f0', '#343850', '#20243a', 'dark'),
  blood: seaOf(['#14040a', '#240810', '#3a0c18', '#5a1420', '#861c28', '#c03438', '#ff8070'], '#ff8070', '#3c1c20', '#241014'),
  gold: seaOf(['#4a3010', '#6c4818', '#946820', '#c08c2c', '#e4b444', '#ffdc78', '#fffbe0'], '#fffbe0', '#8c7850', '#605034', 'cloud'),
  volt: seaOf(['#0a0c20', '#141830', '#202648', '#303a64', '#4c5480', '#e8a218', '#fff08a'], '#ffd23c', '#30344c', '#1e2134'),
  mist: seaOf(['#5c4c7c', '#7060a0', '#8878bc', '#a898d4', '#c8bce8', '#e8e0fa', '#ffffff'], '#ffffff', '#64587c', '#443c58', 'cloud'),
  pink: seaOf(['#5c2448', '#803460', '#a84c7c', '#cc6c9c', '#e894bc', '#fcc4dc', '#ffffff'], '#ffffff', '#6c4458', '#4a2c3c', 'cloud'),
  aqua: seaOf(['#04282c', '#083c40', '#0c5458', '#127474', '#20a098', '#64dcc8', '#d8fff4'], '#d8fff4', '#28484c', '#183034'),
  steel: seaOf(['#0c1018', '#141a26', '#1e2838', '#2c384c', '#445468', '#70849c', '#c4d4e4'], '#c4d4e4', '#3c4858', '#262e3c', 'dark'),
  ash: seaOf(['#1c181c', '#2a2428', '#3a3236', '#4c4246', '#64585a', '#8c7c78', '#c8b8ac'], '#c8b8ac', '#40363a', '#2a2226', 'dark'),
};
interface Tell { edge: number; fill: number; hot: number; tex: El['tex'] }
const T = (edge: string, fill: string, hot: string, tex: Tell['tex']): Tell => ({ edge: hex(edge), fill: hex(fill), hot: hex(hot), tex });
const EARTH = T('#ffb347', '#d8401a', '#fff0a0', 'crack'), FIRE = T('#ff7a2a', '#c4200f', '#ffd25a', 'crack'), SUN = T('#f4ff9a', '#d8a020', '#ffffff', 'crack');
const SEA = T('#9be8ff', '#1f6fe0', '#ffffff', 'water'), ICE = T('#d8f4ff', '#58b4ec', '#ffffff', 'ice'), VOLT = T('#fff08a', '#e8a218', '#ffffff', 'water'), PSY = T('#ff9af0', '#a02cd8', '#ffffff', 'psy');
const TELL: Record<string, Tell> = { spike: EARTH, blast: FIRE, flamearm: FIRE, slam: EARTH, meteor: FIRE, solar: SUN, spikefield: EARTH, jet: SEA, lane: SEA, icebeam: ICE, whirl: SEA, breach: SEA, bolt: VOLT, cut: PSY, crystal: PSY };

/** an attack's gaps as the graphics card takes them */
export const gapsOf = (h: Haz): [number, number, number][] => (h.gaps ?? []).map(g => [g.p, g.w, 0]);
interface Spike { x: number; y: number; h: number; w: number; lean: number; t: number; life: number; ramp: string[] }
interface Mark { k: 'scorch' | 'ripple' | 'crack' | 'wave'; x: number; y: number; r: number; t: number; life: number; c: number; cv?: HTMLCanvasElement; hot?: boolean }
interface Num { s: string; x: number; y: number; t: number; c: number; big: boolean }
interface Ray { x0: number; y0: number; x1: number; y1: number; t: number; life: number; ramp: number[]; w: number }
interface Ghost { form?: string; anim?: string; a0?: number; face: number; x: number; y: number; t: number; life: number; col?: number }
const STONE = ['#1c0c08', '#3c1c12', '#6a321c', '#9a4c28', '#cc7038', '#f0a050', '#ffe0a0'];

export class Scene {
  /** the size of the place's picture, where it lies and what is known of it (the raids' are half as wide again: components/raid/scene.ts) */ protected W0 = 640; protected H0 = 480; get hw() { return this.W0 / 2; } get hh() { return this.H0 / 2; }
  protected get place(): { dir: string; id: string; info: PlaceInfo | undefined } { const id = this.f.def.sp; return { dir: 'legend', id, info: PLACES[id] }; }
  protected size() { /* before anything is made */ }
  /** how many times its own size the boss is drawn (a raid's small ones: twice) */ protected bossK = 1;
  cam = { x: 0, y: 0 }; ground: Frame; front: Frame; /** what the picture is drawn with */ protected pen: Pen;
  protected liq: HTMLCanvasElement; protected liqI: ImageData; protected liqAt = -1; protected liqJob: { t: number; row: number } | null = null; protected liqX = 0; /* the liquid's picture is the whole place, from (liqX, -this.H0 / 2) */ protected liqMask: Uint8Array | null = null; protected liqRows: Int32Array | null = null; protected liqKey = ''; protected liqVer = 1;
  parts: Particles; dust: Particles; lights = new Lights(); glows = new Lights(); live: { fx: LiveFx; under: boolean }[] = []; spikes: Spike[] = []; marks: Mark[] = []; nums: Num[] = []; rays: Ray[] = []; ghosts: Ghost[] = [];
  shake = 0; flash = 0; flashC = '#fff'; stop = 0; t = 0; r = new Rng(7); protected steps = 0; aim: { x: number; y: number } | null = null; low = false; calm = false;
  /** on a phone: HP at the feet, arrows to what lies outside the smaller picture */ phone = false; /** the corner of the picture the HUD covers: arrows keep out of it */ hud: [number, number] = [0, 0]; /** whom the move being aimed with a finger goes for */ pick: { x: number; y: number } | null = null;
  constructor(protected cv: HTMLCanvasElement, public f: Fight, protected look: 'm' | 'f', readonly w: number, readonly h: number, bare = false) {
    this.size(); makeMaps(); cv.width = w; cv.height = h;
    this.pen = penOf(cv); const fr = () => { const f = createFrame(w, h); if (this.pen.gpu) { f.glows = []; f.patches = []; } return f; }; this.pen.maps(noiseMap, crackMap); const can = (cw: number, ch: number) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
    this.ground = fr(); this.front = fr();
    this.liqX = -this.W0 / 2 - Math.max(0, w - this.W0); this.liq = can(-this.liqX * 2, this.H0); this.liqI = new ImageData(-this.liqX * 2, this.H0);
    this.parts = new Particles({ seed: 3 }); this.dust = new Particles({ seed: 4 });
    if (bare) return; // another game's scene built on this one (components/maze/scene.ts)
    const pl = this.place; pic(`${BASE}${pl.dir}/places/${pl.id}.png`); pic(`${BASE}${pl.dir}/places/${pl.id}_props.png`); for (const s of f.def.forms) pic(`${BASE}legend/mons/${s}.png`); pic(`${BASE}town/chars/hero_${look}.png`);
    for (const a of f.team) { this.monPic(a.form); const m = f.megaForm(a); if (m) this.monPic(m); }
    this.look3(1);
  }
  /** bodies of boxes for the Pokemon (scene/monFight.ts), where there is a graphics card and one wants them; the maze and the tower defense built on this scene keep their sprites */ protected get solid(): boolean { return mon3dOn() && this.pen.gpu; }
  protected mons = new FightMons(); /** about how many px a boss fills */ protected bossTall = 68; private bk = new Map<string, number>();
  protected bodyK(form: string): number { let k = this.bk.get(form); if (!k) { const m = modelOf(monId(form)); if (!m) return 1; this.bk.set(form, (k = bossSize(m, this.bossTall))); } return k; }
  /** where the parts of whoever it is are (px from its feet); null = a sprite */
  partsOf(who: object): Spots | null { return this.solid ? this.mons.spotsOf(who) : null; }
  /** the ups and downs of a floating boss (it is drawn so many px higher) */ protected bob() { return this.f.def.float && this.f.boss.anim !== 'hop' ? Math.round(Math.sin(this.t * 2.6) * 2) - 2 : 0; }
  /** The body an attack comes out of. */
  private bodyOf(h: Haz): { s: Spots; x: number; y: number; face: number } | null {
    if (!this.solid) return null; const b = this.f.boss; for (const c of this.f.clones) if (leaves(h, c.x, c.y, 14)) { const s = this.mons.spotsOf(c); return s && { s, x: c.x, y: c.y + this.bob(), face: Math.atan2(this.f.hero.y - c.y, this.f.hero.x - c.x) }; }
    if (b.gone || b.air > 0.3 || !leaves(h, b.x, b.y, this.f.def.body + 16)) return null; const s = this.mons.spotsOf(b); return s && { s, x: b.x, y: b.y + this.bob(), face: this.look2 ?? b.face };
  }
  /** Where a beam, a breath or a blow along `a` starts; null = where the rules say. */
  out(h: Haz, a: number): Rise | null { const o = this.bodyOf(h); return o && riseOf(o.s, o.x, o.y, o.face, h.x, h.y, a, h.len ?? h.r ?? 200); }
  private rises = new WeakMap<Haz, { x: number; y: number; r: Rise | null }>(); private look2: number | null = null;
  /** How far beside its place on the ground something flying is still drawn: it starts at the mouth, one of a ring to all sides at the body's middle. */
  lift(h: Haz): [number, number] {
    let q = this.rises.get(h); if (!q || h.t < h.tell) { if (q && !q.r) return [0, 0]; const o = this.bodyOf(h), a = Math.atan2(h.vy ?? 0, h.vx ?? 0); let all = false; if (o && Math.cos(a - o.face) > 0.45) for (const z of this.f.haz) if (z.k === 'shot' && Math.abs(z.t - h.t) < 0.03 && Math.cos(Math.atan2(z.vy ?? 0, z.vx ?? 0) - o.face) < 0.2 && hyp(z.x - h.x, z.y - h.y) < 40) { all = true; break; }
      const r = o && riseOf(o.s, o.x, o.y + 7, all ? a + PI : o.face, h.x, h.y, a); if (r) { r.ex += Math.cos(a) * r.u0; r.ey += Math.sin(a) * r.u0; r.u0 = 0; } q = { x: h.x, y: h.y, r }; this.rises.set(h, q); }
    if (!q.r) return [0, 0]; const k = left(q.r, hyp(h.x - q.x, h.y - q.y)); return [q.r.ex * k, q.r.ey * k];
  }
  /** Where a blow lands on the boss: on the side of its body it comes from. */
  protected onBoss(x: number, y: number): [number, number] | null { const b = this.f.boss, s = this.partsOf(b); if (!s) return null; const dx = x - b.x, dy = y - b.y, d = hyp(dx, dy) || 1; return [b.x + s.cx + (dx / d) * s.rx * 0.6, b.y + this.bob() + s.cy + (dy / d) * s.ry * 0.45]; }
  private flights = new WeakMap<object, { ox: number; oy: number; d: number }>();
  /** A move of ours on its way: out of the Pokemon's mouth, onto the boss's body. */
  protected flyAt(o: { x: number; y: number; to: number; w: number }): [number, number] {
    let q = this.flights.get(o); const b = this.f.boss, d = hyp(b.x - o.x, b.y - o.y); if (!q) { const a = this.monAt(o.x, o.y), s = a && this.partsOf(a); q = { ox: s ? a.x + s.mx - o.x : 0, oy: s ? a.y + s.my - o.y + 8 : 0, d: Math.max(1, d) }; this.flights.set(o, q); }
    const k = clamp(1 - d / q.d), e = o.to === 0 && !this.f.clones.length ? this.onBoss(o.x, o.y) : null, u = (1 - k) * (1 - k); return [o.x + q.ox * u + (e ? (e[0] - b.x) * k * k : 0), o.y - 8 + q.oy * u + (e ? (e[1] - b.y + 18) * k * k : 0)];
  }
  /** whose Pokemon stands there */ protected monAt(x: number, y: number): { x: number; y: number } | null { const a = this.f.mon; return hyp(a.x - x, a.y - y) < 40 ? a : null; }
  /** the highest point of somebody of ours at (x, y) */ protected topAt(x: number, y: number, was: number): number { const a = this.monAt(x, y), s = a && this.partsOf(a); return s ? y + Math.min(s.top, -14) - 6 : y - was; }
  /** the middle of the boss's body */ protected mid(was: number): [number, number] { const b = this.f.boss, s = this.partsOf(b); return s ? [b.x + s.cx, b.y + this.bob() + s.cy] : [b.x, b.y - was]; }
  /** the ring or the shell round the boss: middle and how far to the sides and up */ protected ringOf(more: number): [number, number, number, number] { const b = this.f.boss, s = this.partsOf(b), r = this.f.def.body + more; if (!s) return [b.x, b.y - 14 + this.bob(), r, r * 0.86]; const [x, y] = this.mid(14); return [x, y, Math.max(r, s.rx + 12), Math.max(r * 0.8, s.ry + 11)]; }
  protected monPic(form: string) { if (this.solid) modelOf(monId(form)); const s = legendSheet(form); if (s) pic(`${BASE}legend/mons/${s}.png`); }
  fx(k: keyof typeof FX, x: number, y: number, o: Record<string, unknown> = {}, skip = 0, under = false) { if (this.live.length > 9) return; const fx = createFx(FX[k], { x: Math.round(x), y: Math.round(y), seed: Math.floor(this.r.next() * 99), light: 0.8, ...o }); if (skip) fx.update(skip); this.live.push({ fx, under }); }
  protected burst(x: number, y: number, n: number, v: number, cs: number[], kind = P.SPARK, life = 0.5, size = 1) { if (this.low) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = this.r.next() * TAU, s = v * this.r.range(0.4, 1); this.parts.spawn(kind, x, y, Math.cos(a) * s, Math.sin(a) * s * 0.8 - v * 0.25, life * this.r.range(0.6, 1.2), at(cs, this.r.range(0.45, 1)), size); } }
  puff(x: number, y: number, n: number, v: number, c = '#8a6a4c', size = 3) { if (this.low) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = this.r.next() * TAU; this.dust.spawn(P.DUST, x + Math.cos(a) * 3, y + Math.sin(a) * 2, Math.cos(a) * v * this.r.range(0.4, 1), Math.sin(a) * v * 0.7 * this.r.range(0.4, 1), this.r.range(0.4, 0.9), c, size * this.r.range(0.7, 1.3)); } }
  quake(n: number) { if (!this.calm) this.shake = Math.min(9, Math.max(this.shake, n)); }
  /** how far above the place's picture one may look (a raid's giant) */ protected top = 0;
  /** how much of the picture's foot lies under the dock (one can look that much further down) */ foot = 0;
  /** how much of the view is the boss's, across and down */ protected get lean(): [number, number] { return [0.42, 0.5]; }
  protected look3(k: number) {
    const h = this.f.hero, b = this.f.boss, gone = b.gone, [lx, ly] = this.lean, tx = gone ? h.x : h.x * (1 - lx) + b.x * lx, ty = gone ? h.y : h.y * (1 - ly) + (b.y - 34) * ly, m = 70;
    const F = this.foot, cx = clamp(tx, h.x - this.w / 2 + m, h.x + this.w / 2 - m), cy = clamp(ty + F * 0.45, h.y - this.h / 2 + 62 + F, h.y + this.h / 2 - 74 - F * 0.3);
    const x = clamp(cx - this.w / 2, -this.W0 / 2, Math.max(-this.W0 / 2, this.W0 / 2 - this.w)), y = clamp(cy - this.h / 2, -this.H0 / 2 - this.top, Math.max(-this.H0 / 2, this.H0 / 2 + F * 0.85 - this.h));
    this.cam.x += (x - this.cam.x) * k; this.cam.y += (y - this.cam.y) * k;
  }
  /** Where a point of the shown picture (0..1 across, 0..1 down) lies in the place. */
  point(u: number, v: number) { return { x: this.cam.x + u * this.w, y: this.cam.y + v * this.h }; }

  /** HP at the feet (`a` = what shields it). */
  protected feet(p: Painter, hx: number, hy: number, u: number, c: string, a = 0) { const n = 26, x = Math.round(hx - n / 2), y = Math.round(hy + 7), v = clamp(u); p.rect(x - 1, y - 1, n + 2, 5, hex('#140a12')); p.rect(x, y, Math.max(1, Math.round(n * v)), 3, hex(v <= 0.3 ? '#ff5a4a' : c)); if (a > 0) p.rect(x, y, Math.max(1, Math.round(n * Math.min(1, a))), 1, hex('#c8f4ff')); }
  /** An arrow at the picture's edge to something the picture doesn't show. */
  protected toward(p: Painter, cx: number, cy: number, x: number, y: number, c: number) {
    if (x > cx + 4 && x < cx + this.w - 4 && y > cy + 4 && y < cy + this.h - 2) return; const M = 9, box = hex('#140a12'), px = clamp(x, cx + M, cx + this.w - M), py = clamp(y, cy + (px - cx < this.hud[0] ? this.hud[1] : M), cy + this.h - M), a = Math.atan2(y - py, x - px), ax = Math.cos(a), ay = Math.sin(a);
    for (const [grow, col] of [[1, box], [0, c]] as const) for (let i = -grow; i <= 6 + grow; i++) { const t = 4 - ((i + 0.5) / 7) * 4 + grow; for (let j = -t; j <= t; j += 0.5) p.dot(Math.round(px + ax * (i - 3) - ay * j), Math.round(py + ay * (i - 3) + ax * j), col, 1); }
  }

  // ---------------- what the engine tells ----------------
  hear(ev: LEvent[]) {
    const f = this.f, R = this.r;
    for (const e of ev) switch (e.k) {
      case 'live': this.liveHaz(e.h); break;
      case 'end': this.endHaz(e.h); break;
      case 'roll': this.puff(e.x, e.y + 2, 6, 40, f.wet(e.x, e.y) ? '#9bdcff' : '#a08c78', 2.4); break;
      case 'order': if (e.way !== 'touch') { const c = ramp(e.type), a0 = this.monAt(e.x, e.y), s0 = a0 && this.partsOf(a0), mx = e.x + (s0?.mx ?? 0), my = e.y + (s0?.my ?? -8); for (let i = 0; i < 8; i++) { const a = R.next() * TAU; this.parts.spawn(P.MOTE, mx + Math.cos(a) * 16, my + Math.sin(a) * 12, -Math.cos(a) * 34, -Math.sin(a) * 26, 0.42, at(c, 0.8), 1); } this.lights.add(mx, my, 26, at(c, 0.6), 0.4, 0.45); } break;
      case 'hit': this.hitFx(e); break;
      case 'hurt': this.nums.push({ s: `${e.n}`, x: e.x, y: e.y - 26, t: 0, c: hex('#ff5a50'), big: true }); this.burst(e.x, e.y - 10, 12, 95, ramp(e.type)); this.quake(4); this.flash = 0.16; this.flashC = '#ff2a2a'; this.stop = 0.06; break;
      case 'monhurt': this.nums.push({ s: `-${e.n}%`, x: e.x, y: this.topAt(e.x, e.y, 24), t: 0, c: hex('#ffb0a0'), big: false }); this.burst(e.x, e.y - 8, 6, 70, RAMP.bone!); break;
      case 'dodge': this.nums.push({ s: 'DODGE', x: e.x, y: e.y - 30, t: 0, c: hex('#9bf8ff'), big: false }); this.lights.add(e.x, e.y - 8, 40, hex('#78e8ff'), 0.6, 0.35); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; this.parts.spawn(P.STREAK, e.x + Math.cos(a) * 8, e.y - 8 + Math.sin(a) * 8, Math.cos(a) * 60, Math.sin(a) * 60, 0.25, '#c8f8ff', 1); } break;
      case 'guard': this.marks.push({ k: 'wave', x: e.x, y: e.y, r: 26, t: 0, life: 0.4, c: hex('#8ff0ff') }); this.lights.add(e.x, e.y - 6, 34, hex('#58d8ff'), 0.6, 0.4); break;
      case 'swap': { const a = f.team[e.i]!, o = f.team[e.from]!; this.puffBall(o.x, o.y); this.puffBall(a.x, a.y); break; }
      case 'faint': { const a = f.team[e.i]!; this.puffBall(a.x, a.y); break; }
      case 'heal': for (let i = 0; i < 14; i++) this.parts.spawn(P.STAR, e.x + R.range(-10, 10), e.y - R.range(0, 20), R.range(-6, 6), -R.range(20, 45), R.range(0.5, 0.9), at(RAMP.heal!, R.range(0.6, 1)), 1, i * 0.03); this.nums.push({ s: `+${e.n}`, x: e.x, y: e.y - 28, t: 0, c: hex('#7ee88a'), big: false }); break;
      case 'mega': this.fx('manaBurst', e.x, e.y - 10, { palette: e.form ? RAMP.neon!.map(c => c) : RAMP.volt }); this.flash = 0.3; this.flashC = e.form ? '#ffd2f6' : '#fff0b0'; this.stop = 0.12; this.quake(3); break;
      case 'phase': this.stop = 0.16; this.flash = 0.45; this.flashC = '#fff'; this.quake(8); this.roar(f.boss.x, f.boss.y); this.fx('plasma', ...this.mid(22), { palette: this.themeRamp() }); break;
      case 'expose': this.quake(5); for (let i = 0; i < 10; i++) this.parts.spawn(P.STAR, f.boss.x + R.range(-18, 18), f.boss.y + (this.partsOf(f.boss)?.top ?? -46) + R.range(0, 26), R.range(-20, 20), -R.range(10, 30), 0.8, '#fff08a', 1); break;
      case 'blink': this.blinkFx(e.x, e.y, true); this.blinkFx(e.x2, e.y2, false); break;
      case 'pop': this.fx('manaBurst', e.x, e.y - 14, { palette: RAMP.neon }); this.burst(e.x, e.y - 14, 16, 120, RAMP.neon!); if (e.real) { this.stop = 0.1; this.quake(5); } break;
      case 'boom': this.boom(e.look, e.x, e.y); break;
      case 'crack': { const L = split(e.look)?.[1] ?? this.el; bits(this, L, e.x, e.y - 14, e.broke ? 26 : 6, e.broke ? 150 : 80, 0.5); if (e.broke) { this.fx('manaBurst', e.x, e.y - 14, { palette: L.css }); this.quake(4); this.stop = Math.max(this.stop, 0.05); this.marks.push({ k: 'wave', x: e.x, y: e.y, r: 34, t: 0, life: 0.35, c: L.hot }); } break; }
      case 'win': this.stop = 0.35; this.flash = 0.7; this.flashC = '#fff'; this.quake(9); this.fx('plasma', ...this.mid(20), { palette: this.themeRamp() }); break;
    }
  }
  /** The boss's own colours. */
  get el(): El { const d = this.f.def; return EL[d.look ?? ELEMENT[species(this.f.boss.form).types[0]!] ?? 'normal']!; }
  protected themeRamp() { return this.el.ramp; }
  protected roar(x: number, y: number) { for (let i = 0; i < 3; i++) this.marks.push({ k: 'wave', x, y: y - 10, r: 150, t: -i * 0.16, life: 0.75, c: at(this.themeRamp(), 0.85) }); }
  protected puffBall(x: number, y: number) { this.burst(x, y - 8, 14, 80, RAMP.blood!, P.MOTE, 0.45); this.lights.add(x, y - 8, 36, WHITE, 0.9, 0.3); this.marks.push({ k: 'wave', x, y: y - 4, r: 24, t: 0, life: 0.3, c: hex('#ffd0d0') }); }
  protected blinkFx(x: number, y: number, out: boolean) { const R = this.r; const C = this.themeRamp(); this.lights.add(x, y - 16, 44, at(C, 0.75), 0.8, 0.35); for (let i = 0; i < 22; i++) { const h = R.range(0, 34), s = R.range(-1, 1); this.parts.spawn(P.STREAK, x + s * 12, y - h, out ? s * 40 : -s * 26, out ? -R.range(10, 60) : R.range(-8, 8), R.range(0.2, 0.45), at(C, R.range(0.6, 1)), 1); } if (out) this.ghosts.push({ form: this.f.boss.form, anim: this.f.boss.anim, a0: this.f.boss.a0, face: this.f.boss.face, x, y, t: 0, life: 0.3, col: at(C, 0.85) }); }
  protected boom(k: string, x: number, y: number) {
    const b = this.f.boss;
    if (k === 'roar') { this.roar(x, y); this.quake(5); }
    else if (k === 'sink') { this.fx('splash', x, y, { stone: false }, 0.12); this.marks.push({ k: 'ripple', x, y, r: 60, t: 0, life: 1.2, c: hex('#9be8ff') }); }
    else if (k === 'charge') { const c = this.themeRamp(), y0 = y + (this.partsOf(b)?.cy ?? -18); for (let i = 0; i < 40; i++) { const a = this.r.next() * TAU, d = this.r.range(40, 80); this.parts.spawn(P.MOTE, x + Math.cos(a) * d, y0 + Math.sin(a) * d * 0.8, -Math.cos(a) * d * 1.5, -Math.sin(a) * d * 1.2, 0.6, at(c, this.r.range(0.5, 1)), 1, i * 0.018); } this.lights.add(x, y0, 70, at(c, 0.6), 0.6, 1.2); }
    else if (k === 'fireball') for (let i = 0, s = this.partsOf(b), X = b.x + (s?.mx ?? 0), Y = b.y + (s?.my ?? -24); i < 10; i++) { const u = i / 10, z = Math.sin(u * PI) * 46; this.parts.spawn(P.FIRE, X + (x - X) * u, Y + (y - Y) * u - z, 0, 0, 0.35, 0, 3.4, 0.12 + u * 0.75); }
  }
  protected hitFx(e: Extract<LEvent, { k: 'hit' }>) {
    const c = ramp(e.type), f = this.f, a = f.mon, R = this.r, on = hyp(e.x - f.boss.x, e.y - f.boss.y) < 4 && !f.clones.length ? this.onBoss(a.x, a.y) : null, y = on ? on[1] + R.range(-4, 4) : e.y - (f.def.body > 20 ? 22 : 16), x = (on ? on[0] : e.x) + R.range(-6, 6), ms = this.partsOf(a);
    if (e.way === 'beam') this.rays.push({ x0: a.x + (ms?.mx ?? 0), y0: a.y + (ms?.my ?? -9), x1: x, y1: y, t: 0, life: 0.26, ramp: c, w: 7 });
    if (e.way === 'burst') this.marks.push({ k: 'wave', x: a.x, y: a.y, r: 90, t: 0, life: 0.4, c: at(c, 0.7) });
    if (e.eff === 0 && !e.clone) { this.marks.push({ k: 'wave', x, y, r: 20, t: 0, life: 0.3, c: hex('#d0d8e6') }); this.nums.push({ s: '0', x, y: y - 10, t: 0, c: hex('#a0a8b8'), big: false }); return; }
    this.burst(x, y, e.crit ? 20 : 11, e.crit ? 150 : 105, c, P.SPARK, 0.42); this.lights.add(x, y, e.crit ? 60 : 40, at(c, 0.7), 0.7, 0.22); this.parts.spawn(P.STAR, x, y, 0, 0, 0.18, WHITE, 2);
    if (e.type === 'Fire') for (let i = 0; i < 6; i++) this.parts.spawn(P.FIRE, x + R.range(-6, 6), y + R.range(-4, 6), R.range(-20, 20), -R.range(10, 40), 0.4, 0, 2.6);
    if (e.crit) this.fx('crit', x, y, { palette: c });
    if (e.n > 0) { this.nums.push({ s: `${e.n}${e.crit ? '!' : ''}`, x, y: y - 12, t: 0, c: e.eff > 1 ? hex('#ffd84a') : e.eff < 1 ? hex('#a8b4c8') : WHITE, big: e.eff > 1 || e.crit }); if (e.last) { this.stop = Math.max(this.stop, e.way === 'touch' ? 0.055 : 0.03); this.quake(e.crit ? 3.5 : 1.8); } }
  }
  protected liveHaz(h: Haz) {
    const R = this.r, x = h.x, y = h.y, L = split(h.look); if (L) { liveLook(this, h, L[0], L[1]); return; }
    switch (h.look) {
      case 'quake': this.quake(6); this.puff(x, y, 14, 90); this.marks.push({ k: 'crack', x, y, r: 40, t: 0, life: 2.4, c: 0 }); break;
      case 'spike': this.spikes.push({ x: x + R.range(-2, 2), y: y + 3, h: R.range(30, 40), w: 15, lean: R.range(-5, 5), t: 0, life: 0.75, ramp: STONE }, { x: x - 8, y: y + 5, h: R.range(14, 20), w: 9, lean: -4, t: -0.03, life: 0.7, ramp: STONE }, { x: x + 9, y: y + 4, h: R.range(12, 18), w: 8, lean: 4, t: -0.05, life: 0.7, ramp: STONE }); this.puff(x, y, 3, 45); this.burst(x, y - 4, 4, 100, RAMP.fire!); this.glows.add(x, y, 26, hex('#ff7a2a'), 0.55, 0.4); this.quake(2.4); break;
      case 'spikefield': { this.quake(9); this.flash = 0.25; this.flashC = '#ffd08a'; const d = this.f.def, s = this.f.shrink; for (let gy = -d.ry; gy < d.ry; gy += 21) for (let gx = -d.rx; gx < d.rx; gx += 25) { const px = gx + R.range(-7, 7) + ((gy / 21) & 1) * 12, py = gy + R.range(-6, 6); if (hyp(px / (d.rx - s), py / (d.ry - s * 0.8)) > 0.98 || h.safe!.some(q => hyp(px - q.x, py - q.y) < q.r + 6)) continue; this.spikes.push({ x: px, y: py + 4, h: R.range(28, 48), w: R.range(13, 18), lean: R.range(-6, 6), t: -R.range(0, 0.09), life: 0.95, ramp: STONE }); if (R.chance(0.3)) this.burst(px, py, 2, 110, RAMP.fire!); } break; }
      case 'blast': this.fx('smallExplosion', x, y + 6, { size: 1.25 }); this.quake(5); this.lights.add(x, y, 110, hex('#ff8a2a'), 0.9, 0.4); this.marks.push({ k: 'scorch', x, y, r: 34, t: 0, life: 4, c: 0 }); break;
      case 'flamearm': this.lights.add(x + Math.cos(h.a!) * 50, y + Math.sin(h.a!) * 50, 70, hex('#ff7a2a'), 0.6, 0.5); break;
      case 'slam': { this.quake(8); this.stop = 0.04; const a = h.a!; this.marks.push({ k: 'crack', x: x + Math.cos(a) * 56, y: y + Math.sin(a) * 56, r: 46, t: 0, life: 2.4, c: 0 }); for (let i = 0; i < 26; i++) { const q = a + R.range(-0.8, 0.8), d = R.range(24, 100); this.dust.spawn(P.DUST, x + Math.cos(q) * d, y + Math.sin(q) * d, Math.cos(q) * 60, Math.sin(q) * 50, R.range(0.4, 0.9), '#8a6248', R.range(2.5, 5)); if (i % 2) this.parts.spawn(P.SPARK, x + Math.cos(q) * d, y + Math.sin(q) * d, Math.cos(q) * 80, -R.range(60, 160), 0.6, '#d8905a', 1); } break; }
      case 'meteor': this.quake(3.4); this.burst(x, y - 2, 12, 150, RAMP.fire!); for (let i = 0; i < 12; i++) { const a = R.next() * TAU, v = R.range(20, 90); this.parts.spawn(P.FIRE, x, y - 4, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 20, R.range(0.3, 0.6), 0, R.range(3, 5.5), 0, PF.SMOKES!); } this.lights.add(x, y, 70, hex('#ff9a3a'), 0.9, 0.35); this.marks.push({ k: 'wave', x, y, r: 36, t: 0, life: 0.3, c: hex('#ffd25a') }, { k: 'scorch', x, y, r: 22, t: 0, life: 5, c: 0 }); break;
      case 'solar': this.quake(5); this.flash = 0.15; this.flashC = '#fff8c0'; break;
      case 'jet': this.quake(4); break;
      case 'lane': this.quake(3); break;
      case 'breach': this.fx('geyser', x, y + 8, {}, 1.15); this.fx('splash', x, y + 4, { stone: false }, 0.12); this.quake(8); this.marks.push({ k: 'ripple', x, y, r: 96, t: 0, life: 1.3, c: hex('#c4ecff') }, { k: 'ripple', x, y, r: 70, t: -0.2, life: 1.3, c: hex('#78ccf4') }); this.lights.add(x, y - 10, 100, hex('#78ccf4'), 0.8, 0.5); break;
      case 'bolt': this.quake(4.5); this.flash = Math.max(this.flash, 0.16); this.flashC = '#e8f4ff'; this.lights.add(x, y - 10, 120, hex('#c8f0ff'), 1, 0.25); this.burst(x, y - 2, 14, 150, RAMP.volt!); this.marks.push({ k: this.f.wet(x, y) ? 'ripple' : 'scorch', x, y, r: h.r! + 8, t: 0, life: 1.1, c: hex('#fff08a') }); break;
      case 'cut': this.lights.add(x + Math.cos(h.a!) * 20, y + Math.sin(h.a!) * 20, 50, hex('#ff86e6'), 0.7, 0.25); break;
      case 'crystal': this.quake(2.5); this.lights.add(x + Math.cos(h.a!) * 120, y + Math.sin(h.a!) * 120, 90, hex('#c684ff'), 0.7, 0.3); break;
      case 'wave': this.quake(3); break;
    }
  }
  protected endHaz(h: Haz) { const L = split(h.look); if (L) { endLook(this, h, L[0], L[1]); return; } if (h.look === 'shard' && h.t < h.tell + h.live + 0.1) { this.burst(h.x, h.y - 6, 4, 60, RAMP.neon!); } if ((h.look === 'shadow' || h.look === 'aura' || h.look === 'psyshot' || h.look === 'drop') && h.hit.size) this.burst(h.x, h.y - 6, 8, 80, h.look === 'drop' ? RAMP.water! : h.look === 'aura' ? RAMP.electric! : RAMP.arcane!); }

  // ---------------- time ----------------
  update(dt: number) {
    this.t += dt; const f = this.f, R = this.r;
    this.stop = Math.max(0, this.stop - dt); this.shake = Math.max(0, this.shake - dt * (8 + this.shake * 3)); this.flash = Math.max(0, this.flash - dt * 1.6);
    this.look3(1 - Math.exp(-dt * 5)); this.parts.update(dt); this.dust.update(dt); this.lights.update(dt); this.glows.update(dt);
    for (const l of this.live) l.fx.update(dt); this.live = this.live.filter(l => !l.fx.done());
    for (const l of [this.spikes, this.marks, this.nums, this.rays, this.ghosts]) for (const s of l) s.t += dt;
    this.spikes = this.spikes.filter(s => s.t < s.life); this.marks = this.marks.filter(s => s.t < s.life); this.nums = this.nums.filter(s => s.t < 0.9); this.rays = this.rays.filter(s => s.t < s.life); this.ghosts = this.ghosts.filter(s => s.t < s.life);
    this.darkK += ((f.dark > f.t && !f.over ? 1 : 0) - this.darkK) * Math.min(1, dt * 3);
    // what goes on giving off things
    const n = this.low ? 0.4 : 1, go = (rate: number) => R.next() < rate * dt * n;
    for (const h of f.haz) {
      const L = split(h.look); if (L) { runLook(this, h, L[0], L[1], go); continue; }
      if (h.look === 'body' && go(30)) { const o = this.partsOf(f.boss); bits(this, this.el, h.x + (o?.cx ?? 0), h.y + (o?.cy ?? -8), 1, 60); if (go(24)) this.ghosts.push({ form: f.boss.form, anim: f.boss.anim, a0: f.boss.a0, face: f.boss.face, x: h.x, y: h.y, t: 0, life: 0.26, col: at(this.el.ramp, 0.75) }); }
      if (!lit(h)) {
        if (h.look === 'breach' && go(26)) this.parts.spawn(P.MOTE, h.x + R.range(-36, 36), h.y + R.range(-26, 26), 0, -14, 0.5, '#c4ecff', 1);
        if (h.look === 'meteor' && h.t > h.tell - 0.5) { const u = (h.tell - h.t) / 0.5; if (go(60)) this.parts.spawn(P.FIRE, h.x + u * 60, h.y - u * 200, 10, -20, 0.3, 0, 3); }
        if (h.look === 'spikefield' && go(60)) { const [x, y] = [R.range(-f.def.rx, f.def.rx), R.range(-f.def.ry, f.def.ry)]; if (covers(h, x, y, 0) && hyp(x / f.def.rx, y / f.def.ry) < 0.85) this.parts.spawn(P.EMBER, x, y, 0, -26, 0.8, '#ffb347', 1); }
        continue;
      }
      const a = angleOf(h);
      switch (h.look) {
        case 'quake': { const r = radiusOf(h); for (let i = 0; i < 3; i++) if (go(60)) { const q = R.next() * TAU, x = h.x + Math.cos(q) * r, y = h.y + Math.sin(q) * r; this.dust.spawn(P.DUST, x, y, Math.cos(q) * 20, Math.sin(q) * 16 - 8, 0.5, '#9a7452', 3); if (R.chance(0.5)) this.parts.spawn(P.SPARK, x, y - 4, Math.cos(q) * 40, -R.range(50, 120), 0.45, '#ff9a3a', 1); } break; }
        case 'flamearm': for (let i = 0; i < 4; i++) if (go(60)) { const d = R.range(0, h.len!); this.parts.spawn(P.FIRE, h.x + Math.cos(a) * d + R.range(-7, 7), h.y + Math.sin(a) * d + R.range(-6, 6), Math.cos(a) * 40, Math.sin(a) * 40 - 30, R.range(0.25, 0.5), 0, R.range(3.4, 5.6), 0, R.chance(0.3) ? PF.SMOKES! : 0); } break;
        case 'lava': if (go(3)) this.parts.spawn(P.EMBER, h.x + R.range(-12, 12), h.y + R.range(-10, 10), 0, -30, 0.8, '#ffae35', 1); break;
        case 'solar': case 'jet': case 'icebeam': { const c = h.look === 'solar' ? RAMP.volt! : h.look === 'jet' ? RAMP.water! : RAMP.ice!; for (let i = 0; i < 3; i++) if (go(60)) { const d = R.range(20, 330), s = R.range(-1, 1) * h.w! * 0.6; this.parts.spawn(h.look === 'solar' ? P.EMBER : P.SPARK, h.x + Math.cos(a) * d - Math.sin(a) * s, h.y + Math.sin(a) * d + Math.cos(a) * s, Math.cos(a) * 90 - Math.sin(a) * s * 4, Math.sin(a) * 90 + Math.cos(a) * s * 4 - 30, 0.45, at(c, R.range(0.55, 1)), 1); } break; }
        case 'lane': for (let i = 0; i < 2; i++) if (go(50)) { const d = R.range(0, h.len!), s = R.range(-0.5, 0.5) * h.w!; this.parts.spawn(P.MOTE, h.x + Math.cos(a) * d - Math.sin(a) * s, h.y + Math.sin(a) * d + Math.cos(a) * s, 0, -R.range(60, 130), 0.5, at(RAMP.ice!, R.range(0.5, 1)), 1); } break;
        case 'wave': for (let i = 0; i < 3; i++) if (go(60)) { const v = R.range(-260, 260), u = wallAt(h) + h.w! / 2; if (h.gaps!.some(g => Math.abs(v - g.p) < g.w)) break; this.parts.spawn(P.SPARK, Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v - 14, Math.cos(a) * 80, Math.sin(a) * 80 - R.range(20, 90), 0.5, R.chance(0.5) ? '#ffffff' : '#9bdcff', 1); } break;
        case 'shadow': case 'aura': case 'psyshot': case 'shard': case 'drop': if (go(h.look === 'aura' ? 30 : 7)) this.parts.spawn(P.MOTE, h.x + this.lift(h)[0] + R.range(-2, 2), h.y - 6 + this.lift(h)[1] + R.range(-2, 2), -h.vx! * 0.1, -h.vy! * 0.1, 0.35, at(h.look === 'aura' ? RAMP.electric! : h.look === 'drop' ? RAMP.water! : RAMP.arcane!, R.range(0.5, 0.9)), 1); break;
        case 'psyring': { const r = radiusOf(h); if (go(60)) { const q = R.next() * TAU; if (!h.gaps!.some(g => Math.abs(wrap(q - g.p)) < g.w)) this.parts.spawn(P.MOTE, h.x + Math.cos(q) * r, h.y + Math.sin(q) * r, Math.cos(q) * 20, Math.sin(q) * 20 - 10, 0.4, '#ffd2f6', 1); } break; }
      }
    }
    for (const o of f.fly) { const c = ramp(o.m.type), [ox, oy] = this.flyAt(o); if (o.m.type === 'Fire') this.parts.spawn(P.FIRE, ox, oy, R.range(-8, 8), R.range(-8, 8), 0.25, 0, 2.4); else this.parts.spawn(P.MOTE, ox + R.range(-2, 2), oy + R.range(-2, 2), R.range(-10, 10), R.range(-10, 10), 0.3, at(c, R.range(0.5, 0.95)), 1); }
    const h = f.hero; if (h.roll > 0 && this.steps++ % 3 === 0) this.ghosts.push({ face: h.face, x: h.x, y: h.y, t: 0, life: 0.24, col: hex('#8ff0ff') });
    if (f.wet(h.x, h.y) && hyp(h.vx, h.vy) > 30 && go(9)) this.marks.push({ k: 'ripple', x: h.x, y: h.y + 1, r: 13, t: 0, life: 0.6, c: hex('#c4ecff') });
    const boss = f.boss; if (f.def.sp === 'kyogre' && !boss.gone && boss.goal && go(5)) this.marks.push({ k: 'ripple', x: boss.x, y: boss.y + 2, r: 34, t: 0, life: 0.9, c: hex('#78ccf4') });
    if (f.mega > 0 && go(16)) this.parts.spawn(P.MOTE, f.mon.x + R.range(-10, 10), f.mon.y, 0, -36, 0.6, at(RAMP.neon!, R.range(0.6, 1)), 1);
    if (f.surge > 0 && go(16)) this.parts.spawn(P.MOTE, f.mon.x + R.range(-10, 10), f.mon.y, 0, -40, 0.5, '#ffd23c', 1);
    if (boss.ail && !boss.gone && go(10)) this.parts.spawn(P.MOTE, boss.x + R.range(-1, 1) * (this.partsOf(boss)?.rx ?? 16), boss.y + R.range(0.1, 0.9) * (this.partsOf(boss)?.top ?? -36), 0, -18, 0.5, boss.ail.k === 'brn' ? '#ff8a2a' : boss.ail.k === 'par' ? '#ffe03c' : boss.ail.k === 'psn' ? '#b060e0' : '#9bdcff', 1);
    // the air of the place
    const v = (): [number, number] => [this.cam.x + R.range(0, this.w), this.cam.y + R.range(0, this.h)];
    const air = this.place.info?.air, A = air ? EL[air] : null;
    if (A && go(9)) { const [x, y] = v(), c = at(A.ramp, R.range(0.5, 0.95)); if (A.bit === 'snow' || A.bit === 'leaf' || A.bit === 'petal') this.parts.spawn(P.FLAKE, x, y, R.range(-24, -8), R.range(14, 34), 1.9, c, R.range(1, 2)); else if (A.bit === 'star') this.parts.spawn(P.STAR, x, y, 0, 0, 0.9, c, 1); else this.parts.spawn(A.bit === 'fire' || A.bit === 'ember' ? P.EMBER : P.MOTE, x, y, 0, A.tex === 'wind' ? -4 : -16, 1.7, c, 1); }
    if (f.wind && f.t < f.wind.until) for (let i = 0; i < 3; i++) if (go(60)) { const [x, y] = v(); this.parts.spawn(P.STREAK, x, y, f.wind.x * 3, f.wind.y * 3, 0.4, '#e8fff8', 1); }
    if (f.heavy > f.t && go(40)) { const [x, y] = v(); this.parts.spawn(P.STREAK, x, y, 0, 120, 0.35, '#b8a0ff', 1); }
  }

  // ---------------- drawing ----------------
  /** Every pixel of the view inside a box of the place: fn(x, y) in the place's own pixels (centres). */
  each(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number, i: number) => void) {
    const cx = this.ground.ox, cy = this.ground.oy, a = Math.max(0, Math.floor(x0 - cx)), b = Math.min(this.w, Math.ceil(x1 - cx)), c = Math.max(0, Math.floor(y0 - cy)), d = Math.min(this.h, Math.ceil(y1 - cy));
    if (b <= a || d <= c) return; mark(this.ground, 0, a, b, c, d); // whatever fn paints (over()) lies in this box
    for (let y = c; y < d; y++) for (let x = a, i = y * this.w + a; x < b; x++, i++) fn(x + cx + 0.5, y + cy + 0.5, i);
  }
  /** The same for a ring round (X, Y): only the pixels between the two radii (the box of a wide ring is mostly empty, and going through all of it was the dearest thing on the ground). */
  eachRing(X: number, Y: number, r0: number, r1: number, fn: (x: number, y: number, i: number) => void) {
    const G = this.ground, cx = G.ox, cy = G.oy, w = this.w, c = Math.max(0, Math.floor(Y - r1 - cy)), d = Math.min(this.h, Math.ceil(Y + r1 - cy)); r0 = Math.max(0, r0);
    for (let y = c; y < d; y++) {
      const dy = y + cy + 0.5 - Y, q1 = r1 * r1 - dy * dy; if (q1 <= 0) continue; const o = Math.sqrt(q1), q0 = r0 * r0 - dy * dy, n = q0 > 0 ? Math.sqrt(q0) : 0;
      const a = Math.max(0, Math.floor(X - o - cx)), b = Math.min(w, Math.ceil(X + o - cx)); if (b <= a) continue; mark(G, 0, a, b, y, y + 1);
      const m0 = n < 2 ? b : Math.min(b, Math.ceil(X - n - cx) + 1), m1 = n < 2 ? b : Math.max(m0, Math.floor(X + n - cx) - 1); // the hole in the middle of this row, left out
      for (let x = a, i = y * w + a; x < m0; x++, i++) fn(x + cx + 0.5, y + cy + 0.5, i);
      for (let x = m1, i = y * w + m1; x < b; x++, i++) fn(x + cx + 0.5, y + cy + 0.5, i);
    }
  }
  /** The same for a disc round (X, Y): row by row, only between the two ends of the row (a fifth of a disc's box is corners). fn also gets how far the pixel is from the middle. */
  eachDisc(X: number, Y: number, r: number, fn: (x: number, y: number, i: number, d: number) => void) {
    const G = this.ground, cx = G.ox, cy = G.oy, w = this.w, c = Math.max(0, Math.floor(Y - r - cy)), d = Math.min(this.h, Math.ceil(Y + r - cy)), r2 = r * r;
    for (let y = c; y < d; y++) {
      const py = y + cy + 0.5, dy = py - Y, q = r2 - dy * dy; if (q <= 0) continue; const o = Math.sqrt(q), a = Math.max(0, Math.floor(X - o - cx)), b = Math.min(w, Math.ceil(X + o - cx)); if (b <= a) continue; mark(G, 0, a, b, y, y + 1);
      for (let x = a, i = y * w + a; x < b; x++, i++) { const px = x + cx + 0.5, dx = px - X; fn(px, py, i, Math.sqrt(dx * dx + dy * dy)); }
    }
  }
  /** The same for a bar: from (X, Y) along the direction (c, s), from u0 to u1 along it and `half` to each side, a pixel of margin all round. A slanted bar's box is mostly empty. fn gets the place along (u) and across (v). */
  eachBar(X: number, Y: number, c: number, s: number, u0: number, u1: number, half: number, fn: (x: number, y: number, i: number, u: number, v: number) => void) {
    const G = this.ground, cx = G.ox, cy = G.oy, w = this.w, ex = Math.abs(s) * half + 2, ey = Math.abs(c) * half + 2, xa = X + c * u0, xb = X + c * u1, ya = Y + s * u0, yb = Y + s * u1;
    const X0 = Math.max(0, Math.floor(Math.min(xa, xb) - ex - cx)), X1 = Math.min(w, Math.ceil(Math.max(xa, xb) + ex - cx)), Y0 = Math.max(0, Math.floor(Math.min(ya, yb) - ey - cy)), Y1 = Math.min(this.h, Math.ceil(Math.max(ya, yb) + ey - cy));
    for (let y = Y0; y < Y1; y++) {
      const py = y + cy + 0.5, dy = py - Y; let a = X0, b = X1;
      if (Math.abs(c) > 1e-4) { const p = (u0 - 1 - dy * s) / c, q = (u1 + 1 - dy * s) / c; a = Math.max(a, Math.floor(X + Math.min(p, q) - cx)); b = Math.min(b, Math.ceil(X + Math.max(p, q) - cx) + 1); } // u = dx c + dy s within [u0, u1]
      if (Math.abs(s) > 1e-4) { const p = (dy * c - half - 1) / s, q = (dy * c + half + 1) / s; a = Math.max(a, Math.floor(X + Math.min(p, q) - cx)); b = Math.min(b, Math.ceil(X + Math.max(p, q) - cx) + 1); } // v = -dx s + dy c within [-half, half]
      if (b <= a) continue; mark(G, 0, a, b, y, y + 1);
      for (let x = a, i = y * w + a; x < b; x++, i++) { const px = x + cx + 0.5, dx = px - X; fn(px, py, i, dx * c + dy * s, -dx * s + dy * c); }
    }
  }
  /** The same on the front frame: fn answers the colour (0 = none). */
  eachF(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number, i: number) => number) { const F = this.front, a = Math.max(0, Math.floor(x0 - F.ox)), b = Math.min(this.w, Math.ceil(x1 - F.ox)), c = Math.max(0, Math.floor(y0 - F.oy)), d = Math.min(this.h, Math.ceil(y1 - F.oy)); if (b <= a || d <= c) return; mark(F, 0, a, b, c, d); for (let y = c; y < d; y++) for (let x = a, i = y * this.w + a; x < b; x++, i++) { const q = fn(x + F.ox + 0.5, y + F.oy + 0.5, i); if (q) F.color[i] = q; } }
  /** The graphics card paints it (scene/patch.ts): true = done, false = there is none, or it is too much for one patch. */
  patch(q: Omit<Patch, 'T'>, front = false) { const l = (front ? this.front : this.ground).patches; if (!l || (q.list && q.list.length > LIST)) return false; l.push({ ...q, T: this.t }); return true; }
  nz(x: number, y: number) { return nz(x, y); }
  ck(x: number, y: number) { return ck(x, y); }
  over(i: number, c: number, a: number) { // paint onto the ground's frame, seen through
    const C = this.ground.color, d = C[i]!, da = (d >>> 24) / 255; if (da === 0) { C[i] = alpha(c, a); return; }
    const oa = a + da * (1 - a), k = a / oa, j = 1 - k; C[i] = ((((oa * 255) & 255) << 24) | (((((c >>> 16) & 255) * k + ((d >>> 16) & 255) * j) & 255) << 16) | (((((c >>> 8) & 255) * k + ((d >>> 8) & 255) * j) & 255) << 8) | (((c & 255) * k + (d & 255) * j) & 255)) >>> 0;
  }
  protected tex(t: Tell, x: number, y: number): number { return texOf(this, t.tex, x, y); }
  /** What is about to be hit: the very shape the engine asks about, filling up until it lands. */
  protected tellHaz(h: Haz, p: Painter) {
    const L = split(h.look), s: Tell | undefined = L ? L[1] : TELL[h.look], st = L?.[0]; if (!s || (st && NOTELL.has(st) && !(this.clear && st === 'pool' && h.tell > 0.3))) return; const k = clamp(h.t / h.tell), late = k > 0.82, on = late && Math.floor(this.t * 14) % 2 === 0, edge = on ? s.hot : s.edge;
    if (this.clear && this.warns(h, k, p, s)) return; if (this.tellPatch(h, p, k, edge, s, st)) return;
    // One pixel of a warning: its rim, the bright front of what has filled, the pattern behind that front, the pale rest. A warning can cover the whole picture, so this is the dearest thing on the
    // ground: the colours are made once, the pattern is asked for once, and where nothing lies on the ground's frame yet (nearly everywhere) the colour is written as it is.
    const C = this.ground.color, tf = TEXF[s.tex], T = this.t, aT = 0.5 + 0.35 * k, aF = 0.3 + 0.18 * k, cE = alpha(edge, 0.95), cH = alpha(s.hot, 0.6), cT = alpha(s.hot, aT), cF = alpha(s.fill, aF), cR = alpha(s.fill, 0.15), k0 = k - 0.05;
    const put = (i: number, x: number, y: number, sd: number, u: number) => {
      if (sd > 0) return;
      if (sd > -1.2) { if (C[i] === 0) C[i] = cE; else this.over(i, edge, 0.95); return; }
      if (u >= k) { if (C[i] === 0) C[i] = cR; else this.over(i, s.fill, 0.15); }
      else if (u > k0) { if (C[i] === 0) C[i] = cH; else this.over(i, s.hot, 0.6); }
      else if (tf(this, T, x, y)) { if (C[i] === 0) C[i] = cT; else this.over(i, s.hot, aT); }
      else if (C[i] === 0) C[i] = cF; else this.over(i, s.fill, aF);
    };
    if (h.look === 'spike' || st === 'spike') { // a row of them reads as one track
      const r = h.r!, by = (n: number) => { const o = this.f.haz.find(z => z.id === h.id + n); return o && o.look === h.look && !lit(o) && hyp(o.x - h.x, o.y - h.y) < r * 2 ? o : null; }, nx = by(1), pv = by(-1);
      this.eachDisc(h.x, h.y, r, (x, y, i, d) => { if (nx && hyp(x - nx.x, y - nx.y) < r) return; put(i, x, y, d < r && pv && hyp(x - pv.x, y - pv.y) < r ? Math.min(d - r, -2) : d - r, d / r); });
    } else if (h.k === 'circle') { const r = h.r!; this.eachDisc(h.x, h.y, r, (x, y, i, d) => put(i, x, y, d - r, d / r)); if (h.look !== 'breach' && !this.low) p.glow(h.x, h.y, r * 1.3, s.edge, 0.12 + 0.2 * k); }
    else if (h.k === 'cone') { // only the pixels inside the cone ask for their angle (the rest of the disc is told apart by a product)
      const r = h.r!, ca = Math.cos(h.a!), sa = Math.sin(h.a!), half = h.half!, lim = half >= Math.PI ? -2 : Math.cos(half) - 1e-6;
      this.eachDisc(h.x, h.y, r, (x, y, i, d) => { const dx = x - h.x, dy = y - h.y; if (dx * ca + dy * sa < d * lim) return; const da = Math.abs(wrap(Math.atan2(dy, dx) - h.a!)); put(i, x, y, Math.max(d - r, (da - half) * d), d / r); });
    } else if (h.k === 'line') {
      const a = h.a!, c = Math.cos(a), q = Math.sin(a), aiming = h.track && h.t < h.track, w = aiming ? 3 : h.w!, L = h.len!, lane = h.look === 'lane' || st === 'lane', w2 = w / 2, far = Math.min(L, 330);
      if (aiming) { const cA = s.edge; this.eachBar(h.x, h.y, c, q, 0, L, w2, (_x, _y, i, u, v) => { if (u < 0 || u > L || Math.abs(v) > w2) return; if (((u - this.t * 90) & 15) < 9) this.over(i, cA, 0.7); }); }
      else this.eachBar(h.x, h.y, c, q, 0, L, w2, (x, y, i, u, v) => { if (u < 0 || u > L) return; const av = Math.abs(v); if (av > w2) return; put(i, x, y, av - w2, lane ? av / w2 : u / far); });
      if (h.spin) this.turning(h, p, s);
    } else if (h.k === 'field') {
      const d = this.f.def, rx = d.rx - this.f.shrink, ry = d.ry - this.f.shrink * 0.8;
      this.each(-rx, -ry, rx, ry, (x, y, i) => {
        const e = hyp(x / rx, y / ry); if (e > 1) return; let m = 1e9; for (const q of h.safe!) m = Math.min(m, hyp(x - q.x, y - q.y) - q.r);
        if (m < 0) { if (m > -2) this.over(i, hex('#b8ffd8'), 0.95); else if (m > -5 && Math.floor(this.t * 5) % 2) this.over(i, hex('#5cf0b0'), 0.5); return; }
        put(i, x, y, -5, 1 - e);
      });
    } else if (h.k === 'ring' && h.half !== undefined) { // a crescent: where it will fly
      const R0 = h.rv! * h.live, ca = Math.cos(h.a!), sa = Math.sin(h.a!), half = h.half, lim = half >= Math.PI ? -2 : Math.cos(half) - 1e-6;
      this.eachDisc(h.x, h.y, R0, (x, y, i, d) => { if (d > R0 || d < 14) return; const dx = x - h.x, dy = y - h.y; if (dx * ca + dy * sa < d * lim) return; const da = Math.abs(wrap(Math.atan2(dy, dx) - h.a!)); if (da > half) return; const sd = (da - half) * d; if (sd > -1.2) this.over(i, edge, 0.85 * (1 - d / R0)); else this.over(i, tf(this, T, x, y) && d / R0 < k ? s.hot : s.fill, (d / R0 < k ? 0.38 : 0.16) * (1.15 - d / R0)); });
    }
  }
  /** The boss fights and the raids (owner's pick, 2026-12-31): the floor stands back in the dark, every warning is red with one white rim, whoever one plays carries a large HP bar. The maze and the games on this scene keep their own look. */
  protected get clear() { return true; }
  private warnL: number[] = []; private warnB = [0, 0, 0, 0];
  /** One warning more for the one picture of all of them (`warnAll`); false: drawn by itself (no graphics card, or a field with safe places). */
  private warns(h: Haz, k: number, p: Painter, s: Tell): boolean {
    if (!this.ground.patches || h.k === 'field') return false; const L = this.warnL, a = h.a ?? 0, r = h.r ?? 0; let b = [h.x - r, h.y - r, h.x + r, h.y + r];
    if (h.k === 'circle') L.push(h.x, h.y, k, 0, r, 0, 0, 0); else if (h.k === 'cone') L.push(h.x, h.y, k, 1, r, a, h.half!, 0); else if (h.k === 'ring' && h.half !== undefined) { const R0 = h.rv! * h.live; L.push(h.x, h.y, k, 4, R0, a, h.half, 0); b = [h.x - R0, h.y - R0, h.x + R0, h.y + R0]; }
    else if (h.k === 'line') { if (h.track && h.t < h.track) return false; const c = Math.cos(a), q = Math.sin(a), l = h.len!, w = h.w! / 2, x1 = h.x + c * l, y1 = h.y + q * l, st = h.look.startsWith('lane'); L.push(h.x, h.y, k, st ? 3 : 2, c, q, l, w); b = [Math.min(h.x, x1) - w, Math.min(h.y, y1) - w, Math.max(h.x, x1) + w, Math.max(h.y, y1) + w]; if (h.spin) this.turning(h, p, s); } else return false;
    const B = this.warnB, one = L.length === 8; for (const i of [0, 1]) { B[i] = one ? b[i]! : Math.min(B[i]!, b[i]!); B[i + 2] = one ? b[i + 2]! : Math.max(B[i + 2]!, b[i + 2]!); } if (L.length >= WARNS * 8) this.warnAll(); return true;
  }
  protected warnAll() { const L = this.warnL, B = this.warnB; if (!L.length) return; this.patch({ k: 'warn', x: 0, y: 0, box: [B[0]! - 2, B[1]! - 2, B[2]! + 2, B[3]! + 2], n: [], warns: L }); this.warnL = []; }
  /** The ground under every attack: what is to come and what lies there. */
  protected hazards(p: Painter, some = (_h: Haz) => true) { for (const q of this.f.haz) if (some(q)) this.groundHaz(q, p); this.warnAll(); }
  /** One's own place among all of it: a white ring at the feet, a large HP bar and an arrow over the head. */
  protected mine(p: Painter, h: { x: number; y: number; hp: number }) {
    const X = Math.round(h.x), Y = Math.round(h.y) - 42, w = 38, v = clamp(h.hp / 100), K = hex('#140a12'); p.rect(X - w / 2 - 2, Y - 2, w + 4, 9, K); p.rect(X - w / 2, Y, w, 5, hex('#3a2a34')); if (v > 0) p.rect(X - w / 2, Y, Math.max(1, Math.round(w * v)), 5, hex(v <= 0.3 ? '#ff5a4a' : '#5fdc7c'));
    const up = Math.round(Math.sin(this.t * 4)); for (let i = 0; i < 6; i++) p.rect(X - 5 + i, Y - 11 + i + up, 11 - 2 * i, 1, K); for (let i = 0; i < 4; i++) p.rect(X - 3 + i, Y - 10 + i + up, 7 - 2 * i, 1, WHITE);
  }
  protected stand(p: Painter, x: number, y: number, c: number) { p.ring(x, y + 1, 14, 3.6, hex('#140a12'), 0.8); p.ring(x, y + 1, 14, 2, WHITE, 1); p.ring(x, y + 1, 11, 1.6, c, 1); }
  /** The same by the graphics card. */
  private tellPatch(h: Haz, p: Painter, k: number, edge: number, s: Tell, st: string | undefined) {
    if (!this.ground.patches) return false; const c = [edge, s.hot, s.fill], tex = s.tex, r = h.r ?? 0, box = (q: number) => [h.x - q, h.y - q, h.x + q, h.y + q] as const;
    if (h.look === 'spike' || st === 'spike') { const by = (n: number) => { const o = this.f.haz.find(z => z.id === h.id + n); return o && o.look === h.look && !lit(o) && hyp(o.x - h.x, o.y - h.y) < r * 2 ? o : null; }, nx = by(1), pv = by(-1); return this.patch({ k: 'circle', x: h.x, y: h.y, box: box(r), c, tex, n: [k, 0, 0, 0, r, pv ? 1 : 0, pv?.x ?? 0, pv?.y ?? 0, nx?.x ?? 0, nx?.y ?? 0, nx ? 1 : 0, 1] }); }
    if (h.k === 'circle') { if (h.look !== 'breach' && !this.low) p.glow(h.x, h.y, r * 1.3, s.edge, 0.12 + 0.2 * k); return this.patch({ k: 'circle', x: h.x, y: h.y, box: box(r), c, tex, n: [k, 0, 0, 0, r] }); }
    if (h.k === 'cone') return this.patch({ k: 'cone', x: h.x, y: h.y, box: box(r), c, tex, n: [k, 0, 0, 0, r, h.a!, h.half!] });
    if (h.k === 'ring' && h.half !== undefined) { const R0 = h.rv! * h.live; return this.patch({ k: 'crescent', x: h.x, y: h.y, box: box(R0), c, tex, n: [k, 0, 0, 0, R0, h.a!, h.half] }); }
    if (h.k === 'field') { const d = this.f.def, rx = d.rx - this.f.shrink, ry = d.ry - this.f.shrink * 0.8; return this.patch({ k: 'field', x: 0, y: 0, box: [-rx, -ry, rx, ry], c, tex, n: [k, 0, 0, 0, rx, ry], list: h.safe!.map(q => [q.x, q.y, q.r]) }); }
    if (h.k !== 'line') return false;
    const a = h.a!, cs = Math.cos(a), sn = Math.sin(a), aim = !!h.track && h.t < h.track, L = h.len!, w = (aim ? 3 : h.w!) / 2, x1 = h.x + cs * L, y1 = h.y + sn * L; this.patch({ k: aim ? 'aim' : 'line', x: h.x, y: h.y, box: [Math.min(h.x, x1) - w - 1, Math.min(h.y, y1) - w - 1, Math.max(h.x, x1) + w + 1, Math.max(h.y, y1) + w + 1], c: aim ? [s.edge, s.hot, s.fill] : c, tex, n: [k, 0, 0, 0, cs, sn, L, w, h.look === 'lane' || st === 'lane' ? 1 : 0] });
    if (h.spin) this.turning(h, p, s); return true;
  }
  /** which way a ray is going to sweep */
  private turning(h: Haz, p: Painter, s: Tell) { for (let n = 1; n <= 3; n++) { const b = h.a! + h.spin! * h.live * (n / 3.4), l = (0.55 - n * 0.12) * (0.6 + 0.4 * Math.sin(this.t * 9 - n)); for (let d = 34; d < 300; d += 7) p.dot(h.x + Math.cos(b) * d, h.y + Math.sin(b) * d, s.edge, l); } }
  protected gather(h: Haz, p: Painter, e: El) { const k = clamp(h.t / h.tell), R0 = h.r0 ?? 16; if ((h.rv ?? 0) >= 0) { p.ring(h.x, h.y, Math.max(6, R0 + 6 - k * 6), 2.4, k > 0.75 ? e.hot : e.edge, 0.4 + k * 0.5); p.glow(h.x, h.y, 34, at(e.ramp, 0.6), k * 0.5); this.reach(h, p, e, 0.75 + 0.25 * k); for (const g of h.gaps ?? []) for (let d = 20; d < Math.min(200, R0 + (h.rv ?? 0) * h.live); d += 6) for (const q of [-1, 1]) p.dot(h.x + Math.cos(g.p + q * g.w) * d, h.y + Math.sin(g.p + q * g.w) * d, hex('#b8ffd8'), 0.5 * k); }
    else { const r = R0; if (!this.patch({ k: 'gather', x: h.x, y: h.y, box: [h.x - r - 8, h.y - r - 8, h.x + r + 8, h.y + r + 8], c: [e.edge, e.hot, e.fill], n: [k, 0, 0, 0, r], list: gapsOf(h) })) this.eachRing(h.x, h.y, r - 5 * k - 2, r + 5 * k + 2, (x, y, i) => { const d = hyp(x - h.x, y - h.y); if (Math.abs(d - r) > 5 * k + 1) return; const q = Math.atan2(y - h.y, x - h.x); if (h.gaps?.some(g => Math.abs(wrap(q - g.p)) < g.w)) return; this.over(i, Math.abs(d - r) < 1 ? e.hot : e.edge, 0.7 * k); }); for (const g of h.gaps ?? []) for (let d = 26; d < r; d += 7) p.dot(h.x + Math.cos(g.p) * (d - (this.t * 40) % 7), h.y + Math.sin(g.p) * (d - (this.t * 40) % 7), hex('#b8ffd8'), 0.6 * k); } }
  /** How far a wave that widens will come: a dotted line there, from the moment it is warned of until it gets there (a wave that stops short of the walls must say so). */
  protected reach(h: Haz, p: Painter, e: El, al: number) { const R = (h.r0 ?? 16) + (h.rv ?? 0) * h.live; if (R < 24 || R > 420 || (h.rv ?? 0) <= 0) return; const st = R > 200 ? 2 : 1, n = Math.ceil((Math.PI * 2 * R) / st), off = this.t * 14; for (let i = 0; i < n; i++) { const u = i * st; if ((((u + off) % 11) + 11) % 11 >= 6) continue; const q = u / R; if (h.half !== undefined && Math.abs(wrap(q - h.a!)) > h.half) continue; if (h.gaps?.some(g => Math.abs(wrap(q - g.p)) < g.w)) continue; const c = Math.cos(q), sn = Math.sin(q); p.dot(h.x + c * R, h.y + sn * R, e.hot, al); p.dot(h.x + c * (R + 1), h.y + sn * (R + 1), e.edge, al); } }
  protected wallTell(h: Haz, p: Painter, e?: El) { // which way the sea comes, and where it leaves a gap
    const a = h.a!, c = Math.cos(a), s = Math.sin(a), k = clamp(h.t / h.tell), far = -(h.r0 ?? 0);
    for (const g of h.gaps!) for (let u = -far; u < far; u += 1) for (const e of [-1, 1]) if (((u - this.t * 60) & 7) < 4) p.dot(c * u - s * (g.p + e * g.w), s * u + c * (g.p + e * g.w), hex('#b8ffd8'), 0.35 + 0.4 * k);
    for (const g of h.gaps!) for (let n = -8; n < 9; n++) { const u = ((n * 40 + this.t * 70) % (far * 2 + 40)) - 20; for (let q = -7; q <= 7; q++) { const uu = u - Math.abs(q) * 0.8, vv = g.p + q; p.dot(c * uu - s * vv, s * uu + c * vv, hex('#e8fff4'), 0.55 * k); p.dot(c * (uu - 1) - s * vv, s * (uu - 1) + c * vv, hex('#7ef0c0'), 0.5 * k); } }
    // the swell far out
    const w = 10 * k; for (let v = -270; v < 270; v++) if (!h.gaps!.some(g => Math.abs(v - g.p) < g.w)) for (let u = 0; u < w; u += 1) { const q = -far + 8 + u; p.dot(c * q - s * v, s * q + c * v, u > w - 2 ? WHITE : e ? at(e.ramp, 0.62) : hex('#58b4ec'), 0.8); }
  }
  protected groundHaz(h: Haz, p: Painter) {
    const on = lit(h), a = angleOf(h), L = split(h.look);
    if (L) { if (h.k === 'shot') return; if (on) { groundLook(this, h, p, L[0], L[1]); if (L[0] === 'wave') this.reach(h, p, L[1], 0.8); } else if (h.k === 'wall') this.wallTell(h, p, L[1]); else if (h.look.startsWith('wave.')) this.gather(h, p, L[1]); else { this.tellHaz(h, p); if (L[0] === 'vortex') groundLook(this, h, p, L[0], L[1]); } return; }
    if (!on) { if (h.look === 'quake') { const k = h.t / h.tell; p.ring(h.x, h.y, 14 + k * 8, 3, hex(k > 0.75 ? '#fff0a0' : '#ff8a2a'), 0.5 + k * 0.5); p.glow(h.x, h.y, 40, hex('#ff7a2a'), k * 0.5); } else if (h.k === 'wall') this.wallTell(h, p); else if (h.look === 'frost' || h.look === 'lava') { /* comes with what makes it */ } else this.tellHaz(h, p); if (h.look === 'breach') this.under(h, p); if (h.look !== 'whirl') return; }
    switch (h.look) {
      case 'quake': case 'psyring': {
        const r = radiusOf(h), w = h.w!, psy = h.look === 'psyring', k = psy && !on ? clamp(h.t / h.tell) : 1; if (r < 4 && psy) break;
        this.eachRing(h.x, h.y, r - w * 0.625 - 1, r + w * 0.625 + 1, (x, y, i) => {
          const dx = x - h.x, dy = y - h.y, d = hyp(dx, dy), v = (d - r) / (w / 2); if (Math.abs(v) > 1.25) return;
          const q = Math.atan2(dy, dx); if (h.gaps) for (const g of h.gaps) { const m = Math.abs(wrap(q - g.p)) - g.w; if (m < 0) { if (m > -2.2 / d) this.over(i, hex('#b8ffd8'), 0.9 * k); return; } }
          if (psy) { const e = Math.abs(v); this.over(i, e < 0.28 ? WHITE : e < 0.65 ? hex('#ff9af0') : hex('#a02cd8'), (e < 0.65 ? 0.92 : 0.5 * (1.25 - e) / 0.6 + 0.15) * k); return; }
          const n = nz(x * 2, y * 2), e = Math.abs(v + (n - 0.5) * 0.9); if (e > 1) return;
          this.over(i, e < 0.2 ? hex('#fff0a0') : e < 0.42 ? hex('#ff8a2a') : e < 0.62 ? hex('#8c1d1c') : v < 0 ? hex('#2a1410') : hex('#c08a5c'), 0.95);
        });
        if (!this.low) p.glowRing(h.x, h.y, r, 16, hex(psy ? '#d050ff' : '#ff7a2a'), 0.4 * k); break;
      }
      case 'lava': {
        const g = Math.min(1, (h.t - h.tell) * 4) * Math.min(1, (h.tell + h.live - h.t) * 1.4), r = h.r! * g; if (g <= 0) break;
        const rim = hex('#2a0c0a'); this.eachDisc(h.x, h.y, r + 4, (x, y, i, d0) => { const d = d0 + (nz(x * 3, y * 3) - 0.5) * 7; if (d > r) return; if (d > r - 1.6) { this.over(i, rim, 0.95); return; } const v = nz(x * 1.6 + this.t * 9, y * 1.6 + this.t * 5) * 0.75 + (1 - d / r) * 0.35; this.over(i, at(RAMP.lava!, clamp(v + 0.12)), 1); });
        p.glow(h.x, h.y, r * 1.5, hex('#ff6a1a'), 0.4 * g); break;
      }
      case 'frost': { const g = Math.min(1, (h.t - h.tell) * 5) * Math.min(1, (h.tell + h.live - h.t) * 1.2), r = h.r!; if (g <= 0) break; const f0 = hex('#ffffff'), f1 = hex('#9bdcff'), f2 = hex('#78c4f0'); this.eachDisc(h.x, h.y, Math.min(r + 2.5, r * g + 5), (x, y, i, d0) => { const d = d0 + (nz(x * 3, y * 3 + 40) - 0.5) * 9; if (d > r * g) return; const c = ck(x * 2, y * 2); this.over(i, d > r * g - 1.3 ? WHITE : c < 1.3 ? f0 : c > 9 ? f1 : f2, d > r * g - 1.3 ? 0.7 : 0.42); }); break; }
      case 'whirl': {
        const k = on ? Math.min(1, (h.tell + h.live - h.t) * 1.5) : clamp(h.t / h.tell) * 0.45, r = h.pullR!;
        const w0 = hex('#c4ecff'), w1 = hex('#36a2e0'), w2 = hex('#0e2e5a'), w3 = hex('#1c76bc'); this.eachDisc(h.x, h.y, r, (x, y, i, d0) => { const dx = x - h.x, dy = y - h.y, d = d0 / r; if (d > 1) return; const arm = (Math.atan2(dy, dx) * 3 / TAU + Math.log(d + 0.06) * 1.9 + this.t * 1.5) % 1, v = (arm + 1) % 1, core = d * r < h.r!; const a0 = k * (1 - d) * 1.15; if (core) { this.over(i, v < 0.3 ? w0 : v < 0.55 ? w1 : w2, k * 0.95); } else if (v < 0.14) this.over(i, w0, Math.min(0.9, a0 * 1.1)); else if (v < 0.42) this.over(i, w3, Math.min(0.7, a0 * 0.75)); });
        if (on) { p.ring(h.x, h.y, h.r! + 1, 1.3, hex('#e8fbff'), 0.8 * k); p.glow(h.x, h.y, r * 0.8, hex('#36a2e0'), 0.25 * k); } break;
      }
      case 'wave': {
        const c = Math.cos(a), s = Math.sin(a), mid = wallAt(h), half = h.w! / 2;
        const foam = hex('#9bdcff'); this.eachBar(0, 0, c, s, mid - half * 2.6, mid + half, 420, (x, y, i, u0, v) => { if (x < -this.W0 / 2 || x > this.W0 / 2 || y < -this.H0 / 2 || y > this.H0 / 2) return; const u = u0 - mid; if (u > half || u < -half * 2.6) return; if (h.gaps!.some(g => Math.abs(v - g.p) < g.w)) return; const n = nz(v * 2 + this.t * 30, u * 3); if (u < -half) { this.over(i, WHITE, n > 0.56 ? 0.4 * (1 + (u + half) / (half * 1.6)) : 0); return; } const q = (u + half) / (half * 2); this.over(i, q > 0.9 ? WHITE : q > 0.72 ? (n > 0.5 ? WHITE : foam) : at(RAMP.water!, 0.3 + q * 0.5 + (n - 0.5) * 0.3), 0.94); });
        break;
      }
      case 'flamearm': { const c = Math.cos(a), s = Math.sin(a), L = h.len!, w = h.w! / 2; this.eachBar(h.x, h.y, c, s, 0, L, w, (x, y, i, u, v0) => { const v = Math.abs(v0); if (u < 0 || u > L || v > w) return; const n = nz(x * 2 - c * this.t * 130, y * 2 - s * this.t * 130); this.over(i, at(RAMP.fire!, clamp(0.95 - (v / w) * 0.6 + (n - 0.5) * 0.8)), 0.85); }); if (!this.low) p.glowLine(h.x, h.y, h.x + c * L, h.y + s * L, 26, hex('#ff7a2a'), 0.45); break; }
      case 'lane': { const c = Math.cos(a), s = Math.sin(a), L = h.len!, w = h.w! / 2, k = 1 - ((h.t - h.tell) / h.live) * 0.5; const l0 = hex('#9be8ff'), l1 = hex('#2f7fcc'); this.eachBar(h.x, h.y, c, s, 0, L, w, (x, y, i, u, v0) => { const v = Math.abs(v0) / w; if (v > 1 || u < 0 || u > L) return; const n = nz(x * 2, y * 2 + this.t * 120); this.over(i, v < 0.35 + n * 0.3 ? WHITE : v < 0.75 ? l0 : l1, k * 0.9); }); break; }
      case 'slam': case 'spike': case 'spikefield': case 'blast': case 'meteor': case 'bolt': case 'breach': break;
    }
  }
  protected under(h: Haz, p: Painter) { // 가이오가's shadow under the water
    const k = clamp(h.t / h.tell), r = 18 + k * 22; this.each(h.x - r * 1.4 - 8, h.y - r - 6, h.x + r * 1.4 + 8, h.y + r + 6, (x, y, i) => { const d = hyp((x - h.x) / 1.35, y - h.y) + (nz(x * 2 + this.t * 20, y * 2) - 0.5) * 8; if (d < r) this.over(i, hex('#06142e'), 0.62); }); p.ring(h.x, h.y, ((this.t * 50) % 54), 1.2, hex('#c4ecff'), 0.5);
  }
  /** Rays, bolts, falling rocks, orbs: over everybody. */
  protected frontHaz(h: Haz, p: Painter) {
    const on = lit(h), a = angleOf(h), R = this.r, L = split(h.look); if (L) { frontLook(this, h, p, L[0], L[1]); return; }
    if (h.look === 'meteor' && !on && h.t > h.tell - 0.5) { const u = (h.tell - h.t) / 0.5, x = h.x + u * 60, y = h.y - u * 200; crystal(p, x, y + 9, 18, 17, 0, ['#1a0a0e', '#3d1012', '#701a14', '#c0401a', '#ff8a2a', '#ffc46a', '#fff0a0']); p.glow(x, y, 34, hex('#ff8a2a'), 0.7); return; }
    if (h.look === 'meteor') { if (!on) { const k = clamp(h.t / h.tell); if (k < 0.5) p.glow(h.x, h.y, 10, hex('#ff8a2a'), 0.2); } return; }
    if (h.k === 'shot') {
      const k = on ? 1 : clamp(h.t / h.tell), [lx, ly] = this.lift(h), hx = h.x + lx, y = h.y - 7 + ly, r = h.r! * k; if (r < 1) return;
      if (h.look === 'shard') { const q = Math.atan2(h.vy!, h.vx!), c = Math.cos(q), s = Math.sin(q), L = 11 * k, w = 4.6 * k, pt = (u: number, v: number) => [hx + c * u - s * v, y + s * u + c * v]; p.poly([pt(L, 0), pt(0, w), pt(-L * 0.8, 0), pt(0, -w)], hex('#6a1a9a')); p.poly([pt(L - 1.5, 0), pt(0, w - 1.6), pt(-L * 0.6, 0)], hex('#ff9af0')); p.poly([pt(L - 1.5, 0), pt(0, -w + 1.6), pt(-L * 0.6, 0)], hex('#d050ff')); p.line(...(pt(L - 3, 0) as [number, number]), ...(pt(-L * 0.4, 0) as [number, number]), WHITE); p.glow(hx, y, 15, hex('#d050ff'), 0.4); return; }
      const c = h.look === 'aura' ? RAMP.electric! : h.look === 'drop' ? RAMP.water! : h.look === 'psyshot' ? RAMP.neon! : RAMP.arcane!, n = Math.sin(this.t * 18 + h.id) * 0.5;
      if (h.look === 'shadow') { p.circle(hx, y, r + 1, (d: number) => (d > 0.82 ? hex('#c684ff') : d > 0.55 ? hex('#481c88') : hex('#120824'))); p.px(hx - 2, y - 3, hex('#ecc8ff')); }
      else p.circle(hx, y, r + 0.5 + n * 0.6, (d: number) => (d < 0.42 ? WHITE : d < 0.72 ? at(c, 0.86) : at(c, 0.6)));
      p.glow(hx, y, r * 2.4, at(c, 0.62), 0.42); if (!this.low) this.each(h.x - r, h.y - r * 0.5, h.x + r, h.y + r * 0.5, (x, yy, i) => { if (hyp(x - h.x, (yy - h.y) * 2) < r) this.over(i, 0xff000000, 0.28); }); return;
    }
    if (!on) return;
    if (this.pen.gpu && (h.look === 'solar' || h.look === 'jet' || h.look === 'icebeam')) { const C = h.look === 'solar' ? RAMP.volt! : h.look === 'jet' ? RAMP.water! : RAMP.ice!; frontLook(this, h, p, 'beam', { ...this.el, ramp: C }); return; }
    if (h.look === 'solar' || h.look === 'jet' || h.look === 'icebeam') {
      const t = h.t - h.tell, k = Math.min(1, t * 14) * Math.min(1, (h.live - t) * 9), c = Math.cos(a), s = Math.sin(a), w = (h.w! / 2) * k, C = h.look === 'solar' ? RAMP.volt! : h.look === 'jet' ? RAMP.water! : RAMP.ice!, L = h.len!, sp = h.look === 'jet' ? 420 : 240, x1 = h.x + c * L, y1 = h.y + s * L, m = this.front, ox = m.ox, oy = m.oy;
      const xa = Math.max(0, Math.floor(Math.min(h.x, x1) - w - ox)), xb = Math.min(this.w, Math.ceil(Math.max(h.x, x1) + w - ox)), ya = Math.max(0, Math.floor(Math.min(h.y, y1) - w - 1 - oy)), yb = Math.min(this.h, Math.ceil(Math.max(h.y, y1) + w - oy));
      mark(m, 0, xa, xb, ya, yb); for (let yy = ya; yy < yb; yy++) for (let xx = xa; xx < xb; xx++) { const dx = xx + ox + 0.5 - h.x, dy = yy + oy + 0.5 - h.y, u = dx * c + dy * s, v = -dx * s + dy * c; if (u < 8 || u > L) continue; const nn = nz(u * 0.9 - this.t * sp, v * 2 + 20), e = (Math.abs(v) + (nn - 0.5) * w * 0.55) / (w * Math.min(1, 0.45 + u / 46)); if (e > 1) continue; m.color[yy * this.w + xx] = e < 0.36 ? WHITE : at(C, clamp(1.08 - e * 0.62 + (nn - 0.5) * 0.25)); }
      p.glowLine(h.x, h.y, h.x + c * 420, h.y + s * 420, w * 2.3, at(C, 0.6), 0.55 * k); p.glow(h.x + c * 14, h.y + s * 14 - 4, 46, at(C, 0.75), 0.7 * k); return;
    }
    if (h.look === 'crystal') { const u = clamp((h.t - h.tell) / h.live), c = Math.cos(a), s = Math.sin(a), d = u * h.len!, x = h.x + c * d, y = h.y + s * d - 6, pt = (q: number, v: number) => [x + c * q - s * v, y + s * q + c * v]; p.beam(x - c * 90, y - s * 90, x, y, h.w! * 0.5, (q: number) => at(RAMP.neon!, 0.3 + q * 0.6), (q: number) => q * 0.8); p.poly([pt(26, 0), pt(4, 9), pt(-18, 5), pt(-18, -5), pt(4, -9)], hex('#3a1470')); p.poly([pt(23, 0), pt(4, 7), pt(-16, 3), pt(-16, 0)], hex('#a050f0')); p.poly([pt(23, 0), pt(4, -7), pt(-16, -4), pt(-16, 0)], hex('#ecc8ff')); p.glow(x, y, 44, hex('#c050ff'), 0.7); return; }
    if (h.look === 'cut') { const r = radiusOf(h), k = 1 - ((h.t - h.tell) / h.live) * 0.45, l = h.half!; p.arc(h.x, h.y - 4, r + h.w! / 2, (u: number) => h.w! * Math.sin(u * PI) ** 0.7, a - l, a + l, (_u: number, v: number) => (v > 0.72 ? WHITE : v > 0.4 ? hex('#ff9af0') : hex('#a02cd8')), (_u: number, v: number) => (0.35 + v * 0.65) * k); p.glow(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, 40, hex('#ff86e6'), 0.4 * k); return; }
    if (h.look === 'bolt') { const seed = h.id * 7 + Math.floor(h.t * 30), rr = new Rng(seed), path = bolt(rr, h.x + rr.range(-30, 30), h.y - 230, h.x, h.y, { jag: 0.18 }); p.polyline(path.map(q => [q[0]! + 1, q[1]!]), hex('#ffd23c')); p.polyline(path.map(q => [q[0]! - 1, q[1]!]), hex('#ffd23c')); p.polyline(path, WHITE); for (const q of forks(rr, path, { count: 4, len: 46 })) p.polyline(q, hex('#fff08a')); for (let i = 2; i < path.length; i += 4) p.glow(path[i]![0]!, path[i]![1]!, 26, hex('#ffe27a'), 0.4); return; }
    if (h.look === 'wave') { const c = Math.cos(a), s = Math.sin(a), u = wallAt(h) + h.w! / 2; for (let v = -280; v < 280; v += 1) { if (h.gaps!.some(g => Math.abs(v - g.p) < g.w)) continue; const n = nz(v * 3 + this.t * 60, 30), l = 9 + n * 9; const x = c * u - s * v, y = s * u + c * v; if (Math.abs(c) > 0.5) { p.dot(x - c * 4 * n, y - l * 0.7, WHITE, 0.9); p.dot(x + c * 2, y - l * 0.3, hex('#c4ecff'), 0.8); } else for (let q = 0; q < l; q++) p.dot(x, y - q, q > l - 2.5 ? WHITE : at(RAMP.water!, 0.35 + (q / l) * 0.5), 0.92); } return; }
    void R;
  }
  /** The lava, the sea or the dark water round the place, its shore, and the flood on it: worked out a quarter a frame (it is most of the picture's cost), shown when it is whole. */
  /** What lies round the ground, moving: one picture of the whole place (so the camera never outruns it), worked out an eighth of its rows a frame, seven or eight pictures a second (the pace of the games' own water).
   * Where the ground ends is kept per row and worked out again only when the ground changes; on dry ground the middle of each row is skipped at once. */
  protected liquid() {
    const W = this.liq.width, H = this.H0, all = this.liqAt < 0, ox = this.liqX, oy = -this.H0 / 2;
    if (!this.liqJob) { if (!all && this.t - this.liqAt < (this.low ? 0.2 : 0.13)) return; this.liqAt = this.t; this.liqJob = { t: this.t, row: 0 }; }
    const J = this.liqJob, y0 = J.row, y1 = all ? H : Math.min(H, y0 + Math.ceil(H / ((this.low ? 12 : 8) * this.H0) / 480)), f = this.f, d = f.def, out = new Uint32Array(this.liqI.data.buffer), t = J.t, sea = SEAS[this.place.info?.sea ?? 'dark']!, lava = sea.kind === 'lava', cloud = sea.kind === 'cloud';
    const rx = d.rx - f.shrink + 22, ry = d.ry - f.shrink * 0.8 + 20, // the props stand on the ground's last steps, nobody else gets there
      R0 = sea.ramp, hot = sea.hot, rim = sea.rim, rim2 = sea.rim2;
    const isles = f.isles, wet = f.water > 0, U = 9; // 1 = the place, 2 = a platform; rows y0 - 9 to y1 + 2 are looked at, two columns to each side
    const MW = W + 4, MH = H + U + 3, mx0 = ox - 2, my0 = oy - U;
    if (!this.liqMask || this.liqMask.length !== MW * MH) { this.liqMask = new Uint8Array(MW * MH); this.liqRows = new Int32Array(MH); }
    const mask = this.liqMask, rows = this.liqRows!, key = `${rx}|${ry}|${wet ? isles.map(s => `${s.x},${s.y},${s.r}`).join(';') : ''}`; if (key !== this.liqKey) { this.liqKey = key; this.liqVer++; } const ver = this.liqVer;
    for (let my = y0; my < y1 + U + 3; my++) {
      if (rows[my] === ver) continue; rows[my] = ver; const wy = my + my0;
      for (let q = 0, m = my * MW; q < MW; q++, m++) {
        const wx = q + mx0, e = hyp(wx / rx, wy / ry); let v = e < 0.94 || (e < 1.07 && e + (nz(wx * 1.3 + 9, wy * 1.3) - 0.5) * 0.11 < 1) ? 1 : 0;
        if (v && wet) for (const s of isles) { const dx = wx - s.x, dy = wy - s.y, r2 = dx * dx + dy * dy; if (r2 < (s.r + 4) * (s.r + 4) && (r2 < (s.r - 3) * (s.r - 3) || Math.sqrt(r2) + (nz(wx * 2, wy * 2) - 0.5) * 5 < s.r + 1)) { v = 3; break; } }
        mask[m] = v;
      }
    }
    const flow = (x: number, y: number) => { const a = nz(x + t * 6, y * 1.35 + t * 2.5), b = nz(x * 1.2 - t * 5 + 60, y * 1.6 + 30); if (lava) return clamp(a * 0.75 + b * 0.6 - 0.04 + Math.sin(t * 1.3 + x * 0.02) * 0.04); if (cloud) return clamp(0.12 + a * 0.62 + b * 0.42 - 0.16); const l = Math.abs(a - b); return l < 0.016 ? 0.74 : l < 0.042 ? 0.52 : 0.3 + (a + b) * 0.12; };
    for (let y = y0; y < y1; y++) {
      const wy = y + oy, row = y * W; let xa = 0, xb = 0; // dry ground shows none of it: the row's middle, surely inside the ground, is left out
      if (!wet) { const u = 0.94 * 0.94 - (wy / ry) * (wy / ry), hx = u > 0 ? Math.floor(rx * Math.sqrt(u)) - 1 : 0; if (hx > 0) { xa = Math.max(0, Math.ceil(-hx - ox)); xb = Math.min(W, Math.floor(hx - ox)); if (xb > xa) out.fill(0, row + xa, row + xb); else xa = xb = 0; } }
      for (let x = 0, i = row, m = (y + U) * MW + 2; x < W; x++, i++, m++) {
        if (x === xa && xb > xa) { x = xb - 1; i = row + x; m = (y + U) * MW + 2 + x; continue; }
        const v = mask[m]!, wx = x + ox, side = (b: number) => (mask[m - MW * (b === 2 ? 6 : 9)]! & b) || (mask[m + 2]! & b) || (mask[m - 2]! & b) || (mask[m + MW * 2]! & b);
        if (v & 1) {
          if (!wet || v & 2) { out[i] = 0; continue; }
          if (mask[m - MW * 4]! & 2) { out[i] = alpha(mask[m - MW * 2]! & 2 ? rim : rim2, f.water); continue; }
          const q = flow(wx, wy); out[i] = side(2) ? alpha(hot, 0.75 * f.water) : alpha(at(R0, q > 0.7 ? 0.72 : q + 0.1), (q > 0.7 ? 0.5 : 0.52) * f.water); continue;
        }
        if (mask[m - MW * 7]! & 1) { out[i] = mask[m - MW]! & 1 ? rim2 : mask[m - MW * 5]! & 1 ? rim : rim2; continue; }
        out[i] = side(1) ? (nz(wx * 2 + t * 12, wy * 2) > 0.44 ? hot : at(R0, 0.75)) : at(R0, flow(wx, wy));
      }
    }
    J.row = y1; if (y1 < H) return; this.liqJob = null; this.pen.fresh(this.liq, this.liqI);
  }
  /** Its sheet: the picture and where each gesture lies in it (a raid's boss has more of them than the same Pokemon at a trainer's side). */
  protected sheetOf(form: string, _boss: boolean): [string, Record<string, number[]>] | null { const id = legendSheet(form); return id ? [`${BASE}legend/mons/${id}.png`, MONS[id]![1]] : null; }
  protected sprite(form: string, anim: string, time: number, face: number, x: number, y: number, o: { a?: number; tint?: number; flash?: boolean; loop?: boolean; k?: number; clip?: number; boss?: boolean; who?: object; shiny?: boolean; beat?: Beat } = {}) {
    if (this.solid) { if (o.boss) { o.shiny = this.f.bossMon?.shiny; if (this.f.over === 'win') anim = 'down'; } const n = this.mons.draw(this.pen, form, anim, time, this.t, face, x, y, x - this.ground.ox, y - this.ground.oy, o.boss ? { ...o, k: this.bodyK(form) } : o); if (n) return n; }
    const g = this.pen, k = o.k ?? 1, sh = this.sheetOf(form, !!o.boss); if (!sh) return this.follower(form, time, face, x, y, o);
    const im = pic(sh[0]); if (!ok(im)) return 0; const S = sh[1], q = S[anim] ?? (anim === 'roar' ? S.rumble ?? S.swell ?? S.rotate : anim === 'hurt' || anim === 'charge' ? S.charge ?? S.idle : anim === 'shoot' || anim === 'swing' ? S.shoot ?? S.attack : null) ?? S.idle ?? S.walk!;
    const [w, h, ax, ay, rows, top] = q as [number, number, number, number, number, number], d = q.slice(7), sum = d.reduce((s, v) => s + v, 0); let u = time * 60, i = 0; if (o.loop === false) u = Math.min(u, sum - 1); else u %= sum; while (i < d.length - 1 && u >= d[i]!) u -= d[i++]!;
    const row = rows === 1 ? 0 : ((Math.round((PI / 2 - face) / (PI / 4)) % 8) + 8) % 8, X = Math.round(x - this.ground.ox - ax * k), Y = Math.round(y - this.ground.oy - ay * k), hh = o.clip ? Math.min(h, Math.max(0, ay + o.clip)) : h;
    this.blit(g, im, i * w, top + row * h, w, hh, X, Y, w * k, hh * k, o); return ay;
  }
  protected blit(g: Pen, im: CanvasImageSource, sx: number, sy: number, w: number, h: number, X: number, Y: number, W: number, H: number, o: { a?: number; tint?: number; flash?: boolean; flip?: boolean }) {
    if (w < 1 || h < 1) return; g.sprite(im, sx, sy, w, h, X, Y, W, H, o.a ?? 1, !!o.flip, o.flash ? 0xffffff : o.tint === undefined ? -1 : o.tint & 0xffffff);
  }
  protected follower(form: string, time: number, face: number, x: number, y: number, o: { k?: number }) {
    const k = o.k ?? 1, s = followerSprite(form) ?? followerSprite(species(species(form).baseSpecies).id); if (!s) return 0; const im = pic(s.url); if (!ok(im)) return 0;
    const q = ((Math.round(face / (PI / 2)) % 4) + 4) % 4, f = s.frame((['right', 'down', 'left', 'up'] as const)[q]!, Math.floor(time * 6), false); this.blit(this.pen, im, f.sx, f.sy, s.w, s.h, Math.round(x - this.ground.ox - (s.w * k) / 2), Math.round(y - this.ground.oy - (s.h - 5) * k), s.w * k, s.h * k, { ...o, flip: f.flip }); return 0;
  }
  protected hero(x: number, y: number, face: number, o: { a?: number; tint?: number; flash?: boolean } = {}, still = false) {
    const im = pic(`${BASE}town/chars/hero_${this.look}.png`); if (!ok(im)) return; const h = this.f.hero, v = hyp(h.vx, h.vy), q = ((Math.round(face / (PI / 2)) % 4) + 4) % 4, row = [ROWS.right, ROWS.down, ROWS.left, ROWS.up][q]!, col = still || v < 14 ? 0 : [3, 4, 5, 4][Math.floor(this.t * 9) % 4]!, fs = im.naturalWidth / 6;
    const g = this.pen, deep = this.f.wet(x, y) ? 4 : 0; this.blit(g, im, col * fs, row * fs, fs, fs - deep, Math.round(x - this.ground.ox - 16), Math.round(y - this.ground.oy - 28 + deep), 32, 32 - deep, o);
  }
  protected shadow(x: number, y: number, r: number, a = 0.34) { this.each(x - r, y - r * 0.45, x + r, y + r * 0.45, (px, py, i) => { if (hyp(px - x, (py - y) / 0.42) < r) this.over(i, 0xff000000, a); }); }

  /** 그래픽 「보통」 and below: the effects are painted anew every other picture, people and Pokemon every time (what is written meanwhile is never shown: the next picture empties the layers). */
  half = false; protected again = false; private turn = 0;
  protected halve() { this.again = this.half && this.pen.gpu && (this.turn ^= 1) === 1; }
  draw() {
    this.halve(); const g = this.pen, f = this.f, b = f.boss, h = f.hero, R = this.r, w = this.w, H = this.h;
    const sh = this.shake > 0.3 ? this.shake : 0, cx = Math.round(clamp(this.cam.x + (sh ? R.range(-sh, sh) : 0), -this.W0 / 2, this.W0 / 2 - w)), cy = Math.round(clamp(this.cam.y + (sh ? R.range(-sh, sh) * 0.8 : 0), -this.H0 / 2 - this.top, this.H0 / 2 + this.foot * 0.85 - H));
    this.wipe(); for (const fr of [this.ground, this.front]) { fr.ox = cx; fr.oy = cy; }
    g.begin(); this.warm(); g.fillStyle = '#0a0608'; g.fillRect(0, 0, w, H);
    const at0 = this.place, im = pic(`${BASE}${at0.dir}/places/${at0.id}.png`); if (ok(im)) g.drawImage(im, -this.W0 / 2 - cx, -this.H0 / 2 - cy);
    this.liquid(); g.drawImage(this.liq, this.liqX - cx, -this.H0 / 2 - cy); if (this.clear) { g.fillStyle = 'rgba(14,13,30,0.5)'; g.fillRect(0, 0, w, H); } this.behind(g, cx, cy);
    // ---- the ground's frame
    let p = painterFor(this.ground);
    for (const m of this.marks) { if (m.t < 0) continue; const u = m.t / m.life; if (m.k === 'wave') p.ring(m.x, m.y, 4 + m.r * (1 - (1 - u) ** 2.4), 2.4 * (1 - u) + 0.8, m.c, 1 - u); else if (m.k === 'ripple') { const r = m.r * (1 - (1 - u) ** 2); this.each(m.x - r, m.y - r * 0.62, m.x + r, m.y + r * 0.62, (x, y, i) => { const d = hyp(x - m.x, (y - m.y) / 0.6); if (Math.abs(d - r) < 1.1 || Math.abs(d - r * 0.66) < 0.8) this.over(i, m.c, 0.8 * (1 - u)); }); } else this.stain(g, m, u, cx, cy); }
    if (!this.again) this.hazards(p); p = painterFor(this.ground); if (this.clear && !b.gone && !f.clones.length) p.glow(...this.mid(26), Math.max(74, (this.partsOf(b)?.rx ?? 0) * 1.9), WHITE, 0.17);
    if (!b.gone) { if (!f.clones.length) this.shadow(b.x, b.y + 1, Math.max(f.def.body, (this.partsOf(b)?.rx ?? 0) * 0.95) * (0.95 - b.air * 0.35), 0.34 + b.air * 0.1); else for (const c of f.clones) if (c.real) this.shadow(c.x, c.y + 1, 15); }
    this.underFolk(); for (const t of f.things) this.shadow(t.x, t.y + 1, 11);
    p = painterFor(this.ground); this.glows.draw(p); this.footing(p);
    this.paint(g, 0);
    // ---- everybody, from the back to the front
    const list: { y: number; d: () => void }[] = []; const pl = at0.info, pi = pic(`${BASE}${at0.dir}/places/${at0.id}_props.png`);
    if (pl && ok(pi)) for (const [k, x, y] of pl.props) { const c = pl.cut[k]!; list.push({ y, d: () => g.drawImage(pi, c[0]!, c[1]!, c[2]!, c[3]!, Math.round(x - c[2]! / 2 - cx), Math.round(y - c[3]! - cy), c[2]!, c[3]!) }); }
    const bob = this.bob(), beat = this.solid && !b.gone && !f.over ? beatOf(f.haz, b.x, b.y, f.def.body + 16) : null; this.look2 = beat && beat.way !== null && b.anim !== 'walk' && !b.exposed && (beat.beat.due < 0.6 || beat.beat.since < 0.35 || beat.beat.hold) ? beat.way : null;
    for (const t of f.things) { list.push({ y: t.y, d: () => { const im = thingPic(t.look); if (t.flash > 0.03 && Math.floor(this.t * 30) % 2) g.globalAlpha = 0.5; const up = Math.min(1, (f.t - t.born) * 4); g.drawImage(im, 0, 0, 44, Math.max(1, Math.round(56 * up)), Math.round(t.x - 22 - cx), Math.round(t.y + 3 - 56 * up - cy), 44, Math.max(1, Math.round(56 * up))); g.globalAlpha = 1; } }); }
    for (const o of this.ghosts) list.push({ y: o.y - 1, d: () => { const al = 0.5 * (1 - o.t / o.life); if (o.form) this.sprite(o.form, o.anim!, f.t - o.a0!, o.face, o.x, o.y, { a: al, tint: o.col }); else this.hero(o.x, o.y, o.face, { a: al, tint: o.col }); } });
    if (f.clones.length) for (const c of f.clones) list.push({ y: c.y, d: () => { this.sprite(b.form, 'charge', this.t + c.id * 0.13, Math.atan2(h.y - c.y, h.x - c.x), c.x, c.y + bob, { k: this.bossK, boss: true, a: c.real ? 1 : 0.8, who: c }); } });
    else if (!b.gone) list.push({ y: b.y + 4, d: () => { const jit = b.exposed > 0 || f.over === 'win' ? Math.round(Math.sin(this.t * 40)) * (b.exposed > 0 ? 0.4 : 1) : 0; if (b.air > 0.98) return; this.sprite(b.form, b.anim, f.over ? this.t : f.t - b.a0, this.look2 ?? b.face, b.x + jit, b.y + bob - Math.round(b.air * b.air * 190), { k: this.bossK, boss: true, who: b, beat: beat?.beat, loop: b.loop, flash: (!f.over && b.flash > 0.03) || (!f.over && b.safe > 0 && Math.floor(this.t * 16) % 3 === 0 && b.safe > 1.6), a: f.over === 'win' ? 0.9 : b.air > 0.7 ? (1 - b.air) * 3.3 : 1, ...(b.look && Math.floor(this.t * 12) % 4 === 0 ? { tint: at(EL[b.look]!.ramp, 0.7) } : {}) }); } });
    this.folk(list);
    for (const s of this.spikes) if (s.t > 0) list.push({ y: s.y, d: () => this.spike(g, s, cx, cy) });
    list.sort((q, r) => q.y - r.y); for (const l of list) l.d(); this.overFolk(g);
    // ---- the front frame
    p = painterFor(this.front); if (!this.again) { this.dust.draw(p); for (const l of this.live) l.fx.draw(this.front); p = painterFor(this.front);
    for (const q of f.haz) this.frontHaz(q, p); } p = painterFor(this.front); for (const t of f.things) thingAir(this, t, p);
    if (b.ward && f.t < b.ward.until && !b.gone) { const h2 = b.ward.half, c = this.themeRamp(), [X, Y, R1] = this.ringOf(20); p.arc(X, Y, R1, 5, b.face - h2, b.face + h2, (_u: number, v2: number) => (v2 > 0.7 ? WHITE : at(c, 0.8)), 0.8); p.glowRing(X, Y, R1, 12, at(c, 0.65), 0.25); }
    // a hard shell (all damage cut): six plates of light turning round it, a dot runs along each edge
    if (b.dr && f.t < b.dr.until && !b.gone) { const c = this.themeRamp(), [X, y0, R, Ry] = this.ringOf(18), q0 = this.t * 0.9, k = Math.min(1, (b.dr.until - f.t) * 2); for (let i = 0; i < 6; i++) { const q = q0 + (i / 6) * TAU, q2 = q + TAU / 6, x1 = X + Math.cos(q) * R, y1 = y0 + Math.sin(q) * Ry, x2 = X + Math.cos(q2) * R, y2 = y0 + Math.sin(q2) * Ry, u = (this.t * 1.6 + i * 0.37) % 1; p.line(x1, y1, x2, y2, at(c, 0.82), 0.85 * k); p.glowLine(x1, y1, x2, y2, 8, at(c, 0.6), 0.3 * k); p.circle(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u, 1.5, () => WHITE, k); } p.glow(X, y0, R + 10, at(c, 0.55), 0.18 * k); }
    for (const o of f.fly) { const c = ramp(o.m.type), [ox, oy] = this.flyAt(o); p.circle(ox, oy, 4, (d: number) => (d < 0.5 ? WHITE : at(c, d < 0.8 ? 0.85 : 0.6))); p.glow(ox, oy, 16, at(c, 0.65), 0.5); }
    for (const q of this.rays) { const u = q.t / q.life, k = Math.sin(Math.min(1, u * 2.2 + 0.3) * PI * 0.5) * (1 - u * u); p.beam(q.x0, q.y0, q.x1, q.y1, q.w * k + 1, (_u: number, v: number) => (v < 0.45 ? WHITE : at(q.ramp, 0.95 - v * 0.4)), 1); p.glowLine(q.x0, q.y0, q.x1, q.y1, 18, at(q.ramp, 0.65), 0.6 * k); }
    if (!this.again) { this.parts.draw(p); this.lights.draw(p); }
    if (b.exposed > 0) for (let i = 0; i < 3; i++) { const q = this.t * 4 + (i / 3) * TAU; sparkle(p, b.x + Math.cos(q) * 17, b.y + (this.partsOf(b) ? this.partsOf(b)!.top - 5 : f.def.body > 20 ? -48 : -40) + Math.sin(q) * 5, 3, hex('#ffe066'), WHITE, 0.4); }
    this.overAll(p, cx, cy); if (this.clear && !f.over && this.standing) this.mine(p, h);
    if (this.phone && !f.over) {
      if (!this.clear) this.feet(p, h.x, h.y, h.hp / 100, '#5fdc7c'); if (f.clones.length) for (const c of f.clones) this.toward(p, cx, cy, c.x, c.y - 10, hex('#ffb03c')); else if (!b.gone && b.air < 0.7) this.toward(p, cx, cy, b.x, b.y - 14, hex('#ffb03c')); for (const t of f.things) this.toward(p, cx, cy, t.x, t.y - 10, hex('#ff6a5a'));
      if (this.pick) { const q = this.pick, r2 = 20 + Math.sin(this.t * 9) * 1.5; p.ring(q.x, q.y - 6, r2, 3.4, hex('#140a12'), 0.5); p.ring(q.x, q.y - 6, r2, 1.6, WHITE, 0.95); }
    }
    if (f.weather === 'raindance') for (let i = 0; i < (this.low ? 30 : 80); i++) { const s = (i * 97) % 640, v = (this.t * 420 + i * 61) % (H + 40), x = cx + ((s + this.t * -60 + 6400) % w), y = cy + v - 20; p.line(x, y, x - 1, y + 7, hex('#9bdcff'), 0.45); }
    if (f.weather === 'sandstorm') for (let i = 0; i < 60; i++) { const x = cx + ((i * 71 + this.t * 300) % w), y = cy + ((i * 37 + this.t * 40) % H); p.line(x, y, x + 6, y + 1, hex('#dcc8a2'), 0.4); }
    if (f.weather === 'hail' || f.weather === 'snowscape' || f.weather === 'snow') for (let i = 0; i < 50; i++) p.dot(cx + ((i * 71 + Math.sin(this.t + i) * 10 + 900) % w), cy + ((i * 37 + this.t * 50) % H), WHITE, 0.8);
    for (const n of this.nums) { const u = n.t / 0.9, y = n.y - 16 * (1 - (1 - u) ** 3); p.text(n.s, Math.round(n.x), Math.round(y), n.c, { font: 'big', align: 'center', scale: n.big && u < 0.12 ? 2 : 1, outline: hex('#140a12'), a: u > 0.75 ? (1 - u) * 4 : 1 }); }
    this.paint(g, 1);
    if (this.darkK > 0.02) this.night(g, cx, cy);
    if (this.flash > 0.02 && !this.calm) { g.globalAlpha = Math.min(0.6, this.flash); g.fillStyle = this.flashC; g.fillRect(0, 0, w, H); g.globalAlpha = 1; }
    g.end();
  }
  /** The trainer and their Pokemon (in a raid all four of them): shadows, what lies at their feet, themselves, and who can see in the dark. */
  protected underFolk() { const h = this.f.hero, a = this.f.mon; this.shadow(h.x, h.y + 1, 8); if (a.hp > 0) this.shadow(a.x, a.y + 1, 10); }
  /** Is the one whose eyes these are on their feet? */ protected get standing() { return this.f.hero.hp > 0; }
  protected footing(p: Painter) { const f = this.f, h = f.hero; if (this.clear && !f.over) this.stand(p, h.x, h.y, hex('#5ab4ff')); if (f.guard > 0) { p.ring(h.x, h.y, 26, 2, hex('#8ff0ff'), 0.7); p.glowRing(h.x, h.y, 24, 12, hex('#58d8ff'), 0.4); } }
  /** When the blow or the shot of one of ours falls due: its body plays to that moment. */
  protected orderBeat(a: Ally): Beat | undefined {
    const o = a.order; if (!o || o.m.way === 'self') return undefined; const blow = o.m.way === 'touch'; if (o.gone) return { due: 1e9, since: Math.max(0, o.t - o.next + 0.22), hold: false, blow }; if (o.hits < o.m.hits) return { due: 0.1, since: 0.1, hold: false, blow };
    const b = this.f.boss, d = o.to === 0 && blow ? (hyp(b.x - a.x, b.y - a.y) - this.f.def.body - 8) / 330 : 0; return { due: Math.max(0, o.m.wind - o.t, d), since: 1e9, hold: false, blow };
  }
  protected folk(list: { y: number; d: () => void }[]) {
    const f = this.f, a = f.mon, h = f.hero;
    if (a.hp > 0) list.push({ y: a.y, d: () => { this.sprite(a.form, a.anim, f.t - a.a0, a.face, a.x, a.y, { who: a, shiny: a.mon.shiny, beat: this.orderBeat(a), flash: a.flash > 0.08, loop: a.anim === 'walk' || a.anim === 'idle' }); } });
    if (f.over !== 'lose' || Math.floor(this.t * 6) % 2) list.push({ y: h.y, d: () => { if (h.inv > 0 && h.hurt <= 0 && Math.floor(this.t * 18) % 2) return; this.hero(h.x, h.y - (h.roll > 0 ? Math.round(Math.sin((h.roll / 0.4) * PI) * 5) : 0), h.face, { flash: h.hurt > 0.12 }, f.over !== null); } });
  }
  /** (a raid's giant) what stands behind the place, and what is painted once more over everybody */
  protected behind(_g: Pen, _cx: number, _cy: number) { /* */ }
  protected overFolk(_g: Pen) { /* */ }
  /** Drawn over everything, in the front frame. */
  protected overAll(_p: Painter, _cx: number, _cy: number) { /* a raid's shell and marks */ }
  protected seers(): { x: number; y: number }[] { return [this.f.hero]; }
  darkK = 0; protected nightCv: HTMLCanvasElement | null = null;
  /** The light goes out: only round the trainer, the boss and what is lit can one see. */
  protected night(g: Pen, cx: number, cy: number) {
    const c = (this.nightCv ??= Object.assign(document.createElement('canvas'), { width: this.w, height: this.h })), n = c.getContext('2d')!, f = this.f; n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, this.w, this.h); n.fillStyle = `rgba(4,2,12,${0.86 * this.darkK})`; n.fillRect(0, 0, this.w, this.h); n.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number, r: number) => { for (const [k, a] of [[1, 0.35], [0.8, 0.45], [0.6, 1]] as const) { n.fillStyle = `rgba(0,0,0,${a})`; n.beginPath(); n.arc(x - cx, y - cy, r * k, 0, TAU); n.fill(); } };
    for (const q of this.seers()) hole(q.x, q.y - 8, 74); if (!f.boss.gone) hole(f.boss.x, f.boss.y - 12, 40); for (const h of f.haz) if (h.k === 'circle' && h.t > h.tell * 0.5) hole(h.x, h.y, h.r! + 8); else if (h.k === 'shot') hole(h.x, h.y - 6, h.r! + 9); for (const t of f.things) hole(t.x, t.y - 12, 26); g.fresh(c); g.drawImage(c, 0, 0);
  }
  /** A painted frame goes onto the picture (0 the ground's, 1 the one over everybody; 2 = the ground's once more). Every row of a frame knows the span that was written to (pixelfx's painter keeps it, `each` / `eachF` and the
   * few direct writers `mark` theirs), so only that box is sent. */
  protected paint(g: Pen, slot: number, again = this.again) { const fr = slot === 1 ? this.front : this.ground; if (CHECK) { this.checkSpans(fr, 0); this.checkSpans(fr, 1); } g.layer(slot, fr, this.ground.ox, this.ground.oy, again); }
  /** Empty the layers for a new picture: only what was written. */
  protected wipe() { wipeFrame(this.ground); wipeFrame(this.front); }
  protected warm() { for (const im of waiting) if (this.pen.warm(im)) waiting.delete(im); }
  /** `?e2e` only: is every pixel that holds something inside its row's span? (A writer that forgot to say so would leave pixels that are never shown and never cleared.) */
  private checkSpans(fr: Frame, which: 0 | 1) {
    const A = which ? fr.light : fr.color, a = which ? fr.l0 : fr.c0, b = which ? fr.l1 : fr.c1, w = fr.w, W = window as unknown as { __ptSpans?: { n: number; miss: number; at: string[] } }, R = (W.__ptSpans ??= { n: 0, miss: 0, at: [] }); R.n++;
    for (let y = 0, i = 0; y < fr.h; y++) for (let x = 0; x < w; x++, i++) if (A[i] && (x < a[y]! || x >= b[y]!)) { R.miss++; if (R.at.length < 12) R.at.push(`${fr === this.ground ? 'ground' : 'front'}.${which ? 'light' : 'color'} ${x},${y} t=${this.t.toFixed(2)}`); }
  }
  /** A scorch mark or cracked ground. It only fades, so its shape is worked out once into a small picture of its own, which is then drawn fainter each frame under the ground's frame. */
  protected stain(g: Pen, m: Mark, u: number, cx: number, cy: number, k = 1, cold = false) {
    const scorch = m.k === 'scorch', hot = !scorch && !cold && u < 0.25, ry = scorch ? m.r * 0.8 : m.r, X0 = Math.floor(m.x - m.r), Y0 = Math.floor(m.y - ry), W = Math.max(1, Math.ceil(m.x + m.r) - X0), H = Math.max(1, Math.ceil(m.y + ry) - Y0);
    if (!m.cv || m.hot !== hot) {
      const c = m.cv ?? document.createElement('canvas'); c.width = W; c.height = H; const im = new ImageData(W, H), A = new Uint32Array(im.data.buffer), col = hex(scorch ? '#14080a' : hot ? '#ff8a2a' : '#1a0c0a') & 0xffffff;
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        const wx = X0 + x + 0.5, wy = Y0 + y + 0.5;
        if (scorch) { const d = hyp(wx - m.x, (wy - m.y) / 0.8) / m.r + (nz(wx * 3, wy * 3) - 0.5) * 0.5; if (d < 0.9) A[i] = (col | (Math.round(127.5 * Math.min(1, (0.95 - d) * 3)) << 24)) >>> 0; }
        else { const d = hyp(wx - m.x, wy - m.y) / m.r; if (d < 1 && ck(wx * 1.7, wy * 1.7) < 1.9 * (1.2 - d)) A[i] = (col | (217 << 24)) >>> 0; }
      }
      g.fresh(c, im); m.cv = c; m.hot = hot;
    }
    g.globalAlpha = clamp((1 - u) * k); g.drawImage(m.cv, X0 - cx, Y0 - cy); g.globalAlpha = 1;
  }
  protected spikePic = new Map<string, HTMLCanvasElement>();
  protected spike(g: Pen, s: Spike, cx: number, cy: number) {
    const h = Math.round(s.h / 6) * 6, w = Math.round(s.w / 3) * 3, l = Math.round(s.lean / 3) * 3, key = `${h}|${w}|${l}|${s.ramp[2]}`; let c = this.spikePic.get(key);
    if (!c) { c = document.createElement('canvas'); const W = w + 20, fr = createFrame(W, h + 6), p = painterFor(fr); crystal(p, W / 2, h + 4, h, w, l, s.ramp); c.width = W; c.height = h + 6; c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(fr.color.buffer as ArrayBuffer), W, h + 6), 0, 0); this.spikePic.set(key, c); }
    const up = s.t < 0.07 ? s.t / 0.07 : s.t > s.life - 0.3 ? (s.life - s.t) / 0.3 : 1, vis = Math.max(1, Math.round((h + 6) * up)); g.drawImage(c, 0, 0, c.width, vis, Math.round(s.x - c.width / 2 - cx), Math.round(s.y - vis - cy), c.width, vis);
  }
}
const ROWS = { down: 0, left: 1, up: 2, right: 3 };

