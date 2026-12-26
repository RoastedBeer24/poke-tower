// 포켓몬 오토배틀: shop, evolving, bonuses, fights, a whole game between computer trainers
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { arrange, autoMult, autoPay, botShop, buy, buyXp, cleanAuto, COLS, copies, endRound, evolve, FIGHT_MAX, give, GRADES, HALF, income, isWild, ITEMS, lineOf, LINES, move, myFight, newAuto, newFight, noteAuto, ODDS, onField, run, sell, sellPrice, statsOf, stepFight, SYNERGY, synCount, synStep, takePick, typesOf, wildTeam, type AutoGame, type Grade, type Unit } from '../src/game/games/autobattle';
import { Dex, species } from '../src/game/dex';
import type { Meta } from '../src/game/types';

const U = (id: string, s: 0 | 1 | 2 = 0, x = 0, y = 0, item?: string): Unit => ({ u: Math.random(), id, s, x, y, item });
const play = (grade: Grade, seed: number, skill: number) => { const g = newAuto('나', grade, seed); g.p[0]!.skill = skill; g.p[0]!.love = ['Dragon', 'Water']; let n = 0; while (!g.over && n++ < 60) { if (g.pick) takePick(g, 0); botShop(g, g.p[0]!); endRound(g, run(myFight(g))); } return g; };
describe('포켓몬 오토배틀', () => {
  it('every line is a real evolution line with town pictures, a real move, and every type has enough lines', () => {
    for (const l of LINES) { expect(species(l.st[1]).prevo && species(species(l.st[1]).prevo).id).toBe(l.st[0]); expect(species(species(l.st[2]).prevo).id).toBe(l.st[1]); expect(Dex.moves.get(l.move).exists, l.move).toBe(true); for (const s of l.st) expect(existsSync(`public/town/follow/${s}.png`), s).toBe(true); }
    const n = synCount(LINES.map(l => l.id));
    for (const [t, s] of Object.entries(SYNERGY)) { expect(n[t] ?? 0, t).toBeGreaterThanOrEqual(s.at[s.at.length - 1]!); expect(s.at.length).toBe(s.ko.length); }
    for (const c of [1, 2, 3, 4, 5]) expect(LINES.filter(l => l.cost === c).length).toBeGreaterThanOrEqual(5);
    for (const o of ODDS) expect(o.reduce((a, b) => a + b)).toBe(100);
    for (const i of Object.keys(ITEMS)) expect(Dex.items.get(i).exists, i).toBe(true);
  });
  it('three of a kind evolve, nine make the last stage, items come along', () => {
    const g = newAuto('나', 'poke', 5), p = g.p[0]!; p.gold = 99;
    for (let i = 0; i < 9; i++) { p.shop = ['machop', null, null, null, null]; const r = buy(g, p, 0); expect(typeof r).toBe('object'); if (i === 2) { expect(p.units).toHaveLength(1); expect(p.units[0]!.s).toBe(1); p.items.push('leftovers'); give(p, p.units[0]!, 0); } }
    expect(p.units).toHaveLength(1); expect(p.units[0]).toMatchObject({ id: 'machop', s: 2, item: 'leftovers' }); expect(copies(p.units[0]!)).toBe(9);
    expect(p.gold).toBe(99 - 18); sell(p, p.units[0]!); expect(p.gold).toBe(99 - 1); expect(p.items).toEqual(['leftovers']);
    expect(evolve(p)).toEqual([]);
  });
  it('a full bench still takes the third copy; the field holds as many as the level', () => {
    const g = newAuto('나', 'poke', 6), p = g.p[0]!; p.gold = 50;
    p.units = LINES.slice(0, 6).map((l, i) => U(l.id, 0, i, HALF)); p.units.push(U('abra', 0, 6, HALF), U('abra', 0, 7, HALF));
    p.lv = 0; p.shop = ['beldum', 'abra', null, null, null]; expect(buy(g, p, 0)).toBe('full'); p.lv = 2; // a full bench and no room on the field expect(buy(g, p, 1)).toMatchObject({ id: 'abra', s: 1 });
    expect(p.lv).toBe(2); expect(move(p, p.units[0]!, 0, 0)).toBe(true); expect(move(p, p.units[1]!, 1, 0)).toBe(true); expect(move(p, p.units[2]!, 2, 0)).toBe(false); expect(move(p, p.units[2]!, 0, 0)).toBe(true); expect(onField(p)).toHaveLength(2);
    p.gold = 8; const lv = p.lv; buyXp(p); expect(p.lv).toBe(lv + 1); p.gold = 47; p.streak = 4; expect(income(p)).toBe(5 + 4 + 3); expect(sellPrice(U('beldum', 1))).toBe(14);
  });
  it('bonuses count different lines by their last stage', () => {
    expect(typesOf('charmander')).toEqual(['Fire', 'Flying']); expect(synCount(['gible', 'gible', 'bagon']).Dragon).toBe(2); expect(synStep('Dragon', 5)).toBe(2);
    const solo = newFight([U('gible')], [U('abra')], 1).units[0]!, duo = newFight([U('gible'), U('bagon', 0, 1)], [U('abra')], 1).units[0]!;
    expect(duo.atk).toBeGreaterThan(solo.atk); expect(duo.max).toBeGreaterThan(solo.max); expect(autoMult('Normal', ['Ghost'])).toBe(0.35); expect(autoMult('Fire', ['Grass', 'Bug'])).toBe(2);
  });
  it('fights end, are the same for a seed, nobody shares a cell, later stages win', () => {
    const t = wildTeam(20), o = wildTeam(15), a = newFight(t, o, 3), cells = () => { const c = a.units.filter(u => u.hp > 0).map(u => u.y * COLS + u.x); expect(new Set(c).size).toBe(c.length); };
    let n = 0; while (a.win < 0) { stepFight(a); cells(); if (++n > FIGHT_MAX) break; }
    expect(a.win).toBe(0); const b = run(newFight(t, o, 3)); expect(b.units.map(u => u.hp)).toEqual(a.units.map(u => u.hp));
    for (const l of LINES) { expect(run(newFight([U(l.id, 1, 3)], [U(l.id, 0, 3)], 9)).win, l.id).toBe(0); expect(statsOf(l.id, 2).hp).toBeGreaterThan(statsOf(l.id, 1).hp); }
    expect(run(newFight([], [U('abra')], 1)).win).toBe(1);
  });
  it('a whole game: ends with eight places, wild rounds give an item, saves come back the same', () => {
    const g = play('great', 11, 0.8);
    expect(g.over).toBe(true); expect(g.p[0]!.place).toBeGreaterThan(0); expect(autoPay(g)).toBe(GRADES.great.pay[g.p[0]!.place - 1]); expect(isWild(5)).toBe(true);
    for (const p of g.p) { expect(onField(p).length).toBeLessThanOrEqual(p.lv); expect(p.gold).toBeGreaterThanOrEqual(0); }
    for (let i = 0; i < 12; i++) for (const p of newAuto('나', 'poke', i).p.slice(1)) expect(existsSync(`public/portraits/npc/${p.who}.png`), p.who).toBe(true);
    const h = newAuto('나', 'poke', 4), k = cleanAuto(JSON.parse(JSON.stringify(h)))!; const s = (x: AutoGame) => { botShop(x, x.p[0]!); endRound(x, run(myFight(x))); return JSON.stringify(x); }; expect(s(k)).toBe(s(h));
    expect(cleanAuto({ ...h, p: h.p.slice(1) })).toBeNull(); expect(cleanAuto(null)).toBeNull(); expect(JSON.stringify(h).length).toBeLessThan(12000);
    const m = {} as Meta; noteAuto(m, g); expect(m.auto!.best!.great).toBe(9 - g.p[0]!.place); arrange(g.p[0]!); expect(lineOf('abra').range).toBe(4);
  });
  it.runIf(process.env.AUTOBAL)('balance', () => {
    const N = 60, use: Record<string, [number, number]> = {}, syn: Record<string, [number, number]> = {};
    for (const gr of ['poke', 'great', 'ultra'] as Grade[]) for (const sk of [0.3, 0.7, 1]) {
      const r = Array.from({ length: N / 3 }, (_, i) => play(gr, i * 31 + 5, sk));
      console.log(gr, sk, 'place', (r.reduce((a, g) => a + g.p[0]!.place, 0) / r.length).toFixed(2), 'rounds', (r.reduce((a, g) => a + g.round, 0) / r.length).toFixed(1), 'wins', r.filter(g => g.p[0]!.place === 1).length);
      for (const g of r) for (const p of g.p) { const top = p.place && p.place <= 3 ? 1 : 0; for (const u of onField(p)) { const x = (use[u.id] ??= [0, 0]); x[0]++; x[1] += top; } const c = synCount(onField(p).map(u => u.id)); for (const t in c) if (synStep(t, c[t]!)) { const x = (syn[`${t}${synStep(t, c[t]!)}`] ??= [0, 0]); x[0]++; x[1] += top; } }
    }
    const show = (o: Record<string, [number, number]>) => Object.entries(o).map(([k, [n, w]]) => [k, n, Math.round((w / n) * 100)] as const).sort((a, b) => b[2] - a[2]).map(x => `${x[0]}:${x[2]}%(${x[1]})`).join(' ');
    console.log('lines', show(use)); console.log('syn', show(syn));
    const duel = LINES.map(l => ({ l, w: LINES.filter(o => o !== l && o.cost === l.cost).map(o => [1, 2].map(k => Number(run(newFight([U(l.id, 2, 3), U('poliwag', 1, 4)], [U(o.id, 2, 3), U('poliwag', 1, 4)], k)).win === 0))).flat() })); console.log('duel', duel.map(d => `${d.l.id}${d.l.cost}:${Math.round((d.w.reduce((a, b) => a + b, 0) / d.w.length) * 100)}`).join(' '));
  }, 120000);
});
