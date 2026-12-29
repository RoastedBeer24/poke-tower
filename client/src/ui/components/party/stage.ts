// What draws 포켓몬 파티 (docs/party.md): one HD scene (scene/hd.ts) with a stage's own place, its kit of moving bodies, a kit shared by all, the players' Pokemon as sprites, pixelfx sheets as standing pictures, and the words over it on a second canvas.
// A minigame or a board only says each frame WHAT lies where (`View.draw`), out of its state; nothing here knows any rules.
import { HZ, apart, evKey, places, type Base, type Ev, type Guy } from '../../../game/games/party/core';
import { gfxLevel } from '../../gfx';
import { SceneHd, loadStage, readKit, type HdData, type Kit } from '../../scene/hd';
import { HD_TILT, type HdSky } from '../../scene/hdSky';
import { TILT, setTilt } from '../../scene/scene3';
import { vol } from '../../audio';
import type { FxLayer } from '../../fxKit';
import { SEAT } from './look';
import { bulk, celOf, hasAnim, monPicOf, okPic, tallOf } from './mons';

export interface Cam { x: number; y: number; /** px of ground that must be seen across and down */ w: number; h: number; z?: number }
export interface View<S extends Base = Base> {
  /** its place: public/scenes/hd/party_<stage>_2.bin and party_<stage>_kit_2.bin */ stage: string; /** it has a kit */ kit?: boolean;
  light: (s: S) => HdSky;
  cam: (s: S, me: number) => Cam;
  /** everything that isn't the place itself; the players' Pokemon too (`d.guys(s)` draws them the usual way) */ draw: (d: Stage, s: S, me: number) => void;
  /** something that happened: effects, sounds (the common ones are done already: hop, land, bump, shove, hit, splash, out) */ on?: (d: Stage, e: Ev, s: S, me: number) => boolean | void;
  /** drawn over the picture, in its own px (`d.at`) */ over?: (d: Stage, g: CanvasRenderingContext2D, s: S, me: number) => void;
  /** no zoom on the winner at the end */ calm?: boolean; /** other Pokemon it shows (`d.poke`), fetched before it begins */ mons?: string[];
}
const BASE = import.meta.env.BASE_URL + 'party/', S37 = Math.sin(37 * Math.PI / 180);
type FxIndex = Record<string, { layers: FxLayer[] }>;
let index: FxIndex | null = null, asked = false; const imgs = new Map<string, HTMLImageElement>();
const fxImg = (f: string) => { let i = imgs.get(f); if (!i) { i = new Image(); i.src = `${BASE}fx/${f}`; imgs.set(f, i); } return i; };
function wantFx() { if (asked) return; asked = true; void fetch(`${BASE}fx/index.json`).then(r => (r.ok ? r.json() : null)).then((j: FxIndex | null) => { index = j ?? {}; for (const v of Object.values(index)) for (const l of v.layers) fxImg(l.img); }, () => { index = {}; }); }
let common: Kit | null = null, pieces: Kit | null = null; const kits = new Map<string, Kit>(), stages = new Map<string, HdData>();
/** a place with everything that belongs to it, before it is shown */
export async function readyStage(v: { stage: string; kit?: boolean }, mons: string[]): Promise<void> {
  wantFx(); const jobs: Promise<unknown>[] = []; if (!common) jobs.push(readKit('party_common_kit_2').then(k => { common = k; }));
  if (v.stage.startsWith('board_') && !pieces) jobs.push(readKit('party_board_kit_2').then(k => { pieces = k; }));
  if (!stages.has(v.stage)) jobs.push(loadStage(`party_${v.stage}_2`).then(d => { stages.set(v.stage, d); })); if (v.kit !== false && !kits.has(v.stage)) jobs.push(readKit(`party_${v.stage}_kit_2`).then(k => { kits.set(v.stage, k); }));
  for (const m of mons) { const im = monPicOf(m); if (!okPic(im)) jobs.push(new Promise<void>(r => { im.onload = () => r(); im.onerror = () => r(); setTimeout(r, 8000); })); }
  await Promise.all(jobs); while (stages.size > 4) { const k = stages.keys().next().value!; if (k === v.stage) break; stages.delete(k); kits.delete(k); }
}

// ---- sounds: public/party/sfx, else the town's own minigame sounds
interface Boom { name: string; x: number; y: number; z: number; k: number; t: number; loop?: string; tint?: string }
interface Word { s: string; x: number; y: number; z: number; t: number; c: string; px: number; life: number }
export class Stage {
  readonly sc: SceneHd; private g2: CanvasRenderingContext2D; private kit: Kit | null = null; private booms: Boom[] = []; private words: Word[] = []; private seen = new Set<string>(); private shakeV = 0; private camAt: Cam | null = null; private cur = ''; private drawn = 0; private since = 0; private tilt = TILT * 180 / Math.PI;
  /** seconds, going on for ever (what sways and turns) */ t = 0; /** this frame's length */ dt = 0; /** how far between two ticks it is (0-1) */ frac = 0; mons: string[] = []; names: string[] = []; me = 0; /** small corrections of where the others stand (net.ts) */ off: { x: number; y: number; z: number }[] = []; /** seat shown bubbles: what, until */ emote: ({ id: string; till: number } | null)[] = [];
  view: View | null = null; w = 1; h = 1; zoom = 1; private low = 0; private sfx = new Map<string, HTMLAudioElement[]>();
  constructor(readonly cv: HTMLCanvasElement, readonly top: HTMLCanvasElement) { setTilt(HD_TILT); this.sc = new SceneHd(cv); this.g2 = top.getContext('2d')!; this.sc.quality = Math.max(0, gfxLevel()); }
  /** show a place that is ready (`readyStage`) */
  set(v: View, mons: string[], names: string[], me: number) { this.view = v; this.mons = mons; this.names = names; this.me = me; this.booms = []; this.emote = []; this.words = []; this.seen.clear(); this.camAt = null; this.off = []; const d = stages.get(v.stage); if (!d) throw new Error('party stage ' + v.stage); this.kit = kits.get(v.stage) ?? null; if (this.cur !== v.stage) { this.sc.show(d); this.cur = v.stage; } }
  fit(w: number, h: number) { this.w = w; this.h = h; const dpr = Math.min(3, window.devicePixelRatio || 1); if (this.top.width !== Math.round(w * dpr) || this.top.height !== Math.round(h * dpr)) { this.top.width = Math.round(w * dpr); this.top.height = Math.round(h * dpr); } }
  frame(s: Base, dt: number, frac: number) {
    const v = this.view; if (!v || this.w < 2) return; const S = this.sc, dpr = Math.min(3, window.devicePixelRatio || 1); this.t += dt; this.dt = dt; this.frac = s.n > 0 && !(s.end && s.n < s.end + 22) ? frac : 0;
    this.pace(dt); S.sky = v.light(s as never); S.quality = Math.max(0, Math.min(S.quality, gfxLevel() < 0 ? 0 : gfxLevel())) - 0;
    const eye = Math.max(0, this.me), want = this.closing(s, v.cam(s as never, eye)), c = this.camAt ?? { ...want }, k = Math.min(1, dt * 5.5); c.x += (want.x - c.x) * k; c.y += (want.y - c.y) * k; c.w += (want.w - c.w) * k * 0.7; c.h += (want.h - c.h) * k * 0.7; c.z = (c.z ?? 0) + ((want.z ?? 0) - (c.z ?? 0)) * k; this.camAt = c;
    this.zoom = Math.min(this.w / c.w, this.h / (c.h * S37)); this.shakeV *= Math.exp(-dt * 9); const q = this.shakeV > 0.2 ? this.shakeV : 0;
    S.begin(c.x + Math.sin(this.t * 71) * q, c.y + Math.cos(this.t * 83) * q, this.zoom, dpr, this.w, this.h, true, undefined, c.z);
    for (const e of s.ev) { const id = evKey(e); if (this.seen.has(id)) continue; this.seen.add(id); if (!v.on?.(this, e, s as never, eye)) this.usual(e, s); } if (this.seen.size > 400) this.seen = new Set([...this.seen].slice(-120));
    v.draw(this, s as never, eye); this.fx(); S.end({ ghost: false, water: true });
    const g = this.g2; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.top.width, this.top.height); g.setTransform(dpr, 0, 0, dpr, 0, 0); this.tags(g, s); v.over?.(this, g, s as never, eye); this.say(g);
  }
  /** too slow for a while: a step lighter, for this window only */
  private pace(dt: number) { this.since += dt; this.drawn++; if (this.since < 2) return; const f = this.drawn / this.since; this.since = 0; this.drawn = 0; this.low = f < 34 ? this.low + 1 : 0; if (this.low >= 2 && this.sc.quality > 0) { this.sc.quality--; this.low = 0; } }
  /** the last moment: near the winners */
  private closing(s: Base, c: Cam): Cam { if (!s.end || this.view?.calm || s.n < s.end + 45) return c; const p = places(this.score?.(s) ?? s.g.map(() => 0)), win = s.g.filter((g, k) => p[k] === 1 && Math.abs(g.z) < 60); if (!win.length || win.length > 2 || (win.length === 2 && apart(win[0]!, win[1]!) > 120)) return c; const x = win.reduce((a, g) => a + g.x, 0) / win.length, y = win.reduce((a, g) => a + g.y, 0) / win.length; return { x, y: y - 8, w: 150, h: 130, z: win[0]!.z }; }
  score: ((s: Base) => number[]) | null = null;

  // ---- what a view puts down
  /** a body out of the stage's own kit */ thing(name: string, x: number, y: number, z = 0, o: Parameters<SceneHd['thing']>[5] = {}) { if (this.kit) this.sc.thing(this.kit, name, x, y, z, o); }
  /** a body out of the kit all games share (tools/pixtown/party/common.mjs) */ common(name: string, x: number, y: number, z = 0, o: Parameters<SceneHd['thing']>[5] = {}) { if (common) this.sc.thing(common, name, x, y, z, o); }
  /** a body all boards share (tools/pixtown/party/spaces.mjs) */ thing2(name: string, x: number, y: number, z = 0, o: Parameters<SceneHd['thing']>[5] = {}) { if (pieces) this.sc.thing(pieces, name, x, y, z, o); }
  has(name: string) { return !!this.kit?.head.at[name]; }
  lamp(x: number, y: number, z: number, reach = 60, strong = 0.6, warm = 1) { this.sc.more.push([x, y, z, reach, strong, warm]); }
  /** marks on the ground (only where it lies at height 0) */ mark(f: (g: CanvasRenderingContext2D) => void) { this.sc.ground(f); }
  shade(x: number, y: number, rx = 8, ry = 4) { this.sc.blob(x - 8, y - 13, rx, ry); }
  /** any Pokemon anywhere */
  poke(sp: string, x: number, y: number, z: number, anim: string, time: number, face: number, o: { k?: number; loop?: boolean; alpha?: number; flash?: string; me?: boolean; sink?: number } = {}) {
    const im = monPicOf(sp); if (!okPic(im)) return; const c = celOf(sp, anim, time, face, o.loop ?? true), k = o.k ?? 1, w = Math.round(c.w * k), h = Math.round(c.h * k), X = Math.round((x - c.ax * k) * 4) / 4, sink = Math.round(o.sink ?? 0), ay = c.ay * k;
    this.sc.stand([X, y - ay + 1, w, Math.max(2, Math.min(h, h - sink))], y, g => { g.globalAlpha = o.alpha ?? 1; g.drawImage(im, c.sx, c.sy, c.w, c.h, X, y - ay + 1 + sink, w, h); if (o.flash) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.55; g.fillStyle = o.flash; g.fillRect(X, y - ay + 1, w, h); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }, { lift: z, me: o.me });
  }
  /** where a player's Pokemon is drawn right now */
  spot(k: number, g: Guy) { const o = this.off[k], f = this.frac / HZ; return { x: g.x + g.vx * f + (o?.x ?? 0), y: g.y + g.vy * f + (o?.y ?? 0), z: g.z + (g.z > 0.5 ? g.vz * f : 0) + (o?.z ?? 0) }; }
  /** one player's Pokemon as its state says, with the ring of its seat; floor = the height it stands over */
  /** how big each was drawn last (its name stands over that) */ private big: number[] = [];
  guy(s: Base, k: number, o: { floor?: number; ring?: boolean; k?: number; alpha?: number; sink?: number; shadow?: boolean } = {}) {
    this.big[k] = o.k ?? 1; const g = s.g[k]!, p = this.spot(k, g), sp = this.mons[k] ?? 'eevee', T = (s.n + this.frac - g.a0) / HZ, over = s.end > 0 && s.n > s.end + 45, win = over && !g.out && places(this.score?.(s) ?? [])[k] === 1, floor = o.floor ?? 0, up = p.z - floor, r = bulk(sp) * (o.k ?? 1);
    if (o.shadow !== false && up > 1.5 && Math.abs(floor) < 0.5) this.shade(p.x, p.y, r * Math.max(0.45, 1 - up / 90), r * 0.45 * Math.max(0.45, 1 - up / 90)); if (o.ring !== false) this.common((k === this.me ? 'me' : 'seat') + (k % 4), p.x, p.y, floor + 0.35, { k: r / 11, turn: k === this.me ? this.t * 0.7 : 0, glow: 0.35 });
    const jump = win && !hasAnim(sp, 'hop') ? Math.abs(Math.sin(this.t * 5.2 + k)) * 11 : 0, hurt = g.an === 'hurt' && T < 0.14; this.poke(sp, p.x, p.y, p.z + jump, win ? 'hop' : g.an === 'idle' && s.n < 0 ? 'idle' : g.an, win ? this.t : g.an === 'walk' ? T * Math.max(0.7, Math.hypot(g.vx, g.vy) / 60) : T, win ? Math.PI / 2 : g.f, { loop: g.an === 'walk' || g.an === 'idle' || g.an === 'sleep' || win, k: o.k, alpha: o.alpha, sink: o.sink, flash: hurt ? '#fff' : undefined, me: k === this.me });
  }
  guys(s: Base, o: Parameters<Stage['guy']>[2] = {}) { s.g.forEach((g, k) => { if (!g.out) this.guy(s, k, o); }); }
  /** an effect once (public/party/fx, tools/movefx/partyfx.mjs) */
  burst(name: string, x: number, y: number, z = 0, k = 1) { if (this.booms.length < 40) this.booms.push({ name, x, y, z, k, t: 0 }); }
  /** an effect that goes on as long as it is asked for every frame */
  flame(key: string, name: string, x: number, y: number, z = 0, k = 1) { const b = this.booms.find(q => q.loop === key); if (b) { b.x = x; b.y = y; b.z = z; b.k = k; (b as Boom & { on?: number }).on = this.t; } else this.booms.push({ name, x, y, z, k, t: 0, loop: key }); }
  private fx() {
    const keep: Boom[] = []; for (const b of this.booms) { b.t += this.dt; if (b.loop && ((b as Boom & { on?: number }).on ?? this.t) < this.t - 0.12) continue; const def = index?.[b.name]; if (!def) { if (b.t < 1 && !index) keep.push(b); continue; } let live = false;
      for (const L of def.layers) { const u = b.t - L.t; if (u < 0) { live = true; continue; } let f = Math.floor(u * L.fps); if (b.loop || L.loop) f %= L.n; else if (f >= L.n) continue; live = true; const im = fxImg(L.img); if (!okPic(im)) continue; const k = b.k * L.scale, sx = (f % L.cols) * L.w, sy = Math.floor(f / L.cols) * L.h, W = L.w * k, H = L.h * k, X = b.x - L.pivot[0] * k, Y = b.y - L.pivot[1] * k;
        for (const add of [false, true]) this.sc.stand([X, Y, W, H], Math.max(b.y, Y + H * 0.5), g => g.drawImage(im, sx, sy + (add ? L.rows * L.h : 0), L.w, L.h, X, Y, W, H), { lift: b.z, add, dy: 2 }); }
      if (live) keep.push(b); } this.booms = keep; }
  shake(v: number) { this.shakeV = Math.max(this.shakeV, v); }
  sound(name: string, gain = 1) { const v = vol('sfx') * gain; if (v <= 0.01) return; let l = this.sfx.get(name); if (!l) this.sfx.set(name, l = []); let a = l.find(q => q.paused || q.ended); if (!a) { if (l.length >= 4) return; a = new Audio(`${BASE}sfx/${name}.mp3`); l.push(a); } a.volume = Math.min(1, v); a.currentTime = 0; void a.play().catch(() => undefined); }
  /** words that rise off a place: +3, 앗! */ word(s: string, x: number, y: number, z = 26, c = '#fff', px = 17, life = 1) { this.words.push({ s, x, y, z, t: 0, c, px, life }); }
  /** a place of the stage on the screen, css px */ at(x: number, y: number, z = 0) { const p = this.sc.project(x, y, z); return { x: p.x * this.zoom, y: p.y * this.zoom }; }
  /** the ground under a point of the screen (css px from its top left) */ under(px: number, py: number, z = 0) { return this.sc.pickAt(px, py, z); }
  text(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, c = '#fff', line = '#1b1230') { g.font = `800 ${px}px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = Math.max(3, px * 0.24); g.strokeStyle = line; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
  private tags(g: CanvasRenderingContext2D, s: Base) { const intro = s.n < 30; s.g.forEach((q, k) => { if (q.out && !this.emote[k]) return; const p = this.spot(k, q), a = this.at(p.x, p.y, p.z + tallOf(this.mons[k] ?? 'eevee') * (this.big[k] ?? 1) + 6), c = SEAT[k % 4]!; if (!q.out) { if (k === this.me) { const y = a.y - 9 - Math.abs(Math.sin(this.t * 3)) * 3; g.fillStyle = c.c; g.strokeStyle = '#1b1230'; g.lineWidth = 3; g.beginPath(); g.moveTo(a.x - 8, y - 9); g.lineTo(a.x + 8, y - 9); g.lineTo(a.x, y + 2); g.closePath(); g.stroke(); g.fill(); if (intro) this.text(g, '나', a.x, y - 20, 15, c.c); } else if (intro) this.text(g, this.names[k] ?? '', a.x, a.y - 10, 13, c.c); }
    const e = this.emote[k]; if (e) { if (e.till < this.t) this.emote[k] = null; else this.emoteAt?.(g, e.id, a.x, a.y - 26, Math.min(1, (e.till - this.t) * 4)); } }); }
  emoteAt: ((g: CanvasRenderingContext2D, id: string, x: number, y: number, k: number) => void) | null = null;
  private say(g: CanvasRenderingContext2D) { this.words = this.words.filter(w => (w.t += this.dt) < w.life); for (const w of this.words) { const u = w.t / w.life, a = this.at(w.x, w.y, w.z + 22 * (1 - (1 - u) ** 2)); g.globalAlpha = Math.min(1, (1 - u) * 3); this.text(g, w.s, a.x, a.y, w.px * (u < 0.12 ? 0.6 + u * 4 : 1.08), w.c); g.globalAlpha = 1; } }
  /** what every game's events do unless its view does more */
  private usual(e: Ev, s: Base) { const [, k, a, b, c, d] = e as [number, string, number, number, number, number], q = typeof a === 'number' ? s.g[a] : undefined; switch (k) {
    case 'hop': this.sound('hop', 0.5); if (q) this.burst('puff', q.x, q.y, 0, 0.6); break; case 'land': if (q) this.burst('puff', q.x, q.y, Math.max(0, q.z), 0.7); break; case 'bump': this.sound('bump', 0.7); this.burst('bump', b, c, 10, 0.8); break;
    case 'shove': this.sound('swing', 0.6); if (q) this.burst('swipe', q.x + Math.cos(d) * 14, q.y + Math.sin(d) * 14, 8, 0.9); break; case 'hit': this.sound('hit'); this.burst('hit', b, c, 10, 1); if (a === this.me) this.shake(2.4); break;
    case 'splash': this.sound('splash'); this.burst('splash', b, c, -4, 1.1); break; case 'out': this.sound('out', 0.8); break; case 'go': this.sound('go'); break; case 'over': this.sound('over'); break; default: } }
  free() { this.sc.destroy(); setTilt(this.tilt); for (const l of this.sfx.values()) for (const a of l) a.pause(); }
}
