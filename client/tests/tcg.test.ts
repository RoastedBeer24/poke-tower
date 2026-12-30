// 포켓몬 카드 게임 (game/games/tcg/): cards, rules, the computer, decks. TCGBAL=1 -t levels [PAIR=32] = the three strengths against each other. TCGBAL=1 -t balance [N=20] = every ready-made deck against every other (win rates, turns, who goes first).
import { describe, expect, it } from 'vitest';
import { ABILITIES, ALL_CARDS, cardName, fxText, moveName, POKE, poke, TRAINERS } from '../src/game/games/tcg/cards';
import { act, copy, DECK, deckProblem, legal, newGame, type Game, type Side } from '../src/game/games/tcg/engine';
import { BASE_DECKS, RIVALS } from '../src/game/games/tcg/decks';
import { playOut, think } from '../src/game/games/tcg/bot';
import { caughtCards, COST, craft, DUST, firstWin, grind, have, matchPay, openPack, PACK_GP, playable, recommend, rollPack, saveDeck, shinyCards, spare, tcgOf } from '../src/game/games/tcg/collect';
import { freshTcg, STEP_MS, tcgStep, tcgTick, tcgWinner, toAct, validTcg, type TcgRoomState } from '../src/game/games/tcg/room';
import { filmed } from '../src/game/games/tcg/engine';
import { rarityOf } from '../src/game/games/tcg/cards';
import { HOWTO } from '../src/game/games/howto';
import { mergeSaves } from '../src/game/saveSync';
import type { Meta, SaveSlot } from '../src/game/types';

const rnd = (n: number) => { let r = n >>> 0; return () => { r = (r + 0x6d2b79f5) >>> 0; let t = r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const DECKS = [...BASE_DECKS, ...RIVALS.map(r => r.deck)];
/** nothing is ever lost or made: the cards of a side */
const count = (g: Game, s: Side) => { const q = g.sd[s]; return q.deck.length + q.hand.length + q.trash.length + q.f.reduce((n, b) => n + (b ? 1 + b.under.length + (b.tool ? 1 : 0) : 0), 0); };

describe('포켓몬 카드 게임', () => {
  it('200 Pokemon and 30 트레이너스, each with its words', () => {
    expect(POKE.length).toBe(200); expect(TRAINERS.length).toBe(30); expect(new Set(ALL_CARDS).size).toBe(230);
    for (const c of POKE) { expect(cardName(c.id), c.id).toMatch(/[가-힣]/); expect(c.a.length).toBeGreaterThan(0); if (c.s) expect(poke(c.f!).s, c.id).toBe(c.s - 1); if (c.ab) expect(ABILITIES[c.ab], c.ab).toBeTruthy(); expect(c.hp % 10).toBe(0); for (const a of c.a) { expect(moveName(a.m), a.m).toMatch(/[가-힣0-9]/); if (a.x) expect(fxText(a.x), `${c.id} ${a.m}`).toMatch(/[가-힣]/); expect(a.d > 0 || !!a.x).toBe(true); } }
  });
  it('ready-made decks are fair decks', () => { expect(BASE_DECKS.length).toBe(10); expect(RIVALS.length).toBe(12); for (const d of DECKS) { expect(d.cards.length, d.id).toBe(DECK); expect(deckProblem(d.cards, d.en), d.id).toBe(''); for (const c of d.cards) { const f = c.startsWith('t:') ? undefined : poke(c).f; if (f) expect(d.cards, `${d.id} ${c}`).toContain(f); } } });
  it('matches of random hands: every allowed step is accepted, cards are kept, it ends', () => {
    for (let n = 0; n < 60; n++) { const r = rnd(n + 1), a = DECKS[Math.floor(r() * DECKS.length)]!, b = DECKS[Math.floor(r() * DECKS.length)]!; let g = newGame([a.cards, b.cards], [a.en, b.en], n * 77 + 5), k = 0;
      while (g.ph !== 'end' && k++ < 3000) { const s: Side = g.ph === 'setup' ? (g.sd[0].ready ? 1 : 0) : g.ph === 'pro' ? g.pro[0]! : g.who, l = legal(g, s); expect(l.length).toBeGreaterThan(0); const pick = l[Math.floor(r() * l.length)]!; expect(act(g, s, pick), JSON.stringify(pick)).toBe(true); if (r() < 0.05) g = JSON.parse(JSON.stringify(g)); expect(count(g, 0)).toBe(DECK); expect(count(g, 1)).toBe(DECK); if (g.ph === 'play') expect(g.sd.every(q => q.f[0])).toBe(true); }
      expect(g.ph).toBe('end'); expect([0, 1, 2]).toContain(g.win); }
  });
  it('the same seed plays the same match, a copy changes nothing', () => { const go = () => { const g = newGame([DECKS[0]!.cards, DECKS[1]!.cards], [DECKS[0]!.en, DECKS[1]!.en], 9); playOut(g, [2, 2], rnd(4), q => { const was = JSON.stringify(q); const c = copy(q); for (const a of legal(c, c.who).slice(0, 3)) act(copy(q), q.who, a); expect(JSON.stringify(q)).toBe(was); }); return JSON.stringify(g); }; expect(go()).toBe(go()); });
  it('a sound computer beats a careless one', () => { let w = 0; for (let n = 0; n < 40; n++) { const d = BASE_DECKS[n % 10]!, g = newGame([d.cards, d.cards], [d.en, d.en], n + 300); playOut(g, n % 2 ? [2, 1] : [1, 2], rnd(n)); if (g.win === (n % 2 ? 0 : 1)) w++; } expect(w).toBeGreaterThan(26); }, 60_000);
  it('what is caught, packs, dust, making cards', () => {
    const m = { caught: ['charizard', 'pikachu', 'missingno'], gp: PACK_GP } as unknown as Meta, was = have(m, 'charmander'); const got = caughtCards(m); expect(got).toEqual(expect.arrayContaining(['charizard', 'charmeleon', 'charmander', 'pikachu', 'pichu'])); expect(have(m, 'charmander')).toBe(was + 1); expect(caughtCards(m)).toEqual([]);
    const r = rnd(5), cards = openPack(m, r)!; expect(cards.length).toBe(5); expect(m.gp).toBe(0); expect(openPack(m, r)).toBeNull(); tcgOf(m).packs = 1; expect(openPack(m, r)).toHaveLength(5); expect(tcgOf(m).packs).toBe(0);
    let last = 0; for (let i = 0; i < 400; i++) { const p = rollPack(r); expect(rarityOf(p[4]!)).toBeGreaterThan(1); if (rarityOf(p[4]!) === 4) last++; } expect(last).toBeGreaterThan(12); expect(last).toBeLessThan(60);
    tcgOf(m).own!.charizard = 5; const k = spare(m, 'charizard'), d = tcgOf(m).dust ?? 0; expect(grind(m, 'charizard')).toBe(k * DUST[3]!); expect(have(m, 'charizard')).toBeGreaterThanOrEqual(2); expect(tcgOf(m).dust).toBe(d + k * DUST[3]!); expect(COST.every((c, i) => c >= DUST[i]! * 4)).toBe(true);
    const none = POKE.find(c => !have(m, c.id))!; tcgOf(m).dust = 600; expect(craft(m, none.id)).toBe(true); expect(have(m, none.id)).toBe(1);
    m.shinyDex = ['charizard']; expect(shinyCards(m)).toEqual(['charizard']);
  });
  it('decks: a new player has ten, recommended ones are allowed and owned', () => {
    const m = {} as Meta; for (const d of BASE_DECKS) expect(playable(m, d), d.id).toBe(''); const l = recommend(m); expect(l.length).toBeGreaterThan(1); for (const d of l) expect(playable(m, d), d.name).toBe(''); for (const c of ALL_CARDS) (tcgOf(m).own ??= {})[c] = 2; for (const d of recommend(m, 8)) expect(playable(m, d), d.name).toBe('');
    const id = saveDeck(m, null, { name: '  내 덱 ', cards: l[0]!.cards, en: l[0]!.en }); expect(tcgOf(m).decks![id]!.name).toBe('내 덱'); expect(firstWin(m, 'kid')).toBe(true); expect(firstWin(m, 'kid')).toBe(false); expect(tcgOf(m).packs).toBe(1);
  });
  it('two devices: cards and dust add up, a win is one win', () => {
    const save = (t: Meta['tcg']) => ({ meta: { tcg: t } }) as unknown as SaveSlot, r = mergeSaves(save({ own: { mew: 1 }, dust: 100, packs: 1, wins: ['kid'] }), save({ own: { mew: 2 }, dust: 40, packs: 1, wins: ['kid', 'lass'] }), save({ own: { mew: 1, pikachu: 1 }, dust: 150, packs: 0, wins: ['kid', 'lass'] })); const t = (r as unknown as { slot?: SaveSlot; merged?: SaveSlot }); const q = (t.merged ?? t.slot ?? (r as unknown as SaveSlot)).meta.tcg!; expect(q.own).toEqual({ mew: 2, pikachu: 1 }); expect(q.dust).toBe(90); expect(q.packs).toBe(0); expect([...q.wins!].sort()).toEqual(['kid', 'lass']);
  });
  it('the HOWTO says the numbers the rules use', () => { const t = JSON.stringify(HOWTO.tcg); for (const n of [`${PACK_GP} GP`, `보통 ${DUST[1]}, 고급 ${DUST[2]}, 희귀 ${DUST[3]}, 전설 ${DUST[4]}`, `보통 ${COST[1]}, 고급 ${COST[2]}, 희귀 ${COST[3]}, 전설 ${COST[4]}`, '차례 수 x 40 TP', '0.75배', '1.25배', '그 40%', '2장까지', `${STEP_MS / 1000}초`, '40번째']) expect(t, n).toContain(n); expect(matchPay(true, 2, 14)).toBe(560); expect(matchPay(false, 2, 14)).toBe(220); });
  it('a friend match: decks checked, steps of the one whose turn it is, both devices see the same', () => {
    const d = DECKS[0]!, seat = { cards: d.cards, en: d.en, shiny: [], deck: d.name, look: 'm' }; let s: TcgRoomState = freshTcg('a', 'A'), now = 0; const go = (from: string, m: Record<string, unknown> & { t: string }) => { const n = tcgStep(s, 'a', from, m, ['a', 'b'], now, () => 0.37); if (n) s = n; return !!n; };
    go('a', { t: 'tc-hello', name: 'A', seat }); go('b', { t: 'tc-hello', name: 'B', seat: { ...seat, cards: d.cards.slice(1) } }); expect(s.seat.b).toBeUndefined(); expect(go('b', { t: 'tc-ready', on: true })).toBe(false); go('b', { t: 'tc-hello', name: 'B', seat }); go('a', { t: 'tc-ready', on: true }); go('b', { t: 'tc-ready', on: true }); expect(s.phase).toBe('play'); expect(validTcg(JSON.parse(JSON.stringify(s)))).toBe(true);
    let mine = structuredClone(s.from!), k = 0; const r = rnd(3); while (s.phase === 'play' && k++ < 900) { const w = toAct(s.game!)[0]!, a = think(s.game!, w, 2, r), n = s.acts.length; if (s.game!.ph === 'play') expect(go(s.in[w ? 0 : 1]!, { t: 'tc-act', m: s.match, n, a })).toBe(false); expect(go(s.in[w]!, { t: 'tc-act', m: s.match, n, a })).toBe(true); expect(go(s.in[w]!, { t: 'tc-act', m: s.match, n, a: { k: 'end' } }) && s.acts.length === n + 1 && s.phase === 'play' && s.game!.ph !== 'setup').toBe(false); const f = filmed(mine, s.acts[n]!.s, s.acts[n]!.a)!; mine = f.g; expect(JSON.stringify(mine)).toBe(JSON.stringify(s.game)); }
    expect(s.phase).toBe('end'); expect(['a', 'b', '']).toContain(tcgWinner(s));
    go('a', { t: 'tc-ready', on: true }); go('b', { t: 'tc-ready', on: true }); expect(s.phase).toBe('play'); now += STEP_MS + 1; const was = s.acts.length; s = tcgTick(s, ['a', 'b'], now)!; expect(s.acts.length).toBeGreaterThan(was); go('a', { t: 'tc-gone', who: 'b' }); expect(tcgWinner(s)).toBe('a');
  });
  it.runIf(process.env.TCGBAL)('levels', () => { const N = Number(process.env.N ?? 40); for (const [a, b] of ([[3, 1], [3, 2], [2, 1]] as const).filter(x => !process.env.PAIR || process.env.PAIR === x.join(''))) { const t0 = Date.now(); let w = 0, n = 0; for (const d of BASE_DECKS) for (let k = 0; k < N; k++) { const g = newGame([d.cards, d.cards], [d.en, d.en], k * 31 + 7 + Number(process.env.SEED ?? 0) * 977); playOut(g, k % 2 ? [a, b] : [b, a], rnd(k)); n++; w += g.win === 2 ? 0.5 : g.win === (k % 2 ? 0 : 1) ? 1 : 0; } console.log(`level ${a} against ${b}: ${Math.round(w / n * 100)}% (${n} matches, ${Math.round((Date.now() - t0) / n)} ms each)`); } }, 600_000);
  it.runIf(process.env.TCGBAL)('balance', () => {
    const N = Number(process.env.N ?? 10), won = new Map<string, number[]>(), first = [0, 0], turns: number[] = [], how: Record<string, number> = {}, t0 = Date.now(); let steps = 0;
    DECKS.forEach((a, i) => DECKS.forEach((b, j) => { if (j <= i) return; for (let n = 0; n < N; n++) { const g = newGame([a.cards, b.cards], [a.en, b.en], i * 1e4 + j * 100 + n), f = g.who; playOut(g, [2, 2], rnd(n + i * 31 + j), () => { steps++; }); turns.push(g.turn); first[1]!++; if (g.win === f) first[0]!++; how[g.win === 2 ? 'draw' : g.sd[g.win as Side].pts >= 3 ? 'points' : 'nobody left'] = (how[g.win === 2 ? 'draw' : g.sd[g.win as Side].pts >= 3 ? 'points' : 'nobody left'] ?? 0) + 1;
      for (const [d, k] of [[a, 0], [b, 1]] as const) { const q = won.get(d.id) ?? [0, 0]; q[0]! += g.win === k ? 1 : g.win === 2 ? 0.5 : 0; q[1]!++; won.set(d.id, q); } } }));
    for (const [id, q] of [...won].sort((x, y) => y[1][0]! / y[1][1]! - x[1][0]! / x[1][1]!)) console.log(id.padEnd(12), DECKS.find(d => d.id === id)!.name, `${Math.round(q[0]! / q[1]! * 100)}%`); turns.sort((x, y) => x - y); console.log('first', Math.round(first[0]! / first[1]! * 100), '% turns', turns[turns.length >> 1], turns[Math.floor(turns.length * 0.9)], how, 'steps a match', (steps / turns.length).toFixed(0), 'ms a step', ((Date.now() - t0) / steps).toFixed(2));
  }, 7200_000);
});
