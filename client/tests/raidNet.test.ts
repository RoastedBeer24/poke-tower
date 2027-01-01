// 레이드 online (game/raid/net.ts): several devices joined by a slow wire, one fight.
import { describe, expect, it } from 'vitest';
import { Raid, RAID_TUNE } from '../src/game/raid/fight';
import { Net, type RaidMsg } from '../src/game/raid/net';
import { fillSeats, botTeam, botMem, MATE, mateInput } from '../src/game/raid/bots';
import { raidBoss } from '../src/game/raid/bosses';
import { wildMon } from '../src/game/catch';
import { Rng } from '../src/game/rng';
import { DT, type Input, type LEvent } from '../src/game/legend/engine';

for (const sp of ['dragonite', 'garchomp']) RAID_TUNE[sp] = [11, 2.4];   // about as long as a real one
class Wire {
  t = 0; q: { at: number; to: string; m: string }[] = []; net = new Map<string, Net>(); here: string[] = []; asleep = new Set<string>(); evs = new Map<string, LEvent[]>(); bytes = 0; msgs = 0; play = new Map<string, (n: Net) => Input>(); r = new Rng(5);
  constructor(public sp: string, public who: string[], public lag = 70, public seed = 11) { }
  raid() { const people = this.who.filter(Boolean).map((u, i) => ({ name: u, look: 'm' as const, bot: false, team: botTeam(new Rng(100 + i), this.sp, new Set()) })); return new Raid(raidBoss(this.sp), fillSeats(people, this.sp, this.seed), wildMon(`raid${this.seed}`, this.sp, false), this.seed, false); }
  join(u: string, joining = false) {
    this.here = [...new Set([...this.here, u])]; const mem = botMem(this.who.indexOf(u)); let s = 3 + this.who.indexOf(u); const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    const n = new Net(this.raid(), this.who.indexOf(u), this.who, (m, to) => { const j = JSON.stringify(m); this.msgs++; for (const o of this.here) if (o !== u && (!to || to === o)) { this.bytes += j.length; this.q.push({ at: this.t + this.lag + this.r.next() * 30, to: o, m: j }); } }, () => this.here, () => this.t, joining);
    this.net.set(u, n); this.evs.set(u, []); this.play.set(u, q => mateInput(q.g, q.me, MATE, rnd, mem)); return n;
  }
  leave(u: string) { this.here = this.here.filter(o => o !== u); this.net.delete(u); this.q = this.q.filter(m => m.to !== u); }
  go(sec: number, each?: () => void) {
    for (let i = 0; i < sec * 60; i++) {
      this.t += 1000 / 60; const due = this.q.filter(m => m.at <= this.t); this.q = this.q.filter(m => m.at > this.t); due.sort((a, b) => a.at - b.at); for (const m of due) this.net.get(m.to)?.hear(JSON.parse(m.m) as RaidMsg);
      for (const [u, n] of this.net) if (!this.asleep.has(u)) for (const l of n.run(DT, () => this.play.get(u)!(n))) this.evs.get(u)!.push(...l);
      each?.(); if ([...this.net.values()].every(n => n.g.over)) return;
    }
  }
  bosses() { return [...this.net.entries()].filter(([, n]) => n.boss).map(([u]) => u); }
}
const same = (w: Wire) => { const l = [...w.net.values()], b = l.find(n => n.boss)!; for (const n of l) { if (![2 / 3, 1 / 3].some(k => Math.abs(b.g.boss.hp - k) < 0.02)) expect(n.g.boss.phase).toBe(b.g.boss.phase) /* (the very moment it changes is told a breath later) */; expect(Math.abs(n.g.boss.hp - b.g.boss.hp)).toBeLessThan(0.04); expect(Math.hypot(n.g.boss.x - b.g.boss.x, n.g.boss.y - b.g.boss.y)).toBeLessThan(110); } };

describe('레이드 online', () => {
  it.runIf(process.env.CMP)('as long as alone', async () => { const { botRaid } = await import('../src/game/raid/bots'); for (const sp of ['dragonite', 'garchomp']) for (let k = 0; k < 4; k++) { const w = new Wire(sp, ['a', 'b', 'c', ''], 70, 20 + k), g = w.raid(), r = new Rng(k); botRaid(g, [MATE, MATE, MATE, MATE], () => r.next()); for (const u of ['a', 'b', 'c']) w.join(u); w.go(520); const n = w.net.get('a')!.g; console.log(sp, 'alone', g.over, g.t.toFixed(0), g.crew.map(c => c.downs + '/' + c.hits).join(' '), '| online', n.over, n.t.toFixed(0), n.crew.map(c => c.downs + '/' + c.hits).join(' ')); } }, 90000);
  it('three trainers and a bot fight one boss, and all see the same end', () => {
    const w = new Wire('dragonite', ['a', 'b', 'c', '']); for (const u of ['a', 'b', 'c']) w.join(u); let off = 0, n = 0;
    w.go(520, () => { const [a, b] = [w.net.get('a')!, w.net.get('b')!]; if (a.g.over || b.waiting) return; n++; off += Math.hypot(a.g.crew[1]!.hero.x - b.g.crew[1]!.hero.x, a.g.crew[1]!.hero.y - b.g.crew[1]!.hero.y); if (n % 600 === 0) same(w); });
    const l = [...w.net.values()]; expect(l.every(x => x.g.over && x.g.over === l[0]!.g.over)).toBe(true); expect(w.bosses()).toEqual(['a']); expect(off / n).toBeLessThan(16);
    for (const x of l) { const d = x.g.crew.map(c => c.dealt); d.forEach((v, i) => expect(v).toBeCloseTo(l[0]!.g.crew[i]!.dealt, 2)); expect(d.every(v => v > 0.01), d.join()).toBe(true); expect(x.g.crew.map(c => c.downs)).toEqual(l[0]!.g.crew.map(c => c.downs)); }
    // every device was told of everybody's hits, falls and cheers
    for (const [u, e] of w.evs) { for (let k = 0; k < 4; k++) expect(e.some(q => q.k === 'hit' && q.w === k), `${u} sees the hits of ${k}`).toBe(true); expect(e.filter(q => q.k === 'shell' && q.on).length).toBe(l[0]!.g.shells); expect(e.some(q => q.k === 'cheer')).toBe(true); expect(e.some(q => q.k === 'live')).toBe(true); }
    console.log('bytes a second a device', Math.round(w.bytes / 3 / (w.t / 1000)), 'over', l[0]!.g.over, l[0]!.g.t.toFixed(0), 'off', (off / n).toFixed(1));
  }, 60000);
  it('a healing cheer reaches the Pokemon on every device, and one who lost all three is back in the fight everywhere', () => {
    const w = new Wire('garchomp', ['a', 'b', '', '']), a = w.join('a'), b = w.join('b'); for (const u of ['a', 'b']) w.play.set(u, () => ({ mx: 0, my: 0 })); w.go(8); const hold = () => { a.g.boss.rest = 99; a.g.haz = []; b.g.haz = []; }; hold();
    const mine = b.g.crew[1]!; for (const q of mine.team) q.hp = 0; b.g.w = 1; (b.g as unknown as { faint: (q: unknown) => void }).faint(b.g.mon); w.go(1, hold); expect(a.g.crew[1]!.out).toBe(true); expect(a.g.crew[1]!.wait).toBeGreaterThan(15);
    const own = a.g.crew[0]!; own.team[own.act]!.hp = 0.4; own.charge = 1; let said = false; w.play.set('a', () => { const c = said ? undefined : 2; said = true; return { mx: 0, my: 0, ...(c ? { cheer: c } : {}) }; }); w.go(1, hold);
    expect(own.team[own.act]!.hp).toBeCloseTo(0.65, 2); expect(mine.wait).toBeLessThan(11.5); expect(Math.abs(a.g.crew[1]!.wait - mine.wait)).toBeLessThan(0.5);
    w.go(11, hold); for (const g of [a.g, b.g]) { const c = g.crew[1]!; expect(c.out).toBe(false); expect(c.team[c.act]!.hp).toBeCloseTo(0.5, 1); expect(c.backs).toBe(1); } expect(w.evs.get('a')!.some(e => e.k === 'back' && e.w === 1)).toBe(true); expect(w.evs.get('b')!.some(e => e.k === 'back' && e.w === 1)).toBe(true);
  }, 30000);
  it('somebody who reloads comes back to their own place; meanwhile a bot plays it', () => {
    const w = new Wire('garchomp', ['a', 'b', '', '']); w.join('a'); w.join('b'); w.go(20); const calls = w.net.get('b')!.g.crew[1]!.calls; w.leave('b'); w.go(6); const a = w.net.get('a')!; expect(a.own[1]).toBe(''); expect(a.g.crew[1]!.bot).toBe(true); expect(a.g.crew[1]!.far).toBe(false); expect(a.alone).toBe(true);
    const b = w.join('b', true); w.go(1.5); expect(a.own[1]).toBe('b'); expect(a.g.crew[1]!.far).toBe(true); expect(b.waiting).toBe(false); expect(b.g.crew[1]!.far).toBe(false); expect(b.g.crew[1]!.calls).toBeGreaterThanOrEqual(calls); expect(b.g.crew[1]!.hero.hp).toBeCloseTo(a.g.crew[1]!.hero.hp, -2); same(w);
  }, 30000);
  it('when the one who runs it goes, the next goes on; a tab that slept steps back', () => {
    const w = new Wire('garchomp', ['a', 'b', 'c', '']); for (const u of ['a', 'b', 'c']) w.join(u); w.go(25); const hp = w.net.get('b')!.g.boss.hp; w.asleep.add('a'); w.net.get('a')!.sleep(); w.go(1); expect(w.net.get('b')!.boss).toBe(true); expect(w.net.get('c')!.boss).toBe(false); expect(w.net.get('b')!.g.boss.hp).toBeCloseTo(hp, 1);
    w.go(7); expect(w.net.get('b')!.own[0]).toBe(''); w.asleep.delete('a'); w.go(2); expect(w.bosses()).toEqual(['b']); expect(w.net.get('b')!.own[0]).toBe('a'); expect(w.net.get('a')!.g.crew[0]!.far).toBe(false); same(w);
    w.leave('b'); w.go(3); expect(w.bosses()).toEqual(['a']); w.go(4); same(w); w.leave('a'); w.go(5); expect(w.bosses()).toEqual(['c']); expect(w.net.get('c')!.alone).toBe(true); w.go(600); expect(w.net.get('c')!.g.over).toBeTruthy();
  }, 60000);
  // bosses that set things up, make copies of themselves, dive, turn their beams or change the ground
  it.each(['mewtwo', 'kyogre', 'rayquaza', 'zoroark', 'aegislash', 'ditto', 'unown', 'smeargle', 'calyrexshadow', 'terapagos', 'charizardmegax', 'laprasgmax'])('%s: both devices go through it alike', sp => {
    RAID_TUNE[sp] = [9, 1.6]; const w = new Wire(sp, ['a', 'b', '', ''], 90, 31); w.join('a'); w.join('b'); let k = 0; w.go(500, () => { if (++k % 900 === 0 && !w.net.get('a')!.g.over) same(w); }); const [a, b] = [...w.net.values()].map(n => n.g); expect(a!.over).toBeTruthy(); expect(b!.over).toBe(a!.over); expect(a!.t).toBeGreaterThan(20);
  }, 60000);
});
