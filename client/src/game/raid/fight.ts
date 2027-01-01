// 레이드 (owner's plan of 2026-12-29): four trainers against one boss. The boss fight itself is legend/engine.ts (the same steering, orders and attacks); here is what four people add: whom the boss is after,
// the shell at two thirds and one third, cheers that charge, a trainer who falls and comes back by themselves or sooner with somebody at their side, Pokemon that rest in their balls, one that gets up again when all three have fallen, whoever is left hits harder, and what each of them did (score.ts). Pure and seeded like the rest.
import { Crew, DT, EXPOSED, Fight, HERO_HURT, hyp, TRAINER_HP, wrap, type Ally, type BossDef, type Flying, type Haz, type HazIn, type Input } from '../legend/engine';
import type { Mon } from '../types';
import { modeOf } from './second';
import tune from './tune.json';

/** HP and strength per boss as a raid ([HP, damage] on top of the boss fight's own), made by the bots (`RAIDTUNE=1`, tests/raid.test.ts). */
export const RAID_TUNE = tune as unknown as Record<string, [number, number]>;
export const SEATS = 4, WIDER = 1.5, LIMIT = 480;
/** A raid is long and there are no potions: a blow takes less of a Pokemon. */
export const MON_RAID = 0.85, /** one hit takes this much of a trainer's 100 at most, however strong the boss: nobody falls to a single one */ HERO_CAP = 45, /** a trainer who falls takes the Pokemon at their side with them this far */ FALL_MON = 0.25;
export const DOWN_T = 20, DOWN_MORE = 5, UP_HP = 60, UP_SAFE = 2.4;
export const CHEER_T = 15, CHEER_ATK = 1.25, CHEER_DEF = 0.7, CHEER_HP = 45;
/** The cheer's charge (0-1, each trainer's own; owner's call, 2026-12-31: no three uses any more): how much there is at the start, seconds from empty to full with nothing done, what a blow that lands and a dodge add. */
export const CHARGE_0 = 0.4, CHARGE_T = 45, CHARGE_HIT = 0.02, CHARGE_DODGE = 0.06;
/** By how many trainers still have Pokemon: how much faster the cheer charges, how much harder their Pokemon hit, how much sooner they crack the shell (one who was left alone took an eighth of what four took: slow and dull). */
export const LEFT_CHARGE = [3, 3, 2, 1.4, 1], LEFT_ATK = [1, 2.2, 1.5, 1.2, 1], LEFT_SHELL = [1, 1.6, 1.3, 1.1, 1], /** whoever has none left goes on cheering, at a pace of their own */ OUT_CHARGE = 0.75;
/** Somebody standing this near a fallen trainer: they are up again so many times sooner. */
export const HELP_R = 34, HELP_K = 3;
/** The shell: this share of the boss's whole HP; blows of several trainers within `TOGETHER_T` s of each other crack it sooner. */
export const SHELL = 0.075, TOGETHER_T = 3, TOGETHER = 0.18, SHELL_OPEN = 5.2;
/** 다이맥스 (only against a giant): once in a raid each trainer's Pokemon can grow too, when its energy is full (blows, dodges: the same bar as 기세, which it is again afterwards). How long, what it deals, what it takes, how much sooner it cracks the shell. */
export const DYNA_T = 25, DYNA_ATK = 1.35, DYNA_HURT = 0.5, DYNA_SHELL = 1.8;
/** Pokemon get their strength back (owner's call, 2027-01-01: with all three fallen one could only look on): one that rests in its ball this much a second, up to here; the healing cheer gives this much to the one that is out; and with all three fallen one of them
 *  gets up again after so many seconds (longer each time), sooner by every healing cheer. */
export const REST_RATE = 0.01, REST_TO = 0.6, CHEER_MON = 0.25, BACK_T = 20, BACK_MORE = 10, BACK_HP = 0.5, BACK_CUT = 8;
export type Cheer = 0 | 1 | 2;
export const CHEER_KO = ['공격 응원', '방어 응원', '회복 응원'] as const;

export interface Seat { /** who it is on the screen */ name: string; look: 'm' | 'f'; bot: boolean; team: Mon[] }
export class RaidCrew extends Crew {
  name = ''; look: 'm' | 'f' = 'm'; bot = false;
  /** seconds until the trainer is up again (0 = standing), how often they fell, no Pokemon left */
  down = 0; downs = 0; out = false; /** (no Pokemon left) seconds until one gets up again; how often one did */ wait = 0; backs = 0;
  /** (online) played on another device: here it is only shown, and nothing hits it; where it is by its last word */ far = false; tx = 0; ty = 0; ax = 0; ay = 0;
  /** seconds left as a giant, and whether it has been one */ dyn = 0; dynUsed = false;
  charge = CHARGE_0; /** how often they cheered */ calls = 0; /** (fallen) somebody is at their side */ aided = false; /** what came of their cheers, of their blows on the shell, seconds spent fighting */ helped = 0; cracked = 0; stood = 0; struck = -9;
}

export class Raid extends Fight<RaidCrew> {
  /** The boss is a giant at the far edge (second.ts). */ giant = false;
  atkT = 0; defT = 0; /** what is left of the shell (0-1), and how much a whole one takes (share of the boss's HP) */ shell = 0; shells = 0;
  /** the place it is fought in (data/raidplaces.json): the boss's own, or the outdoor place's */ ground = ''; /** whom the attack under way is for now, for the marks at their feet (empty = nobody) */ marked: number[] = [];
  /** whom the attack under way is for: one or two of them, a 강적's two, then three, then all four */ aims: number[] = [0]; private seen: number[] = [];
  constructor(def: BossDef, seats: Seat[], bossMon: Mon, seed: number, hard = false, ground = def.sp) {
    super({ ...def, rx: Math.round(def.rx * WIDER), ry: Math.round(def.ry * WIDER), walk: def.walk * 1.2, ...(def.shrink ? { shrink: def.shrink.map(v => v * WIDER) as [number, number, number] } : {}) }, seats[0]!.team, bossMon, seed, hard);
    const [hk, pw] = RAID_TUNE[def.sp] ?? [2.6, 0.8]; this.hpk *= hk; this.setPow(this.pow * pw);
    this.ground = ground; const one = this.crew[0]!, ry = this.def.ry; if (modeOf(def.sp) === 'gmax') { this.giant = true; this.boss.y = 6 - ry; }
    this.crew = seats.map((s, i) => {
      const c = new RaidCrew({ ...one.hero, x: (i - (seats.length - 1) / 2) * 62, y: ry * ((this.giant ? 0.14 : 0.62) + (i === 0 || i === 3 ? -0.08 : 0.02)) }, i ? new Fight(def, s.team, bossMon, 1).team : one.team);
      c.name = s.name; c.look = s.look; c.bot = s.bot; c.heals = 0; for (const a of c.team) { a.x = c.hero.x; a.y = c.hero.y + 24; } return c;
    });
  }
  /** How strong it is. What goes beyond an ordinary boss's strength also lets a blow take more of a Pokemon at once, and it waits less between two attacks. */
  setPow(want: number) { const over = Math.max(1, want / 2); this.pow = want; this.monK = MON_RAID; this.heroCap = HERO_CAP; this.monCap = Math.min(0.75, 0.26 * over); this.restK = Math.max(0.35, 0.62 / Math.sqrt(over)); }
  // ---- online (net.ts): one device works out the boss (what it does, what is laid, its HP), each trainer's own device everything about that trainer: what hits them is judged there.
  /** the boss is worked out elsewhere: shown here from what is told; `hold` = nothing was heard for a while: it stands still */ mirror = false; hold = false;
  /** blows of this device's trainers on the boss, to be told; attacks ended here (a shot that struck somebody of ours) */ strikes: { w: number; act: number; slot: number; share: number; crit: boolean; eff: number; to: number; last: boolean }[] = []; ended: number[] = [];
  /** how attacks steered elsewhere go on until the next word: [x, y, angle a second, what is still off] */ drifts = new Map<number, { vx: number; vy: number; va: number; ex: number; ey: number }>(); /** the boss's place, what is still off */ off = { x: 0, y: 0 };
  override get stands() { const c = this.me; return !c.far && !c.out && c.down <= 0; }
  /** How many still have Pokemon to fight with. */
  get left() { return this.crew.reduce((n, c) => n + (c.out ? 0 : 1), 0); }
  /** The table's row for how many are left (made for four). */ private by(l: number[]) { return this.crew.length < 4 ? 1 : l[this.left] ?? 1; }
  up4() { return this.crew.map((_, i) => i).filter(i => { const c = this.crew[i]!; return !c.out && c.down <= 0; }); }

  // ---- whom it is after
  private pick(not: number[] = []) {
    const l = this.up4().filter(i => !not.includes(i)); if (!l.length) return not[0] ?? Math.max(0, this.crew.findIndex(c => !c.out));
    const w = l.map(i => 1 / (1 + 1.4 * this.seen.filter(q => q === i).length)); let r = this.rng.next() * w.reduce((a, b) => a + b, 0); const i = l.find((_, k) => (r -= w[k]!) <= 0) ?? l[0]!;
    this.seen.push(i); if (this.seen.length > 3) this.seen.shift(); return i;
  }
  protected override turn(first: boolean) {
    if (first) { const l = [this.pick()], n = this.hard ? 2 + this.boss.phase : this.rng.next() < 0.35 + this.boss.phase * 0.25 ? 2 : 1; for (let k = 1; k < n; k++) { const i = this.pick(l); if (l.includes(i)) break; l.push(i); } this.aims = l; this.w = l[0]!; return; }
    // one who fell or left is let go: the attack goes on to somebody who still stands
    this.aims = this.aims.map(i => (this.crew[i]!.out || this.crew[i]!.down > 0 ? this.pick(this.aims) : i)).filter((v, i, l) => l.indexOf(v) === i); this.w = this.aims[0]!;
  }
  /** An attack aimed at one trainer comes to the others it is after in just the same way: what falls on or round them, what flies at them. Everything else lies where it lies, for all four. */
  override add(z: HazIn) {
    const x = super.add(z), a = this.w; if (this.aims.length < 2 || z.all || !this.cur || a !== this.aims[0]) return x;
    const p = this.crew[a]!.hero, B = this.boss, far = hyp(z.x - p.x, z.y - p.y), falls = z.k === 'circle' && !z.on && far < 75, flies = z.k === 'shot' && z.vx !== undefined && hyp(z.x - B.x, z.y - B.y) < 60;
    const w = flies ? Math.atan2(z.vy!, z.vx!) : 0, t = Math.atan2(p.y - z.y, p.x - z.x), d = Math.atan2(Math.sin(w - t), Math.cos(w - t)), v = flies ? hyp(z.vx!, z.vy!) : 0; if (!falls && !(flies && Math.abs(d) < 0.5)) return x;
    const lay: [number, number][] = [[z.x, z.y]], ways = [t];
    for (const b of this.aims.slice(1)) {
      if (this.haz.length > 170) break; const q = this.crew[b]!.hero; this.w = b;
      if (falls) { const [cx, cy] = this.clip(z.x + q.x - p.x, z.y + q.y - p.y, 4); if (lay.some(l => hyp(cx - l[0], cy - l[1]) < (z.r ?? 20) * 0.7)) continue; lay.push([cx, cy]); super.add({ ...z, x: cx, y: cy }); }
      else { const n = Math.atan2(q.y - z.y, q.x - z.x); if (ways.some(o => Math.abs(Math.atan2(Math.sin(n - o), Math.cos(n - o))) < 0.3)) continue; ways.push(n); super.add({ ...z, vx: Math.cos(n + d) * v, vy: Math.sin(n + d) * v }); }
    }
    this.w = a; return x;
  }
  // more ground = more places to stand and more gaps, as near as they were
  override safes(n: number, r: number, lo = 0.4, hi = 0.75) { const k = Math.max(n + 1, Math.ceil(n * 1.8)), o = super.safes(k, r + 3, lo, hi); return o; }
  override gaps(a: number, n: number, w: number) { return super.gaps(a, Math.ceil(n * 1.5), w + 2); }
  override field(look: string, safe: { x: number; y: number; r: number }[], tell: number, dmg: number, o: Partial<HazIn> = {}) { return super.field(look, safe, tell * 1.2, dmg, o); }

  // ---- the shell
  protected override phased() { this.shell = 1; this.shells++; this.ev.push({ k: 'shell', on: true }); }
  protected override takes(share: number) {
    const c = this.me; c.struck = this.t;
    if (this.shell <= 0) return share;
    const n = this.crew.filter(q => this.t - q.struck < TOGETHER_T).length, k = share * (1 + TOGETHER * (n - 1)) * (c.dyn > 0 ? DYNA_SHELL : 1) * this.by(LEFT_SHELL) / SHELL;
    c.cracked += Math.min(this.shell, k); this.shell -= k;
    if (this.shell <= 0) { this.shell = 0; this.ev.push({ k: 'shell', on: false }); this.breakOff(); this.expose(SHELL_OPEN); }
    return 0;
  }

  // ---- growing as big as the boss
  /** May the Pokemon that is out Dynamax now (or once its energy is full)? */
  get canGrow() { return this.giant && !this.me.dynUsed; }
  protected override stepOrders(i: Input) {
    const c = this.me; if (c.dyn > 0 && (c.dyn -= DT) <= 0) this.shrinkBack();
    if (!i.mega || !this.canGrow || c.dyn > 0) { super.stepOrders(i); return; }
    super.stepOrders({ ...i, mega: false }); if (c.gauge < 100 || this.mon.hp <= 0) return;
    c.dynUsed = true; c.dyn = DYNA_T; c.gauge = 0; const a = this.mon; a.cds = a.cds.map(() => 0); this.ev.push({ k: 'dyna', on: true, x: a.x, y: a.y });
  }
  private shrinkBack() { const c = this.me; if (c.dyn <= 0 && !c.dynUsed) return; c.dyn = 0; const a = this.mon; this.ev.push({ k: 'dyna', on: false, x: a.x, y: a.y }); }
  protected override swap(n: number, forced = false) { const was = this.act, big = this.me.dyn > 0; super.swap(n, forced); if (big && this.act !== was) this.shrinkBack(); }
  override fill(n: number) { if (this.me.dyn <= 0) super.fill(n); }
  protected override hurtMon(a: Ally, z: Haz, share = 1) { const k = this.monK; if (this.me.dyn > 0) this.monK = k * DYNA_HURT; super.hurtMon(a, z, share); this.monK = k; }
  // ---- falling, coming back
  protected override fell() {
    const c = this.me, a = this.mon; c.down = DOWN_T + DOWN_MORE * c.downs; c.downs++; a.order = null;
    this.ev.push({ k: 'down', x: c.hero.x, y: c.hero.y, t: c.down }); if (a.hp > 0) { a.hp = Math.max(0, a.hp - FALL_MON); if (a.hp <= 0) this.faint(a); }
  }
  protected override faint(a: Parameters<Fight['hurtMon']>[0]) { super.faint(a); const c = this.me; if (!c.out && c.team.every(q => q.hp <= 0)) { c.out = true; c.wait = BACK_T + BACK_MORE * c.backs; this.ev.push({ k: 'out', t: c.wait }); } }
  /** With all three fallen, the one that suits the boss best gets up again, and its trainer goes on with it. */
  private back() {
    const c = this.me, h = c.hero, best = (a: Ally) => Math.max(0, ...a.moves.map(m => (m.none ? 0 : m.bp * this.effOf(m, a)))); let k = 0; c.team.forEach((a, i) => { if (best(a) > best(c.team[k]!)) k = i; });
    c.out = false; c.wait = 0; c.backs++; c.down = 0; h.hp = Math.max(h.hp, UP_HP); h.inv = UP_SAFE; h.roll = h.rcd = h.slow = 0; [h.x, h.y] = this.clip(h.x, h.y);
    c.team.forEach((q, i) => { q.out = i === k; q.order = null; }); c.act = k; const a = this.mon; a.hp = BACK_HP; a.boosts = {}; a.buffT = 0; a.cds = a.cds.map(() => 0); a.x = h.x; a.y = h.y + 14; a.anim = 'idle'; a.a0 = this.t; this.ev.push({ k: 'back', i: k, x: h.x, y: h.y });
  }
  /** Does `q` stand at the side of the fallen `c`? */
  private beside(q: RaidCrew, c: RaidCrew) { return !q.out && q.down <= 0 && hyp(q.hero.x - c.hero.x, q.hero.y - c.hero.y) < HELP_R; }
  private cheer(i: Cheer) {
    const c = this.me; if (c.charge < 1) return; c.charge = 0; c.calls++;
    if (i === 0) { c.helped += this.atkT > 4 ? 0.3 : 1; this.atkT = CHEER_T; } else if (i === 1) { c.helped += this.defT > 4 ? 0.3 : 1; this.defT = CHEER_T; }
    else { let got = 0; this.crew.forEach((q, k) => { got += q.far ? this.gives(q) : this.cheered(k); }); c.helped += Math.min(1, got / 75); }
    this.ev.push({ k: 'cheer', c: i });
  }

  /** What a healing cheer is worth to somebody now, in points of a trainer's HP. */
  gives(c: RaidCrew) { return c.out ? 20 : Math.min(CHEER_MON, 1 - c.team[c.act]!.hp) * 60 + (c.down > 0 ? 0 : Math.min(CHEER_HP, TRAINER_HP - c.hero.hp)); }
  /** The healing cheer reaches the trainer at place `k` and the Pokemon that is out; with none left, one is up again sooner. */
  cheered(k: number) { const c = this.crew[k]!, h = c.hero, v = this.gives(c); if (c.out) { if (c.wait > 0) c.wait = Math.max(0.05, c.wait - BACK_CUT); return v; }
    const a = c.team[c.act]!, p = Math.min(CHEER_MON, 1 - a.hp); if (a.hp > 0 && p > 0) { a.hp += p; this.ev.push({ k: 'heal', x: a.x, y: a.y, n: Math.round(p * 100), who: 'mon', w: k }); }
    if (c.down > 0) return v; const n = Math.min(CHEER_HP, TRAINER_HP - h.hp); h.hp += n; h.slow = 0; if (n > 0) this.ev.push({ k: 'heal', x: h.x, y: h.y, n: Math.round(n), who: 'hero', w: k }); return v;
  }

  // ---- online: what this device only shows
  protected override land(f: Flying, a: Ally) {
    if (this.me.far) { if (!this.told) return; super.land(f, a); return; }
    if (!this.mirror) { super.land(f, a); return; }
    // our own blow on a boss worked out elsewhere: shown at once, counted there
    const m = f.m, b = this.boss; this.strikes.push({ w: this.w, act: this.act, slot: Math.max(0, a.moves.indexOf(m)), share: f.share, crit: f.crit, eff: f.eff, to: f.to, last: f.last });
    const c = f.to < 0 ? this.things.find(q => q.id === f.to) : f.to ? this.clones.find(q => q.id === f.to) : null, p = c ?? b; if (!c && this.away) return;
    const none = !c && (b.safe > 0 || (!!b.ward && this.t < b.ward.until && m.bp > 0 && Math.abs(wrap(Math.atan2(a.y - b.y, a.x - b.x) - b.face)) < b.ward.half)), k = (b.exposed > 0 ? EXPOSED : 1) * (b.dr && this.t < b.dr.until ? b.dr.k : 1);
    this.ev.push({ k: 'hit', x: p.x, y: p.y, n: c || none || !m.bp ? 0 : Math.round(f.share * k * 100), crit: f.crit, eff: none ? 0 : m.bp && f.share ? this.effOf(m, a) : 1, type: m.type, way: m.way, last: f.last, ...(c ? { clone: true } : {}) });
    if (!c && !none && m.bp) { this.fill(f.share * k / (this.hpk * (this.hard ? 1.2 : 1)) * 150); if (m.drain > 0) a.hp = Math.min(1, a.hp + f.share * m.drain * 0.5); } else if (c) this.fill(1.5);
  }
  private told = false;
  /** (the boss's device) A blow another device tells of. */
  struck(s: Raid['strikes'][number]) {
    const c = this.crew[s.w], a = c?.team[s.act], m = a?.moves[s.slot]; if (!c || !a || !m || this.over || this.mirror || !(s.share >= 0)) return; const was = this.w, n = this.ev.length; this.w = s.w; this.told = true;
    this.land({ w: s.w, x: a.x, y: a.y, m, share: Math.min(s.share, 6), crit: !!s.crit, eff: s.eff, to: s.to, t: 0, v: 0, last: !!s.last }, a); this.told = false; for (let i = n; i < this.ev.length; i++) this.ev[i]!.w ??= s.w; this.w = was;
  }
  private drift(c: RaidCrew) {
    const h = c.hero, a = c.team[c.act]!; c.tx += h.vx * DT; c.ty += h.vy * DT; const dx = c.tx - h.x, dy = c.ty - h.y, k = hyp(dx, dy) > 90 ? 1 : 0.28; h.x += dx * k; h.y += dy * k; h.roll = Math.max(0, h.roll - DT); h.inv = Math.max(0, h.inv - DT); h.hurt = Math.max(0, h.hurt - DT); h.slow = Math.max(0, h.slow - DT); if (c.down > 0.05) c.down -= DT; if (c.wait > 0.05) c.wait -= DT;
    const ex = c.ax - a.x, ey = c.ay - a.y, q = hyp(ex, ey) > 140 ? 1 : 0.24; a.x += ex * q; a.y += ey * q; a.flash = Math.max(0, a.flash - DT); this.guard = Math.max(0, this.guard - DT);
  }
  /** The boss between two words of the device that works it out: it walks on, its pose ends, what is laid goes on by itself. */
  private ghost() {
    const b = this.boss, o = this.off; b.flash = Math.max(0, b.flash - DT); b.safe = Math.max(0, b.safe - DT); b.exposed = Math.max(0, b.exposed - DT); if (b.once && this.t >= b.once) { b.once = 0; b.anim = 'idle'; b.a0 = this.t; b.loop = true; } b.air += Math.max(-DT * 3.4, Math.min(DT * 2.6, b.airTo - b.air));
    if (b.goal) { const dx = b.goal.x - b.x, dy = b.goal.y - b.y, l = hyp(dx, dy), v = b.goal.v * DT; if (l <= v) { b.x = b.goal.x; b.y = b.goal.y; b.goal = null; } else { b.x += (dx / l) * v; b.y += (dy / l) * v; } }
    b.x += o.x * 0.2; b.y += o.y * 0.2; o.x *= 0.8; o.y *= 0.8; for (const t of this.things) t.flash = Math.max(0, t.flash - DT); this.things = this.things.filter(t => this.t < t.until + 0.3);
    for (const z of this.haz) { const d = this.drifts.get(z.id); if (!d) continue; z.x += d.vx * DT + d.ex * 0.25; z.y += d.vy * DT + d.ey * 0.25; d.ex *= 0.75; d.ey *= 0.75; if (d.va) z.a = (z.a ?? 0) + d.va * DT; }
    const ids = new Map(this.haz.filter(z => z.k === 'shot').map(z => [z.id, z])); this.stepHaz(); for (const z of this.haz) ids.delete(z.id); for (const [id, z] of ids) { this.drifts.delete(id); if (z.hit.size) this.ended.push(id); }
  }
  /** This device works the boss out from now on: whatever was under way is dropped, it draws breath and goes on. */
  takeOver() {
    this.mirror = this.hold = false; const n = Math.max(0, ...this.haz.map(z => z.id), ...this.things.map(t => -t.id), ...this.clones.map(c => c.id)); this.ids = n + 5000; this.drifts.clear(); this.off = { x: 0, y: 0 }; this.strikes = []; this.ended = [];
    this.breakOff(); this.haz = []; const b = this.boss; b.form = this.def.forms[b.phase]!; b.look = null; b.rest = Math.max(b.rest, 1.4); this.aims = [Math.max(0, this.up4()[0] ?? 0)]; this.pose('idle');
  }

  /** One step of everybody: `inp[i]` = what the trainer at place i does. Events carry the place they belong to. */
  stepAll(inp: Input[]) {
    this.ev = []; if (this.over) return; this.t += DT;
    const mark = (from: number) => { for (let i = from; i < this.ev.length; i++) this.ev[i]!.w ??= this.w; };
    const aim = this.w;
    if (this.intro > 0) { this.intro -= DT; this.boss.face = this.aim(); for (let k = 0; k < this.crew.length; k++) { this.w = k; if (this.me.far) this.drift(this.me); else this.stepAllies({ mx: 0, my: 0 }); } this.w = aim; return; }
    this.atkT = Math.max(0, this.atkT - DT); this.defT = Math.max(0, this.defT - DT); this.atkK = this.atkT > 0 ? CHEER_ATK : 1; this.defK = this.defT > 0 ? CHEER_DEF : 1;
    for (let k = 0; k < this.crew.length; k++) {
      this.w = k; const c = this.me, i = inp[k] ?? { mx: 0, my: 0 }, n = this.ev.length;
      if (c.far) { this.drift(c); continue; }
      c.charge = Math.min(1, c.charge + (c.out ? OUT_CHARGE : this.by(LEFT_CHARGE)) * DT / CHARGE_T); if (i.cheer !== undefined && i.cheer !== null) this.cheer(i.cheer as Cheer);
      if (c.out) { if (c.wait > 0 && (c.wait -= DT) <= 0) this.back(); mark(n); continue; }
      c.team.forEach((a, j) => { if (j !== c.act && a.hp > 0 && a.hp < REST_TO) a.hp = Math.min(REST_TO, a.hp + REST_RATE * DT); });
      if (c.down > 0) { c.aided = this.crew.some((q, j) => j !== k && this.beside(q, c)); c.down -= DT * (c.aided ? HELP_K : 1); const h = c.hero; h.vx = h.vy = 0; if (c.down <= 0) { c.down = 0; h.hp = UP_HP; h.inv = UP_SAFE; h.roll = h.rcd = h.slow = 0; [h.x, h.y] = this.clip(h.x, h.y); const a = this.mon; a.x = h.x; a.y = h.y + 14; this.ev.push({ k: 'up', x: h.x, y: h.y }); } mark(n); continue; }
      c.stood += DT; c.aided = false; if (this.crew.some(q => q.down > 0 && this.beside(c, q))) c.helped += DT * 0.12;
      this.stepHero(i); this.stepOrders(i); const k0 = this.atkK; this.atkK = k0 * this.by(LEFT_ATK) * (c.dyn > 0 ? DYNA_ATK : 1); this.stepAllies(i); this.atkK = k0; mark(n);
    }
    let n = this.ev.length; this.stepFly(); mark(n);
    for (const e of this.ev) { const c = this.crew[e.w ?? 0]; if (c && !c.far && !c.out && (e.k === 'dodge' || (e.k === 'hit' && e.last && !e.clone && e.eff !== 0))) c.charge = Math.min(1, c.charge + (e.k === 'dodge' ? CHARGE_DODGE : CHARGE_HIT) * this.by(LEFT_CHARGE)); }
    // the boss: between two attacks it looks at whoever it was after, unless they are gone
    if (this.mirror) { this.w = this.aims[0] ?? aim; if (!this.hold) this.ghost(); this.marked = this.cur ? this.aims : this.marked; for (const c of this.crew) if (!c.far && c.hero.hp <= 0 && !c.down && !c.out) { this.w = this.crew.indexOf(c); this.fell(); } this.w = aim; return; }
    this.w = aim; if (this.me.out || this.me.down > 0) this.w = this.pick([aim]);
    n = this.ev.length; this.stepBoss(); this.stepThings(); mark(n); const now = this.w;
    this.marked = this.cur ? this.aims : []; this.stepHaz(); this.w = now;
    for (const c of this.crew) if (!c.far && c.hero.hp <= 0 && !c.down && !c.out) { this.w = this.crew.indexOf(c); this.fell(); this.w = now; }
    if (this.boss.hp <= 0) { this.over = 'win'; this.haz = []; this.fly = []; this.clones = []; this.things = []; this.dark = 0; this.wind = null; this.boss.air = 0; this.boss.gone = false; this.pose('hurt'); this.ev.push({ k: 'win' }); }
    else if (this.crew.every(c => c.out)) { this.over = 'lose'; this.ev.push({ k: 'lose', why: 'mons' }); }
    else if (this.t > LIMIT) { this.over = 'lose'; this.ev.push({ k: 'lose', why: 'time' }); }
  }
  /** (boss fights' own single step: never used here) */
  override step(i: Input) { this.stepAll([i]); }
  /** What a hit does to a trainer at this moment, of 100 (for the bots' tuning). */
  blowOf(dmg: number) { return Math.min(HERO_CAP, dmg * HERO_HURT * this.pow * (this.hard ? 1.25 : 1)) * this.defK; }
}
export { EXPOSED };
