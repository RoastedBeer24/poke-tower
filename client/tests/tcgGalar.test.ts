// 포켓몬 카드 배틀: the fourth 확장팩 「가라르팩」. 거다이맥스 = only those with a Gigantamax look, each with a 거다이맥스기술 of its own; 스타디움 = a 함성 both sides draw at; [거인 사냥] = more on a large one.
import { describe, expect, it } from 'vitest';
import { ABILITIES, abilityName, G_OWN, isGm, moveName, POKE, setIdOf, suits, TMS, TRAINERS } from '../src/game/games/tcg/cards';
import { act, atksOf, blow, canRoar, deckProblem, filmed, foretell, hpOf, legal, maxHp, newGame, ROAR, switchCost, typesOf, type Act, type Body, type Game, type Side, type SideState } from '../src/game/games/tcg/engine';
import { RIVALS, TRIAL_DECKS } from '../src/game/games/tcg/decks';
import { think } from '../src/game/games/tcg/bot';
import { build, openPack, openRival, setOf, SETS } from '../src/game/games/tcg/collect';
import { draftDeck, draftPick, newDraft, DRAFT_PICKS } from '../src/game/games/tcg/draft';
import { freshTcg, tcgStep, toAct } from '../src/game/games/tcg/room';
import { monKey } from '../src/ui/assets';
import { existsSync } from 'node:fs';
import type { Meta } from '../src/game/types';

const rnd = (n: number) => { let r = n >>> 0; return () => { r = (r + 0x6d2b79f5) >>> 0; let t = r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
let u = 0; const B = (c: string, pp = 6, more: Partial<Body> = {}): Body => ({ u: ++u, c, d: 0, pp, ...more }), big = { gim: { k: 'gmax' as const, till: 9 } };
const side = (f: Body[], hand: string[] = [], deck: string[] = []): SideState => ({ deck: [...deck, ...Array(10).fill('t:potion') as string[]], hand, trash: [], f: [...f, ...Array<null>(6 - f.length).fill(null)], pts: 0, pp: 0, more: 0, ready: 1 });
const table = (me: Body[], foe: Body[], hand: string[] = [], rng = 1, deck: string[] = []): Game => ({ v: 2, rng, turn: 5, who: 0, ph: 'play', sd: [side(me, hand, deck), side(foe)], pro: [], pass: 0, win: null, ev: [], n: 0, m: 1000 });
const mv = (g: Game, s: Side, m: string) => { const i = atksOf(g.sd[s].f[0]!).findIndex(a => a.m === m); expect(i, m).toBeGreaterThanOrEqual(0); return i; };
const go = (g: Game, a: Act) => { expect(act(g, g.who, a), JSON.stringify(a)).toBe(true); return g; }, hit = (g: Game, m: string) => go(g, { k: 'atk', i: mv(g, g.who, m) }), end = (g: Game) => go(g, { k: 'end' });
/** a table on which the blow lands, no 1 and no 20 */
const lands = (make: (r: number) => Game, m: string) => { for (let r = 3; r < 9000; r += 97) { const g = make(r); hit(g, m); if (!g.ev.some(e => e.e === 'd20')) return g; } throw new Error('never'); };
const use = (g: Game, c: string, at?: number) => go(g, { k: 'use', h: g.sd[g.who].hand.indexOf(c), ...(at !== undefined ? { at } : {}) });
const SET = POKE.filter(c => c.s === 'galar');

describe('가라르팩', () => {
  it('70 cards in a set of their own, with words and pictures', () => {
    const set = SETS.find(s => s.id === 'galar')!; expect(set.gp).toBe(300); expect(set.cards.length).toBe(70); expect([0, 1, 2].map(g => SET.filter(c => c.g === g).length)).toEqual([34, 10, 6]); expect(TRAINERS.filter(t => setIdOf(t.id) === 'galar').length).toBe(14); expect(TMS.filter(t => t.s === 'galar').length).toBe(6);
    for (const c of SET) { expect(monKey(c.l ?? c.sp), c.id).toBeTruthy(); expect(ABILITIES[c.ab], c.ab).toBeTruthy(); expect(abilityName(c.ab), c.ab).toMatch(/^[가-힣A-Z ]+$/); for (const a of c.a) expect(moveName(a.m), a.m).toMatch(/^[가-힣A-Z0-9]+$/); }
    for (const t of TRAINERS.filter(t => setIdOf(t.id) === 'galar')) expect(existsSync(`public/${t.k === 'sup' ? `portraits/npc/${t.pic}` : `tcg/${t.pic}`}.png`), t.id).toBe(true);
  });
  it('거다이맥스: every one with the look has a 거다이맥스기술 and a blow that becomes it; nobody else may', () => {
    const gm = POKE.filter(c => c.gm); expect(gm.length).toBeGreaterThan(35); expect(Object.keys(G_OWN).length).toBe(33);
    for (const c of gm) { const o = G_OWN[c.gm!]!; expect(o, c.gm).toBeTruthy(); expect(moveName(o[0]), o[0]).toMatch(/^거다이[가-힣]+$/); const l = atksOf(B(c.id, 6, big)); expect(l.some(a => a.m === o[0] && a.o), c.id).toBe(true); expect(atksOf(B(c.id)).some(a => a.m === o[0])).toBe(false); }
    const g = table([B('lapras')], [B('blissey')], ['t:dynamaxband']); const h = maxHp(g.sd[0].f[0]!); use(g, 't:dynamaxband', 0); expect(maxHp(g.sd[0].f[0]!)).toBe(h + 60); expect(g.sd[0].gim).toBe(1); for (let i = 0; i < 5; i++) { expect(g.sd[0].f[0]!.gim?.k).toBe('gmax'); end(g); } expect(g.sd[0].f[0]!.gim).toBeUndefined(); expect(maxHp(g.sd[0].f[0]!)).toBe(h);
    expect(suits('t:dynamaxband', ['garchomp'])).toBe(false); expect(suits('t:dynamaxband', ['lapras'])).toBe(true); expect(suits('t:leon', ['lapras'])).toBe(false); expect(suits('t:leon', ['lapras', 't:stadium'])).toBe(true);
  });
  it('what each 거다이맥스기술 does', () => {
    const at = (c: string, m: string, foe = 'blissey', more: Partial<Body> = {}) => lands(r => table([B(c, 6, big)], [B(foe, 6, more), B('komala')], [], r), m), after = (g: Game) => { const d = g.sd[1].f[0]!.d; end(g); return g.sd[1].f[0]!.d - d; };
    const w = at('ex:charizard', 'gmaxwildfire', 'ex:snorlax'), d0 = w.sd[1].f[0]!.d; expect(d0).toBeGreaterThan(0); end(w); expect(w.sd[1].f[0]!.d).toBe(d0 + 20); end(w); end(w); expect(w.sd[1].f[0]!.d).toBe(d0 + 40); end(w); end(w); expect(w.sd[1].f[0]!.d).toBe(d0 + 40); void after;
    expect(at('drednaw', 'gmaxstonesurge').sd[1].rocks).toBe(1); expect(at('copperajah', 'gmaxsteelsurge').sd[1].rocks).toBe(4); const l = at('lapras', 'gmaxresonance'); expect(l.sd[0].sp).toBeTruthy(); expect(l.sd[0].ss).toBeTruthy();
    const k = at('kingler', 'gmaxfoamburst'); expect(switchCost(k, 1)).toBe(2); expect(at('machamp', 'gmaxchistrike').sd[0].chi).toBe(1); expect(['psn', 'par', 'slp']).toContain(at('butterfree', 'gmaxbefuddle').sd[1].f[0]!.st);
    const a = lands(r => { const g = table([B('alcremie', 6, { ...big, d: 60 }), B('komala', 0, { d: 50 })], [B('blissey')], [], r); return g; }, 'gmaxfinale'); expect(a.sd[0].f.slice(0, 2).map(b => b!.d)).toEqual([40, 30]);
    const s = at('sandaconda', 'gmaxsandblast'); expect(s.sd[1].f[0]!.bind).toBeTruthy(); end(s); expect(legal(s, 1).some(x => x.k === 'sw')).toBe(false); const z = at('grimmsnarl', 'gmaxsnooze'); expect(z.sd[1].f[0]!.st).toBeUndefined(); end(z); end(z); expect(z.sd[1].f[0]!.st).toBe('slp');
    const m = at('ex:melmetal', 'gmaxmeltdown', 'ex:snorlax'); hit(m, 'bodyslam'); end(m); expect(legal(m, 1).filter(x => x.k === 'atk').map(x => x.k === 'atk' && atksOf(m.sd[1].f[0]!)[x.i]!.m)).not.toContain('bodyslam'); const wind = lands(r => { const g = table([B('ex:corviknight', 6, big)], [B('ex:snorlax')], [], r); g.sd[0].rocks = 3; g.sd[1].sp = 9; g.fd = { k: 'grassy', till: 9 }; return g; }, 'gmaxwindrage'); expect(wind.sd[0].rocks).toBeUndefined(); expect(wind.sd[1].sp).toBeUndefined(); expect(wind.fd).toBeUndefined();
  });
  it('함성: only with a 스타디움; good blows and knock-outs draw it; its end = 거다이맥스 without a band, or two cards', () => {
    const g = table([B('ex:inteleon')], [B('arcanine', 6, { d: 60 }), B('blissey')], ['t:stadium', 't:stadium', 't:leon']); expect(legal(g, 0).filter(a => a.k === 'use').length).toBeGreaterThan(1); use(g, 't:stadium'); expect(g.roar).toBe(0); expect(legal(g, 0).some(a => a.k === 'use' && g.sd[0].hand[a.h] === 't:stadium')).toBe(false); use(g, 't:leon'); expect(g.roar).toBe(1); g.roar = ROAR - 1;
    const k = lands(r => { const h = JSON.parse(JSON.stringify(g)) as Game; h.rng = r; return h; }, 'snipeshot'); expect(k.sd[0].cheer).toBe(1); expect(k.roar!).toBeGreaterThanOrEqual(0); if (k.ph === 'pro') go2(k); while (k.who !== 0) end(k);
    expect(canRoar(k, 0, 1)).toBe(true); const c = JSON.parse(JSON.stringify(k)) as Game, n = c.sd[0].hand.length; go(k, { k: 'roar', x: 1 }); expect(k.sd[0].f[0]!.gim?.k).toBe('gmax'); expect(k.sd[0].gim).toBe(1); expect(k.sd[0].cheer).toBeUndefined(); go(c, { k: 'roar', x: 0 }); expect(c.sd[0].hand.length).toBe(n + 2); expect(c.sd[0].gim).toBeUndefined();
    const no = lands(r => table([B('ex:inteleon')], [B('arcanine')], [], r), 'snipeshot'); expect(no.roar).toBeUndefined(); expect(act(no, 0, { k: 'roar', x: 0 })).toBe(false); expect(suits('t:stadium', [])).toBe(true);
    function go2(x: Game) { const s = x.pro[0]!; expect(act(x, s, { k: 'pro', to: 1 })).toBe(true); }
  });
  it('[거인 사냥], 두송, and the new abilities and tools', () => {
    const n = (more: Partial<Body>) => { const g = table([B('ex:zamazenta')], [B('lapras', 6, more)]), i = mv(g, 0, 'behemothbash'); return blow(g, 0, atksOf(g.sd[0].f[0]!)[i]!).n; }; expect(n(big)).toBeGreaterThanOrEqual(n({}) + 40);
    const p = table([B('obstagoon')], [B('lapras', 6, { gim: { k: 'gmax', till: 6 }, d: 0 })], ['t:piers']); use(p, 't:piers'); expect(p.sd[1].f[0]!.gim).toBeUndefined();
    const gas = table([B('komala', 6), B('weezinggalar')], [B('blissey')]); go(gas, { k: 'sw', to: 1 }); expect(gas.sd[1].f[0]!.noab).toBe(1);
    const mim = table([B('stunfiskgalar')], [B('blissey')], ['t:grassyterrain']); use(mim, 't:grassyterrain'); expect(typesOf(mim.sd[0].f[0]!)).toEqual(['Grass']); delete mim.fd; end(mim); expect(typesOf(mim.sd[0].f[0]!)).toEqual(['Ground', 'Steel']);
    const boots = table([B('komala'), B('charizard', 6, { tool: 't:heavydutyboots' })], [B('blissey')]); boots.sd[0].rocks = 7; expect(go(boots, { k: 'sw', to: 1 }).sd[0].f[0]!.d).toBe(0);
    const steel = foretell(table([B('perrserker')], [B('blissey')]), 0, 0).n, bench = table([B('ex:zamazenta'), B('perrserker')], [B('blissey')]), alone = table([B('ex:zamazenta')], [B('blissey')]); expect(steel).toBeGreaterThan(0); expect(foretell(bench, 0, 0).n).toBe(foretell(alone, 0, 0).n + 20);
    // 멸망의바디: both fall two of their own turns later
    const per = lands(r => { const g = table([B('perrserker'), B('komala')], [B('cursola'), B('komala')], [], r); return g; }, 'ironhead'); expect(per.sd[0].f[0]!.per).toBeTruthy(); expect(per.sd[1].f[0]!.per).toBeTruthy();
    let miss = false; for (let r = 1; r < 9000 && !miss; r += 37) { const g = table([B('sirfetchd', 6, { tool: 't:blunderpolicy' })], [B('blissey')], [], r); hit(g, 'leafblade'); if (g.ev.some(e => e.e === 'd20' && e.k === 'miss')) { miss = true; expect(g.sd[0].f[0]).toMatchObject({ grow: 40 }); expect(g.sd[0].f[0]!.tool).toBeUndefined(); } } expect(miss).toBe(true);
  });
  it('the decks and the four 도전: played to the end, nothing lost, never stuck; the same steps give the same film', () => {
    const f = RIVALS.filter(r => r.s === 'galar'), decks = [...TRIAL_DECKS.filter(d => d.id === 't:crowd' || d.id === 't:hunter'), ...f.map(r => r.deck)]; expect(f.length).toBe(4); expect(f.every(r => r.id.startsWith('g:'))).toBe(true); expect(openRival({} as Meta, RIVALS.indexOf(f[0]!))).toBe(true); for (const d of decks) expect(deckProblem(d.cards), d.id).toBe('');
    let full = 0, spent = 0, grown = 0, own = 0; const names = new Set(Object.values(G_OWN).map(o => o[0])); for (let n = 0; n < 48; n++) { const r = rnd(n + 9), a = decks[n % decks.length]!.cards, b = n % 2 ? decks[(n * 5 + 1) % decks.length]!.cards : build(() => 2, null, c => r() * 200 + (setOf(c).id === 'galar' ? 100 : 0)); let g = newGame([a, b], n * 71 + 3), k = 0; while (g.ph !== 'end' && k++ < 1500) { const s: Side = g.ph === 'setup' ? (g.sd[0].ready ? 1 : 0) : g.ph === 'pro' ? g.pro[0]! : g.who, x = n % 4 === 3 ? legal(g, s)[Math.floor(r() * legal(g, s).length)]! : think(g, s, 1, r), q = filmed(g, s, x)!; expect(q, JSON.stringify(x)).toBeTruthy(); act(g, s, x); expect(JSON.stringify(q.g)).toBe(JSON.stringify(g)); g = JSON.parse(JSON.stringify(g)); for (const { ev: e } of q.film) { if (e.e === 'roar' && e.k === 'full') full++; if (e.e === 'roar' && e.k === 'use') spent++; if (e.e === 'gim' && e.k === 'gmax') grown++; if (e.e === 'atk' && names.has(e.m)) own++; } for (const p of g.sd) for (const y of p.f) if (y) expect(hpOf(y)).toBeGreaterThan(0); } expect(g.ph).toBe('end'); }
    expect(full).toBeGreaterThan(8); expect(spent).toBeGreaterThan(5); expect(grown).toBeGreaterThan(8); expect(own).toBeGreaterThan(8);
  }, 60_000);
  it('decks put together and packs; between friends it all goes over the wire', () => {
    for (let n = 0; n < 40; n++) { const r = rnd(n), d = build(() => 2, null, c => r() * 200 + (setOf(c).id === 'galar' ? 80 : 0)); expect(deckProblem(d)).toBe(''); for (const c of d) expect(suits(c, d), c).toBe(true); const f = newDraft(n * 77 + 1); while (f.picks.length < DRAFT_PICKS) draftPick(f, f.offer[Math.floor(r() * 3)]!); const dd = draftDeck(f); expect(dd.includes('t:stadium')).toBe(false); if (dd.includes('t:dynamaxband')) expect(dd.some(isGm)).toBe(true); }
    const m = { gp: 3000 } as unknown as Meta; for (let i = 0; i < 10; i++) for (const c of openPack(m, rnd(i), 'galar')!) expect(setOf(c.id).id).toBe('galar');
    const wire = <T,>(x: T): T => JSON.parse(JSON.stringify(x)), decks = [TRIAL_DECKS.find(d => d.id === 't:crowd')!.cards, RIVALS.find(r => r.id === 'g:leon')!.deck.cards]; let z = 0;
    for (let n = 0; n < 6; n++) {
      const r = rnd(n + 40); let s = freshTcg('a', '가'), now = 0; const tell = (from: string, d: Record<string, unknown> & { t: string }) => { const x = tcgStep(s, 'a', from, wire(d), ['a', 'b'], now, r); expect(x, JSON.stringify(d).slice(0, 80)).toBeTruthy(); s = wire(x!); };
      (['a', 'b'] as const).forEach((p, i) => tell(p, { t: 'tc-hello', name: p, seat: { cards: decks[(i + n) % 2], shiny: [], deck: '덱', look: 'hero_m' } })); (['a', 'b'] as const).forEach(p => tell(p, { t: 'tc-ready', on: true })); const mine = wire(s.from!);
      for (let i = 0; i < 900 && s.phase === 'play'; i++) { const k = toAct(s.game!)[0]!, a = think(s.game!, k, 2, r), at = s.acts.length; if (a.k === 'roar') z++; now += 10; tell(s.in[k]!, { t: 'tc-act', m: s.match, n: at, a }); const l = s.acts[at]!; expect(act(mine, l.s, l.a)).toBe(true); expect([mine.roar, mine.sd.map(q => [q.f, q.cheer])]).toEqual([s.game!.roar, s.game!.sd.map(q => [q.f, q.cheer])]); }
      expect(s.phase).toBe('end'); expect(mine.win).toBe(s.game!.win);
    }
    expect(z).toBeGreaterThan(0);
  }, 60_000);
});
