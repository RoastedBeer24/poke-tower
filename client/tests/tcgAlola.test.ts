// 포켓몬 카드 배틀: the third 확장팩 「알로라팩」. [시련] = a goal laid open, met = a Z크리스탈; [Z기술] = one blow a match; [울트라홀] = open for some turns, only then 울트라비스트 come out of the hand; 주인 포켓몬 = an aura and a 미니 at its side.
import { describe, expect, it } from 'vitest';
import { ABILITIES, abilityName, cardName, flipText, isPoke, isTrialCard, isUb, moveName, ownZ, POKE, setIdOf, suits, TMS, trainer, TRAINERS, TRIAL, Z_OWN } from '../src/game/games/tcg/cards';
import { act, atksOf, canZ, deckProblem, filmed, foretell, HOLE_TURNS, hpOf, legal, newGame, zOf, type Act, type Body, type Game, type Side, type SideState } from '../src/game/games/tcg/engine';
import { RIVALS, TRIAL_DECKS } from '../src/game/games/tcg/decks';
import { think } from '../src/game/games/tcg/bot';
import { build, openPack, openRival, setOf, SETS } from '../src/game/games/tcg/collect';
import { draftDeck, draftPick, newDraft, DRAFT_PICKS } from '../src/game/games/tcg/draft';
import { mendDeck } from '../src/game/games/tcg/talk';
import { freshTcg, tcgStep, toAct } from '../src/game/games/tcg/room';
import { monKey } from '../src/ui/assets';
import { existsSync } from 'node:fs';
import type { Meta } from '../src/game/types';

const rnd = (n: number) => { let r = n >>> 0; return () => { r = (r + 0x6d2b79f5) >>> 0; let t = r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
let u = 0; const B = (c: string, pp = 6, more: Partial<Body> = {}): Body => ({ u: ++u, c, d: 0, pp, ...more });
const side = (f: Body[], hand: string[] = [], deck: string[] = []): SideState => ({ deck: [...deck, ...Array(10).fill('t:potion') as string[]], hand, trash: [], f: [...f, ...Array<null>(6 - f.length).fill(null)], pts: 0, pp: 0, more: 0, ready: 1 });
const table = (me: Body[], foe: Body[], hand: string[] = [], rng = 1, deck: string[] = []): Game => ({ v: 2, rng, turn: 5, who: 0, ph: 'play', sd: [side(me, hand, deck), side(foe)], pro: [], pass: 0, win: null, ev: [], n: 0, m: 1000 });
const mv = (g: Game, s: Side, m: string) => { const i = atksOf(g.sd[s].f[0]!).findIndex(a => a.m === m); expect(i, m).toBeGreaterThanOrEqual(0); return i; };
const go = (g: Game, a: Act) => { expect(act(g, g.who, a), JSON.stringify(a)).toBe(true); return g; }, hit = (g: Game, m: string, z?: 1) => go(g, { k: 'atk', i: mv(g, g.who, m), ...(z ? { z } : {}) });
/** a table on which the blow lands */
const lands = (make: (r: number) => Game, m: string, z?: 1) => { for (let r = 3; r < 9000; r += 97) { const g = make(r); hit(g, m, z); if (!g.ev.some(e => e.e === 'd20')) return g; } throw new Error('never'); };
const use = (g: Game, c: string, at?: number) => go(g, { k: 'use', h: g.sd[g.who].hand.indexOf(c), ...(at !== undefined ? { at } : {}) });
const tr = (g: Game, s: Side = 0) => g.sd[s].tr;
const SET = POKE.filter(c => c.s === 'alola');

describe('알로라팩', () => {
  it('70 cards in a set of their own, with words and pictures', () => {
    const set = SETS.find(s => s.id === 'alola')!; expect(set.gp).toBe(300); expect(set.cards.length).toBe(70); expect([0, 1, 2].map(g => SET.filter(c => c.g === g).length)).toEqual([34, 10, 6]); expect(TRAINERS.filter(t => setIdOf(t.id) === 'alola').length).toBe(14); expect(TMS.filter(t => t.s === 'alola').length).toBe(6); expect(SET.filter(c => c.ub).length).toBe(10); expect(SET.filter(c => c.tot).length).toBeGreaterThan(4);
    for (const c of SET) { expect(monKey(c.sp), c.id).toBeTruthy(); expect(ABILITIES[c.ab], c.ab).toBeTruthy(); expect(abilityName(c.ab)).toMatch(/^[가-힣A-Z ]+$/); if (c.ub) { expect(abilityName(c.ab)).toBe('비스트부스트'); expect(flipText(c.id)).toContain('[울트라홀]'); } if (c.tot) expect(flipText(c.id)).toContain('[강화]'); }
    for (const t of TRAINERS.filter(t => setIdOf(t.id) === 'alola')) expect(existsSync(`public/${t.k === 'sup' || t.k === 'trial' ? `portraits/npc/${t.pic}` : `tcg/${t.pic}`}.png`), t.id).toBe(true);
    for (const m of Object.values(Z_OWN).map(z => z[1])) expect(moveName(m), m).toMatch(/^[가-힣A-Z0-9]+$/); for (const id in TRIAL) expect(trainer(id)!.text).toMatch(/^\[시련\]: .+ → Z크리스탈/);
  });
  it('시련: laid open on my side, a second one takes its place, nothing counts from before', () => {
    const g = table([B('primarina', 6, { d: 100 })], [B('blissey')], ['t:lana', 't:potion', 't:mina', 't:potion']); use(g, 't:potion', 0); use(g, 't:lana'); expect(tr(g)).toMatchObject({ c: 't:lana', n: 0 }); expect(g.sd[0].trash).not.toContain('t:lana'); use(g, 't:potion', 0); expect(tr(g)!.n).toBeGreaterThan(0); use(g, 't:mina'); expect(tr(g)).toMatchObject({ c: 't:mina', n: 0 }); expect(g.sd[0].trash).toContain('t:lana');
    // with the 기믹 used (or a crystal in hand) it is worth two cards
    for (const w of ['gim', 'zc'] as const) { const h = table([B('primarina', 6, { d: 100 })], [B('blissey')], ['t:lana', 't:potion']); h.sd[0][w] = 1; use(h, 't:lana'); h.sd[0].tr = { ...tr(h)!, n: 90 }; use(h, 't:potion', 0); expect(tr(h)).toBeUndefined(); expect(h.sd[0].hand.length).toBe(2); expect(h.sd[0].zc).toBe(w === 'zc' ? 1 : undefined); expect(h.ev.some(e => e.e === 'trial' && e.z === 0)).toBe(true); }
  });
  it('시련: each is met by what it says', () => {
    const open = (g: Game, c: string, n = 0) => { g.sd[0].tr = { c, n, k: g.turn }; return g; }, done = (g: Game, t: string) => { expect(g.sd[0].zc, t).toBe(1); expect(tr(g)).toBeUndefined(); };
    done(lands(r => { const g = open(table([B('turtonator', 6, { d: 20 })], [B('komala', 6, { d: 70 })], [], r), 't:kiawe'); g.sd[1].f[1] = B('blissey'); return g; }, 'overheat'), 'Fire');
    expect(lands(r => { const g = open(table([B('turtonator')], [B('komala', 6, { d: 70 })], [], r), 't:kiawe'); g.sd[1].f[1] = B('blissey'); return g; }, 'overheat').sd[0].zc).toBeUndefined();
    const m = open(table([B('blissey', 6, { d: 90 })], [B('blissey')], Array(4).fill('t:potion') as string[]), 't:mallow'); for (let i = 0; i < 4; i++) { m.sd[0].f[0]!.d = 90; use(m, 't:potion', 0); } done(m, 'Grass');
    const s = open(table([B('jolteon', 4)], [B('blissey')]), 't:sophocles'); s.sd[0].pp = 1; go(s, { k: 'pp', at: 0 }); done(s, 'Electric');
    const f = open(table([B('shiinotic')], [B('blissey')]), 't:mina', 1); hit(f, 'strengthsap'); done(f, 'Fairy');
    done(lands(r => { const g = open(table([B('machamp')], [B('ex:kartana', 6, { d: 165 }), B('blissey')], [], r), 't:grandtrial'); return g; }, 'crosschop'), '*');
    let i = open(table([B('gengar')], [B('blissey')]), 't:ilima', 2); i.sd[0].tr = { ...i.sd[0].tr!, l: ['Ghost', 'Poison'] }; i = lands(r => { const g = JSON.parse(JSON.stringify(i)) as Game; g.rng = r; return g; }, 'shadowball'); expect(tr(i)!.n).toBe(2);
  });
  it('Z기술: only of a Pokemon with one of its own; never misses, half through a 막기, the crystal gone, one 기믹 a match', () => {
    const make = (r: number, c = 'primarina', foe = 'blissey', more: Partial<Body> = {}) => { const g = table([B(c)], [B(foe, 6, more)], ['t:megastone'], r); g.sd[0].zc = 1; return g; }, m = 'sparklingaria';
    const g = make(1), i = mv(g, 0, m), a = atksOf(g.sd[0].f[0]!)[i]!; expect(canZ(g, 0, i)).toBe(true); expect(zOf(g.sd[0].f[0]!, a)).toMatchObject({ m: 'oceanicoperetta', d: a.d + 50, c: a.c }); expect(foretell(g, 0, i, undefined, 1).n).toBeGreaterThan(foretell(g, 0, i).n + 40);
    for (let r = 1; r < 200; r++) { const h = make(r); hit(h, m, 1); expect(h.ev.some(e => e.e === 'd20' && e.k === 'miss')).toBe(false); expect(h.ev.some(e => e.e === 'z' && e.m === 'oceanicoperetta')).toBe(true); expect(h.sd[0].gim).toBe(1); expect(h.sd[0].zc).toBeUndefined(); expect(h.sd[1].f[0]?.d ?? 999).toBeGreaterThan(100); }
    const lap = make(1, 'lapras'), k = mv(lap, 0, 'surf'); expect(zOf(lap.sd[0].f[0]!, atksOf(lap.sd[0].f[0]!)[k]!)).toBeNull(); expect(canZ(lap, 0, k)).toBe(false); expect(act(lap, 0, { k: 'atk', i: k, z: 1 })).toBe(false); const used = make(1); used.sd[0].gim = 1; expect(canZ(used, 0, i)).toBe(false);
    const up = make(1, 'eevee'); hit(up, 'helpinghand', 1); expect(up.sd[0].f[0]).toMatchObject({ grow: 60, wall: 40 });
    for (const id in Z_OWN) { const c = POKE.filter(p => p.sp === id || p.l === id || p.f?.some(f => f.l === id)); expect(c.length, id).toBeGreaterThan(0); expect(c.some(p => ownZ(p.id)), id).toBe(true); } expect(suits('t:lana', ['lapras'])).toBe(false); expect(suits('t:lana', ['primarina'])).toBe(true);
    expect(deckProblem([...Array(28).fill('pikachu') as string[], 't:lana', 't:lana'])).not.toBe(''); expect(ownZ('garchomp')).toBe(false);
  });
  it('울트라홀: 울트라비스트 only while it is open, on both sides; it shuts by itself', () => {
    const g = table([B('blissey')], [B('blissey')], ['ex:kartana', 't:moonflute']); expect(legal(g, 0).some(a => a.k === 'put')).toBe(false); expect(act(g, 0, { k: 'put', h: 0 })).toBe(false); use(g, 't:moonflute'); expect(g.hole).toBe(5 + HOLE_TURNS); expect(legal(g, 0).some(a => a.k === 'put')).toBe(true); go(g, { k: 'put', h: 0 }); expect(g.sd[0].f[1]!.c).toBe('ex:kartana');
    g.sd[1].hand = ['nihilego']; go(g, { k: 'end' }); expect(legal(g, 1).some(a => a.k === 'put')).toBe(true); for (let n = 0; n < HOLE_TURNS; n++) go(g, { k: 'end' }); expect(g.hole).toBeUndefined(); expect(g.sd[0].f[1]!.c).toBe('ex:kartana');
    for (let n = 0; n < 60; n++) { const s = newGame([RIVALS.find(r => r.id === 'a:nanu')!.deck.cards, TRIAL_DECKS.find(d => d.id === 't:rift')!.cards], n * 31 + 7); for (const k of [0, 1] as const) { const l = legal(s, k); expect(l.length, `${n}`).toBeGreaterThan(0); for (const a of l) if (a.k === 'set') expect(isUb(s.sd[k].hand[a.f[0]!]!)).toBe(false); } }
  });
  it('주인 포켓몬: once a match an aura and a 미니 out of the deck', () => {
    const g = table([B('blissey'), B('vikavolt')], [B('blissey')], [], 1, ['komala']); go(g, { k: 'sw', to: 1 }); expect(g.sd[0].f[0]).toMatchObject({ c: 'vikavolt', au: 1, grow: 20 }); expect(g.sd[0].f.some(b => b?.c === 'komala')).toBe(true); expect(g.sd[0].deck).not.toContain('komala'); const n = g.sd[0].f.filter(Boolean).length; go(g, { k: 'end' }); go(g, { k: 'end' }); go(g, { k: 'sw', to: 1 }); go(g, { k: 'end' }); go(g, { k: 'end' }); go(g, { k: 'sw', to: 1 }); expect(g.sd[0].f.filter(Boolean).length).toBe(n);
  });
  it('the decks and the four 도전: played to the end, nothing lost, never stuck; the same steps give the same film', () => {
    const f = RIVALS.filter(r => r.s === 'alola'), decks = [...TRIAL_DECKS.filter(d => d.id === 't:isle' || d.id === 't:rift'), ...f.map(r => r.deck)]; expect(f.length).toBe(4); expect(f.every(r => r.id.startsWith('a:'))).toBe(true); expect(openRival({} as Meta, RIVALS.indexOf(f[0]!))).toBe(true);
    let met = 0, zs = 0, holes = 0, beasts = 0; for (let n = 0; n < 48; n++) { const r = rnd(n + 9), a = decks[n % decks.length]!.cards, b = n % 2 ? decks[(n * 5 + 1) % decks.length]!.cards : build(() => 2, null, c => r() * 200 + (setOf(c).id === 'alola' ? 100 : 0)); let g = newGame([a, b], n * 71 + 3), k = 0; while (g.ph !== 'end' && k++ < 1500) { const s: Side = g.ph === 'setup' ? (g.sd[0].ready ? 1 : 0) : g.ph === 'pro' ? g.pro[0]! : g.who, x = n % 4 === 3 ? legal(g, s)[Math.floor(r() * legal(g, s).length)]! : think(g, s, 1, r), q = filmed(g, s, x)!; expect(q, JSON.stringify(x)).toBeTruthy(); act(g, s, x); expect(JSON.stringify(q.g)).toBe(JSON.stringify(g)); g = JSON.parse(JSON.stringify(g)); for (const { ev: e } of q.film) { if (e.e === 'trial' && e.z !== undefined) met++; if (e.e === 'z') zs++; if (e.e === 'hole' && e.on) holes++; if (e.e === 'put' && isUb(e.c)) beasts++; } for (const p of g.sd) for (const y of p.f) if (y) expect(hpOf(y)).toBeGreaterThan(0); } expect(g.ph).toBe('end'); }
    expect(met).toBeGreaterThan(8); expect(zs).toBeGreaterThan(5); expect(holes).toBeGreaterThan(8); expect(beasts).toBeGreaterThan(10);
  }, 60_000);
  it('decks put together: what needs another card comes with it; packs give this set only', () => {
    expect(suits('t:moonflute', ['garchomp'])).toBe(false); expect(suits('t:moonflute', ['ex:kartana'])).toBe(true); expect(suits('t:zpowerring', ['garchomp'])).toBe(false);
    for (let n = 0; n < 40; n++) { const r = rnd(n), d = build(() => 2, null, c => r() * 200 + (setOf(c).id === 'alola' ? 80 : 0)); expect(deckProblem(d)).toBe(''); for (const c of d) { expect(suits(c, d), c).toBe(true); expect(isUb(c), c).toBe(false); } const f = newDraft(n * 77 + 1); while (f.picks.length < DRAFT_PICKS) draftPick(f, f.offer[Math.floor(r() * 3)]!); expect(draftDeck(f).some(c => isUb(c) || isTrialCard(c))).toBe(false); }
    const m = { gp: 3000 } as unknown as Meta; for (let i = 0; i < 10; i++) for (const c of openPack(m, rnd(i), 'alola')!) expect(setOf(c.id).id).toBe('alola');
    const all = mendDeck(m, { name: '틈', cards: [...SET.filter(c => c.ub).map(c => ({ id: c.id, n: 1 })), { id: 't:lana', n: 2 }, { id: 't:moonflute', n: 2 }] }, 'all'); expect(deckProblem(all.cards), all.out.join()).toBe(''); expect(all.cards.filter(isPoke).some(c => !isUb(c))).toBe(true); expect(cardName('t:lana')).toBe('수련의 시련');
  });
  it('between friends: Z기술 and all go over the wire', () => {
    const wire = <T,>(x: T): T => JSON.parse(JSON.stringify(x)), decks = [TRIAL_DECKS.find(d => d.id === 't:isle')!.cards, RIVALS.find(r => r.id === 'a:nanu')!.deck.cards]; let z = 0;
    for (let n = 0; n < 6; n++) {
      const r = rnd(n + 40); let s = freshTcg('a', '가'), now = 0; const tell = (from: string, d: Record<string, unknown> & { t: string }) => { const x = tcgStep(s, 'a', from, wire(d), ['a', 'b'], now, r); expect(x, JSON.stringify(d).slice(0, 80)).toBeTruthy(); s = wire(x!); };
      (['a', 'b'] as const).forEach((p, i) => tell(p, { t: 'tc-hello', name: p, seat: { cards: decks[(i + n) % 2], shiny: [], deck: '덱', look: 'hero_m' } })); (['a', 'b'] as const).forEach(p => tell(p, { t: 'tc-ready', on: true })); const mine = wire(s.from!);
      for (let i = 0; i < 900 && s.phase === 'play'; i++) { const k = toAct(s.game!)[0]!, a = think(s.game!, k, 2, r), at = s.acts.length; if (a.k === 'atk' && a.z) z++; now += 10; tell(s.in[k]!, { t: 'tc-act', m: s.match, n: at, a }); const l = s.acts[at]!; expect(act(mine, l.s, l.a)).toBe(true); expect(mine.sd.map(q => [q.f, q.tr, q.zc])).toEqual(s.game!.sd.map(q => [q.f, q.tr, q.zc])); }
      expect(s.phase).toBe('end'); expect(mine.win).toBe(s.game!.win);
    }
    expect(z).toBeGreaterThan(0);
  }, 60_000);
});
