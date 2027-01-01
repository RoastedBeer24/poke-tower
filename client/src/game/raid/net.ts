// 레이드 online: up to four devices, one fight. One of them (`boss`) works the boss out: what it does, everything it lays, its HP and shell, and the bots; every trainer's own device moves that trainer and
// judges what hits them, so rolling away feels as it does alone. Fifteen times a second each device tells all the others about its own trainers; the boss's device also tells what changed about the boss.
// Whoever falls silent is played by a bot until they are heard again; if that is the boss's device, the next trainer's takes over (`term` counts the takeovers: the highest one counts).
// Pure: messages go in and out through `send` / `hear` (ui/multi/raid.ts carries them; tests/raidNet.test.ts joins several directly).
import { DT, type Clone, type Flying, type Haz, type Input, type LEvent, type Thing } from '../legend/engine';
import { botMem, MATE, mateInput, type BotMem } from './bots';
import { CHEER_T, type Raid, type RaidCrew } from './fight';
import type { RaidLink } from './link';

const EVERY = 4, r1 = (n: number) => Math.round(n * 10) / 10, r2 = (n: number) => Math.round(n * 100) / 100, r4 = (n: number) => Math.round(n * 1e4) / 1e4;
export const /** no word of the boss's device for this long: the boss stands still */ HOLD_MS = 700, /** ... and another device takes over (sooner when it is known to be gone) */ TAKE_MS = 2600, GONE_MS = 900, /** a trainer unheard for this long is played by a bot */ BOT_MS = 5000;
type Obj = Record<string, unknown>;
/** A trainer: [seat, numbers, per Pokemon [hp, form], who is out [x, y, face, animation, its age, loops], order's slot, what flies, and now and then what only a device taking over needs]. */
type Row = [number, number[], [number, string][], [number, number, number, string, number, number], number, number[][], Deep?];
type Deep = { cds: number[][]; b: Partial<Record<string, number>>[]; bt: number[]; use: number[]; sc: number };
export type RaidMsg =
  | { k: 'p'; from: number; term: number; c: Row[]; e?: LEvent[]; s?: Raid['strikes']; g?: number[]; boss?: 1; t?: number; b?: Obj; z?: Obj[]; x?: number[]; m?: Obj[]; sc?: number[][]; own?: string[]; full?: 1 }
  | { k: 'hi'; from: number } | { k: 'yield'; from: number; to: number; term: number } | { k: 'bye'; from: number };
/** What happens to one trainer: told by their own device. */
const THEIRS = new Set<LEvent['k']>(['order', 'hurt', 'monhurt', 'faint', 'dodge', 'swap', 'mega', 'heal', 'roll', 'guard', 'down', 'up', 'out', 'back', 'cheer', 'dyna']);
const NEVER = new Set<LEvent['k']>(['live', 'end', 'no']);

function rowOf(g: Raid, w: number, deep: boolean): Row {
  const c = g.crew[w]!, h = c.hero, a = c.team[c.act]!, d: Deep | undefined = deep ? { cds: c.team.map(q => q.cds.map(r1)), b: c.team.map(q => q.boosts), bt: c.team.map(q => r1(q.buffT)), use: c.team.map(q => (q.sash ? 1 : 0) + (q.berry ? 2 : 0)), sc: r1(c.swapCd) } : undefined;
  return [w, [r1(h.x), r1(h.y), r1(h.vx), r1(h.vy), r2(h.face), Math.ceil(h.hp), r2(Math.max(0, h.roll)), r2(h.slow), r2(h.inv), c.act, Math.round(c.gauge), r1(c.mega), r1(c.surge), r1(c.down), c.downs, c.out ? 1 : 0, r2(c.charge), r2(c.helped), Math.round(c.stood), c.hits, c.dodges, r2(c.guard), r1(c.dyn), c.dynUsed ? 1 : 0, c.calls, c.aided ? 1 : 0, r1(c.wait), c.backs],
    c.team.map(q => [r4(q.hp), q.form]), [r1(a.x), r1(a.y), r2(a.face), a.anim, r2(g.t - a.a0), a.order ? 1 : 0], a.order?.slot ?? -1,
    g.fly.filter(f => f.w === w).map(f => [r1(f.x), r1(f.y), c.act, Math.max(0, a.moves.indexOf(f.m)), f.to]), ...(d ? [d] : [])] as Row;
}
/** What a trainer's row tells: to be shown, or (`mine`) to go on from. */
function takeRow(g: Raid, r: Row, mine: boolean) {
  const [w, n, team, out, slot, fly, deep] = r, c = g.crew[w]; if (!c || !Array.isArray(n) || n.length < 28 || !n.every(Number.isFinite)) return; const h = c.hero, was = c.act;
  c.tx = n[0]!; c.ty = n[1]!; h.vx = n[2]!; h.vy = n[3]!; h.face = n[4]!; h.hp = n[5]!; h.roll = n[6]!; h.slow = n[7]!; h.inv = n[8]!; if (c.team[n[9]!]) c.act = n[9]!; c.gauge = n[10]!; c.mega = n[11]!; c.surge = n[12]!; c.down = n[13]!; c.downs = n[14]!; c.out = !!n[15]; c.charge = n[16]!; c.helped = n[17]!; c.stood = n[18]!; c.hits = n[19]!; c.dodges = n[20]!; c.guard = n[21]!; c.dyn = n[22]!; c.dynUsed = !!n[23]; c.calls = n[24]!; c.aided = !!n[25]; c.wait = n[26]!; c.backs = n[27]!;
  team.forEach(([hp, form], i) => { const a = c.team[i]; if (a) { if (hp < a.hp - 0.004) a.flash = 0.12; a.hp = hp; a.form = String(form); a.out = i === c.act; } });
  const a = c.team[c.act]!; [c.ax, c.ay] = [out[0], out[1]]; a.face = out[2]; if (a.anim !== out[3] || c.act !== was) { a.anim = String(out[3]); a.a0 = g.t - out[4]; } if (c.act !== was) { a.x = c.ax; a.y = c.ay; }
  for (const q of c.team) if (q !== a || slot < 0) q.order = null; const m = a.moves[slot]; if (m && !mine) a.order = { slot, m, t: 0, hits: 0, next: 9e9, gone: true, to: 0, bx: a.x, by: a.y };
  g.fly = g.fly.filter(f => f.w !== w); if (!mine) for (const [x, y, act, s, to] of fly.slice(0, 12)) { const mv = c.team[act!]?.moves[s!]; if (mv) g.fly.push({ w, x: x!, y: y!, m: mv, share: 0, crit: false, eff: 1, to: to!, t: 0, v: 330, last: true } satisfies Flying); }
  if (deep) c.team.forEach((q, i) => { q.cds = deep.cds[i] ?? q.cds; q.boosts = deep.b[i] ?? {}; q.buffT = deep.bt[i] ?? 0; q.sash = !!((deep.use[i] ?? 0) & 1); q.berry = !!((deep.use[i] ?? 0) & 2); }); if (deep) c.swapCd = deep.sc;
  if (mine) { h.x = c.tx; h.y = c.ty; a.x = c.ax; a.y = c.ay; a.order = null; a.anim = 'idle'; }
}
/** Everything about the boss and the ground that is told when it changes. Times left are told as the moment they end, so that they change once. */
function coreOf(g: Raid): Obj {
  const b = g.boss, end = (v: number) => (v > 0 ? r1(g.t + v) : 0);
  return { x: r1(b.x), y: r1(b.y), go: b.goal && [r1(b.goal.x), r1(b.goal.y), Math.round(b.goal.v)], form: b.form, face: r2(b.face), hp: r4(b.hp), ph: b.phase, an: [b.anim, r2(b.a0), r2(b.once), b.loop ? 1 : 0], ex: end(b.exposed), sf: end(b.safe), gone: b.gone, z: r1(b.z), lift: r1(b.lift), bo: b.boosts, ail: b.ail?.k ?? null, air: b.airTo,
    ward: b.ward && { half: r2(b.ward.half), until: r1(b.ward.until) }, dr: b.dr && { k: r2(b.dr.k), until: r1(b.dr.until) }, look: b.look, sh: r1(g.shrink), over: g.over, intro: g.intro > 0 ? 1 : 0, wx: g.weather, own: end(g.own), wa: r1(g.water), is: g.isles, wi: g.wind && { x: r1(g.wind.x), y: r1(g.wind.y), until: r1(g.wind.until) }, dk: r1(g.dark), hv: r1(g.heavy),
    th: g.things.map(t => ({ id: t.id, x: r1(t.x), y: r1(t.y), look: t.look, hp: r2(t.hp), max: t.max, until: r1(t.until), born: r1(t.born) })), cl: g.clones.map(c => ({ ...c, x: r1(c.x), y: r1(c.y), born: r1(c.born) })), a1: end(g.atkT), d1: end(g.defT), sl: r4(g.shell), sn: g.shells, aims: g.aims, mk: g.marked, mem: g.mem };
}
function takeCore(g: Raid, c: Obj, now: number, full: boolean) {
  const b = g.boss, o = c as Record<string, never>, left = (v: number) => Math.max(0, v - now), has = (k: string) => k in c;
  if (has('go')) { const v = c.go as number[] | null; b.goal = v && { x: v[0]!, y: v[1]!, v: v[2]! }; }
  if (has('x') || has('y') || full) { const x = has('x') ? (c.x as number) : null, y = has('y') ? (c.y as number) : null; if (x !== null) g.off.x = x - b.x; if (y !== null) g.off.y = y - b.y; if (full || Math.hypot(g.off.x, g.off.y) > 60) { b.x += g.off.x; b.y += g.off.y; g.off = { x: 0, y: 0 }; } }
  if (has('form')) b.form = o.form!; if (has('face')) b.face = o.face!; if (has('hp')) { if ((c.hp as number) < b.hp - 1e-5) b.flash = 0.09; b.hp = o.hp!; } if (has('ph')) b.phase = o.ph!; if (has('an')) { const [an, a0, once, loop] = c.an as [string, number, number, number]; b.anim = an; b.a0 = a0; b.once = once; b.loop = !!loop; }
  if (has('ex')) b.exposed = left(o.ex!); if (has('sf')) b.safe = left(o.sf!); if (has('gone')) b.gone = o.gone!; if (has('z')) b.z = o.z!; if (has('lift')) b.lift = o.lift!; if (has('bo')) b.boosts = o.bo!; if (has('ail')) b.ail = c.ail ? { k: o.ail!, t: 9 } : null; if (has('air')) b.airTo = o.air!; if (has('ward')) b.ward = o.ward!; if (has('dr')) b.dr = o.dr!;
  if (has('look')) { b.look = o.look!; b.lookT = c.look ? 9 : 0; } if (has('sh')) g.shrink = o.sh!; if (has('over')) g.over = o.over!; if (has('intro') && !c.intro) g.intro = 0; if (has('wx')) g.weather = o.wx!; if (has('own')) g.own = left(o.own!); if (has('wa')) g.water = o.wa!; if (has('is')) g.isles = o.is!; if (has('wi')) g.wind = o.wi!; if (has('dk')) g.dark = o.dk!; if (has('hv')) g.heavy = o.hv!;
  if (has('th')) { const old = new Map(g.things.map(t => [t.id, t])); g.things = (c.th as Thing[]).map(t => ({ ...t, flash: old.get(t.id)?.flash ?? 0 })); } if (has('cl')) g.clones = c.cl as Clone[]; if (has('a1')) g.atkT = Math.min(CHEER_T, left(o.a1!)); if (has('d1')) g.defT = Math.min(CHEER_T, left(o.d1!)); if (has('sl')) g.shell = o.sl!; if (has('sn')) g.shells = o.sn!; if (has('aims')) g.aims = o.aims!; if (has('mk')) g.marked = o.mk!; if (has('mem')) g.mem = { ...(c.mem as Record<string, number>) };
}
const slim = (z: Haz): Obj => { const { hit: _h, mv, trail: _t, warn: _w, ...q } = z, o: Obj = {}; for (const [k, v] of Object.entries(q)) if (v !== undefined) o[k] = typeof v === 'number' ? r2(v) : v; if (mv) o.mvd = 1; return o; };
const STEERED = ['r', 'w', 'len', 'half', 'r0', 'rv', 'vx', 'vy', 'live'] as const;

export class Net implements RaidLink {
  /** does this device work the boss out? */ boss: boolean; term = 0; /** whose device plays each place ('' = a bot, at the boss's device) */ own: string[];
  private acc = 0; private n = 0; private keep = 0; private mem: BotMem[]; private seed = 7; private has: boolean; private evs: LEvent[] = []; private told: LEvent[] = []; private heardBoss: number; private heard: number[]; private asked = -1e9; private from = 0;
  private said = new Map<string, string>(); private known = new Map<number, Haz>(); private steer = new Map<number, Obj>(); private last = new Map<number, { x: number; y: number; a: number; t: number }>(); private wide = false;
  constructor(public g: Raid, public me: number, public who: string[], private send: (m: RaidMsg, to?: string) => void, private here: () => string[], private now: () => number, joining = false) {
    const t = now(); this.own = [...who]; this.boss = me === 0 && !joining; this.has = this.boss; this.mem = who.map((_, i) => botMem(i)); this.heardBoss = t; this.heard = who.map(() => t); g.mirror = !this.boss; this.seats(); if (!this.boss) this.hello(); g.w = me;
  }
  /** Nobody else is in it: the fight may be held. */
  get alone() { return this.boss && !this.others().length; }
  /** Nothing was heard for a while. */
  get waiting() { return !this.boss && (!this.has || this.g.hold); }
  private others() { const h = this.here(); return this.who.map((u, i) => ({ u, i })).filter(q => q.u && q.i !== this.me && h.includes(q.u) && this.own[q.i] === q.u); }
  private seats() { this.g.crew.forEach((c, i) => { const u = this.own[i]!, was = c.far; c.far = i !== this.me && (u ? true : !this.boss); c.bot = !u; if (i === this.me && u !== this.who[i]) c.far = true; if (c.far && !was) { c.tx = c.hero.x; c.ty = c.hero.y; const a = c.team[c.act]!; c.ax = a.x; c.ay = a.y; } }); }
  private hello() { const t = this.now(); if (t - this.asked < 900) return; this.asked = t; this.send({ k: 'hi', from: this.me }); }
  private rnd = () => { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; };

  hear(m: RaidMsg) {
    const g = this.g, w = g.w, t = this.now(), i = m.from; if (!this.who[i] || i === this.me) return;
    if (m.k === 'hi') { if (this.boss) { if (this.own[i] !== this.who[i]) { this.own[i] = this.who[i]!; this.seats(); } this.heard[i] = t; this.tell(this.who[i]); } return; }
    if (m.k === 'bye') { this.heard[i] = -1e9; if (i === this.from) this.heardBoss = -1e9; return; }
    if (m.k === 'yield') { if (m.term >= this.term && m.to === this.me && !this.boss) this.take(m.term); return; }
    this.heard[i] = t;
    if (m.boss) {
      if (this.boss) { if (m.term < this.term || (m.term === this.term && this.me < i)) return; this.boss = false; g.mirror = true; this.has = false; this.seats(); }   // somebody else took over while this one slept
      if (m.term < this.term) return; if (m.term > this.term || i !== this.from) { this.term = m.term; this.from = i; if (!m.full) this.has = false; }
      if (!this.has && !m.full) return;
      this.heardBoss = t; g.hold = false; const at = m.t ?? g.t, first = !this.has, slept = g.crew[this.me]!.far, d = at - g.t; if (first || Math.abs(d) > 0.3) g.t = at; else g.t += d * 0.1;
      if (m.own && JSON.stringify(m.own) !== JSON.stringify(this.own)) { this.own = [...m.own]; this.seats(); }   /* (asking for a place back is `watch`'s: a page that sleeps still hears) */
      if (m.full) { g.haz = []; g.fly = g.fly.filter(f => f.w === this.me); this.last.clear(); g.drifts.clear(); } this.has = true;
      const over = g.over; if (m.b) takeCore(g, m.b, at, !!m.full); if (g.over && !over) { g.haz = []; g.fly = []; }
      for (const id of m.x ?? []) { const z = g.haz.find(q => q.id === id); if (z) { z.t = Math.max(z.t, z.tell + z.live); z.mv = undefined; } g.drifts.delete(id); this.last.delete(id); }
      for (const z of m.z ?? []) if (!g.over && !g.haz.some(q => q.id === z.id)) { g.haz.push({ ...(z as unknown as Haz), hit: new Map() }); this.last.set(z.id as number, { x: z.x as number, y: z.y as number, a: (z.a as number) ?? 0, t: at }); }
      for (const q of m.m ?? []) this.bend(q, at);
      for (const s of m.sc ?? []) { const c = g.crew[s[0]!]; if (c) { c.dealt = s[1]!; c.cracked = s[2]!; } }
      for (const r of m.c) { if (r[0] !== this.me) { if (!this.own[r[0]] || r[0] === i || m.full) takeRow(g, r, false); } else if (m.full && (first || slept)) takeRow(g, r, true); else if (g.crew[this.me]!.far) takeRow(g, r, false); }
    } else if (this.own[i] === this.who[i]) for (const r of m.c) if (r[0] === i) takeRow(g, r, false);
    if (this.boss) { if (this.own[i] === this.who[i]) for (const s of (m.s ?? []).slice(0, 24)) if (s.w === i) { const n = g.ev.length; g.struck(s); const l = g.ev.splice(n); this.evs.push(...l); this.told.push(...l); } }
    for (const id of m.g ?? []) { const z = g.haz.find(q => q.id === id); if (z) z.t = Math.max(z.t, z.tell + z.live); }
    for (const e of (m.e ?? []).slice(0, 80)) {
      if ((THEIRS.has(e.k) || e.k === 'hit') && e.w === this.me && !g.crew[this.me]!.far) continue; if (e.k === 'expose' && e.w === this.me) { g.w = this.me; g.fill(14); }
      this.evs.push(e);
      if (e.k === 'cheer') { if (this.boss) { if (e.c === 0) g.atkT = CHEER_T; else if (e.c === 1) g.defT = CHEER_T; } if (e.c === 2) { const n = g.ev.length; g.crew.forEach((c, k) => { if (!c.far) g.cheered(k); }); const l = g.ev.splice(n); this.evs.push(...l); this.told.push(...l); } }
    }
    if (this.evs.length > 260) this.evs.splice(0, this.evs.length - 260); g.w = w;
  }
  /** Where an attack steered at the boss's device is by now. */
  private bend(q: Obj, at: number) {
    const g = this.g, z = g.haz.find(o => o.id === q.id); if (!z) return; const l = this.last.get(z.id) ?? { x: z.x, y: z.y, a: z.a ?? 0, t: at - 0.066 }, dt = Math.max(0.02, at - l.t), x = (q.x as number) ?? l.x, y = (q.y as number) ?? l.y, a = (q.a as number) ?? l.a, own = z.k === 'shot' && z.vx !== undefined && !(z as { mvd?: number }).mvd; for (const k of STEERED) if (k in q) (z as unknown as Obj)[k] = q[k];
    const da = Math.atan2(Math.sin(a - l.a), Math.cos(a - l.a)), far = Math.hypot(x - z.x, y - z.y) > 70; g.drifts.set(z.id, { vx: own ? 0 : (x - l.x) / dt, vy: own ? 0 : (y - l.y) / dt, va: da / dt, ex: far ? 0 : x - z.x, ey: far ? 0 : y - z.y }); if (far) { z.x = x; z.y = y; } if (z.a !== undefined) z.a = a; this.last.set(z.id, { x, y, a, t: at });
  }
  private take(term: number) { this.term = term + 1; this.from = this.me; this.boss = true; this.g.takeOver(); this.said.clear(); this.known.clear(); this.steer.clear(); this.has = true; const t = this.now(); this.own[this.me] = this.who[this.me]!; this.heard = this.heard.map((h, i) => (this.here().includes(this.who[i]!) ? Math.max(h, t - 1500) : h)); this.seats(); this.g.crew.forEach((_, i) => { this.mem[i]!.cheerAt = this.g.t + 10 + i * 5; }); this.wide = true; }
  /** This page goes to sleep (a hidden tab): the next trainer's device takes the boss over at once. */
  sleep() { if (!this.boss || this.g.over) return; const n = this.others()[0]; if (n) { this.tell(); this.send({ k: 'yield', from: this.me, to: n.i, term: this.term }); } }
  bye() { this.send({ k: 'bye', from: this.me }); }
  private watch() {
    const g = this.g, t = this.now(), h = this.here(); if (g.over) return;
    if (this.boss) { let ch = false; this.who.forEach((u, i) => { if (!u || i === this.me || this.own[i] !== u) return; const q = t - this.heard[i]!; if (q > BOT_MS || (!h.includes(u) && q > 1500)) { this.own[i] = ''; ch = true; } }); if (ch) { this.seats(); g.w = this.me; } return; }
    const q = t - this.heardBoss; g.hold = q > HOLD_MS; if (!this.has || this.own[this.me] !== this.who[this.me]) this.hello();
    const u = this.who[this.from]!; if (this.has && (q > TAKE_MS || (q > GONE_MS && !h.includes(u)))) { const next = this.who.findIndex((v, i) => !!v && i !== this.from && (i === this.me || (h.includes(v) && t - this.heard[i]! < 2000))); if (next === this.me) this.take(this.term); }
  }
  run(dt: number, input: () => Input): LEvent[][] {
    const g = this.g, out: LEvent[][] = []; this.watch(); this.acc = Math.min(this.acc + dt, 0.5); let mine: Input | null = null;
    if (this.evs.length) { out.push(this.evs); this.evs = []; }
    while (this.acc >= DT) {
      this.acc -= DT; if (!this.has) continue; if (g.over) { if (this.wide || this.boss) this.closing(); break; } g.w = this.me; if (!mine) mine = input(); const act: Input = mine; g.w = this.keep;
      g.stepAll(g.crew.map((c, k) => (c.far ? { mx: 0, my: 0 } : k === this.me ? act : c.bot ? mateInput(g, k, MATE, this.rnd, this.mem[k]!) : { mx: 0, my: 0 }))); this.keep = g.w; out.push(g.ev);
      for (const e of g.ev) if (!NEVER.has(e.k) && (this.boss ? true : THEIRS.has(e.k) && e.w === this.me)) this.told.push(e);
      mine = { mx: act.mx, my: act.my, roll: act.roll }; if (++this.n % EVERY === 0 || g.over) this.tell();
    }
    g.w = this.me; return out;
  }
  private ends = 0;
  /** (over) said once more, for whoever missed it */ private closing() { if (this.boss && this.ends++ === 0) this.tell(); }
  private tell(to?: string) {
    const g = this.g, full = !!to || this.wide, deep = full || this.n % 60 === 0, others = this.who.some((u, i) => u && i !== this.me); if (!others) { this.told = []; g.strikes = []; g.ended = []; return; }
    if (!this.boss) { if (g.crew[this.me]!.far) { this.told = []; g.strikes = []; g.ended = []; return; } this.send({ k: 'p', from: this.me, term: this.term, c: [rowOf(g, this.me, deep)], ...(this.told.length ? { e: this.told } : {}), ...(g.strikes.length ? { s: g.strikes } : {}), ...(g.ended.length ? { g: g.ended } : {}) }); this.told = []; g.strikes = []; g.ended = []; return; }
    const core = coreOf(g), b: Obj = {}, sc = g.crew.map((c, i) => [i, r4(c.dealt), r4(c.cracked)]), head = { k: 'p' as const, from: this.me, term: this.term, boss: 1 as const, t: r2(g.t) };
    if (to) { this.send({ ...head, full: 1, own: this.own, b: core, z: g.haz.map(slim), sc, c: g.crew.map((_, i) => rowOf(g, i, true)) }, to); return; }
    for (const [k, v] of Object.entries(core)) { const s = JSON.stringify(v); if (full || this.said.get(k) !== s) { this.said.set(k, s); b[k] = v; } }
    const z: Obj[] = [], x: number[] = [], m: Obj[] = [], live = new Set<number>();
    for (const q of g.haz) { live.add(q.id); if (full || !this.known.has(q.id)) { z.push(slim(q)); this.known.set(q.id, q); this.steer.set(q.id, {}); continue; } if (!(q.mv || q.turn || q.bounce)) continue; const s = this.steer.get(q.id) ?? {}, o: Obj = {}; for (const k of ['x', 'y', 'a', ...(q.k === 'shot' && !q.mv ? ['vx', 'vy'] : STEERED)]) { const v = (q as unknown as Obj)[k]; if (typeof v === 'number') { const n = r2(v); if (s[k] !== n) { s[k] = n; o[k] = n; } } } this.steer.set(q.id, s); if (Object.keys(o).length) m.push({ id: q.id, ...o }); }
    for (const [id, q] of this.known) if (!live.has(id)) { this.known.delete(id); this.steer.delete(id); if (q.k === 'shot' || q.t < q.tell + q.live - 0.02) x.push(id); }
    const own = JSON.stringify(this.own), said = this.said.get('#own') !== own; this.said.set('#own', own);
    this.send({ ...head, c: g.crew.flatMap((c, i) => (full || !c.far ? [rowOf(g, i, deep)] : [])), ...(Object.keys(b).length ? { b } : {}), ...(z.length ? { z } : {}), ...(x.length ? { x } : {}), ...(m.length ? { m } : {}), ...(deep || g.over || this.n % 16 === 0 ? { sc } : {}), ...(said || full ? { own: this.own } : {}), ...(this.told.length ? { e: this.told } : {}), ...(full ? { full: 1 as const } : {}) });
    this.told = []; this.wide = false; g.strikes = []; g.ended = [];
  }
}
export type { RaidCrew };
