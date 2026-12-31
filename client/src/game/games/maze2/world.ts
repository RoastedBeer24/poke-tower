// 시공의 미궁 2.0: the fight. Everybody in it (mine, the wild ones, whoever rules a place) is a `Mon` under the same rules; what one wants to do comes as an `Input`, from a player's hands, from ai.ts or over a wire. 60 steps a second, seeded, plain data:
// one device can work it out for two. px, seconds, radians (0 = east, grows towards the south); z is up.
import { Dex, species, toID } from '../../dex';
import { AB } from './abil';
import { CELL, Land, STEP, type Gait } from './land';
import { mv, OWN, type Ail, type Drops, type Fd, type Hide, type Mv, type Stat, type Wx } from './moves';

export const DT = 1 / 60, TAU = Math.PI * 2;
/** what a blow of the main games is worth here: fights go on longer than three turns, and one can get out of the way */
export const PACE = 0.4;
export const ROLL = { t: 0.3, far: 66, wait: 1.35 }, REACH = 14;
export interface Slot { id: string; /** charges, and how far the next one has come (s) */ n: number; t: number }
export interface Act { i: number; id: string; type: string; t: number; load: number; wind: number; go: number; rest: number; /** how often it has gone off */ n: number; of: number; a: number; tx: number; ty: number; tz: number; tid: number; hit: number[]; far: number }
export interface Mon {
  id: number; /** 0 = the team, 1 = everybody wild */ side: number; own?: number; sp: string; lv: number; types: string[]; ab: string; item: string; shiny?: boolean; st: Record<Stat, number>; hp: number; max: number; mv: Slot[];
  x: number; y: number; z: number; vx: number; vy: number; vz: number; /** being thrown */ kx: number; ky: number; a: number; r: number; h: number; kg: number; gait: Gait; run: number;
  bst: Partial<Record<Stat | 'accuracy' | 'evasion', number>>; bt: number; ail: Ail | ''; at: number; an: number; /** what else it is under, in seconds left */ vol: Record<string, number>; act: Act | null; roll: number; ra: number; wait: number; hide: Hide | ''; down: boolean; /** how far it has been raised, 0-1 */ up: number; hurtAt: number; by: number; inn: number; fell: number;
  ai: Mind;
}
export interface Mind { /** what it is about */ mood: 'calm' | 'sleep' | 'alert' | 'fight' | 'flee' | 'home'; temper: Temper; hx: number; hy: number; herd: number; t: number; tid: number; path: [number, number][]; pt: number; gx: number; gy: number; think: number; skill: number }
/** calm = lets one be until it is hurt; bold = defends its place; sleepy; shy = runs; hunter = goes after whom it sees */
export type Temper = 'calm' | 'bold' | 'sleepy' | 'shy' | 'hunter' | 'ally';
export interface Input { mx: number; my: number; ax: number; ay: number; tid: number; /** the move wanted (-1 none) */ press: number; roll: boolean }
export interface Shot { id: number; own: number; side: number; m: string; type: string; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; t: number; life: number; home: number; /** thrown: where it comes down */ arc?: { x: number; y: number; z: number; x0: number; y0: number; z0: number; T: number }; k: number }
/** something that is about to strike a place, or lies there for a while */
export interface Area { id: number; own: number; side: number; m: string; type: string; k: 'disc' | 'ring' | 'lay' | 'fire' | 'trap'; x: number; y: number; z: number; r: number; t: number; tell: number; live: number; speed: number; hit: number[]; mul: number; tid?: number }
export type Ev = { k: 'load' | 'wind' | 'go' | 'burst' | 'land' | 'hit' | 'miss' | 'guard' | 'lose' | 'mend' | 'faint' | 'raise' | 'ab' | 'up' | 'drop' | 'ail' | 'cure' | 'lead' | 'roll' | 'fall' | 'hide' | 'out' | 'wx' | 'fd' | 'notice' | 'broken' | 'fizzle' | 'spark'; at?: number; to?: number; m?: string; type?: string; x?: number; y?: number; z?: number; x2?: number; y2?: number; z2?: number; r?: number; n?: number; eff?: number; crit?: boolean; s?: string; a?: number };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)); export const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const stage = (n = 0) => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));
export class World {
  mons: Mon[] = []; shots: Shot[] = []; areas: Area[] = []; ev: Ev[] = []; t = 0; secs = 0; rs: number; private next = 1;
  wx: { k: Wx; till: number } | null = null; fd: { k: Fd; x: number; y: number; r: number; till: number } | null = null; walls: { side: number; k: 'phys' | 'spec' | 'both' | 'wind' | 'safe'; till: number }[] = []; /** whom each player leads */ lead: number[] = [0]; fighting = false; over = false;
  constructor(readonly land: Land, seed: number) { this.rs = seed >>> 0 || 1; }
  rnd = () => { let t = (this.rs = (this.rs + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  say(k: Ev['k'], m?: Mon | null, s?: string, o: Partial<Ev> = {}) { if (this.ev.length < 400) this.ev.push({ k, at: m?.id, s, x: m?.x, y: m?.y, z: m?.z, ...o }); }
  add(o: { sp: string; lv: number; mv: string[]; ab?: string; item?: string; side: number; x: number; y: number; temper?: Temper; herd?: number; skill?: number; shiny?: boolean }): Mon {
    const s = species(o.sp), b = s.baseStats, one = (k: Stat) => Math.floor((2 * b[k] + 31) * o.lv / 100) + 5, max = Math.floor((2 * b.hp + 31) * o.lv / 100) + o.lv + 10, ab = toID(o.ab ?? s.abilities['0']!), tall = clamp(9 + 13 * Math.sqrt(s.heightm || 1), 14, 46);
    const m: Mon = { id: this.next++, side: o.side, sp: s.id, lv: o.lv, types: [...s.types], ab, item: o.item ?? '', shiny: o.shiny, st: { atk: one('atk'), def: one('def'), spa: one('spa'), spd: one('spd'), spe: one('spe') }, hp: max, max, mv: o.mv.map(i => { const id = toID(i); return { id, n: mv(id).uses, t: 0 }; }), x: o.x, y: o.y, z: 0, vx: 0, vy: 0, vz: 0, kx: 0, ky: 0, a: 1, r: clamp(tall * 0.34, 5, 13), h: tall, kg: s.weightkg, gait: { swim: s.types.includes('Water'), fly: s.types.includes('Flying') || ab === 'levitate' || ['Ghost'].includes(s.types[0]!) }, run: 60 + b.spe * 0.42, bst: {}, bt: 0, ail: '', at: 0, an: 0, vol: {}, act: null, roll: 0, ra: 0, wait: 0, hide: '', down: false, up: 0, hurtAt: -99, by: 0, inn: -99, fell: 0,
      ai: { mood: o.temper === 'sleepy' ? 'sleep' : 'calm', temper: o.temper ?? 'ally', hx: o.x, hy: o.y, herd: o.herd ?? 0, t: 0, tid: 0, path: [], pt: -1, gx: o.x, gy: o.y, think: this.rnd() * 0.3, skill: o.skill ?? 0.6 } };
    m.z = this.land.z(m.x, m.y) + this.hover(m); this.mons.push(m); return m;
  }
  of(id: number) { return id ? this.mons.find(m => m.id === id) ?? null : null; }
  foesOf(m: Mon) { return this.mons.filter(f => f.side !== m.side && !f.down); }
  near(a: { x: number; y: number }, b: { x: number; y: number }, d: number) { return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < d * d; }
  hover(m: Mon) { return m.gait.fly && m.ail !== 'slp' && !m.down ? 9 : 0; }
  /** does it touch the ground (or float over it)? */
  grounded(m: Mon) { return !m.gait.fly && m.z < this.land.z(m.x, m.y) + 5; }
  abil(m: Mon) { return m.vol.noab ? '' : m.ab; }
  // ---- numbers
  stat(m: Mon, s: Stat, ignoreUp = false, ignoreDown = false) {
    let n = m.bst[s] ?? 0; if (ignoreUp && n > 0) n = 0; if (ignoreDown && n < 0) n = 0; let v = m.st[s] * stage(n) * (AB[this.abil(m)]?.stat?.(this, m, s) ?? 1);
    if (s === 'atk' && m.ail === 'brn' && this.abil(m) !== 'guts') v *= 0.5; if (s === 'spe') { if (m.ail === 'par') v *= 0.5; if (this.walls.some(q => q.side === m.side && q.k === 'wind')) v *= 1.6; }
    if (this.wx?.k === 'sand' && s === 'spd' && m.types.includes('Rock')) v *= 1.5; if (this.wx?.k === 'snow' && s === 'def' && m.types.includes('Ice')) v *= 1.5;
    if (m.item === 'choiceband' && s === 'atk' || m.item === 'choicespecs' && s === 'spa' || m.item === 'assaultvest' && s === 'spd') v *= 1.5; return v;
  }
  /** px a second */
  pace(m: Mon) { let v = m.run * Math.sqrt(this.stat(m, 'spe') / m.st.spe); const w = m.gait.fly ? 0 : this.land.water(m.x, m.y); if (w && !m.gait.swim) v *= 0.68; else if (w && m.gait.swim) v *= 1.15; if (!m.gait.fly && this.land.grass(m.x, m.y)) v *= 0.92; if (m.vol.web) v *= 0.6; return v; }
  typeOf(m: Mv, me: Mon) { const t = AB[this.abil(me)]?.turn?.(m); if (t) return t; if (m.id === 'weatherball' && this.wx) return { sun: 'Fire', rain: 'Water', sand: 'Rock', snow: 'Ice' }[this.wx.k]; if (m.id === 'terablast' || m.id === 'revelationdance') return me.types[0]!; return m.type; }
  /** match-up of a type with somebody */
  fitType(type: string, foe: Mon, m?: Mv) { let e = 1; for (const t of foe.types) { if (m?.id === 'freezedry' && t === 'Water') { e *= 2; continue; } if (Dex.getImmunity(type, t)) e *= 2 ** Dex.getEffectiveness(type, t); else if (type === 'Ground' && t === 'Flying' && this.grounded(foe)) continue; else e = 0; } return e; }
  fit(m: Mv, foe: Mon) { return this.fitType(m.type, foe, m); }
  inField(m: Mon, k: Fd) { const f = this.fd; return !!f && f.k === k && this.grounded(m) && this.near(f, m, f.r); }
  power(m: Mv, me: Mon, foe: Mon): number {
    let p = m.pow; const W = this.wx?.k;
    switch (m.id) {
      case 'facade': if (me.ail) p *= 2; break; case 'hex': case 'infernalparade': if (foe.ail) p *= 2; break; case 'venoshock': case 'barbbarrage': if (foe.ail === 'psn' || foe.ail === 'tox') p *= 2; break; case 'acrobatics': if (!me.item) p *= 2; break; case 'brine': if (foe.hp < foe.max / 2) p *= 2; break;
      case 'eruption': case 'waterspout': case 'dragonenergy': p = Math.max(20, 150 * me.hp / me.max); break; case 'reversal': case 'flail': { const u = me.hp / me.max; p = u < 0.04 ? 200 : u < 0.1 ? 150 : u < 0.2 ? 100 : u < 0.35 ? 80 : u < 0.68 ? 40 : 20; break; }
      case 'storedpower': case 'powertrip': p = 20 + 20 * Object.values(me.bst).reduce((n: number, v) => n + Math.max(0, v ?? 0), 0); break; case 'gyroball': p = clamp(25 * this.stat(foe, 'spe') / this.stat(me, 'spe'), 20, 150); break; case 'electroball': { const u = this.stat(me, 'spe') / this.stat(foe, 'spe'); p = u >= 4 ? 150 : u >= 3 ? 120 : u >= 2 ? 80 : 60; break; }
      case 'lowkick': case 'grassknot': p = foe.kg >= 200 ? 120 : foe.kg >= 100 ? 100 : foe.kg >= 50 ? 80 : foe.kg >= 25 ? 60 : foe.kg >= 10 ? 40 : 20; break; case 'heavyslam': case 'heatcrash': { const u = me.kg / foe.kg; p = u >= 5 ? 120 : u >= 4 ? 100 : u >= 3 ? 80 : u >= 2 ? 60 : 40; break; }
      case 'knockoff': if (foe.item) p *= 1.5; break; case 'payback': case 'avalanche': case 'revenge': if (me.by === foe.id && this.t - me.hurtAt < 2) p *= 2; break; case 'assurance': if (this.t - foe.hurtAt < 1.5) p *= 2; break; case 'solarbeam': case 'solarblade': if (W && W !== 'sun') p *= 0.5; break; case 'weatherball': if (W) p *= 2; break;
      case 'risingvoltage': if (this.inField(foe, 'electric')) p *= 2; break; case 'expandingforce': if (this.inField(me, 'psychic')) p *= 1.5; break; case 'magnitude': p = [10, 30, 50, 70, 90, 110, 150][Math.floor(this.rnd() * 7)]!; break; case 'suckerpunch': if (!foe.act) p *= 0.6; break; case 'fakeout': case 'firstimpression': if (this.t - me.inn > 6) p *= 0.4; break;
    }
    return p;
  }
  /** what a blow takes; the main games' own reckoning, times PACE. dice = the usual spread and criticals (off for an estimate) */
  damage(m: Mv, me: Mon, foe: Mon, dice = true): { n: number; eff: number; crit: boolean } {
    const type = this.typeOf(m, me); let eff = this.fitType(type, foe, m); if (m.id === 'thousandarrows' && !eff) eff = 1; if (!eff) return { n: 0, eff: 0, crit: false };
    const A = this.abil(me), D = A === 'moldbreaker' ? '' : this.abil(foe), sniper = A === 'sniper', behind = Math.abs(wrap(Math.atan2(foe.y - me.y, foe.x - me.x) - foe.a)) < 1 ? 1 : 0, c = Math.min(3, m.crit - 1 + (me.vol.focus ? 2 : 0) + (A === 'superluck' ? 1 : 0) + (me.item === 'scopelens' ? 1 : 0) + (dice ? behind : 0));
    const crit = D !== 'shellarmor' && D !== 'battlearmor' && (m.sureCrit || (dice && this.rnd() < [1 / 24, 1 / 8, 1 / 2, 1][c]!));
    const phys = m.cat === 'p', from: Stat = m.id === 'bodypress' ? 'def' : phys ? 'atk' : 'spa', on: Stat = phys || ['psyshock', 'psystrike', 'secretsword'].includes(m.id) ? 'def' : 'spd';
    const a = this.stat(m.id === 'foulplay' ? foe : me, from, D === 'unaware', crit), d = this.stat(foe, on, crit || A === 'unaware'), base = Math.floor(Math.floor(Math.floor(2 * me.lv / 5 + 2) * this.power(m, me, foe) * a / d) / 50) + 2; let k = eff;
    if (me.types.includes(type)) k *= 1.5; if (crit) k *= sniper ? 2.25 : 1.5; const W = this.wx?.k; if (W === 'sun') k *= type === 'Fire' ? 1.5 : type === 'Water' ? 0.5 : 1; if (W === 'rain') k *= type === 'Water' ? 1.5 : type === 'Fire' ? 0.5 : 1;
    if (this.fd) { if (type === 'Electric' && this.inField(me, 'electric') || type === 'Grass' && this.inField(me, 'grassy') || type === 'Psychic' && this.inField(me, 'psychic')) k *= 1.3; if (type === 'Dragon' && this.inField(foe, 'misty') || (m.id === 'earthquake' || m.id === 'bulldoze') && this.inField(foe, 'grassy')) k *= 0.5; }
    if (!crit && A !== 'infiltrator' && this.walls.some(q => q.side === foe.side && (q.k === 'both' || q.k === (phys ? 'phys' : 'spec')))) k *= 0.5;
    const as = { ...m, type }; k *= (AB[A]?.out?.(this, me, m, foe) ?? 1) * (AB[D]?.in?.(this, foe, as, me) ?? 1); if (me.item === 'lifeorb') k *= 1.3; if (me.item === 'expertbelt' && eff > 1) k *= 1.2; if (me.vol.help) k *= 1.5; if (m.id === 'struggle') k = 1;
    return { n: Math.max(1, base * k * PACE * (dice ? 0.85 + this.rnd() * 0.15 : 0.925)), eff, crit };
  }
  // ---- what happens to one
  lose(m: Mon, n: number, why = '') { if (m.down || m.hp <= 0) return; if (this.abil(m) === 'magicguard' && why) return; m.hp = Math.max(0, m.hp - n); this.say('lose', m, why, { n }); if (m.hp <= 0) this.faint(m, null); }
  mend(m: Mon, n: number) { if (m.down) return; const k = Math.min(m.max - m.hp, n); if (k <= 0) return; m.hp += k; this.say('mend', m, '', { n: k }); }
  cure(m: Mon) { if (!m.ail) return; m.ail = ''; this.say('cure', m); }
  boost(m: Mon, b: Drops, by?: Mon) { for (const [k, v0] of Object.entries(b) as [Stat, number][]) { let v = v0; if (this.abil(m) === 'contrary') v = -v; if (v < 0 && by && by.side !== m.side && (AB[this.abil(m)]?.firm || this.walls.some(q => q.side === m.side && q.k === 'safe'))) { this.say('ab', m, 'firm'); continue; } const was = m.bst[k] ?? 0, now = clamp(was + v, -6, 6); if (now === was) continue; m.bst[k] = now; m.bt = 14; this.say(v > 0 ? 'up' : 'drop', m, k, { n: v }); if (v < 0 && by && by.side !== m.side) { if (this.abil(m) === 'defiant') this.boost(m, { atk: 2 }, m); if (this.abil(m) === 'competitive') this.boost(m, { spa: 2 }, m); } } }
  ail(m: Mon, st: Ail, by: Mon | null): boolean {
    if (m.down || m.ail || m.vol.sub || this.walls.some(q => q.side === m.side && q.k === 'safe' && by?.side !== m.side)) return false; const T = m.types, no = AB[this.abil(m)]?.never ?? '';
    if (no.split(' ').includes(st) || st === 'brn' && T.includes('Fire') || (st === 'psn' || st === 'tox') && (T.includes('Poison') || T.includes('Steel')) && by?.ab !== 'corrosion' || st === 'par' && T.includes('Electric') || st === 'frz' && (T.includes('Ice') || this.wx?.k === 'sun') || st === 'slp' && this.inField(m, 'electric') || this.inField(m, 'misty')) return false;
    m.ail = st; m.at = { brn: 11, psn: 11, tox: 13, par: 9, slp: 2.8, frz: 2.4 }[st]; m.an = 0; if (st === 'slp' || st === 'frz') m.act = null; this.say('ail', m, st); if (this.abil(m) === 'synchronize' && by && ['brn', 'psn', 'tox', 'par'].includes(st)) this.ail(by, st, null); return true;
  }
  confuse(m: Mon) { if (m.vol.conf || AB[this.abil(m)]?.never === 'conf' || this.inField(m, 'misty') || m.vol.sub) return; m.vol.conf = 5; this.say('ail', m, 'conf'); }
  weather(k: Wx, secs: number, by: Mon) { if (this.wx?.k === k && this.wx.till > this.t + secs * 0.5) return; this.wx = { k, till: this.t + secs }; this.say('wx', by, k); }
  field(k: Fd, at: Mon, secs: number) { this.fd = { k, x: at.x, y: at.y, r: 135, till: this.t + secs }; this.say('fd', at, k); }
  faint(m: Mon, by: Mon | null) {
    m.hp = 0; m.down = true; m.act = null; m.hide = ''; m.vol = {}; m.ail = ''; m.bst = {}; m.up = 0; m.fell = this.t; this.say('faint', m); if (by && !by.down) AB[this.abil(by)]?.felled?.(this, by);
    if (m.side === 0) { this.lead.forEach((id, p) => { if (id !== m.id) return; const to = this.mons.find(q => q.side === 0 && !q.down && !this.lead.includes(q.id)); if (to) this.take(p, to.id, true); }); if (!this.mons.some(q => q.side === 0 && !q.down)) this.over = true; }
  }
  /** a player turns to another of the team: whoever comes to the fore brings its ability along */
  take(p: number, id: number, free = false): boolean { const to = this.of(id), was = this.of(this.lead[p]!); if (!to || to.side !== 0 || to.down || this.lead.includes(id) || (!free && (was?.vol.swapped ?? 0) > 0)) return false; if (was && !was.down) { was.vol.swapped = 0.6; if (this.abil(was) === 'regenerator') this.mend(was, was.max * 0.12); if (this.abil(was) === 'naturalcure') this.cure(was); was.ai.path = []; } this.lead[p] = id; to.vol.swapped = 0.6; this.say('lead', to); this.enter(to); return true; }
  enter(m: Mon) { const was = m.inn; m.inn = this.t; if (this.t - was < 16) return; const a = AB[this.abil(m)]; if (a?.enter) { this.say('ab', m, m.ab); a.enter(this, m); } if (m.ab === 'slowstart') m.vol.slow = 15; }
  /** a move meets somebody. mul = a weaker share of it. false = nothing came of it */
  strike(me: Mon, m: Mv, foe: Mon, mul = 1, from?: { x: number; y: number }): boolean {
    if (foe.down || foe.hide && !(foe.hide === 'ground' && (m.id === 'earthquake' || m.id === 'magnitude')) && !(foe.hide === 'air' && ['thunder', 'hurricane', 'gust', 'twister', 'skyuppercut'].includes(m.id)) && !(foe.hide === 'water' && (m.id === 'surf' || m.id === 'whirlpool'))) return false;
    if (foe.roll > 0 && foe.roll > ROLL.t * 0.2 && this.abil(me) !== 'noguard') { if (!foe.vol.slipped) { foe.vol.slipped = 0.4; this.say('miss', foe); } return false; }
    const type = this.typeOf(m, me), D = this.abil(me) === 'moldbreaker' ? '' : this.abil(foe), a = AB[D], hostile = foe.side !== me.side;
    if (foe.vol.guard && hostile && !['feint', 'phantomforce', 'shadowforce', 'hyperspacefury'].includes(m.id)) { this.say('guard', foe); if (m.contact) this.shove(me, foe, 90); return false; }
    if (hostile && (m.sound && D === 'soundproof' || m.flags.bullet && D === 'bulletproof' || m.flags.powder && (foe.types.includes('Grass') || D === 'overcoat') || m.pri > 0 && this.inField(foe, 'psychic'))) { this.say('ab', foe, D || 'none'); return false; }
    if (a?.drink?.type === type && hostile) { this.say('ab', foe, D); if (a.drink.heal) this.mend(foe, foe.max * a.drink.heal * 0.5); if (a.drink.up) this.boost(foe, { [a.drink.up[0]]: a.drink.up[1] }, foe); if (a.drink.mark) foe.vol[a.drink.mark] = 20; return false; }
    if (type === 'Ground' && !this.grounded(foe) && m.id !== 'thousandarrows' && m.cat !== 'z') { this.say('miss', foe, 'float'); return false; }
    if (m.cat === 'z') { this.curse(me, m, foe); return true; }
    const q = this.damage(m, me, foe); if (!q.eff) { this.say('hit', foe, 'none', { n: 0, eff: 0, m: m.id, type, to: me.id }); return false; }
    let n = q.n * mul; if (foe.vol.sub && !m.sound && hostile) { foe.vol.sub -= 1; if (foe.vol.sub <= 0) delete foe.vol.sub; this.say('guard', foe, 'sub'); return false; }
    if (foe.hide) n *= 2; if (!hostile) n *= 0.5; const full = foe.hp >= foe.max; if (n >= foe.hp && (D === 'sturdy' && full || foe.vol.endure || foe.item === 'focussash' && full)) { n = foe.hp - 1; if (foe.item === 'focussash' && D !== 'sturdy') foe.item = ''; this.say('ab', foe, D === 'sturdy' ? 'sturdy' : 'endure'); }
    n = Math.min(foe.hp, n); foe.hp -= n; foe.hurtAt = this.t; foe.by = me.id; const share = n / foe.max; this.say('hit', foe, '', { n, eff: q.eff, crit: q.crit, m: m.id, type, to: me.id, x2: from?.x ?? me.x, y2: from?.y ?? me.y });
    if (m.drain) this.mend(me, n * m.drain); if (m.recoil && this.abil(me) !== 'rockhead') this.lose(me, n * m.recoil, 'recoil'); if (me.item === 'lifeorb') this.lose(me, me.max * 0.02, 'orb'); if (me.item === 'shellbell') this.mend(me, n / 8);
    if (foe.ail === 'frz' && type === 'Fire') this.cure(foe); if (foe.ail === 'slp' && m.id === 'wakeupslap') this.cure(foe); if (m.id === 'knockoff' && foe.item) { foe.item = ''; this.say('ab', foe, 'item'); } if (['brickbreak', 'psychicfangs'].includes(m.id)) this.walls = this.walls.filter(w => w.side !== foe.side || w.k === 'wind'); if (m.id === 'clearsmog') foe.bst = {}; if (m.id === 'rapidspin') { this.areas = this.areas.filter(w => w.k !== 'trap' || w.side === me.side); }
    if (type === 'Electric' && this.land.water(foe.x, foe.y) && !foe.gait.fly) for (const o of this.mons) if (o !== foe && o !== me && !o.down && !o.gait.fly && !o.hide && this.land.water(o.x, o.y) && this.near(o, foe, 58)) { const e = this.fitType('Electric', o); if (e && AB[this.abil(o)]?.drink?.type !== 'Electric') { this.say('spark', foe, '', { x2: o.x, y2: o.y, z2: o.z }); const k = Math.min(o.hp, n * 0.45 * e / q.eff * (o.side === me.side ? 0.4 : 1)); o.hp -= k; o.hurtAt = this.t; o.by = me.id; this.say('hit', o, 'water', { n: k, eff: e, m: m.id, type }); if (o.hp <= 0) this.faint(o, me); } }
    if (foe.hp <= 0) { this.faint(foe, me); if (this.abil(foe) === 'aftermath' && m.contact) this.lose(me, me.max / 6, 'skin'); return true; }
    if (m.contact && this.abil(me) !== 'longreach' && me.item !== 'protectivepads') { a?.touched?.(this, foe, me); AB[this.abil(me)]?.touch?.(this, me, foe); if (foe.item === 'rockyhelmet') this.lose(me, me.max / 9, 'skin'); } a?.hurt?.(this, foe, { ...m, type }, me);
    const grace = (this.abil(me) === 'serenegrace' ? 2 : 1) * (this.abil(me) === 'sheerforce' ? 0 : 1), lucky = (p: number) => p >= 1 || this.rnd() < p * grace; if (m.ail && lucky(m.ail.p)) this.ail(foe, m.ail.st, me); if (m.conf && lucky(m.conf)) this.confuse(foe); if (m.foe && lucky(m.foe.p)) this.boost(foe, m.foe.b, me); if (m.trap) { foe.vol.trap = 4; }
    if (m.flinch && AB[D]?.never !== 'flinch' && lucky(m.flinch)) this.stun(foe, 0.45); else if (foe.act && foe.act.t < foe.act.load + foe.act.wind && (mv(foe.act.id).frail || share > (foe.act.load ? 0.1 : 0.16))) { this.say('broken', foe, foe.act.id); this.stun(foe, 0.35); }
    if (m.shove && hostile) this.shove(foe, from ?? me, m.shove * clamp(1.25 - foe.kg / 260, 0.35, 1.2)); return true;
  }
  stun(m: Mon, t: number) { m.act = null; m.vol.stun = Math.max(m.vol.stun ?? 0, t); }
  shove(m: Mon, from: { x: number; y: number }, v: number) { const a = Math.atan2(m.y - from.y, m.x - from.x); m.kx += Math.cos(a) * v; m.ky += Math.sin(a) * v; if (v > 220 && !m.gait.fly) m.vz = Math.max(m.vz, 70); }
  /** a move without damage takes hold of somebody */
  private curse(me: Mon, m: Mv, foe: Mon) {
    if (foe.vol.sub && !m.sound && foe.side !== me.side) return; if (m.type === 'Electric' && !this.fitType('Electric', foe) && m.id === 'thunderwave') { this.say('hit', foe, 'none', { n: 0, eff: 0 }); return; }
    if (m.ail) this.ail(foe, m.ail.st, me); if (m.conf) this.confuse(foe); if (m.foe) this.boost(foe, m.foe.b, me); if (m.shove) { this.shove(foe, me, m.shove); this.stun(foe, 0.5); }
    if (m.id === 'leechseed' && !foe.types.includes('Grass')) { foe.vol.seed = 9; foe.by = me.id; this.say('ail', foe, 'seed'); } if (m.id === 'taunt') { foe.ai.tid = me.id; foe.vol.taunt = 6; this.say('ail', foe, 'taunt'); } if (m.id === 'yawn' && !foe.ail) foe.vol.yawn = 1.6; if (m.id === 'painsplit') { const h = (me.hp + foe.hp) / 2; me.hp = Math.min(me.max, h); foe.hp = Math.min(foe.max, h); this.say('mend', me, '', { n: 0 }); }
  }
  /** a move for oneself or one's own side goes off */
  private bless(me: Mon, m: Mv) {
    const all = this.mons.filter(q => q.side === me.side && !q.down && this.near(q, me, 130)); if (m.own && !(m.id === 'growth' && this.wx?.k === 'sun')) for (const q of m.way === 'side' ? all : [me]) this.boost(q, m.own.b, q); if (m.id === 'growth' && this.wx?.k === 'sun') this.boost(me, { atk: 2, spa: 2 }, me);
    if (m.heal) { const k = ['synthesis', 'morningsun', 'moonlight'].includes(m.id) && this.wx ? (this.wx.k === 'sun' ? 1.33 : 0.5) : 1; if (m.way === 'side') { const w = all.filter(q => q !== me).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) this.mend(w, w.max * m.heal * 0.7); } else this.mend(me, me.max * m.heal * k * 0.7); }
    if (m.wx) this.weather(m.wx, 25, me); if (m.fd) this.field(m.fd, me, 20); if (m.wall && !(m.id === 'auroraveil' && this.wx?.k !== 'snow')) { this.walls = this.walls.filter(w => w.side !== me.side || w.k !== m.wall); this.walls.push({ side: me.side, k: m.wall, till: this.t + (m.wall === 'wind' ? 9 : 14) }); } if (m.guard) me.vol.guard = m.guard; if (m.lay === 'rocks') for (const f of this.foesOf(me)) if (this.near(f, me, 170)) this.lay(me, m, f.x, f.y);
    if (!OWN.has(m.id)) return; switch (m.id) { case 'rest': me.ail = 'slp'; me.at = 1.8; this.mend(me, me.max * 0.7); break; case 'wish': for (const q of all) q.vol.wish = 3; break; case 'haze': for (const q of this.mons) if (this.near(q, me, 150)) q.bst = {}; break; case 'focusenergy': me.vol.focus = 14; break; case 'substitute': if (me.hp > me.max * 0.15) { this.lose(me, me.max * 0.12, 'cost'); me.vol.sub = 3; } break; case 'endure': me.vol.endure = 1.6; break; case 'bellydrum': if (me.hp > me.max * 0.45) { this.lose(me, me.max * 0.4, 'cost'); this.boost(me, { atk: 6 }, me); } break; case 'healbell': case 'aromatherapy': for (const q of all) this.cure(q); break; case 'aquaring': case 'ingrain': me.vol.ring = 14; break; case 'curse': if (me.types.includes('Ghost')) { this.lose(me, me.max * 0.25, 'cost'); const f = this.foesOf(me).filter(q => this.near(q, me, 150)).sort((a, b) => b.hp - a.hp)[0]; if (f) f.vol.hex = 6; } else this.boost(me, { atk: 1, def: 1, spe: -1 }, me); break; }
  }
  private lay(me: Mon, m: Mv, x: number, y: number) { this.areas.push({ id: this.next++, own: me.id, side: me.side, m: m.id, type: m.type, k: 'trap', x, y, z: this.land.z(x, y), r: 24, t: 0, tell: 0.4, live: 18, speed: 0, hit: [], mul: 1 }); }
  // ---- doing things
  /** the move of place i, towards (ax, ay) or whoever tid is; why not = a word */
  cast(m: Mon, i: number, ax: number, ay: number, tid = 0): '' | 'busy' | 'empty' | 'held' {
    const s = m.mv[i]; if (!s) return 'empty'; if (m.down || m.act || m.roll > 0 || m.vol.stun || m.vol.tired || m.hide || m.ail === 'slp' || m.ail === 'frz') return 'busy'; if (s.n < 1) return 'empty'; const v = mv(s.id); if (m.vol.taunt && v.cat === 'z') return 'held'; if (m.item.startsWith('choice') && m.vol.lock !== undefined && m.vol.lock !== i && this.t - (m.vol.lockT ?? 0) < 4) return 'held';
    s.n--; if (m.ail === 'par' && this.rnd() < 0.2) { this.say('fizzle', m, 'par'); m.vol.stun = 0.4; return ''; } if (m.vol.conf && this.rnd() < 0.3) { this.say('fizzle', m, 'conf'); this.lose(m, m.max * 0.07, 'conf'); m.vol.stun = 0.35; return ''; } delete m.vol.conf0;
    if (m.item.startsWith('choice')) { m.vol.lock = i; m.vol.lockT = this.t; } const f = this.of(tid), q = Math.sqrt(100 / this.stat(m, 'spe')) ** 0.35, quick = !!v.quick && this.wx?.k === v.quick, first = v.pri > 0 || this.abil(m) === 'prankster' && v.cat === 'z' || this.abil(m) === 'galewings' && v.type === 'Flying' && m.hp >= m.max; const hits = v.hits[0] === v.hits[1] ? v.hits[0] : this.abil(m) === 'skilllink' ? v.hits[1] : [2, 2, 3, 3, 4, 5][Math.floor(this.rnd() * 6)]!;
    m.act = { i, id: s.id, type: this.typeOf(v, m), t: 0, load: quick ? 0 : v.load, wind: first ? 0.05 : v.wind * clamp(q, 0.75, 1.25), go: v.way === 'rush' && !v.hide ? v.reach / (v.speed || 330) : v.way === 'blow' ? 0.1 * hits : ['shot', 'lob', 'fall'].includes(v.way) && hits > 1 ? 0.11 * hits : 0.08, rest: v.rest, n: 0, of: hits, a: Math.atan2(ay - m.y, ax - m.x), tx: ax, ty: ay, tz: f ? f.z + f.h * 0.4 : this.land.z(ax, ay), tid: f && f.side !== m.side ? tid : 0, hit: [], far: 0 };
    if (['self', 'side'].includes(v.way)) m.act.a = m.a; if (this.abil(m) === 'protean' || this.abil(m) === 'libero') if (m.act.type !== m.types[0] && m.types[0] !== undefined && this.t - (m.vol.shiftT ?? -99) > 12) { m.types = [m.act.type]; m.vol.shiftT = this.t; this.say('ab', m, m.ab); }
    this.say(m.act.load ? 'load' : 'wind', m, s.id, { m: s.id, type: m.act.type }); return '';
  }
  roll(m: Mon, a: number): boolean { if (m.down || m.wait > 0 || m.roll > 0 || m.vol.stun || m.vol.tired || m.vol.trap || m.hide || m.ail === 'slp' || m.ail === 'frz') return false; if (m.act && m.act.t > m.act.load + m.act.wind && mv(m.act.id).way === 'rush') return false; if (m.act && m.act.t <= m.act.load + m.act.wind) { const s = m.mv[m.act.i]!; s.n = Math.min(mv(s.id).uses, s.n + 1); } m.act = null; m.roll = ROLL.t; m.ra = a; m.wait = ROLL.wait * Math.sqrt(90 / (this.stat(m, 'spe') / m.lv * 50 + 20)) ** 0.5; this.say('roll', m, '', { a }); return true; }
  drive(m: Mon, i: Input) {
    if (m.down) return; if (i.roll) this.roll(m, i.mx || i.my ? Math.atan2(i.my, i.mx) : m.a); if (i.press >= 0) this.cast(m, i.press, i.ax, i.ay, i.tid);
    const held = !!m.vol.stun || m.ail === 'slp' || m.ail === 'frz' || !!m.vol.tired, l = Math.hypot(i.mx, i.my); let v = l > 0.1 && !held ? this.pace(m) * Math.min(1, l) : 0; const A = m.act; if (A) { const w = mv(A.id).way; v *= A.t < A.load ? 0.35 : A.t < A.load + A.wind ? (w === 'blow' ? 0.8 : 0.45) : 0.3; if (w === 'rush' && A.t >= A.load + A.wind && A.t < A.load + A.wind + A.go) v = 0; } if (m.vol.trap && !m.types.includes('Ghost')) v *= 0.25;
    if (m.hide) v = this.pace(m) * 1.35 * Math.min(1, l); const g = m.gait.fly ? 7 : 13; m.vx += ((l ? i.mx / l * v : 0) - m.vx) * Math.min(1, g * DT); m.vy += ((l ? i.my / l * v : 0) - m.vy) * Math.min(1, g * DT);
    const want = A ? A.a : v > 12 ? Math.atan2(m.vy, m.vx) : m.a; m.a = wrap(m.a + clamp(wrap(want - m.a), -DT * 13, DT * 13));
  }
  /** moves a body by so much, along whatever stands in its way; true = something stopped it */
  private go(m: Mon, dx: number, dy: number, thrown = false): boolean { const L = this.land, g = { ...m.gait, swim: m.gait.swim || thrown || m.hide === 'ground', fly: m.gait.fly || m.hide === 'air' }, z = m.gait.fly || m.hide === 'air' ? 1e4 : m.z, d = Math.hypot(dx, dy) || 1, R = m.r * 0.55, ok = (x: number, y: number) => L.open(x, y, z, g) && L.open(x + dx / d * R, y + dy / d * R, z, g); if (ok(m.x + dx, m.y + dy)) { m.x += dx; m.y += dy; return false; } if (dx && ok(m.x + dx, m.y)) { m.x += dx; return false; } if (dy && ok(m.x, m.y + dy)) { m.y += dy; return false; } return true; }
  private body(m: Mon) {
    const L = this.land; if (m.roll > 0) { const v = ROLL.far / ROLL.t * (0.55 + 0.9 * m.roll / ROLL.t); this.go(m, Math.cos(m.ra) * v * DT, Math.sin(m.ra) * v * DT); m.roll = Math.max(0, m.roll - DT); } else if (m.vx || m.vy) this.go(m, m.vx * DT, m.vy * DT);
    if (m.kx || m.ky) { this.go(m, m.kx * DT, m.ky * DT, true); const f = Math.exp(-DT * (m.z > L.z(m.x, m.y) + 3 && !m.gait.fly ? 2.4 : 7)); m.kx *= f; m.ky *= f; if (Math.hypot(m.kx, m.ky) < 6) m.kx = m.ky = 0; }
    const g = L.z(m.x, m.y), f = this.hover(m); if (f) { const to = g + f; m.z += (to - m.z) * Math.min(1, DT * (to > m.z ? 9 : 5)); m.vz = 0; } else if (m.z > g + 0.5 || m.vz > 0) { const fell = m.z - g; m.vz -= 520 * DT; m.z += m.vz * DT; m.fell = Math.max(m.fell, m.z); if (m.z <= g) { const v = -m.vz; m.z = g; m.vz = 0; if (v > 150) { this.say('fall', m, '', { n: v }); const deep = L.water(m.x, m.y) > 0; if (!deep && v > 165) this.lose(m, m.max * clamp((v - 150) / 900, 0.02, 0.2), 'fall'); if (v > 165) m.vol.stun = Math.max(m.vol.stun ?? 0, 0.35); } } else if (fell < 0) m.z = g; } else { m.z = g; m.vz = 0; }
    if (L.water(m.x, m.y) === 2 && !m.gait.swim && !m.gait.fly && !m.hide) { /* it can't swim: it is washed back to where it can stand */ m.vol.stun = 0.15; for (let r = 8; r < 160; r += 8) { let done = false; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, x = m.x + Math.cos(a) * r, y = m.y + Math.sin(a) * r; if (L.water(x, y) < 2 && !L.solid(x, y)) { m.x += Math.cos(a) * 1.1; m.y += Math.sin(a) * 1.1; done = true; break; } } if (done) break; } }
  }
  /** px of the ground a breath, ray... of m covers from where its user stands: the same shape is shown as a warning */
  private inCone(m: Mon, f: Mon, a: number, reach: number, half: number) { const d = Math.hypot(f.x - m.x, f.y - m.y); return d < reach + f.r && Math.abs(wrap(Math.atan2(f.y - m.y, f.x - m.x) - a)) < half + Math.atan2(f.r, Math.max(d, 1)); }
  /** may a move meant for foes meet this one? */
  private meets(m: Mon, v: Mv, f: Mon) { return f !== m && !f.down && (f.side !== m.side || (v.way === 'quake' && v.id !== 'bulldoze' && f.act?.id !== v.id) || v.boom); }
  private perform(m: Mon) {
    const A = m.act!, v = mv(A.id), t0 = A.load + A.wind, was = A.t; A.t += DT; const T = this.of(A.tid);
    if (was < t0) { // it turns after its target while it winds up, slower and slower
      if (T && !T.down && !T.hide) { const a = Math.atan2(T.y - m.y, T.x - m.x), k = (was < A.load ? 5 : 3.2) * (m.side ? 0.75 : 1.3); A.a = wrap(A.a + clamp(wrap(a - A.a), -k * DT, k * DT)); const lead = v.way === 'lob' || v.way === 'fall' ? 1 : 0; A.tx += (T.x + T.vx * 0.15 * lead - A.tx) * Math.min(1, DT * 6); A.ty += (T.y + T.vy * 0.15 * lead - A.ty) * Math.min(1, DT * 6); A.tz = T.z + T.h * 0.4; }
      if (v.way === 'blow' && was >= A.load && T && !T.down) { const d = Math.hypot(T.x - m.x, T.y - m.y) - T.r - m.r; if (d > 6 && d < 62) this.go(m, Math.cos(A.a) * 175 * DT, Math.sin(A.a) * 175 * DT); }
      if (A.t < t0) return; if (A.load && was < A.load && A.t >= A.load) this.say('wind', m, A.id, { m: A.id, type: A.type });
      if (v.hide) { m.hide = v.hide; m.vol.hide = 1.15; m.vol.hideM = A.i + 1; A.t = t0; this.say('hide', m, v.hide, { m: A.id, type: A.type }); return; }
      this.say('go', m, A.id, { m: A.id, type: A.type, a: A.a, n: A.of });
    }
    if (m.hide) { A.t = t0; if (T && !T.down) { A.tx = T.x; A.ty = T.y; } if ((m.vol.hide ?? 0) > 0) return; const kind = m.hide; m.hide = ''; delete m.vol.hide; this.say('out', m, kind, { m: A.id, type: A.type }); m.z = this.land.z(m.x, m.y); this.areas.push({ id: this.next++, own: m.id, side: m.side, m: v.id, type: A.type, k: 'disc', x: m.x, y: m.y, z: m.z, r: 30, t: 0, tell: 0, live: 0.05, speed: 0, hit: [], mul: 1 }); A.n = A.of; A.t = t0 + A.go; return; }
    const gap = A.of > 1 ? A.go / A.of : A.go, due = Math.min(A.of, Math.floor((A.t - t0) / gap) + 1), foes = () => this.mons.filter(f => this.meets(m, v, f));
    if (v.way === 'rush') { const s = v.speed; if (A.t < t0 + A.go) { const stuck = this.go(m, Math.cos(A.a) * s * DT, Math.sin(A.a) * s * DT); A.far += s * DT; for (const f of foes()) if (!A.hit.includes(f.id) && Math.hypot(f.x - m.x, f.y - m.y) < f.r + m.r + 4 && Math.abs(f.z - m.z) < 26) { A.hit.push(f.id); this.strike(m, v, f); if (v.pow >= 90 || !v.speed) A.t = Math.max(A.t, t0 + A.go - 0.03); } if (stuck) { A.t = t0 + A.go; if (['highjumpkick', 'jumpkick'].includes(v.id)) this.lose(m, m.max * 0.2, 'crash'); this.crack(m.x + Math.cos(A.a) * (m.r + 6), m.y + Math.sin(A.a) * (m.r + 6), v); } } }
    else while (A.n < due) { A.n++; this.fire(m, A, v, foes()); if (m.down || m.act !== A) return; }
    if (A.t >= t0 + A.go && was < t0 + A.go) { if (v.own && v.cat !== 'z' && this.abil(m) !== 'sheerforce' && this.rnd() < v.own.p) this.boost(m, v.own.b, m); if (v.tired) m.vol.tired = v.tired; if (v.boom) { this.lose(m, m.hp, 'cost'); return; } if (v.swap && m.side === 0) { this.shove(m, { x: m.x + Math.cos(A.a), y: m.y + Math.sin(A.a) }, 260); const p = this.lead.indexOf(m.id), to = p >= 0 ? this.mons.filter(q => q.side === 0 && !q.down && !this.lead.includes(q.id)).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0] : null; if (to) { if (v.id === 'batonpass') { to.bst = { ...m.bst }; to.bt = 14; } this.take(p, to.id, true); to.vol.help = 3; } } }
    if (A.t >= t0 + A.go + A.rest) m.act = null;
  }
  /** one of a move's blows leaves the body */
  private fire(m: Mon, A: Act, v: Mv, foes: Mon[]) {
    const c = Math.cos(A.a), s = Math.sin(A.a), mz = m.z + m.h * 0.45, hz = (f: Mon) => Math.abs(f.z - m.z) < STEP * 1.15;
    switch (v.way) {
      case 'blow': { let any = false; for (const f of foes) if (hz(f) && this.inCone(m, f, A.a, m.r + REACH + v.r * 0.6, 0.85)) { any = this.strike(m, v, f) || any; if (!v.flags.slicing && v.hits[1] < 2) break; } if (!any) { this.say('miss', m, 'air'); if (['highjumpkick', 'jumpkick'].includes(v.id)) this.lose(m, m.max * 0.2, 'crash'); } this.crack(m.x + c * (m.r + 14), m.y + s * (m.r + 14), v); break; }
      case 'shot': case 'curse': { const T = this.of(A.tid), a = A.a + (A.of > 1 ? (this.rnd() - 0.5) * 0.16 : 0), sp = v.way === 'curse' ? 175 : v.speed, d = T ? Math.max(20, Math.hypot(T.x - m.x, T.y - m.y)) : v.reach, dz = T ? (T.z + T.h * 0.4 - mz) / d : (this.land.z(A.tx, A.ty) + 8 - mz) / Math.max(40, Math.hypot(A.tx - m.x, A.ty - m.y)); this.shots.push({ id: this.next++, own: m.id, side: m.side, m: v.id, type: A.type, x: m.x + Math.cos(a) * m.r, y: m.y + Math.sin(a) * m.r, z: mz, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: clamp(dz, -0.8, 0.8) * sp, r: v.way === 'curse' ? 8 : v.r, t: 0, life: v.reach * 1.25 / sp, home: v.acc > 1 || v.way === 'curse' ? A.tid : 0, k: A.n }); break; }
      case 'lob': { const o = A.of > 1 ? 16 : 0, x = A.tx + (this.rnd() - 0.5) * o * 2, y = A.ty + (this.rnd() - 0.5) * o * 2, d0 = Math.hypot(x - m.x, y - m.y), k = Math.min(1, v.reach / Math.max(1, d0)), X = m.x + (x - m.x) * k, Y = m.y + (y - m.y) * k, T = 0.34 + Math.min(d0, v.reach) / 330; this.shots.push({ id: this.next++, own: m.id, side: m.side, m: v.id, type: A.type, x: m.x, y: m.y, z: mz, vx: 0, vy: 0, vz: 0, r: v.r * (A.of > 1 ? 0.6 : 1), t: 0, life: T, home: 0, arc: { x: X, y: Y, z: this.land.z(X, Y), x0: m.x, y0: m.y, z0: mz, T }, k: A.n }); break; }
      case 'ray': { const T = this.of(A.tid), dz = T ? (T.z + T.h * 0.4 - mz) / Math.max(30, Math.hypot(T.x - m.x, T.y - m.y)) : 0, x2 = m.x + c * v.reach, y2 = m.y + s * v.reach, z2 = mz + dz * v.reach, stop = this.land.hits(m.x, m.y, mz, x2, y2, z2), u = stop?.u ?? 1, len = v.reach * u; this.say('burst', m, 'ray', { m: v.id, type: A.type, z: mz, x2: m.x + c * len, y2: m.y + s * len, z2: mz + dz * len, r: v.r, n: stop ? 1 : 0 }); for (const f of foes) { const X = f.x - m.x, Y = f.y - m.y, al = X * c + Y * s, off = Math.abs(-X * s + Y * c); if (al > 0 && al < len + f.r && off < v.r + f.r && Math.abs(mz + dz * al - (f.z + f.h * 0.45)) < f.h * 0.6 + v.r) this.strike(m, v, f); } if (stop) this.crack(stop.x + c * 6, stop.y + s * 6, v); this.touch(A.type, v, m.x + c * len, m.y + s * len, 14); break; }
      case 'breath': { this.say('burst', m, 'breath', { m: v.id, type: A.type, a: A.a, r: v.reach, n: v.r, z: mz }); for (const f of foes) if (Math.abs(f.z - m.z) < STEP * 1.6 && this.inCone(m, f, A.a, v.reach, v.r) && !this.land.hits(m.x, m.y, mz + 4, f.x, f.y, f.z + f.h * 0.5)) this.strike(m, v, f); for (const d of [0.35, 0.7]) this.touch(A.type, v, m.x + c * v.reach * d, m.y + s * v.reach * d, v.reach * d * 0.5); break; }
      case 'sound': case 'quake': this.areas.push({ id: this.next++, own: m.id, side: m.side, m: v.id, type: A.type, k: 'ring', x: m.x, y: m.y, z: m.z, r: v.reach, t: 0, tell: 0, live: v.reach / v.speed, speed: v.speed, hit: [m.id], mul: 1 }); if (v.way === 'quake') for (let k = 0; k < 8; k++) this.crack(m.x + Math.cos(k * 0.785) * 22, m.y + Math.sin(k * 0.785) * 22, v); break;
      case 'burst': { this.say('burst', m, 'burst', { m: v.id, type: A.type, r: v.boom ? v.reach * 1.5 : v.reach, z: mz }); const R = v.boom ? v.reach * 1.5 : v.reach; for (const f of foes) if (this.near(f, m, R + f.r) && Math.abs(f.z - m.z) < STEP * 1.8) this.strike(m, v, f); this.touch(A.type, v, m.x, m.y, R * 0.7); break; }
      case 'fall': { const n = v.id === 'rockslide' || v.id === 'dracometeor' || v.id === 'avalanche' ? 3 : 1, d0 = Math.hypot(A.tx - m.x, A.ty - m.y), k = Math.min(1, v.reach / Math.max(1, d0)); for (let j = 0; j < n; j++) { const q = j ? this.rnd() * TAU : 0, o = j ? 26 + this.rnd() * 14 : 0, x = m.x + (A.tx - m.x) * k + Math.cos(q) * o, y = m.y + (A.ty - m.y) * k + Math.sin(q) * o; if (v.lay && v.cat === 'z') this.lay(m, v, x, y); else this.areas.push({ id: this.next++, own: m.id, side: m.side, m: v.id, type: A.type, k: 'disc', x, y, z: this.land.z(x, y), r: v.r, t: 0, tell: 0.34 + j * 0.13, live: v.trap ? 0.1 : 0.05, speed: 0, hit: [], mul: 1 }); } break; }
      case 'self': case 'side': this.bless(m, v); if (v.id === 'surf') break; break;
    }
  }
  /** a cracked rock gives way to a heavy blow */
  crack(x: number, y: number, v: Mv) { if (v.pow < 60 || !['Fighting', 'Ground', 'Rock', 'Steel'].includes(v.type) && v.pow < 90) return; const c = this.land.cell(x, y); if (c >= 0 && this.land.kind[c] === 'X' && this.land.marks.get(c)?.k !== 'broken') { this.land.put(c, { k: 'broken', till: Infinity }); this.say('land', null, 'rock', { x: (c % this.land.w + 0.5) * CELL, y: (Math.floor(c / this.land.w) + 0.5) * CELL, z: this.land.z(x, y) }); } }
  /** what an element does to the ground it meets: fire takes the tall grass, frost the water */
  touch(type: string, v: Mv, x: number, y: number, r: number) {
    if (v.cat === 'z' && !v.wx) return; const L = this.land, w = L.w; if (type !== 'Fire' && type !== 'Ice') return; const n = Math.ceil(r / CELL), cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (let j = cy - n; j <= cy + n; j++) for (let i = cx - n; i <= cx + n; i++) { if (i < 0 || j < 0 || i >= w || j >= L.h || Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - y) > r + 6) continue; const c = j * w + i, k = L.kind[c]!; if (type === 'Fire' && k === ',' && !L.marks.has(c) && this.wx?.k !== 'rain') this.light(c); if (type === 'Fire' && L.marks.get(c)?.k === 'ice') { L.marks.delete(c); L.ver++; } if (type === 'Ice' && (k === '~' || k === 'w')) L.put(c, { k: 'ice', till: this.t + 14 }); }
  }
  private light(c: number) { const w = this.land.w, x = (c % w + 0.5) * CELL, y = (Math.floor(c / w) + 0.5) * CELL; this.land.put(c, { k: 'burnt', till: this.t + 45 }); this.areas.push({ id: this.next++, own: 0, side: -1, m: '', type: 'Fire', k: 'fire', x, y, z: this.land.z(x, y), r: 9, t: 0, tell: 0.15, live: 2.6 + this.rnd(), speed: 0, hit: [], mul: 1 }); }
  private flying() {
    for (const s of this.shots) {
      s.t += DT; const v = mv(s.m), me = this.of(s.own); if (!me) { s.life = 0; continue; }
      if (s.arc) { const q = s.arc, u = Math.min(1, s.t / q.T); s.x = q.x0 + (q.x - q.x0) * u; s.y = q.y0 + (q.y - q.y0) * u; s.z = q.z0 + (q.z - q.z0) * u + Math.sin(u * Math.PI) * (26 + q.T * 40); if (u >= 1) { s.life = 0; this.say('land', null, '', { m: s.m, type: s.type, x: q.x, y: q.y, z: q.z, r: s.r }); for (const f of this.mons) if (f.side !== s.side && !f.down && this.near(f, q, s.r + f.r) && Math.abs(f.z - q.z) < 30) this.strike(me, v, f, 1, q); this.touch(s.type, v, q.x, q.y, s.r * 0.8); this.crack(q.x, q.y, v); } continue; }
      const T = this.of(s.home); if (T && !T.down) { const a = Math.atan2(s.vy, s.vx), b = Math.atan2(T.y - s.y, T.x - s.x), sp = Math.hypot(s.vx, s.vy), k = clamp(wrap(b - a), -DT * 3.4, DT * 3.4); s.vx = Math.cos(a + k) * sp; s.vy = Math.sin(a + k) * sp; s.vz += clamp(T.z + T.h * 0.4 - s.z, -40, 40) * DT * 5; }
      const x0 = s.x, y0 = s.y, z0 = s.z; s.x += s.vx * DT; s.y += s.vy * DT; s.z = Math.max(s.z + s.vz * DT, this.land.z(x0, y0) + 4); if (this.land.hits(x0, y0, z0, s.x, s.y, s.z)) { s.life = 0; this.say('land', null, 'wall', { m: s.m, type: s.type, x: s.x, y: s.y, z: s.z, r: s.r }); this.crack(s.x + s.vx * 0.03, s.y + s.vy * 0.03, v); this.touch(s.type, v, x0, y0, 10); continue; }
      for (const f of this.mons) if (f.side !== s.side && !f.down && !f.hide && Math.hypot(f.x - s.x, f.y - s.y) < f.r + s.r * (1 + 0.12 * -(f.bst.evasion ?? 0)) && s.z < f.z + f.h + s.r && s.z > f.z - s.r - 4) { if (f.roll > ROLL.t * 0.2) { this.strike(me, v, f); continue; } s.life = 0; this.strike(me, v, f, 1, { x: x0 - s.vx * 0.1, y: y0 - s.vy * 0.1 }); this.say('land', null, 'body', { m: s.m, type: s.type, x: s.x, y: s.y, z: s.z, r: s.r, to: f.id }); this.touch(s.type, v, s.x, s.y, 10); break; }
      if (s.t >= s.life && s.life) { s.life = 0; this.say('land', null, 'end', { m: s.m, type: s.type, x: s.x, y: s.y, z: s.z, r: s.r }); }
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }
  private lying() {
    for (const q of this.areas) {
      const was = q.t; q.t += DT; const me = this.of(q.own), v = q.m ? mv(q.m) : null, on = q.t >= q.tell;
      if (q.k === 'fire') { if (!on) continue; if (Math.floor(was * 2) !== Math.floor(q.t * 2)) { for (const f of this.mons) if (!f.down && !f.hide && this.near(f, q, q.r + f.r * 0.6) && f.z < q.z + 8 && !f.types.includes('Fire')) { this.lose(f, f.max * 0.02, 'fire'); if (this.rnd() < 0.15) this.ail(f, 'brn', null); } if (q.t < q.live * 0.7 && this.rnd() < 0.5) { const w = this.land.w, c = this.land.cell(q.x, q.y), n = c + [1, -1, w, -w][Math.floor(this.rnd() * 4)]!; if (this.land.kind[n] === ',' && !this.land.marks.has(n) && this.wx?.k !== 'rain') this.light(n); } } continue; }
      if (!me || !v) { q.live = 0; continue; } if (!on) continue; if (was < q.tell) { this.say('land', null, q.k, { m: q.m, type: q.type, x: q.x, y: q.y, z: q.z, r: q.r, at: q.own }); if (q.k === 'disc') { this.touch(q.type, v, q.x, q.y, q.r * 0.8); this.crack(q.x, q.y, v); } }
      const R = q.k === 'ring' ? (q.t - q.tell) * q.speed : q.r;
      for (const f of this.mons) { if (q.hit.includes(f.id) || !this.meets(me, v, f)) continue; const d = Math.hypot(f.x - q.x, f.y - q.y); if (d > R + f.r || q.k === 'ring' && d < R - 26) continue; if (q.k !== 'ring' && Math.abs(f.z - q.z) > 34 && v.way !== 'fall') continue; if (v.way === 'quake' && (Math.abs(this.land.z(f.x, f.y) - q.z) > STEP * 1.2)) continue; if (q.k === 'trap') { if (!this.grounded(f)) continue; q.hit.push(f.id); if (v.lay === 'web') { f.vol.web = 5; this.boost(f, { spe: -1 }, me); } else if (v.lay === 'tspikes') this.ail(f, 'psn', me); else this.lose(f, f.max * 0.07 * (v.lay === 'rocks' ? this.fitType('Rock', f) : 1), 'trap'); continue; } q.hit.push(f.id); this.strike(me, v, f, q.mul, q); }
    }
    this.areas = this.areas.filter(q => q.t < q.tell + q.live);
  }
  /** everybody's times run down; what a state takes, once a second */
  private wear(m: Mon) {
    const O = m.vol; for (const k in O) { if (['sub', 'lock', 'lockT', 'shiftT', 'hideM'].includes(k)) continue; O[k]! -= DT; if (O[k]! <= 0) { delete O[k]; if (k === 'yawn') this.ail(m, 'slp', null); if (k === 'wish') this.mend(m, m.max * 0.3); } } if (m.wait > 0) m.wait = Math.max(0, m.wait - DT);
    const calm = !this.fighting; for (const s of m.mv) { const v = mv(s.id); if (s.n < v.uses && m.act?.id !== s.id) { s.t += DT * (calm ? 2.5 : 1) * (this.abil(m) === 'pressure0' ? 0.8 : 1); if (s.t >= v.back) { s.t = 0; s.n++; } } }
    if (m.bt > 0 && (m.bt -= DT * (calm ? 3 : 1)) <= 0) { let any = false; for (const k of Object.keys(m.bst) as Stat[]) { const n = m.bst[k]!; m.bst[k] = n - Math.sign(n); if (!m.bst[k]) delete m.bst[k]; else any = true; } if (any) m.bt = 9; }
    if (m.ail && (m.at -= DT) <= 0) this.cure(m);
    if ((this.tickN + m.id * 7) % 60) return; const A = AB[this.abil(m)]; A?.each?.(this, m); if (m.ail === 'brn') this.lose(m, m.max / 60, 'brn'); if (m.ail === 'psn' && this.abil(m) !== 'poisonheal') this.lose(m, m.max / 48, 'psn'); if (m.ail === 'tox' && this.abil(m) !== 'poisonheal') this.lose(m, m.max / 110 * ++m.an, 'psn'); if (O.trap) this.lose(m, m.max / 40, 'trap'); if (O.hex) this.lose(m, m.max / 16, 'hex'); if (O.ring) this.mend(m, m.max / 60); if (O.seed) { const by = this.of(m.by); this.lose(m, m.max / 45, 'seed'); if (by && !by.down) this.mend(by, m.max / 45); }
    if (this.wx?.k === 'sand' && !['Rock', 'Ground', 'Steel'].some(t => m.types.includes(t)) && !['overcoat', 'sandveil', 'sandrush', 'sandforce'].includes(this.abil(m)) && this.fighting) this.lose(m, m.max / 130, 'sand'); if (m.item === 'leftovers') this.mend(m, m.max / 90); if (this.inField(m, 'grassy')) this.mend(m, m.max / 80); if (calm && m.side === 0 && this.t - m.hurtAt > 5) this.mend(m, m.max / 70);
  }
  private tickN = 0;
  step(think: (w: World, m: Mon) => Input, hands: (Input | null)[]) {
    this.t += DT; this.tickN++; if (this.tickN % 60 === 0) this.secs++; this.land.tick(this.t); if (this.wx && this.wx.till < this.t) { this.wx = null; this.say('wx', null, ''); } if (this.fd && this.fd.till < this.t) { this.fd = null; this.say('fd', null, ''); } if (this.walls.length) this.walls = this.walls.filter(q => q.till > this.t);
    const was = this.fighting; this.fighting = this.mons.some(m => m.side && !m.down && (m.ai.mood === 'fight') && this.mons.some(a => a.side === 0 && !a.down && this.near(a, m, 300))); if (this.fighting && !was) for (const id of this.lead) { const m = this.of(id); if (m) this.enter(m); }
    for (const m of this.mons) { if (m.down) { if (m.side === 0) this.rise(m); m.z = this.land.z(m.x, m.y); continue; } const p = this.lead.indexOf(m.id), h = p >= 0 ? hands[p] : null; this.drive(m, h ?? think(this, m)); if (m.act) this.perform(m); if (m.down) continue; this.wear(m); if (!m.down) this.body(m); }
    // bodies make room for one another
    for (let i = 0; i < this.mons.length; i++) for (let j = i + 1; j < this.mons.length; j++) { const a = this.mons[i]!, b = this.mons[j]!; if (a.down || b.down || a.hide || b.hide || a.roll || b.roll) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, over = (a.r + b.r) * 0.85 - d; if (over <= 0 || Math.abs(a.z - b.z) > 20) continue; const k = b.kg / (a.kg + b.kg), f = Math.min(over, 1.4) / d; this.go(a, -dx * f * k, -dy * f * k); this.go(b, dx * f * (1 - k), dy * f * (1 - k)); }
    this.flying(); this.lying(); if (this.tickN % 60 === 0) this.mons = this.mons.filter(m => m.side === 0 || !m.down || this.t - m.fell < 4);
  }
  /** one of the team lies there: whoever stays beside it helps it up */
  private rise(m: Mon) { const help = this.mons.some(q => q.side === 0 && !q.down && q !== m && this.near(q, m, 26) && !q.act); m.up = clamp(m.up + DT * (help ? 0.42 : this.fighting ? -0.05 : 0.08), 0, 1); if (m.up >= 1) { m.down = false; m.hp = m.max * 0.35; m.up = 0; m.vol.guard = 0.8; this.say('raise', m); } }
}
