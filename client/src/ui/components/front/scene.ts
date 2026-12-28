// The picture of a 전선 battle (game/games/front): the 전설 보스전's scene (ground frame, front frame, particles) over a drawn field, its Pokemon and foes. The tower defense and the
// autobattle both show their battles with it. Every move's picture is the pixelfx one 시공의 미궁 gives it (maze/moveFx.ts → maze/pxfx.ts); nothing of a move is drawn by hand here.
import fmons from '../../../data/frontmons.json';
import mmons from '../../../data/mazemons.json';
import type { Fight } from '../../../game/legend/engine';
import { cellAt, DIRS, mapH, mapW, open, ready, routeCells, type Battle, type FEvent, type Foe, type Unit } from '../../../game/games/front';
import { ELEMENT, mmove } from '../../../game/games/maze/moves';
import { koMove, koSpecies, species } from '../../../game/dex';
import { ok, pic, Scene } from '../legend/scene';
import { EL } from '../legend/looks';
import { FOE_SHOT, fxOfRecipes, namesOf, need, Px, RECIPES } from '../maze/pxfx';
import { hex, hyp } from '../legend/hexc';
import { at, P, painterFor, Particles, WHITE, type Painter } from '../../../vendor/pixelfx/index.js';

const BASE = import.meta.env.BASE_URL, PI = Math.PI, TAU = PI * 2, clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** Pixels a cell: the field's picture (tools/tdplaces) is drawn at this size. */
export const CELL = 40;
type Sheet = [number, Record<string, number[]>];
const FM = fmons as unknown as Record<string, Sheet>, MM = mmons as unknown as Record<string, Sheet>;
const sheetOf = (sp: string): [string, Sheet] | null => { for (const id of [sp, species(species(sp).baseSpecies).id]) { if (FM[id]) return [`${BASE}front/mons/${id}.png`, FM[id]!]; if (MM[id]) return [`${BASE}maze/mons/${id}.png`, MM[id]!]; } return null; };
const el = (type: string) => EL[ELEMENT[type] ?? 'normal'] ?? EL.normal!;
const X = (x: number) => (x + 0.5) * CELL, Y = (y: number) => (y + 0.5) * CELL + 9;
const AIL_C: Record<string, string> = { par: '#ffe03c', psn: '#c870d4', brn: '#ff8a2a', frz: '#9bdcff' };
/** What the player is about to do, shown on the field. */
export interface Hint { /** cells where the Pokemon in hand may stand */ spots?: [number, number][]; /** cells it would reach from where it is held */ reach?: [number, number][]; /** the Pokemon in hand, over a cell */ ghost?: { form: string; x: number; y: number; dir: number; bad?: boolean } | null; /** a Pokemon out there that is picked */ sel?: number | null;
  /** a Pokemon out there the pointer is over: its reach, faintly */ hover?: number | null; /** circles round a cell (cells): how far a 기술 goes */ rings?: { x: number; y: number; r: number }[]; /** a foe the pointer is over: how far it shoots, its name */ foe?: number | null;
  /** how far every foe that shoots reaches, faintly (while a Pokemon is in hand) */ foeReach?: boolean; /** the roads the foes still to come will take, as moving marks (0 = not shown) */ routes?: number }
interface Shot { name: string; css: string[]; x: number; y: number; tx: number; ty: number; t: number; life: number; land: string[] | null; k: number; id: number; ramp: number[] }
interface Gone { sp: string; x: number; y: number; face: number; t: number; fly: boolean; k: number }
interface Says { s: string; x: number; y: number; t: number; c: string; px: number }
interface Area { cells?: [number, number][]; disc?: [number, number, number]; t: number; life: number; c: number }
/** The picture of a 기술 that has none of its own in 시공의 미궁 (weather, a cheer, a wish): by what it does. */
const PLAIN = { atk: 'self.swords', def: 'self.plate', aspd: 'self.speed', crit: 'self.eye', heal: 'self.dew', taunt: 'self.howl', other: 'self.gleam' };

export class FrontScene extends Scene {
  b: Battle; hint: Hint = {}; /** how far between two steps of the battle the picture is (0-1) */ alpha = 1; px = new Px();
  private bg: HTMLImageElement; private was = new Map<number, { x0: number; y0: number; x1: number; y1: number; face: number; moved: number }>(); private shots: Shot[] = []; private gone: Gone[] = []; private says: Says[] = []; private flashF = new Map<number, number>(); private flashU = new Map<number, number>();
  private tells = new Map<number, number>(); private sid = 1; private amb: string; private areas: Area[] = []; private paths: [number, number][][] | null = null;
  constructor(cv: HTMLCanvasElement, b: Battle, picture: string) {
    const w = mapW(b.map) * CELL, h = mapH(b.map) * CELL, shim = { def: { sp: '', rx: w / 2, ry: h / 2, forms: [], body: 18 }, shrink: 0, isles: [], water: 0, wet: () => false, things: [], fly: [], team: [], clones: [], boss: { x: 0, y: 0, form: 'eevee' }, hero: { x: 0, y: 0 }, haz: [], dark: 0, t: 0, over: null } as unknown as Fight;
    super(cv, shim, 'm', w, h, true); this.b = b; this.bg = pic(picture); this.amb = b.map.theme; this.fetch();
  }
  /** The effects of every move that will be seen, asked for before they are. */
  private fetch() { const l: string[] = []; for (const c of this.b.bench) for (const id of c.mon.moves) { const m = mmove(id); if (m?.fx) l.push(...namesOf(m.way, m.fx)); } l.push('arc.claw', 'foe.burst', 'foe.boom', 'foe.pop', FOE_SHOT.orb!, FOE_SHOT.dorb!, ...Object.values(PLAIN)); need(fxOfRecipes(l)); for (const c of this.b.bench) for (const s of c.mon.stages) this.load(s); for (const s of this.b.spawns) this.load(s.sp); }
  private load(sp: string) { const s = sheetOf(sp); if (s) pic(s[0]); }
  private num(s: string, x: number, y: number, c: string | number, big = false) { if (this.nums.length > (this.low ? 16 : 40)) this.nums.shift(); this.nums.push({ s, x: x + this.r.range(-6, 6), y, t: 0, c: typeof c === 'string' ? hex(c) : c, big }); }
  private say(s: string, x: number, y: number, c = '#ffffff', px = 11) { if (this.says.length > 14) this.says.shift(); this.says.push({ s, x, y, t: 0, c, px }); }
  private play(names: string[], c: Omit<Parameters<Px['play']>[1], 'half'> & { half?: number }, bake: boolean) { return this.px.play(names, { half: 0.9, ...c, bake }); }
  /** A move's picture: from (x, y) at (tx, ty), each way of a move its own place. `k` = how big (a basic attack is small, a 기술 used by hand the biggest), `R` = the width in pixels of what it hits when that is known. False = it has none. */
  private moveFx(move: string, x: number, y: number, tx: number, ty: number, dir: number, k: number, quick: boolean, bake: boolean, R = 0): boolean {
    const m = mmove(move), E = el(m?.type ?? 'Normal'), same = Math.abs(tx - x) + Math.abs(ty - y) < 2, a = same ? Math.atan2(DIRS[dir]![1], DIRS[dir]![0]) : Math.atan2(ty - y, tx - x), d = hyp(tx - x, ty - y);
    const names = m?.fx ? namesOf(m.way, m.fx) : [], css = E.css, c0 = { x, y, tx, ty, a, css, k, quick }; let on = false;
    if (m && names.length) switch (m.way) {
      case 'bolt': { const own = names[0]!, fly = RECIPES[own]?.some(l => l.how === 'shot' || l.how === 'float'); if (fly && !same) { if (this.shots.length > 30) this.shots.shift(); this.shots.push({ name: own, css, x, y: y - 12, tx, ty: ty - 10, t: 0, life: clamp(d / 300, 0.1, 0.32), land: names, k, id: this.sid++, ramp: E.ramp }); on = true; } else on = this.play(names, { ...c0, x: tx, y: ty, r: R || 26, len: 0 }, bake); break; }
      case 'fall': { const r = R || (quick ? 22 : 30); on = this.play(names, { ...c0, x: tx, y: ty, r, len: r }, bake); break; }
      case 'beam': on = this.play(names, { ...c0, r: quick ? 5 : k > 1.2 ? 11 : 8, len: Math.max(30, d), life: quick ? 0.22 : 0.45 }, bake); break;
      case 'dash': on = this.play(names, { ...c0, r: 24, len: Math.max(24, d), dash: true }, bake); break;
      case 'cone': { const r = Math.max(40, d + 12); on = this.play(names, { ...c0, r, len: r, half: 0.5 }, bake); break; }
      case 'burst': { const r = R || clamp(d + 8, 30, 70); on = this.play(names, { ...c0, r, len: r }, bake); break; }
      case 'self': on = this.play(names, { ...c0, r: 24, len: 24 }, bake); break;
      default: { const r = clamp(d, 24, 42); on = this.play(names, { ...c0, r, len: r }, bake); }
    }
    return on;
  }
  /** A Pokemon's attack as it lands: 기술1 small, the charged blow of 기술2 or 기술3 clearly bigger and named. */
  private attack(e: Extract<FEvent, { k: 'atk' }>) {
    const m = mmove(e.move), E = el(m?.type ?? 'Normal'), x = X(e.x), y = Y(e.y), tx = X(e.tx), ty = Y(e.ty), same = Math.abs(tx - x) + Math.abs(ty - y) < 2, u = this.b.units.find(q => q.id === e.u), d = hyp(tx - x, ty - y), quick = e.slot <= 1, k = quick ? 0.72 : e.slot === 2 ? 1 : 1.15;
    const on = this.moveFx(e.move, x, y, tx, ty, u?.dir ?? 0, k, quick, e.slot <= 2);
    if (!on && !e.heal && !same) { if (d > 50) this.rays.push({ x0: x, y0: y - 12, x1: tx, y1: ty - 10, t: 0, life: 0.16, ramp: E.ramp, w: quick ? 2 : 3.5 }); else this.burst(tx, ty - 10, 5, 60, E.ramp, P.SPARK, 0.25); }
    if (!quick) { this.lights.add(x, y - 10, 40, at(E.ramp, 0.7), 0.6, 0.3); this.quake(e.slot === 2 ? 1.2 : 2); if (e.slot === 2 && !e.heal) this.say(koMove(e.move), x, y - 30, E.css[5] ?? '#fff', 9); }
  }
  /** A 기술 as it goes off. One that strikes at once shows what it hit (the cells or the circle light up) under the move's own picture; one that lasts or mends shows its picture on the Pokemon and on whom it reaches. */
  private skill(e: Extract<FEvent, { k: 'skill' }>) {
    const b = this.b, u = b.units.find(q => q.id === e.u), s = u?.sk[e.slot - 1], m = mmove(e.move), E = el(m?.type ?? s?.type ?? 'Normal'), x = X(e.x), y = Y(e.y), big = e.slot >= 4, k = big ? 1.35 : 1.15, dir = u?.dir ?? 0;
    for (let i = 0; i < (big ? 3 : 2); i++) this.marks.push({ k: 'wave', x, y: y - 4, r: big ? 46 : 34, t: -i * 0.1, life: 0.45, c: at(E.ramp, 0.85) }); this.lights.add(x, y - 12, big ? 64 : 46, at(E.ramp, 0.75), 0.8, 0.45);
    if (e.slot >= 3) this.say(koMove(e.move), x, y - 36, E.css[5] ?? '#fff', big ? 13 : 11);
    if (e.what === 'blast') {
      const has = (e.to?.length ?? 0) > 0, R = (e.r ?? 0) * CELL, far = s?.blast?.at === 'foe'; let tx = X(e.tx ?? e.x), ty = Y(e.ty ?? e.y), on = false;
      if (R > 0) { const cx = far && has ? tx : x, cy = far && has ? ty : y; this.areas.push({ disc: [cx, cy - 6, R], t: 0, life: 0.55, c: E.fill }); on = this.moveFx(e.move, x, y, cx, cy, dir, k, false, false, R); if (!on) on = this.play(['foe.boom'], { x: cx, y: cy, tx: cx, ty: cy, a: 0, r: R, len: R, css: E.css, k: 1 }, true); }
      else { const cells = (u?.cells ?? []).map(c => [c % b.w, Math.floor(c / b.w)] as [number, number]), [dx, dy] = DIRS[dir]!; if (!s?.blast?.n) this.areas.push({ cells, t: 0, life: 0.55, c: E.fill }); else if (e.to) for (const id of e.to) { const f = b.foes.find(q => q.id === id); if (f) this.areas.push({ disc: [X(f.x), Y(f.y) - 6, 15], t: 0, life: 0.45, c: E.fill }); }
        if (!has || (m && (m.way === 'beam' || m.way === 'cone') && !s?.blast?.n)) { let len = 1; for (const [cx, cy] of cells) len = Math.max(len, (cx - e.x) * dx + (cy - e.y) * dy); tx = x + dx * (len + 0.4) * CELL; ty = y + dy * (len + 0.4) * CELL; }
        on = this.moveFx(e.move, x, y, tx, ty, dir, k, false, false); if (!on && has && e.to) for (const id of e.to.slice(0, 4)) { const f = b.foes.find(q => q.id === id); if (f) this.play(['foe.burst'], { x: X(f.x), y: Y(f.y), tx: X(f.x), ty: Y(f.y), a: 0, r: 22, len: 22, css: E.css, k: 1 }, true); } }
      if (e.got) for (const id of e.got) { const a = b.units.find(q => q.id === id); if (a) this.marks.push({ k: 'wave', x: X(a.x), y: Y(a.y) - 4, r: 22, t: -0.12, life: 0.45, c: hex('#8cf09a') }); }
      if (e.slot === 2) this.say(koMove(e.move), x, y - 30, E.css[5] ?? '#fff', 9);
      this.quake(big ? 4.5 : e.slot === 2 ? 1.2 : 2.5); if (big) { this.flash = Math.max(this.flash, 0.2); this.flashC = E.css[4] ?? '#ffffff'; }
    } else if (e.what !== 'strike' && s) {
      const up = s.up ?? {}, plain = s.heal ? PLAIN.heal : up.atk ? PLAIN.atk : up.def || up.dr || up.res ? PLAIN.def : up.aspd ? PLAIN.aspd : up.crit ? PLAIN.crit : up.taunt ? PLAIN.taunt : PLAIN.other, names = m?.fx ? namesOf(m.way, m.fx) : [plain], c = { x, y, tx: x, ty: y, a: Math.atan2(DIRS[dir]![1], DIRS[dir]![0]), r: 26, len: 26, css: E.css, k };
      if (!this.play(names, c, false)) this.play([plain], c, false);
      if (u && (s.ally || s.heal?.who === 'range')) { const mend = !!s.heal; this.areas.push({ cells: u.cells.map(q => [q % b.w, Math.floor(q / b.w)] as [number, number]), t: 0, life: 0.5, c: mend ? hex('#8cf09a') : E.fill }); for (const a of b.units) if (a !== u && u.cells.includes(a.y * b.w + a.x)) { this.marks.push({ k: 'wave', x: X(a.x), y: Y(a.y) - 4, r: 22, t: 0.08, life: 0.4, c: mend ? hex('#8cf09a') : at(E.ramp, 0.85) }); for (let i = 0; i < 4; i++) this.parts.spawn(P.MOTE, X(a.x) + this.r.range(-8, 8), Y(a.y) - this.r.range(2, 14), 0, -32, 0.55, mend ? '#8cf09a' : E.css[5] ?? '#ffffff', 1); } }
      if (big) this.quake(2);
    }
  }
  /** A rectangle of the ground seen through a colour (the painter's own `rect` dithers what is not solid). */
  private box(x0: number, y0: number, x1: number, y1: number, c: number, a: number) { const w = x1 - x0, h = (y1 - y0) / 2; this.eachBar(x0, (y0 + y1) / 2, 1, 0, 0, w, h, (_x, _y, i, u, v) => { if (u >= 0 && u < w && v >= -h && v < h) this.over(i, c, a); }); }
  /** Cells as one shape: a light fill and a clear line round the whole of it, so that it reads on a road as well as on grass. 언덕 칸 carry a small frame of their own. */
  private shape(cells: [number, number][], c: number, fill: number, edge: number, w = 2) {
    const set = new Set(cells.map(([x, y]) => y * 64 + x));
    for (const [cx, cy] of cells) { const x = cx * CELL, y = cy * CELL; this.box(x, y, x + CELL, y + CELL, c, fill);
      if (!set.has((cy - 1) * 64 + cx)) this.box(x, y, x + CELL, y + w, c, edge); if (!set.has((cy + 1) * 64 + cx)) this.box(x, y + CELL - w, x + CELL, y + CELL, c, edge); if (!set.has(cy * 64 + cx - 1)) this.box(x, y, x + w, y + CELL, c, edge); if (!set.has(cy * 64 + cx + 1)) this.box(x + CELL - w, y, x + CELL, y + CELL, c, edge);
      if (cellAt(this.b.map, cx, cy).put === 'high') { const q = 6, e2 = edge * 0.6; this.box(x + q, y + q, x + CELL - q, y + q + 1, c, e2); this.box(x + q, y + CELL - q - 1, x + CELL - q, y + CELL - q, c, e2); this.box(x + q, y + q, x + q + 1, y + CELL - q, c, e2); this.box(x + CELL - q - 1, y + q, x + CELL - q, y + CELL - q, c, e2); } }
  }
  /** A circle on the ground: a thin line and a faint fill. */
  private round(x: number, y: number, r: number, c: number, fill: number, edge: number) { this.eachDisc(x, y, r, (_x, _y, i, d) => this.over(i, c, d > r - 2 ? edge : fill)); }
  /** The roads the foes still to come will walk, as marks that run along them. */
  private roads(p: Painter, k: number) {
    const b = this.b; if (!this.paths) this.paths = b.routes.map(r => routeCells(r)); const live = new Set<number>(); for (let i = b.si; i < b.spawns.length; i++) live.add(b.spawns[i]!.route);
    for (const ri of live) { const cs = this.paths[ri]; if (!cs || cs.length < 2) continue; const n = cs.length - 1, c = hex('#ff5a50');
      for (let j = 0; j < n; j++) { const u = j + ((((this.t * 1.2) % 1) + 1) % 1), i = Math.max(0, Math.min(n - 1, Math.floor(u))), f = u - i; if (u >= n) continue; const [ax, ay] = cs[i]!, [bx, by] = cs[i + 1]!, x = X(ax + (bx - ax) * f), y = Y(ay + (by - ay) * f) - 4, dx = bx - ax, dy = by - ay, px = -dy, py = dx;
        p.poly([[x + dx * 6, y + dy * 6], [x - dx * 3 + px * 5, y - dy * 3 + py * 5], [x - dx * 3 - px * 5, y - dy * 3 - py * 5]], hex('#140a12'), k); p.poly([[x + dx * 4, y + dy * 4], [x - dx * 2 + px * 3, y - dy * 2 + py * 3], [x - dx * 2 - px * 3, y - dy * 2 - py * 3]], c, k); } }
  }
  /** What happened in a step of the battle, as light and dust. */
  tell(ev: FEvent[]) {
    const R = this.r, b = this.b;
    for (const e of ev) switch (e.k) {
      case 'place': this.puff(X(e.x), Y(e.y), 8, 40, '#d8d0c0', 2.5); this.marks.push({ k: 'wave', x: X(e.x), y: Y(e.y), r: 26, t: 0, life: 0.4, c: hex('#ffffff') }); break;
      case 'retreat': this.puff(X(e.x), Y(e.y), 7, 36, e.down ? '#b08080' : '#d0d8e0', 2.5); if (e.down) { this.gone.push({ sp: e.form, x: X(e.x), y: Y(e.y), face: PI / 2, t: 0, fly: false, k: 1 }); this.flash = Math.max(this.flash, 0.12); this.flashC = '#ff5a50'; } break;
      case 'atk': this.attack(e); break;
      case 'skill': this.skill(e); break;
      case 'hit': { const E = el(e.type), x = X(e.x), y = Y(e.y); this.flashF.set(e.f, 0.09); if (e.n > 0) this.num(String(e.n) + (e.crit ? '!' : ''), x, y - 22, e.crit ? '#ffe27a' : e.eff > 1 ? '#ffffff' : e.eff < 1 ? '#a8b0c0' : '#f4f0e8', e.crit); if (!this.low || R.next() < 0.5) this.burst(x, y - 10, e.crit ? 5 : 2, 55, E.ramp, P.SPARK, 0.22); break; }
      case 'heal': if (e.n > 0) { const x = X(e.x), y = Y(e.y); this.num('+' + e.n, x, y - 22, '#8cf09a'); for (let i = 0; i < 3; i++) this.parts.spawn(P.MOTE, x + R.range(-8, 8), y - R.range(2, 14), 0, -30, 0.5, '#8cf09a', 1); } break;
      case 'hurt': { const x = X(e.x), y = Y(e.y); this.flashU.set(e.u, 0.09); if (e.n > 0) this.num(String(e.n), x, y - 24, '#ff8a7a'); break; }
      case 'fatk': { const E = el(e.type), x = X(e.x), y = Y(e.y), tx = X(e.tx), ty = Y(e.ty), a = Math.atan2(ty - y, tx - x);
        if (e.far) { if (this.shots.length > 30) this.shots.shift(); this.shots.push({ name: FOE_SHOT.dorb!, css: E.css, x, y: y - 10, tx, ty: ty - 10, t: 0, life: clamp(hyp(tx - x, ty - y) / 240, 0.12, 0.4), land: null, k: 0.8, id: this.sid++, ramp: E.ramp }); }
        else if (!this.play(['arc.claw'], { x, y, tx, ty, a, r: 22, len: 22, css: E.css, k: 0.7, quick: true }, true)) this.burst(tx, ty - 10, 3, 50, E.ramp, P.SPARK, 0.2); break; }
      case 'spawn': this.marks.push({ k: 'wave', x: X(e.x), y: Y(e.y), r: 20, t: 0, life: 0.35, c: hex('#ff8a7a') }); break;
      case 'kill': { const w = this.was.get(e.f), f = b.foes.find(q => q.id === e.f); this.gone.push({ sp: e.sp, x: X(e.x), y: Y(e.y), face: w?.face ?? PI / 2, t: 0, fly: !!f?.fly, k: e.tier === 3 ? 1.5 : e.tier === 2 ? 1.2 : 1 }); this.puff(X(e.x), Y(e.y), e.tier > 1 ? 9 : 5, 34, '#c8c0b8', 2.4); if (e.bonus) { this.say('잡았다!', X(e.x), Y(e.y) - 30, '#ffe27a'); this.burst(X(e.x), Y(e.y) - 10, 12, 80, EL.gold?.ramp ?? EL.volt!.ramp, P.STAR, 0.6); } if (e.tier === 3) { this.quake(6); this.flash = 0.4; this.flashC = '#fff'; } this.was.delete(e.f); break; }
      case 'leak': if (e.n > 0) { this.flash = Math.max(this.flash, 0.3); this.flashC = '#ff3a30'; this.quake(4); this.num('-' + e.n, X(e.x), Y(e.y) - 20, '#ff5a50', true); } this.was.delete(e.f); break;
      case 'pass': this.say('지나갔다…', X(e.x), Y(e.y) - 26, '#c8c8d8'); this.was.delete(e.f); break;
      case 'fall': this.was.delete(e.f); this.puff(X(e.x), Y(e.y), 6, 30, '#40404c', 2.6); this.say('구덩이!', X(e.x), Y(e.y) - 22, '#ffe27a'); break;
      case 'ail': { const x = X(e.x), y = Y(e.y), c = AIL_C[e.ail] ?? '#fff'; for (let i = 0; i < 4; i++) this.parts.spawn(P.MOTE, x + R.range(-8, 8), y - R.range(4, 18), 0, -22, 0.45, c, 1); break; }
      case 'cost': if (e.n > 0) this.num('+' + e.n, X(e.x), Y(e.y) - 30, '#7ad0ff'); break;
      case 'boom': { const E = el(e.type), x = X(e.x), y = Y(e.y), r = e.r * CELL; if (!this.play([r >= 50 ? 'foe.boom' : e.type === 'Fire' ? 'foe.pop' : 'foe.burst'], { x, y, tx: x, ty: y, a: 0, r, len: r, css: E.css, k: 1 }, true)) this.burst(x, y - 6, 16, 110, E.ramp, P.SPARK, 0.4); this.quake(r >= 50 ? 5 : 3); this.lights.add(x, y - 6, r * 1.6, at(E.ramp, 0.7), 0.6, 0.3); break; }
      case 'phase': { const x = X(e.x), y = Y(e.y); for (let i = 0; i < 3; i++) this.marks.push({ k: 'wave', x, y: y - 8, r: 120, t: -i * 0.15, life: 0.7, c: hex('#ffb05a') }); this.quake(5); this.flash = 0.3; this.flashC = '#ffd0a0'; this.say('사나워졌다!', x, y - 44, '#ffb05a'); break; }
      case 'trap': if (!e.on) this.burst(X(e.x), Y(e.y) - 4, 8, 70, EL.grass!.ramp, P.SPARK, 0.3); break;
      case 'dodge': this.say('회피', X(e.x), Y(e.y) - 30, '#a0f0e0'); break;
      case 'push': this.puff(X(e.x), Y(e.y), 4, 44, '#d8d0c0', 2); break;
      case 'mend': this.marks.push({ k: 'wave', x: X(e.x), y: Y(e.y), r: e.r * CELL, t: 0, life: 0.5, c: hex('#8cf09a') }); break;
      default: break;
    }
  }
  /** Call after every step of the battle: where everybody was and is, for the frames in between. */
  synced() {
    const live = new Set<number>(); for (const f of this.b.foes) { live.add(f.id); const w = this.was.get(f.id); if (!w) { this.was.set(f.id, { x0: f.x, y0: f.y, x1: f.x, y1: f.y, face: 0, moved: -9 }); continue; } w.x0 = w.x1; w.y0 = w.y1; w.x1 = f.x; w.y1 = f.y; const dx = w.x1 - w.x0, dy = w.y1 - w.y0; if (dx * dx + dy * dy > 1e-6) { w.face = Math.atan2(dy, dx); w.moved = this.b.t; } }
    for (const k of this.was.keys()) if (!live.has(k)) this.was.delete(k);
  }
  private at(f: Foe): [number, number, number, boolean] { const w = this.was.get(f.id); if (!w) return [X(f.x), Y(f.y), PI / 2, false]; const a = this.alpha; return [X(w.x0 + (w.x1 - w.x0) * a), Y(w.y0 + (w.y1 - w.y0) * a), w.face, this.b.t - w.moved < 0.12]; }
  /** A frame's worth of time for everything that only is seen. */
  step(dt: number) {
    const R = this.r, b = this.b; this.t += dt; this.stop = Math.max(0, this.stop - dt); this.shake = Math.max(0, this.shake - dt * (8 + this.shake * 3)); this.flash = Math.max(0, this.flash - dt * 1.8);
    this.parts.update(dt); this.dust.update(dt); this.lights.update(dt); this.glows.update(dt); for (const l of this.live) l.fx.update(dt); this.live = this.live.filter(l => !l.fx.done()); this.px.update(dt, () => true);
    for (const l of [this.marks, this.nums, this.rays, this.gone, this.says, this.areas]) for (const s of l) s.t += dt; this.areas = this.areas.filter(s => s.t < s.life); this.marks = this.marks.filter(s => s.t < s.life); this.nums = this.nums.filter(s => s.t < 0.9); this.rays = this.rays.filter(s => s.t < s.life); this.gone = this.gone.filter(s => s.t < 0.5); this.says = this.says.filter(s => s.t < 1.1);
    for (const m of [this.flashF, this.flashU]) for (const [k, v] of m) { if (v - dt <= 0) m.delete(k); else m.set(k, v - dt); }
    for (const s of this.shots) { s.t += dt; if (s.t >= s.life) { if (s.land) { if (!this.play(s.land, { x: s.tx, y: s.ty + 10, tx: s.tx, ty: s.ty + 10, a: Math.atan2(s.ty - s.y, s.tx - s.x), r: 24, len: 0, css: s.css, k: s.k, quick: true }, true)) this.burst(s.tx, s.ty, 4, 55, s.ramp, P.SPARK, 0.22); } else this.burst(s.tx, s.ty, 3, 45, s.ramp, P.SPARK, 0.2); } } this.shots = this.shots.filter(s => s.t < s.life);
    const n = this.low ? 0.4 : 1, go = (rate: number) => R.next() < rate * dt * n;
    for (const f of b.foes) { const [x, y] = this.at(f), mote = (c: string, rate: number, v = -20) => { if (go(rate)) this.parts.spawn(P.MOTE, x + R.range(-7, 7), y - R.range(2, 18), 0, v, 0.5, c, 1); }; if (f.ail.brn > 0) mote('#ff8a2a', 5, -30); if (f.ail.psn > 0) mote('#c870d4', 4); if (f.ail.par > 0) mote('#ffe03c', 4); if (f.ail.frz > 0) mote('#d8f4ff', 3, 8); if (f.d.tier === 3 && go(7)) this.parts.spawn(P.EMBER, x + R.range(-14, 14), y - 4, 0, -30, 0.8, '#ffb05a', 1); if (f.bonus && go(8)) this.parts.spawn(P.STAR, x + R.range(-8, 8), y - R.range(4, 20), 0, -8, 0.5, '#ffe27a', 1); }
    for (const u of b.units) { const x = X(u.x), y = Y(u.y); if (u.g.some(g => g.on > 0) && go(10)) this.parts.spawn(P.MOTE, x + R.range(-9, 9), y - R.range(0, 6), 0, -36, 0.5, at(el(u.types[0]!).ramp, 0.8), 1); for (const k of ['brn', 'psn', 'par', 'frz'] as const) if (u.ail[k] > 0 && go(4)) this.parts.spawn(P.MOTE, x + R.range(-7, 7), y - R.range(4, 18), 0, -20, 0.45, AIL_C[k]!, 1); }
    if (go(5)) { const x = R.range(0, this.w), y = R.range(0, this.h), a = this.amb; if (a === 'meadow' || a === 'forest' || a === 'brook') this.parts.spawn(P.FLAKE, x, y, R.range(-18, -6), R.range(8, 20), 2, R.chance(0.5) ? '#a8d860' : '#f0d878', 1); else if (a === 'snow') this.parts.spawn(P.FLAKE, x, 0, R.range(-14, 4), R.range(24, 44), 5, '#ffffff', 1); else if (a === 'volcano' || a === 'den') this.parts.spawn(P.EMBER, x, y, R.range(4, 14), -R.range(14, 30), 1.8, '#ff9a3a', 1); else if (a === 'desert') this.parts.spawn(P.DUST, 0, y, R.range(50, 90), R.range(-4, 4), 3, '#e8d49a', 1.5); else if (a === 'rift' || a === 'cave' || a === 'ruins') this.parts.spawn(P.MOTE, x, y, 0, -R.range(6, 18), 1.8, a === 'rift' ? '#f0a8ff' : '#a8f0e8', 1); else if (a === 'summit') this.parts.spawn(P.STAR, x, y, 0, 0, 0.9, '#ffffff', 1); }
  }
  private mon(sp: string, anim: string, time: number, face: number, x: number, y: number, o: { a?: number; tint?: number; flash?: boolean; loop?: boolean; k?: number } = {}): number {
    const s = sheetOf(sp); if (!s) return 0; const im = pic(s[0]); if (!ok(im)) return 0; const S = s[1][1], q = S[anim] ?? (anim === 'shoot' ? S.attack : null) ?? S.idle ?? S.walk!, k = o.k ?? 1;
    const [w, h, ax, ay, rows, top] = q as [number, number, number, number, number, number], d = q.slice(7), sum = d.reduce((v, n) => v + n, 0); let u = Math.max(0, time * 60), i = 0; if (o.loop === false) u = Math.min(u, sum - 1); else u %= sum; while (i < d.length - 1 && u >= d[i]!) u -= d[i++]!;
    const row = rows === 1 ? 0 : ((Math.round((PI / 2 - face) / (PI / 4)) % 8) + 8) % 8; this.blit(this.cv.getContext('2d')!, im, i * w, top + row * h, w, h, Math.round(x - ax * k), Math.round(y - ay * k), Math.round(w * k), Math.round(h * k), o); return sum / 60;
  }
  private label(s: string, x: number, y: number, c = '#fff', px = 11) { const g = this.cv.getContext('2d')!; g.font = `700 ${px}px "Galmuri11", "NeoDunggeunmo", sans-serif`; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#140a12'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
  private arrow(p: Painter, x: number, y: number, dir: number, c: number, a = 0.9) { const [dx, dy] = DIRS[dir]!, bx = x + dx * 15, by = y - 9 + dy * 15, px = -dy, py = dx; p.poly([[bx + dx * 5, by + dy * 5], [bx + px * 4, by + py * 4], [bx - px * 4, by - py * 4]], c, a); }
  private bars(p: Painter, u: Unit) {
    const x = X(u.x), y = Y(u.y) + 4, w = 24, k = clamp(u.hp / u.max); p.rect(x - w / 2 - 1, y - 1, w + 2, 5, hex('#140a12')); p.rect(x - w / 2, y, Math.max(1, Math.round(w * k)), 3, hex(k > 0.5 ? '#6ee06a' : k > 0.25 ? '#ffd23c' : '#ff5a50'));
    const slot = open(u, 4) ? 4 : open(u, 3) ? 3 : 2, g = u.g[slot - 2]!, s = u.sk[slot - 1]!, q = g.on > 0 && s.dur > 0 ? clamp(g.on / s.dur) : clamp(g.sp / Math.max(1, s.sp)), full = g.on <= 0 && q >= 1; p.rect(x - w / 2 - 1, y + 4, w + 2, 4, hex('#140a12')); p.rect(x - w / 2, y + 5, Math.max(1, Math.round(w * q)), 2, hex(g.on > 0 ? '#ffb03c' : full ? (Math.floor(this.t * 6) % 2 ? '#ffffff' : '#ffe27a') : '#58b4ec'));
    if (!u.high && u.block > 0) for (let i = 0; i < u.block; i++) { const bx = x + w / 2 + 3, by = y + 5 - i * 4; p.rect(bx - 1, by - 1, 5, 5, hex('#140a12')); p.rect(bx, by, 3, 3, hex(i < u.by.length ? '#ff8a5a' : '#f4f0e8')); }
    let dx = x - 10; for (const a of ['brn', 'psn', 'par', 'frz'] as const) if (u.ail[a] > 0) { p.rect(dx, y + 9, 3, 3, hex(AIL_C[a]!)); dx += 4; } if (u.stun > 0) for (let i = 0; i < 3; i++) { const q2 = this.t * 6 + (i * TAU) / 3; p.dot(x + Math.cos(q2) * 9, Y(u.y) - 30 + Math.sin(q2) * 3, hex('#ffe27a')); }
    for (const sl of [3, 4] as const) if (ready(u, sl) && !(sl === 3 && u.auto3) && !this.b.cfg.auto) { const bob = Math.round(Math.sin(this.t * 6) * 2), yy = Y(u.y) - 40 + bob, c = hex(sl === 4 ? '#ffd23c' : '#7ad0ff'), xx = x + (sl === 4 ? 0 : -9); p.poly([[xx, yy - 5], [xx + 4, yy], [xx, yy + 5], [xx - 4, yy]], hex('#140a12')); p.poly([[xx, yy - 3.5], [xx + 2.6, yy], [xx, yy + 3.5], [xx - 2.6, yy]], c); p.glow(xx, yy, 10, c, 0.5); }
  }
  private foeBar(p: Painter, f: Foe, x: number, y: number) {
    const boss = f.d.tier === 3, w = boss ? 44 : f.d.tier === 2 ? 28 : 20, top = y - (boss ? 50 : f.d.tier === 2 ? 34 : 26) - (f.fly ? 10 : 0); if (f.hp >= f.max && f.d.tier === 1) return; const k = clamp(f.hp / f.max);
    p.rect(x - w / 2 - 1, top - 1, w + 2, boss ? 6 : 5, hex('#140a12')); p.rect(x - w / 2, top, Math.max(1, Math.round(w * k)), boss ? 4 : 3, hex(f.bonus ? '#ffe27a' : boss ? '#ff9a3a' : f.d.tier === 2 ? '#ffb03c' : '#ff6a5a'));
    let dx = x - 8; for (const a of ['brn', 'psn', 'par', 'frz'] as const) if (f.ail[a] > 0) { p.rect(dx, top + (boss ? 6 : 5), 3, 3, hex(AIL_C[a]!)); dx += 4; } if (f.stun > 0) for (let i = 0; i < 3; i++) { const q = this.t * 6 + (i * TAU) / 3; p.dot(x + Math.cos(q) * 8, top - 4 + Math.sin(q) * 3, hex('#ffe27a')); }
  }
  override draw() {
    const c2 = this.cv.getContext('2d')!, b = this.b, R = this.r, w = this.w, H = this.h, sh = this.shake > 0.3 && !this.calm ? this.shake : 0, ox = sh ? Math.round(R.range(-sh, sh)) : 0, oy = sh ? Math.round(R.range(-sh, sh) * 0.7) : 0, hint = this.hint;
    this.wipe(); for (const fr of [this.ground, this.front]) { fr.ox = 0; fr.oy = 0; } c2.setTransform(1, 0, 0, 1, 0, 0); c2.imageSmoothingEnabled = false; c2.globalAlpha = 1; c2.globalCompositeOperation = 'source-over'; c2.fillStyle = '#0a0810'; c2.fillRect(0, 0, w, H); c2.translate(ox, oy);
    if (ok(this.bg)) c2.drawImage(this.bg, 0, 0);
    // ---- on the ground
    let p = painterFor(this.ground);
    if (hint.spots) this.shape(hint.spots, hex('#7ee0ff'), 0.2 + 0.06 * Math.sin(this.t * 5), 0.85);
    if (hint.hover && hint.hover !== hint.sel) { const u = b.units.find(q => q.id === hint.hover); if (u) this.shape(u.cells.map(c => [c % b.w, Math.floor(c / b.w)] as [number, number]), hex('#ffd98a'), 0.12, 0.6, 1); }
    if (hint.reach) this.shape(hint.reach, hex(hint.ghost?.bad ? '#ff6a5a' : '#ffa62a'), 0.26, 0.95);
    if (hint.rings) for (const q of hint.rings) this.round(X(q.x), Y(q.y) - 6, q.r * CELL, hex('#ffe27a'), 0.07, 0.75);
    for (const f of b.foes) { const pick = hint.foe === f.id; if (!(pick || hint.foeReach) || f.d.range <= 0) continue; const [x, y] = this.at(f), r = f.d.range * CELL; if (pick) this.round(x, y - 6, r, hex('#ff5a50'), 0.12, 0.85); else this.eachRing(x, y - 6, r - 1.5, r, (_x, _y, i) => this.over(i, hex('#ff5a50'), 0.5)); }
    for (const q of this.areas) { const u = q.t / q.life, a = (1 - u) * (u < 0.15 ? 0.75 : 0.5); if (q.cells) this.shape(q.cells, q.c, a * 0.8, Math.min(1, a * 1.6)); else if (q.disc) this.round(q.disc[0], q.disc[1], q.disc[2], q.c, a * 0.8, Math.min(1, a * 1.6)); }
    p = painterFor(this.ground); if (hint.routes) this.roads(p, hint.routes);
    for (const m of this.marks) { if (m.t < 0) continue; const u = m.t / m.life; p.ring(m.x, m.y, 3 + m.r * (1 - (1 - u) ** 2.2), 2 * (1 - u) + 0.8, m.c, 1 - u); }
    for (const z of b.zones) { const x = X(z.x), y = Y(z.y) - 6, E = el(z.type), r = z.r * CELL;
      if (z.kind === 'tell') { let t0 = this.tells.get(z.id); if (t0 === undefined) { t0 = Math.max(z.t, 0.05); this.tells.set(z.id, t0); if (this.tells.size > 60) this.tells.delete(this.tells.keys().next().value as number); } const k = clamp(1 - z.t / t0), hot = k > 0.75 && Math.floor(this.t * 14) % 2 === 0; this.eachDisc(x, y, r, (_x, _y, i, d) => { if (d > r - 1.6) this.over(i, hot ? E.hot : E.edge, 0.95); else if (d < r * k) this.over(i, E.fill, 0.42); else this.over(i, E.fill, 0.14); }); }
      else if (z.kind === 'trap') { p.ring(x, y + 6, 8, 1.4, at(E.ramp, 0.8), 0.8); p.ring(x, y + 6, 4 + 2 * Math.sin(this.t * 4 + z.id), 1, at(E.ramp, 0.6), 0.7); }
      else { p.ring(x, y + 4, Math.max(6, r * 0.5), 1.2, at(E.ramp, 0.8), 0.5 + 0.3 * Math.sin(this.t * 10)); } }
    this.px.ground(this.ground); p = painterFor(this.ground);
    for (const u of b.units) { const x = X(u.x), y = Y(u.y), sel = hint.sel === u.id; this.shadow(x, y + 1, 9, 0.32); if (sel) { p.ring(x, y, 15, 1.6, hex('#ffffff'), 0.9); p.ring(x, y, 17 + Math.sin(this.t * 5) * 1.5, 1, hex('#ffe27a'), 0.7); } if (u.g.some(g => g.on > 0)) p.glowRing(x, y, 13, 8, at(el(u.types[0]!).ramp, 0.7), 0.45); this.arrow(p, x, y + 9, u.dir, hex(sel ? '#ffe27a' : '#ffffff'), sel ? 1 : 0.55); }
    for (const f of b.foes) { const [x, y] = this.at(f); this.shadow(x, y + 1, f.d.tier === 3 ? 15 : f.d.tier === 2 ? 10 : 7, f.fly ? 0.2 : 0.32); }
    if (hint.ghost) { const g = hint.ghost; this.arrow(p, X(g.x), Y(g.y) + 9, g.dir, hex(g.bad ? '#ff6a5a' : '#ffe27a'), 1); p.ring(X(g.x), Y(g.y), 14, 1.4, hex(g.bad ? '#ff6a5a' : '#ffffff'), 0.9); }
    this.glows.draw(p); this.paint(c2, this.gC, this.gL);
    // ---- everybody, from the back to the front
    const list: { y: number; d: () => void }[] = [];
    for (const o of this.gone) list.push({ y: o.y, d: () => { const u = o.t / 0.5; this.mon(o.sp, 'hurt', 0.1, o.face, o.x, o.y - u * 6 - (o.fly ? 10 : 0), { a: 1 - u, flash: o.t < 0.08, loop: false, k: o.k }); } });
    for (const u of b.units) list.push({ y: Y(u.y) + 0.5, d: () => { const x = X(u.x), y = Y(u.y), since = b.t - u.at, far = u.sub.where === 'high', atk = since >= 0 && since < 0.42, face = atk && (Math.abs(u.ax - u.x) + Math.abs(u.ay - u.y) > 0.01) ? Math.atan2(u.ay - u.y, u.ax - u.x) : Math.atan2(DIRS[u.dir]![1], DIRS[u.dir]![0]), born = b.t - u.born;
      const tint = u.ail.frz > 0 || u.stun > 0 ? (u.ail.frz > 0 ? hex('#9bdcff') : undefined) : undefined; this.mon(u.form, atk ? (far ? 'shoot' : 'attack') : 'idle', atk ? since : b.t + u.id * 0.37, face, x, y - (born < 0.18 ? Math.round((1 - born / 0.18) * 10) : 0), { loop: !atk, flash: this.flashU.has(u.id), a: u.k.hide ? 0.8 : 1, ...(tint !== undefined ? { tint } : {}) }); } });
    for (const f of b.foes) list.push({ y: Y(f.y), d: () => { const [x, y, face0, moving] = this.at(f), since = b.t - f.at, atk = since >= 0 && since < 0.4, blk = f.by ? b.units.find(q => q.id === f.by) : null, face = blk ? Math.atan2(blk.y - f.y, blk.x - f.x) : face0, k = f.d.tier === 3 ? 1.5 : f.d.tier === 2 ? 1.2 : 1, bob = f.fly ? -10 + Math.round(Math.sin(this.t * 4 + f.id) * 2) : 0;
      this.mon(f.d.sp, atk ? 'attack' : moving ? 'walk' : 'idle', atk ? since : b.t - f.born, face, x, y + bob, { loop: !atk, flash: this.flashF.has(f.id), a: f.hid ? 0.5 : 1, k, ...(f.ail.frz > 0 ? { tint: hex('#9bdcff') } : {}) }); } });
    if (hint.ghost) { const g = hint.ghost; list.push({ y: Y(g.y) + 1, d: () => this.mon(g.form, 'idle', this.t, Math.atan2(DIRS[g.dir]![1], DIRS[g.dir]![0]), X(g.x), Y(g.y), { a: 0.75, ...(g.bad ? { tint: hex('#ff8a7a') } : {}) }) }); }
    list.sort((a, c) => a.y - c.y); for (const l of list) l.d();
    // ---- over everybody
    p = painterFor(this.front); this.dust.draw(p); for (const l of this.live) l.fx.draw(this.front); this.px.front(this.front); p = painterFor(this.front);
    for (const s of this.shots) { const u = s.t / s.life, x = s.x + (s.tx - s.x) * u, y = s.y + (s.ty - s.y) * u - Math.sin(u * PI) * 6, a = Math.atan2(s.ty - s.y, s.tx - s.x); if (!this.px.shot(this.front, s.name, s.css, x, y, a, s.k, s.id)) { p.circle(x, y, 2.5, at(s.ramp, 0.9)); p.glow(x, y, 9, at(s.ramp, 0.7), 0.6); } } p = painterFor(this.front);
    for (const q of this.rays) { const u = q.t / q.life, k = 1 - u * u; p.beam(q.x0, q.y0, q.x1, q.y1, q.w * k + 0.6, (_u: number, v: number) => (v < 0.5 ? WHITE : at(q.ramp, 0.85)), 1); p.glowLine(q.x0, q.y0, q.x1, q.y1, 8, at(q.ramp, 0.65), 0.5 * k); }
    for (const u of b.units) this.bars(p, u); for (const f of b.foes) { const [x, y] = this.at(f); this.foeBar(p, f, x, y); }
    this.parts.draw(p); this.lights.draw(p);
    for (const n of this.nums) { const u = n.t / 0.9, y = n.y - 14 * (1 - (1 - u) ** 3); p.text(n.s, Math.round(n.x), Math.round(y), n.c, { font: n.big ? 'big' : 'mini', align: 'center', scale: n.big && u < 0.12 ? 2 : 1, outline: hex('#140a12'), a: u > 0.7 ? (1 - u) * 3.3 : 1 }); }
    this.paint(c2, this.fC, this.fL);
    for (const s of this.says) { const u = s.t / 1.1; c2.globalAlpha = u > 0.7 ? (1 - u) * 3.3 : 1; this.label(s.s, s.x, s.y - 12 * (1 - (1 - u) ** 3), s.c, s.px); c2.globalAlpha = 1; }
    if (hint.foe) { const f = b.foes.find(q => q.id === hint.foe); if (f) { const [x, y] = this.at(f); this.label(koSpecies(f.d.sp), x, y - (f.d.tier === 3 ? 58 : f.d.tier === 2 ? 42 : 34) - (f.fly ? 10 : 0), '#ffd0c8', 10); } }
    c2.setTransform(1, 0, 0, 1, 0, 0); if (this.flash > 0.02 && !this.calm) { c2.globalAlpha = Math.min(0.4, this.flash); c2.fillStyle = this.flashC; c2.fillRect(0, 0, w, H); c2.globalAlpha = 1; }
  }
}
/** The cell under a point of the canvas (u, v = 0-1 across it), or null outside the field. */
export function cellUnder(b: Battle, u: number, v: number): [number, number] | null { const x = Math.floor(u * mapW(b.map)), y = Math.floor(v * mapH(b.map)); return x >= 0 && y >= 0 && x < mapW(b.map) && y < mapH(b.map) ? [x, y] : null; }
void cellAt; void Particles;
