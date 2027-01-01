// A player for the tests and the balance report: it sees an attack `react` seconds after it is announced, looks a moment ahead along each way it could walk and rolls when
// nothing else is left. Never used by the game itself.
import { covers, hyp, lit, RUN, ROLL_V, BODY, TRAINER_HP, type Fight, type Haz, type Input } from './engine';

export interface BotSkill { react: number; slip: number }   // slip = how often it doesn't bother to look
export const CAREFUL: BotSkill = { react: 0.2, slip: 0.04 }, CASUAL: BotSkill = { react: 0.38, slip: 0.22 };
/** The attack's shape `dt` seconds on: only what `covers` asks for (made thousands of times a fight, a whole copy each time was a fifth of a bot's time). */
const ahead = (h: Haz, dt: number): Haz => { const t = h.t + dt, on = h.k === 'shot' ? Math.max(0, t - Math.max(h.t, h.tell)) : 0; return { k: h.k, x: on ? h.x + h.vx! * on : h.x, y: on ? h.y + h.vy! * on : h.y, t, tell: h.tell, live: h.live, r: h.r, r0: h.r0, rv: h.rv, w: h.w, a: h.a, half: h.half, len: h.len, spin: h.spin, gaps: h.gaps, safe: h.safe } as Haz; };

export function botInput(g: Fight, s: BotSkill, rnd: () => number, mem: { mx: number; my: number; until: number }): Input {
  const h = g.hero, out: Input = { mx: mem.mx, my: mem.my };
  const m = g.mon; if (!m.order) { const k = m.moves.findIndex((x, i) => m.cds[i]! <= 0 && !x.none && (x.bp > 0 ? g.effOf(x, m) >= 1 || !m.moves.some(y => y.bp && g.effOf(y, m) >= 1) : x.self && !m.buffT || x.heal && m.hp < 0.5)); if (k >= 0) out.order = k; }
  if (g.gauge >= 100) out.mega = true;
  if (g.heals > 0 && h.hp <= TRAINER_HP - 45) out.heal = true;
  if (m.hp < 0.3) { const o = g.team.findIndex((a, i) => i !== g.act && a.hp > 0.5); if (o >= 0) out.swap = o; }
  if (g.t < mem.until) return out;
  mem.until = g.t + 0.08; if (rnd() < s.slip) { mem.until = g.t + 0.35; return out; }
  const seen = g.haz.filter(z => (z.t > s.react || z.k === 'shot' && lit(z) && z.t > s.react * 0.6) && (z.dmg > 0 || z.slow || z.warn)).map(z => z.warn ? { ...z, dmg: z.warn.dmg, live: z.warn.live } : z);
  const wd = g.wind && g.t < g.wind.until ? g.wind : null;
  // what is alight at each moment ahead, worked out once for every way it could go
  const when = Array.from({ length: 23 }, (_, i) => { const l: [Haz, Haz][] = []; if (i) for (const z of seen) { const t = z.t + i * 0.045; if (t < z.tell || t >= z.tell + z.live) continue; const q = ahead(z, i * 0.045); if (q.r !== undefined && !z.pull && (q.k === 'circle' || q.k === 'shot' || q.k === 'cone') && hyp(q.x - h.x, q.y - h.y) > q.r + BODY * 2 + 8 + (ROLL_V + RUN) * i * 0.045 + (wd ? hyp(wd.x, wd.y) : 0)) continue; /* it could not get there in that time whatever it does */ l.push([z, q]); } return l; });
  // `cap` = no need to go on once it is worse than this
  const danger = (vx: number, vy: number, roll: boolean, cap: number) => {
    let c = 0; const ra = roll ? Math.atan2(vy, vx) : 0, rx = roll ? Math.cos(ra) : 0, ry = roll ? Math.sin(ra) : 0;
    for (let i = 1; i <= 22; i++) {
      if (!when[i]!.length) continue; if (c >= cap) return c;
      const t = i * 0.045, r = roll ? Math.min(t, 0.4) : 0, safe = roll && t < 0.32, [x, y] = g.clip(h.x + (roll ? rx * ROLL_V * 0.75 * r + vx * RUN * (t - r) : vx * RUN * t) + (wd ? wd.x * t : 0), h.y + (roll ? ry * ROLL_V * 0.75 * r + vy * RUN * (t - r) : vy * RUN * t) + (wd ? wd.y * t : 0));
      if (safe) continue;
      for (const [z, q] of when[i]!) { if (covers(q, x, y, BODY + 3)) c += (z.dmg + 4) * (1.3 - t) * 0.65; if (z.pull && hyp(x - z.x, y - z.y) < z.pullR! * 0.7) c += 3; }
    }
    return c;
  };
  let best = { v: Infinity, x: 0, y: 0 };
  const bx = g.boss.x - h.x, by = g.boss.y - h.y;
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2, x = i === 16 ? 0 : Math.cos(a), y = i === 16 ? 0 : Math.sin(a);
    let v = danger(x, y, false, best.v + 0.5) + (hyp((h.x + x * 50) / g.def.rx, (h.y + y * 50) / g.def.ry) > 0.85 ? 1.5 : 0) + (i === 16 ? 0 : 0.2);
    const nd = hyp(bx - x * 50, by - y * 50); v += Math.abs(nd - 130) * 0.008; if (x === mem.mx && y === mem.my) v -= 0.5;
    // a place to stand when the whole ground goes
    for (const z of seen) if (z.k === 'field' && z.t < z.tell) { const s0 = [...z.safe!].sort((p, q) => hyp(p.x - h.x, p.y - h.y) - hyp(q.x - h.x, q.y - h.y))[0]!; const now = hyp(s0.x - h.x, s0.y - h.y); if (now > s0.r * 0.6) v += 4 * (hyp(s0.x - h.x - x * 20, s0.y - h.y - y * 20) / now); }
    for (const z of seen) if (z.k === 'wall' && z.t < z.tell + z.live) { const ca = Math.cos(z.a!), sa = Math.sin(z.a!), p = -h.x * sa + h.y * ca, gp = [...z.gaps!].sort((q, r) => Math.abs(q.p - p) - Math.abs(r.p - p))[0]!; const u = h.x * ca + h.y * sa - ((z.r0 ?? 0) + z.rv! * Math.max(0, z.t - z.tell)); if (u > -20 && Math.abs(gp.p - p) > gp.w * 0.5) v += 3 * Math.abs(gp.p - p - (-x * sa + y * ca) * 30) / 40; }
    if (v < best.v) best = { v, x, y };
  }
  mem.mx = best.x; mem.my = best.y; out.mx = best.x; out.my = best.y;
  if (best.v > 9 && h.rcd <= 0 && h.roll <= 0) {
    let r = { v: best.v * 0.8, x: 0, y: 0, ok: false };
    // rolling pays only when the blow is about to land
    const soon = seen.some(z => { for (const t of [0.03, 0.06, 0.09, 0.12, 0.16]) { const q = ahead(z, t); if (q.t >= q.tell && q.t < q.tell + q.live && covers(q, h.x + best.x * RUN * t, h.y + best.y * RUN * t, BODY)) return true; } return false; });
    if (soon) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, v = danger(Math.cos(a), Math.sin(a), true, r.v); if (v < r.v) r = { v, x: Math.cos(a), y: Math.sin(a), ok: true }; }
    if (r.ok) { out.roll = true; out.mx = r.x; out.my = r.y; }
  }
  return out;
}
/** Plays a whole fight; `max` seconds at most. */
export function botFight(g: Fight, s: BotSkill, rnd: () => number, max = 600, each?: (g: Fight) => void) { const mem = { mx: 0, my: 0, until: 0 }; while (!g.over && g.t < max) { g.step(botInput(g, s, rnd, mem)); each?.(g); } return g; }
