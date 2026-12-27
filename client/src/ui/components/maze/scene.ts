// The picture of 시공의 미궁 (game/games/maze/engine.ts): the 전설 보스전's scene (ground frame, front frame, particles, every attack's look) over a drawn room, its foes and heroes.
import mons from '../../../data/mazemons.json';
import { lit, radiusOf, type Fight, type Haz, type Thing } from '../../../game/legend/engine';
import places from '../../../data/legendplaces.json';
import { BODY, RH, ROLL_T, RW, TAU, type Foe, type Hero, type MEvent, type Mz, type World } from '../../../game/games/maze/engine';
import { ELEMENT, mmove } from '../../../game/games/maze/moves';
import { CELL, GW, ZONE_PICS } from '../../../game/games/maze/rooms';
import { ELITES, ROLES, ZONES } from '../../../game/games/maze/foes';
import { BOONS, FUSIONS, GEM, RARES } from '../../../game/games/maze/boons';
import { EVENTS, type Offer, type Run } from '../../../game/games/maze/run';
import { DEVS, TRIALS } from '../../../game/games/maze/devs';
import devCut from '../../../data/mazedevs.json';
import { species } from '../../../game/dex';
import { itemSrcs } from '../../assets';
import { ok, pic, Scene, SEAS } from '../legend/scene';
import { bits, EL, split, thingAir, thingPic } from '../legend/looks';
import { fxOf } from '../../../game/games/maze/moveFx';
import { FOE_ALL, FOE_SHOT, foeNames, fxOfRecipes, namesOf, need, Px, RECIPES } from './pxfx';
import { hex, hyp } from '../legend/hexc';
import { at, P, painterFor, Particles, WHITE, type Painter } from '../../../vendor/pixelfx/index.js';

const BASE = import.meta.env.BASE_URL, PI = Math.PI, clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), LM = 32;
const MONS = mons as unknown as Record<string, [number, Record<string, number[]>]>;
/** A 최종 보스's room is the boss fights' own place (640 x 480 round (0, 0)), with what stands on it. */
const PLACES = places as unknown as Record<string, { cut: Record<string, number[]>; props: [string, number, number][] }>, W0 = 640, H0 = 480;
/** How big a move's picture is drawn: by its strength, a quick first-place attack smaller still (1 = a middling move; a foe's = 1). */
const powerOf = (z: Mz) => (z.m ? (0.62 + (Math.min(z.m.bp, 150) / 150) * 0.7) * (z.slot === 0 ? 0.8 : 1) : 1);
const sheet = (sp: string) => (MONS[sp] ? sp : MONS[species(species(sp).baseSpecies).id] ? species(species(sp).baseSpecies).id : 'eevee');
const iconPic = (key: string) => pic(itemSrcs(key)[0]!);
const el = (type: string) => EL[ELEMENT[type] ?? 'normal']!;
export const offerIcon = (o: Offer): string => (o.k === 'boon' ? `${BOONS[o.id]!.type}gem` : o.k === 'fus' ? `${GEM[FUSIONS[o.id]!.a].type.toLowerCase()}gem` : o.k === 'rare' ? RARES[o.id]!.icon : o.k === 'move' ? `tm:${o.id}` : o.k === 'item' ? o.id : o.k === 'up' ? 'ppmax' : o.k === 'hp' ? 'hpup' : o.k === 'coin' ? 'amuletcoin' : 'sitrusberry');
export const gateIcon = (g: Run['gate']): string => (g.kind === 'final' ? 'adamantorb' : g.kind === 'boss' ? 'griseousorb' : g.kind === 'shop' ? 'amuletcoin' : g.kind === 'event' ? 'oddkeystone' : g.kind === 'rest' ? 'sitrusberry' : g.prize === 'gem' ? `${GEM[g.t!].type.toLowerCase()}gem` : g.prize === 'move' ? 'tm:tackle' : g.prize === 'item' ? 'leftovers' : g.prize === 'up' ? 'ppmax' : g.prize === 'hp' ? 'hpup' : g.prize === 'coin' ? 'nugget' : 'sitrusberry');

/** How hard the room shakes as a foe's attack of a shape lands. */
const QUAKE: Record<string, number> = { spike: 2.2, blast: 4, fall: 2.8, bolt: 3.5, pillar: 2.5, bloom: 1.8, slam: 7, cut: 1.6, claw: 3, breath: 2, slash: 2.2, beam: 4, vortex: 2 };
export class MazeScene extends Scene {
  g: World; run: Run; me = 0; prompt: string | null = null; aimAt: { x: number; y: number } | null = null; private seaCv: HTMLCanvasElement; private sg: CanvasRenderingContext2D; private seaI: ImageData; private seaAt = -1; private seaCam = { x: 0, y: 0 }; private seaJob: { x: number; y: number; row: number; t: number } | null = null; private hasPit = true; fade = 1; private step2 = 0; hurtT = 0; private dead: { sp: string; anim: string; x: number; y: number; face: number; t: number }[] = [];
  constructor(cv: HTMLCanvasElement, g: World, run: Run, w: number, h: number) {
    const shim = { def: { sp: '', rx: RW / 2, ry: RH / 2, forms: [], body: 18 }, shrink: 0, isles: [], water: 0, wet(this: { water: number; isles: { x: number; y: number; r: number }[] }, x: number, y: number) { return this.water > 0.5 && !this.isles.some(s => hyp(x - s.x, y - s.y) < s.r); }, things: [], fly: [], team: [], clones: [], boss: { x: 0, y: 0, form: 'eevee' }, hero: g.heroes[0], haz: g.haz, dark: 0, t: 0, over: null } as unknown as Fight;
    super(cv, shim, 'm', w, h, true); this.g = g; this.run = run; this.seaCv = document.createElement('canvas'); this.seaCv.width = w + LM * 2; this.seaCv.height = h + LM * 2; this.sg = this.seaCv.getContext('2d')!; this.seaI = new ImageData(w + LM * 2, h + LM * 2); this.enter(g);
  }
  /** Another room: its pictures, nothing left over from the last one. */
  enter(g: World) {
    this.g = g; this.fin = g.room.final ?? null; this.darkK = 0; for (const l of [this.live, this.spikes, this.marks, this.nums, this.rays, this.ghosts, this.dead]) l.length = 0; this.px.clear(); this.begun.clear(); this.parts = new Particles({ seed: 3 }); this.dust = new Particles({ seed: 4 }); this.fade = 1; this.seaAt = -1; this.seaJob = null; this.hasPit = g.room.cells.includes(2);
    if (this.fin) { pic(`${BASE}legend/places/${this.fin}.png`); pic(`${BASE}legend/places/${this.fin}_props.png`); this.monPic(this.fin); } else { pic(`${BASE}maze/${g.room.id}.png`); pic(`${BASE}maze/${g.room.zone}_props.png`); pic(`${BASE}maze/devs.png`); } this.arenaSync();
    for (const h of g.heroes) pic(`${BASE}maze/mons/${sheet(h.b.sp)}.png`); if (!this.fin) for (const w of g.o.waves) for (const [sp] of w) pic(`${BASE}maze/mons/${sheet(sp)}.png`); this.lookAt(1);
    this.fetch();
  }
  /** A 최종 보스's room (null = none): whose place it is. What the boss fights' own drawing asks of a fight is kept in step with the room (`arenaSync`). */
  private fin: string | null = null;
  /** The corner the picture may be moved to at least and at most: a room's lies at (0, 0), a 최종 보스's place round it. */
  private get edge(): [number, number, number, number] { return this.fin ? [-W0 / 2, -H0 / 2, Math.max(-W0 / 2, W0 / 2 - this.w), Math.max(-H0 / 2, H0 / 2 - this.h)] : [0, 0, Math.max(0, RW - this.w), Math.max(0, RH - this.h)]; }
  private arenaSync() {
    const G = this.g, A = G.arena, S = this.f as unknown as { def: { sp: string; rx: number; ry: number; body: number; look?: string; forms: string[] }; shrink: number; isles: unknown[]; water: number; dark: number; t: number; things: Thing[]; clones: { id: number; x: number; y: number; real: boolean; born: number }[]; boss: { x: number; y: number; form: string; anim: string; a0: number; face: number; gone: boolean } };
    if (!this.fin) { if (S.def.sp) { S.def = { sp: '', rx: RW / 2, ry: RH / 2, body: 18, forms: [] }; S.shrink = 0; S.isles = []; S.water = 0; S.dark = 0; S.things = []; S.clones = []; } return; }
    const B = G.foes.find(f => f.d.title); S.def.sp = this.fin; S.def.rx = A?.rx ?? 250; S.def.ry = A?.ry ?? 168; S.def.body = B?.d.body ?? 18; S.def.look = B?.d.el; S.shrink = A?.shrink ?? 0; S.isles = A?.isles ?? []; S.water = A?.water ?? 0; S.dark = A?.dark ? G.t + 1 : 0;
    if (B) { S.boss.x = B.x; S.boss.y = B.y; S.boss.form = B.sp; S.boss.anim = B.anim; S.boss.a0 = B.a0; S.boss.face = B.face; } S.boss.gone = !B || !!A?.hid;
    const at0 = (id: number) => G.foes.find(f => f.id === id); S.things = (A?.things ?? []).flatMap(([id, look, age, left]) => { const f = at0(id); return f ? [{ id, x: f.x, y: f.y, look, hp: f.hp, max: f.max, born: G.t - age, until: G.t + left, flash: f.flash }] : []; }); S.clones = (A?.clones ?? []).flatMap(([id, real]) => { const f = at0(id); return f ? [{ id, x: f.x, y: f.y, real: !!real, born: 0 }] : []; });
  }
  private lookAt(k: number) {
    const h = this.g.heroes[this.me]!, other = this.g.heroes[1 - this.me], look = h.down > 0 && other && other.down <= 0 ? other : h, a = this.aimAt, E = this.edge; let tx = look.x, ty = look.y - 8; if (a) { tx += clamp(a.x - look.x, -160, 160) * 0.16; ty += clamp(a.y - look.y, -120, 120) * 0.16; }
    if (this.fin) { const B = this.g.foes.find(f => f.d.title && f.born <= this.g.t); if (B && !this.g.arena?.hid) { tx = clamp(look.x * 0.66 + B.x * 0.34, look.x - this.w / 2 + 70, look.x + this.w / 2 - 70); ty = clamp(look.y * 0.6 + (B.y - 30) * 0.4, look.y - this.h / 2 + 62, look.y + this.h / 2 - 74); } }
    const x = clamp(tx - this.w / 2, E[0], E[2]), y = clamp(ty - this.h / 2, E[1], E[3]); this.cam.x += (x - this.cam.x) * k; this.cam.y += (y - this.cam.y) * k;
  }
  private num(s: string, x: number, y: number, c: string | number, big = false) { if (this.nums.length > (this.low ? 14 : 34)) this.nums.shift(); this.nums.push({ s, x: x + this.r.range(-5, 5), y, t: 0, c: typeof c === 'string' ? hex(c) : c, big }); }
  /** What happened in the room, as light and dust. */
  tell(ev: MEvent[]) {
    const R = this.r, G = this.g;
    for (const e of ev) switch (e.k) {
      case 'legend': this.hear([e.e]); break;
      case 'live': if (e.h.fin) { this.liveHaz(e.h); break; } if (e.h.look !== 'none' && !e.h.look.startsWith('dash')) { this.asOwner(e.h);
        if (e.h.own >= 0 && this.begin(e.h)) { if (e.h.slot > 0) this.shake = Math.max(this.shake, 2.2); } // a move's own picture (pxfx.ts), in place of its kind's
        else if (e.h.own >= 0) { const s = this.shake, st = this.stop; this.liveHaz(e.h); this.shake = Math.max(s, Math.min(this.shake, e.h.slot === 0 ? s : 3)); this.stop = st; if (e.h.slot === 0) this.flash = 0; } else if (this.begin(e.h)) this.foeLive(e.h); else this.liveHaz(e.h); } break;
      case 'end': if (e.h.fin) { this.endHaz(e.h); break; } if (e.h.look !== 'none' && !e.h.look.startsWith('dash')) { const z = e.h, n = z.own >= 0 ? this.names(z) : null; if (z.own < 0 && z.k !== 'shot' && this.begun.get(z.id)) break;
        if (n && z.k === 'shot') { const E = split(z.look)![1]; if (this.px.play(n, { x: z.x, y: z.y, tx: z.x, ty: z.y, a: Math.atan2(z.vy ?? 0, z.vx ?? 1), r: 30, len: 0, half: 0.9, css: E.css, k: powerOf(z), quick: z.slot === 0 })) break; }
        else if (n && this.begun.get(z.id)) break; this.endHaz(z); } break;
      case 'cast': if (e.slot > 0) { const m = mmove(e.m); if (m) { const E = el(m.type); this.lights.add(e.x, e.y - 8, 34, at(E.ramp, 0.6), 0.5, 0.25); for (let i = 0; i < 7; i++) { const a = R.next() * TAU; this.parts.spawn(P.MOTE, e.x + Math.cos(a) * 15, e.y - 8 + Math.sin(a) * 11, -Math.cos(a) * 46, -Math.sin(a) * 34, 0.3, at(E.ramp, 0.8), 1); } } } break;
      case 'foecast': { const f = G.foes.find(q => q.id === e.id); if (f && e.big) { this.roarAt(f); this.quake(4); } break; }
      case 'hit': {
        if (e.eff === 0) { this.num('0', e.x, e.y - 18, '#a0a8b8'); this.marks.push({ k: 'wave', x: e.x, y: e.y, r: 18, t: 0, life: 0.25, c: hex('#d0d8e6') }); break; }
        const E = el(e.type); if (e.dot) { this.num(`${e.n}`, e.x, e.y - 14, at(E.ramp, 0.72)); break; }
        this.burst(e.x, e.y - 8, e.crit ? 14 : e.slot === 0 ? 5 : 9, e.crit ? 140 : 95, E.ramp, P.SPARK, 0.36); this.lights.add(e.x, e.y - 8, e.crit ? 48 : 28, at(E.ramp, 0.7), 0.55, 0.18); this.parts.spawn(P.STAR, e.x + R.range(-4, 4), e.y - 8 + R.range(-4, 4), 0, 0, 0.14, WHITE, e.crit ? 2 : 1);
        if (e.crit) this.fx('crit', e.x, e.y - 8, { palette: E.ramp }); this.num(`${e.n}${e.crit ? '!' : ''}`, e.x, e.y - 20, e.eff > 1 ? '#ffd84a' : e.eff < 1 ? '#a8b4c8' : WHITE, e.crit);
        if (e.by === this.me) { if (e.slot > 0) { this.stop = Math.max(this.stop, e.crit ? 0.05 : 0.028); this.quake(e.crit ? 3 : 1.6); } else if (e.crit) this.stop = Math.max(this.stop, 0.03); } break;
      }
      case 'kill': { const f = G.foes.find(q => q.x === e.x && q.y === e.y && q.sp === e.sp); this.dead.push({ sp: e.sp, anim: 'hurt', x: e.x, y: e.y, face: f?.face ?? PI / 2, t: 0 }); if (e.boss) this.fx('plasma', e.x, e.y - 6, { palette: el(species(e.sp).types[0]!).ramp }); else this.puff(e.x, e.y - 4, 9, 60, '#d8d0c4', 3.4); this.burst(e.x, e.y - 8, e.boss ? 40 : 12, e.boss ? 190 : 100, el(species(e.sp).types[0]!).ramp); if (e.boss) { this.stop = 0.4; this.flash = 0.7; this.flashC = '#fff'; this.quake(9); } else if (e.elite) { this.stop = 0.1; this.quake(4); } break; }
      case 'spawn': { const c = hex(G.o.defs[e.sp]?.title ? '#ff5a50' : '#ffb0a0'); this.marks.push({ k: 'wave', x: e.x, y: e.y, r: G.o.defs[e.sp]?.title ? 70 : 26, t: 0, life: e.t, c }); break; }
      case 'roll': this.puff(e.x, e.y + 2, 6, 40, '#b0a490', 2.4); break;
      case 'dodge': if (e.i === this.me) { this.num('회피', e.x, e.y - 26, '#9bf8ff'); this.lights.add(e.x, e.y - 8, 36, hex('#78e8ff'), 0.5, 0.3); } break;
      case 'hurt': this.num(`${e.n}`, e.x, e.y - 24, '#ff5a50', true); this.burst(e.x, e.y - 8, 10, 95, el(e.type).ramp); if (e.i === this.me) { this.quake(4); this.flash = 0.16; this.flashC = '#ff2a2a'; this.stop = 0.05; this.hurtT = 0.5; } break;
      case 'block': this.marks.push({ k: 'wave', x: e.x, y: e.y, r: 24, t: 0, life: 0.35, c: hex('#8ff0ff') }); this.lights.add(e.x, e.y - 6, 30, hex('#58d8ff'), 0.5, 0.3); break;
      case 'heal': for (let i = 0; i < 8; i++) this.parts.spawn(P.STAR, e.x + R.range(-9, 9), e.y - R.range(0, 16), R.range(-5, 5), -R.range(18, 40), R.range(0.4, 0.8), hex('#7ee88a'), 1, i * 0.03); this.num(`+${e.n}`, e.x, e.y - 26, '#7ee88a'); break;
      case 'coin': this.num(`+${e.n}`, e.x, e.y - 24, '#ffd84a'); this.parts.spawn(P.STAR, e.x, e.y - 12, 0, -20, 0.3, hex('#ffe27a'), 1); break;
      case 'phase': { const f = G.foes.find(q => q.id === e.id); this.stop = 0.16; this.flash = 0.4; this.flashC = '#fff'; this.quake(8); if (f) { this.roarAt(f); this.fx('plasma', f.x, f.y - 14, { palette: this.elOf(f).ramp }); } break; }
      case 'link': this.fx('manaBurst', e.x, e.y - 10, { palette: EL.rainbow!.css }); this.num('연계!', e.x, e.y - 34, '#fff08a', true); this.stop = 0.06; break;
      case 'clear': this.flash = 0.25; this.flashC = '#fff8d8'; break;
      case 'fx': this.little(e.f, e.x, e.y, e.r, e.x2, e.y2); break;
    }
  }
  private elOf(f: Foe) { return EL[f.d.el] ?? EL.normal!; }
  /** The moves' own pictures: pixelfx effects (pxfx.ts). `begun` = which attacks have theirs playing (false = it had none, or its effects were not there yet: the plain look is drawn). */
  px = new Px(); private begun = new Map<number, boolean>();
  /** A foe's attack lands with a picture of its own: the room shakes and lights up as it would, the rest is the picture's. */
  private foeLive(z: Mz) { const L = split(z.look); if (!L) return; const [st, E] = L, q = QUAKE[st] ?? 2; this.quake(q); if (st === 'slam') this.stop = Math.max(this.stop, 0.035); const r = z.k === 'line' ? 60 : z.r ?? 40, a = z.a ?? 0, d = z.k === 'circle' ? 0 : z.k === 'line' ? z.len! * 0.5 : r * 0.6; this.lights.add(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d - 6, Math.min(120, r * 1.8), at(E.ramp, 0.7), Math.min(0.55, 0.2 + r / 160), 0.3); }
  /** The recipe names of a hero's attack, null if its move has no picture of its own. */
  private names(z: Mz): string[] | null { const [own, ex] = fxOf(z.look); if (!own) return null; const L = split(z.look); return namesOf(z.m?.way ?? (z.k === 'line' ? 'beam' : z.k === 'shot' ? 'bolt' : z.k === 'cone' ? (L?.[0] === 'breath' ? 'cone' : 'arc') : z.tell > 0.2 ? 'fall' : 'burst'), [own, ...ex].join('+')); }
  private begin(z: Mz): boolean {
    const got = this.begun.get(z.id); if (got !== undefined) return got; const L0 = z.own < 0 ? split(z.look) : null, n = z.k === 'shot' ? null : L0 ? foeNames(z.k, L0[0], L0[1], z.r ?? 40) : z.own < 0 ? null : this.names(z), L = n ? L0 ?? split(z.look) : null; let on = false;
    if (n && L) { const r = this.px.ready(n); if (r === false && z.t < 0.3) return true; // its effects are a moment away: nothing else is drawn for it meanwhile
      if (r) on = this.px.play(n, { x: z.x, y: z.y, tx: z.x + (z.k === 'line' ? Math.cos(z.a!) * z.len! : 0), ty: z.y + (z.k === 'line' ? Math.sin(z.a!) * z.len! : 0), a: z.a ?? 0, r: z.k === 'line' ? z.w! / 2 : z.r ?? 40, len: z.k === 'line' ? z.len! : z.r ?? 40, half: z.half ?? 0.9, css: L[1].css, k: powerOf(z), quick: z.slot === 0, haz: z.id, lead: Math.max(0, z.tell - z.t), life: Math.max(0.05, z.tell + z.live - Math.max(z.t, z.tell)), bake: z.own < 0 }); }
    if (this.begun.size > 400) for (const k of this.begun.keys()) { this.begun.delete(k); if (this.begun.size < 200) break; } this.begun.set(z.id, on); return on;
  }
  /** The effects of the heroes' moves, fetched before they are first used (a move learnt in this room too). */
  private fetch() { for (const h of this.g.heroes) for (const id of h.b.moves) { const m = id ? mmove(id) : null; if (m) need(fxOfRecipes(namesOf(m.way, m.fx))); } if (!this.fetched) { this.fetched = true; need(fxOfRecipes([...Object.values(FOE_SHOT), ...FOE_ALL])); } }
  private fetched = false;
  private asOwner(h: Mz) { const f = this.g.foes.find(q => q.id === h.src); if (f) { this.f.boss.x = f.x; this.f.boss.y = f.y; } }
  private roarAt(f: Foe) { for (let i = 0; i < 3; i++) this.marks.push({ k: 'wave', x: f.x, y: f.y - 8, r: 110, t: -i * 0.14, life: 0.6, c: at(this.elOf(f).ramp, 0.85) }); }
  private little(k: string, x: number, y: number, r = 40, x2 = 0, y2 = 0) {
    const R = this.r, wave = (c: string | number, q = r, l = 0.4) => this.marks.push({ k: 'wave', x, y, r: q, t: 0, life: l, c: typeof c === 'string' ? hex(c) : c });
    const [head, tail, own] = k.split('.') as [string, string | undefined, string | undefined], E = EL[tail ?? 'normal'] ?? EL.normal!;
    if (own && (head === 'dash' || head === 'self') && this.px.play(namesOf(head, own), { x, y, tx: head === 'dash' ? x2 : x, ty: head === 'dash' ? y2 : y, a: head === 'dash' ? Math.atan2(y2 - y, x2 - x) : this.g.heroes.find(h => hyp(h.x - x, h.y - y) < 30)?.face ?? 0, r: head === 'dash' ? r : 40, len: hyp(x2 - x, y2 - y), half: 0.9, css: E.css, k: head === 'dash' ? 0.8 + clamp((r - 19) / 6, 0, 1) * 0.45 : 1, dash: head === 'dash' })) return;
    switch (head) {
      case 'dash': { const n = 9; for (let i = 0; i < n; i++) { const u = i / n; bits(this, E, x + (x2 - x) * u, y + (y2 - y) * u - 6, 2, 50, 0.4); } this.lights.add(x2, y2 - 6, 34, at(E.ramp, 0.6), 0.5, 0.3); this.puff(x, y + 2, 5, 50, E.dust); break; }
      case 'self': this.fx('manaBurst', x, y - 8, { palette: E.css }); wave(E.edge, 30); break;
      case 'blast': bits(this, E, x, y - 6, 22, 150, 0.6); wave(E.edge, r * 1.1, 0.35); this.lights.add(x, y, r * 2, at(E.ramp, 0.65), 0.8, 0.35); this.quake(2.5); break;
      case 'arc': { const n = 7, l: [number, number][] = []; for (let i = 0; i <= n; i++) l.push([x + ((x2 - x) * i) / n + (i % n ? R.range(-6, 6) : 0), y - 8 + ((y2 - y) * i) / n + (i % n ? R.range(-6, 6) : 0)]); for (let i = 0; i < n; i++) this.rays.push({ x0: l[i]![0], y0: l[i]![1], x1: l[i + 1]![0], y1: l[i + 1]![1], t: 0, life: 0.16, ramp: EL.volt!.ramp, w: 1.6 }); this.lights.add(x2, y2 - 8, 26, hex('#ffe27a'), 0.7, 0.2); break; }
      case 'steam': for (let i = 0; i < 16; i++) { const a = R.next() * TAU; this.dust.spawn(P.DUST, x, y - 4, Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.2, R.range(0.4, 0.8), '#e8f0f4', R.range(3, 5.5)); } wave('#ffffff', r); break;
      case 'freeze': bits(this, EL.ice!, x, y - 8, 14, 70, 0.5); wave('#d8f4ff', 26); break;
      case 'crack': bits(this, EL.rock!, x, y - 4, 8, 90, 0.4); break;
      case 'curse': bits(this, EL.ghost!, x, y - 10, 14, 80, 0.6); wave('#b080ff', r, 0.4); this.lights.add(x, y - 8, r + 16, hex('#9a5cf0'), 0.7, 0.35); break;
      case 'spread': bits(this, EL.poison!, x, y - 6, 16, 110, 0.6); wave('#e08aff', r, 0.5); break;
      case 'shock': wave('#ffa060', r, 0.35); wave('#ffffff', r * 0.7, 0.25); this.puff(x, y, 12, 90, '#c0a080'); this.quake(3); break;
      case 'exec': this.lights.add(x, y - 8, 40, hex('#ff5a70'), 0.9, 0.25); wave('#ff5a70', 30, 0.25); break;
      case 'sand': for (let i = 0; i < (this.low ? 10 : 26); i++) { const a = R.next() * TAU, d = R.range(0.3, 1) * r; this.dust.spawn(P.DUST, x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.sin(a) * 60, Math.cos(a) * 45, 0.6, '#d8bc88', 2.4); } break;
      case 'blink': case 'dive': this.lights.add(x, y - 8, 30, hex('#e0b0ff'), 0.6, 0.25); for (let i = 0; i < 12; i++) this.parts.spawn(P.STREAK, x + R.range(-8, 8), y - R.range(0, 20), R.range(-20, 20), -R.range(10, 60), 0.3, head === 'dive' ? '#c8a878' : '#e8c8ff', 1); if (head === 'dive') this.puff(x, y, 16, 90, '#a08060', 4); break;
      case 'veil': for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; this.parts.spawn(P.MOTE, x + Math.cos(a) * 14, y - 6 + Math.sin(a) * 10, 0, -18, 0.5, '#9be8ff', 1); } break;
      case 'ping': bits(this, EL.ice!, x, y - 6, 6, 80, 0.3); break;
      case 'call': wave('#ffe07a', r, 0.55); wave('#ffffff', r * 0.6, 0.4); for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; this.parts.spawn(P.MOTE, x + Math.cos(q) * r * 0.5, y - 4 + Math.sin(q) * r * 0.4, 0, -26, 0.6, '#ffe9a0', 1); } break;
      case 'revive': this.fx('manaBurst', x, y - 8, { palette: EL.gold!.css }); wave('#fff0a0', 50, 0.6); break;
    }
  }
  override update(dt: number) {
    this.t += dt; const g = this.g, R = this.r, S = this.f as unknown as { hero: Hero; haz: Haz[]; t: number }; S.hero = g.heroes[this.me]!; S.haz = g.haz; S.t = g.t; this.arenaSync(); this.darkK += ((this.fin && g.arena?.dark ? 1 : 0) - this.darkK) * Math.min(1, dt * 3);
    this.stop = Math.max(0, this.stop - dt); this.shake = Math.max(0, this.shake - dt * (8 + this.shake * 3)); this.flash = Math.max(0, this.flash - dt * 1.6); this.hurtT = Math.max(0, this.hurtT - dt); this.fade = Math.max(0, this.fade - dt * 2.6);
    this.lookAt(1 - Math.exp(-dt * 7)); this.parts.update(dt); this.dust.update(dt); this.lights.update(dt); this.glows.update(dt); for (const l of this.live) l.fx.update(dt); this.live = this.live.filter(l => !l.fx.done());
    if (this.step2 % 60 === 0) this.fetch(); for (const z of g.haz) if (z.own >= 0 && z.k !== 'shot' && z.look !== 'none') this.begin(z); this.px.update(dt, id => g.haz.some(z => z.id === id));
    for (const l of [this.spikes, this.marks, this.nums, this.rays, this.ghosts, this.dead]) for (const s of l) s.t += dt;
    this.spikes = this.spikes.filter(s => s.t < s.life); this.marks = this.marks.filter(s => s.t < s.life); this.nums = this.nums.filter(s => s.t < 0.9); this.rays = this.rays.filter(s => s.t < s.life); this.ghosts = this.ghosts.filter(s => s.t < s.life); this.dead = this.dead.filter(s => s.t < 0.5);
    const n = this.low ? 0.4 : 1, go = (rate: number) => R.next() < rate * dt * n, eR = this.elRun; for (const h of g.haz) if (h.look !== 'none' && !h.look.startsWith('dash') && ((h as Mz).fin || !(h.k === 'shot' ? h.own < 0 || this.shotName(h as Mz) : this.begin(h as Mz)))) eR(h, go);
    for (const f of g.foes) if (f.born <= g.t) { const s = f.st, at0 = (c: string, rate: number, v = -20) => { if (go(rate)) this.parts.spawn(P.MOTE, f.x + R.range(-1, 1) * f.d.body, f.y - R.range(0, 18), 0, v, 0.5, c, 1); }; if (s.brn) at0('#ff8a2a', 4 + s.brn * 2, -34); if (s.psn) at0('#c870d4', 3 + s.psn); if (s.wet) at0('#78ccf4', 4, 24); if (s.seed) at0('#a8e060', 6); if (s.curse) at0('#9a5cf0', 9); if (s.par) at0('#ffe03c', 5); if (s.chill) at0('#d8f4ff', 2 + s.chill * 2, 10); if (f.elite && go(6)) this.parts.spawn(P.EMBER, f.x + R.range(-10, 10), f.y, 0, -28, 0.7, '#ffd84a', 1); }
    this.step2++; for (const h of g.heroes) { if (h.gone) continue; const col = h.roll > 0 ? '#8ff0ff' : h.dash ? '#ffffff' : null; if (col && this.step2 % 3 === 0) this.ghosts.push({ form: h.b.sp, anim: h.roll > 0 ? 'walk' : 'attack', a0: this.t, face: h.face, x: h.x, y: h.y, t: 0, life: 0.2, col: hex(col) }); if (h.up.atk > 0 && go(9)) this.parts.spawn(P.MOTE, h.x + R.range(-8, 8), h.y, 0, -34, 0.5, '#ff9a5a', 1); if (h.up.spe > 0 && go(9)) this.parts.spawn(P.MOTE, h.x + R.range(-8, 8), h.y, 0, -34, 0.5, '#a0f0e0', 1); if (h.up.def > 0 && go(9)) this.parts.spawn(P.MOTE, h.x + R.range(-8, 8), h.y, 0, -34, 0.5, '#8ac0ff', 1); }
    const v = (): [number, number] => [this.cam.x + R.range(0, this.w), this.cam.y + R.range(0, this.h)], z = g.room.zone; if (!this.fin && go(8)) { const [x, y] = v(); if (z === 'wood') this.parts.spawn(P.FLAKE, x, y, R.range(-20, -6), R.range(10, 24), 2, R.chance(0.5) ? '#a8d860' : '#f0d878', 1); else if (z === 'cave') this.parts.spawn(P.STAR, x, y, 0, 0, 1, '#a8f0e8', 1); else if (z === 'fort') this.parts.spawn(P.EMBER, x, y, R.range(4, 14), -R.range(14, 30), 1.8, '#ff9a3a', 1); else if (z === 'dune') this.parts.spawn(P.MOTE, x, y, R.range(14, 34), R.range(-4, 6), 1.6, R.chance(0.5) ? '#f0d890' : '#d8b870', 1); else if (z === 'grave') this.parts.spawn(P.MOTE, x, y, R.range(-4, 4), -R.range(4, 12), 2.2, R.chance(0.6) ? '#88c8ff' : '#c8a8f0', 1); else if (z === 'deep') this.parts.spawn(P.MOTE, x, y, R.range(-3, 3), -R.range(16, 32), 2, R.chance(0.5) ? '#b8f0f0' : '#e0ffff', 1); else this.parts.spawn(P.MOTE, x, y, 0, -R.range(6, 20), 1.8, R.chance(0.5) ? '#f0a8ff' : '#a8c0ff', 1); }
  }
  private elRun = (h: Haz, go: (rate: number) => boolean) => { const L = split(h.look); if (L) RUN(this, h, L[0], L[1], go); };
  /** Water, glowing lava or the stars under the room's pits: a quarter a frame, shown when whole. */
  private sea(all: boolean, cx: number, cy: number) {
    const W = this.w + LM * 2, H = this.h + LM * 2, sea = SEAS[ZONE_PICS[this.g.room.zone].sea] ?? SEAS.dark!, lava = sea.kind === 'lava', cells = this.g.room.cells;
    if (all || !this.seaJob) { if (!all && this.t - this.seaAt < (this.low ? 0.16 : 0.07)) return; this.seaAt = this.t; this.seaJob = { x: cx - LM, y: cy - LM, row: 0, t: this.t }; }
    const J = this.seaJob, y1 = all ? H : Math.min(H, J.row + Math.ceil(H / 4)), out = new Uint32Array(this.seaI.data.buffer), t = J.t, stars = this.g.room.zone === 'rift', deep = hex('#06040c') | 0xff000000;
    // row by row, cell by cell: the room's floor (most of it) is filled at once, only the pits and their rims are worked out
    for (let y = J.row; y < y1; y++) { const wy = y + J.y, r = Math.floor(wy / CELL), row = y * W, inY = r >= 0 && wy < RH;
      for (let x = 0; x < W;) { const wx = x + J.x, c = Math.floor(wx / CELL), xe = Math.min(W, x + (c + 1) * CELL - wx), k = r * GW + c, in0 = inY && c >= 0 && c < GW, pit = in0 && cells[k] === 2;
        if (!pit && !(in0 && near(cells, k))) { out.fill(deep, row + x, row + xe); x = xe; continue; }
        for (let i = row + x; x < xe; x++, i++) { const px = x + J.x; if (!pit && (px & 1) && x > 0) { out[i] = out[i - 1]!; continue; } // a rim only shows through the picture's soft edge: every other pixel is enough
          const a = this.nz(px + t * 6, wy * 1.35 + t * 2.5), b = this.nz(px * 1.2 - t * 5 + 60, wy * 1.6 + 30); let q: number; if (lava) q = clamp(a * 0.75 + b * 0.6 - 0.04 + Math.sin(t * 1.3 + px * 0.02) * 0.04); else if (stars) { const s = ((px * 73856093) ^ (wy * 19349663)) >>> 0; q = s % 331 === 0 ? 0.6 + 0.4 * Math.sin(t * 3 + s) : clamp(a * 0.5 + b * 0.3 - 0.12); } else { const l = Math.abs(a - b); q = l < 0.016 ? 0.74 : l < 0.042 ? 0.52 : 0.28 + (a + b) * 0.12; } out[i] = at(sea.ramp, q); } } }
    J.row = y1; if (y1 < H) return; this.seaCam = { x: J.x, y: J.y }; this.seaJob = null; this.sg.putImageData(this.seaI, 0, 0);
  }
  private mon(sp: string, anim: string, time: number, face: number, x: number, y: number, o: { a?: number; tint?: number; flash?: boolean; loop?: boolean; k?: number } = {}) {
    if (!MONS[sp] && this.fin) { this.sprite(sp, anim, time, face, x, y, o); return; } /* a 최종 보스 is drawn with the boss fights' own pictures */ const id = sheet(sp), im = pic(`${BASE}maze/mons/${id}.png`); if (!ok(im)) return; const S = MONS[id]![1], q = S[anim] ?? (anim === 'roar' ? S.rumble ?? S.swell ?? S.rotate : anim === 'swing' || anim === 'shoot' ? S.attack : null) ?? S.idle ?? S.walk!, k = o.k ?? 1;
    const [w, h, ax, ay, rows, top] = q as [number, number, number, number, number, number], d = q.slice(7), sum = d.reduce((s, v) => s + v, 0); let u = Math.max(0, time * 60), i = 0; if (o.loop === false) u = Math.min(u, sum - 1); else u %= sum; while (i < d.length - 1 && u >= d[i]!) u -= d[i++]!;
    const row = rows === 1 ? 0 : ((Math.round((PI / 2 - face) / (PI / 4)) % 8) + 8) % 8; this.blit(this.cv.getContext('2d')!, im, i * w, top + row * h, w, h, Math.round(x - this.ground.ox - ax * k), Math.round(y - this.ground.oy - ay * k), Math.round(w * k), Math.round(h * k), o);
  }
  private icon(key: string, x: number, y: number, s = 24, a = 1) { const im = iconPic(key); if (!ok(im)) return; const g = this.cv.getContext('2d')!; g.globalAlpha = a; g.drawImage(im, Math.round(x - s / 2 - this.ground.ox), Math.round(y - s / 2 - this.ground.oy), s, s); g.globalAlpha = 1; }
  private label(s: string, x: number, y: number, c = '#fff', px = 11) { const g = this.cv.getContext('2d')!; g.font = `700 ${px}px "Galmuri11", "NeoDunggeunmo", sans-serif`; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#140a12'; g.strokeText(s, x - this.ground.ox, y - this.ground.oy); g.fillStyle = c; g.fillText(s, x - this.ground.ox, y - this.ground.oy); }

  override draw() {
    const c2 = this.cv.getContext('2d')!, G = this.g, R = this.r, w = this.w, H = this.h, sh = this.shake > 0.3 ? this.shake : 0, E = this.edge, fin = this.fin, A = fin ? G.arena : null, cx = Math.round(clamp(this.cam.x + (sh ? R.range(-sh, sh) : 0), E[0], E[2])), cy = Math.round(clamp(this.cam.y + (sh ? R.range(-sh, sh) * 0.8 : 0), E[1], E[3]));
    this.wipe(); for (const fr of [this.ground, this.front]) { fr.ox = cx; fr.oy = cy; } c2.imageSmoothingEnabled = false; c2.globalAlpha = 1; c2.globalCompositeOperation = 'source-over'; c2.fillStyle = '#06040a'; c2.fillRect(0, 0, w, H);
    if (fin) { const im = pic(`${BASE}legend/places/${fin}.png`); if (ok(im)) c2.drawImage(im, -W0 / 2 - cx, -H0 / 2 - cy); this.liquid(); c2.drawImage(this.liq, this.liqX - cx, -H0 / 2 - cy); }
    else { if (this.hasPit) { const slip = this.seaAt < 0 || Math.abs(cx - LM - this.seaCam.x) > LM || Math.abs(cy - LM - this.seaCam.y) > LM; this.sea(slip, cx, cy); c2.drawImage(this.seaCv, this.seaCam.x - cx, this.seaCam.y - cy); }
      const im = pic(`${BASE}maze/${G.room.id}.png`); if (ok(im)) c2.drawImage(im, -cx, -cy); }
    // ---- the ground
    let p = painterFor(this.ground);
    for (const m of this.marks) { if (m.t < 0) continue; const u = m.t / m.life; if (m.k === 'wave') p.ring(m.x, m.y, 4 + m.r * (1 - (1 - u) ** 2.4), 2.4 * (1 - u) + 0.8, m.c, 1 - u); else if (m.k === 'scorch' || m.k === 'crack') this.stain(c2, m, u, cx, cy, 0.8, true); else p.ring(m.x, m.y, m.r * (1 - (1 - u) ** 2), 1.1, m.c, 0.8 * (1 - u)); }
    for (const z of G.haz) this.zGround(z, p); this.px.ground(this.ground); p = painterFor(this.ground);
    for (const f of G.foes) { if (f.born > G.t) { const k = 1 - (f.born - G.t) / 0.75, r = f.d.body + 8; p.ring(f.x, f.y, r * (1.5 - k * 0.5), 1.6, hex(f.elite ? '#ffd84a' : '#ff7a6a'), 0.4 + k * 0.5); p.glow(f.x, f.y, r * 2, hex('#ff5a50'), 0.35 * k); } else if (!(A && (f.id === A.boss ? A.hid : A.clones.some(c => c[0] === f.id && !c[1])))) this.shadow(f.x, f.y + 1, (A?.things.some(t => t[0] === f.id) ? 11 : f.d.body) * (0.95 - f.air * 0.3), 0.34); }
    for (const h of G.heroes) if (!h.gone) { this.shadow(h.x, h.y + 1, 8); if (G.heroes.length > 1) p.ring(h.x, h.y + 1, 11, 1.2, hex(h.i ? '#7ad0ff' : '#ffb05a'), 0.75); if (h.down > 0) { p.ring(h.x, h.y, 34, 1.2, hex('#7ee88a'), 0.4 + 0.2 * Math.sin(this.t * 5)); if (h.raise > 0) p.arc(h.x, h.y, 30, 3, -PI / 2, -PI / 2 + (h.raise / 2.4) * TAU, hex('#7ee88a'), 0.95); } }
    for (const s of G.spots) this.spotGround(s, p); p = painterFor(this.ground); this.glows.draw(p); this.paint(c2, this.gC, this.gL);
    // ---- everybody, from the back to the front
    const list: { y: number; d: () => void }[] = [], cut = ZONE_PICS[G.room.zone].cut, pi = pic(fin ? `${BASE}legend/places/${fin}_props.png` : `${BASE}maze/${G.room.zone}_props.png`), pr = G.room.props, pl = fin ? PLACES[fin] : null;
    if (pl && ok(pi)) for (const [k, x, y] of pl.props) { const c = pl.cut[k]!; list.push({ y, d: () => c2.drawImage(pi, c[0]!, c[1]!, c[2]!, c[3]!, Math.round(x - c[2]! / 2 - cx), Math.round(y - c[3]! - cy), c[2]!, c[3]!) }); }
    if (!fin && ok(pi)) for (let i = 0; i < pr.length; i += 3) { const c = cut[pr[i]!]!, x = pr[i + 1]!, y = pr[i + 2]!; if (x + c[1] < cx || x - c[1] > cx + w || y < cy || y - c[2] > cy + H) continue; const hid = G.heroes.some(h => !h.gone && h.y < y && h.y > y - c[2] + 6 && Math.abs(h.x - x) < c[1] / 2 + 2); list.push({ y, d: () => { c2.globalAlpha = hid ? 0.45 : 1; c2.drawImage(pi, c[0], 0, c[1], c[2], Math.round(x - c[1] / 2 - cx), Math.round(y - c[2] - cy), c[1], c[2]); c2.globalAlpha = 1; } }); }
    for (const o of this.ghosts) list.push({ y: o.y - 1, d: () => this.mon(o.form!, o.anim!, 0.1, o.face, o.x, o.y, { a: 0.45 * (1 - o.t / o.life), tint: o.col }) });
    for (const o of this.dead) list.push({ y: o.y, d: () => { const u = o.t / 0.5; this.mon(o.sp, 'hurt', 0.1, o.face, o.x, o.y - u * 6, { a: 1 - u, flash: o.t < 0.09, loop: false }); } });
    for (const f of G.foes) if (f.born <= G.t) list.push({ y: f.y + (A && f.id === A.boss ? 4 : 0), d: () => {
      if (A) { // the boss fights' own pictures: what it set up rises out of the ground, a copy stands charged (the true one a little clearer), the boss itself is not seen while it is away
        const th = A.things.find(t => t[0] === f.id); if (th) { const im = thingPic(th[1]), up = Math.min(1, th[2] * 4), hh = Math.max(1, Math.round(56 * up)); if (f.flash > 0.03 && Math.floor(this.t * 30) % 2) c2.globalAlpha = 0.5; c2.drawImage(im, 0, 0, 44, hh, Math.round(f.x - 22 - cx), Math.round(f.y + 3 - 56 * up - cy), 44, hh); c2.globalAlpha = 1; return; }
        const bob = f.d.float && f.anim !== 'hop' ? Math.round(Math.sin(this.t * 2.6) * 2) - 2 : 0, cl = A.clones.find(c => c[0] === f.id), me = G.heroes[this.me]!; if (cl) { this.sprite(f.sp, 'charge', this.t + f.id * 0.13, Math.atan2(me.y - f.y, me.x - f.x), f.x, f.y + bob, { a: cl[1] ? 1 : 0.8 }); return; }
        if (f.id === A.boss) { if (A.hid || f.air > 0.98) return; const jit = A.open > 0 ? Math.round(Math.sin(this.t * 40)) * 0.4 : 0; this.sprite(f.sp, f.anim, G.t - f.a0, f.face, f.x + jit, f.y + bob - Math.round(f.air * f.air * 190), { loop: f.loop, flash: f.flash > 0.03 || (f.safe > 1.6 && Math.floor(this.t * 16) % 3 === 0), a: f.air > 0.7 ? (1 - f.air) * 3.3 : 1, ...(f.st.frz > 0 ? { tint: hex('#9bdcff') } : A.look && EL[A.look] && Math.floor(this.t * 12) % 4 === 0 ? { tint: at(EL[A.look]!.ramp, 0.7) } : {}) }); return; }
      }
      if (f.air > 0.95) return; const bob = f.d.float ? Math.round(Math.sin(this.t * 3 + f.id) * 2) - 5 : 0, fz = f.st.frz > 0; this.mon(f.sp, f.anim, G.t - f.a0, f.face, f.x + (fz ? 0 : 0), f.y + bob - Math.round(f.air * f.air * 150), { loop: f.loop, flash: f.flash > 0.03 || (f.safe > 0 && Math.floor(this.t * 16) % 3 === 0), a: f.air > 0.6 ? (1 - f.air) * 2.5 : 1, ...(fz ? { tint: hex('#9bdcff') } : {}), ...(f.elite ? { k: 1.25 } : {}) }); } });
    for (const h of G.heroes) if (!h.gone) list.push({ y: h.y + 0.5, d: () => { if (h.down > 0) { this.mon(h.b.sp, 'hurt', 0.2, h.face, h.x, h.y, { a: 0.7, loop: false }); return; } if (h.inv > 0 && h.hurt <= 0 && h.roll <= 0 && !h.dash && Math.floor(this.t * 18) % 2) return; const roll = h.roll > 0, hide = (h.m.hide ?? 0) > G.t; this.mon(h.b.sp, roll ? 'rotate' : h.anim, roll ? ROLL_T - h.roll : G.t - h.a0, h.face, h.x, h.y - (roll ? Math.round(Math.sin((h.roll / ROLL_T) * PI) * 6) : 0), { flash: h.flash > 0, loop: h.loop || roll, a: hide ? 0.45 : 1 }); } });
    for (const d of G.drops) list.push({ y: d.y, d: () => { const y = d.y - 5 - Math.abs(Math.sin(Math.min(1, d.t * 2.4) * PI)) * 14 * (d.t < 0.42 ? 1 : 0); if (d.k === 'berry') this.icon('sitrusberry', d.x, y - 2, 18); else { const q = Math.abs(Math.cos(this.t * 5 + d.id)); c2.fillStyle = '#5e3a0c'; c2.fillRect(Math.round(d.x - 3 * q - 1 - cx), Math.round(y - 4 - cy), Math.max(2, Math.round(6 * q) + 2), 8); c2.fillStyle = '#ffd23c'; c2.fillRect(Math.round(d.x - 3 * q - cx), Math.round(y - 3 - cy), Math.max(1, Math.round(6 * q)), 6); c2.fillStyle = '#fff6c0'; c2.fillRect(Math.round(d.x - 3 * q - cx), Math.round(y - 3 - cy), 1, 4); } } });
    for (const s of G.spots) list.push({ y: s.y + (s.k === 'ware' || s.k === 'prize' ? 30 : 1), d: () => this.spotBody(s) }); for (const s of this.spikes) if (s.t > 0) list.push({ y: s.y, d: () => this.spike(c2, s, cx, cy) });
    list.sort((a, b) => a.y - b.y); for (const l of list) l.d();
    // ---- over everybody
    p = painterFor(this.front); this.dust.draw(p); for (const l of this.live) l.fx.draw(this.front); p = painterFor(this.front); for (const z of G.haz) if (z.look !== 'none' && !z.look.startsWith('dash')) this.zFront(z, p); this.px.front(this.front); p = painterFor(this.front);
    for (const h of G.heroes) if (!h.gone && h.down <= 0) this.around(h, p); for (const f of G.foes) if (f.born <= G.t && f.air < 0.5 && !(A && (f.id === A.boss || A.things.some(t => t[0] === f.id)))) this.bar(f, p);
    if (A) this.arenaFront(A, p);
    for (const q of this.rays) { const u = q.t / q.life, k = 1 - u * u; p.beam(q.x0, q.y0, q.x1, q.y1, q.w * k + 0.6, (_u: number, v: number) => (v < 0.5 ? WHITE : at(q.ramp, 0.85)), 1); p.glowLine(q.x0, q.y0, q.x1, q.y1, 10, at(q.ramp, 0.65), 0.5 * k); }
    this.parts.draw(p); this.lights.draw(p); for (const n of this.nums) if (/^[\d+!]+$/.test(n.s)) { const u = n.t / 0.9, y = n.y - 16 * (1 - (1 - u) ** 3); p.text(n.s, Math.round(n.x), Math.round(y), n.c, { font: 'big', align: 'center', scale: n.big && u < 0.12 ? 2 : 1, outline: hex('#140a12'), a: u > 0.7 ? (1 - u) * 3.3 : 1 }); }
    this.paint(c2, this.fC, this.fL); for (const n of this.nums) if (!/^[\d+!]+$/.test(n.s)) { const u = n.t / 0.9; c2.globalAlpha = u > 0.7 ? (1 - u) * 3.3 : 1; this.label(n.s, n.x, n.y - 14 * (1 - (1 - u) ** 3), `rgb(${n.c & 255},${(n.c >>> 8) & 255},${(n.c >>> 16) & 255})`); c2.globalAlpha = 1; }
    for (const f of G.foes) if (f.born <= G.t && f.air < 0.5 && !f.d.title) { const top = f.y - (f.elite ? 36 : 28) - (f.d.float ? 4 : 0), e = f.elite ? ELITES[f.elite] : null; if (e) this.label(e.ko, f.x, top - 4, e.tint, 9); else if (f.d.role && f.hp >= f.max && !f.mem.kid) this.label(ROLES[f.d.role]!.ko, f.x, top + 2, '#e8dcc8', 9); }
    if (fin && this.darkK > 0.02) this.night(c2, cx, cy);
    if (this.hurtT > 0 && !this.calm) { const gr = c2.createRadialGradient(w / 2, H / 2, H * 0.35, w / 2, H / 2, w * 0.62); gr.addColorStop(0, '#0000'); gr.addColorStop(1, `rgba(200,20,20,${0.4 * (this.hurtT / 0.5)})`); c2.fillStyle = gr; c2.fillRect(0, 0, w, H); }
    if (this.flash > 0.02 && !this.calm) { c2.globalAlpha = Math.min(0.5, this.flash); c2.fillStyle = this.flashC; c2.fillRect(0, 0, w, H); c2.globalAlpha = 1; } if (this.fade > 0) { c2.globalAlpha = this.fade; c2.fillStyle = '#06040a'; c2.fillRect(0, 0, w, H); c2.globalAlpha = 1; }
  }
  /** Over a 최종 보스 and round it, as in the boss fights: what it set up glows (and shows how long it stands), the side it wards off, a hard shell, the stars over it while it stands open, the weather. */
  private arenaFront(A: NonNullable<World['arena']>, p: Painter) {
    const G = this.g, S = this.f, B = G.foes.find(f => f.id === A.boss), T = this.t, w = this.w, H = this.h, cx = this.front.ox, cy = this.front.oy; for (const t of S.things) thingAir(this, t, p);
    if (B && !A.hid && B.born <= G.t) { const c = this.elOf(B).ramp, body = B.d.body, bob = B.d.float ? Math.round(Math.sin(T * 2.6) * 2) - 2 : 0;
      if (A.ward > 0) { p.arc(B.x, B.y - 14, body + 20, 5, B.face - A.ward, B.face + A.ward, (_u: number, v: number) => (v > 0.7 ? WHITE : at(c, 0.8)), 0.8); p.glowRing(B.x, B.y - 14, body + 20, 12, at(c, 0.65), 0.25); }
      if (A.dr < 1) { const R = body + 18, y0 = B.y - 14 + bob, q0 = T * 0.9; for (let i = 0; i < 6; i++) { const q = q0 + (i / 6) * TAU, q2 = q + TAU / 6, x1 = B.x + Math.cos(q) * R, y1 = y0 + Math.sin(q) * R * 0.86, x2 = B.x + Math.cos(q2) * R, y2 = y0 + Math.sin(q2) * R * 0.86, u = (T * 1.6 + i * 0.37) % 1; p.line(x1, y1, x2, y2, at(c, 0.82), 0.85); p.glowLine(x1, y1, x2, y2, 8, at(c, 0.6), 0.3); p.circle(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u, 1.5, () => WHITE, 1); } p.glow(B.x, y0, R + 10, at(c, 0.55), 0.18); }
      if (A.open > 0) for (let i = 0; i < 3; i++) { const q = T * 4 + (i / 3) * TAU, x = B.x + Math.cos(q) * 17, y = B.y - (body > 20 ? 48 : 40) + Math.sin(q) * 5; p.dot(x, y, hex('#ffe066'), 1); p.dot(x - 1, y, WHITE, 0.8); p.dot(x + 1, y, WHITE, 0.8); p.dot(x, y - 1, WHITE, 0.8); p.dot(x, y + 1, WHITE, 0.8); p.glow(x, y, 7, hex('#ffe066'), 0.4); }
    }
    const wx = A.weather; if (wx === 'raindance') for (let i = 0; i < (this.low ? 30 : 80); i++) { const s = (i * 97) % 640, v = (T * 420 + i * 61) % (H + 40), x = cx + ((s + T * -60 + 6400) % w), y = cy + v - 20; p.line(x, y, x - 1, y + 7, hex('#9bdcff'), 0.45); }
    else if (wx === 'sandstorm') for (let i = 0; i < 60; i++) { const x = cx + ((i * 71 + T * 300) % w), y = cy + ((i * 37 + T * 40) % H); p.line(x, y, x + 6, y + 1, hex('#dcc8a2'), 0.4); }
    else if (wx === 'hail' || wx === 'snowscape' || wx === 'snow') for (let i = 0; i < 50; i++) p.dot(cx + ((i * 71 + Math.sin(T + i) * 10 + 900) % w), cy + ((i * 37 + T * 50) % H), WHITE, 0.8);
    if (A.wind[0] || A.wind[1]) { const l = hyp(A.wind[0], A.wind[1]), ux = A.wind[0] / l, uy = A.wind[1] / l; for (let i = 0; i < (this.low ? 10 : 22); i++) { const u = (T * 1.6 + i * 0.137) % 1, x = cx + ((i * 83 + u * ux * 260 + 4000) % w), y = cy + ((i * 47 + u * uy * 260 + 4000) % H); p.line(x, y, x + ux * 9, y + uy * 9, WHITE, 0.3 * Math.sin(u * PI)); } }
  }
  /** The light goes out: only round the heroes, the boss and what is lit can one see. */
  protected override night(g: CanvasRenderingContext2D, cx: number, cy: number) {
    const c = (this.nightCv ??= Object.assign(document.createElement('canvas'), { width: this.w, height: this.h })), n = c.getContext('2d')!, G = this.g, A = G.arena; n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, this.w, this.h); n.fillStyle = `rgba(4,2,12,${0.86 * this.darkK})`; n.fillRect(0, 0, this.w, this.h); n.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number, r: number) => { for (const [k, a] of [[1, 0.35], [0.8, 0.45], [0.6, 1]] as const) { n.fillStyle = `rgba(0,0,0,${a})`; n.beginPath(); n.arc(x - cx, y - cy, r * k, 0, TAU); n.fill(); } };
    for (const h of G.heroes) if (!h.gone) hole(h.x, h.y - 8, h.i === this.me ? 74 : 50); for (const f of G.foes) if (f.born <= G.t && !(A && f.id === A.boss && A.hid)) hole(f.x, f.y - 12, f.d.title ? 40 : 26); for (const h of G.haz) if (h.k === 'circle' && h.t > h.tell * 0.5) hole(h.x, h.y, h.r! + 8); else if (h.k === 'shot') hole(h.x, h.y - 6, h.r! + 9); g.drawImage(c, 0, 0);
  }
  /** My own strikes don't cover the ground with warnings; the foes' do. */
  private zGround(z: Mz, p: Painter) {
    if (z.fin) { this.groundHaz(z, p); return; } // a 최종 보스's: drawn as in the boss fights
    if (z.look === 'none' && !z.vis) return; if (z.vis) { if (!lit(z)) return; for (const [dx, dy, h] of [[-5, 2, 8], [1, 3, 12], [6, 1, 7]] as const) { p.poly([[z.x + dx - 3, z.y + dy], [z.x + dx, z.y + dy - h], [z.x + dx + 3, z.y + dy]], hex('#4a4038')); p.poly([[z.x + dx - 2, z.y + dy], [z.x + dx, z.y + dy - h + 2], [z.x + dx, z.y + dy]], hex('#b8a890')); } return; }
    if (z.look.startsWith('dash')) { if (!lit(z)) this.runway(z); return; }
    if (z.own >= 0 && !lit(z)) { const E = split(z.look)?.[1]; if (E && (z.k === 'circle' || z.k === 'cone') && z.tell > 0.1) p.ring(z.x, z.y, z.r! * clamp(z.t / z.tell), 1.2, E.edge, 0.55); return; }
    if (z.own >= 0 && this.begin(z)) return; if (z.dv === 'well' && z.pull) { this.well(z, p); return; } this.groundHaz(z, p);
  }
  /** 중력의 비석's pull. The floor shows through it (owner's call, 2026-12: the boss fights' whirl painted the whole circle over and looked pasted onto the room): a faint shade, three thin arms
   *  turning inward, a dashed rim where the pull ends and motes falling in. */
  private well(z: Mz, p: Painter) {
    const E = split(z.look)?.[1] ?? EL.space!, C = E.ramp, R = z.pullR!, on = lit(z), k = on ? Math.min(1, (z.tell + z.live - z.t) * 1.5, (z.t - z.tell) * 3 + 0.5) : clamp(z.t / z.tell) * 0.55, T = this.t;
    const cA = at(C, 0.8), cB = at(C, 0.5), cS = at(C, 0.12);
    this.eachDisc(z.x, z.y, R, (x, y, i, d0) => { const d = d0 / R; if (d > 1) return; const v = ((((Math.atan2(y - z.y, x - z.x) * 3) / TAU + Math.log(d + 0.08) * 1.5 + T * 0.8) % 1) + 1) % 1; if (v < 0.06) this.over(i, cA, 0.5 * k * (1 - d * 0.55)); else if (v < 0.15) this.over(i, cB, 0.28 * k * (1 - d * 0.5)); else if (!this.low) this.over(i, cS, 0.16 * k); });
    const n = Math.ceil(TAU * R), al = on ? 0.85 * Math.min(1, k + 0.3) : 0.45 + 0.4 * clamp(z.t / z.tell); for (let j = 0; j < n; j++) { if ((((j - T * 10) % 9) + 9) % 9 >= 5) continue; const q = j / R; p.dot(z.x + Math.cos(q) * R, z.y + Math.sin(q) * R, E.edge, al); }
    if (on) for (let j = 0; j < 9; j++) { const u = (T * 0.6 + j * 0.111) % 1, q = j * 2.4 + u * 2.4 + z.id, d = R * (1 - u * 0.92); p.dot(z.x + Math.cos(q) * d, z.y + Math.sin(q) * d, WHITE, 0.75 * k * (0.4 + u * 0.6)); }
  }
  private runway(z: Mz) { const k = clamp(z.t / z.tell), a = z.a!, c = Math.cos(a), s = Math.sin(a), L = z.len!, w = z.w! / 2, on = k > 0.8 && Math.floor(this.t * 14) % 2 === 0, E = EL.fire!; this.each(Math.min(z.x, z.x + c * L) - w, Math.min(z.y, z.y + s * L) - w, Math.max(z.x, z.x + c * L) + w, Math.max(z.y, z.y + s * L) + w, (x, y, i) => { const dx = x - z.x, dy = y - z.y, u = dx * c + dy * s, v = Math.abs(-dx * s + dy * c); if (u < 0 || u > L || v > w) return; if (v > w - 1.4) { this.over(i, on ? E.hot : E.edge, 0.9); return; } const arrow = ((u - v * 0.8 - this.t * 90) % 26 + 26) % 26 < 5; this.over(i, arrow && u / L < k ? E.hot : E.fill, u / L < k ? 0.36 : 0.16); }); }
  /** The recipe a hero's shot flies as ('' = the plain look). */
  private shotName(z: Mz): string { if (z.own < 0) return FOE_SHOT[split(z.look)?.[0] ?? ''] ?? 'bolt.orb'; const own = fxOf(z.look)[0], n = own ? `bolt.${own}` : ''; return n && RECIPES[n]?.some(l => l.how === 'shot' || l.how === 'float') ? n : ''; }
  private zFront(z: Mz, p: Painter) {
    if (z.fin) { this.frontHaz(z, p); return; }
    if (z.own >= 0) { // a hero's move with a picture of its own
      if (z.k === 'shot') { const n = this.shotName(z); if (n && this.px.shot(this.front, n, split(z.look)![1].css, z.x, z.y - 8, Math.atan2(z.vy ?? 0, z.vx ?? 1), z.slot === 0 ? 0.75 : 1, z.id)) return; }
      else if (this.begin(z)) return;
    }
    else if (z.k === 'ring' && z.half !== undefined && z.look.startsWith('cut')) { // a foe's blade of wind (of fire: a front of flames), widening as it flies: a row of them along it
      if (!lit(z)) return; const L = split(z.look)!, R = radiusOf(z), n = Math.max(1, Math.round((2 * z.half * R) / 15)), what = (L[1].bit === 'fire' || L[1].bit === 'ember' ? FOE_SHOT.flame : FOE_SHOT.blade)!; let ok = true;
      for (let i = 0; i < n && ok; i++) { const q = z.a! - z.half + ((i + 0.5) / n) * 2 * z.half; ok = this.px.shot(this.front, what, L[1].css, z.x + Math.cos(q) * R, z.y + Math.sin(q) * R - 7, q, 1, z.id + i); } if (ok) return;
    }
    else if (z.k !== 'shot') { if (this.begin(z)) return; }
    else if (z.k === 'shot') { // a foe's: its shadow on the floor and its glow as ever, the thing itself a pixelfx one
      const L = split(z.look), k = lit(z) ? Math.min(1, (z.t - z.tell) * 9 + 0.4) : clamp(z.t / Math.max(z.tell, 0.01)), r = z.r! * k;
      if (L && r >= 0.8 && this.px.shot(this.front, this.shotName(z), L[1].css, z.x, z.y - 7, Math.atan2(z.vy ?? 0, z.vx ?? 1), clamp((z.r! * k) / 6.5, 0.5, 1.75), z.id)) { p.glow(z.x, z.y - 7, r * 2.4, at(L[1].ramp, 0.6), 0.4); if (!this.low) this.each(z.x - r, z.y - r * 0.5, z.x + r, z.y + r * 0.5, (xx, yy, i) => { if (hyp(xx - z.x, (yy - z.y) * 2) < r) this.over(i, 0xff000000, 0.28); }); return; }
    }
    if (z.own >= 0 && z.k === 'shot' && z.slot === 0) { const r = z.r; z.r = r! * 0.85; this.frontHaz(z, p); z.r = r; return; } this.frontHaz(z, p); }
  private around(h: Hero, p: Painter) {
    const n = BOONS.rock3 && h.b.gems.rock3 ? BOONS.rock3.n[h.b.gems.rock3 - 1]! : 0, G = this.g; for (let i = 0; i < n; i++) { const q = G.t * 2.6 + (i / n) * TAU, x = h.x + Math.cos(q) * 38, y = h.y + Math.sin(q) * 32 - 5, m = h.b.fus.includes('magma'); p.circle(x, y, 6, hex(m ? '#380a10' : '#3a3028')); p.circle(x - 0.5, y - 0.5, 5, hex(m ? '#c04018' : '#8c7a64')); p.circle(x - 1.5, y - 2, 2.4, hex(m ? '#ffb03c' : '#cdbca0')); if (m) p.glow(x, y, 16, hex('#ff7a2a'), 0.5); }
    if (h.guard > 0) { p.ring(h.x, h.y - 6, 17, 1.8, hex('#8ff0ff'), 0.9); p.glowRing(h.x, h.y - 6, 17, 10, hex('#58d8ff'), 0.4); } else if (h.veil > 0) p.ring(h.x, h.y - 6, 14, 1.3, hex('#9be8ff'), 0.7); else if (h.armor > 0) p.ring(h.x, h.y - 6, 14, 1.3, hex('#e0d0b0'), 0.55);
    if (h.i === this.me && h.act && h.act.slot > 0 && !h.act.done) p.glow(h.x, h.y - 8, 22, at(el(h.act.m.type).ramp, 0.7), 0.5);
  }
  private bar(f: Foe, p: Painter) {
    const top = f.y - (f.elite ? 36 : 28) - (f.d.float ? 4 : 0); if (f.st.frz > 0) p.glow(f.x, f.y - 8, 26, hex('#9bdcff'), 0.5); if (f.d.title) return;
    if (f.elite === 'guard') { const G = this.g, k = 0.5 + 0.2 * Math.sin(this.t * 4); p.ring(f.x, f.y - 4, 20, 1.4, hex('#ffe9a0'), k); for (const o of G.foes) if (o !== f && o.born <= G.t && G.guarded(o)) { const n = Math.max(2, Math.round(hyp(o.x - f.x, o.y - f.y) / 9)), u = (this.t * 1.4) % 1; for (let i = 0; i < n; i++) { const q = (i + u) / n; p.dot(f.x + (o.x - f.x) * q, f.y - 6 + (o.y - f.y) * q, hex('#ffe9a0'), 0.75); } p.ring(o.x, o.y - 6, o.d.body + 5, 1.2, hex('#ffe9a0'), 0.7); } }
    else if (f.elite && ELITES[f.elite]) p.glow(f.x, f.y - 8, f.d.body * 2.2, hex(ELITES[f.elite]!.tint), 0.22 + 0.08 * Math.sin(this.t * 5 + f.id));
    if (!f.d.title && (f.stun > 0.35 || (f.anim === 'hurt' && this.g.t - f.a0 > 0.4))) for (let i = 0; i < 3; i++) { const q = this.t * 5 + (i / 3) * TAU; p.dot(f.x + Math.cos(q) * 9, top + 9 + Math.sin(q) * 3, hex('#fff2a0'), 1); p.dot(f.x + Math.cos(q) * 9 + 1, top + 9 + Math.sin(q) * 3, hex('#fff2a0'), 0.7); }
    if (f.hp < f.max || f.elite) { const w = f.elite ? 34 : 22; p.rect(f.x - w / 2 - 1, top - 1, w + 2, 5, hex('#140a12')); p.rect(f.x - w / 2, top, Math.max(1, Math.round((w * Math.max(0, f.hp)) / f.max)), 3, hex(f.elite ? '#ffb03c' : '#ff6a5a')); }
    const s = f.st; let x = f.x - 10; const dot = (c: string, on: boolean) => { if (on) { p.rect(x, top + 5, 3, 3, hex('#140a12')); p.rect(x + 0.5, top + 5.5, 2, 2, hex(c)); x += 4; } }; dot('#ff7a2a', s.brn > 0); dot('#c870d4', s.psn > 0); dot('#4ab0f0', s.wet > 0); dot('#d8f4ff', s.chill > 0); dot('#8ad040', s.seed > 0); dot('#9a5cf0', s.curse > 0); dot('#ff9af0', s.weak > 0);
  }
  private spotGround(s: World['spots'][number], p: Painter) {
    const T = this.t, near = this.prompt === s.id; if (s.k === 'door') { const c = hex(s.on ? '#ffe9a0' : '#8a8098'), r = 21 + (near ? 2 : 0); p.ring(s.x, s.y, r, 2.2, c, s.on ? 0.95 : 0.5); p.ring(s.x, s.y, r * (0.4 + ((T * 0.5) % 0.6)), 1.1, c, s.on ? 0.6 : 0.15); if (s.on) p.glow(s.x, s.y, 46, hex('#ffd86a'), 0.45 + 0.12 * Math.sin(T * 4)); }
    else if (s.k === 'prize') { p.ring(s.x, s.y, 17 + Math.sin(T * 3) * 1.5, 1.6, hex('#fff0a0'), 0.9); p.glow(s.x, s.y - 6, 44, hex('#ffe27a'), 0.55); } else if (s.k === 'spring') { this.each(s.x - 26, s.y - 16, s.x + 26, s.y + 16, (x, y, i) => { const d = hyp(x - s.x, (y - s.y) / 0.6) + (this.nz(x * 3, y * 3) - 0.5) * 4; if (d > 26) return; this.over(i, d > 23.5 ? hex('#6c7484') : d > 21 ? hex('#3a4458') : at(EL.water!.ramp, 0.42 + (this.nz(x + T * 12, y * 1.6) - 0.4) * 0.7), 1); }); p.glow(s.x, s.y, 40, hex('#8ce8ff'), 0.4); } else if (s.k === 'ware') p.ring(s.x, s.y + 2, 11, 1.3, hex(near ? '#fff0a0' : '#c8b890'), s.on ? 0.9 : 0.25); else if (s.k === 'dev') { if (DEVS[s.tag ?? '']?.solid) this.shadow(s.x, s.y, 10, 0.3); if (this.g.phase === 'fight') p.ring(s.x, s.y, 15 + Math.sin(T * 3 + s.x) * 1.5, 1.2, hex('#ffc070'), 0.4); }
    else if (s.k === 'secret') { const u = (T * 0.6 + s.x * 0.013) % 1, w = hex('#eaf6ff'); p.glow(s.x, s.y - 6, near ? 30 : 16, hex('#bfe0ff'), (near ? 0.5 : 0.16) + 0.12 * Math.sin(T * 3)); for (let i = 0; i < 3; i++) { const q = (u + i / 3) % 1, x = s.x + Math.sin(i * 2.4 + s.y) * 9, y = s.y - 4 - q * 16, a = Math.sin(q * PI) * (near ? 1 : 0.55); p.dot(x, y, w, a); if (q > 0.3 && q < 0.7) { p.dot(x - 1, y, w, a * 0.6); p.dot(x + 1, y, w, a * 0.6); p.dot(x, y - 1, w, a * 0.6); p.dot(x, y + 1, w, a * 0.6); } } }
    else p.glow(s.x, s.y, 34, hex('#c8a0ff'), 0.45);
  }
  private spotBody(s: World['spots'][number]) {
    const r = this.run, T = this.t, bob = Math.round(Math.sin(T * 3 + s.x) * 2);
    if (s.k === 'door') { const g = r.gates[Number(s.tag)]; if (!g) return; this.icon(gateIcon(g), s.x, s.y - 14 + bob, 26, s.on ? 1 : 0.5); if (g.kind === 'elite') this.label('정예', s.x, s.y - 30 + bob, '#ffb03c'); if (g.kind === 'final') this.label('최종 보스', s.x, s.y - 30 + bob, '#ff9a8a'); if (g.kind === 'trial' && g.trial) this.label(`도전 · ${TRIALS[g.trial].short}`, s.x, s.y - 30 + bob, '#8fe8ff'); if (g.zone !== undefined) this.label(ZONES[g.zone]!.ko, s.x, s.y - 32 + bob, '#bfe8ff'); return; }
    if (s.k === 'dev') { const c = (devCut as Record<string, number[]>)[s.tag ?? ''], im = pic(`${BASE}maze/devs.png`); if (!c || !ok(im)) return; const g2 = this.cv.getContext('2d')!, hid = this.g.heroes.some(h => !h.gone && h.y < s.y && h.y > s.y - c[2]! + 6 && Math.abs(h.x - s.x) < c[1]! / 2 + 2); g2.globalAlpha = hid ? 0.45 : 1; g2.drawImage(im, c[0]!, 0, c[1]!, c[2]!, Math.round(s.x - c[1]! / 2 - this.ground.ox), Math.round(s.y - c[2]! - this.ground.oy), c[1]!, c[2]!); g2.globalAlpha = 1; return; }
    if (s.k === 'secret') return;
    if (s.k === 'prize') { const o = r.ps[this.me]?.offers[0]; this.icon(o ? offerIcon(o) : 'starpiece', s.x, s.y - 14 + bob, 28); return; }
    if (s.k === 'ware') { const w = r.shop[Number(s.id.slice(4))]; if (!w) return; const sold = !!w.by?.[this.me]; if (!sold) this.icon(offerIcon(w.o), s.x, s.y - 9 + bob, 24); this.label(sold ? '팔림' : `${w.price}`, s.x, s.y + 17, sold ? '#a0a0a0' : r.coins >= w.price ? '#ffd84a' : '#ff8a7a'); return; }
    if (s.k === 'event') { const k = s.tag ?? r.ev; if (k === 'kecleon') this.mon('kecleon', 'idle', T, PI / 2, s.x, s.y, {}); else this.icon(EVENTS[k ?? '']?.icon ?? 'nugget', s.x, s.y - 12 + bob, 28); }
  }
}
/** The recipes of a move's picture: its way and name, then what it adds (moveFx.ts 'fist+boom'). */

const near = (c: Uint8Array, i: number) => c[i - 1] === 2 || c[i + 1] === 2 || c[i - GW] === 2 || c[i + GW] === 2;
import { runLook as RUN } from '../legend/looks';
void BODY;
