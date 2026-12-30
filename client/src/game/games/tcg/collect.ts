// 포켓몬 카드 게임: what one owns (`meta.tcg`): cards out of packs (GP only, never TP), one of every Pokemon caught, dust for doubles and what it makes, decks, the 도전. The ten basic decks' cards belong to everybody and are never written down.
import type { Meta } from '../../types';
import { baseForm, prevoOf } from '../../dex';
import { noteStat } from '../../stats';
import { addGp, gpOf } from '../gpCore';
import { ALL_CARDS, isCard, isPoke, poke, POKE, rarityOf, trainer, TYPE_KO, type En } from './cards';
import { DECK, deckProblem, energiesOf, SAME } from './engine';
import { BASE_DECKS, RIVALS, type Deck } from './decks';

export interface MyDeck { name: string; cards: string[]; en: En[]; at: number }
export interface TcgSave { /** beyond the basic decks' */ own?: Record<string, number>; /** species whose card has come in */ got?: string[]; dust?: number; packs?: number; decks?: Record<string, MyDeck | null>; /** first wins of the 도전 */ wins?: string[]; /** the deck played last ('b:G', 'd:<id>') */ last?: string }
export const tcgOf = (meta: Meta): TcgSave => (meta.tcg ??= {});
const BASE = (() => { const n: Record<string, number> = {}; for (const d of BASE_DECKS) { const k: Record<string, number> = {}; for (const c of d.cards) k[c] = (k[c] ?? 0) + 1; for (const c in k) n[c] = Math.max(n[c] ?? 0, k[c]!); } return n; })();
export const baseOwn = (id: string) => BASE[id] ?? 0;
export const have = (meta: Meta, id: string) => baseOwn(id) + (meta.tcg?.own?.[id] ?? 0);
export const kinds = (meta: Meta) => ALL_CARDS.filter(c => have(meta, c) > 0).length;
const give = (meta: Meta, id: string, n = 1) => { const o = (tcgOf(meta).own ??= {}); o[id] = (o[id] ?? 0) + n; };

/** The cards of what was caught since (its earlier stages with it), one each, once: returns the new ones. */
export function caughtCards(meta: Meta): string[] {
  const t = tcgOf(meta), got = new Set(t.got ?? []), out: string[] = [];
  for (const sp of new Set([...(meta.caught ?? []), ...(meta.storage?.mons ?? []).filter(m => !m.trialDay).map(m => m.species)])) for (let p: string | undefined = isPoke(sp) ? sp : baseForm(sp); p; p = prevoOf(p)) if (isPoke(p) && !got.has(p)) { got.add(p); give(meta, p); out.push(p); }
  if (out.length) t.got = [...got]; return out;
}
/** 이로치판: the card shines when one has the shiny Pokemon */
export const shinyCards = (meta: Meta): string[] => { const l = new Set([...(meta.shinyDex ?? []), ...(meta.storage?.mons ?? []).filter(m => m.shiny && !m.trialDay).map(m => m.species)]); return POKE.filter(c => l.has(c.id)).map(c => c.id); };

// ---- packs
export const PACK_GP = 50, PACK_CARDS = 5;
const ODDS: [number, number][] = [[1, 60], [2, 33], [3, 7]], LAST: [number, number][] = [[2, 62], [3, 30], [4, 8]];
/** what each place of a pack holds, in percent */
export const PACK_ODDS = { most: ODDS, last: LAST };
const roll = (l: [number, number][], r: () => number) => { let x = r() * l.reduce((n, q) => n + q[1], 0); for (const [k, w] of l) if ((x -= w) < 0) return k; return l[0]![0]; };
export function rollPack(r: () => number): string[] { return Array.from({ length: PACK_CARDS }, (_, i) => { const k = roll(i === PACK_CARDS - 1 ? LAST : ODDS, r), l = ALL_CARDS.filter(c => rarityOf(c) === k); return l[Math.floor(r() * l.length)]!; }); }
/** Open one: a pack won first, else for GP. null = neither. `fresh` = the first of its kind */
export function openPack(meta: Meta, r: () => number = Math.random): { id: string; fresh: boolean }[] | null {
  const t = tcgOf(meta); if ((t.packs ?? 0) > 0) t.packs!--; else if (gpOf(meta) >= PACK_GP) addGp(meta, -PACK_GP); else return null;
  noteStat(meta, 'tcg:pack'); return rollPack(r).map(id => { const fresh = have(meta, id) === 0; give(meta, id); return { id, fresh }; });
}
export const DUST = [0, 5, 15, 50, 150], COST = [0, 20, 60, 200, 600];
/** cards beyond the two a deck can hold */
export const spare = (meta: Meta, id: string) => Math.max(0, Math.min(meta.tcg?.own?.[id] ?? 0, have(meta, id) - SAME));
export const spareDust = (meta: Meta) => ALL_CARDS.reduce((n, c) => n + spare(meta, c) * DUST[rarityOf(c)]!, 0);
export function grind(meta: Meta, id?: string): number { const t = tcgOf(meta); let n = 0; for (const c of id ? [id] : ALL_CARDS) { const k = spare(meta, c); if (!k) continue; t.own![c]! -= k; if (!t.own![c]) delete t.own![c]; n += k * DUST[rarityOf(c)]!; } t.dust = (t.dust ?? 0) + n; return n; }
export function craft(meta: Meta, id: string): boolean { const t = tcgOf(meta), c = COST[rarityOf(id)]!; if (!isCard(id) || (t.dust ?? 0) < c || have(meta, id) >= SAME) return false; t.dust = t.dust! - c; give(meta, id); return true; }

// ---- decks
export const DECKS_MAX = 12;
export const myDecks = (meta: Meta): (Deck & { mine: true })[] => Object.entries(meta.tcg?.decks ?? {}).filter((e): e is [string, MyDeck] => !!e[1]).sort((a, b) => a[1].at - b[1].at).map(([id, d]) => ({ id: `d:${id}`, name: d.name, cards: d.cards, en: d.en, mine: true }));
export const allDecks = (meta: Meta): Deck[] => [...myDecks(meta), ...BASE_DECKS];
export const lacks = (meta: Meta, cards: string[]) => { const n: Record<string, number> = {}; for (const c of cards) n[c] = (n[c] ?? 0) + 1; return Object.keys(n).filter(c => n[c]! > have(meta, c)); };
export const playable = (meta: Meta, d: Pick<Deck, 'cards' | 'en'>) => deckProblem(d.cards, d.en) || (lacks(meta, d.cards).length ? '가지고 있지 않은 카드가 들어 있어요.' : '');
export function saveDeck(meta: Meta, id: string | null, d: { name: string; cards: string[]; en: En[] }): string { const t = tcgOf(meta), l = (t.decks ??= {}), k = id ?? Math.floor(Math.random() * 2 ** 40).toString(36); l[k] = { name: d.name.trim().slice(0, 14) || '새 덱', cards: d.cards.filter(isCard).slice(0, DECK), en: d.en.slice(0, 3), at: l[k]?.at ?? Date.now() }; return k; }
export function dropDeck(meta: Meta, id: string) { const l = tcgOf(meta).decks; if (l?.[id]) l[id] = null; }

/** 추천 덱: the best that can be put together from what is owned, one for each colour that gives a whole deck, the strongest first. */
export function recommend(meta: Meta, max = 4): Deck[] {
  const own = (id: string) => Math.min(SAME, have(meta, id)), worth = (id: string) => { const c = poke(id), a = c.a[c.a.length - 1]!; return c.hp * 0.3 + a.d * 0.5 / Math.max(1, a.c.length - 1.4) + (c.ab ? 8 : 0) - c.s * 9 + (c.two ? 14 : 0); };
  type Line = { cards: string[]; score: number; t: string; s: number; two: boolean }; const lines: Line[] = [];
  for (const c of POKE) { if (POKE.some(q => q.f === c.id && own(q.id) > 0)) continue; const chain = [c.id]; for (let f = c.f; f; f = poke(f).f) chain.unshift(f); const n = Math.min(...chain.map(own)); if (!n) continue; if (c.s === 0 && !c.two && POKE.some(q => q.f === c.id)) continue; lines.push({ cards: chain.flatMap(x => Array<string>(c.two ? Math.min(n, 1) : n).fill(x)), score: worth(c.id) * (n === 1 ? 0.8 : 1), t: c.t === 'N' ? c.en : c.t, s: c.s, two: !!c.two }); }
  const KIT = ['t:oak', 't:pokeball', 't:giovanni', 't:rarecandy', 't:surge', 't:potion', 't:lifeorb', 't:rockyhelmet', 't:focussash', 't:leftovers', 't:xspeed', 't:erika', 't:xattack', 't:brock', 't:sabrina', 't:koga'];
  const out: (Deck & { score: number })[] = [];
  for (const t of ['G', 'R', 'W', 'L', 'P', 'F', 'D', 'M'] as En[]) {
    const mine = lines.filter(l => l.t.includes(t) || l.t === 'C').map(l => ({ ...l, score: l.score * (l.t === 'C' ? 0.85 : l.t.length > 1 ? 0.8 : 1) })).sort((a, b) => b.score - a.score), cards: string[] = []; let score = 0, legends = 0, big = 0;
    for (const l of mine) { if (cards.length + l.cards.length > 13 || (l.two && legends >= 2) || (l.s === 2 && big >= 2) || (l.t.length > 1 && cards.length && !cards.some(c => poke(c).t === t))) continue; cards.push(...l.cards); score += l.score; if (l.two) legends++; if (l.s === 2) big++; }
    if (cards.length < 8 || cards.filter(c => poke(c).s === 0).length < 3) continue; const stage2 = cards.some(c => poke(c).s === 2);
    for (let k = 1; k <= SAME; k++) for (const c of KIT) if (cards.length < DECK && own(c) >= k && (c !== 't:rarecandy' || stage2)) cards.push(c); for (const c of ALL_CARDS) if (trainer(c)) while (cards.length < DECK && cards.filter(x => x === c).length < own(c)) cards.push(c);
    const d: Deck = { id: `s:${t}`, name: `추천 ${TYPE_KO[t]} 덱`, cards, en: energiesOf(cards) }; if (!playable(meta, d)) out.push({ ...d, score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, max).map(({ score: _s, ...d }) => d);
}

// ---- what a match brings
/** TP for a match against a computer: by its length (a turn is some 17 s of play), how strong it was, and who won. No friend matches. */
export const matchPay = (win: boolean, lv: 1 | 2 | 3, turns: number) => Math.round(Math.max(4, Math.min(24, turns)) * 40 * [0.75, 1, 1.25][lv - 1]! * (win ? 1 : 0.4) / 10) * 10;
export const matchGp = (win: boolean, lv: 1 | 2 | 3) => (win ? 10 + lv * 4 : 5);
/** The first win over a 도전 deck: its packs (the TP goes through payRound). false = beaten before */
export function firstWin(meta: Meta, id: string): boolean { const t = tcgOf(meta), r = RIVALS.find(x => x.id === id); if (!r || t.wins?.includes(id)) return false; t.wins = [...(t.wins ?? []), id]; t.packs = (t.packs ?? 0) + r.packs; return true; }
/** the 도전 opens one after the other */
export const openRival = (meta: Meta, i: number) => i === 0 || !!meta.tcg?.wins?.includes(RIVALS[i - 1]!.id);
/** Kept small: counts of what exists, decks that still make sense. */
export function trimTcg(meta: Meta) { const t = meta.tcg; if (!t) return; if (t.own) for (const c of Object.keys(t.own)) if (!isCard(c) || !(t.own[c]! > 0)) delete t.own[c]; if (t.got) t.got = t.got.filter(isPoke); if (t.decks) { const gone = Object.keys(t.decks).filter(k => !t.decks![k]); for (const k of gone.slice(0, Math.max(0, gone.length - 20))) delete t.decks[k]; } if (t.wins) t.wins = t.wins.filter(w => RIVALS.some(r => r.id === w)); }
