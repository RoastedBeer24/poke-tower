// 시공의 미궁 2.0: what moves2.ts says of a move, played in the room (engine.ts asks here wherever `World.w2` is there; the first maze has none and so never comes this way). A hero's own state is its `Kit`, a foe's lies in `mem` (each number =
// until when), the room's in `W2` (weather, terrain, the rocks that wait for whoever comes in). Both players' devices run a cast alike (the host again for the guest's hero), only the host hurts anybody.
import { Dex, species } from '../../dex';
import { effOf, GUARD, type Foe, type Hero, type Mz, type World } from './engine';
import { ELEMENT, mmove, type MMove } from './moves';
import type { Fd, Hides, Wx } from './moves2';
import { DEFS } from './foes';

const { sin, cos, atan2, hypot, min, max } = Math, TAU = Math.PI * 2;
export interface Kit {
  /** what follows a cast; `host` = only the host makes it (and tells the guest), the rest both devices make for themselves */ q: { t: number; run: () => void; host?: boolean }[]; away: { kind: Hides; from: number; until: number; slot: number; m: MMove } | null; /** no move until */ tired: number; ram: number; rest: number; /** what its doll still takes */ sub: number; evade: number; endure: number; counter: number; bond: number; float: number; regen: number; wish: number;
  focus: number; help: number; charge: boolean; safe: number; wind: number; phys: number; spec: number; guard: string; used: Set<number>; scars: number; hurtT: number; missT: number; streak: { id: string; n: number; t: number }; castT: number; loading: number;
}
export interface W2 { wx: Wx | ''; wxT: number; fd: Fd | ''; fdT: number; rocks: number; rockBy: number; trick: number }
export const newKit = (): Kit => ({ q: [], away: null, tired: 0, ram: 0, rest: 0, sub: 0, evade: 0, endure: 0, counter: 0, bond: 0, float: 0, regen: 0, wish: 0, focus: 0, help: 0, charge: false, safe: 0, wind: 0, phys: 0, spec: 0, guard: '', used: new Set(), scars: 0, hurtT: -9, missT: -9, streak: { id: '', n: 0, t: -9 }, castT: -9, loading: 0 });
export const newW2 = (): W2 => ({ wx: '', wxT: 0, fd: '', fdT: 0, rocks: 0, rockBy: 0, trick: 0 });
/** How long things last (s). */
export const WX_T = 20, FD_T = 18, AWAY_T = 1.15, SLP_T = 2.6, CONF_T = 5, SUB = 0.25;
const near = (w: World, h: { x: number; y: number }, far = 300, not?: Foe) => { let b: Foe | null = null, d = far; for (const f of w.foes) if (f !== not && w.here(f)) { const e = hypot(f.x - h.x, f.y - h.y) - f.d.body; if (e < d) { d = e; b = f; } } return b; };
const allies = (w: World, h: Hero, both?: boolean) => (both ? w.heroes.filter(q => !q.gone && q.down <= 0) : [h]);
export const wxOf = (w: World) => (w.w2 && w.w2.wxT > w.t ? w.w2.wx : ''), fdOf = (w: World) => (w.w2 && w.w2.fdT > w.t ? w.w2.fd : '');
const WX_TYPE: Record<string, string> = { sun: 'Fire', rain: 'Water', sand: 'Rock', snow: 'Ice' }, FD_TYPE: Record<string, string> = { grassy: 'Grass', electric: 'Electric', misty: 'Fairy', psychic: 'Psychic' };

// ---------------- the hero ----------------
/** A move whose type hangs on the moment, as it comes out now. */
export function kinOf(w: World, h: Hero, m: MMove): MMove {
  const k = m.x?.kin; if (!k) return m; const t = k === 'own' ? species(h.b.sp).types[0]! : k === 'weather' ? WX_TYPE[wxOf(w)] : FD_TYPE[fdOf(w)]; if (!t || t === m.type) return m;
  const el = ELEMENT[t] ?? 'normal'; return { ...m, type: t, el, tint: el, look: m.look.slice(0, m.look.lastIndexOf('.') + 1) + el };
}
/** Seconds until a move goes off once it is begun. */
export const windOf = (w: World, h: Hero, m: MMove) => (m.x?.load && !(m.x.loadNot && wxOf(w) === m.x.loadNot) && !h.b.items.includes('powerherb') ? m.x.load : m.x?.pow === 'grassf' && fdOf(w) === 'grassy' ? 0.02 : m.wind);
/** It can't begin a move now (and being out of sight, it comes out). */
export function busy(w: World, h: Hero): boolean { const k = h.kit!; if (k.away) { if (w.t > k.away.from + 0.3) k.away.until = min(k.away.until, w.t); return true; } return k.tired > w.t || k.ram > w.t || k.rest > w.t; }
export function mayRoll(w: World, h: Hero): boolean { const k = h.kit!; if (k.away) { if (w.t > k.away.from + 0.3) k.away.until = min(k.away.until, w.t); return false; } return k.rest <= w.t; }
export const rolled = (h: Hero) => { const k = h.kit!; if (k.ram) { k.q = []; k.ram = 0; } };
export const walk = (w: World, h: Hero) => { const k = h.kit!; return (k.rest > w.t ? 0 : k.away ? 1.45 : k.tired > w.t ? 0.6 : k.ram > w.t ? 0.8 : 1) * (k.wind > w.t ? 1.35 : 1); };
/** A move is begun: what it does already while gathering. */
export function begun(w: World, h: Hero, m: MMove, slot: number) { const x = m.x!, k = h.kit!; if (slot > 0) k.used.add(slot); const s = windOf(w, h, m); if (x.load && s >= x.load) { k.loading = w.t + s; w.fx(`load.${m.tint}`, h.x, h.y, s); if (x.loadUp) raise(h, x.loadUp); } }
const raise = (h: Hero, s: 'atk' | 'def') => { h.up[s] = min(2, max(0, h.up[s]) + 1); h.upT[s] = 10; };
/** Every step of a hero, on its own device and on the host's copy. */
export function tick(w: World, h: Hero, aim: number | undefined) {
  const k = h.kit!, mine = !h.remote && (!w.guest || h.i === w.meI); for (let i = 0; i < k.q.length; i++) if (k.q[i]!.t <= w.t) { const b = k.q.splice(i--, 1)[0]!; if (h.down <= 0 && !(b.host && w.guest)) { w.twin = h.remote && !b.host; b.run(); w.twin = false; } } if (h.down > 0) { k.q = []; k.away = null; k.ram = 0; return; }
  if (k.ram > w.t && mine && aim !== undefined) { h.face = aim; h.aimT = 0.12; }
  if (k.away) { h.inv = max(h.inv, 0.12); h.m.hide = w.t + 0.1; if (mine && w.t >= k.away.until) { const a = k.away; w.fire(h, a.slot, a.m, h.face, 0, 8); } else if (!mine && w.t > k.away.until + 0.6) k.away = null; }
  if (h.act?.m.x?.frail && h.hurt > 0 && !h.act.done) { h.cds[h.act.slot] = 3; h.act = null; w.fx('fizzle', h.x, h.y); }
  if (k.rest > w.t) { h.anim = 'hurt'; h.loop = true; }
  if (w.guest) return; if (k.regen > w.t) w.heal(h, (h.max * 0.15 * w.dt) / 12, true); if (fdOf(w) === 'grassy' && w.foes.length) w.heal(h, h.max * 0.004 * w.dt, true); if (k.wish && k.wish <= w.t) { k.wish = 0; w.heal(h, h.max * 0.25); }
}
/** The blows of a move, where they don't simply come out at once. True = done here. */
export function cast(w: World, h: Hero, slot: number, m: MMove, a: number, ad: number, step: number): boolean {
  const x = m.x!, k = h.kit!, later = (t: number, run: () => void) => { if (t <= 0) run(); else k.q.push({ t: w.t + t, run }); }, echo = step === 9, up = 1 + 0.22 * (h.b.ups[slot] ?? 0);
  if (step === 8) { // out again
    const kind = k.away?.kind ?? x.away ?? 'air'; k.away = null; h.inv = max(h.inv, 0.25); w.fx(`out.${kind}`, h.x, h.y, m.r); const z = w.own(h, { k: 'circle', look: m.look, x: h.x, y: h.y, r: m.r * (h.b.items.includes('widelens') ? 1.2 : 1), tell: 0.02, live: 0.18, dmg: m.dmg * up, type: m.type, kb: 90, m, slot, pw: 1 }); judge(w, h, m, [z], 0.3); return true;
  }
  if (slot === 0) return false; k.used.add(slot); if (!echo) { k.castT = w.t; if (h.remote && x.loadUp) raise(h, x.loadUp); if (x.tired) later(m.rec, () => { k.tired = w.t + x.tired!; h.act = null; w.fx('tired', h.x, h.y); }); if (x.cost) { if (!w.guest) h.hp = max(1, h.hp - h.max * x.cost); } if (x.drop) for (const q of ['atk', 'def', 'spe'] as const) if (x.drop[q] && k.safe <= w.t) { h.up[q] = max(-2, min(0, h.up[q]) + x.drop[q]!); h.upT[q] = 6; } }
  if (x.away) { if (echo) return true; k.away = { kind: x.away, from: w.t, until: w.t + AWAY_T, slot, m }; h.act = null; w.fx(`in.${x.away}`, h.x, h.y); return true; }
  if (x.act === 'future') { const at = near(w, h, 320), p = at ?? { x: h.x + cos(a) * min(ad, m.len), y: h.y + sin(a) * min(ad, m.len) }; w.fx('mark.future', p.x, p.y); later(1.7, () => { const q = at && at.hp > 0 ? at : p; w.own(h, { k: 'circle', look: m.look, x: q.x, y: q.y, r: m.r, tell: 0.35, live: 0.18, dmg: m.dmg * up, type: m.type, kb: 60, m, slot, pw: 1, soft: true }); }); return true; }
  if (x.act === 'boom') { if (!w.guest) h.hp = min(h.hp, 1); h.inv = max(h.inv, 1.2); return false; }
  if (x.ram) { if (echo) return true; const n = x.ram, gap = 0.36; k.ram = w.t + n * gap; for (let i = 0; i < n; i++) later(i * gap, () => { if (k.ram <= w.t - 0.05) return; w.out(h, slot, { ...m, n: 1, len: m.way === 'dash' ? 66 : m.len, dmg: m.dmg * (x.pow === 'streak' ? 0.4 + i * 0.22 : 0.42) }, h.face, ad, 0); h.anim = 'attack'; h.a0 = w.t; h.loop = false; }); later(n * gap, () => { k.ram = 0; if (x.dizzy) { k.tired = w.t + 0.9; w.fx('dizzy', h.x, h.y); } }); return true; }
  const loose = x.loose && !(x.sureIn && wxOf(w) === x.sureIn), one = (o: Partial<MMove> = {}, q = a, d = ad) => { const aa = loose ? q + w.rnd(-0.13, 0.13) : q, dd = loose && m.way === 'fall' ? max(0, d + w.rnd(-22, 22)) : d; const l = w.out(h, slot, { ...m, ...o }, aa, dd, step); if (x.sure) for (const z of l) if (z.k === 'shot') { z.turn = 5; z.live *= 1.5; } return l; };
  if (x.ret) { const c = cos(a), s = sin(a), T = 0.5, [z] = one({ n: 1, dmg: m.dmg / 2, len: m.v * T }); if (z) z.pierce = true; later(T, () => { const X = h.x + c * 130, Y = h.y + s * 130, fx = z?.x ?? X, fy = z?.y ?? Y, q = atan2(h.y - fy, h.x - fx); w.own(h, { k: 'shot', look: m.look, x: fx, y: fy, r: m.r, vx: cos(q) * m.v, vy: sin(q) * m.v, tell: 0, live: 0.6, dmg: (m.dmg / 2) * up, type: m.type, kb: 40, m, slot, pw: 1, pierce: true }); }); return true; }
  const each = m.dmg / m.n ** (m.way === 'bolt' ? 0.9 : 1);
  if (x.rise && m.n > 1) { for (let i = 0; i < m.n; i++) later(i * 0.17, () => judge(w, h, m, one({ n: 1, dmg: (m.dmg / m.n) * (0.6 + 0.4 * i) }, h.face), 0.3)); return true; }
  if (x.gap && m.n > 1) { for (let i = 0; i < m.n; i++) later(i * x.gap, () => { let q = a, d = ad; if (m.way === 'dash' && i) { const f = near(w, h, 180); if (f) q = atan2(f.y - h.y, f.x - h.x); h.face = q; } if (m.way === 'fall') { q += w.rnd(-0.1, 0.1); d = max(0, d + w.rnd(-16, 16)); } one({ n: 1, dmg: each }, q, d); }); if (x.back && !echo) spring(w, h, a, x.back, m.n * x.gap); return true; }
  if (m.way === 'self') return false; const wide = x.pow === 'psyf' && fdOf(w) === 'psychic', l = wide ? w.out(h, slot, { ...m, way: 'burst', r: 96, look: `bloom.${m.tint}`, fx: '' }, a, ad, step) : one(); if (!echo) judge(w, h, m, l, m.way === 'dash' ? 0.35 : 0.7); if (x.back && !echo) spring(w, h, a, x.back + (m.way === 'dash' ? m.len / 2 : 0), m.way === 'dash' ? m.len / 430 : 0.02); return true;
}
/** Gets away behind it: hits and is gone (유턴), or lets fly and springs back (볼트체인지). */
function spring(w: World, h: Hero, a: number, d: number, after: number) { h.kit!.q.push({ t: w.t + after, run: () => { if (h.remote || (w.guest && h.i !== w.meI)) return; h.dash = { vx: -cos(a) * 420, vy: -sin(a) * 420, t: d / 420 }; h.inv = max(h.inv, d / 420 + 0.05); h.act = null; w.fx('back', h.x, h.y); } }); }
/** Did it hit anybody? 무릎차기 hurts whoever misses, 분함의발구르기 is stronger after a miss. */
function judge(w: World, h: Hero, m: MMove, l: Mz[], after: number) { if (w.guest) return; h.kit!.q.push({ t: w.t + after, run: () => { if (l.some(z => z.hit.size)) return; h.kit!.missT = w.t; if (m.x?.crash) { h.hp = max(1, h.hp - h.max * 0.08); h.hurt = 0.3; w.ev.push({ k: 'hurt', i: h.i, n: Math.round(h.max * 0.08), x: h.x, y: h.y, type: 'Fighting' }); } } }); }
/** What a move does beside its blows, once it is out. */
export function after(w: World, h: Hero, slot: number, m: MMove, a: number, ad: number) {
  const x = m.x!, k = h.kit!, W = w.w2!, us = allies(w, h, x.both), t = w.t, host = !w.guest, d = min(ad, m.len || 0), px = h.x + cos(a) * d, py = h.y + sin(a) * d;
  if (x.wx) { W.wx = x.wx; W.wxT = t + WX_T; w.fx(`wx.${x.wx}`, h.x, h.y); } if (x.fd) { W.fd = x.fd; W.fdT = t + FD_T; w.fx(`fd.${x.fd}`, h.x, h.y); } if (x.endFd) W.fdT = 0;
  if (x.wall) for (const q of us) { if (x.wall === 'safe') q.kit!.safe = t + 12; else if (x.wall === 'wind') q.kit!.wind = t + 8; else q.kit![x.wall] = t + 10; if (x.act === 'veil2') q.kit!.spec = t + 10; }
  if (x.both) for (const q of us) if (q !== h) { if (m.guard) q.guard = m.guard; if (m.self) for (const s of ['atk', 'def', 'spe'] as const) if (m.self[s]) { q.up[s] = min(2, max(q.up[s], 0) + m.self[s]!); q.upT[s] = 10; } if (m.heal && host) w.heal(q, q.max * m.heal); }
  if (m.guard) for (const q of us) q.kit!.guard = x.guard ?? ''; if (x.lay && x.lay !== 'rocks') { const n = x.lay === 'web' ? 3 : 5; for (let i = 0; i < n; i++) { const q = (i / n) * TAU + 0.4, o = i ? 26 : 0, bx = m.bp ? h.x + cos(a) * 40 : px, by = m.bp ? h.y + sin(a) * 40 : py; w.own(h, { k: 'circle', look: x.lay === 'web' ? 'zone.bug' : x.lay === 'tspikes' ? 'pool.poison' : 'zone.ground', x: bx + cos(q) * o, y: by + sin(q) * o * 0.8, r: 19, tell: 0.25, live: 14, tick: 0.7, dmg: x.lay === 'spikes' ? 9 : 1, type: m.type, kb: 0, tag: 'x:' + x.lay, floor: true }); } }
  if (x.lay === 'rocks') { W.rocks = min(3, W.rocks + 1); W.rockBy = h.i; w.fx('rocks', h.x, h.y); for (const f of w.foes) f.mem.met ??= 1; }
  switch (x.act) {
    case 'sub': k.sub = h.max * SUB; w.fx('sub', h.x, h.y); break; case 'evade': k.evade = t + 8; break; case 'endure': k.endure = t + 2; break; case 'counter': k.counter = t + 0.8; break; case 'bond': k.bond = t + 4; break; case 'float': k.float = t + 8; break;
    case 'warp': w.warp(h, a, m.len); break; case 'baton': for (const s of ['atk', 'def', 'spe'] as const) if (h.up[s] > 0) h.upT[s] = 10; spring(w, h, a, 90, 0.02); break;
    case 'rest': k.rest = t + 1.6; if (host) w.heal(h, h.max * 0.45); break; case 'wish': for (const q of us) q.kit!.wish = t + 3; break; case 'regen': k.regen = t + 12; break;
    case 'cure': case 'haze': case 'spin': for (const q of us) { q.slow = 0; for (const s of ['atk', 'def', 'spe'] as const) if (q.up[s] < 0) { q.up[s] = 0; q.upT[s] = 0; } } if (x.act === 'spin') sweep(w, h, 70); break;
    case 'defog': sweep(w, h, 999); break; case 'focus': for (const q of us) q.kit!.focus = t + 10; break; case 'help': for (const q of us) q.kit!.help = t + 4; break; case 'charge': k.charge = true; break; case 'trick': W.trick = t + 8; break;
    case 'curse': if (species(h.b.sp).types.includes('Ghost')) { if (host) { h.hp = max(1, h.hp - h.max * 0.15); const f = near(w, h, 260); if (f) { f.st.curse = 2.5; f.st.curseD = 60; f.mem.open = t + 6; f.mem.openN = 15; f.by = h.i; w.fx('curse', f.x, f.y, 40); } } } else { h.up.atk = min(2, max(0, h.up.atk) + 1); h.up.def = min(2, max(0, h.up.def) + 1); h.up.spe = -1; h.upT = { atk: 10, def: 10, spe: 10 }; } break;
    case 'split': if (host) { const f = near(w, { x: px, y: py }, 120); if (f && !f.mem.ext) { const mean = (h.hp / h.max + f.hp / f.max) / 2, up = mean * h.max - h.hp; if (up > 0) { w.heal(h, min(up, h.max * 0.3)); w.strike(f, h, min(f.max * 0.2, f.hp * 0.4) / max(1, h.b.pow), { type: 'Normal', tag: 'boon' }); } } } break;
    case 'metronome': case 'copy': { if (w.guest) break; let id: string | undefined; if (x.act === 'copy') { const f = near(w, h, 320); id = f ? DEFS[f.sp]?.acts.find(q => q.id === f.last)?.move ?? f.d.acts[0]?.move : undefined; } else { const l = METRO(); id = l[Math.floor(w.rng.next() * l.length)]; } const q = id ? mmove(id) : null, r = q && q.bp && !q.x?.away && !q.x?.ram && q.x?.act !== 'boom' ? q : mmove('tackle'); if (r) k.q.push({ t: t + 0.02, host: true, run: () => { w.fx(`say.${r.id}`, h.x, h.y); w.fire(h, slot, { ...r, dmg: r.dmg * 1.4 }, h.face, ad, 9); } }); break; }
  }
}
let metro: string[] | null = null; const METRO = () => (metro ??= Dex.moves.all().filter(m => m.exists && m.num > 0 && !m.isZ && !m.isMax && m.category !== 'Status' && m.basePower >= 40).map(m => m.id).filter(id => { const q = mmove(id); return !!q && !!q.bp && !q.x?.away && !q.x?.ram && q.x?.act !== 'boom'; }));
/** The foes' things lying about are swept up. */
function sweep(w: World, h: Hero, r: number) { for (const z of w.haz) if (z.own < 0 && z.floor && !z.dv && hypot(z.x - h.x, z.y - h.y) < r + (z.r ?? 0)) z.t = z.tell + z.live; }

// ---------------- a blow on a hero ----------------
/** What of a blow comes through: -1 = nothing at all. */
export function taken(w: World, h: Hero, n: number, type: string, src: Foe | undefined, o: { tick?: boolean; mv?: string }): number {
  const k = h.kit!, t = w.t, wx = wxOf(w), cat = o.mv ? Dex.moves.get(o.mv).category : ''; if (!o.tick) { k.hurtT = t; k.scars++; }
  if (!o.tick && k.evade > t && w.rng.next() < 0.3) { w.ev.push({ k: 'dodge', i: h.i, x: h.x, y: h.y }); h.inv = max(h.inv, 0.5); return -1; }
  if (!o.tick && k.counter > t) { k.counter = 0; w.fx('counter', h.x, h.y, 40); if (src && src.hp > 0) w.strike(src, h, 46 + n * 2.4, { type: 'Fighting', tag: 'boon', kb: 160 }); n *= 0.5; }
  if ((cat === 'Physical' && k.phys > t) || (cat === 'Special' && k.spec > t)) n *= 0.65; if (wx === 'sun') n *= type === 'Fire' ? 1.2 : type === 'Water' ? 0.75 : 1; else if (wx === 'rain') n *= type === 'Water' ? 1.2 : type === 'Fire' ? 0.75 : 1; if (fdOf(w) === 'misty' && type === 'Dragon') n *= 0.5;
  if (k.sub > 0) { const s = min(k.sub, n); k.sub -= s; n -= s; if (k.sub <= 0.5) { k.sub = 0; w.fx('subend', h.x, h.y); } if (n < 0.5) { w.ev.push({ k: 'block', i: h.i, x: h.x, y: h.y }); h.inv = max(h.inv, o.tick ? 0.25 : 0.6); return -1; } }
  if (k.endure > t) n = min(n, max(0, h.hp - 1)); return n;
}
/** A guard was struck. */
export function guarded(w: World, h: Hero, src: Foe | undefined) { const g = h.kit!.guard; if (!g || !src || src.hp <= 0 || hypot(src.x - h.x, src.y - h.y) > 90) return; if (g === 'spike') w.strike(src, h, 30, { type: 'Grass', tag: 'boon' }); else if (g === 'psn') w.venom(src, h, 3); else if (g === 'brn') w.burn(src, h, 2); else if (g === 'slow') src.st.slow = max(src.st.slow, 3); else { src.st.atk = -1; src.mem.dropT = w.t + 6; } }
/** 길동무: true = it holds on with 1 HP. */
export function bond(w: World, h: Hero): boolean { const k = h.kit!; if (k.bond <= w.t) return false; k.bond = 0; h.hp = 1; h.inv = 1.6; w.fx('curse', h.x, h.y, 110); for (const f of [...w.foes]) if (w.here(f) && hypot(f.x - h.x, f.y - h.y) < 120 + f.d.body) w.strike(f, h, 220, { type: 'Ghost', tag: 'boon' }); return true; }
export const safe = (w: World, h: Hero) => h.kit!.safe > w.t || fdOf(w) === 'misty';

// ---------------- a blow on a foe ----------------
/** What the moment makes of a blow. */
export function power(w: World, f: Foe, h: Hero, type: string, m: MMove | undefined, dot: boolean | undefined): number {
  const k = h.kit!, t = w.t, wx = wxOf(w), fd = fdOf(w), M = f.mem; let q = 1; if (wx === 'sun') q *= type === 'Fire' ? 1.3 : type === 'Water' ? 0.7 : 1; else if (wx === 'rain') q *= type === 'Water' ? 1.3 : type === 'Fire' ? 0.7 : 1; else if (wx === 'snow' && type === 'Ice') q *= 1.2; if (fd && FD_TYPE[fd] === type && fd !== 'misty') q *= 1.3;
  if ((M.open ?? 0) > t) q *= 1 + (M.openN ?? 15) / 100; if ((M.slp ?? 0) > t && !dot) M.slp = max(t, M.slp! - 0.35); if (type === 'Ground' && (M.fell ?? 0) > t && species(f.sp).types.includes('Flying')) q *= 2; if (dot || !m) return q;
  if (k.help > t) q *= 1.4; if (k.charge && type === 'Electric') { q *= 2; k.q.push({ t: t + 0.3, run: () => { k.charge = false; } }); } const x = m.x; if (!x) return q; if (x.act === 'break' && w.guarded(f)) q /= GUARD;
  const A = species(h.b.sp), B = species(f.sp), s = f.st, hurtNow = t - k.hurtT < 3, big = !!f.d.title; switch (x.pow) {
    case 'facade': if (h.slow > 0 || h.hp < h.max / 2) q *= 2; break; case 'psn2': if (s.psn > 0) q *= 2; break; case 'ail2': if (s.brn > 0 || s.psn > 0 || s.par > 0 || s.frz > 0 || s.chill > 2 || (M.slp ?? 0) > t) q *= 2; break; case 'light': q *= max(1, 2 - h.b.items.filter(i => i[0] !== '#').length * 0.25); break; case 'half2': if (f.hp < f.max / 2) q *= 2; break; case 'just2': if (t - (M.hurtT ?? -9) < 1.2 && t - (M.hurtT ?? -9) > 0.05) q *= 2; break;
    case 'hurt2': if (hurtNow) q *= 2; break; case 'ups': q *= 1 + 0.9 * (max(0, h.up.atk) + max(0, h.up.def) + max(0, h.up.spe)); break; case 'lowhp': { const l = h.hp / h.max; q *= l < 0.1 ? 2.4 : l < 0.25 ? 1.9 : l < 0.45 ? 1.4 : l < 0.7 ? 1 : 0.65; break; } case 'highhp': q *= max(0.25, h.hp / h.max) * 1.15; break;
    case 'fast': q *= min(1.9, max(0.6, (A.baseStats.spe * (1 + 0.3 * h.up.spe)) / max(20, B.baseStats.spe * (s.spe < 0 || s.slow > 0 || s.par > 0 ? 0.6 : 1)))); break; case 'slowly': q *= min(1.9, max(0.6, B.baseStats.spe / max(15, A.baseStats.spe * (h.up.spe < 0 ? 0.6 : 1)))); break; case 'heavyfoe': { const g = B.weightkg; q *= g >= 200 ? 1.8 : g >= 100 ? 1.5 : g >= 50 ? 1.2 : g >= 25 ? 1 : g >= 10 ? 0.75 : 0.55; break; } case 'heavyme': q *= min(1.8, max(0.6, (A.weightkg / max(1, B.weightkg)) * 0.42)); break;
    case 'knock': if (!M['kn' + h.i]) { M['kn' + h.i] = 1; q *= 1.5; } break; case 'foul': q *= min(1.5, max(0.7, B.baseStats.atk / max(30, A.baseStats.atk))); break; case 'body': q *= min(1.6, max(0.7, (A.baseStats.def * (1 + 0.3 * h.up.def)) / max(30, A.baseStats.atk))); break; case 'shock': q *= min(1.3, max(0.85, B.baseStats.spd / max(30, B.baseStats.def))); break; case 'water2': if (B.types.includes('Water')) q *= 1.5 / effOf('Ice', f.sp); break;
    case 'before': q *= f.cur ? 1.45 : 0.5; break; case 'first': q *= t < 6 ? 1.6 : 0.4; break; case 'voltf': if (fd === 'electric') q *= 1.6; break; case 'psyf': if (fd === 'psychic') q *= 1.25; break; case 'missed': if (t - k.missT < 5) q *= 2; break; case 'streak': if (!x.ram) { const S = k.streak; if (S.id !== m.id || t - S.t > 12) { S.id = m.id; S.n = 0; } else if (t - S.t > 0.5) S.n = min(4, S.n + 1); S.t = t; q *= 0.8 + 0.4 * S.n; } break;
    case 'mate': if (w.heroes.some(o => o !== h && (o.gone || o.down > 0)) || (w.heroes.length < 2 && h.hp < h.max * 0.3)) q *= 2; break; case 'wxball': if (wx) q *= 2 / 1.3; break; case 'luck': q *= [0.5, 0.9, 1.3, 1.9][Math.floor(w.rng.next() * 4)]!; break; case 'asleep': if ((M.slp ?? 0) <= t) q *= 0.05; else q *= 1.3; break; case 'last': q *= [1, 2, 3].every(i => !h.b.moves[i] || h.b.moves[i] === m.id || k.used.has(i)) ? 1.15 : 0.15; break;
    case 'gap': q *= big ? 0.8 : min(2.2, max(0.2, (f.hp / f.max - h.hp / h.max) * 2.6)); break; case 'scars': q *= min(2.4, 0.8 + k.scars * 0.2); break; case 'duet': if (w.heroes.some(o => o !== h && !o.gone && t - (o.kit?.castT ?? -9) < 3)) q *= 2; break; case 'ground': M.fell = t + 6; break;
  } return q;
}
/** More likely to be struck where it hurts. */
export const crit = (w: World, h: Hero) => (h.kit!.focus > w.t ? 0.3 : 0);
/** What a blow (or a status move) leaves on a foe. */
export function landed(w: World, f: Foe, h: Hero, m: MMove, slot: number) {
  const x = m.x; f.mem.hurtT = w.t; if (!x) return; const M = f.mem, t = w.t, R = () => w.rng.next(), k = slot > 0 ? 1 : 0.35, st = !m.bp, boss = !!f.d.title, ext = !!M.ext;
  if (x.slp && R() < x.slp * k) sleep(w, f); if (x.conf && R() < x.conf * k) { if (ext) weaken(w, f, 8, 3); else M.conf = t + (boss ? 3 : CONF_T); } if (x.charm) { if (ext) weaken(w, f, 10, 4); else M.charmT = t + (boss ? 3 : 6); } if (x.blind && !ext && (st || R() < 0.5)) M.blind = t + x.blind;
  if (x.flinch && slot > 0 && !boss && !ext && R() < x.flinch) { w.breakOff(f, st ? 0.9 : 0.55); w.fx('flinch', f.x, f.y); } if (x.pow === 'before' && f.cur && !boss && !ext && slot > 0) w.breakOff(f, 0.5);
  if (x.trap) { M.trap = t + x.trap; M.trapN = 5; M.trapBy = h.i; } if (x.tox) { w.venom(f, h, 1); M.tox = t + 8; M.toxBy = h.i; } if (x.shove && !boss && !ext) { const a = atan2(f.y - h.y, f.x - h.x), v = x.shove / (f.elite ? 1.8 : 1); f.kx += cos(a) * v; f.ky += sin(a) * v; w.breakOff(f, 0.7); }
  switch (x.act) {
    case 'yawn': M.yawn = t + 1.5; break; case 'taunt': M.taunt = t + 6; M.tauntBy = h.i; weaken(w, f, 20, 6); break; case 'open': case 'defog': weaken(w, f, 15, 6); break; case 'root': if (!ext) M.trap = max(M.trap ?? 0, t + (boss ? 1.5 : 3.5)); M.trapN = 0; break;
    case 'seal': case 'encore': { const i = f.d.acts.findIndex(a => a.id === f.last); if (i >= 0 && !ext) { if (x.act === 'seal') { M.seal = t + 8; M.sealI = i; } else { M.enc = t + 6; M.encI = i; } if (f.cur && !boss) w.breakOff(f, 0.4); } break; }
    case 'clear': case 'haze': if (f.elite) M.plain = t + 6; break; case 'steal': if ((M.robbed ?? 0) < 4) { M.robbed = (M.robbed ?? 0) + 1; w.coins += slot > 0 ? 3 : 1; w.ev.push({ k: 'coin', n: slot > 0 ? 3 : 1, x: f.x, y: f.y }); } break; case 'berry': if (!M.ate && R() < (slot > 0 ? 0.35 : 0.12)) { M.ate = 1; w.heal(h, 4); } break;
    case 'perish': if (!M.perish) M.perish = t + 10; M.perishBy = h.i; break;
  }
}
const weaken = (w: World, f: Foe, n: number, s: number) => { f.mem.openN = max((f.mem.open ?? 0) > w.t ? f.mem.openN ?? 0 : 0, n); f.mem.open = w.t + s; };
/** 잠듦: a 우두머리 nods off for a moment, and not again for a while; whoever is the boss fights' own only drops its guard. */
export function sleep(w: World, f: Foe) { const M = f.mem, t = w.t; if (M.ext) { weaken(w, f, 15, 4); return; } if ((M.wake ?? 0) > t || fdOf(w) === 'electric') return; const s = f.d.title ? 0.9 : f.elite ? 1.6 : SLP_T; M.slp = t + s; M.wake = t + s + (f.d.title ? 14 : 5); w.breakOff(f, 0.05); f.anim = 'hurt'; f.loop = false; f.once = 0; w.fx('sleep', f.x, f.y); }

// ---------------- the foes' own turn ----------------
/** Every step of a foe that stands there. True = it does nothing now (asleep). */
export function foeTick(w: World, f: Foe): boolean {
  const M = f.mem, t = w.t, W = w.w2!, by = (i?: number) => w.heroes[i ?? 0]!;
  if (!M.met) { M.met = 1; if (W.rocks) { w.fx('rockhit', f.x, f.y, 30); w.strike(f, by(W.rockBy), 16 * W.rocks, { type: 'Rock', tag: 'boon' }); if (f.hp <= 0) return true; } }
  if (M.yawn && M.yawn <= t) { M.yawn = 0; sleep(w, f); } if (M.perish && M.perish <= t) { M.perish = 0; const h = by(M.perishBy); if (f.d.title || f.elite) w.strike(f, h, (f.max * (f.d.title ? 0.12 : 0.5)) / max(1, h.b.pow), { type: 'Normal', dot: true }); else { f.hp = 0; w.fx('curse', f.x, f.y, 30); w.kill(f, h); return true; } }
  if ((M.t2 ??= t + 0.5) <= t) { M.t2 = t + 0.5; if ((M.trap ?? 0) > t && M.trapN) w.strike(f, by(M.trapBy), M.trapN, { type: 'Normal', dot: true }); if ((M.tox ?? 0) > t && ((M.toxN = (M.toxN ?? 0) + 1) & 1) === 0) w.venom(f, by(M.toxBy), 1); if (wxOf(w) === 'sand' && !species(f.sp).types.some(q => q === 'Rock' || q === 'Ground' || q === 'Steel') && !(M.toxS = (M.toxS ?? 0) ^ 1)) w.strike(f, by(0), 3, { type: 'Rock', dot: true }); }
  return f.hp <= 0 || (M.slp ?? 0) > t;
}
export const pace = (w: World, f: Foe) => (w.w2!.trick > w.t ? 0.7 : 1) * (wxOf(w) === 'snow' && !species(f.sp).types.includes('Ice') ? 0.93 : 1);
/** It can't leave its place. */
export const held = (w: World, f: Foe) => (f.mem.trap ?? 0) > w.t && !f.d.title;
export const plain = (w: World, f: Foe) => (f.mem.plain ?? 0) > w.t;
/** About to attack: confused it may hurt itself, infatuated it may not have the heart. True = no attack now. */
export function balks(w: World, f: Foe): boolean {
  const M = f.mem, t = w.t, h = w.heroes[f.by] ?? w.heroes[0]!; if ((M.conf ?? 0) > t && w.rng.next() < (f.d.title ? 0.18 : 0.36)) { w.fx('dizzy', f.x, f.y); w.strike(f, h, 18, { type: 'Normal', dot: true }); f.rest = f.d.title ? 0.6 : 1.1; f.anim = 'hurt'; f.a0 = t; f.loop = false; f.once = t + 0.4; return true; }
  if ((M.charmT ?? 0) > t && w.rng.next() < (f.d.title ? 0.2 : 0.42)) { w.fx('heart', f.x, f.y); f.rest = f.d.title ? 0.6 : 1.2; return true; } M.missA = (M.blind ?? 0) > t ? w.rnd(0.28, 0.62) * (w.rng.next() < 0.5 ? -1 : 1) : 0; return false;
}
/** 트집, 사슬묶기, 앙코르. */
export const may = (w: World, f: Foe, i: number) => { const M = f.mem; return !((M.seal ?? 0) > w.t && M.sealI === i) && !((M.enc ?? 0) > w.t && M.encI !== i); };
export const offOf = (w: World, f: Foe) => ((f.mem.blind ?? 0) > w.t ? f.mem.missA ?? 0 : 0);
/** What lies about and is stepped into. */
export function stepped(w: World, f: Foe, h: Hero, tag: string) { if (tag === 'x:tspikes') w.venom(f, h, 1); else if (tag === 'x:web') f.st.slow = max(f.st.slow, 1.6); }
export const FLAGS = ['slp', 'conf', 'charmT', 'trap', 'blind', 'seal', 'open', 'perish', 'taunt', 'enc'] as const;
export const flagsOf = (w: World, f: Foe) => FLAGS.reduce((s, k, i) => s | ((f.mem[k] ?? 0) > w.t ? 1 << i : 0), 0);
export const setFlags = (w: World, f: Foe, n: number) => FLAGS.forEach((k, i) => { f.mem[k] = n & (1 << i) ? w.t + 0.4 : 0; });
/** What the guest is told: the room's weather and terrain, the host's hero as it is to be seen, and what the host knows better of the guest's own. */
export type W2Row = [string, number, string, number, number, number, /** the host's hero */ (string | number)[], /** the guest's */ number[]];
const r1 = (n: number) => Math.round(n * 10) / 10;
export function tellW2(w: World): W2Row { const W = w.w2!, l = (u: number) => r1(max(0, u - w.t)), a = w.heroes[0]!.kit!, b = w.heroes[1]?.kit; return [W.wx, l(W.wxT), W.fd, l(W.fdT), W.rocks, l(W.trick), [a.away?.kind ?? '', r1(a.sub), l(a.tired), l(a.rest), l(a.loading), l(a.ram)], b ? [r1(b.sub), l(b.safe), l(b.wind)] : []]; }
export function hearW2(w: World, m: W2Row) {
  const W = w.w2!, t = w.t; W.wx = m[0] as Wx; W.wxT = t + m[1]; W.fd = m[2] as Fd; W.fdT = t + m[3]; W.rocks = m[4]; W.trick = t + m[5]; const a = w.heroes[0]!.kit!, b = w.heroes[1]?.kit, [aw, sub, tired, rest, load, ram] = m[6] as [string, ...number[]];
  a.away = aw ? { kind: aw as Hides, from: t, until: t + 0.3, slot: 1, m: mmove('tackle')! } : null; a.sub = sub!; a.tired = t + tired!; a.rest = t + rest!; a.loading = t + load!; a.ram = ram! > 0 ? t + ram! : 0; if (b && m[7].length) { b.sub = m[7][0]!; b.safe = max(b.safe, t + m[7][1]!); b.wind = max(b.wind, t + m[7][2]!); }
}
