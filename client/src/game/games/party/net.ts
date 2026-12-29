// 포켓몬 파티: one minigame on several devices. The host's copy counts: it takes one input a tick from every player (a little buffer against uneven lines), lets the computer players play and sends its whole state
// SNAPS times a second with what it last used of each player. Everybody else runs the same rules on its own copy: from the last state on, its own inputs the host hasn't used yet once more, the others going on as they
// last did. So one's own Pokemon answers at once and the rest is as fresh as the line allows. Pure: messages go in and out through `send` / `hear` (tests/party.test.ts joins several directly).
import { HZ, NONE, newMini, packIn, quant, readIn, stepMini, type Base, type Input, type Level, type Mem, type MiniDef, type Setup } from './core';

export type SeatBy = { by: 'me' } | { by: 'net' } | { by: 'bot'; lv: Level };
export interface SnapMsg { k: 's'; /** which minigame of the match */ id: number; s: string; /** the last input used, seat by seat */ ack: number[]; i: number[][] }
export interface InMsg { k: 'i'; id: number; /** the number of the first one */ q: number; l: number[][] }
const SNAPS = 15, WAIT = 3, MOST = 14, tidy = (_: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v);
export interface Drive<S extends Base = Base> { d: MiniDef<S>; s: S; me: number; /** one tick with this device's hand */ tick: (i: Input) => void; /** how long nothing was heard (guest), s */ quiet: number }

export class MiniHost<S extends Base = Base> implements Drive<S> {
  s: S; quiet = 0; private buf: { q: number; i: Input }[][]; private last: Input[]; private ack: number[]; private mem: Mem[]; private open: boolean[]; private k = 0;
  constructor(public d: MiniDef<S>, from: Setup | S, public seats: SeatBy[], public me: number, private id = 0, private send?: (m: SnapMsg) => void) {
    this.s = 'g' in from ? from : newMini(d, from); const n = this.s.g.length;
    this.buf = Array.from({ length: n }, () => []); this.last = Array(n).fill(NONE); this.ack = Array(n).fill(-1); this.open = Array(n).fill(false); this.mem = Array.from({ length: n }, (_, i) => ({ r: (this.s.r ^ (i * 7919 + 13)) >>> 0 || 1 }));
  }
  hear(seat: number, m: InMsg) { const b = this.buf[seat]; if (m.id !== this.id || !b || !Array.isArray(m.l) || !Number.isInteger(m.q)) return; m.l.slice(0, 30).forEach((l, j) => { const q = m.q + j; if (q > (b.at(-1)?.q ?? this.ack[seat]!)) b.push({ q, i: readIn(l) }); }); if (b.length > 60) b.splice(0, b.length - 60); }
  /** what a bot does in this seat's place right now */
  bot(seat: number, lv: Level): Input { return this.s.n > 0 && !this.s.end ? quant(this.d.bot(this.s, seat, lv, this.mem[seat]!)) : NONE; }
  tick(i: Input) {
    const now = this.s.g.map((_, k): Input => { const by = this.seats[k] ?? { by: 'bot', lv: 1 as Level };
      if (by.by === 'me') return quant(i); if (by.by === 'bot') return this.bot(k, by.lv);
      const b = this.buf[k]!; if (!this.open[k]) { if (b.length < WAIT) return this.last[k]!; this.open[k] = true; }
      while (b.length > MOST) this.ack[k] = b.shift()!.q; const v = b.shift(); if (!v) { this.open[k] = false; return this.last[k]!; } this.ack[k] = v.q; return v.i; });
    this.last = now; stepMini(this.d, this.s, now);
    if (this.send && ++this.k % (HZ / SNAPS) === 0) this.send({ k: 's', id: this.id, s: JSON.stringify(this.s, tidy), ack: this.ack, i: now.map(packIn) });
  }
}

export class MiniGuest<S extends Base = Base> implements Drive<S> {
  s: S; quiet = 0; private mine: { q: number; i: Input }[] = []; private q = 0; private out: number[][] = []; private others: Input[]; private at = -Infinity;
  /** where each Pokemon was drawn against where the host says it is: worn off over a moment (px) */ off: { x: number; y: number; z: number }[];
  constructor(public d: MiniDef<S>, o: Setup, public me: number, private id: number, private send: (m: InMsg) => void) { this.s = newMini(d, o); this.others = this.s.g.map(() => NONE); this.off = this.s.g.map(() => ({ x: 0, y: 0, z: 0 })); }
  hear(m: SnapMsg) {
    if (m.id !== this.id || typeof m.s !== 'string') return; let n: S; try { n = JSON.parse(m.s) as S; } catch { return; } if (!Array.isArray(n.g) || n.g.length !== this.s.g.length || n.n <= this.at) return;
    this.at = n.n; this.quiet = 0; const was = this.s; this.others = m.i.map(readIn); this.mine = this.mine.filter(q => q.q > (m.ack[this.me] ?? -1)); if (this.mine.length > 40) this.mine.splice(0, this.mine.length - 40);
    for (const q of this.mine) stepMini(this.d, n, n.g.map((_, k) => (k === this.me ? q.i : this.others[k]!)));
    n.g.forEach((g, k) => { const w = was.g[k]!, o = this.off[k]!, dx = w.x + o.x - g.x, dy = w.y + o.y - g.y, dz = w.z + o.z - g.z, far = Math.hypot(dx, dy) > 70 || n.n < was.n - 60; this.off[k] = far ? { x: 0, y: 0, z: 0 } : { x: dx, y: dy, z: dz }; }); this.s = n;
  }
  tick(i: Input) {
    this.quiet += 1 / HZ; for (const o of this.off) { o.x *= 0.84; o.y *= 0.84; o.z *= 0.8; } const v = quant(i); if (this.me >= 0) { /* (a watcher has no hand) */ this.mine.push({ q: this.q, i: v }); this.out.push(packIn(v)); this.q++; }
    if (this.out.length >= 2) { this.send({ k: 'i', id: this.id, q: this.q - this.out.length, l: this.out }); this.out = []; }
    if (this.quiet > 1.2) return; // the line is dead: nobody walks on by himself for long
    stepMini(this.d, this.s, this.s.g.map((_, k) => (k === this.me ? v : this.others[k]!)));
  }
}
