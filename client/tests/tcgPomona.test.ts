// 포켓몬 카드 배틀 · 포모나팩: 진화, the new abilities, moves and 트레이너스, the pack, the trial decks, the card that comes with a caught 포모나 form.
import { describe, expect, it } from 'vitest';
import { ALL_CARDS, isPoke, poke, POKE, setIdOf, spOf, tmOf, trainer } from '../src/game/games/tcg/cards';
import { abOf, act, atksOf, blow, copy, foretell, hpOf, legal, typesOf, type Act, type Body, type Game, type Side, type SideState } from '../src/game/games/tcg/engine';
import { RIVALS, TRIAL_DECKS } from '../src/game/games/tcg/decks';
import { build, have, isTrial, openPack, openRival, playable, setById, SETS } from '../src/game/games/tcg/collect';
import { cardOfCatch } from '../src/game/games/tcg/caught';
import { DRAFT_PICKS, draftPick, newDraft } from '../src/game/games/tcg/draft';
import { Dex } from '../src/game/dex';
import type { Meta } from '../src/game/types';

let u = 0; const B = (c: string, pp = 6, more: Partial<Body> = {}): Body => ({ u: ++u, c, d: 0, pp, ...more });
const side = (f: Body[], hand: string[] = []): SideState => ({ deck: Array(10).fill('t:potion') as string[], hand, trash: [], f: [...f, ...Array<null>(6 - f.length).fill(null)], pts: 0, pp: 0, more: 0, ready: 1 });
const table = (me: Body[], foe: Body[], hand: string[] = [], rng = 1): Game => ({ v: 2, rng, turn: 5, who: 0, ph: 'play', sd: [side(me, hand), side(foe)], pro: [], pass: 0, win: null, ev: [], n: 0, m: 1000 });
const at = (g: Game, m: string, s: Side = 0) => atksOf(g.sd[s].f[0]!).findIndex(a => a.m === m);
const hit = (g: Game, m: string): Act => ({ k: 'atk', i: at(g, m) });
/** the same step on many dice */
const often = (make: (rng: number) => Game, m: string, n = 300) => Array.from({ length: n }, (_, i) => { const g = make(i * 7919 + 3); expect(act(g, 0, hit(g, m)), m).toBe(true); return g; });

describe('포모나팩', () => {
  it('70 cards of its own: every 포모나 form as 보통 and ex, every 미니 becomes one of them', () => {
    const forms = POKE.filter(c => c.sp.endsWith('pomona')), minis = POKE.filter(c => c.evo); expect(SETS[1]!.cards.length).toBe(70); expect(SETS[1]!.gp).toBe(300); expect(forms.filter(c => c.g === 0).length).toBe(11); expect(forms.filter(c => c.g === 1).length).toBe(11);
    expect(minis.length).toBe(11); expect(new Set(minis.map(c => c.evo)).size).toBe(11); for (const c of minis) { expect(c.g).toBe(2); expect(forms.some(f => f.sp === c.evo), c.id).toBe(true); expect(Dex.species.get(c.evo!).exists).toBe(true); } for (const c of forms) expect(setIdOf(c.id)).toBe('pomona');
    for (const c of ALL_CARDS) expect(SETS.filter(s => s.cards.includes(c)).length, c).toBe(1);
  });
  it('진화: the form lies over its 미니, PP · 도구 · damage stay, states go, a card is drawn; the 미니 is not needed', () => {
    const g = table([B('garchomp'), B('munna', 3, { d: 30, tool: 't:leftovers', st: 'psn', sk: 2 })], [B('blissey')], ['musharnapomona', 'ex:starmiepomona']); const puts = legal(g, 0).filter(a => a.k === 'put'); expect(puts).toEqual(expect.arrayContaining([{ k: 'put', h: 0 }, { k: 'put', h: 0, on: 1 }, { k: 'put', h: 1 }])); expect(puts.length).toBe(3);
    expect(act(copy(g), 0, { k: 'put', h: 1, on: 1 })).toBe(false); expect(act(copy(g), 0, { k: 'put', h: 0, on: 0 })).toBe(false); expect(act(g, 0, { k: 'put', h: 0, on: 1 })).toBe(true); const b = g.sd[0].f[1]!; expect(b).toMatchObject({ c: 'musharnapomona', pp: 3, d: 30, tool: 't:leftovers' }); expect(b.st).toBeUndefined(); expect(g.sd[0].trash).toEqual(['munna']); expect(g.sd[0].hand).toEqual(['ex:starmiepomona', 't:potion']);
    expect(act(g, 0, { k: 'put', h: 0 })).toBe(true); expect(g.sd[0].f[2]!.c).toBe('ex:starmiepomona');
  });
  it('진화 in front: its [등장] works; a 기술머신 it can\'t learn is put away', () => {
    const g = table([B('hoothoot', 2)], [B('blissey')], ['ex:noctowlpomona']); act(g, 0, { k: 'put', h: 0, on: 0 }); expect(g.fd?.k).toBe('grassy');
    const tm = POKE.flatMap(c => (c.evo ? c.tm.filter(m => !poke(c.evo!).tm.includes(m)).map(m => [c.id, c.evo!, m] as const) : []))[0]; if (tm) { const h = table([B('garchomp'), B(tm[0], 2, { tm: `tm:${tm[2]}` })], [B('blissey')], [tm[1]]); expect(tmOf(`tm:${tm[2]}`)).toBeTruthy(); act(h, 0, { k: 'put', h: 0, on: 1 }); expect(h.sd[0].f[1]!.tm).toBeUndefined(); expect(h.sd[0].trash.length).toBe(2); }
  });
  it('각성의돌 · 달의돌 fetch what belongs together', () => {
    const g = table([B('garchomp'), B('riolu', 2)], [B('blissey')], ['t:dawnstone', 't:moonstone']); g.sd[0].deck.push('ex:lucariopomona', 'mightyenapomona', 'amaura'); expect(legal(g, 0).filter(a => a.k === 'use' && a.h === 0)).toEqual([{ k: 'use', h: 0, at: 1 }]);
    act(g, 0, { k: 'use', h: 0, at: 1 }); expect(g.sd[0].f[1]!.c).toBe('ex:lucariopomona'); act(g, 0, { k: 'use', h: 0 }); expect(g.sd[0].hand).toEqual(expect.arrayContaining(['mightyenapomona', 'amaura']));
  });
  it('도구 and 기술머신 stand side by side', () => { const g = table([B('garchomp', 6, { tool: 't:leftovers' })], [B('blissey')], ['tm:dragonchomp', 't:lifeorb']); expect(legal(g, 0).some(a => a.k === 'use' && a.h === 0 && a.at === 0)).toBe(true); expect(legal(g, 0).some(a => a.k === 'use' && a.h === 1 && a.at === 0)).toBe(false); act(g, 0, { k: 'use', h: 0, at: 0 }); expect(g.sd[0].f[0]).toMatchObject({ tool: 't:leftovers', tm: 'tm:dragonchomp' }); });
  it('moves: 퀸즈힐 always 급소, 서리광격 while confused, 고열맹독 on the poisoned, 정화의물방울 makes 물', () => {
    const q = table([B('tsareenapomona')], [B('blissey')]), n = foretell(q, 0, at(q, 'queensheels')).n; expect(n).toBe(blow(q, 0, atksOf(q.sd[0].f[0]!)[0]!, 3, true).n); expect(n).toBeGreaterThan(blow(q, 0, atksOf(q.sd[0].f[0]!)[0]!, 3, false).n); expect(often(r => table([B('tsareenapomona')], [B('blissey')], [], r), 'queensheels').filter(g => g.sd[1].f[0]!.d === n).length).toBeGreaterThan(270); expect(foretell(table([B('tsareenapomona')], [B('ex:blastoise')]), 0, 0).n).toBeGreaterThan(0);
    const plain = foretell(table([B('mightyenapomona')], [B('garchomp')]), 0, 0).n, mad = foretell(table([B('mightyenapomona', 6, { conf: 3 })], [B('garchomp')]), 0, 0).n; expect(mad).toBeGreaterThan(plain + 50); expect(often(r => table([B('mightyenapomona', 6, { conf: 6 })], [B('blissey')], [], r), 'frostfrenzy').every(g => !g.sd[0].f[0]!.d)).toBe(true);
    const a = foretell(table([B('toxicroakpomona')], [B('blissey')]), 0, 0).n, b = foretell(table([B('toxicroakpomona')], [B('blissey', 0, { st: 'tox', sk: 2 })]), 0, 0).n; expect(b).toBe(a + 20);
    const w = table([B('milotic', 6, { tm: 'tm:purifybubble' })], [B('charizard')]); if (at(w, 'purifybubble') >= 0) { const g = often(r => { const x = copy(w); x.rng = r; return x; }, 'purifybubble', 40).find(x => x.sd[1].f[0]?.d && hpOf(x.sd[1].f[0]!) > 0); if (g) expect(typesOf(g.sd[1].f[0]!)).toEqual(['Water']); }
  });
  it('abilities: 변색, 미라, 파수견, 페어리오라, 갈지자걸음, 여왕의광채', () => {
    const c = often(r => table([B('garchomp')], [B('starmiepomona')], [], r), 'dragonclaw', 40).find(g => g.sd[1].f[0]?.d)!; expect(typesOf(c.sd[1].f[0]!)).toEqual(['Dragon']);
    const m = often(r => table([B('garchomp')], [B('lucariopomona')], [], r), 'dragonclaw', 40).find(g => g.sd[1].f[0]?.d)!; expect(abOf(m.sd[0].f[0]!)).toBe(''); m.sd[0].f[1] = B('pidgeot'); m.turn = 7; m.who = 0; m.ph = 'play'; m.sd[0].sw = undefined as never; act(m, 0, { k: 'sw', to: 1 }); expect(abOf(m.sd[0].f[1]!)).toBe(poke('garchomp').ab);
    const f = table([B('gardevoir')], [B('swannapomona')]), i = atksOf(f.sd[0].f[0]!).findIndex(a => a.t === 'Fairy'); if (i >= 0) { const h = copy(f); h.sd[1].f[0]!.noab = 1; expect(foretell(f, 0, i).n).toBeGreaterThan(foretell(h, 0, i).n); }
    const t = often(r => table([B('garchomp')], [B('mightyenapomona', 0, { conf: 4 })], [], r), 'dragonclaw'); const off = t.filter(g => !g.sd[1].f[0]?.d && g.sd[1].f[0]).length / t.length; expect(off).toBeGreaterThan(0.4); expect(off).toBeLessThan(0.65);
    const q = table([B('garchomp')], [B('ex:tsareenapomona', 0, { tool: 't:leftovers' }), B('blissey')], ['t:giovanni']); expect(legal(q, 0).some(a => a.k === 'use')).toBe(false);
  });
  it('트레이너스: 유빈, 류옹, 카렌, 이향, 규리, 연결의끈, 검은오물', () => {
    const use = (g: Game, x: Partial<{ at: number }> = {}) => { expect(act(g, 0, { k: 'use', h: 0, ...x }), g.sd[0].hand[0]).toBe(true); return g; };
    expect(use(table([B('gengar'), B('mimikyu')], [B('blissey', 5)], ['t:morty'])).sd[1].f[0]!.pp).toBe(2); expect(use(table([B('lapras')], [B('blissey')], ['t:pryce'])).sd[1].f[0]!).toMatchObject({ weak: [40, 6], trap: 6 });
    const k = table([B('umbreon')], [B('blissey')], ['t:karen']), i = atksOf(k.sd[0].f[0]!).findIndex(a => a.t === 'Dark' && a.d); if (i >= 0) { const was = foretell(k, 0, i).n; use(k); expect(foretell(k, 0, i).n).toBe(was + 40); }
    expect(use(table([B('garchomp')], [B('blissey')], ['t:clair'])).sd[0].f[0]).toMatchObject({ grow: 20, wall: 10 }); expect(use(table([B('steelix', 6, { d: 80 })], [B('blissey')], ['t:jasmine'])).sd[0].f[0]).toMatchObject({ d: 20, wall: 20 }); expect(legal(table([B('garchomp')], [B('blissey')], ['t:jasmine']), 0).some(a => a.k === 'use')).toBe(false);
    const l = use(table([B('garchomp', 4), B('milotic', 1)], [B('blissey')], ['t:linkingcord']), { at: 1 }); expect(l.sd[0].f[0]).toMatchObject({ c: 'milotic', pp: 5 }); expect(l.sd[0].f[1]).toMatchObject({ c: 'garchomp', pp: 0 });
    for (const [c, d] of [['gengar', 20], ['garchomp', 50]] as const) { const g = table([B(c, 6, { d: 40, tool: 't:blacksludge' })], [B('blissey', 0)]); act(g, 0, { k: 'end' }); expect(g.sd[0].f[0]!.d, c).toBe(d); }
  });
  it('the pack costs 300 GP and holds only its own; the first set stays as it was', () => { const m = { gp: 300 } as unknown as Meta, l = openPack(m, Math.random, 'pomona')!; expect(l.length).toBe(5); for (const x of l) expect(setIdOf(x.id)).toBe('pomona'); expect(openPack(m, Math.random, 'pomona')).toBeNull(); expect(setById('base').cards.some(c => setIdOf(c))).toBe(false); });
  it('체험 덱 are played without owning them, only by their own name; the four 도전 open by themselves', () => { const m = {} as Meta; for (const d of TRIAL_DECKS) { expect(isTrial(d)).toBe(true); expect(playable(m, d)).toBe(''); expect(playable(m, { cards: d.cards })).not.toBe(''); } const i = RIVALS.findIndex(r => r.s); expect(openRival(m, 0)).toBe(true); expect(openRival(m, 1)).toBe(false); expect(openRival(m, i)).toBe(true); expect(openRival(m, i + 1)).toBe(false); });
  it('a 포모나 form caught brings its card once', () => { const m = {} as Meta; expect(cardOfCatch(m, 'starmie')).toBe(false); expect(m.tcg).toBeUndefined(); expect(cardOfCatch(m, 'starmiepomona')).toBe(true); expect(cardOfCatch(m, 'starmiepomona')).toBe(false); expect(have(m, 'starmiepomona')).toBe(1); });
  it('골라 뽑아 대전 offers a 미니 of the forms only beside its form; a deck put together leaves the stones out without them', () => {
    for (let n = 0; n < 40; n++) { const d = newDraft(n * 991 + 7); while (d.picks.length < DRAFT_PICKS) { const sp = d.picks.filter(isPoke).map(spOf); for (const c of d.offer) { if (isPoke(c) && poke(c).evo) expect(sp).toContain(poke(c).evo); } draftPick(d, d.offer[n % 3]!); } }
    expect(build(c => (isPoke(c) && poke(c).evo ? 0 : 2), null).some(c => trainer(c)?.evo)).toBe(false);
  });
});
