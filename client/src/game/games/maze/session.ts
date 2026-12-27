// 시공의 미궁: the room being played and the run it belongs to, joined. What the screen (alone) or the host (two players) steps: it lays out rewards, wares and doors to walk up to,
// takes what the players choose and leads on. No drawing here.
import { newHero, World, type Input, type MEvent } from './engine';
import { answer, buildOf, buy, choose, clearRoom, deeper, drink, EVENTS, goOn, meet, noteRoom, optsOf, peaceful, reroll, roomPay, skip, sneak, zoneOf, type Moved, type Run } from './run';
import { loadFinals } from './final';
import type { Meta } from '../../types';

export type Ask = { k: 'choose'; n: number; slot?: number } | { k: 'skip' } | { k: 'reroll' } | { k: 'buy'; n: number } | { k: 'answer'; n: number; /** which of the room's two events */ e?: number } | /** on into the 끝없는 미궁 (the first player's call) */ { k: 'deeper' } | { k: 'drink' } | { k: 'close' };
export type SEvent = { k: 'cleared'; pay: number; kills: number } | { k: 'moved'; m: Moved } | { k: 'lost' } | { k: 'said'; i: number; text: string } | { k: 'open'; i: number; id: string } | { k: 'wait'; i: number };
export class Session {
  g!: World; ev: SEvent[] = []; private endT = 0; private told = false; roomNo = 0;
  constructor(public r: Run) { void loadFinals(); /* the 최종 보스's scripts: fetched while the run goes on */ this.enter(); }
  /** The room as the run has it: begun again, or already won (a reload while choosing). */
  enter() {
    const r = this.r; if (this.left?.size) { r.ps = r.ps.filter((_, i) => !this.left.has(i)); this.left.clear(); } if (peaceful(r) && !r.cleared) clearRoom(r); const o = optsOf(r); if (r.cleared) { o.waves = []; delete o.trial; delete o.devs; }
    this.g = new World(r.room, r.ps.map((p, i) => newHero(i, buildOf(r, i), p.hp, p.max)), o); this.endT = 0; this.told = false; this.roomNo++; if (r.cleared) { this.told = true; this.lay(); }
  }
  /** The 최종 보스's room: nothing is laid out behind it, the run is won. */
  get last() { return this.r.gate.kind === 'final'; }
  /** Rewards, wares and doors, where they can be walked up to. */
  lay() {
    const r = this.r, g = this.g, S: World['spots'] = g.spots.filter(s => s.k === 'dev'), at = (dx: number) => g.middle(dx); if (this.last) { g.spots = S; return; }
    if (r.gate.kind === 'rest') { const [x, y] = at(0); S.push({ id: 'spring', k: 'spring', x, y, r: 40, on: true }); }
    if (r.ev) { const [x, y] = at(r.ev2 ? -52 : 0); S.push({ id: 'event', k: 'event', x, y, r: 34, on: true, tag: r.ev }); } if (r.ev2) { const [x, y] = at(52); S.push({ id: 'event2', k: 'event', x, y, r: 34, on: true, tag: r.ev2 }); }
    r.shop.forEach((w, i) => { const n = r.shop.length, [x, y] = at((i - (n - 1) / 2) * 44); S.push({ id: `shop${i}`, k: 'ware', x, y: y + (r.gate.kind === 'rest' ? 50 : 0), r: 22, on: !w.by?.every(Boolean) }); });
    if (r.ps.some(p => !p.ready)) { const [x, y] = at(0); S.push({ id: 'prize', k: 'prize', x, y, r: 38, on: true }); }
    const open = r.ps.every(p => p.ready) || peaceful(r), n = r.gates.length, D = g.room.doors, use = n === 1 ? [1] : n === 2 ? [0, 2] : [0, 1, 2]; r.gates.forEach((_, i) => { const [x, y] = D[use[i]!]!; S.push({ id: `door${i}`, k: 'door', x, y, r: 34, on: open, tag: String(i) }); });
    if (r.sec && open) { const [x, y] = g.nook(r.seed + 9); S.push({ id: 'secret', k: 'secret', x, y, r: 26, on: true }); }
    g.spots = S;
  }
  /** What happened to the heroes in the room goes back into the run, and the other way round after a choice. */
  private take() { this.r.ps.forEach((p, i) => { const h = this.g.heroes[i]!; p.hp = Math.max(1, Math.min(p.max, Math.round(h.hp))); p.items = [...h.b.items]; }); }
  private give() { this.r.ps.forEach((p, i) => { const h = this.g.heroes[i]!; h.max = p.max; h.hp = p.hp; const b = buildOf(this.r, i); if (JSON.stringify(b) !== JSON.stringify(h.b)) h.b = b; }); }
  step(inp: Input[], dt = 1 / 60): MEvent[] {
    const g = this.g, r = this.r; g.step(inp); if (r.state !== 'room') return g.ev; if (!r.cleared) r.time += dt; if (g.coins) { r.coins += g.coins; g.coins = 0; }
    for (const e of g.ev) {
      if (e.k === 'clear') this.endT = g.t + (r.gate.kind === 'final' ? 2.6 : r.gate.kind === 'boss' ? 1.8 : 0.7);
      else if (e.k === 'lose') { r.state = 'lost'; r.kills += g.kills; this.ev.push({ k: 'lost' }); }
      else if (e.k === 'use') this.use(e.i, e.id);
      else if (e.k === 'kill' && g.o.defs[e.sp] && !r.room.startsWith('final:')) meet(r, (e.boss ? 'b:' : 'f:') + e.sp);
    }
    if (this.endT && g.t >= this.endT && !this.told) {
      this.told = true; this.endT = 0; for (const h of g.heroes) if (h.down > 0) { h.down = 0; h.hp = Math.round(h.max * 0.3); h.inv = 1; } g.phase = 'open'; this.take(); r.kills += g.kills; r.ps.forEach((p, i) => { p.took = Math.round((p.took ?? 0) + (g.heroes[i]?.took ?? 0)); }); const T = g.trial, notes: string[] = []; if (T) { r.gate.won = !!T.ok; if (T.ok) r.coins += 30 + r.zone * 15; notes.push(T.ok ? `도전 성공! 보상이 한 단계 좋아지고 코인 ${30 + r.zone * 15}개를 얻었다.` : '도전은 이루지 못했다. 보상은 그대로다.'); } const pay = roomPay(r); r.paid += pay; clearRoom(r); if (r.sec) notes.push('어디선가 바람이 새어 든다… 벽 어딘가에 틈이 있는 것 같다.'); for (const i of this.left) { r.ps[i]!.offers = []; r.ps[i]!.ready = true; } if (this.last) for (const p of r.ps) { p.offers = []; p.ready = true; }
      this.ev.push({ k: 'cleared', pay, kills: g.kills }); if (notes.length) r.ps.forEach((_, i) => this.ev.push({ k: 'said', i, text: notes.join(' ') })); this.lay(); if (this.last) { const m = goOn(r, 0); if (m) this.ev.push({ k: 'moved', m }); }
    }
    return g.ev;
  }
  useBy(i: number, id: string) { const s = this.g.spots.find(q => q.id === id), h = this.g.heroes[i]; if (s?.on && h && Math.hypot(h.x - s.x, h.y - s.y) < s.r + 30) this.use(i, id); }
  private use(i: number, id: string) {
    const r = this.r; if (id.startsWith('door')) { this.go(Number(id.slice(4))); return; }
    if (id === 'secret') { this.take(); if (sneak(r)) { this.ev.push({ k: 'moved', m: { secret: true } }); this.enter(); } return; }
    if (id === 'prize' && r.ps[i]!.ready) { this.ev.push({ k: 'wait', i }); return; }
    if (id === 'spring') { this.ask(i, { k: 'drink' }); return; } if (id.startsWith('shop')) { this.ev.push({ k: 'open', i, id }); return; }
    this.ev.push({ k: 'open', i, id });
  }
  /** Through a door: both go together. */
  go(k: number) { const r = this.r; if (!r.cleared) return; this.take(); const m = goOn(r, k); if (!m) return; this.ev.push({ k: 'moved', m }); if (r.state === 'room') this.enter(); }
  ask(i: number, a: Ask): boolean {
    const r = this.r; if (a.k === 'deeper') { if (i !== 0 || !deeper(r)) return false; this.ev.push({ k: 'moved', m: { zone: r.zone, endless: 1 } }); this.enter(); return true; }
    if (r.state !== 'room' || !r.cleared || !r.ps[i]) return false; this.take(); let s: string | null = null, ok = true;
    if (a.k === 'choose') s = choose(r, i, a.n, a.slot); else if (a.k === 'skip') { skip(r, i); s = '코인 15개를 챙겼다.'; } else if (a.k === 'reroll') { ok = reroll(r, i); } else if (a.k === 'buy') s = buy(r, i, a.n); else if (a.k === 'answer') s = r.ev && EVENTS[r.ev] ? answer(r, i, a.n, a.e ? 1 : 0) : null; else if (a.k === 'drink') s = drink(r, i) ?? (r.ps[i]!.ev ? '샘물은 이미 마셨다.' : null);
    if (a.k !== 'reroll' && a.k !== 'close') ok = !!s; if (s) this.ev.push({ k: 'said', i, text: s }); this.give(); const keep = this.g.spots; this.lay(); void keep; return ok;
  }
  /** A player is gone for good: nothing waits for it any more, and it is out of the run from the next room on. */
  leave(i: number) { const p = this.r.ps[i]; if (!p) return; p.offers = []; p.ready = true; this.left.add(i); if (this.r.cleared) this.lay(); }
  private left = new Set<number>();
  /** What the screen has to tell or save since it last asked. */
  drain() { const l = this.ev; this.ev = []; return l; }
  get zone() { return zoneOf(this.r); }
}
export const noteCleared = (meta: Meta, r: Run, i: number, kills: number) => noteRoom(meta, r, i, kills);
