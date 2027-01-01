// 레이드's picture: the boss fights' own (legend/scene.ts) in a place half as wide again, with four trainers and their Pokemon in it, seen by the one at place `me`.
import { Scene, hex, ok, P, painterFor, wipeFrame, WHITE, pic, type Painter, type PlaceInfo, type Sheet } from '../legend/scene';
import type { Pen } from '../../scene/pen';
import { modelOf } from '../../scene/mon3d';
import { bossSize, type Beat } from '../../scene/monFight';
import type { LEvent } from '../../../game/legend/engine';
import { DOWN_MORE, DOWN_T, HELP_R, type Raid } from '../../../game/raid/fight';
import { modeOf, baseOf } from '../../../game/raid/second';
import gmax from '../../../data/raidgmax.json';
import places from '../../../data/raidplaces.json';
import mons from '../../../data/raidmons.json';

const MADE = mons as unknown as Record<string, Sheet>, PL = places as unknown as Record<string, PlaceInfo>, TAU = Math.PI * 2, BASE = import.meta.env.BASE_URL;
/** Each place's colour: the ring at the feet, the HUD's dot, their numbers. */
export const SEAT_C = ['#5ab4ff', '#ff8a6a', '#6fe08a', '#ffd24a'];
const SEAT = SEAT_C.map(c => hex(c));
/** Giants: their picture (PokeRogue's, tools/gmax.py), how large the boss's is drawn and how large one's own Dynamaxed Pokemon. */
const GM = gmax as unknown as Record<string, [number, number]>, GIANT_K = 2.5, DYNA_K = 2.5, GPIC = (id: string, shiny?: boolean) => `${BASE}raid/gmax/${id}${shiny ? '_s' : ''}.png`;
const CLOUD = ['#2a0716', '#4a0c22', '#7a1430', '#b52244'];
let bank: HTMLCanvasElement | null = null;
/** The storm behind a giant: rows of crimson clouds, once made, that drift for ever (it joins at its ends). */
function storm() {
  if (bank) return bank; const c = document.createElement('canvas'); c.width = 480; c.height = 150; const g = c.getContext('2d')!; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // each cloud = a heap of round lumps on a flat foot, the lit ones on top
  const lump = (x: number, y: number, R: number, c2: string) => { g.fillStyle = c2; for (const q of [0, -480, 480]) for (let v = -Math.ceil(R * 0.8); v <= R * 0.45; v++) { const h = Math.floor(R * Math.sqrt(Math.max(0, 1 - (v / (R * (v < 0 ? 0.8 : 0.45))) ** 2))); if (h) g.fillRect(Math.round(x + q - h), Math.round(y + v), h * 2, 1); } };
  for (let i = 0; i < 15; i++) { const x = r() * 480, y = 34 + (i / 15) * 92, w = 30 + r() * 26, l = Array.from({ length: 7 }, (_, j) => [x + (j - 3) * (w / 3.4), y - (3 - Math.abs(j - 3)) * 3.4 - r() * 4, 9 + (3 - Math.abs(j - 3)) * 2.6 + r() * 3] as const); for (const [k, d, m] of [[0, 3, 1.12], [1, 0, 1], [2, -2.5, 0.74], [3, -5, 0.36]] as const) for (const [a, b, R] of l) if (k < 3 || R > 13) lump(a - k, b + d, R * m, CLOUD[k]!); }
  return (bank = c);
}
export class RaidScene extends Scene {
  declare f: Raid; me: number; private giant = false; private big: { x: number; y: number }[] = [];
  constructor(cv: HTMLCanvasElement, g: Raid, me: number, w: number, h: number) {
    super(cv, g, g.crew[me]!.look, w, h); this.me = me; this.giant = modeOf(g.def.sp) === 'gmax'; if (this.giant) { this.top = 128; pic(GPIC(baseOf(g.def.sp), g.bossMon.shiny)); for (const c of g.crew) for (const a of c.team) if (a.mon.gmax && GM[a.mon.species]) pic(GPIC(a.mon.species, a.mon.shiny)); }
    const q = this.sheetOf(g.def.forms[0], true)?.[1], up = q?.idle ?? q?.walk; this.bossK = !up || up[3]! <= 40 ? 2 : 1; for (const f of new Set(g.def.forms)) { const u = this.sheetOf(f, true); if (u) pic(u[0]); }
    for (const c of g.crew) { pic(`${BASE}town/chars/hero_${c.look}.png`); for (const a of c.team) this.monPic(a.form); } this.see(this.eye, () => this.look3(1));
  }
  protected override sheetOf(form: string, boss: boolean): [string, Record<string, number[]>] | null { return boss && MADE[form] ? [`${BASE}raid/mons/${form}.png`, MADE[form]![1]] : super.sheetOf(form, boss); }
  /** A giant is one picture that breathes, leans into its blows and shakes as it gathers strength. */
  private huge(id: string, shiny: boolean | undefined, anim: string, time: number, x: number, y: number, k: number, o: { a?: number; flash?: boolean; tint?: number; who?: object; beat?: Beat }) {
    if (this.solid) { const f = id + 'gmax', m = modelOf(f); if (m) return this.mons.draw(this.pen, f, this.f.boss === o.who && this.f.over === 'win' ? 'down' : anim, time, this.t, this.f.boss === o.who ? this.f.boss.face : -Math.PI / 2, x, y, x - this.ground.ox, y - this.ground.oy + 6, { ...o, shiny, boss: true, k: bossSize(m, GM[id]![1] * k * 0.8) * 1.0 }); }
    const im = pic(GPIC(id, shiny)), [w, h] = GM[id]!; if (!ok(im)) return 0; const br = Math.sin(this.t * 1.7) * 0.018, hit = anim === 'attack' || anim === 'shoot' || anim === 'swing' ? Math.sin(Math.min(1, time / 0.5) * Math.PI) : 0, jit = anim === 'charge' || anim === 'roar' ? Math.round(Math.sin(this.t * 46) * 1.4) : 0;
    const H = Math.round(h * k * (1 + br - hit * 0.05)), W = Math.round(w * k * (1 - br * 0.6 + hit * 0.04)); this.blit(this.pen, im, 0, 0, w, h, Math.round(x - this.ground.ox - W / 2 + jit), Math.round(y - this.ground.oy - H + 8 + hit * 9), W, H, o); return H;
  }
  protected override monAt(x: number, y: number) { let best: { x: number; y: number } | null = null, d0 = 40; for (const c of this.f.crew) { const a = c.team[c.act]!, d = Math.hypot(a.x - x, a.y - y); if (!c.out && d < d0) { d0 = d; best = a; } } return best; }
  protected override sprite(form: string, anim: string, time: number, face: number, x: number, y: number, o: { a?: number; tint?: number; flash?: boolean; loop?: boolean; k?: number; clip?: number; boss?: boolean; who?: object; shiny?: boolean; beat?: Beat } = {}) {
    if (o.boss && this.giant) return this.huge(baseOf(form), this.f.bossMon.shiny, anim, time, x, y, GIANT_K, o); return super.sprite(form, anim, time, face, x, y, o);
  }
  protected override behind(g: Pen, cx: number, cy: number) {
    if (!this.giant) return; const y0 = -this.H0 / 2 - cy, up = y0 + 74; if (up <= 0) return;
    for (let y = 0; y < up; y += 3) { const u = (y - y0) / 74, a = u < 0 ? 1 : 1 - u; g.fillStyle = `rgba(${Math.round(30 - Math.min(0, u) * -6)},6,18,${a.toFixed(2)})`; g.fillRect(0, y, this.w, 3); }
    const c = storm(); for (const [v, dy, a] of [[9, -104, 0.95], [-15, -62, 0.8]] as const) { const x0 = (((cx * 0.35 + this.t * (this.calm ? 0 : v)) % 480) + 480) % 480; g.globalAlpha = a; for (let x = -x0; x < this.w; x += 480) g.drawImage(c, Math.round(x), Math.round(y0 + dy)); } g.globalAlpha = 1;
  }
  /** Bodies this large would hide what is coming: every warning is painted once more over them. */
  protected override overFolk(g: Pen) {
    if (!this.giant || !this.f.haz.length) return; const near = this.big.length > 0 || this.f.haz.some(h => h.y < this.f.boss.y + 60); if (!near) return; if (this.again) { g.globalAlpha = 0.72; this.paint(g, 2); g.globalAlpha = 1; return; }
    wipeFrame(this.ground); let p = painterFor(this.ground); this.hazards(p, q => q.t < q.tell + 0.15); p = painterFor(this.ground); g.globalAlpha = 0.72; this.paint(g, 2); g.globalAlpha = 1;
  }
  protected override size() { this.W0 = 960; this.H0 = 720; this.bossTall = 80; }
  protected override get place() { const id = this.f.ground; return { dir: 'raid', id, info: PL[id] }; }
  /** (a wider ground: more of the view is the boss's, or it stands outside the picture) */ protected override get lean(): [number, number] { return this.giant ? [0.52, 0.8] : [0.52, 0.58]; }
  protected override get standing() { const c = this.f.crew[this.eye]!; return !c.out && c.down <= 0; }
  /** Whom one looks at: oneself, or somebody still fighting once one's own Pokemon are gone. */
  get eye() { const g = this.f, m = this.me ?? 0; return g.crew[m]!.out ? Math.max(0, g.crew.findIndex(c => !c.out)) : m; }
  /** The fight as the trainer at place `k` has it (`hero`, `mon`, `gauge`...), while `fn` runs. */
  private see(k: number, fn: () => void) { const g = this.f, w = g.w; g.w = k; fn(); g.w = w; }
  override update(dt: number) {
    this.see(this.eye, () => super.update(dt)); const g = this.f, R = this.r, b = g.boss;
    if (g.bossMon.shiny && !b.gone && !g.over && R.next() < dt * 7) { const s = this.partsOf(b), q = R.range(-1, 1) * (s ? s.rx * 1.2 : g.def.body + 14); this.parts.spawn(P.STAR, b.x + q, b.y + (s ? s.top * R.range(0.05, 1) : -R.range(4, 62)), 0, -8, 0.7, hex(R.next() < 0.5 ? '#fff6b0' : '#8ff0ff'), 1.6); }
    for (let k = 0; k < g.crew.length; k++) { const c = g.crew[k]!; if (k !== this.eye && c.hero.roll > 0 && this.steps % 3 === 0) this.ghosts.push({ face: c.hero.face, x: c.hero.x, y: c.hero.y, t: 0, life: 0.24, col: hex('#8ff0ff') }); if (c.out || c.down > 0) continue;
      for (const [t, col, up] of [[g.atkT, '#ff9a5a', -34], [g.defT, '#7ac8ff', -20]] as const) if (t > 0 && R.next() < dt * (this.low ? 3 : 8)) this.parts.spawn(P.MOTE, c.hero.x + R.range(-9, 9), c.hero.y, 0, up, 0.6, col, 1); }
  }
  override hear(ev: LEvent[]) {
    const g = this.f, red = [hex('#5a0a24'), hex('#c2184a'), hex('#ff4a78'), hex('#ffc2d4'), WHITE];
    for (const e of ev) {
      const w = e.w ?? this.me, mine = w === this.me || e.w === undefined;
      switch (e.k) {
        case 'down': this.puffBall(e.x, e.y); this.puffBall(g.crew[w]!.team[g.crew[w]!.act]!.x, g.crew[w]!.team[g.crew[w]!.act]!.y); if (mine) { this.flash = 0.5; this.flashC = '#ff2a2a'; } continue;
        case 'back':
        case 'up': if (e.k === 'back') this.puffBall(e.x, e.y + 14); for (let i = 0; i < 16; i++) this.parts.spawn(P.STAR, e.x + this.r.range(-12, 12), e.y - this.r.range(0, 26), 0, -this.r.range(20, 50), 0.8, '#fff2a8', 1, i * 0.03); this.marks.push({ k: 'wave', x: e.x, y: e.y, r: 34, t: 0, life: 0.5, c: SEAT[w]! }); continue;
        case 'shell': if (e.on) { this.marks.push({ k: 'wave', x: g.boss.x, y: g.boss.y, r: 110, t: 0, life: 0.6, c: hex('#ffe9a0') }); } else { this.fx('plasma', ...this.mid(20), { palette: ['#3a2408', '#7a5212', '#c89224', '#ffd84a', '#fff6c8', '#ffffff'] }); this.burst(...this.mid(18), 40, 190, [hex('#c89224'), hex('#ffd84a'), hex('#fff6c8'), WHITE], P.SPARK, 0.8, 2); this.quake(8); this.stop = 0.2; this.flash = 0.4; this.flashC = '#fff6c8'; } continue;
        case 'cheer': { const c = ['#ff9a5a', '#7ac8ff', '#7ee88a'][e.c]!; for (const q of g.crew) if (!q.out && q.down <= 0) { this.marks.push({ k: 'wave', x: q.hero.x, y: q.hero.y, r: 38, t: 0, life: 0.55, c: hex(c) }); for (let i = 0; i < 8; i++) this.parts.spawn(P.STAR, q.hero.x + this.r.range(-12, 12), q.hero.y - this.r.range(0, 20), 0, -this.r.range(20, 46), 0.7, c, 1, i * 0.03); } continue; }
        case 'out': continue;
        case 'evolve': { const b = g.boss; this.fx('manaBurst', ...this.mid(16), { palette: ['#3a1050', '#a03ae0', '#ff5ac8', '#ffb84a', '#fff6a8', '#ffffff'] }); this.burst(...this.mid(18), 46, 200, ['#ff6ad2', '#6ad2ff', '#8aff9a', '#ffe06a', '#ffffff'].map(q => hex(q)), P.STAR, 0.9, 1.6); for (let i = 0; i < 3; i++) this.marks.push({ k: 'wave', x: b.x, y: b.y, r: 130, t: -i * 0.14, life: 0.7, c: [hex('#ff8ae0'), hex('#ffe08a'), hex('#8ae0ff')][i]! }); this.quake(7); this.stop = 0.22; this.flash = 0.55; this.flashC = '#ffd2f6'; continue; }
        case 'dyna': this.burst(e.x, e.y - 20, e.on ? 34 : 14, e.on ? 170 : 90, red, P.SPARK, 0.8, 2); this.marks.push({ k: 'wave', x: e.x, y: e.y, r: e.on ? 96 : 50, t: 0, life: 0.6, c: red[2]! }); if (e.on) { this.fx('plasma', e.x, e.y - 26, { palette: ['#3a0416', '#8a1038', '#e0225a', '#ff6a90', '#ffd2e0', '#ffffff'] }); if (mine) { this.quake(6); this.flash = 0.35; this.flashC = '#ff6a90'; this.stop = 0.14; } } continue;
      }
      // what happens to the others neither shakes the picture nor holds it still, and its numbers are small
      const was = [this.shake, this.stop, this.flash, this.nums.length] as const; this.see(w, () => super.hear([e]));
      if (e.k === 'hit' && !e.n && g.shell > 0) { this.nums.length = Math.min(this.nums.length, was[3]); const at = this.onBoss(g.crew[w]!.hero.x, g.crew[w]!.hero.y) ?? [g.boss.x, g.boss.y - 16]; this.burst(at[0] + this.r.range(-10, 10), at[1] + this.r.range(-10, 10), mine ? 9 : 4, 120, [hex('#c89224'), hex('#ffd84a'), hex('#fff6c8')], P.SPARK, 0.45); }
      if (!mine && ['hit', 'hurt', 'monhurt', 'dodge', 'mega', 'guard', 'heal'].includes(e.k)) { this.shake = was[0]; this.stop = was[1]; this.flash = was[2]; if (e.k === 'dodge' || e.k === 'hit') this.nums.length = Math.min(this.nums.length, was[3]); for (let i = was[3]; i < this.nums.length; i++) { this.nums[i]!.big = false; } }
    }
  }
  override draw() { this.see(this.eye, () => super.draw()); }
  protected override underFolk() { for (const c of this.f.crew) { if (c.out) continue; this.shadow(c.hero.x, c.hero.y + 1, 8); const a = c.team[c.act]!; if (a.hp > 0 && c.down <= 0) this.shadow(a.x, a.y + 1, 10); } }
  protected override footing(p: Painter) {
    const g = this.f; g.crew.forEach((c, k) => {
      if (c.out) return; const h = c.hero; if (k === this.eye && c.down <= 0 && !g.over) this.stand(p, h.x, h.y, SEAT[k]!); else p.ring(h.x, h.y + 1, 11, 1.4, SEAT[k]!, c.down > 0 ? 0.35 : 0.9); if (c.down > 0 && !g.over) { const q = 1 - Math.max(0, c.down) / (DOWN_T + (c.downs - 1) * DOWN_MORE), col = c.aided ? hex('#8dff9a') : hex('#c8c0d0'); p.ring(h.x, h.y + 1, HELP_R, 1.2, col, c.aided ? 0.8 : 0.4); p.arc(h.x, h.y + 1, 18, 3, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.01, Math.min(1, q)), () => col, 0.95); } if (c.guard > 0) { p.ring(h.x, h.y, 26, 2, hex('#8ff0ff'), 0.7); p.glowRing(h.x, h.y, 24, 12, hex('#58d8ff'), 0.4); }
      // whom the boss is after: a closing pair of red brackets at the feet
      if (g.marked.includes(k) && c.down <= 0 && !g.over) { const r = 19 + Math.sin(this.t * 12) * 2, q0 = this.t * 2.2, red = hex('#ff3b30'); for (let i = 0; i < 4; i++) { const q = q0 + (i / 4) * TAU; for (let u = -0.42; u <= 0.42; u += 0.05) p.dot(Math.round(h.x + Math.cos(q + u) * r), Math.round(h.y + 1 + Math.sin(q + u) * r * 0.62), red, 1); for (let d = 0; d < 4; d++) p.dot(Math.round(h.x + Math.cos(q) * (r - d)), Math.round(h.y + 1 + Math.sin(q) * (r - d) * 0.62), red, 1); } p.glowRing(h.x, h.y + 1, r, 9, red, 0.3); }
    });
  }
  protected override folk(list: { y: number; d: () => void }[]) {
    const g = this.f, look = this.look; this.big = [];
    g.crew.forEach((c, k) => {
      if (c.out) return; const a = c.team[c.act]!, h = c.hero;
      if (a.hp > 0 && c.down <= 0 && c.dyn > 0) {
        this.big.push(a); const k = Math.min(1, (25 - c.dyn) * 2.4, c.dyn * 3 + 0.4), o = { flash: a.flash > 0.08, a: k === this.eye ? 0.9 : 0.72, beat: this.orderBeat(a) };
        list.push({ y: a.y, d: () => { if (a.mon.gmax && GM[a.mon.species]) this.huge(a.mon.species, a.mon.shiny, a.anim, g.t - a.a0, a.x, a.y, 1.25 * k, { ...o, who: a }); else this.sprite(a.form, a.anim, g.t - a.a0, a.face, a.x, a.y, { ...o, who: a, shiny: a.mon.shiny, k: 1 + (DYNA_K - 1) * k, loop: a.anim === 'walk' || a.anim === 'idle' }); } });
      } else if (a.hp > 0 && c.down <= 0) list.push({ y: a.y, d: () => { this.sprite(a.form, a.anim, g.t - a.a0, a.face, a.x, a.y, { who: a, shiny: a.mon.shiny, beat: this.orderBeat(a), flash: a.flash > 0.08, loop: a.anim === 'walk' || a.anim === 'idle' }); } });
      list.push({ y: h.y, d: () => { if (c.down <= 0 && h.inv > 0 && h.hurt <= 0 && Math.floor(this.t * 18) % 2) return; this.look = c.look; this.see(k, () => this.hero(h.x, h.y - (h.roll > 0 ? Math.round(Math.sin((h.roll / 0.4) * Math.PI) * 5) : 0), h.face, { flash: h.hurt > 0.12, ...(c.down > 0 ? { a: 0.42 } : {}) }, g.over !== null || c.down > 0)); this.look = look; } });
    });
  }
  /** The red clouds that turn above whoever has Dynamaxed. */
  private rings(p: Painter, x: number, y: number, r: number, s: number) {
    const n = this.low ? 7 : 12; for (let i = 0; i < n; i++) {
      const q = (i / n) * TAU + this.t * 0.7, d = Math.sin(q), X = x + Math.cos(q) * r, Y = y + d * r * 0.22 + Math.sin(i * 2.6 + this.t) * s * 0.3, R = s * (1.3 + 0.4 * Math.sin(i * 1.9)) * (1 + d * 0.2), far = d < -0.15;
      for (const [dx, dy, m, c, a] of [[-R * 0.9, 1, 0.8, 0, 0.5], [R * 0.9, 1, 0.8, 0, 0.5], [0, 0, 1.1, 0, 0.6], [-R * 0.6, 0, 0.7, 1, 0.75], [R * 0.6, 0, 0.7, 1, 0.75], [0, -1, 0.85, 2, far ? 0.4 : 0.8], [-R * 0.25, -R * 0.35, 0.42, 3, far ? 0.2 : 0.65]] as const) p.disc(X + dx, Y + dy, R * m, hex(CLOUD[c]!), a); }
    p.glow(x, y, r * 1.3, hex('#c2184a'), 0.16);
  }
  protected override seers() { return this.f.crew.filter(c => !c.out).map(c => c.hero); }
  protected override overAll(p: Painter, cx: number, cy: number) {
    const g = this.f, b = g.boss; if (this.giant) { if (!b.gone) this.rings(p, b.x, b.y + (this.partsOf(b) ? this.partsOf(b)!.top - 14 : -205), 74, 5); for (const q of this.big) this.rings(p, q.x, q.y + (this.partsOf(q) ? this.partsOf(q)!.top - 6 : -74), 25, 2.6); }
    if (g.shell > 0 && !b.gone && b.air < 0.6 && !g.clones.length) {
      const o = this.partsOf(b), [X, y0, R, Ry] = o ? this.ringOf(18) : [b.x, b.y - 16, g.def.body * this.bossK + 24, (g.def.body * this.bossK + 24) * 0.8], q0 = this.t * 0.55, gold = [hex('#7a5212'), hex('#c89224'), hex('#ffd84a'), hex('#fff6c8')], left = Math.ceil(g.shell * 8);
      for (let i = 0; i < 8; i++) { const q = q0 + (i / 8) * TAU, q2 = q + (TAU / 8) * 0.88, on = i < left, x1 = X + Math.cos(q) * R, y1 = y0 + Math.sin(q) * Ry, x2 = X + Math.cos(q2) * R, y2 = y0 + Math.sin(q2) * Ry; if (!on) { p.line(x1, y1, x2, y2, gold[0]!, 0.35); continue; } p.line(x1, y1, x2, y2, gold[2]!, 1); p.line(x1, y1 + 1, x2, y2 + 1, gold[1]!, 1); p.line(x1, y1 - 1, x2, y2 - 1, gold[3]!, 0.7); p.glowLine(x1, y1, x2, y2, 9, gold[2]!, 0.28); }
      p.glow(X, y0, R + 6, gold[2]!, 0.12 + 0.05 * Math.sin(this.t * 5));
    }
    if (g.over) return;
    g.crew.forEach((c, k) => {
      if (c.out) return; const h = c.hero, X = Math.round(h.x), Y = Math.round(h.y);
      if (c.down > 0) { p.text(String(Math.ceil(c.down)), X, Y - 40, WHITE, { font: 'big', align: 'center', outline: hex('#140a12') }); } else if (k !== this.eye) this.feet(p, h.x, h.y, h.hp / 100, SEAT_C[k]!);
      if (k !== this.eye) this.toward(p, cx, cy, h.x, h.y - 10, SEAT[k]!);
    });
    if (!this.phone && !b.gone && b.air < 0.7) this.toward(p, cx, cy, b.x, b.y - 14, hex('#ffb03c'));
  }
}
