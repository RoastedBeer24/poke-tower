// 오토배틀 · 협동: the pure rules (game/games/auto/coop.ts) and the room (ui/multi/auto.ts) between two devices over a made-up wire: a whole short
// game, a player leaving, a reload, the time running out, both on one cell, what is paid.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Meta } from '../src/game/types';
import * as C from '../src/game/games/auto';
import { playDuo } from '../src/game/games/auto/bot';
import { compactSave } from '../src/game/saveSize';
import { HOWTO } from '../src/game/games/howto';
import { Rng } from '../src/game/rng';

const HERE = ['a', 'b'];
const step = (s: C.DuoState, from: string, d: Record<string, unknown> & { t: string }, now = 0) => C.duoStep(s, 'a', from, d, HERE, now, () => 0.4);
const lobby = (top = 1) => step(step(C.freshDuo('a', '가'), 'a', { t: 'ad-hello', name: '가', top })!, 'b', { t: 'ad-hello', name: '나', top: 1 })!;
const begin = (quick = true) => { let s = step(step(lobby(), 'a', { t: 'ad-set', quick })!, 'a', { t: 'ad-start' })!; const gs = HERE.map(p => C.duoGame(s, p)); HERE.forEach((p, i) => { s = step(s, p, { t: 'ad-plan', m: s.match, id: i ? 'mix' : 'wall' })!; }); HERE.forEach((p, i) => C.syncDuo(gs[i]!, s, p, 0)); return { s, gs }; };
const stand = (g: C.Auto, id: string, n = 0): C.Unit => { const u: C.Unit = { u: g.uid++, id, up: false, n: 1, f: false, x: g.units.length, y: 0, d: 0, items: [] }; g.units.push(u); const spots: [number, number][] = []; for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) if (C.canStand(g.map, id, x, y)) spots.push([x, y]); const [x, y] = spots[n]!; expect(C.place(g, u, x, y, 2)).toBe(true); return u; };

describe('오토배틀 · 협동: rules', () => {
  it('two at most, the host sets the level either has open and starts', () => {
    const s = lobby(3); expect(s.players).toEqual(HERE); expect(step(s, 'c', { t: 'ad-hello', name: '다' })).toBeNull();
    expect(step(s, 'b', { t: 'ad-set', level: 2 })).toBeNull(); expect(step(s, 'a', { t: 'ad-set', level: 3 })!.level).toBe(3); expect(step(s, 'a', { t: 'ad-set', level: 4 })!.level).toBe(1);
    expect(step(s, 'b', { t: 'ad-start' })).toBeNull(); expect(C.duoStep(s, 'a', 'a', { t: 'ad-start' }, ['a'], 0)).toBeNull(); expect(step(s, 'a', { t: 'ad-start' })!.phase).toBe('plan');
    expect(C.validDuo(JSON.parse(JSON.stringify(begin().s)))).toBe(true); expect(C.validDuo({})).toBe(false); expect(C.validDuo(null)).toBe(false);
  });
  it('one run, two shops: the same foes and types, HP the mean of both 작전', () => {
    const { s, gs: [a, b] } = begin(); expect(s.phase).toBe('prep'); expect(a!.types).toEqual(b!.types); expect(a!.foes).toEqual(b!.foes); expect(a!.map).toBe(b!.map); expect(a!.shop).not.toEqual(b!.shop);
    expect(a!.hp).toBe(29); expect(b!.hp).toBe(29); expect(s.team!.hpMax).toBe(29); expect(C.fieldCap(a!)).toBe(C.DUO_FIELD);
  });
  it('both fields wake a 유대 together, each player\'s 작전 is for their own', () => {
    const { s: s0, gs: [a, b] } = begin(); let s = s0; const t = a!.types.find(t => new Set(a!.pool.filter(id => C.typesOf(id).includes(t))).size >= a!.at[t]![0]!)!, ids = a!.pool.filter(id => C.typesOf(id).includes(t)).slice(0, a!.at[t]![0]!);
    ids.forEach((id, i) => stand(i % 2 ? b! : a!, id, i * 3)); expect(C.bondsOf(a!)[t]).toBeUndefined();
    HERE.forEach((p, i) => { s = step(s, p, { t: 'ad-board', m: s.match, board: C.boardOf([a!, b!][i]!, 1) })!; }); C.syncDuo(a!, s, 'a', 1); C.syncDuo(b!, s, 'b', 1);
    expect(C.bondsOf(a!)[t]?.step).toBe(1); expect(C.countsOf(a!)).toEqual(C.countsOf(b!)); expect(C.waveNow(a!)).toEqual(C.waveNow(b!)); expect(C.waveNow(a!).hp).toBeGreaterThan(C.waveNow(C.newAuto(1, s.seed, true)).hp);
    const f = C.duoFight(s); expect(f.units.length).toBe(ids.length); expect(new Set(f.units.map(u => u.key)).size).toBe(ids.length); expect(f.units.filter(u => u.key >= C.DUO_KEY).every(u => u.plan === 'mix')).toBe(true); expect(f.units.filter(u => u.key < C.DUO_KEY).every(u => u.plan === 'wall')).toBe(true);
  });
  it('a cell belongs to whoever stood there first; what could not be is refused', () => {
    const { s: s0, gs: [a, b] } = begin(); const id = a!.pool[0]!; const ua = stand(a!, id, 0), ub = stand(b!, id, 0); expect([ua.x, ua.y]).toEqual([ub.x, ub.y]);
    let s = step(s0, 'a', { t: 'ad-board', m: s0.match, board: C.boardOf(a!, 1) })!; s = step(s, 'b', { t: 'ad-board', m: s.match, board: C.boardOf(b!, 1) })!; expect(s.boards.b!.units).toEqual([]);
    expect(C.syncDuo(b!, s, 'b', 1)).toEqual([ub]); expect(ub.f).toBe(false); expect(C.syncDuo(a!, s, 'a', 1)).toEqual([]); expect(C.place(b!, ub, ua.x, ua.y)).toBe('mate');
    const good = C.boardOf(a!, 2), bad = (f: (b: C.Board) => void) => { const x = structuredClone(good); f(x); return C.cleanBoard(s, x); }; expect(C.cleanBoard(s, good)).toEqual(good);
    const outside = C.LINES.find(l => !a!.pool.includes(l.id))!.id;
    for (const f of [(x: C.Board) => { x.units[0]!.id = 'missingno'; }, (x: C.Board) => { x.units[0]!.id = outside; }, (x: C.Board) => { x.units[0]!.x = 50; }, (x: C.Board) => { x.units.push(structuredClone(x.units[0]!)); }, (x: C.Board) => { x.add = { Fire: 1e9 }; }, (x: C.Board) => { x.heal = 999; }, (x: C.Board) => { x.rules = ['free']; }, (x: C.Board) => { x.units[0]!.items = [{ id: 'nope' }] as never; }, (x: C.Board) => { x.units = Array.from({ length: 6 }, (_, i) => ({ ...x.units[0]!, key: i + 1 })); }]) expect(bad(f)).toBeNull();
    for (const x of [null, 5, 'x', {}, { r: 1 }]) expect(C.cleanBoard(s, x)).toBeNull(); expect(step(s, 'c', { t: 'ad-board', m: s.match, board: good })).toBeNull(); expect(step(s, 'a', { t: 'ad-board', m: 'old', board: good })).toBeNull();
  });
  it('nobody can hold the other up: the clock starts the fight, and less of it is left once one is ready', () => {
    const { s } = begin(); expect(s.until).toBe(C.PREP_S * 1000); expect(C.duoTick(s, HERE, C.PREP_S * 1000 - 1)).toBeNull(); expect(C.duoTick(s, HERE, C.PREP_S * 1000 + 1)!.phase).toBe('fight');
    const r = step(s, 'a', { t: 'ad-ready', m: s.match, on: true }, 1000)!; expect(r.phase).toBe('prep'); expect(r.until).toBe(1000 + C.HURRY_S * 1000); expect(step(r, 'a', { t: 'ad-ready', m: s.match, on: false }, 2000)!.ready).toEqual({});
    const f = step(r, 'b', { t: 'ad-ready', m: s.match, on: true }, 3000)!; expect(f.phase).toBe('fight'); expect(f.after!.round).toBeGreaterThanOrEqual(1); expect(C.duoTick(f, HERE, f.until + 1)!.phase).toMatch(/prep|end/);
    const st = step(step(lobby(), 'a', { t: 'ad-set', quick: true })!, 'a', { t: 'ad-start' })!, late = C.duoTick(st, HERE, C.PLAN_S * 1000 + 1)!; expect(late.phase).toBe('prep'); expect(late.plans).toEqual({ a: 'wall', b: 'wall' });
    const g = C.duoGame(late, 'b'); C.syncDuo(g, late, 'b', 0); expect(g.plan).toBe('wall'); expect(g.picks).toEqual([]);
  });
  it('whoever is left goes on with more places and fewer foes, without a clock, and may be joined again', () => {
    const { s, gs: [a] } = begin(), n = C.waveNow(a!).total, gone = step(s, 'b', { t: 'ad-bye' })!; C.syncDuo(a!, gone, 'a', 0);
    expect(gone.gone).toEqual(['b']); expect(gone.until).toBe(0); expect(C.fieldCap(a!)).toBe(C.DUO_ALONE); expect(C.waveNow(a!).total).toBeLessThanOrEqual(n); expect(step(gone, 'a', { t: 'ad-ready', m: s.match, on: true })!.phase).toBe('fight');
    const back = step(gone, 'b', { t: 'ad-hello', name: '나' })!; expect(back.gone).toEqual([]); expect(back.until).toBeGreaterThan(0); C.syncDuo(a!, back, 'a', 0); expect(C.fieldCap(a!)).toBe(C.DUO_FIELD);
    expect(step(gone, 'c', { t: 'ad-hello', name: '다' })).toBeNull(); // nobody else into a run going on
  });
  it('the bots play it to its end, alone too; the same seed is the same game', () => {
    const x = playDuo(1, 4242, ['careful', 'casual'], true), y = playDuo(1, 4242, ['careful', 'casual'], true); expect(x.s.phase).toBe('end'); expect(x.s.after).toEqual(y.s.after); for (const g of x.gs) { expect(g.over).toBe(true); expect(g.tp).toBe(x.s.after!.tp); expect(g.hp).toBe(x.s.after!.hp); }
    const alone = playDuo(1, 77, ['careful', 'careful'], true, undefined, 3); expect(alone.s.phase).toBe('end'); expect(alone.gs[0]!.over).toBe(true);
  }, 60000);
  it('records are kept apart, open no level, and stay small; TP a round is less than alone', () => {
    const m = {} as Meta, g = playDuo(1, 4242, ['careful', 'careful'], true).gs[0]!; g.won = true; C.noteAuto(m, g); expect(m.auto!.duo).toMatchObject({ plays: 1, clears: { q1: 1 } }); expect(m.auto!.top ?? 0).toBe(0); expect(m.auto!.quick).toBeUndefined();
    const s = { meta: { auto: { duo: { best: { q1: 3, 2: 4, x: 5, q99: 1 } } } } } as never as { meta: Meta }; try { compactSave(s as never); } catch { /* the other parts of a save */ } expect(Object.keys(s.meta.auto!.duo!.best!).sort()).toEqual(['2', 'q1']);
    const one = C.newAuto(1, 5); expect(C.roundPay(g, 3, true)).toBeLessThan(C.roundPay({ ...g, duo: undefined }, 3, true)); expect(C.hiddenNeed(one)).toBeLessThan(C.hiddenNeed({ ...one, duo: g.duo! }));
    expect(HOWTO.auto!.some(x => x.h.includes('협동') && x.lines.join().includes(String(C.HIDDEN_STACKS_DUO)) && x.lines.join().includes(`${C.PREP_S}초`) && x.lines.join().includes(`${C.DUO_FIELD}마리`) && x.lines.join().includes(`${C.DUO_ALONE}마리`))).toBe(true);
  });
});

// ---------------- two devices over a wire ----------------
type H = (m: { from: string; data: Record<string, unknown> }) => void;
class Wire {
  rooms: { id: string; on: Set<H>; members?: (m: string[], h: string | null) => void; status?: (c: boolean) => void }[] = [];
  get ids() { return this.rooms.map(r => r.id); }
  passes = false; first: string | null = null; /** as the server does it: the first one in keeps the room, unless it asked for a handover */
  get host() { if (!this.first || (this.passes && !this.ids.includes(this.first))) this.first = this.ids[0] ?? this.first; return this.first; }
  deliver(from: string, data: Record<string, unknown>, to?: string) { const d = JSON.parse(JSON.stringify(data)); for (const r of [...this.rooms]) if (r.id !== from && (!to || r.id === to)) r.on.forEach(h => h({ from, data: d })); }
  tell() { for (const r of [...this.rooms]) r.members?.([...this.ids], this.host); }
  drop(id: string) { this.rooms = this.rooms.filter(r => r.id !== id); this.tell(); }
}
let wire: Wire; const metas: Record<string, Meta> = {}, box = new Map<string, string>();
async function device(id: string) {
  vi.resetModules(); let cur: unknown = null; const slot = { meta: (metas[id] ??= {} as Meta), character: { name: id } };
  const w = wire; // a device belongs to the room it was made in: one that was dropped says nothing more, and nothing in a later test's room
  vi.doMock('../src/net/room', () => ({
    getRoom: () => cur, leaveRoom: () => { cur = null; w.drop(id); },
    joinRoom: (code: string) => { const me = { id, on: new Set<H>() } as Wire['rooms'][number]; cur = { code, get host() { return w.host; }, get members() { return w.ids; }, send: (d: Record<string, unknown>, to?: string) => { if (w.ids.includes(id) && w.rooms.includes(me)) w.deliver(id, d, to); }, sendSys: (s: string) => { if (s === 'handover') w.passes = true; }, on: (h: H) => { me.on.add(h); return () => me.on.delete(h); }, onStatus: (f: (c: boolean) => void) => { me.status = f; }, onMembers: (f: (m: string[], h: string | null) => void) => { me.members = f; } }; w.rooms.push(me); return cur; },
  }));
  vi.doMock('../src/ui/social', () => ({ setCurrentRoom: () => undefined })); vi.doMock('../src/net/api', () => ({ api: {} }));
  vi.doMock('../src/ui/store', () => ({ currentSlot: () => slot, getState: () => ({}) })); vi.doMock('../src/ui/save', () => ({ updateSlot: (f: (s: typeof slot) => void) => f(slot) }));
  const M = await import('../src/ui/multi/auto'), G = await import('../src/game/games/auto'), B = await import('../src/game/games/auto/bot');
  M.autoRoom.enter('ABCDE', id, id.toUpperCase()); wire.rooms.find(r => r.id === id)!.status?.(true); wire.tell();
  const st = () => M.autoRoom.get().state!, rng = new Rng(id.charCodeAt(0));
  return { ...M, G, st, id,
    plan: (p: string) => { M.autoRoom.send({ t: 'ad-plan', m: st().match, id: p }); },
    prep: () => { B.botPrep(M.hand.current!, 'careful', rng); M.keepHand(); M.sendBoard(); },
    ready: () => M.sendReady(true),
    /** what the screen does once its fight has been looked at */
    seen: () => { const s = st(); if (s.phase === 'fight' && M.hand.current!.round === s.team!.round && !M.hand.current!.over) G.duoNext(M.hand.current!, s.after!); M.keepHand(); M.autoRoom.send({ t: 'ad-seen', m: s.match, r: s.team!.round }); } };
}
type Device = Awaited<ReturnType<typeof device>>;
const table = async () => { const a = await device('a'), b = await device('b'); a.autoRoom.send({ t: 'ad-set', quick: true }); a.autoRoom.send({ t: 'ad-start' }); a.plan('wall'); b.plan('wall'); expect(b.st().phase).toBe('prep'); return { a, b }; };
const round = (l: Device[]) => { for (const d of l) { d.prep(); vi.advanceTimersByTime(200); } for (const d of l) d.ready(); expect(l[0]!.st().phase).toBe('fight'); for (const d of l) d.seen(); vi.advanceTimersByTime(200); };

describe('오토배틀 · 협동: the room', () => {
  beforeEach(() => { vi.useFakeTimers(); wire = new Wire(); box.clear(); for (const k of Object.keys(metas)) delete metas[k]; vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } }); });
  it('a whole 빠른 판: both screens see the same field, HP and end, and each is paid once', async () => {
    const { a, b } = await table();
    for (let n = 0; n < 8 && a.st().phase === 'prep'; n++) {
      round([a, b]); const ga = a.hand.current!, gb = b.hand.current!; expect([ga.round, ga.hp, ga.tp, ga.over]).toEqual([gb.round, gb.hp, gb.tp, gb.over]); expect(ga.stacks).toEqual(gb.stacks);
      expect(a.st().boards.a!.units.length + a.st().boards.b!.units.length).toBeGreaterThan(0); if (!ga.over) expect(gb.duo!.mate.map(u => u.key)).toEqual(a.st().boards.a!.units.map(u => u.key));
    }
    expect(b.st().phase).toBe('end'); for (const d of [a, b]) { const tp = d.payHand(); expect(tp).toBe(d.hand.current!.tp); expect(d.payHand()).toBe(0); expect(metas[d.id]!.tp).toBe(tp); expect(metas[d.id]!.auto!.duo!.plays).toBe(1); }
    a.autoRoom.send({ t: 'ad-start' }); const m = b.st().match; expect(b.st().phase).toBe('plan'); expect(b.hand.m).toBe(m); expect(b.hand.current!.over).toBe(false); expect(b.hand.paid).toBe(0); a.leaveAuto(); b.leaveAuto();
  }, 60000);
  it('a reload in the middle of a 준비 goes on with the same shop, bench and board', async () => {
    const { a, b } = await table(); round([a, b]); b.prep(); vi.advanceTimersByTime(200); const was = JSON.stringify({ u: b.hand.current!.units, s: b.hand.current!.shop, f: b.hand.current!.funds }), r = b.hand.current!.round;
    wire.drop('b'); vi.advanceTimersByTime(3000); const b2 = await device('b'); vi.advanceTimersByTime(200); expect(b2.hand.current).not.toBe(b.hand.current); expect(b2.hand.current!.round).toBe(r); expect(JSON.stringify({ u: b2.hand.current!.units, s: b2.hand.current!.shop, f: b2.hand.current!.funds })).toBe(was);
    expect(a.st().gone).toEqual([]); round([a, b2]); expect(b2.hand.current!.hp).toBe(a.hand.current!.hp);
    // the kept copy lost: made again from what the room knows (the Pokemon on the field, a round's funds)
    const field = a.st().boards.b!.units.map(u => u.id).sort(); wire.drop('b'); box.clear(); const b3 = await device('b'); vi.advanceTimersByTime(200); expect(C.fieldOf(b3.hand.current!).map(u => u.id).sort()).toEqual(field); expect(b3.hand.current!.round).toBe(a.hand.current!.round); round([a, b3]); a.leaveAuto(); b3.leaveAuto();
  }, 60000);
  it('the host gone without a word: the other hosts the same run and goes on alone; the one who left is paid what it had', async () => {
    const { a, b } = await table(); round([a, b]); round([a, b]); const r = b.hand.current!.round, hp = b.hand.current!.hp, earned = a.hand.current!.tp; expect(earned).toBeGreaterThan(0);
    const left = box.get('pt:auto2:a')!; wire.drop('a'); expect(b.autoRoom.get().host).toBe(true); expect(b.st().team!.round).toBe(r); vi.advanceTimersByTime(9000); expect(b.st().gone).toEqual(['a']); expect(b.hand.current!.hp).toBe(hp); expect(b.hand.current!.duo!.alone).toBe(true); expect(b.st().boards.a!.units.length).toBeGreaterThan(0);
    vi.advanceTimersByTime(500000); expect(b.st().phase).toBe('prep'); // no clock for one
    for (let n = 0; n < 8 && b.st().phase === 'prep'; n++) round([b]); expect(b.st().phase).toBe('end'); expect(b.hand.current!.over).toBe(true); b.leaveAuto();
    box.set('pt:auto2:a', left); /* (the page closed there: in this test it still runs) */ const a2 = await device('a'); expect(a2.settleOldDuo('a')).toBe(earned); expect(a2.settleOldDuo('a')).toBe(0); expect(metas.a!.tp).toBe(earned); a2.leaveAuto();
  }, 60000);
  it('the host leaves by 나가기: the other hosts, starts its fights at once and gets to the end', async () => {
    const { a, b } = await table(); round([a, b]); round([a, b]); a.leaveAuto(); expect(metas.a!.tp).toBeGreaterThan(0); vi.advanceTimersByTime(1500); expect(b.autoRoom.get().host).toBe(true); expect(b.st().gone).toEqual(['a']); expect(b.st().phase).toBe('prep');
    for (let n = 0; n < 8 && b.st().phase === 'prep'; n++) round([b]); expect(b.st().phase).toBe('end'); expect(b.payHand()).toBe(b.hand.current!.tp); b.leaveAuto();
  }, 60000);
  it('one who does nothing is not waited for: the clock starts the fight, and the late screen is brought along', async () => {
    const { a, b } = await table(); a.prep(); vi.advanceTimersByTime(200); a.ready(); expect(a.st().phase).toBe('prep'); vi.advanceTimersByTime(C.HURRY_S * 1000 + 1000); expect(a.st().phase).toBe('fight'); a.seen();
    vi.advanceTimersByTime((a.st().res!.secs + C.NOTE_S) * 1000 + 1000); expect(a.st().phase).toBe('prep'); expect(b.hand.current!.round).toBe(2); expect(b.hand.current!.funds).toBeGreaterThan(0); expect(b.hand.current!.hp).toBe(a.hand.current!.hp); a.leaveAuto(); expect(b.st().gone).toEqual(['a']); b.leaveAuto();
  }, 60000);
});
