// 레이드's picture: the boss fights' own (legend/scene.ts) in a place half as wide again, with four trainers and their Pokemon in it, seen by the one at place `me`.
import { Scene, hex, at, P, WHITE, pic, type Painter, type PlaceInfo, type Sheet } from '../legend/scene';
import type { LEvent } from '../../../game/legend/engine';
import type { Raid } from '../../../game/raid/fight';
import places from '../../../data/raidplaces.json';
import mons from '../../../data/raidmons.json';

const MADE = mons as unknown as Record<string, Sheet>, PL = places as unknown as Record<string, PlaceInfo>, TAU = Math.PI * 2, BASE = import.meta.env.BASE_URL;
/** Each place's colour: the ring at the feet, the HUD's dot, their numbers. */
export const SEAT_C = ['#5ab4ff', '#ff8a6a', '#6fe08a', '#ffd24a'];
const SEAT = SEAT_C.map(c => hex(c));
export class RaidScene extends Scene {
  declare f: Raid; me: number;
  constructor(cv: HTMLCanvasElement, g: Raid, me: number, w: number, h: number) {
    super(cv, g, g.crew[me]!.look, w, h); this.me = me; const q = this.sheetOf(g.def.forms[0], true)?.[1], up = q?.idle ?? q?.walk; this.bossK = !up || up[3]! <= 40 ? 2 : 1; for (const f of new Set(g.def.forms)) { const u = this.sheetOf(f, true); if (u) pic(u[0]); }
    for (const c of g.crew) { pic(`${BASE}town/chars/hero_${c.look}.png`); for (const a of c.team) this.monPic(a.form); } this.see(this.eye, () => this.look3(1));
  }
  protected override sheetOf(form: string, boss: boolean): [string, Record<string, number[]>] | null { return boss && MADE[form] ? [`${BASE}raid/mons/${form}.png`, MADE[form]![1]] : super.sheetOf(form, boss); }
  protected override size() { this.W0 = 960; this.H0 = 720; }
  protected override get place() { const id = this.f.ground; return { dir: 'raid', id, info: PL[id] }; }
  /** (a wider ground: more of the view is the boss's, or it stands outside the picture) */ protected override get lean(): [number, number] { return [0.52, 0.58]; }
  /** Whom one looks at: oneself, or somebody still fighting once one's own Pokemon are gone. */
  get eye() { const g = this.f, m = this.me ?? 0; return g.crew[m]!.out ? Math.max(0, g.crew.findIndex(c => !c.out)) : m; }
  /** The fight as the trainer at place `k` has it (`hero`, `mon`, `gauge`...), while `fn` runs. */
  private see(k: number, fn: () => void) { const g = this.f, w = g.w; g.w = k; fn(); g.w = w; }
  override update(dt: number) {
    this.see(this.eye, () => super.update(dt)); const g = this.f, R = this.r, b = g.boss;
    if (g.bossMon.shiny && !b.gone && !g.over && R.next() < dt * 7) { const q = R.range(-1, 1) * (g.def.body + 14); this.parts.spawn(P.STAR, b.x + q, b.y - R.range(4, 62), 0, -8, 0.7, hex(R.next() < 0.5 ? '#fff6b0' : '#8ff0ff'), 1.6); }
    for (let k = 0; k < g.crew.length; k++) { const c = g.crew[k]!; if (k !== this.eye && c.hero.roll > 0 && this.steps % 3 === 0) this.ghosts.push({ face: c.hero.face, x: c.hero.x, y: c.hero.y, t: 0, life: 0.24, col: hex('#8ff0ff') }); if (c.out || c.down > 0) continue;
      for (const [t, col, up] of [[g.atkT, '#ff9a5a', -34], [g.defT, '#7ac8ff', -20]] as const) if (t > 0 && R.next() < dt * (this.low ? 3 : 8)) this.parts.spawn(P.MOTE, c.hero.x + R.range(-9, 9), c.hero.y, 0, up, 0.6, col, 1); }
  }
  override hear(ev: LEvent[]) {
    const g = this.f;
    for (const e of ev) {
      const w = e.w ?? this.me, mine = w === this.me || e.w === undefined;
      switch (e.k) {
        case 'down': this.puffBall(e.x, e.y); this.puffBall(g.crew[w]!.team[g.crew[w]!.act]!.x, g.crew[w]!.team[g.crew[w]!.act]!.y); if (mine) { this.flash = 0.5; this.flashC = '#ff2a2a'; } continue;
        case 'up': for (let i = 0; i < 16; i++) this.parts.spawn(P.STAR, e.x + this.r.range(-12, 12), e.y - this.r.range(0, 26), 0, -this.r.range(20, 50), 0.8, '#fff2a8', 1, i * 0.03); this.marks.push({ k: 'wave', x: e.x, y: e.y, r: 34, t: 0, life: 0.5, c: SEAT[w]! }); continue;
        case 'shell': if (e.on) { this.marks.push({ k: 'wave', x: g.boss.x, y: g.boss.y, r: 110, t: 0, life: 0.6, c: hex('#ffe9a0') }); } else { this.fx('plasma', g.boss.x, g.boss.y - 20, { palette: ['#3a2408', '#7a5212', '#c89224', '#ffd84a', '#fff6c8', '#ffffff'] }); this.burst(g.boss.x, g.boss.y - 18, 40, 190, [hex('#c89224'), hex('#ffd84a'), hex('#fff6c8'), WHITE], P.SPARK, 0.8, 2); this.quake(8); this.stop = 0.2; this.flash = 0.4; this.flashC = '#fff6c8'; } continue;
        case 'cheer': { const c = ['#ff9a5a', '#7ac8ff', '#7ee88a'][e.c]!; for (const q of g.crew) if (!q.out && q.down <= 0) { this.marks.push({ k: 'wave', x: q.hero.x, y: q.hero.y, r: 38, t: 0, life: 0.55, c: hex(c) }); for (let i = 0; i < 8; i++) this.parts.spawn(P.STAR, q.hero.x + this.r.range(-12, 12), q.hero.y - this.r.range(0, 20), 0, -this.r.range(20, 46), 0.7, c, 1, i * 0.03); } continue; }
        case 'out': continue;
      }
      // what happens to the others neither shakes the picture nor holds it still, and its numbers are small
      const was = [this.shake, this.stop, this.flash, this.nums.length] as const; this.see(w, () => super.hear([e]));
      if (e.k === 'hit' && !e.n && g.shell > 0) { this.nums.length = Math.min(this.nums.length, was[3]); this.burst(g.boss.x + this.r.range(-20, 20), g.boss.y - 16 + this.r.range(-14, 14), mine ? 9 : 4, 120, [hex('#c89224'), hex('#ffd84a'), hex('#fff6c8')], P.SPARK, 0.45); }
      if (!mine && ['hit', 'hurt', 'monhurt', 'dodge', 'mega', 'guard', 'heal'].includes(e.k)) { this.shake = was[0]; this.stop = was[1]; this.flash = was[2]; if (e.k === 'dodge') this.nums.length = Math.min(this.nums.length, was[3]); for (let i = was[3]; i < this.nums.length; i++) { this.nums[i]!.big = false; if (e.k === 'hit') this.nums[i]!.c = at([SEAT[w]!, WHITE], 0.1); } }
    }
  }
  override draw() { this.see(this.eye, () => super.draw()); }
  protected override underFolk() { for (const c of this.f.crew) { if (c.out) continue; this.shadow(c.hero.x, c.hero.y + 1, 8); const a = c.team[c.act]!; if (a.hp > 0 && c.down <= 0) this.shadow(a.x, a.y + 1, 10); } }
  protected override footing(p: Painter) {
    const g = this.f; g.crew.forEach((c, k) => {
      if (c.out) return; const h = c.hero; p.ring(h.x, h.y + 1, 11, 1.4, SEAT[k]!, c.down > 0 ? 0.35 : 0.9); if (c.guard > 0) { p.ring(h.x, h.y, 26, 2, hex('#8ff0ff'), 0.7); p.glowRing(h.x, h.y, 24, 12, hex('#58d8ff'), 0.4); }
      // whom the boss is after: a closing pair of red brackets at the feet
      if (g.marked.includes(k) && c.down <= 0 && !g.over) { const r = 19 + Math.sin(this.t * 12) * 2, q0 = this.t * 2.2, red = hex('#ff3b30'); for (let i = 0; i < 4; i++) { const q = q0 + (i / 4) * TAU; for (let u = -0.42; u <= 0.42; u += 0.05) p.dot(Math.round(h.x + Math.cos(q + u) * r), Math.round(h.y + 1 + Math.sin(q + u) * r * 0.62), red, 1); for (let d = 0; d < 4; d++) p.dot(Math.round(h.x + Math.cos(q) * (r - d)), Math.round(h.y + 1 + Math.sin(q) * (r - d) * 0.62), red, 1); } p.glowRing(h.x, h.y + 1, r, 9, red, 0.3); }
    });
  }
  protected override folk(list: { y: number; d: () => void }[]) {
    const g = this.f, look = this.look;
    g.crew.forEach((c, k) => {
      if (c.out) return; const a = c.team[c.act]!, h = c.hero;
      if (a.hp > 0 && c.down <= 0) list.push({ y: a.y, d: () => { this.sprite(a.form, a.anim, g.t - a.a0, a.face, a.x, a.y, { flash: a.flash > 0.08, loop: a.anim === 'walk' || a.anim === 'idle' }); } });
      list.push({ y: h.y, d: () => { if (c.down <= 0 && h.inv > 0 && h.hurt <= 0 && Math.floor(this.t * 18) % 2) return; this.look = c.look; this.see(k, () => this.hero(h.x, h.y - (h.roll > 0 ? Math.round(Math.sin((h.roll / 0.4) * Math.PI) * 5) : 0), h.face, { flash: h.hurt > 0.12, ...(c.down > 0 ? { a: 0.42 } : {}) }, g.over !== null || c.down > 0)); this.look = look; } });
    });
  }
  protected override seers() { return this.f.crew.filter(c => !c.out).map(c => c.hero); }
  protected override overAll(p: Painter, cx: number, cy: number) {
    const g = this.f, b = g.boss;
    if (g.shell > 0 && !b.gone && b.air < 0.6 && !g.clones.length) {
      const R = g.def.body * this.bossK + 24, y0 = b.y - 16, q0 = this.t * 0.55, gold = [hex('#7a5212'), hex('#c89224'), hex('#ffd84a'), hex('#fff6c8')], left = Math.ceil(g.shell * 8);
      for (let i = 0; i < 8; i++) { const q = q0 + (i / 8) * TAU, q2 = q + (TAU / 8) * 0.88, on = i < left, x1 = b.x + Math.cos(q) * R, y1 = y0 + Math.sin(q) * R * 0.8, x2 = b.x + Math.cos(q2) * R, y2 = y0 + Math.sin(q2) * R * 0.8; if (!on) { p.line(x1, y1, x2, y2, gold[0]!, 0.35); continue; } p.line(x1, y1, x2, y2, gold[2]!, 1); p.line(x1, y1 + 1, x2, y2 + 1, gold[1]!, 1); p.line(x1, y1 - 1, x2, y2 - 1, gold[3]!, 0.7); p.glowLine(x1, y1, x2, y2, 9, gold[2]!, 0.28); }
      p.glow(b.x, y0, R + 6, gold[2]!, 0.12 + 0.05 * Math.sin(this.t * 5));
    }
    if (g.over) return;
    g.crew.forEach((c, k) => {
      if (c.out) return; const h = c.hero, X = Math.round(h.x), Y = Math.round(h.y);
      if (c.down > 0) { p.text(String(Math.ceil(c.down)), X, Y - 40, WHITE, { font: 'big', align: 'center', outline: hex('#140a12') }); } else if (!(this.phone && k === this.eye)) this.feet(p, h.x, h.y, h.hp / 100, SEAT_C[k]!);
      if (k !== this.eye) this.toward(p, cx, cy, h.x, h.y - 10, SEAT[k]!);
    });
    if (!this.phone && !b.gone && b.air < 0.7) this.toward(p, cx, cy, b.x, b.y - 14, hex('#ffb03c'));
  }
}
