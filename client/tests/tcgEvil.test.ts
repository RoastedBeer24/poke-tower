// 포켓몬 카드 배틀: the seventh 확장팩 「악의 조직팩」. [강탈] takes PP, a tool or an item and lays it under the thief, [탈환] gives everything back when a move brings it down, a [두목] stands on one's side until a Pokemon falls.
import { describe, expect, it } from 'vitest';
import { ABILITIES, abilityName, cardName, moveName, POKE, poke, robs, setIdOf, suits, TMS, TRAINERS } from '../src/game/games/tcg/cards';
import { act, atksOf, atkWhy, copy, deckProblem, foretell, hpOf, legal, lootAt, LOOT_MAX, lootOf, maxHp, newGame, ptsOf, switchCost, typesOf, type Act, type Body, type Game, type Side, type SideState } from '../src/game/games/tcg/engine';
import { BASE_DECKS, RIVALS, TRIAL_DECKS } from '../src/game/games/tcg/decks';
import { think } from '../src/game/games/tcg/bot';
import { openPack, openRival, setOf, SETS } from '../src/game/games/tcg/collect';
import { monKey } from '../src/ui/assets';
import { existsSync } from 'node:fs';
import type { Meta } from '../src/game/types';

const rnd = (n: number) => { let r = n >>> 0; return () => { r = (r + 0x6d2b79f5) >>> 0; let t = r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
let u = 0; const B = (c: string, pp = 6, more: Partial<Body> = {}): Body => ({ u: ++u, c, d: 0, pp, ...more });
const side = (f: Body[], hand: string[] = []): SideState => ({ deck: Array(10).fill('t:potion') as string[], hand, trash: [], f: [...f, ...Array<null>(6 - f.length).fill(null)], pts: 0, pp: 0, more: 0, ready: 1 });
const table = (me: Body[], foe: Body[], hand: string[] = [], rng = 1, more: Partial<Game> = {}): Game => ({ v: 2, rng, turn: 5, who: 0, ph: 'play', sd: [side(me, hand), side(foe)], pro: [], pass: 0, win: null, ev: [], n: 0, m: 1000, ...more });
const mv = (g: Game, s: Side, m: string) => { const i = atksOf(g.sd[s].f[0]!).findIndex(a => a.m === m); expect(i, m).toBeGreaterThanOrEqual(0); return i; };
const go = (g: Game, a: Act) => { expect(act(g, g.who, a), JSON.stringify(a)).toBe(true); return g; }, end = (g: Game) => go(g, { k: 'end' });
const use = (g: Game, c: string, at?: number) => go(g, { k: 'use', h: g.sd[g.who].hand.indexOf(c), ...(at !== undefined ? { at } : {}) });
const blow = (g: Game, m: string) => foretell(g, 0, mv(g, 0, m)).n;
const evil = (me: Body[], foe: Body[], hand: string[] = [], more: Partial<Game> = {}) => table(me, foe, hand, 3, more);
const hit = (g: Game, m: string) => go(g, { k: 'atk', i: mv(g, g.who, m) });
/** dice on which the attack simply lands */
const lands = (f: (rng: number) => Game, m: string, ok: (g: Game) => boolean = () => true): Game => { for (let r = 1; r < 60; r++) { const g = f(r), s = g.who, n = foretell(g, s, mv(g, s, m)).n, v = g.sd[s ? 0 : 1].f[0]!, was = v.d; hit(g, m); const now = [...g.sd[s ? 0 : 1].f].find(b => b?.u === v.u); if ((now ? now.d - was === n : n >= hpOf({ ...v, d: was })) && ok(g)) return g; } throw new Error(`never lands: ${m}`); };
const SET = POKE.filter(c => c.s === 'evil'), OWN = TRAINERS.filter(t => setIdOf(t.id) === 'evil');

describe('악의 조직팩', () => {
  it('70 cards in a set of their own, with words and pictures', () => {
    const set = SETS.find(s => s.id === 'evil')!; expect(set.gp).toBe(300); expect(set.cards.length).toBe(70); expect([0, 1, 2].map(g => SET.filter(c => c.g === g).length)).toEqual([28, 10, 12]); expect(OWN.length).toBe(14); expect(OWN.filter(t => t.k === 'boss').length).toBe(6); expect(TMS.filter(t => t.s === 'evil').length).toBe(6);
    for (const c of SET) { expect(monKey(c.sp), c.id).toBeTruthy(); expect(ABILITIES[c.ab], c.ab).toBeTruthy(); expect(abilityName(c.ab), c.ab).toMatch(/^[가-힣A-Z ]+$/); for (const a of c.a) expect(moveName(a.m), a.m).toMatch(/^[가-힣A-Z0-9]+$/); }
    for (const t of OWN) expect(existsSync(`public/${t.k === 'sup' || t.k === 'boss' ? `portraits/npc/${t.pic}` : `tcg/${t.pic}`}.png`), t.id).toBe(true);
    for (const d of [...RIVALS.filter(r => r.s === 'evil').map(r => r.deck), ...TRIAL_DECKS]) expect(deckProblem(d.cards), d.id).toBe(''); expect(RIVALS.filter(r => r.s === 'evil').length).toBe(4);
    // another card of the same Pokemon: its own card, but not both in one deck
    expect(poke('2:arbok').sp).toBe('arbok'); expect(cardName('2:arbok')).toBe(cardName('arbok')); expect(deckProblem(['arbok', '2:arbok', ...BASE_DECKS[0]!.cards].slice(0, 30))).toMatch(/같은 포켓몬/);
    // legends don't steal, from the hand only four cards do
    for (const c of ['ex:groudon', 'ex:kyogre', 'ex:yveltal']) expect(robs(c)).toBe(false); expect([...SET.filter(c => c.a.some(a => a.x?.rob?.[0] === 'hand')), ...TMS.filter(t => t.a.x?.rob?.[0] === 'hand')].length).toBe(4);
  });
  it('강탈: a tool is worn, once a turn', () => {
    const g = lands(r => table([B('thievul'), B('pidgeot')], [B('blissey', 3, { tool: 't:lifeorb' })], [], r), 'thief'), b = g.sd[0].f[0]!; expect(b.tool).toBe('t:lifeorb'); expect(lootOf(b)).toEqual(['t:lifeorb']); expect(g.sd[1].f[0]!.tool).toBeUndefined(); expect(g.sd[0].rob).toBe(5);
    const held = lands(r => table([B('thievul', 6, { tool: 't:leftovers' })], [B('blissey', 3, { tool: 't:lifeorb' })], [], r), 'thief').sd[0].f[0]!; expect(held.tool).toBe('t:leftovers'); expect(lootOf(held)).toEqual(['t:lifeorb']);
    const pp = lands(r => table([B('delcatty', 3)], [B('blissey', 3)], [], r), 'covet'); expect(pp.sd[0].f[0]!.pp).toBe(3); expect(pp.sd[1].f[0]!.pp).toBeGreaterThanOrEqual(2); expect(lootOf(pp.sd[0].f[0]!)).toEqual(['pp']);
    const full = lands(r => table([B('thievul', 6, { lt: Array(LOOT_MAX).fill('pp') as string[] })], [B('blissey', 3, { tool: 't:lifeorb' })], [], r), 'thief'); expect(full.sd[1].f[0]!.tool).toBe('t:lifeorb');
  });
  it('점착 and 방호패드 keep it, 끈적끈적바늘 is a lure', () => {
    const s = (foe: string, more: Partial<Body>) => lands(r => table([B('thievul')], [B(foe, 3, more)], [], r), 'thief'); expect(s('muk', { tool: 't:lifeorb' }).sd[1].f[0]!.tool).toBe('t:lifeorb'); expect(s('blissey', { tool: 't:protectivepads' }).sd[1].f[0]!.tool).toBe('t:protectivepads');
    const b = s('blissey', { tool: 't:stickybarb' }); expect(b.sd[0].f[0]!.tool).toBe('t:stickybarb'); expect(b.sd[0].f[0]!.d).toBeGreaterThanOrEqual(20);
  });
  it('from the hand: only an item, used from the next turn on, it lies in its owner\'s trash then', () => {
    const g = table([B('beheeyem'), B('pidgeot', 0, { d: 60 })], [B('blissey')]); g.sd[1].hand = ['charizard', 't:potion', 't:oak']; hit(g, 'trick'); expect(g.sd[0].f[0]!.lt).toEqual(['t:potion']); expect(g.sd[1].hand.slice(0, 2)).toEqual(['charizard', 't:oak']); g.who = 0; g.ph = 'play'; g.turn = 5; expect(lootAt(g, 0)).toEqual([]); g.turn = 7; delete g.sd[0].did; delete g.sd[0].f[0]!.rest;
    const [[h, c]] = lootAt(g, 0) as [[number, string, number]]; expect(c).toBe('t:potion'); expect(h).toBeLessThan(0); const was = g.sd[1].trash.length; expect(legal(g, 0).some(a => a.k === 'use' && a.h === h)).toBe(true); go(g, { k: 'use', h, at: 1 }); expect(g.sd[0].f[1]!.d).toBeLessThan(60); expect(g.sd[1].trash.length).toBe(was + 1); expect(g.sd[0].f[0]!.lt ?? []).toEqual([]);
  });
  it('탈환: brought down by a move, everything goes back and a card is drawn; otherwise only to the trash', () => {
    const t = (more: Partial<Body>) => (r: number) => { const g = table([B('arcanine', 2), B('pidgeot')], [B('purrloin', 3, { d: 60, ...more }), B('blissey')], [], r); return g; };
    const g = lands(t({ lt: ['pp', 'pp'], tool: 't:lifeorb', wt: 't:lifeorb' }), 'extremespeed'); expect(g.sd[0].f[0]!.pp).toBe(2); expect(g.sd[0].hand).toContain('t:lifeorb'); expect(g.sd[0].hand.length).toBe(2);
    const spent = lands(t({ pp: 1, lt: ['pp', 'pp'] }), 'extremespeed'); expect(spent.sd[0].f[0]!.pp).toBe(1); const none = lands(t({}), 'extremespeed'); expect(none.sd[0].hand.length).toBe(0);
    const p = table([B('pidgeot'), B('lapras')], [B('blissey')]); p.sd[0].f[0] = B('purrloin', 1, { d: 60, st: 'psn', sk: 5, tool: 't:lifeorb', wt: 't:lifeorb' }); end(p); expect(p.sd[0].f[0]?.c).not.toBe('purrloin'); expect(p.sd[1].trash).toContain('t:lifeorb'); expect(p.sd[1].hand).not.toContain('t:lifeorb');
    const c = table([B('lapras', 1)], [B('purrloin', 2, { lt: ['pp'] })], ['t:cassiopeia']); use(c, 't:cassiopeia'); expect(c.sd[0].f[0]!.pp).toBe(2); expect(c.sd[1].f[0]!.pp).toBe(1);
  });
  it('a copy shares no loot', () => { const g = table([B('purrloin', 2, { lt: ['pp'] }), B('pidgeot')], [B('arcanine', 6), B('blissey')]), c = copy(g), was = JSON.stringify(g); for (let r = 0; r < 12; r++) { const k = copy(c); k.rng = r; hit(k, 'thief'); act(k, 1, { k: 'atk', i: 0 }); } expect(JSON.stringify(g)).toBe(was); });
  it('두목: stands until one of mine falls, one at a time, one 서포터 a turn', () => {
    const g = evil([B('nidoqueen'), B('pidgeot')], [B('blissey')], ['t:bossmaxie', 't:oak', 't:bossarchie']); use(g, 't:bossmaxie'); expect(g.sd[0].boss?.c).toBe('t:bossmaxie'); expect(g.wx?.k).toBe('sun'); expect(legal(g, 0).some(a => a.k === 'use')).toBe(false); g.sd[0].sup = 0 as never; use(g, 't:bossarchie'); expect(g.sd[0].boss?.c).toBe('t:bossarchie'); expect(g.sd[0].trash).toContain('t:bossmaxie'); expect(g.wx?.k).toBe('rain');
    const fall = (boss: string) => lands(r => { const t = table([B('arcanine', 6), B('pidgeot')], [B('purrloin', 0, { d: 60 }), B('komala'), B('blissey')], [], r); t.sd[1].boss = { c: boss }; return t; }, 'extremespeed'); expect(fall('t:bossgiovanni').sd[1].boss).toBeUndefined(); expect(fall('t:bossguzma').sd[1].boss).toEqual({ c: 't:bossguzma', k: 1 });
  });
  it('what each of them does', () => {
    const w = (me: Body, m: string, boss?: string, foe = B('blissey'), his?: string) => { const g = evil([me, B('pidgeot')], [foe, B('pidgeot')]); if (boss) g.sd[0].boss = { c: boss }; if (his) g.sd[1].boss = { c: his }; return blow(g, m); };
    const lt = () => B('thievul', 6, { lt: ['pp'] }); expect(w(lt(), 'thief', 't:bossgiovanni')).toBe(w(lt(), 'thief') + 30); expect(w(B('thievul'), 'thief', 't:bossgiovanni')).toBe(w(B('thievul'), 'thief')); expect(w(B('lokix'), 'lashout', 't:bossguzma')).toBe(w(B('lokix'), 'lashout') + 10);
    expect(w(B('arcanine'), 'extremespeed', undefined, B('nidoqueen'), 't:bossmaxie')).toBe(w(B('arcanine'), 'extremespeed', undefined, B('nidoqueen')) - 10);
    const a = evil([B('crawdaunt'), B('pidgeot')], [B('blissey')]); expect(switchCost(a, 0)).toBe(1); a.sd[0].boss = { c: 't:bossarchie' }; expect(switchCost(a, 0)).toBe(0);
    const l = evil([B('pyroar'), B('pidgeot', 0, { d: 50 })], [B('blissey')]); l.sd[0].boss = { c: 't:bosslysandre' }; end(l); expect([l.sd[0].f[0]!.d, l.sd[0].f[1]!.d, l.sd[1].f[0]!.d]).toEqual([10, 30, 10]);
    const h = evil([B('pyroar')], [B('blissey')], ['t:lifeorb', 't:leftovers']); h.sd[1].boss = { c: 't:bossghetsis' }; const n = h.sd[1].hand.length; use(h, 't:lifeorb', 0); expect(h.sd[1].hand.length).toBe(n + 1);
  });
  it('원시회귀, 레드카드, 도발, 연막탄', () => {
    const p = evil([B('ex:groudon')], [B('blissey')], ['t:redorb']), b = p.sd[0].f[0]!, hp = maxHp(b), pt = ptsOf(b); use(p, 't:redorb', 0); expect(b.gim?.k).toBe('mega'); expect(maxHp(b)).toBe(hp + 40); expect(typesOf(b)).toEqual(['Ground', 'Fire']); expect(ptsOf(b)).toBe(pt + 1); expect(suits('t:redorb', ['komala'])).toBe(false); expect(suits('t:redorb', ['ex:kyogre'])).toBe(true); expect(legal(evil([B('blissey')], [B('blissey')], ['t:redorb']), 0).some(a => a.k === 'use')).toBe(false);
    const r = lands(k => table([B('thievul'), B('pidgeot')], [B('blissey', 3, { tool: 't:redcard' })], [], k), 'thief', g => g.sd[1].f[0]!.tool === undefined); expect(r.sd[0].f.some(x => x?.c === 'thievul')).toBe(true);
    const t = evil([B('murkrow')], [B('scizor', 6), B('pidgeot')]); hit(t, 'taunt'); if (t.sd[1].f[0]!.gag) { const i = atksOf(t.sd[1].f[0]!).findIndex(a => a.k === 'z'); if (i >= 0) expect(atkWhy(t, 1, i)).toMatch(/도발/); }
    const s = evil([B('thievul', 3, { lt: ['pp'] }), B('pidgeot')], [B('blissey')], ['t:smokeball']); use(s, 't:smokeball', 1); expect(s.sd[0].f[0]!.c).toBe('pidgeot'); expect(s.sd[0].hand.length).toBe(1); expect(legal(evil([B('thievul'), B('pidgeot')], [B('blissey')], ['t:smokeball']), 0).some(a => a.k === 'use')).toBe(false);
  });
  it('the 도전 open apart, packs hold only the set', () => {
    const m = { tcg: { v: 2, wins: [] } } as unknown as Meta, i = RIVALS.findIndex(r => r.s === 'evil'); expect(openRival(m, i)).toBe(true); expect(openRival(m, i + 1)).toBe(false); const k = { gp: 3000 } as unknown as Meta; for (let n = 0; n < 10; n++) for (const c of openPack(k, rnd(n), 'evil')!) expect(setOf(c.id).id).toBe('evil'); expect(poke('ex:groudon').s).toBe('evil');
  });
  it('the computer plays the new decks to the end', () => {
    for (const [x, y] of [['t:thief', 't:landsea'], ['e:guzma', 't:thief'], ['t:landsea', 'b:sun']] as const) { const d = (id: string) => (TRIAL_DECKS.find(k => k.id === id) ?? BASE_DECKS.find(k => k.id === id) ?? RIVALS.find(k => k.id === id)!.deck).cards, g = newGame([d(x), d(y)], 11), r = rnd(5); let n = 0; while (g.ph !== 'end' && n++ < 1500) { const s: Side = g.ph === 'setup' ? (g.sd[0].ready ? 1 : 0) : g.ph === 'pro' ? g.pro[0]! : g.who, a = think(g, s, 2, r); expect(act(g, s, a), JSON.stringify(a)).toBe(true); } expect(g.ph, x).toBe('end'); }
  });
});
