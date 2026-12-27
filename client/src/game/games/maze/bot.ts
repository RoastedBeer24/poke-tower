// 시공의 미궁: plays by itself, for the balance report and the tests (careful = sees nearly every attack in time; casual = late and careless).
import { covers } from '../../legend/engine';
import { cdOf, World, BODY, type Hero, type Input, type Mz } from './engine';
import { BASIC_ARC, BASIC_DASH, mmove } from './moves';
import { dist } from './rooms';
import { answer, buildOf, choose, clearRoom, drink, EVENTS, goOn, movePool, newRun, optsOf, peaceful, slotsFor, sneak, buy, type Offer, type Run } from './run';
import { newHero } from './engine';
import { Rng } from '../../rng';
import { RUN_ZONES } from './foes';

export interface Skill { see: number; miss: number; aim: number; react: number }
export const CAREFUL: Skill = { see: 0.42, miss: 0.08, aim: 0.06, react: 0.1 }, CASUAL: Skill = { see: 0.26, miss: 0.34, aim: 0.18, react: 0.24 };
const { sin, cos, atan2, hypot, PI } = Math;
export class Bot {
  rng: Rng; next = 0; mv: [number, number] = [0, 0]; ig = new Map<number, boolean>(); side = 1; sideT = 0;
  constructor(seed: number, public k: Skill) { this.rng = new Rng(seed); }
  /** How soon an attack is at a place (seconds; 9 = not in sight). */
  private soon(z: Mz, x: number, y: number, t: number): boolean {
    if (z.own >= 0 || (z.dmg <= 0 && !z.slow)) return false; if (this.ig.get(z.id)) return false; const left = z.tell - z.t;
    if (z.k === 'shot') { for (let s = 0; s <= t; s += 0.06) if (hypot(z.x + z.vx! * s - x, z.y + z.vy! * s - y) < z.r! + BODY + 3) return true; return false; }
    if (left > this.k.see + 0.25) return false; if (z.k === 'ring' || z.k === 'wall') { for (let s = 0; s <= t; s += 0.07) if (covers({ ...z, t: z.t + s } as Mz, x, y, BODY + 2) && z.t + s >= z.tell) return true; return false; }
    if (z.on && z.k !== 'line') return left < 0.1 && hypot(z.x - x, z.y - y) < z.r! + BODY + 26; if (z.spin && left < 0) return [0, 0.15, 0.3].some(s => z.t + s < z.tell + z.live && covers({ ...z, t: z.t + s } as Mz, x, y, BODY + 4)); return covers({ ...z, t: Math.max(z.tell + 0.001, z.t) } as Mz, x, y, BODY + 4);
  }
  play(g: World, h: Hero): Input {
    const o: Input = { mx: this.mv[0], my: this.mv[1] }; if (h.down > 0) return { mx: 0, my: 0 }; const F = g.foes.filter(f => g.here(f)); let tg = F[0], d = 1e9; for (const f of F) { const e = hypot(f.x - h.x, f.y - h.y) * (f.d.title ? 1.1 : 1); if (e < d) { d = e; tg = f; } }
    for (const z of g.haz) if (z.own < 0 && !this.ig.has(z.id)) this.ig.set(z.id, this.rng.next() < this.k.miss);
    const danger = g.haz.some(z => this.soon(z, h.x, h.y, 0.3));
    if (g.t >= this.next || danger) {
      if (g.t >= this.next) this.next = g.t + this.k.react; if (g.t > this.sideT) { this.sideT = g.t + 1 + this.rng.next() * 2; this.side *= -1; }
      let best = -1e9, bx = 0, by = 0; const basic = h.b.moves[0] ? mmove(h.b.moves[0])! : null, want = basic && basic.contact ? 22 : 118;
      for (let i = 0; i <= (danger ? 24 : 12); i++) { const a = (i / 12) * 2 * PI, r = i === 12 ? 0 : i > 12 ? 62 : 30, x = h.x + cos(a) * r, y = h.y + sin(a) * r; if (i !== 12 && dist(g.room.walk, x, y) < BODY + 2) continue; let s = 0; for (const z of g.haz) { if (this.soon(z, x, y, 0.45)) s -= 60 + z.dmg; if (z.k === 'field' && z.own < 0 && z.t < z.tell + z.live && !this.ig.get(z.id)) s -= Math.min(...z.safe!.map(q => Math.max(0, hypot(q.x - x, q.y - y) - q.r + 12))) * 2.5; /* the only safe places of a field: make for the nearest */ } const w = dist(g.room.walk, x, y); if (w < 24) s -= (24 - w) * 0.4;
        if (tg) { const e = hypot(tg.x - x, tg.y - y); s -= Math.abs(e - want - tg.d.body) * 0.18; const q = atan2(y - tg.y, x - tg.x) - atan2(h.y - tg.y, h.x - tg.x); s += Math.sin(q) * this.side * 5; for (const f of F) { const u = hypot(f.x - x, f.y - y); if (u < 26 + f.d.body && !(basic?.contact)) s -= 10; } }
        else { const [cx, cy] = g.middle(); s -= hypot(cx - x, cy - y) * 0.05; } if (s > best) { best = s; bx = r ? cos(a) : 0; by = r ? sin(a) : 0; } }
      this.mv = [bx, by]; o.mx = bx; o.my = by; if (danger && h.rcd <= 0 && (bx || by) && g.haz.some(z => this.soon(z, h.x, h.y, 0.14) && z.tell - z.t < 0.16)) o.roll = true;
    }
    if (tg && !o.roll) { // how far a move goes is measured to the target's edge when it is a blow (a 우두머리's body is 20 and more: by its middle nobody standing beside it ever struck)
      const d0 = hypot(tg.x - h.x, tg.y - h.y), near = (m: NonNullable<ReturnType<typeof mmove>>, k: number, more = 0) => (m.way === 'arc' ? d0 - tg!.d.body < (k ? m.len : BASIC_ARC) - 5 + more : m.way === 'dash' ? d0 - tg!.d.body < (k ? m.len : BASIC_DASH) + 4 + more : d0 < reach(m) + more);
      const a = atan2(tg.y - h.y, tg.x - h.x) + (this.rng.next() - 0.5) * 2 * this.k.aim; o.aim = a; o.ad = d0; o.cast = null; for (const k of [3, 2, 1]) { const m = h.b.moves[k] ? mmove(h.b.moves[k]!) : null; if (m && h.cds[k]! <= 0 && near(m, k) && (m.way !== 'self' || F.length > 1 || tg.d.title) && this.rng.next() < 0.12) { o.cast = k; break; } } if (o.cast === null && h.b.moves[0] && near(mmove(h.b.moves[0])!, 0, 3)) o.cast = 0; }
    return o;
  }
}
export const reach = (m: NonNullable<ReturnType<typeof mmove>>) => (m.way === 'burst' ? m.r * 0.9 : m.way === 'self' ? 260 : m.way === 'arc' ? 46 : m.way === 'dash' ? m.len + 10 : m.len * 0.9);
/** One room fought: 'won' or 'lost'. */
export function fight(r: Run, bots: Bot[], limit = r.gate.kind === 'final' ? 420 : 200): { g: World; won: boolean } {
  const g = new World(r.room, r.ps.map((p, i) => newHero(i, buildOf(r, i), p.hp, p.max)), optsOf(r)); while (g.t < limit && g.phase !== 'lost' && g.phase !== 'clear' && g.phase !== 'open') g.step(g.heroes.map((h, i) => bots[i]!.play(g, h)));
  for (let n = 0; n < 120 && g.phase === 'clear'; n++) g.step(g.heroes.map(() => ({ mx: 0, my: 0 }))); r.time += g.t; r.coins += g.coins; r.kills += g.kills; g.heroes.forEach((h, i) => { const p = r.ps[i]!; p.hp = Math.max(1, Math.round(h.hp)); p.items = h.b.items; }); if (g.trial) { r.gate.won = !!g.trial.ok; if (g.trial.ok) r.coins += 30 + r.zone * 15; } return { g, won: g.phase === 'clear' || g.phase === 'open' };
}
const worth = (r: Run, i: number, o: Offer): number => { const p = r.ps[i]!; switch (o.k) { case 'boon': { const t = o.id.slice(0, -1); return 5 + o.lv + Object.keys(p.gems).filter(k => k.startsWith(t)).length * 2; } case 'fus': return 9; case 'rare': return ({ glass: p.hp > p.max * 0.7 ? 7 : 2, lantern: 8, hunter: 8, chain: 8, echo: 8, onemove: 7, rapid: 7, giant: 9, gold: 7, clock: 8, vampire: p.hp > p.max * 0.6 ? 6 : 3, gambler: 6 } as Record<string, number>)[o.id] ?? 6; case 'move': { const m = mmove(o.id)!, k = p.moves.indexOf(null); return k > 0 ? 8 + m.dmg / 50 : Math.max(...[1, 2, 3].map(s => m.dmg / m.cd - (mmove(p.moves[s]!)!.dmg / mmove(p.moves[s]!)!.cd))) / 4; } default: return 5; } };
/** Chooses the rewards and a door. */
export function manage(r: Run, i: number, rng: Rng) {
  const p = r.ps[i]!; if (r.ev) { const w = r.ev2 && rng.next() < 0.5 ? 1 : 0, o = EVENTS[(w ? r.ev2 : r.ev)!]!.opts.findIndex(x => !x.can || x.can(r, p)); if (o >= 0) answer(r, i, o, w); } if (r.gate.kind === 'rest' && p.hp < p.max) drink(r, i); for (let k = 0; k < r.shop.length; k++) if (r.shop[k]!.o.k !== 'heal' || p.hp < p.max * 0.6) buy(r, i, k);
  if (!p.ready && p.offers.length) { const l = p.offers.map((o, k) => ({ k, w: worth(r, i, o) + rng.next() })).sort((a, b) => b.w - a.w)[0]!, o = p.offers[l.k]!; if (o.k === 'move') { const e = p.moves.indexOf(null), s = slotsFor(p, o.id).filter(x => x), sl = e > 0 && s.includes(e) ? e : s.sort((a, b) => { const v = (q: number) => { const m = mmove(p.moves[q]!)!; return m.dmg / m.cd; }; return v(a) - v(b); })[0]!; choose(r, i, l.k, sl); } else choose(r, i, l.k); }
}
export interface Report { zone: number; step: number; won: boolean; time: number; kills: number; line: string; hurt: number; tp: number; by: string; /** secret rooms found */ hid: number }
export function playRun(seed: number, lines: string[], asc: number, k: Skill, onRoom?: (r: Run, g: World, won: boolean) => void): Report {
  const r = newRun(seed, lines, asc), rng = new Rng(seed + 5), bots = lines.map((_, i) => new Bot(seed + i * 7 + 1, k)); let hurt = 0;
  for (let n = 0; n < 60; n++) {
    const { g, won } = fight(r, bots); hurt += g.heroes.reduce((s, h) => s + h.took, 0); onRoom?.(r, g, won); if (!won) return { zone: r.zone, step: r.step, won: false, time: r.time, kills: r.kills, line: lines.join('+'), hurt, tp: 0, by: '', hid: r.hid ?? 0 };
    clearRoom(r); r.ps.forEach((_, i) => manage(r, i, rng)); if (r.sec && sneak(r)) { clearRoom(r); r.ps.forEach((_, i) => manage(r, i, rng)); } const o = r.gates.map((x, i) => ({ i, w: (x.kind === 'elite' ? (k.miss < 0.2 ? 1 : -2) : x.prize === 'move' && r.ps[0]!.moves.includes(null) ? 3 : x.prize === 'heal' ? (r.ps[0]!.hp < r.ps[0]!.max * 0.45 ? 4 : -2) : x.prize === 'gem' ? 1.5 : 0.5) + rng.next() * 1.5 })).sort((a, b) => b.w - a.w)[0]; goOn(r, o?.i ?? 0); if (r.state === 'won') return { zone: RUN_ZONES, step: 0, won: true, time: r.time, kills: r.kills, line: lines.join('+'), hurt, tp: 0, by: '', hid: r.hid ?? 0 };
  }
  return { zone: r.zone, step: r.step, won: false, time: r.time, kills: r.kills, line: lines.join('+'), hurt, tp: 0, by: 'stuck', hid: r.hid ?? 0 };
}
void cdOf; void movePool; void peaceful;
