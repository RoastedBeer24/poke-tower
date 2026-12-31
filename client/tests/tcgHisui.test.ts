// 포켓몬 카드 배틀: the fifth 확장팩 「히스이팩」. [숙달] = a move may be used as a 속공 (weaker, the turn goes on) or a 강공 (stronger, one PP more, left open); 우두머리 = cards of their own that take PP to put down; 재료 = two cards put together into a thing.
import { describe, expect, it } from 'vitest';
import { ABILITIES, abilityName, ALP_PP, atkText, cardName, isAlp, MIX, moveName, POKE, poke, setIdOf, spOf, suits, TMS, TRAINERS } from '../src/game/games/tcg/cards';
import { act, atksOf, canHow, deckProblem, filmed, foretell, hpOf, legal, mayStart, mixes, newGame, ptsOf, typeOf, type Act, type Body, type Game, type How, type Side, type SideState } from '../src/game/games/tcg/engine';
import { BASE_DECKS, RIVALS, TRIAL_DECKS } from '../src/game/games/tcg/decks';
import { think } from '../src/game/games/tcg/bot';
import { build, openPack, openRival, setOf, SETS } from '../src/game/games/tcg/collect';
import { mendDeck } from '../src/game/games/tcg/talk';
import { draftDeck, draftPick, newDraft, DRAFT_PICKS } from '../src/game/games/tcg/draft';
import { freshTcg, tcgStep, toAct } from '../src/game/games/tcg/room';
import { monKey } from '../src/ui/assets';
import { existsSync } from 'node:fs';
import type { Meta } from '../src/game/types';

const rnd = (n: number) => { let r = n >>> 0; return () => { r = (r + 0x6d2b79f5) >>> 0; let t = r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
let u = 0; const B = (c: string, pp = 6, more: Partial<Body> = {}): Body => ({ u: ++u, c, d: 0, pp, ...more });
const side = (f: Body[], hand: string[] = [], deck: string[] = []): SideState => ({ deck: [...deck, ...Array(10).fill('t:potion') as string[]], hand, trash: [], f: [...f, ...Array<null>(6 - f.length).fill(null)], pts: 0, pp: 0, more: 0, ready: 1 });
const table = (me: Body[], foe: Body[], hand: string[] = [], rng = 1, deck: string[] = []): Game => ({ v: 2, rng, turn: 5, who: 0, ph: 'play', sd: [side(me, hand, deck), side(foe)], pro: [], pass: 0, win: null, ev: [], n: 0, m: 1000 });
const mv = (g: Game, s: Side, m: string) => { const i = atksOf(g.sd[s].f[0]!).findIndex(a => a.m === m); expect(i, m).toBeGreaterThanOrEqual(0); return i; };
const go = (g: Game, a: Act) => { expect(act(g, g.who, a), JSON.stringify(a)).toBe(true); return g; }, hit = (g: Game, m: string, z?: How) => go(g, { k: 'atk', i: mv(g, g.who, m), ...(z ? { z } : {}) }), end = (g: Game) => go(g, { k: 'end' });
/** a table on which the blow lands, no 1 and no 20 */
const lands = (make: (r: number) => Game, m: string, z?: How) => { for (let r = 3; r < 9000; r += 97) { const g = make(r); hit(g, m, z); if (!g.ev.some(e => e.e === 'd20')) return g; } throw new Error('never'); };
const use = (g: Game, c: string, at?: number, x?: number) => go(g, { k: 'use', h: g.sd[g.who].hand.indexOf(c), ...(at !== undefined ? { at } : {}), ...(x !== undefined ? { x } : {}) });
const SET = POKE.filter(c => c.s === 'hisui'), OWN = TRAINERS.filter(t => setIdOf(t.id) === 'hisui');

describe('히스이팩', () => {
  it('70 cards in a set of their own, with words and pictures', () => {
    const set = SETS.find(s => s.id === 'hisui')!; expect(set.gp).toBe(300); expect(set.cards.length).toBe(70); expect([0, 1, 2].map(g => SET.filter(c => c.g === g).length)).toEqual([34, 10, 6]); expect(OWN.length).toBe(14); expect(TMS.filter(t => t.s === 'hisui').length).toBe(6);
    for (const c of SET) { expect(monKey(c.l ?? c.sp), c.id).toBeTruthy(); expect(ABILITIES[c.ab], c.ab).toBeTruthy(); expect(abilityName(c.ab), c.ab).toMatch(/^[가-힣A-Z ]+$/); for (const a of c.a) expect(moveName(a.m), a.m).toMatch(/^[가-힣A-Z0-9]+$/); }
    for (const t of OWN) expect(existsSync(`public/${t.k === 'sup' ? `portraits/npc/${t.pic}` : `tcg/${t.pic}`}.png`), t.id).toBe(true); for (const m of MIX) expect(existsSync(`public/tcg/${m[4]}.png`), m[4]).toBe(true);
    // one mastered move a Pokemon at most, never one that strikes several times; only this set has them
    for (const c of POKE) for (const f of [c.a, ...(c.f ?? []).map(x => x.a)]) { const l = f.filter(a => a.mst); expect(l.length, c.id).toBeLessThan(2); if (l[0]) { expect(c.s, c.id).toBe('hisui'); expect(l[0].d, c.id).toBeGreaterThan(30); expect(l[0].x?.hits).toBeUndefined(); expect(atkText(l[0])).toMatch(/^\[숙달\]/); } }
  });
  it('속공: 20 less, [선공], the turn goes on, no other move and nothing readied; 강공: 30 more for one PP more, left open', () => {
    const t = (r: number) => table([B('heatran'), B('komala')], [B('ex:snorlax'), B('komala')], ['t:potion'], r), g0 = t(1), i = mv(g0, 0, 'magmastorm'), n = foretell(g0, 0, i).n; expect(foretell(g0, 0, i, undefined, 2).n).toBe(n - 20); expect(foretell(g0, 0, i, undefined, 3).n).toBe(n + 30);
    const q = lands(t, 'magmastorm', 2); expect(q.who).toBe(0); expect(q.sd[0].f[0]!.pp).toBe(2); expect(q.sd[1].f[0]!.d).toBe(n - 20); expect(q.sd[0].did).toBe(1); expect(legal(q, 0).some(a => a.k === 'atk' || a.k === 'prep')).toBe(false); go(q, { k: 'sw', to: 1 }); expect(legal(q, 0).some(a => a.k === 'atk')).toBe(false); end(q); end(q); expect(q.sd[0].did).toBeUndefined(); expect(legal(q, 0).some(a => a.k === 'atk')).toBe(true);
    const s = lands(t, 'magmastorm', 3); expect(s.who).toBe(1); expect(s.sd[0].f[0]!.pp).toBe(1); expect(s.sd[1].f[0]!.d).toBe(n + 30); expect(s.sd[0].f[0]!.open).toBeTruthy();
    const few = table([B('heatran', 4)], [B('blissey')]); expect(canHow(few, 0, i, 2)).toBe(true); expect(canHow(few, 0, i, 3)).toBe(false); expect(act(few, 0, { k: 'atk', i, z: 3 })).toBe(false); const no = table([B('heatran')], [B('blissey')]); expect(act(no, 0, { k: 'atk', i: mv(no, 0, 'flashcannon'), z: 2 })).toBe(false); expect(act(no, 0, { k: 'atk', i, z: 9 as never })).toBe(false);
    // a 속공 that knocks out: the next one comes, and the turn is still mine
    const k = lands(r => table([B('heatran')], [B('leafeon', 6, { d: 120 }), B('komala')], [], r), 'magmastorm', 2); expect(k.ph).toBe('pro'); expect(act(k, 1, { k: 'pro', to: 1 })).toBe(true); expect([k.ph, k.who]).toEqual(['play', 0]); expect(k.sd[0].pts).toBe(2);
    // 숙달의씨 and 윤슬
    const m = table([B('komala')], [B('blissey')], ['t:masteryseed', 't:akari']); const d = atksOf(m.sd[0].f[0]!).findIndex(a => a.d && !a.x?.re); expect(canHow(m, 0, d, 2)).toBe(false); use(m, 't:masteryseed', 0); expect(canHow(m, 0, d, 2)).toBe(true); m.sd[0].f[0]!.pp = atksOf(m.sd[0].f[0]!)[d]!.c; expect(canHow(m, 0, d, 3)).toBe(false); use(m, 't:akari'); expect(canHow(m, 0, d, 3)).toBe(true);
  });
  it('우두머리: a card of its own; one of the turn\'s PP to put down, never there from the start, three points, the other weak for a turn', () => {
    const l = POKE.filter(c => c.alp); expect(l.length).toBe(6); for (const c of l) { expect(c.g).toBe(0); expect(cardName(c.id)).toMatch(/^우두머리 /); expect(mayStart(c.id)).toBe(false); expect(ptsOf(B(c.id))).toBe(3); expect(c.hp).toBeGreaterThanOrEqual(200); expect(spOf(c.id)).toBe(c.sp); expect(c.mega ?? c.gm).toBeUndefined(); }
    const g = table([B('komala')], [B('blissey'), B('komala')], ['al:luxray']); expect(legal(g, 0).some(a => a.k === 'put')).toBe(false); expect(act(g, 0, { k: 'put', h: 0 })).toBe(false); g.sd[0].pp = ALP_PP + 1; expect(ALP_PP).toBe(1); go(g, { k: 'put', h: 0 }); expect(g.sd[0].pp).toBe(1); expect(g.sd[1].f[0]!.weak).toBeUndefined(); go(g, { k: 'sw', to: 1 }); expect(g.sd[1].f[0]!.weak?.[0]).toBeGreaterThanOrEqual(20); expect(g.ev.filter(e => e.e === 'aura').length).toBe(1);
    const d = BASE_DECKS[0]!.cards; expect(deckProblem([...l.map(c => c.id), ...d].slice(0, 30))).toBe(''); expect(deckProblem(['luxray', 'al:luxray', ...d].slice(0, 30))).toMatch(/같은 포켓몬/); expect(deckProblem([...l.map(c => c.id), ...d.filter(c => !poke(c))].slice(0, 30))).not.toBe('');
    const f = table([B('komala')], [B('blissey')], ['t:celesticaflute'], 1, ['al:garchomp']); use(f, 't:celesticaflute'); expect(f.sd[0].hand).toEqual(['al:garchomp']); expect(f.sd[0].pp).toBe(1); expect(suits('t:celesticaflute', ['luxray'])).toBe(false); expect(suits('t:celesticaflute', ['al:luxray'])).toBe(true);
  });
  it('[조합]: two 재료 a turn become the thing one picks, and two cards are drawn', () => {
    const O = 't:oranberry', T = 't:tumblestone', t = (hand: string[], me: Partial<Body> = { d: 90 }) => table([B('al:snorlax', 6, me), B('komala')], [B('blissey'), B('komala')], hand);
    expect(mixes(t([O, T]), 0, O)).toEqual([2, 3]); expect(mixes(t([O, O]), 0, O)).toEqual([0, 1]); expect(mixes(t([T, T]), 0, T)).toEqual([4, 5]); expect(mixes(t([O]), 0, O)).toEqual([]); expect(mixes(t([O, O], {}), 0, O)).toEqual([]);
    const a = t([O, O, T, T]); use(a, O, undefined, 0); expect(a.sd[0].f[0]!.d).toBe(20); expect(a.sd[0].hand).toEqual([T, T, 't:potion', 't:potion']); expect(a.sd[0].trash).toEqual([O, O]); expect(legal(a, 0).some(x => x.k === 'use' && x.x !== undefined)).toBe(false); expect(act(a, 0, { k: 'use', h: 0, x: 4 })).toBe(false); end(a); end(a); use(a, T, undefined, 4); expect(a.sd[1].rocks).toBe(1);
    const b = t([O, O], { d: 90, st: 'psn', sk: 2 } as Partial<Body>); use(b, O, undefined, 1); expect(b.sd[0].f[0]!.st).toBeUndefined(); expect(b.sd[0].f[0]!.d).toBe(50); const i = mv(t([]), 0, 'bodyslam'), n = foretell(t([]), 0, i).n, c = t([T, O]); use(c, T, undefined, 2); expect(foretell(c, 0, i).n).toBe(n + 30);
    const d = t([O, T]); use(d, O, undefined, 3); end(d); const e = t([]); end(e); const j = atksOf(d.sd[1].f[0]!).findIndex(x => x.d); expect(foretell(d, 1, j).n).toBe(Math.max(10, foretell(e, 1, j).n - 30)); const p = t([T, T]); use(p, T, undefined, 5); expect(p.sd[1].f[0]!.d).toBe(20); expect(act(t([O, T]), 0, { k: 'use', h: 0 })).toBe(false); expect(act(t([O, T]), 0, { k: 'use', h: 0, x: 0 })).toBe(false);
    const kit = table([B('komala')], [B('blissey')], ['t:craftingkit'], 1, [O, T]); use(kit, 't:craftingkit'); expect(kit.sd[0].hand.sort()).toEqual([O, T]);
  });
  it('the other cards: 오리진폼, 멀티타입, 슬로스타트, 성묘, 눈속임환, 끈끈환, the four with names', () => {
    const o = table([B('ex:dialga'), B('ex:palkia')], [B('blissey')], ['t:adamantcrystal', 't:lustrousglobe']); use(o, 't:adamantcrystal', 0); expect(o.sd[0].f[0]!.fc).toBe(1); expect(legal(o, 0).some(a => a.k === 'use' && a.at === 0)).toBe(false); use(o, 't:lustrousglobe', 1); expect(o.sd[0].f[1]!.fc).toBe(1); expect(atksOf(o.sd[0].f[0]!).some(a => a.mst)).toBe(true); expect(suits('t:adamantcrystal', ['ex:palkia'])).toBe(false);
    const a = B('ex:arceus', 6, { tm: 'tm:surf' }); expect(typeOf(a, atksOf(a)[0]!)).toBe('Water'); expect(typeOf(B('ex:arceus'), atksOf(a)[0]!)).toBe('Normal');
    const r = table([B('komala'), B('regigigas')], [B('blissey')]); go(r, { k: 'sw', to: 1 }); const i = mv(r, 0, 'crushgrip'), slow = foretell(r, 0, i).n; end(r); end(r); expect(foretell(r, 0, i).n).toBe(slow); end(r); end(r); expect(foretell(r, 0, i).n).toBe(slow + 40);
    const l = table([B('basculegion')], [B('heatran')]), j = mv(l, 0, 'lastrespects'), n = foretell(l, 0, j).n; l.sd[1].pts = 4; expect(foretell(l, 0, j).n).toBeGreaterThanOrEqual(n + 40);
    let gone = 0, all = 0; for (let z = 5; z < 4000; z += 41) { const s = table([B('komala')], [B('ex:snorlax')], ['t:smokebomb'], z); use(s, 't:smokebomb'); end(s); s.sd[1].f[0]!.pp = 6; hit(s, 'bodyslam'); all++; if (s.ev.some(e => e.e === 'd6' && e.why === 'smoke' && e.ok)) { gone++; expect(s.sd[0].f[0]!.d).toBe(0); } } expect(gone / all).toBeGreaterThan(0.3); expect(gone / all).toBeLessThan(0.65);
    const st = table([B('komala')], [B('blissey'), B('komala')], ['t:stickyglob']); use(st, 't:stickyglob'); end(st); expect(legal(st, 1).some(x => x.k === 'sw')).toBe(false);
    const ir = table([B('komala', 3, { d: 60 }), B('heatran')], [B('blissey')], ['t:irida']); use(ir, 't:irida', 1); expect(ir.sd[0].f[0]!.c).toBe('heatran'); expect(ir.sd[0].f[1]!.d).toBe(10); expect(legal(ir, 0).some(x => x.k === 'sw')).toBe(true);
    const v = table([B('komala')], [B('blissey')], ['t:volo']); v.sd[1].hand = ['t:oak', 't:oak', 't:oak']; use(v, 't:volo'); expect(v.sd[0].hand.length).toBe(3); const w = table([B('komala')], [B('blissey')], ['t:volo']); use(w, 't:volo'); expect(w.sd[0].hand.length).toBe(1);
    const ad = table([B('komala')], [B('blissey')], ['t:adaman']); ad.sd[0].trash = ['t:volo', 'komala', 't:ether']; use(ad, 't:adaman'); expect(ad.sd[0].hand).toEqual(['t:ether', 't:potion']); const re = table([B('komala')], [B('blissey')], ['t:rei'], 1, ['heatran', 't:oranberry', 't:tumblestone']); use(re, 't:rei'); expect(re.sd[0].hand.length).toBe(3); void hpOf;
  });
  it('the decks and the four 도전: played to the end, nothing lost, never stuck; the same steps give the same film', () => {
    const f = RIVALS.filter(r => r.s === 'hisui'), decks = [...TRIAL_DECKS.filter(d => d.id === 't:swift' || d.id === 't:alpha'), ...f.map(r => r.deck)]; expect(f.length).toBe(4); expect(f.every(r => r.id.startsWith('h:'))).toBe(true); expect(openRival({} as Meta, RIVALS.indexOf(f[0]!))).toBe(true); for (const d of decks) expect(deckProblem(d.cards), d.id).toBe('');
    const n0 = { fast: 0, hard: 0, mix: 0, alp: 0, form: 0 }; for (let n = 0; n < 48; n++) { const r = rnd(n + 9), a = decks[n % decks.length]!.cards, b = n % 2 ? decks[(n * 5 + 1) % decks.length]!.cards : build(() => 2, null, c => r() * 200 + (setOf(c).id === 'hisui' ? 100 : 0)); let g = newGame([a, b], n * 71 + 3), k = 0;
      while (g.ph !== 'end' && k++ < 1500) { const s: Side = g.ph === 'setup' ? (g.sd[0].ready ? 1 : 0) : g.ph === 'pro' ? g.pro[0]! : g.who, x = n % 4 === 3 ? legal(g, s)[Math.floor(r() * legal(g, s).length)]! : think(g, s, 1, r), q = filmed(g, s, x)!; expect(q, JSON.stringify(x)).toBeTruthy(); act(g, s, x); expect(JSON.stringify(q.g)).toBe(JSON.stringify(g)); for (const e of g.ev) { if (e.e === 'atk' && e.y === 2) n0.fast++; if (e.e === 'atk' && e.y === 3) n0.hard++; if (e.e === 'mix') n0.mix++; if (e.e === 'aura') n0.alp++; if (e.e === 'form') n0.form++; } g = JSON.parse(JSON.stringify(g)) as Game; /* a 철구슬 lies on the other side: both are counted together */ expect(g.sd.reduce((all, q2) => all + q2.deck.length + q2.hand.length + q2.trash.length + q2.f.reduce((m, p) => m + (p ? 1 + (p.tool ? 1 : 0) + (p.tm ? 1 : 0) + (p.fu ? 1 : 0) : 0), 0) + (q2.tr ? 1 : 0), 0)).toBe(60); } expect(g.ph).toBe('end'); }
    expect(n0.fast).toBeGreaterThan(20); expect(n0.hard).toBeGreaterThan(8); expect(n0.mix).toBeGreaterThan(8); expect(n0.alp).toBeGreaterThan(8); expect(n0.form).toBeGreaterThan(2);
  }, 90_000);
  it('decks put together, picked, mended and packs; between friends it all goes over the wire', () => {
    for (let n = 0; n < 40; n++) { const r = rnd(n), d = build(() => 2, null, c => r() * 200 + (setOf(c).id === 'hisui' ? 80 : 0)); expect(deckProblem(d)).toBe(''); for (const c of d) expect(suits(c, d), c).toBe(true); const f = newDraft(n * 77 + 1); while (f.picks.length < DRAFT_PICKS) draftPick(f, f.offer[Math.floor(r() * 3)]!); expect(draftDeck(f).some(isAlp)).toBe(false); expect(deckProblem(draftDeck(f))).toBe(''); }
    const m = { gp: 3000 } as unknown as Meta; for (let i = 0; i < 10; i++) for (const c of openPack(m, rnd(i), 'hisui')!) expect(setOf(c.id).id).toBe('hisui'); const fix = mendDeck(m, { name: '우두머리', cards: POKE.filter(c => c.alp).map(c => ({ id: c.id, n: 1 })) }, 'all'); expect(deckProblem(fix.cards)).toBe('');
    const wire = <T,>(x: T): T => JSON.parse(JSON.stringify(x)), decks = [TRIAL_DECKS.find(d => d.id === 't:alpha')!.cards, RIVALS.find(r => r.id === 'h:akari')!.deck.cards]; let z = 0;
    for (let n = 0; n < 6; n++) {
      const r = rnd(n + 40); let s = freshTcg('a', '가'), now = 0; const tell = (from: string, d: Record<string, unknown> & { t: string }) => { const x = tcgStep(s, 'a', from, wire(d), ['a', 'b'], now, r); expect(x, JSON.stringify(d).slice(0, 80)).toBeTruthy(); s = wire(x!); };
      (['a', 'b'] as const).forEach((p, i) => tell(p, { t: 'tc-hello', name: p, seat: { cards: decks[(i + n) % 2], shiny: [], deck: '덱', look: 'hero_m' } })); (['a', 'b'] as const).forEach(p => tell(p, { t: 'tc-ready', on: true })); const mine = wire(s.from!);
      for (let i = 0; i < 900 && s.phase === 'play'; i++) { const k = toAct(s.game!)[0]!, a = think(s.game!, k, 2, r), at = s.acts.length; if (a.k === 'atk' && a.z) z++; now += 10; tell(s.in[k]!, { t: 'tc-act', m: s.match, n: at, a }); const l = s.acts[at]!; expect(act(mine, l.s, l.a)).toBe(true); expect(mine.sd.map(q => q.f)).toEqual(s.game!.sd.map(q => q.f)); }
      expect(s.phase).toBe('end'); expect(mine.win).toBe(s.game!.win);
    }
    expect(z).toBeGreaterThan(0);
  }, 60_000);
});
