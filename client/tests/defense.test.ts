// 포켓몬 타워 디펜스: the battles (roads on open ground, rules) and the roguelite run around them; `TDBAL=1 [N=20] [CASUAL=1] [ASC=0]` = how
// runs go for a careful / casual bot.
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { ABILITY, canPlace, cooldown, dps, FPS, isLastWave, LIVES, makeFoe, movesOf, newTd, place, placeCost, posAt, powerOf, rangeOf, recall, refund, roadOf, STAGES, stageOf, startWave, tdMove, tick, toughOf, typeMult, upCost, upgrade, waveOf, wavesOf, weatherOf, TD_H, TD_W, type Fight, type Stage, type TdGame, type TdMonster } from '../src/game/games/defense';
import * as R from '../src/game/games/tdRun';
import { LINES } from '../src/game/games/autobattle';
import { createMon } from '../src/game/mon';
import { Dex, species } from '../src/game/dex';
import { Rng } from '../src/game/rng';
import { koItem } from '../src/game/dex';
import type { Meta, Mon } from '../src/game/types';

const maps = new Map<string, string[]>();
const openOf = (s: Stage) => { let w = maps.get(s.map); if (!w) { w = (JSON.parse(readFileSync(`public/region/asdal/${s.map}.json`, 'utf8')) as { walk: string[] }).walk; maps.set(s.map, w); } return (x: number, y: number) => w![y]?.[x] === '1'; };
const mk = (sp: string, seed = 1, moves?: string[], ability?: string): Mon => createMon(sp, { level: 50, rng: new Rng(seed), moves, ability });
const F = (stage: string, row = 0, kind: Fight['kind'] = 'battle', asc = 0): Fight => ({ stage, kind, row, asc });

/** Plays a battle like an ordinary player: its best answer to the coming waves where it covers most road, then upgrades. */
export function bot(g: TdGame, team: TdMonster[], casual?: Rng, endAt = 60) {
  const open = openOf(g.stage), [ox, oy] = g.stage.at, cells: [number, number][] = [];
  for (let x = ox; x < ox + TD_W; x++) for (let y = oy; y < oy + TD_H; y++) if (open(x, y)) cells.push([x, y]);
  const cover = new Map<number, { c: [number, number]; n: number }[]>();
  const spots = (r: number) => { let l = cover.get(r); if (!l) { l = cells.map(c => ({ c, n: g.road.filter(([a, b]) => Math.hypot(a - c[0], b - c[1]) <= r).length })).sort((a, b) => b.n - a.n); cover.set(r, l); } return l; };
  const value = (m: TdMonster) => { let v = 0; const probe = newTd(g.fight, 1, g.mods); probe.energy = 9999; const t = place(probe, m, 0, 0)!; for (let k = 1; k <= 3; k++) for (const [sp, n, kind] of waveOf(g.fight, Math.min(g.waves, g.wave + k), g.seed)) v += Math.max(...t.moves.map(x => dps(probe, t, x) * Math.max(0.1, typeMult(x.type, species(sp).types)))) * n * [1, 2, 4, 14][kind]!; return v; };
  const act = () => {
    if (casual) { // someone new: any order, any spot near the road, whichever move, a third of the energy left lying
      for (let k = 0; k < 4 && g.energy > 40 + g.wave * 25; k++) {
        const rest = team.filter(m => !g.towers.some(t => t.mon.uid === m.uid));
        if (rest.length && (g.towers.length < 3 || casual.next() < 0.4)) { const near = cells.filter(([x, y]) => canPlace(g, open, x, y) && g.road.some(([a, b]) => Math.hypot(a - x, b - y) < 2)); const m = rest[0]!; place(g, m, ...near[Math.floor(casual.next() * near.length)]!, casual.next() < 0.5 ? undefined : movesOf(m)[Math.floor(casual.next() * movesOf(m).length)]!.id); }
        else if (g.towers.length) upgrade(g, g.towers[Math.floor(casual.next() * g.towers.length)]!);
      }
      return;
    }
    const val = new Map(team.map(m => [m.uid, value(m)]));
    for (let guard = 0; guard < 12; guard++) {
      const rest = team.filter(m => !g.towers.some(t => t.mon.uid === m.uid)).sort((a, b) => val.get(b.uid)! / Math.sqrt(placeCost(b.species)) - val.get(a.uid)! / Math.sqrt(placeCost(a.species)));
      const up = [...g.towers].filter(t => t.lv < 5).sort((a, b) => dps(g, b) / upCost(b, g) - dps(g, a) / upCost(a, g))[0];
      const next = rest[0];
      if (next && (g.towers.length < 3 || !up || placeCost(next.species) <= upCost(up, g) * 1.3)) {
        if (g.energy < placeCost(next.species)) return;
        const mv = movesOf(next)[0]!, best = spots(Math.max(2.3, mv.range)).find(o => canPlace(g, open, ...o.c))!, t = place(g, next, ...best.c)!;
        t.move = [...t.moves].sort((a, b) => dps(g, t, b) * b.range - dps(g, t, a) * a.range)[0]!;
      } else if (up) { if (!upgrade(g, up)) return; } else return;
    }
  };
  while (!g.over && g.wave < endAt) { act(); if (!g.running) startWave(g); for (let i = 0; i < 90 && !g.over; i++) tick(g); }
  return g;
}
/** A whole run by the bot. */
export function playRun(seed: number, asc = 0, casual?: Rng, log?: (r: R.TdRun, g: TdGame, lost: number) => void): R.TdRun {
  const r = R.newRun(seed, asc), any = (n: number) => Math.floor((casual ?? new Rng(seed + r.fights * 7 + r.id)).next() * n);
  const worth = (o: R.Offer): number => { // a careful player: evolutions, then strong Pokemon while the team is small, then the rest
    if (o.k === 'mon') { const own = r.mons.find(m => m.line === o.line), l = R.lineOf(o.line)!; return own ? (own.s < 2 ? 9 : 5) : r.mons.length < 6 ? 6 + l.cost * 0.5 + o.s * 1.5 : 1 + l.cost * 0.3 + o.s; }
    if (o.k === 'relic') return 7; if (o.k === 'item') return 5.5; if (o.k === 'move') { const m = r.mons.find(x => x.uid === o.uid)!; return tdMove(o.id)!.bp > Math.max(...m.moves.map(x => tdMove(x)!.bp)) * 1.1 ? 7 : 3; }
    return o.k === 'heal' ? (r.lives < 12 ? 8 : 1) : 4;
  };
  const drop = (o: R.Offer) => { const a = R.asks(r, o); return a === 'leave' ? r.mons.map((m, i) => [m.s * 2 + R.lineOf(m.line)!.cost, i] as const).sort((x, y) => x[0] - y[0])[0]![1] : a ? 0 : undefined; };
  const best = <T,>(l: T[], f: (x: T) => number) => (casual ? any(l.length) : l.map((x, i) => [f(x), i] as const).sort((a, b) => b[0] - a[0])[0]![1]);
  for (let guard = 0; guard < 300; guard++) {
    if (r.state === 'won' || r.state === 'lost') break;
    if (r.state === 'start') R.pickStart(r, best(r.offers, o => (o.k === 'mon' ? R.lineOf(o.line)!.cost : 0)));
    else if (r.state === 'map') { const l = R.nextCols(r); for (const m of r.mons) if (!m.item && r.bag.length) { const sp = R.speciesOf(m); void sp; const i = r.bag.map((id, k) => [R.ITEMS[id]!.when ? m.moves.filter(x => R.ITEMS[id]!.when!(tdMove(x)!, '')).length : 0.9, k] as const).sort((a, b) => b[0] - a[0])[0]!; if (i[0] > 0) R.equip(r, m.uid, r.bag[i[1]]!); }
      const want: Record<R.NodeType, number> = { battle: 4, elite: r.lives > 12 && R.rowOf(r) > 3 ? 6 : 0, shop: r.coins > 70 ? 7 : 1, rest: r.lives < 12 ? 9 : 3, event: 5, boss: 1 };
      R.enter(r, l[best(l, c => want[r.map[R.rowOf(r) + 1]![c]!.t])]!); }
    else if (r.state === 'fight') { const g = R.openFight(r, R.fightOf(r)!), had = r.lives; g.auto = false; const team = r.mons.map(R.monOf); do bot(g, team, casual); while (R.lose(r, g) && g.over !== 'win'); log?.(r, g, had - r.lives); R.endFight(r, g); }
    else if (r.state === 'reward') { if (r.shop.length) R.pickRelic(r, any(r.shop.length)); else { const k = best(r.offers, worth); R.pickReward(r, k, drop(r.offers[k]!)); } }
    else if (r.state === 'shop') { for (;;) { const l = r.shop.map((w, i) => ({ w, i })).filter(x => !x.w.sold && x.w.price <= r.coins && worth(x.w.o) >= 5 && (x.w.o.k !== 'mon' || r.mons.length < 6 || r.mons.some(m => m.line === (x.w.o as { line: string }).line))); if (!l.length) break; const x = l[best(l, z => worth(z.w.o))]!; if (!R.buy(r, x.i, drop(x.w.o))) break; } R.goOn(r); }
    else if (r.state === 'rest') R.rest(r, r.lives < 14 ? 'heal' : 'train', r.mons[0]!.uid);
    else if (r.state === 'event') { if (!R.choose(r, r.note ? 9 : any(2))) R.choose(r, 1); R.goOn(r); }
  }
  return r;
}
describe('포켓몬 타워 디펜스', () => {
  it('every road lies on open ground inside the view, never crosses itself, and leaves room to stand', () => {
    for (const s of STAGES) {
      const open = openOf(s), road = roadOf(s), [ox, oy] = s.at;
      for (const [x, y] of road) { expect(open(x, y), `${s.id} ${x},${y}`).toBe(true); expect(x >= ox && y >= oy && x < ox + TD_W && y < oy + TD_H, `${s.id} ${x},${y} in view`).toBe(true); }
      expect(new Set(road.map(String)).size).toBe(road.length);
      expect(road.length).toBeGreaterThan(40);
      const g = newTd(F(s.id), 1); let n = 0;
      for (let x = ox; x < ox + TD_W; x++) for (let y = oy; y < oy + TD_H; y++) if (canPlace(g, open, x, y)) n++;
      expect(n).toBeGreaterThan(100);
    }
  });
  it('every wild Pokemon exists and has a walking picture; every ability is real', () => {
    for (const s of STAGES) for (const sp of [...s.small, ...s.mid, ...s.big, ...s.bosses]) { expect(Dex.species.get(sp).exists, sp).toBe(true); expect(existsSync(`public/town/follow/${sp}.png`), sp).toBe(true); }
    for (const a of Object.keys(ABILITY)) expect(Dex.abilities.get(a).exists, a).toBe(true);
  });
  it('moves: contact near, special far, spread, effects; every damaging move works', () => {
    expect(tdMove('closecombat')!.range).toBeLessThan(tdMove('rockslide')!.range);
    expect(tdMove('rockslide')!.range).toBeLessThan(tdMove('flamethrower')!.range);
    expect(tdMove('surf')!.area).toBeGreaterThan(0); expect(tdMove('nuzzle')!.slow).toBe(1); expect(tdMove('growl')).toBeNull();
    for (const m of Dex.moves.all()) { const t = tdMove(m.id); if (!t) continue; expect(Number.isFinite(t.bp) && t.bp > 0 && t.bp <= 260 && t.cd > 0.3 && t.cd < 6, `${m.id} ${t.bp} ${t.cd}`).toBe(true); }
  });
  it('types, abilities, items and weather change the damage', () => {
    const g = newTd(F('swamp'), 1); g.energy = 9999;
    const a = place(g, mk('machamp', 1, ['brickbreak'], 'noguard'), 5, 5)!, b = place(g, mk('azumarill', 1, ['aquajet'], 'hugepower'), 6, 5)!, c = place(g, mk('azumarill', 1, ['aquajet'], 'thickfat'), 7, 5)!;
    expect(powerOf(g, b) / powerOf(g, c)).toBeCloseTo(1.5); expect(rangeOf(a)).toBeGreaterThan(rangeOf(b)); expect(weatherOf(g)).toBe('rain');
    b.perks = [R.ITEMS.mysticwater!]; expect(powerOf(g, b) / powerOf(g, c)).toBeCloseTo(1.95); b.perks = [R.ITEMS.charcoal!]; expect(powerOf(g, b) / powerOf(g, c)).toBeCloseTo(1.5);
    const p = powerOf(g, b); place(g, mk('torkoal', 1, undefined, 'drought'), 8, 5); expect(weatherOf(g)).toBe('sun'); expect(powerOf(g, b)).toBeLessThan(p);
    expect(typeMult('Normal', ['Ghost'])).toBe(0); expect(cooldown(g, a)).toBeGreaterThan(0);
    const e = g.energy, back = refund(a, g); recall(g, a); expect(g.energy).toBe(e + back); expect(g.towers).not.toContain(a);
  });
  it('one Pokemon stands once, on open ground off the road, for its price', () => {
    const s = stageOf('forest'), g = newTd(F('forest'), 3), open = openOf(s), m = mk('ivysaur'), e = g.energy;
    expect(canPlace(g, open, 3, 15)).toBe(false); expect(canPlace(g, open, 0, 8)).toBe(false); expect(canPlace(g, open, 5, 14)).toBe(true);
    const t = place(g, m, 5, 14)!; expect(g.energy).toBe(e - placeCost('ivysaur')); expect(place(g, m, 6, 14)).toBeNull(); expect(canPlace(g, open, 5, 14)).toBe(false);
    g.energy = 0; expect(upgrade(g, t)).toBe(false);
  });
  it('leaks cost lives and end it; farther along, elites and 난이도 are tougher; every kind of battle has waves', () => {
    const g = newTd(F('forest'), 1); let n = 0;
    while (!g.over && n++ < 100000) { startWave(g); tick(g); }
    expect(g.lives).toBeLessThan(LIVES); expect(posAt(g, 0)).toMatchObject({ x: 0, y: 15, dir: 3 });
    expect(makeFoe(g, 'garchomp', 3, 3).max).toBeGreaterThan(makeFoe(g, 'caterpie', 0, 3).max * 8);
    expect(toughOf(F('forest', 5), 1)).toBeGreaterThan(toughOf(F('forest', 2), 1)); expect(toughOf(F('forest', 5, 'elite'), 1)).toBeGreaterThan(toughOf(F('forest', 5), 1)); expect(toughOf(F('forest', 5, 'battle', 2), 1)).toBeGreaterThan(toughOf(F('forest', 5), 1));
    for (const kind of ['battle', 'elite', 'boss', 'endless'] as const) for (let row = 0; row < 11; row++) for (let w = 1; w <= Math.min(40, wavesOf(F('beach', row, kind))); w++) { const l = waveOf(F('beach', row, kind), w, 5); expect(l.length).toBeGreaterThan(0); expect(l.every(x => x[1] > 0)).toBe(true); }
    expect(waveOf(F('beach', 10, 'boss'), 8).some(x => x[2] === 3)).toBe(true); expect(isLastWave(newTd(F('beach'), 1))).toBe(false);
  });
});
describe('타워 디펜스 등반', () => {
  it('every map: linked ways from the first row to the boss, no dead ends, sensible stops', () => {
    for (let s = 1; s <= 300; s++) {
      const r = R.newRun(s); expect(r.map.length).toBe(R.ROWS); expect(r.offers.length).toBe(4);
      const seen = new Set<string>(); let cols = R.nextCols(r).map(c => [0, c] as [number, number]);
      expect(cols.length).toBeGreaterThanOrEqual(2);
      while (cols.length) { const next: [number, number][] = []; for (const [i, c] of cols) { const k = `${i}:${c}`; if (seen.has(k)) continue; seen.add(k); const n = r.map[i]![c]!; expect(n, k).toBeTruthy(); if (i < R.ROWS - 1) expect(n.to.length, k).toBeGreaterThan(0); if (['battle', 'elite', 'boss'].includes(n.t)) expect(stageOf(n.stage!)).toBeTruthy(); if (n.t === 'event') expect(R.EVENTS[n.ev!]).toBeTruthy(); for (const t of n.to) next.push([i + 1, t]); } cols = next; }
      expect(seen.size).toBe(r.map.flat().filter(Boolean).length);
      expect(r.map[0]!.every(n => !n || n.t === 'battle')).toBe(true); expect(r.map[R.ROWS - 2]!.every(n => !n || n.t === 'rest')).toBe(true);
    }
  });
  it('lines, moves, items and relics are real (names, pictures)', () => {
    for (const l of LINES) for (const sp of l.st) { expect(R.movePool(sp).length, sp).toBeGreaterThan(0); expect(existsSync(`public/town/follow/${sp}.png`), sp).toBe(true); }
    for (const id of [...Object.keys(R.ITEMS), ...Object.keys(R.RELICS)]) { expect(koItem(id), id).toMatch(/[가-힣]/); }
    for (const id of Object.keys(R.RELICS)) expect(R.ITEMS[id], id).toBeUndefined();
  });
  it('the same Pokemon again evolves it, a full team swaps, a fifth move forgets one, items change hands', () => {
    const r = R.newRun(3); R.pickStart(r, 0); R.pickStart(r, 0); expect(r.state).toBe('map'); expect(r.mons.length).toBe(2);
    const m = r.mons[0]!; expect(R.take(r, { k: 'mon', line: m.line, s: 0 })!.evolved).toBe(true); expect(m.s).toBe(1); R.take(r, { k: 'mon', line: m.line, s: 0 }); expect(m.s).toBe(2);
    expect(R.take(r, { k: 'mon', line: m.line, s: 0 })!.trained).toBe(true); expect(m.lv).toBe(1); expect(r.mons.length).toBe(2);
    for (const l of LINES) if (r.mons.length < 6 && !r.mons.some(x => x.line === l.id)) R.take(r, { k: 'mon', line: l.id, s: 0 });
    const o: R.Offer = { k: 'mon', line: LINES.find(l => !r.mons.some(x => x.line === l.id))!.id, s: 0 }; expect(R.asks(r, o)).toBe('leave'); expect(R.take(r, o)).toBeNull();
    r.mons[5]!.item = 'charcoal'; expect(R.take(r, o, 5)!.mon).toBe(r.mons[5]); expect(r.bag).toContain('charcoal'); expect(r.mons.length).toBe(6);
    expect(R.equip(r, m.uid, 'charcoal')).toBe(true); expect(r.bag).not.toContain('charcoal'); r.bag.push('magnet'); R.equip(r, m.uid, 'magnet'); expect(r.bag).toEqual(['charcoal']);
    while (m.moves.length < 4) m.moves.push(R.movePool(R.speciesOf(m)).find(x => !m.moves.includes(x))!);
    const id = R.movePool(R.speciesOf(m)).find(x => !m.moves.includes(x)); if (id) { const mv: R.Offer = { k: 'move', uid: m.uid, id }; expect(R.asks(r, mv)).toBe('forget'); R.take(r, mv, 1); expect(m.moves[1]).toBe(id); expect(m.moves.length).toBe(4); }
  });
  it('every event choice works on any run', () => {
    for (const [id, e] of Object.entries(R.EVENTS)) for (let k = 0; k < e.choices.length; k++) for (let s = 1; s < 12; s++) {
      const r = R.newRun(s); R.pickStart(r, 0); R.pickStart(r, 0); r.at = [4, 0]; r.map[4]![0] = { t: 'event', ev: id, to: [0] }; r.state = 'event'; r.coins = 100;
      expect(R.choose(r, k), id).toBe(true); expect(r.note, id).toBeTruthy(); expect(r.lives).toBeGreaterThan(0); expect(r.mons.length).toBeGreaterThan(1); expect(R.choose(r, k)).toBe(false); expect(R.cleanRun(JSON.parse(JSON.stringify(r)))).toBeTruthy();
    }
  });
  it('lives carry over, the 기합의띠 catches one fall, a battle goes on from its snapshot, bad saves are refused', () => {
    const r = R.newRun(5); R.pickStart(r, 0); R.pickStart(r, 0); R.enter(r, R.nextCols(r)[0]!); expect(r.state).toBe('fight');
    const g = R.openFight(r, R.fightOf(r)!); g.lives = 13; R.lose(r, g); expect(r.lives).toBe(13); expect(R.openFight(r, R.fightOf(r)!).lives).toBe(13);
    r.snap = { wave: 2, energy: 77, ko: 5, seed: 9, towers: [{ uid: r.mons[0]!.uid, x: 1, y: 1, lv: 2, move: r.mons[0]!.moves[0]!, paid: 40 }] };
    const h = R.openFight(r, R.fightOf(r)!, (x, y) => x > 0 && y > 0); expect([h.wave, h.energy, h.seed]).toEqual([2, 77, 9]); expect(h.towers[0]).toMatchObject({ lv: 2, paid: 40, x: 1 });
    r.relics.push('focussash'); g.lives = 0; g.over = 'lose'; expect(R.lose(r, g)).toBe(true); expect(r.lives).toBe(5); g.lives = 0; expect(R.lose(r, g)).toBe(false);
    expect(R.cleanRun(JSON.parse(JSON.stringify(r)))).toEqual(JSON.parse(JSON.stringify(r))); expect(R.cleanRun({ v: 1 })).toBeNull(); expect(R.cleanRun({ ...r, mons: [{ line: 'nobody' }] })).toBeNull();
  });
  it('whole runs end, deterministic for their seed; records and pay', () => {
    const run = () => { const r = playRun(4); return [r.state, r.fights, r.lives, r.coins, r.kos, r.mons.map(m => m.line + m.s)]; };
    const a = run(); expect(run()).toEqual(a); expect(['won', 'lost']).toContain(a[0]);
    const meta = {} as Meta, g = newTd(F('forest', 3), 1); g.wave = 5; g.over = 'win'; R.noteFight(meta, g, 0); expect(meta.td!.normal!.forest).toBe(3); expect(R.fightPay(g)).toBe(R.PAY.battle);
    const b = newTd(F('skypillar', 10, 'boss'), 1); b.over = 'win'; R.noteFight(meta, b, 4); expect(meta.td).toMatchObject({ clears: 1, top: 1, best: 11, hard: { skypillar: 1 } }); expect(R.ascOpen(meta, 1)).toBe(true); expect(R.ascOpen(meta, 2)).toBe(false);
    const l = newTd(F('forest', 0), 1); l.wave = 1; l.over = 'lose'; expect(R.fightPay(l)).toBe(0);
    const e = newTd(F('skypillar', 10, 'endless'), 1); e.wave = 12; e.over = 'lose'; expect(R.fightPay(e)).toBe(11 * R.ENDLESS_PAY); R.noteFight(meta, e, 20); expect(meta.td!.endless!.skypillar).toBe(11);
  }, 60000);
  it.runIf(process.env.TDBAL)('balance', () => {
    const n = Number(process.env.N ?? 12), from = Number(process.env.FROM ?? 1), rows: Record<number, { n: number; lost: number; t: number; fell: number }> = {}, out: string[] = [];
    const waves: number[] = []; let won = 0, time = 0, pay = 0, far = 0;
    for (let s = from; s < from + n; s++) { let rt = 0; const r = playRun(s, Number(process.env.ASC ?? 0), process.env.CASUAL ? new Rng(s) : undefined, (x, g, lost) => { const q = (rows[g.fight.row] ??= { n: 0, lost: 0, t: 0, fell: 0 }); q.n++; q.lost += lost; q.t += g.t / FPS; rt += g.t / FPS; pay += R.fightPay(g); if (g.over === 'lose') { q.fell++; } void x; }); time += rt; far += R.rowOf(r) + 1; if (r.state === 'won') { won++; R.goEndless(r); waves.push(bot(R.openFight(r, R.fightOf(r)!), r.mons.map(R.monOf), undefined, 60).wave); } }
    for (const [k, q] of Object.entries(rows)) out.push(`${k}: n${q.n} lost ${(q.lost / q.n).toFixed(1)} fell ${q.fell} ${Math.round(q.t / q.n)}s`);
    console.log(`won ${won}/${n} · row ${(far / n).toFixed(1)} · ${(time / n / 60).toFixed(1)} min · ${Math.round(pay / n)} TP a run · ${Math.round(pay / (time / 60))} TP/min · endless ${waves.join(' ')}\n${out.join('\n')}`);
  }, 170000);
});
