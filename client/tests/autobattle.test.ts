// 포켓몬 오토배틀 (위수 협의 방식): the rules of a game, the fight behind the arena seam, the bots.
// Balance: AUTOBAL=1 [N=100] [OFF=0] [CASUAL=1] [LEVEL=1] [PLAN=wall] npx vitest run tests/autobattle.test.ts -t balance
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { Dex, koItem, koMove, koSpecies, species, TYPES } from '../src/game/dex';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';
import {
  awake, BAG, beginFight, BENCH, benchOf, BONDS, bondOf, bondsOf, bondText, BOSSES, buy, buyItem, CARD_ROUNDS, CARDS, cleanAuto, COPIES, countBonds, countsOf, DEX_ALL, drawPool, equip, FIELD, fieldCap, fieldOf,
  fightBlock, fightRound, FOES, formOf, fundsOf, fuse, gainsOf, giveUp, HIDDEN_ROUND, hiddenOpen, isRoad, ITEMS, itemText, LEAK_CAP, levelsOpen, lineOf, LINES, MAP_IDS, mapOf, MARKS, merge, newAuto, noteAuto, ODDS,
  openFight, place, planBlock, PLANS, plansFor, POOL_KINDS, POS, POS_IDS, priceOf, reachOf, reroll, rollShop, roundKind, roundPay, ROUNDS, runFight, sell, settle, setupOf, SLOTS, startHp, statsOf, stepFight, stepOf, takePick,
  toBench, toggleLock, toss, TYPE_MIN, TYPES_IN_PLAY, typesOf, unequip, upCosts, upgrade, usePlan, waveOf, type Auto, type Result, type Setup, type Unit,
} from '../src/game/games/auto';
import { botPrep, layOut, playAuto } from '../src/game/games/auto/bot';

const start = (seed = 7, plan = 'wall', level = 1): Auto => { const g = newAuto(level, seed); takePick(g, g.picks[0]!.opts.indexOf(plan)); return g; };
/** Put a Pokemon of the game's pool straight on the bench (as if bought for nothing). */
const give = (g: Auto, id: string, up = false): Unit => { let x = 0; while (g.units.some(u => !u.f && u.x === x)) x++; const u: Unit = { u: g.uid++, id, up, n: up ? 3 : 1, f: false, x, y: 0, d: 0, items: [] }; g.units.push(u); return u; };
const firstRoad = (g: Auto, n = 3) => mapOf(g.map).lanes[0]![n]!;
const noResult = (over: Partial<Result> = {}): Result => ({ leaks: 0, cost: 0, secs: 30, clean: true, kills: [], casts: {}, downs: [], blocks: {}, shieldBreaks: 0, healed: 0, standing: [], dealt: {}, ...over });

describe('오토배틀: what there is', () => {
  it('every Pokemon in the roster exists, has its picture, its move and a name', () => {
    expect(LINES.length).toBeGreaterThan(120); expect(new Set(LINES.map(l => l.id)).size).toBe(LINES.length);
    for (const l of LINES) {
      for (const sp of [l.id, l.top]) { expect(species(sp)?.exists, sp).toBe(true); expect(existsSync(`public/town/follow/${sp}.png`), sp).toBe(true); expect(koSpecies(sp), sp).toMatch(/[가-힣]/); }
      expect(Dex.moves.get(l.move).exists, l.move).toBe(true); expect(koMove(l.move), l.move).toMatch(/[가-힣]/); expect(POS[l.pos], l.id).toBeTruthy(); expect(l.grade >= 1 && l.grade <= 6).toBe(true);
      expect(formOf(l.id, true)).toBe(l.top); expect(typesOf(l.id).length).toBeGreaterThan(0);
      const s = statsOf(l.id, false), p = statsOf(l.id, true); expect(s.hp).toBeGreaterThan(100); expect(p.hp).toBeGreaterThan(s.hp * 1.5); expect(p.atk).toBeGreaterThan(s.atk * 1.5);
    }
    for (const t of TYPES) expect(LINES.filter(l => typesOf(l.id).includes(t)).length, t).toBeGreaterThanOrEqual(8);
    for (const p of POS_IDS) expect(LINES.filter(l => l.pos === p).length, p).toBeGreaterThanOrEqual(8);
    for (const id of Object.keys(MARKS)) expect(LINES.some(l => l.id === id), id).toBe(true);
  });
  it('a stronger grade is stronger', () => {
    const avg = (gr: number) => { const l = LINES.filter(x => x.grade === gr); return l.reduce((a, x) => a + statsOf(x.id, false).hp * statsOf(x.id, false).atk, 0) / l.length; };
    for (let gr = 1; gr < 6; gr++) expect(avg(gr + 1)).toBeGreaterThan(avg(gr) * 1.25);
  });
  it('유대: 18 types, 8 positions and the marks, each with words for every step', () => {
    expect(BONDS.filter(b => b.kind === 'type').map(b => b.id).sort()).toEqual([...TYPES].sort()); expect(BONDS.filter(b => b.kind === 'pos').map(b => b.id).sort()).toEqual([...POS_IDS].sort());
    for (const b of BONDS) {
      expect(b.text.length, b.id).toBe(b.at.length); expect(b.grow, b.id).toMatch(/[가-힣]/);
      for (let s = 1; s <= b.at.length; s++) for (const st of [0, 50, 999]) { const t = bondText(b.id, s, st); expect(t, b.id).toMatch(/[가-힣]/); expect(t, b.id).not.toMatch(/[{}]|NaN|undefined/); }
      if (b.kind === 'type') expect(b.at).toEqual([3, 6]);
    }
    expect(DEX_ALL.length).toBe(BONDS.reduce((a, b) => a + b.at.length, 0));
    expect(stepOf('Fire', 2)).toBe(0); expect(stepOf('Fire', 3)).toBe(1); expect(stepOf('Fire', 6)).toBe(2);
  });
  it('a bond counts different Pokemon on the field, in-play types only; some marks count the bench', () => {
    const types = ['Fire', 'Water', 'Normal'], f = (id: string, field = true) => ({ id, up: false, field });
    const fire = LINES.filter(l => typesOf(l.id).includes('Fire')).map(l => l.id);
    expect(countBonds([f(fire[0]!), f(fire[0]!), f(fire[1]!)], types).Fire).toBe(2);
    expect(countBonds([f(fire[0]!, false)], types).Fire).toBeUndefined();
    const grass = LINES.find(l => typesOf(l.id).join() === 'Grass')!; expect(countBonds([f(grass.id)], types).Grass).toBeUndefined();
    expect(countBonds([f('meowth', false), f('munchlax', false)], types).pickup).toBe(2);
    expect(countBonds([f('ditto'), f(fire[0]!), f(fire[1]!)], types).Fire).toBe(3); // 변신 fills the nearest step
    const on = awake({ Fire: 3, Water: 2, def: 2 }, { Fire: 10 }); expect(Object.keys(on).sort()).toEqual(['Fire', 'def']); expect(on.Fire!.v).toBeGreaterThan(awake({ Fire: 3 }, {}).Fire!.v);
  });
  it('도구, 작전, 사건 카드, 우두머리 and the foes all have names and pictures', () => {
    for (const i of ITEMS) { expect(koItem(i.id), i.id).toMatch(/[가-힣]/); for (const plus of [false, true]) expect(itemText({ id: i.id, plus }), i.id).not.toMatch(/[{}]|undefined/); }
    for (const p of PLANS) { expect(existsSync(`public/portraits/npc/${p.face}.png`), p.face).toBe(true); expect(p.text).toMatch(/[가-힣]/); expect(p.hp).toBeGreaterThan(15); if (p.type) expect(TYPES).toContain(p.type); }
    expect(plansFor(['Fire']).filter(p => p.startsWith('pro:'))).toEqual(['pro:Fire']);
    for (const c of CARDS) { expect(c.name).toMatch(/[가-힣]/); expect(c.text).toMatch(/[가-힣]/); for (const t of [...(c.up ?? []), ...(c.down ?? [])]) expect(TYPES).toContain(t); }
    for (const t of TYPES) for (const sp of Object.values(FOES[t]!)) { expect(species(sp)?.exists, sp).toBe(true); expect(existsSync(`public/town/follow/${sp}.png`), sp).toBe(true); }
    for (const b of BOSSES) { expect(existsSync(`public/town/follow/${b.id}.png`), b.id).toBe(true); expect(b.text).toMatch(/[가-힣]/); }
  });
  it('maps: every road leads from an entrance to the exit, with room to stand beside it', () => {
    for (const id of MAP_IDS) {
      const m = mapOf(id); expect(m.lanes.length, id).toBeGreaterThan(0);
      for (const l of m.lanes) { expect('AB').toContain(m.rows[l[0]![1]]![l[0]![0]]); expect(m.rows[l[l.length - 1]![1]]![l[l.length - 1]![0]]).toBe('Z'); for (let i = 1; i < l.length; i++) expect(Math.abs(l[i]![0] - l[i - 1]![0]) + Math.abs(l[i]![1] - l[i - 1]![1])).toBe(1); expect(l.length).toBeGreaterThan(10); }
      let open = 0; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.rows[y]![x] === '.') open++; expect(open, id).toBeGreaterThan(25);
    }
    expect(reachOf('bend', 'snp', 3, 3, 0).length).toBeGreaterThan(reachOf('bend', 'grd', 3, 3, 0).length); expect(reachOf('bend', 'grd', 3, 3, 1)).toContainEqual([3, 4]); expect(reachOf('bend', 'snp', 3, 3, 0, true).length).toBeGreaterThan(reachOf('bend', 'snp', 3, 3, 0).length);
  });
});

describe('오토배틀: a game', () => {
  it('draws its own types and pool; every type in play has enough Pokemon', () => {
    for (let s = 1; s <= 60; s++) {
      const g = newAuto(1, s * 97); expect(g.types.length).toBe(TYPES_IN_PLAY); expect(new Set(g.types).size).toBe(TYPES_IN_PLAY); expect(g.pool.length).toBe(POOL_KINDS.reduce((a, b) => a + b, 0));
      for (let gr = 1; gr <= 6; gr++) expect(g.pool.filter(id => lineOf(id).grade === gr).length).toBe(POOL_KINDS[gr]);
      for (const id of g.pool) expect(typesOf(id).some(t => g.types.includes(t)), id).toBe(true);
      for (const t of g.types) expect(g.pool.filter(id => typesOf(id).includes(t)).length, `${s} ${t}`).toBeGreaterThanOrEqual(TYPE_MIN);
      expect(MAP_IDS).toContain(g.map); expect(g.bosses.length).toBe(3); expect(g.picks[0]!.kind).toBe('plan'); expect(g.picks[0]!.opts.length).toBeGreaterThanOrEqual(7);
    }
    expect(drawPool(newAuto(1, 5).types, new Rng(1))).toEqual(drawPool(newAuto(1, 5).types, new Rng(1)));
    expect(JSON.stringify(newAuto(3, 99))).toBe(JSON.stringify(newAuto(3, 99))); expect(JSON.stringify(newAuto(3, 99))).not.toBe(JSON.stringify(newAuto(3, 100)));
  });
  it('nothing can be done before the 작전 is chosen; then the first shop stands', () => {
    const g = newAuto(1, 3); expect(buy(g, 0)).toBe('pick'); expect(reroll(g)).toBe('pick'); expect(fightBlock(g)).toBe('pick');
    expect(takePick(g, g.picks[0]!.opts.indexOf('wall'))).toBe(true);
    expect(g.plan).toBe('wall'); expect(g.hp).toBe(startHp('wall', 1)); expect(g.funds).toBe(fundsOf(1)); expect(g.shop.length).toBe(SLOTS[1]); expect(g.shop.every(id => id && lineOf(id).grade === 1)).toBe(true); expect(g.shopItem).toBeTruthy(); expect(g.upCost).toBe(upCosts(1)[0]);
  });
  it('funds: a round gives 3 + its number up to 11, and what is left is gone when the fight starts', () => {
    expect([1, 2, 5, 8, 9, 12].map(fundsOf)).toEqual([4, 5, 8, 11, 11, 11]);
    const g = start(); buy(g, 0); place(g, g.units[0]!, ...firstRoad(g)); const left = g.funds; expect(left).toBeGreaterThan(0);
    expect(beginFight(g)).toBe(true); expect(g.funds).toBe(0); settle(g, fightRound(g)); expect(g.round).toBe(2); expect(g.funds).toBe(fundsOf(2));
    const s = start(7, 'save'); buy(s, 0); place(s, s.units[0]!, ...firstRoad(s)); const kept = s.funds; beginFight(s); settle(s, fightRound(s)); expect(s.funds).toBe(fundsOf(2) + kept);
  });
  it('buying, selling, refreshing, locking, raising the shop', () => {
    const g = start(11); const id = g.shop[0]!, left = g.cards[id]!;
    const u = buy(g, 0) as Unit; expect(u.id).toBe(id); expect(g.funds).toBe(fundsOf(1) - priceOf(g, id)); expect(g.shop[0]).toBeNull(); expect(g.cards[id]).toBe(left - 1); expect(buy(g, 0)).toBe('no');
    expect(sell(g, u)).toBe(true); expect(g.funds).toBe(fundsOf(1) - 2 + 1); expect(g.cards[id]).toBe(left); expect(g.units.length).toBe(0);
    toggleLock(g, 1); const kept = g.shop[1]; const f = g.funds; expect(reroll(g)).toBe(true); expect(g.funds).toBe(f - 1); expect(g.shop[1]).toBe(kept); expect(g.shop[0]).not.toBeNull();
    g.free = 2; reroll(g); expect(g.funds).toBe(f - 1); expect(g.free).toBe(1);
    g.funds = 0; g.free = 0; expect(reroll(g)).toBe('funds'); expect(buy(g, 1)).toBe('funds');
    g.funds = 20; expect(upgrade(g)).toBe(true); expect(g.tier).toBe(2); expect(g.shop.length).toBe(SLOTS[2]); expect(g.upCost).toBe(upCosts(1)[1]); expect(g.shop[1]).toBe(kept);
    while (g.tier < 6) { g.funds = 20; upgrade(g); } expect(upgrade(g)).toBe('no'); expect(g.shop.length).toBe(SLOTS[6]);
    for (const row of ODDS.slice(1)) expect(row.reduce((a, b) => a + b, 0)).toBe(100);
    const seen = new Set<number>(); for (let i = 0; i < 60; i++) { rollShop(g, true); for (const s of g.shop) if (s) seen.add(lineOf(s).grade); } expect(seen.has(6)).toBe(true); expect(seen.has(1)).toBe(true);
  });
  it('the price of the next shop grade falls by one a round', () => {
    const g = start(5); g.tier = 3; g.upCost = upCosts(1)[2]!; const u = give(g, g.pool[0]!); place(g, u, ...firstRoad(g));
    beginFight(g); settle(g, noResult()); expect(g.upCost).toBe(4); beginFight(g); settle(g, noResult()); expect(g.upCost).toBe(3);
    expect(upCosts(8)[0]).toBeGreaterThan(upCosts(1)[0]!);
  });
  it('three of a kind are promoted once, items go along, and a free Pokemon of the next grade is owed', () => {
    const g = start(13), id = g.pool.find(x => lineOf(x).grade === 1)!;
    const a = give(g, id), b = give(g, id); a.items.push({ id: 'muscleband' }); expect(merge(g)).toEqual([]);
    place(g, b, ...firstRoad(g)); const c = give(g, id); c.items.push({ id: 'leftovers' }, { id: 'scopelens' });
    const up = merge(g); expect(up.length).toBe(1); expect(up[0]).toBe(b); expect(b.up).toBe(true); expect(b.f).toBe(true); expect(b.n).toBe(3); expect(g.units.length).toBe(1);
    expect(b.items.length).toBe(2); expect(g.bag.length).toBe(1); expect(g.picks[0]!.kind).toBe('promo'); expect(g.picks[0]!.opts.every(o => lineOf(o).grade <= 2)).toBe(true); expect(fightBlock(g)).toBe('pick');
    const got = takePick(g, 0) as Unit; expect(got.id).toBe(g.units[1]!.id); expect(g.picks.length).toBe(0);
    give(g, id); give(g, id); give(g, id); merge(g); expect(g.units.filter(u => u.id === id && u.up).length).toBe(2); // promoted ones never merge again
    expect(sell(g, b)).toBe(true); expect(g.cards[id]).toBe(COPIES[1]! + 3);
  });
  it('the third of a kind can be bought with a full bench', () => {
    const g = start(17), id = g.shop.find(Boolean)!; g.funds = 50;
    give(g, id); give(g, id); for (const o of g.pool.filter(x => x !== id).slice(0, BENCH - 2)) give(g, o); expect(benchOf(g).length).toBe(BENCH);
    const other = g.shop.findIndex(s => s && s !== id); if (other >= 0) expect(buy(g, other)).toBe('full');
    const r = buy(g, g.shop.indexOf(id)) as Unit; expect(r.up).toBe(true); expect(benchOf(g).length).toBe(BENCH - 1);
  });
  it('the field holds eight (nine with the cord), cells are road or open ground, two change places', () => {
    const g = start(19), m = mapOf(g.map), us = g.pool.slice(0, 10).map(id => give(g, id)), cells: [number, number][] = [];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.rows[y]![x] === '.') cells.push([x, y]);
    expect(place(g, us[0]!, 0, 0)).toBe('no'); expect(place(g, us[0]!, ...firstRoad(g, 0))).toBe('no');
    for (let i = 0; i < FIELD; i++) expect(place(g, us[i]!, ...cells[i]!, 1)).toBe(true);
    expect(place(g, us[8]!, ...cells[8]!)).toBe('cap'); expect(fieldCap(g)).toBe(FIELD);
    expect(place(g, us[8]!, ...cells[0]!)).toBe(true); expect(us[0]!.f).toBe(false); expect(us[8]!.f).toBe(true); expect(fieldOf(g).length).toBe(FIELD);
    expect(place(g, us[1]!, ...cells[2]!)).toBe(true); expect([us[2]!.x, us[2]!.y]).toEqual(cells[1]);
    us[1]!.items.push({ id: 'linkingcord' }); expect(fieldCap(g)).toBe(FIELD + 1); expect(place(g, us[0]!, ...cells[9]!)).toBe(true);
    expect(toBench(g, us[0]!)).toBe(true); expect(us[0]!.f).toBe(false); expect(new Set(benchOf(g).map(u => u.x)).size).toBe(benchOf(g).length);
  });
  it('도구: two a Pokemon, two the same make a 강화 one, some do something when thrown away', () => {
    const g = start(23), u = give(g, g.pool[0]!), v = give(g, g.pool[1]!);
    g.funds = 30; const it0 = g.shopItem!; expect(typeof buyItem(g)).toBe('object'); expect(g.bag[0]!.id).toBe(it0); expect(g.shopItem).toBeNull(); expect(buyItem(g)).toBe('no');
    g.bag = [{ id: 'muscleband' }, { id: 'leftovers' }, { id: 'scopelens' }];
    expect(equip(g, 0, u)).toBe(true); expect(equip(g, 0, u)).toBe(true); expect(equip(g, 0, u)).toBe('full'); expect(unequip(g, u, 0)).toBe(true); expect(g.bag.map(h => h.id)).toEqual(['scopelens', 'muscleband']);
    equip(g, 1, v); g.bag.push({ id: 'muscleband' }); fuse(g); expect(v.items).toEqual([{ id: 'muscleband' }]); equip(g, g.bag.findIndex(h => h.id === 'muscleband'), v); expect(v.items).toEqual([{ id: 'muscleband', plus: true }]); expect(g.bag.some(h => h.id === 'muscleband')).toBe(false);
    g.bag.push({ id: 'nugget' }, { id: 'nugget' }); fuse(g); expect(g.bag.filter(h => h.id === 'nugget')).toEqual([{ id: 'nugget', plus: true }]); g.bag = g.bag.filter(h => h.id !== 'nugget');
    g.bag = [{ id: 'nugget' }, { id: 'amuletcoin', plus: true }, { id: 'rarecandy' }]; const f = g.funds;
    expect(toss(g, null, 0)).toMatch(/자금/); expect(g.funds).toBe(f + 1); toss(g, null, 0); expect(g.next).toBe(4);
    expect(equip(g, 0, u)).toBe(true); expect(u.up).toBe(true); expect(g.bag.length).toBe(0); g.bag = [{ id: 'rarecandy' }]; expect(equip(g, 0, u)).toBe('up');
    const t = typesOf(v.id).find(x => g.types.includes(x))!; v.items = [{ id: 'blankplate' }]; toss(g, v, 0); expect(g.stacks[t]).toBe(3);
    g.bag = Array.from({ length: BAG }, () => ({ id: 'kingsrock', plus: true })); v.items = [{ id: 'lifeorb' }]; expect(unequip(g, v, 0)).toBe('full');
  });
  it('작전: each rule of its own', () => {
    let g = start(29, 'fast'); const u = give(g, g.pool[0]!); expect(planBlock(g)).toBeNull(); expect(usePlan(g, u)).toEqual([u]); expect(u.up).toBe(true); expect(planBlock(g)).toBe('used');
    g = start(29, 'twin'); const a = give(g, g.pool[0]!); a.items.push({ id: 'lifeorb' }); const c = (usePlan(g, a) as Unit[])[0]!; expect(c.id).toBe(a.id); expect(c.items).toEqual([{ id: 'lifeorb' }]); expect(c.items[0]).not.toBe(a.items[0]);
    g = start(29, 'sweep'); expect(planBlock(g)).toBe('funds'); g.funds = 9; const n = g.shop.filter(Boolean).length; expect((usePlan(g) as Unit[]).length).toBe(n); expect(g.funds).toBe(0); expect(g.shop.every(s => s === null)).toBe(true);
    g = start(29, 'mix'); expect(planBlock(g)).toBe('no');
    const seedOf = (p: string) => { for (let s = 1; s < 400; s++) if (newAuto(1, s).picks[0]!.opts.includes(p)) return s; return 0; };
    g = start(seedOf('pro:Water'), 'pro:Water'); const f = g.funds; const got = usePlan(g) as Unit[]; expect(typesOf(got[0]!.id)).toContain('Water'); expect(g.funds).toBe(f - 1); usePlan(g); expect(g.funds).toBe(f - 3);
    g = start(seedOf('pro:Electric'), 'pro:Electric'); const el = g.pool.find(id => typesOf(id).includes('Electric') && lineOf(id).grade >= 3)!; g.shop[0] = el; g.shop[1] = el; expect(priceOf(g, el)).toBe(1); buy(g, 0); expect(priceOf(g, el)).toBe(3);
    g = start(seedOf('pro:Rock'), 'pro:Rock'); const rk = g.pool.find(id => typesOf(id).includes('Rock'))!; g.funds = 99; for (let i = 0; i < 4; i++) { g.shop[0] = rk; buy(g, 0); g.units = []; g.picks = []; } expect(g.next).toBe(3);
  });
  it('a round: the fight is the same after a reload, HP falls by who got through (10 at most outside 우두머리 rounds)', () => {
    const g = start(31); const u = give(g, g.pool[0]!); place(g, u, ...firstRoad(g), 2); expect(beginFight(g)).toBe(true); expect(g.busy).toBe(true); expect(buy(g, 0)).toBe('busy');
    const again = cleanAuto(JSON.parse(JSON.stringify(g)))!; expect(again).not.toBeNull(); const r1 = fightRound(g), r2 = fightRound(again); expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
    const hp = g.hp; const note = settle(g, noResult({ leaks: 30, cost: 30, clean: false })); expect(note.lost).toBe(LEAK_CAP); expect(g.hp).toBe(hp - LEAK_CAP); expect(g.round).toBe(2); expect(g.busy).toBeUndefined();
    g.round = 6; expect(roundKind(6)).toBe('boss'); beginFight(g); settle(g, noResult({ leaks: 1, cost: 12, clean: false })); expect(g.hp).toBe(hp - LEAK_CAP - 12);
    g.hp = 3; beginFight(g); settle(g, noResult({ leaks: 5, cost: 5, clean: false })); expect(g.over).toBe(true); expect(g.won).toBe(false); expect(g.held).toBe(6); expect(cleanAuto(JSON.parse(JSON.stringify(g)))).toBeNull();
  });
  it('사건 카드 come before rounds 3, 7 and 10; a rule card stays for the game', () => {
    const g = start(37); const u = give(g, g.pool[0]!); place(g, u, ...firstRoad(g));
    for (let r = 1; r < 11; r++) { expect(g.round).toBe(r); if (CARD_ROUNDS.includes(r)) { expect(g.picks[0]!.kind).toBe('card'); expect(g.picks[0]!.opts.length).toBe(3); const i = g.picks[0]!.opts.findIndex(o => CARDS.find(c => c.id === o)!.rule); takePick(g, i < 0 ? 0 : i); } while (g.picks.length) takePick(g, 0); beginFight(g); settle(g, noResult()); }
    expect(g.rules.length).toBeGreaterThan(0); expect(new Set(g.rules).size).toBe(g.rules.length);
  });
  it('축적: what an awake 유대 gains from a fight, doubled or halved by the weather, capped', () => {
    const g = start(41), fire = g.types.includes('Fire'); if (!fire) g.types[0] = 'Fire';
    const ids = LINES.filter(l => typesOf(l.id).includes('Fire')).slice(0, 3).map(l => l.id); g.pool.push(...ids); const us = ids.map(id => give(g, id)), m = mapOf(g.map); let k = 0;
    for (let y = 0; y < m.h && k < 3; y++) for (let x = 0; x < m.w && k < 3; x++) if (m.rows[y]![x] === '.') place(g, us[k++]!, x, y);
    expect(countsOf(g).Fire).toBe(3); expect(bondsOf(g).Fire!.step).toBe(1);
    const s: Setup = setupOf(g), kills = Array.from({ length: 5 }, () => ({ by: us[0]!.u, kind: 'grunt' as const }));
    expect(gainsOf(g, s, noResult({ kills }), true).Fire).toBe(5); expect(g.stacks.Fire).toBe(5);
    g.rules = ['sun']; expect(gainsOf(g, s, noResult({ kills }), true).Fire).toBe(10); g.rules = ['rain']; expect(gainsOf(g, s, noResult({ kills }), true).Fire).toBe(3);
    g.rules = []; expect(gainsOf(g, s, noResult({ kills: Array.from({ length: 80 }, () => kills[0]!) }), true).Fire).toBe(12);
    expect(bondOf('Fire').v[1]).toBeGreaterThan(0);
  });
  it('the game is won after round 12; the hidden round opens only with enough 축적', () => {
    const g = start(43); const u = give(g, g.pool[0]!); place(g, u, ...firstRoad(g)); g.round = ROUNDS; expect(hiddenOpen(g)).toBe(false);
    beginFight(g); settle(g, noResult()); expect(g.over).toBe(true); expect(g.won).toBe(true); expect(g.held).toBe(ROUNDS); expect(g.tp).toBeGreaterThan(roundPay(g, ROUNDS, true));
    const h = start(43); const ts = h.types.slice(0, 2), ids = ts.flatMap(t => h.pool.filter(id => typesOf(id).includes(t)).slice(0, 4)), m = mapOf(h.map); let k = 0; const us = [...new Set(ids)].slice(0, 8).map(id => give(h, id));
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.rows[y]![x] === '.' && k < us.length) place(h, us[k++]!, x, y);
    for (const t of ts) h.stacks[t] = 80; h.round = ROUNDS; expect(Object.keys(bondsOf(h)).filter(b => ts.includes(b)).length).toBe(2); expect(hiddenOpen(h)).toBe(true);
    beginFight(h); settle(h, noResult()); expect(h.over).toBe(false); expect(h.hidden).toBe(true); expect(h.round).toBe(HIDDEN_ROUND); expect(waveOf(h.seed, HIDDEN_ROUND, h.foes, h.bosses, 1).boss).toBe(h.bosses[2]);
    beginFight(h); settle(h, noResult({ leaks: 1, cost: 99, clean: false })); expect(h.over).toBe(true); expect(h.won).toBe(true); expect(h.hiddenWon).toBe(false); // losing the hidden round keeps the win
  });
  it('giving up ends the game with what was earned', () => { const g = start(47); g.tp = 300; g.held = 4; giveUp(g); expect(g.over).toBe(true); expect(g.won).toBe(false); expect(g.tp).toBe(300); });
  it('pay: more for later and cleaner rounds and higher levels', () => {
    const g = start(53), h = start(53, 'wall', 5); expect(roundPay(g, 2, true)).toBeGreaterThan(roundPay(g, 2, false)); expect(roundPay(g, 12, true)).toBeGreaterThan(roundPay(g, 6, true)); expect(roundPay(g, 6, true)).toBeGreaterThan(roundPay(g, 4, true)); expect(roundPay(h, 3, true)).toBe(roundPay(g, 3, true) * 2);
  });
  it('records: best round by level, clears, 작전 used, the 유대 seen awake; levels open one past the highest cleared', () => {
    const meta = {} as Meta; expect(levelsOpen(meta)).toBe(1);
    const g = start(59); g.held = 7; g.seen = ['Fire:1']; g.over = true; g.won = false; noteAuto(meta, g); expect(meta.auto).toEqual({ best: { 1: 7 }, plays: 1, dex: ['Fire:1'] });
    const w = start(59); w.held = 12; w.seen = ['Fire:1', 'def:1']; w.over = true; w.won = true; w.hiddenWon = true; noteAuto(meta, w);
    expect(meta.auto).toEqual({ best: { 1: 12 }, plays: 2, dex: ['Fire:1', 'def:1'], clears: { 1: 1 }, plans: { wall: 1 }, top: 1, hidden: 1 }); expect(levelsOpen(meta)).toBe(2);
  });
  it('a kept game: anything broken or from the old game is dropped', () => {
    const g = start(61); buy(g, 0); expect(cleanAuto(JSON.parse(JSON.stringify(g)))).toEqual(g);
    expect(cleanAuto(null)).toBeNull(); expect(cleanAuto({ v: 1, grade: 'poke', p: [] })).toBeNull(); expect(cleanAuto({ ...g, map: 'x' })).toBeNull(); expect(cleanAuto({ ...g, plan: 'nope' })).toBeNull();
    expect(cleanAuto({ ...g, units: [{ ...g.units[0]!, id: 'missingno' }] })).toBeNull(); expect(cleanAuto({ ...g, units: [{ ...g.units[0]!, f: true, x: 0, y: 0 }] })).toBeNull(); expect(cleanAuto({ ...g, bag: [{ id: 'masterball' }] })).toBeNull();
    const fresh = newAuto(2, 5); expect(cleanAuto(JSON.parse(JSON.stringify(fresh)))).toEqual(fresh);
  });
});

describe('오토배틀: the fight', () => {
  const lone = (g: Auto, id: string, up = false, n = 3, d: 0 | 1 | 2 | 3 = 2) => { if (!g.pool.includes(id)) g.pool.push(id); const u = give(g, id, up); const [x, y] = firstRoad(g, n), [px, py] = firstRoad(g, n - 1); place(g, u, x, y, px > x ? 0 : py > y ? 1 : px < x ? 2 : 3); void d; return u; };
  it('is the same for the same setup, ends, and tells who did what', () => {
    const g = start(71); g.round = 3; const u = lone(g, LINES.find(l => l.pos === 'def' && l.grade === 2)!.id); const s = setupOf(g), a = runFight(s), b = runFight(JSON.parse(JSON.stringify(s)));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b)); expect(a.kills.length + a.leaks).toBe(s.wave.spawns.length); expect(a.kills.length).toBeGreaterThan(0); expect(a.dealt[u.u]).toBeGreaterThan(0); expect(a.blocks[u.u]).toBeGreaterThan(0); expect(a.secs).toBeLessThanOrEqual(s.wave.limit);
    const f = openFight(s); let n = 0, spawns = 0; while (!f.done && n++ < 5000) for (const e of stepFight(f)) if (e.k === 'spawn') spawns++; expect(f.done).toBe(true); expect(spawns).toBe(s.wave.spawns.length);
  });
  it('nobody on the field: everybody gets through', () => { const g = start(73); const s = setupOf(g), r = runFight(s); expect(r.kills.length).toBe(0); expect(r.leaks).toBe(s.wave.spawns.length); expect(r.clean).toBe(false); });
  it('a promoted Pokemon, a higher grade and an item each do more', () => {
    const dealt = (id: string, up: boolean, items: string[] = [], round = 3) => { const g = start(79); g.round = round; const u = lone(g, id, up); u.items = items.map(i => ({ id: i })); const r = runFight(setupOf(g)); return r.kills.length * 1000 + (r.dealt[u.u] ?? 0) / 1000; };
    expect(dealt('machop', true, [], 5)).toBeGreaterThan(dealt('machop', false, [], 5)); expect(dealt('machop', false, ['muscleband', 'scopelens'], 5)).toBeGreaterThanOrEqual(dealt('machop', false, [], 5));
  });
  it('an awake 유대 changes the fight (바위: shields that break; 물: more HP)', () => {
    const g = start(83); g.types = [...new Set(['Rock', 'Water', ...g.types])].slice(0, TYPES_IN_PLAY); g.round = 9;
    const rocks = LINES.filter(l => typesOf(l.id).includes('Rock')).slice(0, 3).map(l => l.id); g.pool.push(...rocks);
    const us = rocks.map((id, i) => { const u = give(g, id); place(g, u, ...firstRoad(g, 3 + i), 2); return u; }); expect(bondsOf(g).Rock?.step).toBe(1);
    const s = setupOf(g), f = openFight(s); expect(f.units.every(u => u.sh > 0)).toBe(true); const r = runFight(s); expect(r.shieldBreaks).toBeGreaterThan(0);
    const bare = { ...s, bonds: {} }, f2 = openFight(bare); expect(f2.units.every(u => u.sh === 0)).toBe(true); void us;
    const w = openFight({ ...s, bonds: { Water: { step: 1, v: 35, w: 0, n: 3 } } }), isWater = (id: string) => typesOf(id).includes('Water');
    for (const u of w.units) expect(u.max > f2.units.find(o => o.key === u.key)!.max).toBe(isWater(u.id));
  });
  it('the 우두머리 comes on its rounds, with its escorts when hurt', () => {
    const g = start(89); g.round = 6; const w = waveOf(g.seed, 6, g.foes, g.bosses, mapOf(g.map).lanes.length); expect(w.kind).toBe('boss'); expect(w.spawns.filter(s => s.kind === 'boss').length).toBe(1); expect(w.boss).toBe(g.bosses[0]);
    for (const id of g.pool.filter(x => lineOf(x).grade >= 5).slice(0, 6)) give(g, id, true); layOut(g, g.units.slice(0, 8)); expect(fieldOf(g).length).toBeGreaterThan(4);
    const s = setupOf(g), f = openFight(s); let roar = 0, n = 0; while (!f.done && n++ < 5000) for (const e of stepFight(f)) if (e.k === 'field' && e.what === 'roar') roar++;
    expect(roar).toBeGreaterThan(0); expect(f.foes.length).toBeGreaterThan(s.wave.spawns.length);
    for (let r = 1; r <= HIDDEN_ROUND; r++) { const x = waveOf(5, r, ['Fire', 'Water', 'Grass'], g.bosses, 2); expect(x.spawns.length).toBeGreaterThan(0); expect(x.spawns.every(sp => sp.t < x.limit * 0.6 && sp.lane < 2)).toBe(true); expect(JSON.stringify(x)).toBe(JSON.stringify(waveOf(5, r, ['Fire', 'Water', 'Grass'], g.bosses, 2))); }
  });
  it('the careful bot lays a team out on the road and beside it', () => {
    const g = start(97); for (const id of g.pool.slice(0, 12)) give(g, id); layOut(g, g.units.slice(0, 8));
    expect(fieldOf(g).length).toBe(8); expect(new Set(fieldOf(g).map(u => u.y * 100 + u.x)).size).toBe(8);
    for (const u of fieldOf(g)) expect(isRoad(g.map, u.x, u.y)).toBe(['def', 'grd', 'van', 'spc'].includes(lineOf(u.id).pos));
  });
});

describe('오토배틀: whole games', () => {
  it('both bots play a game to its end by the rules', () => {
    for (const how of ['careful', 'casual'] as const) for (let s = 0; s < 3; s++) {
      const g = playAuto(1 + s, 500 + s * 31, how); expect(g.over).toBe(true); expect(g.held).toBeGreaterThan(0); expect(g.hp).toBeGreaterThanOrEqual(0); expect(g.tp).toBeGreaterThan(0);
      expect(fieldOf(g).length).toBeLessThanOrEqual(FIELD + 1); expect(benchOf(g).length).toBeLessThanOrEqual(BENCH); expect(g.bag.length).toBeLessThanOrEqual(BAG + 3);
      for (const [id, n] of Object.entries(g.cards)) expect(n, id).toBeGreaterThanOrEqual(0);
    }
    expect(JSON.stringify(playAuto(1, 77, 'careful'))).toBe(JSON.stringify(playAuto(1, 77, 'careful')));
  });
  it('a careful game beats a careless one', () => {
    let a = 0, b = 0; for (let s = 0; s < 6; s++) { a += playAuto(1, 900 + s * 13, 'careful').held; b += playAuto(1, 900 + s * 13, 'casual').held; } expect(a).toBeGreaterThan(b);
  });
  it('a prep can be played step by step', () => { const g = start(101); botPrep(g, 'careful', new Rng(1)); expect(fightBlock(g)).toBeNull(); expect(g.funds).toBeLessThanOrEqual(1); });
  it.runIf(process.env.AUTOBAL)('balance', () => {
    const N = +(process.env.N ?? 100), how = process.env.CASUAL ? 'casual' : 'careful', level = +(process.env.LEVEL ?? 1), off = +(process.env.OFF ?? 0), plan = process.env.PLAN;
    let clears = 0, rounds = 0, hp = 0, tp = 0, hid = 0, hidWon = 0, stacks = 0, tier = 0, ups = 0; const byPlan: Record<string, [number, number]> = {}, byBond: Record<string, [number, number]> = {}, died: Record<number, number> = {}, byMap: Record<string, [number, number]> = {};
    for (let i = 0; i < N; i++) {
      const g = playAuto(level, 1000 + off + i * 7919, how, plan); if (g.won) clears++; rounds += g.held; hp += g.hp; tp += g.tp; if (g.hidden) hid++; if (g.hiddenWon) hidWon++;
      const p = (byPlan[g.plan] ??= [0, 0]); p[1]++; if (g.won) p[0]++; const mp = (byMap[g.map] ??= [0, 0]); mp[1]++; if (g.won) mp[0]++;
      for (const k of Object.keys(bondsOf(g))) { const x = (byBond[k] ??= [0, 0]); x[1]++; if (g.won) x[0]++; }
      if (!g.won) died[g.round] = (died[g.round] ?? 0) + 1; stacks += g.types.reduce((a, t) => a + (g.stacks[t] ?? 0), 0); tier += g.tier; ups += fieldOf(g).filter(u => u.up).length;
    }
    const pct = (v: [number, number]) => `${v[0]}/${v[1]}`;
    console.log(`${how} L${level} N=${N}: clear ${((100 * clears) / N).toFixed(0)}%  rounds ${(rounds / N).toFixed(1)}  hp left ${(hp / N).toFixed(1)}  tp ${(tp / N).toFixed(0)}  hidden opened ${hid} won ${hidWon}  type 축적 ${(stacks / N).toFixed(0)}  shop ${(tier / N).toFixed(1)}  promoted ${(ups / N).toFixed(1)}`);
    console.log('lost in round', JSON.stringify(died)); console.log('map ', Object.entries(byMap).sort().map(([k, v]) => `${k} ${pct(v)}`).join('  '));
    console.log('작전', Object.entries(byPlan).sort().map(([k, v]) => `${k} ${pct(v)}`).join('  ')); console.log('유대', Object.entries(byBond).sort().map(([k, v]) => `${k} ${pct(v)}`).join('  '));
  }, 900000);
});
