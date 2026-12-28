// 포켓몬 오토배틀 (위수 협의 방식): the rules of a game, the fight on the shared battle (game/games/front) behind the arena seam, the bots.
// Balance: AUTOBAL=1 [N=40] [OFF=0] [CASUAL=1 | RANDOM=1] [LEVEL=1] [PLAN=wall] npx vitest run tests/autobattle.test.ts -t balance
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { koItem, koSpecies, species, TYPES } from '../src/game/dex';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';
import { cellAt, FOES, mapH, mapProblem, mapW, MON_LIST, MONS, routeCells, SUBS } from '../src/game/games/front';
import frontMons from '../src/data/frontmons.json';
import mazeMons from '../src/data/mazemons.json';
import {
  awake, BAG, beginFight, BENCH, benchOf, BUY, BONDS, bondOf, bondsOf, bondText, buy, buyItem, canStand, CARD_ROUNDS, cardRounds, CARDS, cleanAuto, COPIES, countBonds, countsOf, DEX_ALL, drawFoes, drawPool, equip, FIELD, fieldCap, fieldOf,
  FIELDS, fightBlock, fightRound, foeHp, formOf, fundsOf, fuse, gainsOf, giveUp, HIDDEN_ROUND, HIDDEN_STACKS, hiddenOpen, isRoad, ITEMS, itemText, LEAK_CAP, levelsOpen, limitOf, lineOf, LINES, LIVE_MARKS, MAP_IDS, mapOf, MARKS, memberK, merge, newAuto, noteAuto,
  ODDS, openFight, PAY, place, planBlock, planCost, planOf, planText, PLANS, plansFor, playable, POOL_MAX, POS_IDS, priceOf, QUICK_PAY, QUICK_ROUNDS, reachOf, reroll, rollShop, roundKind, roundPay, ROUNDS, runFight, sell, settle, setupOf, SLOTS, startHp, statsOf, stepFight, stepIn, still,
  stepOf, stepsFor, takePick, handOver, toBench, toggleLock, toss, TYPE_KINDS, typesInPlay, typesOf, unequip, upCosts, upgrade, usePlan, walkOf, waveNow, waveOf, type Auto, type Dir, type Result, type Setup, type Unit,
} from '../src/game/games/auto';
import { autoLay, layOut, playAuto, playDuo } from '../src/game/games/auto/bot';
import { mergeSaves } from '../src/game/saveSync';
import { compactSave } from '../src/game/saveSize';
import { ACHIEVEMENTS } from '../src/game/achievements';
import { GAMES, MACHINE_GAMES } from '../src/game/games/common';
import { HOWTO } from '../src/game/games/howto';
import { MAPS as FRONT_MAPS } from '../src/game/games/front';
import type { SaveSlot } from '../src/game/types';

const start = (seed = 7, plan = 'wall', level = 1): Auto => { const g = newAuto(level, seed); takePick(g, g.picks[0]!.opts.indexOf(plan)); return g; };
/** Put a Pokemon straight on the bench (as if bought for nothing). */
const give = (g: Auto, id: string, up = false): Unit => { if (!g.pool.includes(id)) { g.pool.push(id); g.cards[id] ??= COPIES[lineOf(id).grade]!; } let x = 0; while (g.units.some(u => !u.f && u.x === x)) x++; const u: Unit = { u: g.uid++, id, up, n: up ? 3 : 1, f: false, x, y: 0, d: 0, items: [] }; g.units.push(u); return u; };
/** The cells a Pokemon may stand on in this game's field, those on the road in the order foes walk them. */
const spots = (g: Auto, id: string): [number, number][] => { const m = mapOf(g.map), road = routeCells(m.routes[0]!).filter(([x, y]) => canStand(g.map, id, x, y)), out: [number, number][] = [...road]; for (let y = 0; y < mapH(m); y++) for (let x = 0; x < mapW(m); x++) if (canStand(g.map, id, x, y) && !road.some(c => c[0] === x && c[1] === y)) out.push([x, y]); return out; };
const free = (g: Auto, id: string, n = 0): [number, number] => spots(g, id).filter(([x, y]) => !fieldOf(g).some(u => u.x === x && u.y === y))[n]!;
/** Stand a Pokemon on the road (n cells along what it may stand on), facing the way the foes come from. */
const stand = (g: Auto, u: Unit, n = 2) => { const m = mapOf(g.map), road = routeCells(m.routes[0]!), [x, y] = spots(g, u.id)[n]!, i = road.findIndex(c => c[0] === x && c[1] === y), [px, py] = i > 0 ? road[i - 1]! : [x - 1, y]; return place(g, u, x, y, (px > x ? 0 : py > y ? 1 : px < x ? 2 : 3) as Dir); };
const noResult = (over: Partial<Result> = {}): Result => ({ leaks: 0, cost: 0, secs: 30, clean: true, kills: [], casts: {}, big: {}, downs: [], blocks: {}, hits: {}, healed: 0, standing: [], dealt: {}, ...over });
const holder = (grade?: number) => LINES.find(l => l.pos === 'defender' && (!grade || l.grade === grade))!.id;
const SHEETS = { ...(frontMons as object), ...(mazeMons as object) } as Record<string, unknown>;

describe('오토배틀: what there is', () => {
  it('who can be bought is the shared battle\'s roster, with a grade, forms that have a picture and a name', () => {
    expect(LINES.length).toBe(MON_LIST.length); expect(LINES.length).toBeGreaterThanOrEqual(30);
    for (const l of LINES) {
      expect(MONS[l.id], l.id).toBeTruthy(); expect(POS_IDS).toContain(l.pos); expect(l.pos).toBe(SUBS[l.sub]!.pos); expect(l.grade >= 1 && l.grade <= 6).toBe(true);
      for (const sp of [formOf(l.id, false), formOf(l.id, true)]) { expect(species(sp)?.exists, sp).toBe(true); expect(koSpecies(sp), sp).toMatch(/[가-힣]/); expect(SHEETS[sp], `sheet ${sp}`).toBeTruthy(); }
      expect(formOf(l.id, true)).toBe(l.top); expect(typesOf(l.id).length).toBeGreaterThan(0);
      const s = statsOf(l.id, false), p = statsOf(l.id, true); expect(s.hp).toBeGreaterThan(100); expect(p.hp).toBeGreaterThan(s.hp * 1.3); expect(p.atk).toBeGreaterThan(s.atk * 1.3);
    }
    for (let gr = 1; gr <= 6; gr++) expect(LINES.filter(l => l.grade === gr).length, `grade ${gr}`).toBeGreaterThanOrEqual(3);
    for (const p of POS_IDS) expect(LINES.filter(l => l.pos === p).length, p).toBeGreaterThanOrEqual(2);
    for (const m of LIVE_MARKS) expect(LINES.filter(l => (MARKS[l.id] ?? []).includes(m)).length, m).toBeGreaterThanOrEqual(bondOf(m).at[0]!);
  });
  it('a dearer Pokemon is stronger in the fight', () => {
    const k = (gr: number) => { const l = LINES.find(x => x.grade === gr)!; return memberK({ bonds: {}, plan: 'wall', rules: [], units: [] }, { key: 1, id: l.id, up: false, x: 0, y: 0, items: [] }); };
    expect(k(1).atk ?? 0).toBe(0); for (let gr = 1; gr < 6; gr++) { expect(k(gr + 1).atk!).toBeGreaterThan(k(gr).atk ?? 0); expect(k(gr + 1).hp!).toBeGreaterThan(k(gr).hp ?? 0); }
  });
  it('유대: 18 types, 8 positions and the marks, each with words for every step', () => {
    expect(BONDS.filter(b => b.kind === 'type').map(b => b.id).sort()).toEqual([...TYPES].sort()); expect(BONDS.filter(b => b.kind === 'pos').map(b => b.id).sort()).toEqual([...POS_IDS].sort());
    for (const b of BONDS) {
      expect(b.text.length, b.id).toBe(b.at.length); expect(b.grow, b.id).toMatch(/[가-힣]/);
      for (let s = 1; s <= b.at.length; s++) for (const st of [0, 50, 999]) { const t = bondText(b.id, s, st); expect(t, b.id).toMatch(/[가-힣]/); expect(t, b.id).not.toMatch(/[{}]|NaN|undefined/); }
      if (b.kind === 'type') expect(b.at).toEqual([3, 6]);
    }
    expect(stepOf('Fire', 2)).toBe(0); expect(stepOf('Fire', 3)).toBe(1); expect(stepOf('Fire', 6)).toBe(2); expect(stepOf('Fire', 2, { Fire: [2, 4] })).toBe(1); expect(stepOf('Fire', 4, { Fire: [2, 4] })).toBe(2);
    expect(stepsFor(9)).toEqual([3, 6]); expect(stepsFor(7)).toEqual([3, 6]); expect(stepsFor(5)).toEqual([2, 4]); expect(stepsFor(3)).toEqual([2, 3]);
    expect(DEX_ALL.length).toBeGreaterThanOrEqual(18 * 2 + 8); expect(new Set(DEX_ALL).size).toBe(DEX_ALL.length);
  });
  it('every number an awake 유대 or a 도구 adds is one the shared battle reads', () => {
    const known = new Set('hp atk def aspd block crit dr dodge regen thorns pierce skillK stab lowAtk moxie noHeal hitHeal splash hitBlocked farK freeK burstK chain chainK zap ramp rampMax after leech slow slowT weaken weakenT bard cheer cover fear snare sturdy grace lens openK openT'.split(' '));
    const ids = LINES.map(l => l.id), units = ids.slice(0, 8).map((id, i) => ({ key: i, id, up: i % 2 === 0, x: i * 2, y: 0, items: ITEMS.slice(i * 2, i * 2 + 2).map(it => ({ id: it.id })) }));
    for (const step of [1, 2]) {
      const bonds = Object.fromEntries(BONDS.map(b => [b.id, { step: Math.min(step, b.at.length), v: 20, w: 10, n: 6 }]));
      for (const id of ids) for (const up of [false, true]) for (const it of ITEMS) {
        const k = memberK({ bonds, plan: 'mix', rules: ['fog'], units }, { key: 99, id, up, x: 9, y: 9, items: [{ id: it.id, plus: step === 2 }] });
        for (const [name, n] of Object.entries(k)) { expect(known.has(name), name).toBe(true); expect(Number.isFinite(n), `${id} ${name}`).toBe(true); }
      }
    }
    const bare = memberK({ bonds: {}, plan: 'wall', rules: [], units: [] }, { key: 1, id: LINES.find(l => l.grade === 1)!.id, up: false, x: 0, y: 0, items: [] }); expect(bare).toEqual({});
  });
  it('a bond counts different Pokemon on the field, in-play types only; some marks count the bench', () => {
    const types = ['Fire', 'Water', 'Normal'], f = (id: string, field = true) => ({ id, up: false, field });
    const fire = LINES.filter(l => typesOf(l.id).includes('Fire')).map(l => l.id);
    expect(countBonds([f(fire[0]!), f(fire[0]!), f(fire[1]!)], types).Fire).toBe(2);
    expect(countBonds([f(fire[0]!, false)], types).Fire).toBeUndefined();
    const grass = LINES.find(l => typesOf(l.id).includes('Grass') && !typesOf(l.id).some(t => types.includes(t)))!; expect(countBonds([f(grass.id)], types).Grass).toBeUndefined();
    expect(countBonds([f(fire[0]!)], types)[lineOf(fire[0]!).pos]).toBe(1);
    if (LIVE_MARKS.includes('luck')) { const lucky = LINES.filter(l => (MARKS[l.id] ?? []).includes('luck')).map(l => l.id); expect(countBonds([f(lucky[0]!, false), f(lucky[1]!, false)], types).luck).toBe(2); }
    const on = awake({ Fire: 3, Water: 2, defender: 2 }, { Fire: 10 }); expect(Object.keys(on).sort()).toEqual(['Fire', 'defender']); expect(on.Fire!.v).toBeGreaterThan(awake({ Fire: 3 }, {}).Fire!.v);
    expect(Object.keys(awake({ Water: 2 }, {}, { Water: [2, 4] }))).toEqual(['Water']);
  });
  it('도구, 작전 and 사건 카드 all have names, words and pictures', () => {
    for (const i of ITEMS) { expect(koItem(i.id), i.id).toMatch(/[가-힣]/); for (const plus of [false, true]) { expect(itemText({ id: i.id, plus }), i.id).not.toMatch(/[{}]|undefined/); expect(itemText({ id: i.id, plus }), i.id).toMatch(/[가-힣]/); } }
    for (const p of PLANS) { expect(existsSync(`public/portraits/npc/${p.face}.png`), p.face).toBe(true); expect(p.text).toMatch(/[가-힣]/); expect(p.hp).toBeGreaterThan(15); if (p.type) expect(TYPES).toContain(p.type); }
    expect(plansFor(['Fire']).filter(p => p.startsWith('pro:'))).toEqual(['pro:Fire']);
    for (const c of CARDS) { expect(c.name).toMatch(/[가-힣]/); expect(c.text).toMatch(/[가-힣]/); for (const t of [...(c.up ?? []), ...(c.down ?? [])]) expect(TYPES).toContain(t); }
  });
  it('fields: in the shared battle\'s form, with ground on the road for those who hold it and 언덕 beside it for those who shoot', () => {
    expect(MAP_IDS.length).toBeGreaterThanOrEqual(3); expect(new Set(MAP_IDS).size).toBe(MAP_IDS.length);
    for (const f of FIELDS) {
      expect(mapProblem(f), f.id).toBeNull(); expect(f.ko).toMatch(/[가-힣]/); let ground = 0, high = 0;
      for (let y = 0; y < mapH(f); y++) for (let x = 0; x < mapW(f); x++) { const c = cellAt(f, x, y); if (c.put === 'ground') ground++; if (c.put === 'high') high++; }
      expect(ground, f.id).toBeGreaterThanOrEqual(9); expect(high, f.id).toBeGreaterThanOrEqual(12);
      for (const r of f.routes) expect(routeCells(r).filter(([x, y]) => cellAt(f, x, y).put === 'ground').length, f.id).toBeGreaterThanOrEqual(6);
    }
    const g = start(3), m = mapOf(g.map), sn = LINES.find(l => l.pos === 'sniper')!.id, df = holder(), hi = spots(g, sn)[0]!, lo = spots(g, df)[0]!;
    expect(cellAt(m, ...hi).put).toBe('high'); expect(cellAt(m, ...lo).put).toBe('ground'); expect(isRoad(g.map, ...lo)).toBe(true); expect(canStand(g.map, sn, ...lo)).toBe(false); expect(canStand(g.map, df, ...hi)).toBe(false);
    expect(reachOf(g.map, sn, true, ...hi, 0).length).toBeGreaterThan(reachOf(g.map, df, true, ...lo, 0).length);
  });
  it('rounds: every wave is made of the shared battle\'s foes, the same for the same seed, with the 우두머리 on its rounds', () => {
    for (let s = 1; s <= 30; s++) {
      const foes = drawFoes(new Rng(s)); expect(foes.packs.length).toBe(6); expect(new Set(foes.packs).size).toBe(6); expect(foes.elites.length).toBe(3); expect(new Set(foes.bosses).size).toBe(3);
      for (const sp of foes.packs) expect(FOES[sp]!.tier).toBe(1); for (const sp of foes.elites) expect(FOES[sp]!.tier).toBe(2); for (const sp of foes.bosses) expect(FOES[sp]!.tier).toBe(3);
      expect(foes.packs.some(sp => FOES[sp]!.fly)).toBe(true);
      for (let r = 1; r <= HIDDEN_ROUND; r++) for (const routes of [1, 2]) {
        const w = waveOf(s * 31, r, foes, routes, 1); expect(JSON.stringify(w)).toBe(JSON.stringify(waveOf(s * 31, r, foes, routes, 1))); expect(w.total).toBeGreaterThan(0); expect(w.kind).toBe(roundKind(r));
        for (const x of w.waves) { expect(FOES[x.sp], x.sp).toBeTruthy(); expect(x.route).toBeLessThan(routes); expect(x.t + x.gap * (x.n - 1)).toBeLessThan(w.limit * 0.75); }
        expect(w.waves.filter(x => FOES[x.sp]!.tier === 3).map(x => x.sp)).toEqual(w.kind === 'boss' ? [foes.bosses[r === 6 ? 0 : r === ROUNDS ? 1 : 2]] : []);
        if (w.kind === 'elite') expect(w.waves.some(x => FOES[x.sp]!.tier === 2)).toBe(true);
      }
      expect(waveOf(5, 9, foes, 1, 6).hp).toBeGreaterThan(waveOf(5, 9, foes, 1, 1).hp); expect(waveOf(5, 9, foes, 1, 1).hp).toBeGreaterThan(waveOf(5, 3, foes, 1, 1).hp); expect(waveOf(5, 9, foes, 1, 1, ['horde']).total).toBeGreaterThan(waveOf(5, 9, foes, 1, 1).total);
    }
  });
});

describe('오토배틀: a game', () => {
  it('draws its own types and pool; every type in play has enough Pokemon for both of its steps', () => {
    const all = playable(); expect(all.length).toBeGreaterThanOrEqual(6); const seen = new Set<string>();
    for (let s = 1; s <= 60; s++) {
      const g = newAuto(1, s * 97); expect(g.types.length).toBe(typesInPlay(all.length)); expect(new Set(g.types).size).toBe(g.types.length); expect(g.pool.length).toBeLessThanOrEqual(POOL_MAX); expect(g.pool.length).toBeGreaterThanOrEqual(15);
      for (const t of g.types) { seen.add(t); expect(all).toContain(t); const kinds = g.pool.filter(id => typesOf(id).includes(t)).length; expect(kinds, `${s} ${t}`).toBeGreaterThanOrEqual(TYPE_KINDS); expect(g.at[t]).toEqual(stepsFor(kinds)); expect(g.at[t]![1], `${s} ${t}`).toBeLessThanOrEqual(kinds); }
      for (const id of g.pool) expect(typesOf(id).some(t => g.types.includes(t)), id).toBe(true);
      expect(MAP_IDS).toContain(g.map); expect(g.foes.bosses.length).toBe(3); expect(g.picks[0]!.kind).toBe('plan'); expect(g.picks[0]!.opts.length).toBeGreaterThanOrEqual(7);
    }
    expect(seen.size).toBe(all.length); // every type that can be in play is, in some game
    expect(drawPool(newAuto(1, 5).types, new Rng(1))).toEqual(drawPool(newAuto(1, 5).types, new Rng(1)));
    expect(JSON.stringify(newAuto(3, 99))).toBe(JSON.stringify(newAuto(3, 99))); expect(JSON.stringify(newAuto(3, 99))).not.toBe(JSON.stringify(newAuto(3, 100)));
  });
  it('nothing can be done before the 작전 is chosen; then the first shop stands', () => {
    const g = newAuto(1, 3); expect(buy(g, 0)).toBe('pick'); expect(reroll(g)).toBe('pick'); expect(fightBlock(g)).toBe('pick');
    expect(takePick(g, g.picks[0]!.opts.indexOf('wall'))).toBe(true);
    expect(g.plan).toBe('wall'); expect(g.hp).toBe(startHp('wall', 1)); expect(g.funds).toBe(fundsOf(1)); expect(g.shop.length).toBe(SLOTS[1]); expect(g.shop.every(id => id && lineOf(id).grade === 1)).toBe(true); expect(g.shopItem).toBeTruthy(); expect(g.upCost).toBe(upCosts(1)[0]);
  });
  it('funds: a round gives 3 + its number up to 11, and what is left is gone when the fight starts', () => {
    expect([1, 2, 5, 8, 9, 12].map(r => fundsOf(r))).toEqual([4, 5, 8, 11, 11, 11]);
    const g = start(); buy(g, 0); stand(g, g.units[0]!); const left = g.funds; expect(left).toBeGreaterThan(0);
    expect(beginFight(g)).toBe(true); expect(g.funds).toBe(0); settle(g, fightRound(g)); expect(g.round).toBe(2); expect(g.funds).toBe(fundsOf(2));
    const s = start(7, 'save'); buy(s, 0); stand(s, s.units[0]!); const kept = s.funds; beginFight(s); settle(s, fightRound(s)); expect(s.funds).toBe(fundsOf(2) + kept);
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
    const seen = new Set<number>(); for (let i = 0; i < 80; i++) { rollShop(g, true); for (const s of g.shop) if (s) seen.add(lineOf(s).grade); } expect(seen.has(6)).toBe(true); expect(seen.has(1)).toBe(true);
  });
  it('the price of the next shop grade falls by one a round', () => {
    const g = start(5); g.tier = 3; g.upCost = upCosts(1)[2]!; const u = give(g, holder()); stand(g, u);
    beginFight(g); settle(g, noResult()); expect(g.upCost).toBe(4); beginFight(g); settle(g, noResult()); expect(g.upCost).toBe(3);
    expect(upCosts(8)[0]).toBeGreaterThan(upCosts(1)[0]!);
  });
  it('three of a kind are promoted once, items go along, and a free Pokemon of the next grade is owed', () => {
    const g = start(13), id = LINES.find(x => x.grade === 1 && x.pos === 'guard')?.id ?? LINES.find(x => x.grade === 1 && SUBS[x.sub]!.where !== 'high')!.id;
    const a = give(g, id), b = give(g, id); a.items.push({ id: 'muscleband' }); expect(merge(g)).toEqual([]);
    expect(stand(g, b)).toBe(true); const c = give(g, id); c.items.push({ id: 'leftovers' }, { id: 'scopelens' });
    const up = merge(g); expect(up.length).toBe(1); expect(up[0]).toBe(b); expect(b.up).toBe(true); expect(b.f).toBe(true); expect(b.n).toBe(3); expect(g.units.length).toBe(1);
    expect(b.items.length).toBe(2); expect(g.bag.length).toBe(1); expect(g.picks[0]!.kind).toBe('promo'); expect(g.picks[0]!.opts.every(o => lineOf(o).grade <= 2)).toBe(true); expect(fightBlock(g)).toBe('pick');
    const got = takePick(g, 0) as Unit; expect(got.id).toBe(g.units[1]!.id); expect(g.picks.length).toBe(0);
    give(g, id); give(g, id); give(g, id); merge(g); expect(g.units.filter(u => u.id === id && u.up).length).toBe(2); // promoted ones never merge again
    const had = g.cards[id]!; expect(sell(g, b)).toBe(true); expect(g.cards[id]).toBe(had + 3);
  });
  it('the third of a kind can be bought with a full bench', () => {
    const g = start(17), id = g.shop.find(Boolean)!; g.funds = 50;
    give(g, id); give(g, id); for (const o of LINES.map(l => l.id).filter(x => x !== id).slice(0, BENCH - 2)) give(g, o); expect(benchOf(g).length).toBe(BENCH);
    const other = g.shop.findIndex(s => s && s !== id); if (other >= 0) expect(buy(g, other)).toBe('full');
    const r = buy(g, g.shop.indexOf(id)) as Unit; expect(r.up).toBe(true); expect(benchOf(g).length).toBe(BENCH - 1);
  });
  it('the field holds eight (nine with the cord); each stands where its kind may, two change places', () => {
    const g = start(19), high = LINES.filter(l => SUBS[l.sub]!.where === 'high').slice(0, 7).map(l => give(g, l.id)), low = LINES.filter(l => SUBS[l.sub]!.where === 'ground').slice(0, 4).map(l => give(g, l.id));
    expect(place(g, low[0]!, 0, 0)).toBe('no'); expect(place(g, low[0]!, ...free(g, high[0]!.id))).toBe('no'); expect(place(g, high[0]!, ...free(g, low[0]!.id))).toBe('no');
    for (const u of high.slice(0, 6)) expect(place(g, u, ...free(g, u.id), 1)).toBe(true); for (const u of low.slice(0, 2)) expect(place(g, u, ...free(g, u.id))).toBe(true);
    expect(fieldOf(g).length).toBe(FIELD); expect(fieldCap(g)).toBe(FIELD); expect(place(g, low[2]!, ...free(g, low[2]!.id))).toBe('cap');
    const at0: [number, number] = [high[0]!.x, high[0]!.y]; expect(place(g, high[6]!, ...at0)).toBe(true); expect(high[0]!.f).toBe(false); expect(high[6]!.f).toBe(true); expect(fieldOf(g).length).toBe(FIELD);
    const a: [number, number] = [high[1]!.x, high[1]!.y], b: [number, number] = [high[2]!.x, high[2]!.y]; expect(place(g, high[1]!, ...b)).toBe(true); expect([high[2]!.x, high[2]!.y]).toEqual(a);
    const l0: [number, number] = [low[0]!.x, low[0]!.y]; expect(place(g, high[1]!, ...l0)).toBe('no'); // a cell of the other kind
    high[1]!.items.push({ id: 'linkingcord' }); expect(fieldCap(g)).toBe(FIELD + 1); expect(place(g, low[2]!, ...free(g, low[2]!.id))).toBe(true);
    expect(toBench(g, low[2]!)).toBe(true); expect(low[2]!.f).toBe(false); expect(new Set(benchOf(g).map(u => u.x)).size).toBe(benchOf(g).length);
  });
  it('도구: two a Pokemon, two the same in one place make a 강화 one, some do something when thrown away', () => {
    const g = start(23), u = give(g, LINES[0]!.id), v = give(g, LINES.find(l => typesOf(l.id).some(t => g.types.includes(t)) && l.id !== LINES[0]!.id)!.id);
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
    // straight from one Pokemon to another, even with a full item bench; two already held = no, unless it makes a 강화 도구
    u.items = []; expect(handOver(g, v, 0, u)).toBe(true); expect(u.items).toEqual([{ id: 'lifeorb' }]); expect(v.items).toEqual([]); expect(handOver(g, v, 0, u)).toBe('no'); expect(handOver(g, u, 0, u)).toBe('no');
    v.items = [{ id: 'scopelens' }, { id: 'muscleband' }]; expect(handOver(g, u, 0, v)).toBe('full'); u.items = [{ id: 'scopelens' }]; expect(handOver(g, u, 0, v)).toBe(true); expect(v.items).toHaveLength(2); expect(v.items.find(h => h.id === 'scopelens')!.plus).toBe(true); expect(g.bag).toHaveLength(BAG);
  });
  it('작전: each rule of its own', () => {
    let g = start(29, 'fast'); const u = give(g, LINES[0]!.id); expect(planBlock(g)).toBeNull(); expect(usePlan(g, u)).toEqual([u]); expect(u.up).toBe(true); expect(planBlock(g)).toBe('used');
    g = start(29, 'twin'); const a = give(g, LINES[0]!.id); a.items.push({ id: 'lifeorb' }); const c = (usePlan(g, a) as Unit[])[0]!; expect(c.id).toBe(a.id); expect(c.items).toEqual([{ id: 'lifeorb' }]); expect(c.items[0]).not.toBe(a.items[0]);
    g = start(29, 'sweep'); expect(planBlock(g)).toBe('funds'); g.funds = 9; const n = g.shop.filter(Boolean).length; expect((usePlan(g) as Unit[]).length).toBe(n); expect(g.funds).toBe(0); expect(g.shop.every(s => s === null)).toBe(true);
    g = start(29, 'mix'); expect(planBlock(g)).toBe('no');
    const seedOf = (p: string) => { for (let s = 1; s < 400; s++) if (newAuto(1, s).picks[0]!.opts.includes(p)) return s; return 0; };
    const pros = PLANS.filter(p => p.type && seedOf(p.id)); expect(pros.length).toBeGreaterThanOrEqual(3);
    const press = pros.find(p => p.kind === 'press'); if (press) { g = start(seedOf(press.id), press.id); const f = g.funds; const got = usePlan(g) as Unit[]; expect(typesOf(got[0]!.id)).toContain(press.type); expect(g.funds).toBe(f - 1); usePlan(g); expect(g.funds).toBe(f - 3); }
    const cheap = pros.find(p => p.kind === 'on' && p.hp === 23); if (cheap) { g = start(seedOf(cheap.id), cheap.id); const el = g.pool.find(id => typesOf(id).includes(cheap.type!))!; g.shop[0] = el; g.shop[1] = el; g.funds = 9; expect(priceOf(g, el)).toBe(1); buy(g, 0); expect(priceOf(g, el)).toBe(BUY[lineOf(el).grade]); }
    const next = pros.find(p => p.kind === 'on' && p.hp === 28); if (next) { g = start(seedOf(next.id), next.id); const rk = g.pool.find(id => typesOf(id).includes(next.type!))!; g.funds = 99; for (let i = 0; i < 4; i++) { g.shop[0] = rk; buy(g, 0); g.units = []; g.picks = []; } expect(g.next).toBe(3); }
  });
  it('a round: the fight is the same after a reload, HP falls by who got through (10 at most outside 우두머리 rounds)', () => {
    const g = start(31); const u = give(g, holder()); stand(g, u); expect(beginFight(g)).toBe(true); expect(g.busy).toBe(true); expect(buy(g, 0)).toBe('busy');
    const again = cleanAuto(JSON.parse(JSON.stringify(g)))!; expect(again).not.toBeNull(); const r1 = fightRound(g), r2 = fightRound(again); expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
    const hp = g.hp; const note = settle(g, noResult({ leaks: 30, cost: 30, clean: false })); expect(note.lost).toBe(LEAK_CAP); expect(g.hp).toBe(hp - LEAK_CAP); expect(g.round).toBe(2); expect(g.busy).toBeUndefined();
    g.round = 6; expect(roundKind(6)).toBe('boss'); beginFight(g); settle(g, noResult({ leaks: 1, cost: 12, clean: false })); expect(g.hp).toBe(hp - LEAK_CAP - 12);
    g.hp = 3; beginFight(g); settle(g, noResult({ leaks: 5, cost: 5, clean: false })); expect(g.over).toBe(true); expect(g.won).toBe(false); expect(g.held).toBe(6); expect(cleanAuto(JSON.parse(JSON.stringify(g)))).toBeNull();
  });
  it('사건 카드 come before rounds 3, 7 and 10; a rule card stays for the game', () => {
    const g = start(37); const u = give(g, holder()); stand(g, u);
    for (let r = 1; r < 11; r++) { expect(g.round).toBe(r); if (CARD_ROUNDS.includes(r)) { expect(g.picks[0]!.kind).toBe('card'); expect(g.picks[0]!.opts.length).toBe(3); const i = g.picks[0]!.opts.findIndex(o => CARDS.find(c => c.id === o)!.rule); takePick(g, i < 0 ? 0 : i); } while (g.picks.length) takePick(g, 0); beginFight(g); settle(g, noResult()); }
    expect(g.rules.length).toBeGreaterThan(0); expect(new Set(g.rules).size).toBe(g.rules.length);
  });
  it('축적: what an awake 유대 gains from a fight, doubled or halved by the weather, capped', () => {
    const g = start(41); if (!g.types.includes('Fire')) g.types[0] = 'Fire'; g.at.Fire = [3, 6];
    const us = LINES.filter(l => typesOf(l.id).includes('Fire')).slice(0, 3).map(l => give(g, l.id)); for (const u of us) expect(place(g, u, ...free(g, u.id))).toBe(true);
    expect(countsOf(g).Fire).toBe(3); expect(bondsOf(g).Fire!.step).toBe(1); expect(stepIn(g, 'Fire', 2)).toBe(0);
    const s: Setup = setupOf(g), kills = Array.from({ length: 5 }, () => ({ by: us[0]!.u, tier: 1 }));
    expect(gainsOf(g, s, noResult({ kills }), true).Fire).toBe(5); expect(g.stacks.Fire).toBe(5);
    g.rules = ['sun']; expect(gainsOf(g, s, noResult({ kills }), true).Fire).toBe(10); g.rules = ['rain']; expect(gainsOf(g, s, noResult({ kills }), true).Fire).toBe(3);
    g.rules = []; expect(gainsOf(g, s, noResult({ kills: Array.from({ length: 80 }, () => kills[0]!) }), true).Fire).toBe(12);
    expect(bondOf('Fire').v[1]).toBeGreaterThan(0);
  });
  it('the game is won after round 12; the hidden round opens only with enough 축적', () => {
    const g = start(43); const u = give(g, holder()); stand(g, u); g.round = ROUNDS; expect(hiddenOpen(g)).toBe(false);
    beginFight(g); settle(g, noResult()); expect(g.over).toBe(true); expect(g.won).toBe(true); expect(g.held).toBe(ROUNDS); expect(g.tp).toBeGreaterThan(roundPay(g, ROUNDS, true));
    const h = start(43), ts = h.types.slice(0, 2), us = [...new Set(ts.flatMap(t => h.pool.filter(id => typesOf(id).includes(t)).slice(0, 4)))].slice(0, 8).map(id => give(h, id));
    for (const x of us) { const c = free(h, x.id); if (c) place(h, x, ...c); }
    for (const t of ts) h.stacks[t] = HIDDEN_STACKS / 2; h.round = ROUNDS; expect(Object.keys(bondsOf(h)).filter(b => ts.includes(b)).length).toBe(2); expect(hiddenOpen(h)).toBe(true);
    beginFight(h); settle(h, noResult()); expect(h.over).toBe(false); expect(h.hidden).toBe(true); expect(h.round).toBe(HIDDEN_ROUND); expect(waveOf(h.seed, HIDDEN_ROUND, h.foes, 1).boss).toBe(h.foes.bosses[2]);
    beginFight(h); settle(h, noResult({ leaks: 1, cost: 99, clean: false })); expect(h.over).toBe(true); expect(h.won).toBe(true); expect(h.hiddenWon).toBe(false); // losing the hidden round keeps the win
  });
  it('giving up ends the game with what was earned', () => { const g = start(47); g.tp = 300; g.held = 4; giveUp(g); expect(g.over).toBe(true); expect(g.won).toBe(false); expect(g.tp).toBe(300); });
  it('pay: more for later and cleaner rounds and higher levels', () => {
    const g = start(53), h = start(53, 'wall', 5); expect(roundPay(g, 2, true)).toBeGreaterThan(roundPay(g, 2, false)); expect(roundPay(g, 12, true)).toBeGreaterThan(roundPay(g, 6, true)); expect(roundPay(g, 6, true)).toBeGreaterThan(roundPay(g, 4, true)); expect(roundPay(h, 3, true)).toBe(roundPay(g, 3, true) * 2);
  });
  it('records: best round by level, clears, 작전 used, the 유대 seen awake; levels open one past the highest cleared', () => {
    const meta = {} as Meta; expect(levelsOpen(meta)).toBe(1);
    const g = start(59); g.held = 7; g.seen = ['Fire:1']; g.over = true; g.won = false; noteAuto(meta, g); expect(meta.auto).toEqual({ best: { 1: 7 }, plays: 1, dex: ['Fire:1'] });
    const w = start(59); w.held = 12; w.seen = ['Fire:1', 'defender:1']; w.over = true; w.won = true; w.hiddenWon = true; noteAuto(meta, w);
    expect(meta.auto).toEqual({ best: { 1: 12 }, plays: 2, dex: ['Fire:1', 'defender:1'], clears: { 1: 1 }, plans: { wall: 1 }, top: 1, hidden: 1 }); expect(levelsOpen(meta)).toBe(2);
  });
  it('a kept game: anything broken or from an older game is dropped', () => {
    const g = start(61); buy(g, 0); expect(cleanAuto(JSON.parse(JSON.stringify(g)))).toEqual(g);
    expect(cleanAuto(null)).toBeNull(); expect(cleanAuto({ v: 1, grade: 'poke', p: [] })).toBeNull(); expect(cleanAuto({ ...g, v: 2 })).toBeNull(); expect(cleanAuto({ ...g, map: 'x' })).toBeNull(); expect(cleanAuto({ ...g, plan: 'nope' })).toBeNull();
    expect(cleanAuto({ ...g, units: [{ ...g.units[0]!, id: 'missingno' }] })).toBeNull(); expect(cleanAuto({ ...g, units: [{ ...g.units[0]!, f: true, x: 0, y: 0 }] })).toBeNull(); expect(cleanAuto({ ...g, bag: [{ id: 'masterball' }] })).toBeNull();
    expect(cleanAuto({ ...g, foes: { ...g.foes, packs: ['missingno'] } })).toBeNull();
    const fresh = newAuto(2, 5); expect(cleanAuto(JSON.parse(JSON.stringify(fresh)))).toEqual(fresh);
  });
});

describe('오토배틀: in the game', () => {
  const save = (auto: Meta['auto'], at = 1000): SaveSlot => ({ slot: 0, character: { name: '레드', avatar: 'hero_m' }, meta: { seen: [], caught: [], starters: ['bulbasaur'], eggMoves: [], tp: 100, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, auto }, updatedAt: at, version: 5 } as SaveSlot);
  it('two devices: best rounds and the top level take the higher, clears and plays add up, the 유대 도감 is both', () => {
    const base = save({ best: { 1: 9 }, plays: 3, clears: { 1: 1 }, plans: { wall: 1 }, dex: ['Fire:1'], top: 1 });
    const a = save({ best: { 1: 12, 2: 5 }, plays: 5, clears: { 1: 2 }, plans: { wall: 1, mix: 1 }, dex: ['Fire:1', 'Water:1'], top: 1, hidden: 1 }, 2000);
    const b = save({ best: { 1: 10, 2: 12 }, plays: 4, clears: { 1: 1, 2: 1 }, plans: { wall: 1, 'pro:Fire': 1 }, dex: ['Fire:1', 'Fire:2'], top: 2 }, 3000);
    const r = mergeSaves(base, a, b); expect(r.conflicts ?? []).toEqual([]);
    expect(r.slot.meta.auto).toEqual({ best: { 1: 12, 2: 12 }, plays: 6, clears: { 1: 2, 2: 1 }, plans: { wall: 1, mix: 1, 'pro:Fire': 1 }, dex: expect.arrayContaining(['Fire:1', 'Fire:2', 'Water:1']), top: 2, hidden: 1 });
    expect(r.slot.meta.auto!.dex).toHaveLength(3); expect(levelsOpen(r.slot.meta)).toBe(3);
  });
  it('the first 오토배틀 (eight trainers) leaves nothing behind: its records go, its achievements stay as they were', () => {
    const s = save({ best: { poke: 8, ultra: 3, 1: 12 }, wins: { poke: 2 }, plays: 9 }); compactSave(s);
    expect(s.meta.auto).toEqual({ best: { 1: 12 }, plays: 9 });
    const old = save({ best: { great: 4 }, wins: { great: 1 } }); compactSave(old); expect(old.meta.auto?.wins).toBeUndefined(); expect(old.meta.auto?.best).toBeUndefined();
    const by = (id: string) => ACHIEVEMENTS.find(x => x.id === id)!;
    for (const id of ['auto-win', 'auto-ultra']) { expect(by(id).legacy, id).toBe(true); expect(by(id).check({ auto: { wins: { ultra: 5 } } } as unknown as Meta), id).toBe(false); }
    for (const id of ['auto-clear', 'auto-lv5', 'auto-hidden', 'auto-dex']) expect(by(id), id).toBeTruthy();
    const m = { auto: { clears: { 1: 1 }, top: 5, hidden: 1, dex: DEX_ALL.slice(0, 30) } } as unknown as Meta; for (const id of ['auto-clear', 'auto-lv5', 'auto-hidden', 'auto-dex']) { expect(by(id).check(m), id).toBe(true); expect(by(id).check({} as Meta), id).toBe(false); }
    expect(DEX_ALL.length).toBeGreaterThanOrEqual(40);
  });
  it('it is a 게임기 game with an explanation that names its keys and its rounds', () => {
    expect(MACHINE_GAMES).toContain('auto'); expect(GAMES.auto.note).toContain('유대'); const text = JSON.stringify(HOWTO.auto);
    for (const w of ['작전', '승급', '유대', '축적', '사건 카드', '숨은 라운드', 'Space', `${ROUNDS}라운드`, `${CARD_ROUNDS.join(' · ')}라운드`, `${FIELD === 8 ? '여덟' : FIELD} 마리`]) expect(text, w).toContain(w);
    expect(text).not.toContain('여덟 트레이너'); expect(text).toContain(`1라운드 ${fundsOf(1)}`); expect(text).toContain(`많아야 ${fundsOf(99)}`);
  });
});

describe('오토배틀: the fight', () => {
  const lone = (g: Auto, id: string, up = false, n = 2) => { const u = give(g, id, up); expect(stand(g, u, n)).toBe(true); return u; };
  it('is the same for the same setup, ends, and tells who did what', () => {
    const g = start(71); g.round = 3; const u = lone(g, holder(), true); const s = setupOf(g), a = runFight(s), b = runFight(JSON.parse(JSON.stringify(s)));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b)); expect(a.kills.length + a.leaks).toBe(s.wave.total); expect(a.kills.length).toBeGreaterThan(0); expect(a.dealt[u.u]).toBeGreaterThan(0); expect(a.blocks[u.u]).toBeGreaterThan(0); expect(a.secs).toBeLessThanOrEqual(s.wave.limit + 1);
    const f = openFight(s); let n = 0, spawns = 0; while (!f.done && n++ < 9000) for (const e of stepFight(f)) if (e.k === 'spawn') spawns++; expect(f.done).toBe(true); expect(spawns).toBe(s.wave.total); expect(stepFight(f)).toEqual([]);
  });
  it('nobody in the way: everybody gets through', () => {
    const g = start(73), sn = give(g, LINES.find(l => l.pos === 'medic')!.id); place(g, sn, ...free(g, sn.id)); const s = setupOf(g), r = runFight(s);
    expect(r.kills.length).toBe(0); expect(r.leaks).toBe(s.wave.total); expect(r.clean).toBe(false); expect(r.cost).toBeGreaterThanOrEqual(r.leaks);
  });
  it('a promoted Pokemon, a dearer one and an item each do more', () => {
    // one tough foe that hardly hurts, 40 seconds: what a Pokemon does to it
    const run = (id: string, up: boolean, items: string[] = []) => { const g = start(79); const u = lone(g, id, up); u.items = items.map(i => ({ id: i })); const s0 = setupOf(g), r = runFight({ ...s0, wave: { ...s0.wave, hp: 60, atk: 0.02, limit: 40, waves: [{ t: 1, sp: 'aron', n: 1, gap: 1, route: 0 }], total: 1 } }); expect(r.downs).toEqual([]); return r.dealt[u.u] ?? 0; };
    const cheap = LINES.find(l => l.pos === 'guard' && l.grade <= 2)!.id, dear = LINES.filter(l => l.pos === 'guard').sort((a, b) => b.grade - a.grade)[0]!.id;
    expect(run(cheap, true)).toBeGreaterThan(run(cheap, false) * 1.3); expect(run(cheap, false, ['muscleband'])).toBeGreaterThan(run(cheap, false) * 1.08); expect(run(cheap, false, ['quickclaw'])).toBeGreaterThan(run(cheap, false) * 1.08); expect(lineOf(dear).grade).toBeGreaterThan(lineOf(cheap).grade);
    const s = (id: string) => statsOf(id, false, memberK({ bonds: {}, plan: 'wall', rules: [], units: [] }, { key: 1, id, up: false, x: 0, y: 0, items: [] })); expect(s(dear).hp * s(dear).atk).toBeGreaterThan(statsOf(dear, false).hp * statsOf(dear, false).atk * 1.3);
  });
  it('an awake 유대 changes the fight (물: more HP; 끈기 and a 기력의덩어리: the fallen come back)', () => {
    const g = start(83); g.round = 4; const w = LINES.filter(l => typesOf(l.id).includes('Water') && SUBS[l.sub]!.where !== 'high').slice(0, 2).map((l, i) => lone(g, l.id, false, 2 + i));
    const s = setupOf(g), bare = openFight({ ...s, bonds: {} }), wet = openFight({ ...s, bonds: { Water: { step: 1, v: 35, w: 0, n: 3 } } });
    for (const u of wet.b.units) expect(u.max).toBeGreaterThan(bare.b.units.find(o => o.i === u.i)!.max * 1.2); void w;
    const h = start(83); h.round = 9; const weak = lone(h, LINES.find(l => l.grade === 1 && SUBS[l.sub]!.where !== 'high')!.id);
    const long = (): Setup => { const s2 = setupOf(h); return { ...s2, wave: { ...s2.wave, limit: 150, waves: [{ t: 1, sp: h.foes.elites[0]!, n: 10, gap: 9, route: 0 }], total: 10 } }; };
    expect(runFight(long()).downs).toEqual([weak.u]);
    weak.items = [{ id: 'maxrevive' }]; expect(runFight(long()).downs.length).toBe(2); weak.items = [{ id: 'maxrevive', plus: true }]; expect(runFight(long()).downs.length).toBe(3);
  });
  it('the 우두머리 comes on its rounds and costs far more HP than anybody else when it gets through', () => {
    const g = start(89); g.round = 6; const w = setupOf(g).wave; expect(w.kind).toBe('boss'); expect(w.boss).toBe(g.foes.bosses[0]); const b = w.waves.find(x => x.sp === w.boss)!; expect(b.x!.leak).toBeGreaterThanOrEqual(10);
    const m = give(g, LINES.find(l => l.pos === 'medic')!.id); place(g, m, ...free(g, m.id)); const r = runFight(setupOf(g)); expect(r.cost).toBeGreaterThanOrEqual(b.x!.leak! + r.leaks - 1);
  });
  it('the careful bot lays a team out: those who hold on the road, the others on the 언덕', () => {
    const g = start(97); for (const l of LINES) give(g, l.id); const team = [...g.units.filter(u => SUBS[lineOf(u.id).sub]!.where !== 'high').slice(0, 4), ...g.units.filter(u => SUBS[lineOf(u.id).sub]!.where === 'high').slice(0, 4)]; layOut(g, team);
    expect(fieldOf(g).length).toBe(8); expect(new Set(fieldOf(g).map(u => u.y * 100 + u.x)).size).toBe(8);
    for (const u of fieldOf(g)) { expect(canStand(g.map, u.id, u.x, u.y)).toBe(true); if (SUBS[lineOf(u.id).sub]!.where === 'ground') expect(isRoad(g.map, u.x, u.y)).toBe(true); if (SUBS[lineOf(u.id).sub]!.where === 'high') expect(isRoad(g.map, u.x, u.y)).toBe(false); }
  });
});

describe('오토배틀: 빠른 판', () => {
  const quick = (seed = 7, plan = 'wall', level = 1) => { const g = newAuto(level, seed, true); takePick(g, g.picks[0]!.opts.indexOf(plan)); return g; };
  it('six rounds with elites on 3 and 5 and the last 우두머리 at the end, each round as strong as a later ordinary one', () => {
    const g = quick(11), kinds: string[] = []; for (let r = 1; r <= QUICK_ROUNDS; r++) { g.round = r; const w = waveNow(g); kinds.push(w.kind); expect(w.total).toBeGreaterThan(0); expect(w.hp).toBeGreaterThanOrEqual(foeHp(r, 1)); if (w.kind === 'boss') expect(w.boss).toBe(g.foes.bosses[1]); expect(w.waves.some(x => FOES[x.sp]!.tier === 2)).toBe(w.kind === 'elite'); }
    expect(kinds).toEqual(['pack', 'pack', 'elite', 'pack', 'elite', 'boss']); expect(waveNow(g)).toEqual(waveNow(g));
  });
  it('more funds, a shop that rises sooner, 축적 twice as fast, cards before 3 and 5, over after round 6 with no hidden one', () => {
    const g = quick(13), o = start(13); expect(g.funds).toBeGreaterThan(o.funds); const seen: number[] = [];
    give(g, LINES[0]!.id); const u = g.units[0]!; g.stacks = Object.fromEntries(g.types.map(t => [t, 100]));
    for (let r = 1; r <= QUICK_ROUNDS; r++) { expect(g.round).toBe(r); expect(g.funds).toBe(fundsOf(r, true)); if (g.picks.some(p => p.kind === 'card')) seen.push(r); g.picks = []; if (!u.f) place(g, u, ...free(g, u.id)); const was = g.upCost; expect(beginFight(g)).toBe(true); settle(g, noResult()); if (!g.over) expect(g.upCost).toBe(Math.max(0, was - 2)); }
    expect(seen).toEqual(cardRounds(true)); expect(g.over && g.won).toBe(true); expect(g.hidden).toBeUndefined(); expect(g.held).toBe(QUICK_ROUNDS);
    expect(g.tp).toBe(6 * (QUICK_PAY.round + QUICK_PAY.clean) + 2 * QUICK_PAY.elite + QUICK_PAY.boss + Math.round(g.hp * QUICK_PAY.hp)); // half the rounds, less than half of what a clean ordinary game pays
    expect(g.tp).toBeLessThan((12 * (PAY.round + PAY.clean) + 3 * PAY.elite + PAY.boss6 + PAY.boss12 + g.hp * PAY.hp) * 0.5);
  });
  it('보급 상자 names and keeps its own rounds', () => { expect(planText('crate', true)).toContain('2 · 4 · 6라운드'); expect(planText('crate')).toBe(planOf('crate').text); });
  it('싹쓸이 costs what its words say', () => { const g = quick(23, 'sweep'); expect(planText('sweep', true)).toContain('자금 8(라운드마다 2씩'); expect([1, 2, 3, 4, 5, 6].map(r => { g.round = r; return planCost(g); })).toEqual([8, 6, 4, 3, 3, 3]); });
  it('records are kept apart: no level opens, nothing of the ordinary game moves; two devices add up; the save stays small', () => {
    const meta = { auto: { best: { 1: 9 }, plays: 3, top: 1 } } as unknown as Meta, g = quick(17, 'wall', 2); g.held = 6; g.over = g.won = true; g.seen = ['Fire:1']; noteAuto(meta, g);
    expect(meta.auto).toEqual({ best: { 1: 9 }, plays: 3, top: 1, dex: ['Fire:1'], quick: { best: { 2: 6 }, clears: { 2: 1 }, plays: 1 } }); expect(levelsOpen(meta)).toBe(2);
    const slot = (quick: unknown) => ({ slot: 0, character: { name: '레드', avatar: 'hero_m' }, meta: { seen: [], caught: [], starters: ['bulbasaur'], eggMoves: [], tp: 100, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, auto: { quick } }, updatedAt: 1000, version: 5 }) as unknown as SaveSlot;
    const r = mergeSaves(slot({ best: { 1: 3 }, plays: 1 }), slot({ best: { 1: 6 }, clears: { 1: 1 }, plays: 2 }), slot({ best: { 1: 4, 2: 5 }, plays: 3 })); expect(r.conflicts ?? []).toEqual([]);
    expect(r.slot.meta.auto!.quick).toEqual({ best: { 1: 6, 2: 5 }, clears: { 1: 1 }, plays: 4 });
    const s = slot({ best: { 1: 3, x: 4, 99: 2 }, clears: { 0: 1, 10: 1 }, plays: 1 }); compactSave(s); expect(s.meta.auto!.quick).toEqual({ best: { 1: 3 }, clears: { 10: 1 }, plays: 1 });
  });
  it('is kept like any game, and one past its last round is dropped', () => { const g = quick(19); expect(cleanAuto(JSON.parse(JSON.stringify(g)))).toEqual(g); expect(cleanAuto({ ...g, round: 7 })).toBeNull(); expect(cleanAuto({ ...g, quick: 'x' })).toBeNull(); });
  it('the bots play it to its end', () => { for (const how of ['careful', 'casual'] as const) { const g = playAuto(1, 611, how, undefined, undefined, true); expect(g.over).toBe(true); expect(g.round).toBeLessThanOrEqual(QUICK_ROUNDS); } }, 60000);
  it('the explanation says its numbers', () => { const t = HOWTO.auto.find(s => s.h === '빠른 판')!.lines.join(' '); for (const w of [`${QUICK_PAY.round} TP`, `+${QUICK_PAY.clean}`, `+${QUICK_PAY.elite}`, `+${QUICK_PAY.boss}`, `${QUICK_PAY.hp} TP`, cardRounds(true).join(' · '), `1라운드에 ${fundsOf(1, true)}`]) expect(t).toContain(w); });
});

describe('오토배틀: whole games', () => {
  it('both bots play a game to its end by the rules', () => {
    for (const how of ['careful', 'casual'] as const) for (let s = 0; s < 3; s++) {
      const g = playAuto(1 + s, 500 + s * 31, how); expect(g.over).toBe(true); expect(g.held).toBeGreaterThan(0); expect(g.hp).toBeGreaterThanOrEqual(0); expect(g.tp).toBeGreaterThan(0);
      expect(fieldOf(g).length).toBeLessThanOrEqual(FIELD + 1); expect(benchOf(g).length).toBeLessThanOrEqual(BENCH); expect(g.bag.length).toBeLessThanOrEqual(BAG + 3);
      for (const [id, n] of Object.entries(g.cards)) expect(n, id).toBeGreaterThanOrEqual(0);
    }
    expect(JSON.stringify(playAuto(1, 77, 'careful'))).toBe(JSON.stringify(playAuto(1, 77, 'careful')));
  }, 120000);
  it('a careful game beats a careless one', () => {
    let a = 0, b = 0; for (let s = 0; s < 6; s++) { a += playAuto(1, 900 + s * 13, 'careful').held; b += playAuto(1, 900 + s * 13, 'casual').held; } expect(a).toBeGreaterThan(b);
  }, 120000);
  it.runIf(process.env.AUTOBAL)('balance', () => {
    const N = +(process.env.N ?? 40), off = +(process.env.OFF ?? 0), level = +(process.env.LEVEL ?? 1), how = process.env.RANDOM ? 'random' as const : process.env.CASUAL ? 'casual' as const : 'careful' as const, plan = process.env.PLAN, quick = !!process.env.QUICK; // QUICK=1 = 빠른 판
    let clears = 0, secs = 0, rounds = 0, hp = 0, tp = 0, hid = 0, hidWon = 0, stacks = 0, tier = 0, ups = 0; const byPlan: Record<string, [number, number]> = {}, byMap: Record<string, [number, number]> = {}, byBond: Record<string, [number, number]> = {}, died: Record<number, number> = {}, byMapT: Record<string, number[]> = {}, byRound: Record<number, number[]> = {}, t0 = Date.now();
    for (let i = 0; i < N; i++) {
      let rd = 0; const g = playAuto(level, 1000 + off + i * 7919, how, plan, (gg, r, lost) => { rd++; const mt = (byMapT[gg.map] ??= [0, 0, 0]); mt[0]++; if (r.secs >= limitOf(rd, walkOf(gg), quick)) mt[1]++; mt[2] += lost; const x = (byRound[rd] ??= [0, 0, 0, 0, 0]); x[0]++; x[1] += lost; x[2] += r.downs.length; x[3] += r.secs; x[4] += r.clean ? 1 : 0; x[5] = (x[5] ?? 0) + r.kills.filter(k => k.tier === 3).length; x[6] = (x[6] ?? 0) + r.leaks; secs += r.secs; }, quick); if (g.won) clears++; rounds += g.held; hp += g.hp; tp += g.tp; if (g.hidden) hid++; if (g.hiddenWon) hidWon++;
      const p = (byPlan[g.plan] ??= [0, 0]); p[1]++; if (g.won) p[0]++; const mp = (byMap[g.map] ??= [0, 0]); mp[1]++; if (g.won) mp[0]++;
      for (const k of Object.keys(bondsOf(g))) { const x = (byBond[k] ??= [0, 0]); x[1]++; if (g.won) x[0]++; }
      if (!g.won) died[g.round] = (died[g.round] ?? 0) + 1; stacks += g.types.reduce((a, t) => a + (g.stacks[t] ?? 0), 0); tier += g.tier; ups += fieldOf(g).filter(u => u.up).length;
    }
    const pct = (v: [number, number]) => `${v[0]}/${v[1]}`;
    console.log(`${how} L${level} N=${N}: clear ${((100 * clears) / N).toFixed(0)}%  rounds ${(rounds / N).toFixed(1)}  hp left ${(hp / N).toFixed(1)}  tp ${(tp / N).toFixed(0)}  hidden opened ${hid} won ${hidWon}  type 축적 ${(stacks / N).toFixed(0)}  shop ${(tier / N).toFixed(1)}  promoted ${(ups / N).toFixed(1)}  ${((Date.now() - t0) / N).toFixed(0)} ms a game\n${(secs / N).toFixed(0)} s of fighting a game; with 40 s of 준비 a round ${(((tp / N) * 60) / ((secs + 40 * Object.values(byRound).reduce((a, x) => a + x[0]!, 0)) / N)).toFixed(0)} TP a minute`);
    console.log('lost in round', JSON.stringify(died)); console.log('round: games | HP lost | fallen | secs | clean%\n' + Object.entries(byRound).map(([r, x]) => `  ${r}: ${x[0]} | ${(x[1]! / x[0]!).toFixed(1)} | ${(x[2]! / x[0]!).toFixed(1)} | ${(x[3]! / x[0]!).toFixed(0)} | ${((100 * x[4]!) / x[0]!).toFixed(0)} | boss down ${x[5]} | through ${(x[6]! / x[0]!).toFixed(1)}`).join('\n')); console.log('map ', Object.entries(byMap).sort().map(([k, v]) => `${k} ${pct(v)}`).join('  '));
    console.log('map: rounds run to the limit % | HP lost a round  ' + Object.entries(byMapT).sort().map(([k, v]) => `${k} ${((100 * v[1]!) / v[0]!).toFixed(0)}% | ${(v[2]! / v[0]!).toFixed(2)}`).join('  '));
    console.log('작전', Object.entries(byPlan).sort().map(([k, v]) => `${k} ${pct(v)}`).join('  ')); console.log('유대', Object.entries(byBond).sort().map(([k, v]) => `${k} ${pct(v)}`).join('  '));
  }, 1800000);
  // DUOBAL=1 [N=20] [OFF=0] [CASUAL=1 | MIX=1] [LEVEL=1] [QUICK=1] [LEAVE=round]: the 협동 game
  it.runIf(process.env.DUOBAL)('협동 balance', () => {
    const N = +(process.env.N ?? 20), off = +(process.env.OFF ?? 0), level = +(process.env.LEVEL ?? 1), quick = !!process.env.QUICK, hows = process.env.CASUAL ? ['casual', 'casual'] as const : process.env.MIX ? ['careful', 'casual'] as const : ['careful', 'careful'] as const;
    let clears = 0, secs = 0, tp = 0, rounds = 0, held = 0, hid = 0; const lost: Record<number, number[]> = {}, died: Record<number, number> = {};
    for (let i = 0; i < N; i++) {
      const { s, gs } = playDuo(level, 1000 + off + i * 7919, [...hows], quick, st => { rounds++; secs += st.res!.secs; const x = (lost[st.team!.round] ??= [0, 0]); x[0]!++; x[1]! += st.after!.last!.lost; }, +(process.env.LEAVE ?? 0));
      const t = s.after!; if (t.won) clears++; else died[t.round] = (died[t.round] ?? 0) + 1; tp += t.tp; held += t.held; if (t.hidden) hid++; expect(gs[0]!.tp).toBe(t.tp);
    }
    console.log(`협동 ${hows.join('+')} L${level}${quick ? ' 빠른 판' : ''} N=${N}: clear ${((100 * clears) / N).toFixed(0)}%  rounds ${(held / N).toFixed(1)}  tp each ${(tp / N).toFixed(0)}  hidden ${hid}  ${(secs / N).toFixed(0)} s of fighting; with 40 s of 준비 a round ${((tp * 60) / (secs + 40 * rounds)).toFixed(0)} TP a minute\nHP lost by round ${Object.entries(lost).map(([r, x]) => `${r}: ${(x[1]! / x[0]!).toFixed(1)}`).join('  ')}  lost in ${JSON.stringify(died)}`);
  }, 1800000);
});

describe('오토배틀: the field on screen', () => {
  it('every field has its picture, cell for cell (tools/autoplaces), and the first is the shared meadow', () => {
    for (const f of FIELDS) {
      const png = `public/front/auto/${f.id}.png`; expect(existsSync(png), png).toBe(true);
      const b = readFileSync(png); expect([b.readUInt32BE(16), b.readUInt32BE(20)], f.id).toEqual([mapW(f) * 40, mapH(f) * 40]); // the scene draws 40 pixels a cell (ui/components/front/scene.ts CELL)
    }
    expect(FIELDS[0]!.rows).toEqual(FRONT_MAPS.meadow!.rows); expect(FIELDS[0]!.routes).toEqual(FRONT_MAPS.meadow!.routes);
    expect(new Set(FIELDS.map(f => f.ko)).size).toBe(FIELDS.length);
  });
  it('the board between two fights is a battle of its own that stands still: everybody where the player put them', () => {
    for (const seed of [3, 11, 29]) {
      const g = start(seed); for (const id of g.pool.slice(0, 5)) give(g, id); give(g, g.pool[5]!, true); autoLay(g);
      const us = fieldOf(g), b = still(g.map, us); expect(us.length).toBeGreaterThan(0); expect(b.units.length).toBe(us.length); expect(b.foes.length).toBe(0);
      us.forEach((u, i) => { const q = b.units.find(x => x.i === i)!; expect([q.x, q.y, q.dir, q.form]).toEqual([u.x, u.y, u.d, formOf(u.id, u.up)]); });
    }
  });
});
