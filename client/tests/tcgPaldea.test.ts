// 포켓몬 카드 배틀: the sixth 확장팩 「팔데아팩」. [고대활성] wakes in the sun and [쿼크차지] on the electric field (or by 부스트에너지), [연장] keeps them on, the four 재앙 lie on everybody from the bench too.
import { describe, expect, it } from 'vitest';
import { ABILITIES, abilityName, cardName, lookSp, moveName, POKE, poke, setIdOf, suits, TMS, TRAINERS } from '../src/game/games/tcg/cards';
import { act, atksOf, awakeOf, deckProblem, foretell, hpOf, legal, maxHp, newGame, ptsOf, ruinsOn, RUIN, switchCost, WX_MAX, type Act, type Body, type Game, type Side, type SideState } from '../src/game/games/tcg/engine';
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
const sun = { wx: { k: 'sun' as const, till: 8 } }, el = { fd: { k: 'electric' as const, till: 8 } };
const SET = POKE.filter(c => c.s === 'paldea'), OWN = TRAINERS.filter(t => setIdOf(t.id) === 'paldea');

describe('팔데아팩', () => {
  it('70 cards in a set of their own, with words and pictures', () => {
    const set = SETS.find(s => s.id === 'paldea')!; expect(set.gp).toBe(300); expect(set.cards.length).toBe(70); expect([0, 1, 2].map(g => SET.filter(c => c.g === g).length)).toEqual([34, 10, 6]); expect(OWN.length).toBe(14); expect(TMS.filter(t => t.s === 'paldea').length).toBe(6);
    for (const c of SET) { expect(monKey(lookSp(c.l ?? c.sp)), c.id).toBeTruthy(); expect(ABILITIES[c.ab], c.ab).toBeTruthy(); expect(abilityName(c.ab), c.ab).toMatch(/^[가-힣A-Z ]+$/); for (const f of [c.a, ...(c.f ?? []).map(x => x.a)]) for (const a of f) expect(moveName(a.m), a.m).toMatch(/^[가-힣A-Z0-9]+$/); }
    for (const t of OWN) expect(existsSync(`public/${t.k === 'sup' ? `portraits/npc/${t.pic}` : `tcg/${t.pic}`}.png`), t.id).toBe(true);
    for (const d of [...RIVALS.filter(r => r.s === 'paldea').map(r => r.deck), ...TRIAL_DECKS]) expect(deckProblem(d.cards), d.id).toBe(''); expect(RIVALS.filter(r => r.s === 'paldea').length).toBe(4);
  });
  it('the ancient wake in the sun, the ones to come on the electric field, whoever turned it on', () => {
    const a = (m: Partial<Game> = {}) => table([B('greattusk'), B('komala')], [B('blissey')], [], 1, m); expect(awakeOf(a(), a().sd[0].f[0]!)).toBeUndefined(); expect(awakeOf(a(el), a().sd[0].f[0]!)).toBeUndefined(); expect(blow(a(sun), 'headlongrush')).toBe(blow(a(), 'headlongrush') + 20);
    const f = (m: Partial<Game> = {}) => table([B('ironhands'), B('komala')], [B('milotic')], [], 1, m); expect(blow(f(sun), 'drainpunch')).toBe(blow(f(), 'drainpunch')); expect(blow(f(el), 'drainpunch')).toBe(blow(f(), 'drainpunch') + 20);
    const w = (c: string, m: Partial<Game> = {}) => table([B('komala')], [B(c)], [], 1, m), hitOn = (c: string, m: Partial<Game>) => { const g = w(c, m), i = atksOf(g.sd[0].f[0]!).findIndex(x => x.d > 40); return foretell(g, 0, i).n; }; expect(hitOn('screamtail', sun)).toBe(hitOn('screamtail', {}) - 20);
    const q = SET.find(c => c.ab === 'quarkdrive:2')!.id, s = (m: Partial<Game> = {}) => table([B(q, 0), B('komala')], [B('blissey')], [], 1, m); expect(switchCost(s(el), 0)).toBe(0); expect(switchCost(s(), 0)).toBeGreaterThan(0); expect(legal(s(el), 0).some(x => x.k === 'sw')).toBe(true); expect(legal(s(), 0).some(x => x.k === 'sw')).toBe(false);
  });
  it('부스트에너지: wakes the one in front without any sun, once, until it goes back', () => {
    const g = table([B('greattusk'), B('komala')], [B('blissey')], ['t:boosterenergy']); use(g, 't:boosterenergy', 0); const b = g.sd[0].f[0]!; expect(awakeOf(g, b)).toBe(0); expect(b.tool).toBeUndefined(); expect(g.sd[0].trash).toContain('t:boosterenergy'); go(g, { k: 'sw', to: 1 }); expect(awakeOf(g, b)).toBeUndefined();
    const k = table([B('komala')], [B('blissey')], ['t:boosterenergy']); expect(legal(k, 0).some(a => a.k === 'use')).toBe(false);
    // in the sun it is kept for later
    const s = table([B('greattusk')], [B('blissey')], ['t:boosterenergy'], 1, { wx: { k: 'sun', till: 5 } }); use(s, 't:boosterenergy', 0); expect(s.sd[0].f[0]!.tool).toBe('t:boosterenergy'); end(s); expect(s.wx).toBeUndefined(); expect(s.sd[0].f[0]!.tool).toBeUndefined(); expect(awakeOf(s, s.sd[0].f[0]!)).toBe(0);
  });
  it('[연장] keeps what is on, never more than six turns ahead', () => {
    const t = (hand: string[], m: Partial<Game> = {}) => table([B('komala')], [B('blissey')], hand, 1, m), left = (g: Game) => (g.wx ? g.wx.till - g.turn + 1 : 0);
    const a = t(['t:mela']); use(a, 't:mela'); expect(a.wx?.k).toBe('sun'); expect(left(a)).toBe(5); const b = t(['t:mela'], { wx: { k: 'sun', till: 6 } }); use(b, 't:mela'); expect(left(b)).toBe(4); expect(b.ev.some(e => e.e === 'ext')).toBe(true); const c = t(['t:mela'], { wx: { k: 'sun', till: 10 } }); use(c, 't:mela'); expect(left(c)).toBe(WX_MAX + 1); expect(WX_MAX).toBe(6);
    const h = table([B('komala', 6, { tool: 't:heatrock' })], [B('blissey')], ['t:sunnyday']); use(h, 't:sunnyday'); expect(left(h)).toBe(7); const d = t(['t:geeta'], { wx: { k: 'sand', till: 6 }, fd: { k: 'grassy', till: 5 } }); use(d, 't:geeta'); expect([d.wx!.till, d.fd!.till]).toEqual([7, 6]); expect(d.sd[0].hand.length).toBe(2);
    const i = t(['t:iono'], { fd: { k: 'electric', till: 5 } }); use(i, 't:iono'); expect(i.fd!.till).toBe(7);
  });
  it('재앙: from the bench too, on everybody who hasn\'t the same one', () => {
    expect(RUIN.map(k => SET.filter(c => c.ab === k).length)).toEqual([1, 1, 1, 1]); const t = (me: Body[], foe: Body[]) => table(me, foe), none = t([B('komala'), B('pidgeot')], [B('blissey'), B('pidgeot')]), all = [t([B('komala'), B('wochien')], [B('blissey')]), t([B('komala')], [B('blissey'), B('wochien')])]; const i = atksOf(none.sd[0].f[0]!).findIndex(a => a.d > 40 && a.f !== 's'), n = (g: Game) => foretell(g, 0, i).n;
    for (const g of all) { expect(ruinsOn(g)).toEqual(['tabletsofruin']); expect(n(g)).toBeLessThan(n(none)); } const own = (c: string) => foretell(t([B('wochien')], [B('blissey'), B(c)]), 0, 1).n; expect(own('wochien')).toBe(own('pidgeot'));
    const gone = t([B('komala')], [B('blissey'), B('wochien')]); gone.sd[1].f[1] = null; expect(ruinsOn(gone)).toEqual([]);
  });
  it('items and people', () => {
    const c = (tool?: string) => { const g = table([B('fidough')], [B('blissey', 6, tool ? { tool } : {})]); go(g, { k: 'atk', i: mv(g, 0, 'babydolleyes') }); return g.sd[1].f[0]!.weak; }; expect(c()).toBeTruthy(); expect(c('t:clearamulet')).toBeFalsy(); expect(suits('t:boosterenergy', ['komala'])).toBe(false); expect(suits('t:boosterenergy', ['greattusk'])).toBe(true); expect(suits('t:heatrock', ['greattusk'])).toBe(false); expect(suits('t:heatrock', ['ninetales'])).toBe(true); expect(suits('t:terrainextender', ['ex:miraidon'])).toBe(true);
    const k = table([B('komala', 6, { d: 60 }), B('pidgeot', 0, { d: 60 })], [B('blissey')], ['t:katy']); use(k, 't:katy'); expect([k.sd[0].f[0]!.d, k.sd[0].f[1]!.d]).toEqual([40, 40]);
    const l = table([B('staraptor')], [B('blissey')], ['t:larry']), i = atksOf(l.sd[0].f[0]!).findIndex(a => a.t === 'Normal' && a.d), w = i < 0 ? 0 : foretell(l, 0, i).n; use(l, 't:larry'); if (i >= 0) expect(foretell(l, 0, i).n).toBeGreaterThanOrEqual(w + 40);
    const p = (t?: string) => foretell(table([B('pawmot', 6, t ? { tool: t } : {})], [B('blissey')]), 0, 2).n; expect(p('t:punchingglove')).toBe(p() + 20);
  });
  it('어써러셔 and 싸리용 become one', () => {
    const g = table([B('dondozo', 3, { d: 30 }), B('komala')], [B('blissey')], ['tatsugiri']), b = g.sd[0].f[0]!, was = hpOf(b), pts = ptsOf(b); const a = legal(g, 0).find(x => x.k === 'put' && x.on === 0); expect(a).toBeTruthy(); go(g, a!); expect(b.fc).toBeTruthy(); expect(hpOf(b)).toBeGreaterThan(was); expect(maxHp(b)).toBe(220); expect(ptsOf(b)).toBe(pts + 1); expect(legal(g, 0).some(x => x.k === 'sw')).toBe(false); expect(cardName('dondozo')).toBe('어써러셔');
  });
  it('the 도전 open apart, packs hold only the set', () => {
    const m = { tcg: { v: 2, wins: [] } } as unknown as Meta, i = RIVALS.findIndex(r => r.s === 'paldea'); expect(openRival(m, i)).toBe(true); expect(openRival(m, i + 1)).toBe(false); const k = { gp: 3000 } as unknown as Meta; for (let n = 0; n < 10; n++) for (const c of openPack(k, rnd(n), 'paldea')!) expect(setOf(c.id).id).toBe('paldea'); expect(poke('ex:koraidon').s).toBe('paldea');
  });
  it('the computer plays the new decks to the end', () => {
    for (const [x, y] of [['t:past', 't:future'], ['l:geeta', 't:past'], ['t:future', 'b:sun']] as const) { const d = (id: string) => (TRIAL_DECKS.find(k => k.id === id) ?? BASE_DECKS.find(k => k.id === id) ?? RIVALS.find(k => k.id === id)!.deck).cards, g = newGame([d(x), d(y)], 11), r = rnd(5); let n = 0; while (g.ph !== 'end' && n++ < 1500) { const s: Side = g.ph === 'setup' ? (g.sd[0].ready ? 1 : 0) : g.ph === 'pro' ? g.pro[0]! : g.who, a = think(g, s, 2, r); expect(act(g, s, a), JSON.stringify(a)).toBe(true); } expect(g.ph, x).toBe('end'); }
  });
});
