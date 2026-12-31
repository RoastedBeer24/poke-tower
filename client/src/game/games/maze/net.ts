// 시공의 미궁 for two: the host runs the whole room (session.ts); the guest runs its own hero, judges by itself what hits it and draws the rest from what the host tells 20 times a second.
// Pure: messages go in and out through `send` / `hear` (ui/multi/maze.ts carries them; tests/maze.test.ts joins two directly).
import { newHero, warps, World, type Act2, type Arena, type Foe, type Input, type MEvent, type Mz, type Spot } from './engine';
import { loadFinals, standDef } from './final';
import { mmove } from './moves';
import { flagsOf, setFlags, tellW2, hearW2, type W2Row } from './feats';
import { buildOf, cleanRun, defsOf, optsOf, type Run } from './run';
import { Session, type Ask, type SEvent } from './session';

/** What the screen plays, whoever runs it. */
export interface Drive { me: number; g: World; r: Run; roomNo: number; step(i: Input): MEvent[]; drain(): SEvent[]; ask(a: Ask): void; lag?: boolean }
export class Solo implements Drive { me = 0; s: Session; constructor(r: Run) { this.s = new Session(r); } get g() { return this.s.g; } get r() { return this.s.r; } get roomNo() { return this.s.roomNo; } step(i: Input) { return this.s.step([i]); } drain() { return this.s.drain(); } ask(a: Ask) { this.s.ask(0, a); } }

const EVERY = 3, r1 = (n: number) => Math.round(n * 10) / 10, r2 = (n: number) => Math.round(n * 100) / 100; // a message every third step = 20 a second
type FoeRow = [number, string, number, number, number, string, number, number, number, number, string, number, number, number, number, number?]; // id, kind, x, y, face, pose, since, hp, max, state, elite, air, safe, born in, phase, 미궁 2.0's states
type Snap = { k: 's'; no: number; t: number; h: (number | string)[]; me: number[]; f: FoeRow[]; d: [number, string, number, number, number][]; z: Partial<Mz>[]; x: number[]; e: MEvent[]; ph: World['phase']; sp: Spot[]; c: number; time: number; /** a 도전 방: what is left, how it ended (-1 = open) */ tr?: [number, number]; /** a 최종 보스's room: its ground and the boss as they are now, and where those of its attacks are that a guest cannot work out by itself (id, x, y, vx, vy) */ ar?: Arena; zx?: number[][]; /** 미궁 2.0: weather, terrain and what the heroes' moves have set up */ w2?: W2Row };
export type HostMsg = Snap | { k: 'room'; no: number; r: Run } | { k: 'run'; no: number; r: Run } | { k: 'ev'; e: SEvent[] };
export type GuestMsg = { k: 'p'; no: number; p: (number | string)[]; hurts: { id: number; n: number }[]; acts: Act2[]; use?: string } | { k: 'ask'; no: number; a: Ask } | { k: 'hi' };
const ST = ['brn', 'psn', 'wet', 'chill', 'frz', 'seed', 'curse', 'weak', 'par', 'slow'] as const;
const pack = (f: Foe) => ST.reduce((s, k, i) => s | (f.st[k] > 0 ? 1 << i : 0), 0);
const MINE = new Set<MEvent['k']>(['live', 'end', 'use', 'dodge']);

export class Host implements Drive {
  me = 0; s: Session; private n = 0; private known = new Map<number, Mz>(); private ended: number[] = []; private evs: MEvent[] = []; private fresh: Mz[] = []; private pre: MEvent[] = []; private seen = new Map<number, Mz>(); private inbox: GuestMsg[] = []; private sentRoom = -1; heard = 0; private outEv: SEvent[] = []; private print = '';
  constructor(r: Run, private send: (m: HostMsg) => void) { this.s = new Session(r); this.ready(); }
  get g() { return this.s.g; } get r() { return this.s.r; } get roomNo() { return this.s.roomNo; }
  private ready() { const h = this.g.heroes[1]; if (h) h.remote = true; this.known.clear(); this.seen.clear(); this.ended = []; this.evs = []; this.fresh = []; this.sentRoom = this.roomNo; this.send({ k: 'room', no: this.roomNo, r: this.r }); }
  hear(m: GuestMsg) { if (m.k === 'hi') { this.send({ k: 'room', no: this.roomNo, r: this.r }); for (const z of this.g.haz) if (z.own !== 1) this.fresh.push(z); return; } if (this.inbox.length < 60) this.inbox.push(m); }
  /** The friend is gone: the host goes on alone. */
  drop() { const h = this.g.heroes[1], p = this.r.ps[1]; if (h) { h.gone = true; h.down = 0; } if (p) this.s.leave(1); }
  private apply(m: GuestMsg) {
    const g = this.g, h = g.heroes[1]; if (!h || h.gone || m.k === 'hi' || m.no !== this.roomNo) return; if (m.k === 'ask') { this.s.ask(1, m.a); return; }
    const [x, y, face, vx, vy, anim, age, loop, roll, dash, inv] = m.p as [number, number, number, number, number, string, number, number, number, number, number]; if (![x, y, face, vx, vy, age].every(Number.isFinite)) return; this.heard = g.t;
    if (h.down <= 0) { h.tx = x + vx * 0.05; h.ty = y + vy * 0.05; if (Math.hypot(x - h.x, y - h.y) > (roll > 0 && warps(h) ? 30 : 90)) { h.x = x; h.y = y; } h.vx = vx; h.vy = vy; h.face = face; h.roll = roll; h.inv = Math.max(h.inv, inv); if (dash > 0) h.dash = { vx: 0, vy: 0, t: dash }; if (h.anim !== anim || !loop) { h.anim = anim; h.a0 = g.t - age; h.loop = !!loop; }
      for (const a of m.acts.slice(0, 8)) { const ox = h.x, oy = h.y; h.x = a.x; h.y = a.y; h.face = a.a; if (a.k === 'c') { const id = h.b.moves[a.slot], mv = id ? mmove(id) : null; if (mv) { h.m.full = a.full; h.m.ctr = a.ctr; g.fire(h, a.slot, mv, a.a, a.ad, a.step); h.dash = null; g.ev.push({ k: 'cast', i: 1, m: mv.id, slot: a.slot, x: a.x, y: a.y, a: a.a }); } } else if (a.k === 'r') g.rollFx(h); else g.rollEnd(h); h.x = ox; h.y = oy; }
      for (const q of m.hurts.slice(0, 8)) { const z = this.seen.get(q.id); if (!z) continue; const f = g.foes.find(o => o.id === z.src); g.hurt(h, Math.min(60, Math.max(0, q.n)), z.type, f, { tick: !!z.tick, x: z.x, y: z.y, kb: z.kb, mv: z.move }); } }
    if (m.use) g.ev.push({ k: 'use', i: 1, id: m.use });
  }
  step(i: Input): MEvent[] {
    const g0 = this.g; g0.ev = []; const uses: string[] = []; for (const m of this.inbox.splice(0)) this.apply(m); for (const z of this.g.haz) if (z.own === 1) this.seen.set(z.id, z); this.pre = g0.ev.filter(e => e.k !== 'use'); for (const e of g0.ev) if (e.k === 'use') uses.push(e.id); const before = new Set(this.g.haz.map(z => z.id));
    for (const id of uses) this.s.useBy(1, id); const g = this.g; if (this.roomNo !== this.sentRoom) { this.forward(); this.ready(); return [...this.pre]; }
    const ev = this.s.step([i, { mx: 0, my: 0 }]); for (const z of g.haz) { if (!before.has(z.id) && !z.twin && (z.own !== 1 || z.tag !== 'trail')) this.fresh.push(z); if (z.own < 0) this.seen.set(z.id, z); } if (this.seen.size > 400) for (const k of [...this.seen.keys()].slice(0, 150)) this.seen.delete(k);
    for (const z of this.fresh) this.known.set(z.id, z); const now = new Set(g.haz.map(z => z.id)); for (const [id, z] of this.known) if (!now.has(id)) { this.known.delete(id); if (z.t < z.tell + z.live - 0.02) this.ended.push(id); } for (const e of ev) if (!MINE.has(e.k)) this.evs.push(e);
    this.forward(); if (this.roomNo !== this.sentRoom) { this.ready(); return [...this.pre, ...ev]; } if (++this.n % EVERY === 0) this.tellAll(); return [...this.pre, ...ev];
  }
  private forward() { const l = this.s.drain(); if (l.length) { this.outEv.push(...l); this.send({ k: 'ev', e: l }); } const p = JSON.stringify([this.r.ps, this.r.cleared, this.r.coins, this.r.gates.length, this.r.shop, this.r.state, this.r.ev, this.r.ev2, this.r.endless]); if (p !== this.print) { this.print = p; this.send({ k: 'run', no: this.roomNo, r: this.r }); } }
  drain() { const l = this.outEv; this.outEv = []; return l; }
  ask(a: Ask) { this.s.ask(0, a); this.forward(); }
  private tellAll() {
    const g = this.g, h = g.heroes[0]!, o = g.heroes[1]; const z = this.fresh.filter(q => g.haz.includes(q)).map(({ hit: _h, m, trail: _t, ext: _e, ...q }) => ({ ...q, x: r1(q.x), y: r1(q.y), t: r2(q.t), ...(m ? { mv: m.id } : {}) })) as Partial<Mz>[]; void 0;
    const A = g.arena, zx = A ? g.haz.filter(q => q.ext && (q.mv || q.turn || q.bounce)).map(q => [q.id, r1(q.x), r1(q.y), r1(q.vx ?? 0), r1(q.vy ?? 0)]) : [];
    this.send({ k: 's', no: this.roomNo, t: r2(g.t), h: [r1(h.x), r1(h.y), r2(h.face), h.anim, r2(g.t - h.a0), h.loop ? 1 : 0, Math.ceil(h.hp), h.max, r1(h.armor), r1(h.veil), h.down, r2(h.raise), r2(h.roll), h.dash ? 0.1 : 0, r2(h.inv), r2(h.guard), h.gone ? 1 : 0, h.up.atk, h.up.def, h.up.spe, Math.round(h.dealt), h.kills], me: o ? [Math.ceil(o.hp), o.max, r1(o.armor), r1(o.veil), o.down, r2(o.raise), r1(o.m.cdr ?? 0), Math.round(o.dealt), o.kills, o.took] : [],
      f: g.foes.map(f => [f.id, f.sp, r1(f.x), r1(f.y), r2(f.face), f.anim, r2(g.t - f.a0), Math.ceil(f.hp), Math.round(f.max), pack(f), f.elite, r2(f.air), r2(f.safe), r2(Math.max(0, f.born - g.t)), f.phase, g.w2 ? flagsOf(g, f) : undefined].slice(0, g.w2 ? 16 : 15) as FoeRow), ...(g.w2 ? { w2: tellW2(g) } : {}), d: g.drops.map(d => [d.id, d.k, r1(d.x), r1(d.y), d.n]), z, x: this.ended, e: this.evs, ph: g.phase, sp: g.spots, c: this.r.coins, time: Math.round(this.r.time), ...(g.trial ? { tr: [r1(g.trial.left), g.trial.ok === null ? -1 : g.trial.ok ? 1 : 0] as [number, number] } : {}), ...(A ? { ar: { ...A, shrink: r1(A.shrink), open: r2(A.open), wind: [Math.round(A.wind[0]), Math.round(A.wind[1])] as [number, number] }, ...(zx.length ? { zx } : {}) } : {}) }); this.fresh = []; this.ended = []; this.evs = [];
  }
}

export class Guest implements Drive {
  me = 1; g!: World; r!: Run; roomNo = -1; private n = 0; private evs: MEvent[] = []; private out: SEvent[] = []; private cdr = 0; private use: string | undefined; last = 0; private sizes = new Map<number, number>();
  constructor(private send: (m: GuestMsg) => void) { void loadFinals(); send({ k: 'hi' }); }
  get on() { return this.roomNo >= 0; }
  hear(m: HostMsg) {
    if (m.k === 'room') { const r = cleanRun(m.r); if (!r || (m.no === this.roomNo && this.g)) return; this.r = r; this.roomNo = m.no; this.cdr = 0; const o = optsOf(r); /* what hits a guest is judged by its own room: as strong as in the host's */ this.g = new World(r.room, r.ps.map((p, i) => newHero(i, buildOf(r, i), p.hp, p.max)), { seed: r.seed, pow: o.pow, hpk: 1, asc: r.asc, waves: [], defs: defsOf(r), coin: 1, ...(r.gate.kind === 'trial' && !r.cleared ? { trial: o.trial } : {}) }, true); this.g.meI = 1; this.g.phase = 'in'; return; }
    if (!this.on || ('no' in m && m.no !== this.roomNo)) return; if (m.k === 'ev') { this.out.push(...m.e); return; }
    if (m.k === 'run') { const r = cleanRun(m.r); if (!r) return; this.r = r; r.ps.forEach((_, i) => { const h = this.g.heroes[i]; if (h) { const b = buildOf(r, i); if (JSON.stringify(b) !== JSON.stringify(h.b)) h.b = b; } }); return; }
    if (m.k === 's') this.snap(m);
  }
  private snap(m: Snap) {
    const g = this.g, h = g.heroes[0]!, o = g.heroes[1]!; this.last = 0; g.phase = m.ph; g.spots = m.sp; this.r.coins = m.c; this.r.time = m.time; if (m.tr) { if (!g.trial) { const t = optsOf(this.r).trial; if (t) g.trial = { ...t, left: t.n, ok: null }; } if (g.trial) { g.trial.left = m.tr[0]; g.trial.ok = m.tr[1] < 0 ? null : !!m.tr[1]; } }
    { const [x, y, face, anim, age, loop, hp, mx, armor, veil, down, raise, roll, dash, inv, guard, gone, a, d, s, dealt, kills] = m.h as [number, number, number, string, ...number[]]; Object.assign(h, { tx: x, ty: y, face, hp, max: mx, armor, veil, down, raise, roll, inv, guard, gone: !!gone, dealt, kills }); h.vx = 0; h.dash = dash ? { vx: 0, vy: 0, t: 0.08 } : null; h.up = { atk: a!, def: d!, spe: s! }; if (Math.hypot(x - h.x, y - h.y!) > (roll! > 0 && warps(h) ? 30 : 90)) { h.x = x; h.y = y; } if (h.anim !== anim || !loop) { h.anim = anim; h.a0 = g.t - age!; h.loop = !!loop; } }
    if (m.me.length) { const [hp, mx, armor, veil, down, raise, cdr, dealt, kills, took] = m.me as number[]; const was = o.down; Object.assign(o, { hp, max: mx, armor, veil, down, raise, dealt, kills, took }); if (down! > 0 && was <= 0) { o.act = null; o.dash = null; o.roll = 0; o.anim = 'hurt'; o.a0 = g.t; o.loop = false; } if (was > 0 && down! <= 0) o.inv = 2; if (cdr! > this.cdr) { for (let k = 1; k < 4; k++) o.cds[k] = Math.max(0, o.cds[k]! - (cdr! - this.cdr)); this.cdr = cdr!; } }
    const A = (g.arena = m.ar ?? null), boss0 = A ? g.o.defs[A.sp] : undefined;
    const old = new Map(g.foes.map(f => [f.id, f])); g.foes = m.f.flatMap(q => { const [id, sp, x, y, face, anim, age, hp, mx, st, elite, air, safe, born, phase, fl] = q, d = A && boss0 ? (id === A.boss ? boss0 /* whatever form it has taken */ : A.things.some(t => t[0] === id) ? standDef(sp, 12, boss0.el) : A.clones.some(c => c[0] === id) ? standDef(sp, boss0.body, boss0.el) : g.o.defs[sp]) : g.o.defs[sp]; if (!d) return []; let f = old.get(id); if (!f) f = { id, sp, d, x, y, face, hp, max: mx, born: g.t + born, anim, a0: g.t - age, loop: true, once: 0, cur: null, rest: 9, tg: 0, goal: null, kx: 0, ky: 0, stun: 0, st: { brn: 0, brnT: 0, psn: 0, psnT: 0, wet: 0, chill: 0, chillT: 0, frz: 0, seed: 0, curse: 0, curseD: 0, weak: 0, par: 0, slow: 0, atk: 0, def: 0, spe: 0 }, by: 0, flash: 0, elite, phase, safe, air, airTo: air, last: '', mem: {}, link: [-9, -9], linkCd: 0, steam: 0, used: new Map(), roam: 0 }; if (hp < f.hp - 0.5) f.flash = 0.08; if (A) { f.mem.hid = id === A.boss && A.hid ? 1 : 0; f.sp = sp; } f.tx = x; f.ty = y; if (Math.hypot(x - f.x, y - f.y) > 120) { f.x = x; f.y = y; } f.face = face; f.hp = hp; f.max = mx; f.air = air; f.safe = safe; f.phase = phase; f.born = born > 0 ? g.t + born : Math.min(f.born, g.t); if (f.anim !== anim || age < g.t - f.a0 - 0.2) { f.anim = anim; f.a0 = g.t - age; f.loop = anim === 'walk' || anim === 'idle'; } ST.forEach((k, i) => { f!.st[k] = st & (1 << i) ? 1 : 0; }); if (g.w2) setFlags(g, f, fl ?? 0); return [f]; }); if (g.w2 && m.w2) hearW2(g, m.w2);
    for (const id of m.x) { const z = g.haz.find(q => q.id === id); if (z) z.t = Math.max(z.t, z.tell + z.live); }
    if (m.zx) for (const [id, x, y, vx, vy] of m.zx) { const z = g.haz.find(q => q.id === id); if (z) { z.x = x!; z.y = y!; if (z.k === 'shot') { z.vx = vx!; z.vy = vy!; } } }
    for (const z of m.z) { if (g.haz.some(q => q.id === z.id)) continue; const mv = (z as { mv?: string }).mv; g.haz.push({ ...z, ...(mv ? { m: mmove(mv) ?? undefined } : {}), hit: new Map() } as Mz); }
    const drops = new Map(g.drops.map(d => [d.id, d])); g.drops = m.d.map(([id, k, x, y, n]) => { const d = drops.get(id); return d ? { ...d, x, y, vx: 0, vy: 0 } : { id, x, y, vx: 0, vy: 0, k: k as 'coin' | 'berry', n, t: 0 }; }); this.evs.push(...m.e.filter(e => e.k !== 'roll' && e.k !== 'cast' ? true : e.i !== 1)); void this.sizes;
  }
  step(i: Input): MEvent[] {
    if (!this.on) return []; const g = this.g; this.last += 1 / 60; g.step([{ mx: 0, my: 0 }, i]); const mine = g.ev, h = g.heroes[1]!; for (const e of mine) if (e.k === 'use') this.use = e.id;
    if (++this.n % EVERY === 0) { this.send({ k: 'p', no: this.roomNo, p: [r1(h.x), r1(h.y), r2(h.face), r1(h.vx), r1(h.vy), h.anim, r2(g.t - h.a0), h.loop ? 1 : 0, r2(Math.max(0, h.roll)), h.dash ? r2(h.dash.t) : 0, r2(h.inv)], hurts: g.hurts, acts: g.log, ...(this.use ? { use: this.use } : {}) }); g.hurts = []; g.log = []; this.use = undefined; }
    const l = [...mine, ...this.evs]; this.evs = []; return l;
  }
  drain() { const l = this.out; this.out = []; return l; }
  ask(a: Ask) { this.send({ k: 'ask', no: this.roomNo, a }); }
}
