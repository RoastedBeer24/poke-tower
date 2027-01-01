// 포켓몬 카드 배틀: what one owns (`meta.tcg`): cards out of packs (GP only, never TP) or made of dust, decks, the 도전, the lessons. Catching Pokemon has nothing to do with it, but for the 포모나 forms (caught.ts). The ten basic decks' cards belong to everybody and are never written down.
import type { Meta } from '../../types';
import { noteStat, statOf } from '../../stats';
import { addGp, gpOf } from '../gpCore';
import { isTrialCard, ALL_CARDS, isCard, isPoke, ownZ, poke, POKE, rarityOf, setIdOf, suits, TRIAL, TMS, trainer, TRAINERS, typeKo, TYPES, type Ty } from './cards';
import { DECK, deckProblem, EX_MAX, MINI_MAX, sameOf, TM_MAX } from './engine';
import { BASE_DECKS, RIVALS, TRIAL_DECKS, type Deck } from './decks';
import type { BackArt } from './deco';

export interface MyDeck { name: string; cards: string[]; at: number }
export interface TcgSave { /** 2 = this game; the first card game (never opened to players) wrote none */ v?: number; /** beyond the basic decks' */ own?: Record<string, number>; /** 이로치 cards pulled */ shiny?: string[]; dust?: number; /** 베이직팩 kept: sent as a gift (inbox.ts MAIL), or won before packs were only bought */ packs?: number; /** packs of a set opened since its last ex */ dry?: Record<string, number>; /** cards chosen for every hundred packs of a set */ chosen?: Record<string, number>; /** what the PCB 상점 sold (deco.ts), and what of it is on */ deco?: string[]; wear?: Record<string, string>; decks?: Record<string, MyDeck | null>; /** first wins of the 도전 */ wins?: string[]; /** the deck played last ('b:sun', 'd:<id>') */ last?: string; /** lessons done */ less?: string[]; /** most wins in one 골라 뽑아 대전 */ draft?: number }
export const tcgOf = (meta: Meta): TcgSave => { if (meta.tcg && meta.tcg.v !== 2) delete meta.tcg; return (meta.tcg ??= { v: 2 }); };
const BASE = (() => { const n: Record<string, number> = {}; for (const d of BASE_DECKS) { const k: Record<string, number> = {}; for (const c of d.cards) k[c] = (k[c] ?? 0) + 1; for (const c in k) n[c] = Math.max(n[c] ?? 0, k[c]!); } return n; })();
export const baseOwn = (id: string) => BASE[id] ?? 0;
export const have = (meta: Meta, id: string) => baseOwn(id) + (meta.tcg?.own?.[id] ?? 0);
export const kinds = (meta: Meta) => ALL_CARDS.filter(c => have(meta, c) > 0).length;
const give = (meta: Meta, id: string, n = 1) => { const o = (tcgOf(meta).own ??= {}); o[id] = (o[id] ?? 0) + n; };
export const shinyCards = (meta: Meta): string[] => meta.tcg?.shiny ?? [];

// ---- packs
export const PACK_CARDS = 5, SHINY_CARD = 1 / 50, /** an ex card comes within so many packs of a set, the last of them for sure (owner's call: 20) */ PITY = 20;
export const isEx = (id: string) => isPoke(id) && poke(id).g === 1;
/** A set = a kind of pack: its own cards, price and wrapper, so that a new one never thins out an older one. A card names its set (`s`, cards.ts `setIdOf`); one that names none is of the first. */
export interface PackSet { id: string; name: string; gp: number; say: string; cards: string[]; /** the wrapper: foil, its light, crimp */ look: [string, string, string]; /** the picture on it (none = the plain card back) */ art?: BackArt }
export const SETS: PackSet[] = [{ id: 'base', name: '베이직팩', gp: 200, say: '원작 포켓몬과 기본 트레이너스가 모두 들어 있는 첫 번째 팩', cards: ALL_CARDS.filter(c => !setIdOf(c)), look: ['#1b3a5c', '#3d86a8', '#e0b85c'] },
  { id: 'pomona', name: '포모나팩', gp: 300, say: '포모나 지방의 리전폼과 이 게임만의 메가진화 포켓몬이 들어 있는 첫 번째 확장팩', cards: ALL_CARDS.filter(c => setIdOf(c) === 'pomona'), look: ['#4a2358', '#a8587c', '#f0c878'], art: { rim: '#f0c878', ground: '#2c1a4a', line: '#5a3a7c', pat: 'swirl', stone: ['#c8567e', '#ffb0c0', '#7c2c5c'] } },
  { id: 'form', name: '폼체인지팩', gp: 300, say: '조건이 되면 카드가 뒤집히는 [폼체인지]와 두 장이 하나가 되는 [합체]가 들어 있는 두 번째 확장팩', cards: ALL_CARDS.filter(c => setIdOf(c) === 'form'), look: ['#123c4a', '#4aa6a0', '#f2d27a'], art: { rim: '#f2d27a', ground: '#10303e', line: '#2f7a80', pat: 'turn', stone: ['#e08a3c', '#7fe0d8', '#1c5c74'] } },
  { id: 'alola', name: '알로라팩', gp: 300, say: '목표를 채워 [Z기술]을 얻는 [시련], 하늘이 열리면 넘어오는 [울트라비스트]가 들어 있는 세 번째 확장팩', cards: ALL_CARDS.filter(c => setIdOf(c) === 'alola'), look: ['#7a2f4c', '#f08a4a', '#ffe08a'], art: { rim: '#ffe08a', ground: '#7a2f4c', line: '#c4603f', pat: 'sun', stone: ['#ffb347', '#fff0b8', '#c4562c'] } },
  { id: 'galar', name: '가라르팩', gp: 300, say: '자기만의 기술로 세 턴을 몰아치는 [거다이맥스], 양쪽이 당기는 [함성], 큰 몸을 노리는 [거인 사냥]이 들어 있는 네 번째 확장팩', cards: ALL_CARDS.filter(c => setIdOf(c) === 'galar'), look: ['#3a1230', '#d8345c', '#f4f0ff'], art: { rim: '#f4f0ff', ground: '#3a1230', line: '#8c2450', pat: 'ring', stone: ['#ff5c7c', '#ffd0dc', '#8c1c44'] } },
  { id: 'hisui', name: '히스이팩', gp: 300, say: '같은 기술을 가볍게도 힘껏도 쓰는 [숙달], 값을 치르고 부르는 [우두머리], 재료로 물건을 만드는 [조합]이 들어 있는 다섯 번째 확장팩', cards: ALL_CARDS.filter(c => setIdOf(c) === 'hisui'), look: ['#24443c', '#8fa86a', '#f0e6c8'], art: { rim: '#f0e6c8', ground: '#24443c', line: '#587a56', pat: 'peak', stone: ['#c8704a', '#f4c8a0', '#6e3426'] } },
  { id: 'paldea', name: '팔데아팩', gp: 300, say: '쾌청과 일렉트릭필드에서 깨어나는 [고대활성]과 [쿼크차지], 켜진 것을 지키는 [연장], 모두를 약하게 하는 네 [재앙]이 들어 있는 여섯 번째 확장팩', cards: ALL_CARDS.filter(c => setIdOf(c) === 'paldea'), look: ['#2c1f5e', '#c8503c', '#a8f0e4'], art: { rim: '#a8f0e4', ground: '#2c1f5e', line: '#6a4aa0', pat: 'facet', stone: ['#e0583c', '#ffd0a0', '#7a2440'] } },
  { id: 'evil', name: '악의 조직팩', gp: 300, say: '상대의 PP와 도구를 빼앗아 쓰는 [강탈], 쓰러뜨려 되찾는 [탈환], 내 자리에 서서 힘을 보태는 여섯 [두목]이 들어 있는 일곱 번째 확장팩', cards: ALL_CARDS.filter(c => setIdOf(c) === 'evil'), look: ['#1c1a24', '#7a2c3c', '#d8cfe6'], art: { rim: '#d8cfe6', ground: '#1c1a24', line: '#5a3a5c', pat: 'mask', stone: ['#8c5cc4', '#e0c8f8', '#40245c'] } }];
export const setById = (id: string) => SETS.find(s => s.id === id) ?? SETS[0]!;
export const setOf = (card: string) => SETS.find(s => s.id === setIdOf(card)) ?? SETS[0]!;
export const PACK_GP = SETS[0]!.gp;
/** kinds one has of a set */
export const setKinds = (meta: Meta, s: PackSet) => s.cards.filter(c => have(meta, c) > 0).length;
const ODDS: [number, number][] = [[1, 60], [2, 32], [3, 8]], LAST: [number, number][] = [[2, 60], [3, 31], [4, 9]];
/** what each place of a pack holds, in percent */
export const PACK_ODDS = { most: ODDS, last: LAST };
const roll = (l: [number, number][], r: () => number) => { let x = r() * l.reduce((n, q) => n + q[1], 0); for (const [k, w] of l) if ((x -= w) < 0) return k; return l[0]![0]; };
export function rollPack(r: () => number, s: PackSet = SETS[0]!, sure = false): string[] { return Array.from({ length: PACK_CARDS }, (_, i) => { const last = i === PACK_CARDS - 1, k = roll(last ? LAST : ODDS, r), l = s.cards.filter(last && sure ? isEx : c => rarityOf(c) === k); return l[Math.floor(r() * l.length)]!; }); }
export interface Pulled { id: string; /** the first of its kind */ fresh: boolean; shiny: boolean }
/** 베이직팩 kept (gifts) */
export const freePacks = (meta: Meta, set = 'base') => (set === 'base' ? meta.tcg?.packs ?? 0 : 0);
export const canOpen = (meta: Meta, set = 'base') => freePacks(meta, set) > 0 || gpOf(meta) >= setById(set).gp;
/** packs left until an ex is certain (1 = the next one) */
export const pityLeft = (meta: Meta, set = 'base') => Math.max(1, PITY - (meta.tcg?.dry?.[set] ?? 0));
/** Open one: a kept one first, else for GP. null = neither. */
export function openPack(meta: Meta, r: () => number = Math.random, set = 'base'): Pulled[] | null {
  const t = tcgOf(meta), s = setById(set); if (freePacks(meta, s.id) > 0) t.packs!--; else if (gpOf(meta) >= s.gp) addGp(meta, -s.gp); else return null;
  const l = rollPack(r, s, pityLeft(meta, s.id) <= 1); (t.dry ??= {})[s.id] = l.some(isEx) ? 0 : (t.dry[s.id] ?? 0) + 1;
  noteStat(meta, 'tcg:pack'); if (s.id !== 'base') noteStat(meta, `tcg:pack:${s.id}`); return l.map(id => { const fresh = have(meta, id) === 0, shiny = isPoke(id) && r() < SHINY_CARD; give(meta, id); if (shiny && !t.shiny?.includes(id)) t.shiny = [...(t.shiny ?? []), id]; return { id, fresh, shiny }; });
}
/** Every CHOICE packs of a set one card of it may be chosen (owner's call), whatever its rarity. */
export const CHOICE = 100;
export const openedOf = (meta: Meta, set = 'base') => (set === 'base' ? statOf(meta, 'tcg:pack') - SETS.slice(1).reduce((n, s) => n + statOf(meta, `tcg:pack:${s.id}`), 0) : statOf(meta, `tcg:pack:${set}`));
export const choices = (meta: Meta, set = 'base') => Math.max(0, Math.floor(openedOf(meta, set) / CHOICE) - (meta.tcg?.chosen?.[set] ?? 0));
export const toChoice = (meta: Meta, set = 'base') => CHOICE - openedOf(meta, set) % CHOICE;
export function choose(meta: Meta, set: string, id: string): boolean { if (choices(meta, set) < 1 || !setById(set).cards.includes(id)) return false; const c = (tcgOf(meta).chosen ??= {}); c[set] = (c[set] ?? 0) + 1; give(meta, id); return true; }
export const DUST = [0, 5, 15, 50, 150], COST = [0, 20, 60, 200, 600];
/** cards beyond what a deck can hold */
export const spare = (meta: Meta, id: string) => Math.max(0, Math.min(meta.tcg?.own?.[id] ?? 0, have(meta, id) - sameOf(id)));
export const spareDust = (meta: Meta) => ALL_CARDS.reduce((n, c) => n + spare(meta, c) * DUST[rarityOf(c)]!, 0);
export function grind(meta: Meta, id?: string): number { const t = tcgOf(meta); let n = 0; for (const c of id ? [id] : ALL_CARDS) { const k = spare(meta, c); if (!k) continue; t.own![c]! -= k; if (!t.own![c]) delete t.own![c]; n += k * DUST[rarityOf(c)]!; } t.dust = (t.dust ?? 0) + n; return n; }
export function craft(meta: Meta, id: string): boolean { const t = tcgOf(meta), c = COST[rarityOf(id)]!; if (!isCard(id) || (t.dust ?? 0) < c || have(meta, id) >= sameOf(id)) return false; t.dust = t.dust! - c; give(meta, id); return true; }

// ---- decks
export const DECKS_MAX = 12;
export const myDecks = (meta: Meta): (Deck & { mine: true })[] => Object.entries(meta.tcg?.decks ?? {}).filter((e): e is [string, MyDeck] => !!e[1]).sort((a, b) => a[1].at - b[1].at).map(([id, d]) => ({ id: `d:${id}`, name: d.name, cards: d.cards, mine: true }));
export const allDecks = (meta: Meta): Deck[] => [...myDecks(meta), ...BASE_DECKS];
export const lacks = (meta: Meta, cards: string[]) => { const n: Record<string, number> = {}; for (const c of cards) n[c] = (n[c] ?? 0) + 1; return Object.keys(n).filter(c => n[c]! > have(meta, c)); };
/** decks to try a pack out with: against the computer nobody needs to own their cards */
export const isTrial = (d: Pick<Deck, 'id'>) => TRIAL_DECKS.some(x => x.id === d.id);
export const playable = (meta: Meta, d: Pick<Deck, 'cards'> & { id?: string }) => deckProblem(d.cards) || (!(d.id && isTrial(d as Deck)) && lacks(meta, d.cards).length ? '가지고 있지 않은 카드가 들어 있어요.' : '');
export function saveDeck(meta: Meta, id: string | null, d: { name: string; cards: string[] }): string { const t = tcgOf(meta), l = (t.decks ??= {}), k = id ?? Math.floor(Math.random() * 2 ** 40).toString(36); l[k] = { name: d.name.trim().slice(0, 14) || '새 덱', cards: d.cards.filter(isCard).slice(0, DECK), at: l[k]?.at ?? Date.now() }; return k; }
export function dropDeck(meta: Meta, id: string) { const l = tcgOf(meta).decks; if (l?.[id]) l[id] = null; }

/** roughly how much a Pokemon card brings to a deck */
export const cardWorth = (id: string): number => { const c = poke(id), of = (l: typeof c.a) => Math.max(0, ...l.map(a => (a.d * (a.x?.hits ? 3 : 1)) / Math.max(1, a.c))), one = of(c.a), hit = c.f ? (one + Math.max(...c.f.map(f => of(f.a)))) / 2 : one, cheap = c.a.some(a => a.d && a.c <= 2) ? 8 : 0, help = c.a.filter(a => !a.d).length * 9; return c.hp * 0.22 + hit * 0.9 + cheap + help + (c.g === 1 ? 14 : c.g === 2 ? 12 : 0) + (c.tot ? 8 : 0) - (c.alp ? 14 : 0); };
/** what goes well with a type: [supporters, weather or field], the abilities that bring it */
const WITH: Partial<Record<Ty, [string[], string[]]>> = { Fire: [['t:blaine', 't:sunnyday'], ['drought', 'solarpower']], Water: [['t:misty', 't:raindance'], ['drizzle', 'swiftswim', 'raindish']], Electric: [['t:surge', 't:electricterrain'], ['electricsurge', 'plus', 'minus']], Grass: [['t:erika', 't:grassyterrain'], ['grassysurge', 'chlorophyll', 'drought']], Psychic: [['t:sabrina', 't:psychicterrain'], ['psychicsurge']], Rock: [['t:brock', 't:sandstorm'], ['sandstream', 'sandrush']], Ground: [['t:giovanni', 't:sandstorm'], ['sandstream', 'sandrush']], Poison: [['t:koga'], ['corrosion', 'poisontouch']], Ice: [['t:snowscape'], ['snowwarning', 'icebody', 'slushrush']], Fairy: [['t:mistyterrain'], ['mistysurge']] };
const FILL = ['t:oak', 't:pokeball', 't:ether', 't:oak', 't:pokeball', 't:ether', 't:potion', 't:giovanni', 't:potion', 't:leftovers', 't:choiceband', 't:greatball', 't:xattack', 't:joy', 't:ejectbutton', 't:lifeorb', 't:focussash', 't:scopelens', 't:hyperpotion', 't:rockyhelmet', 't:itemfinder', 't:xattack', 't:xdefense', 't:lumberry', 't:hyperpotion', 't:joy'];
/** Put a deck of 30 together out of what may be used. `t` = the type it leans to. */
export function build(own: (id: string) => number, t: Ty | null, salt: (id: string) => number = () => 0): string[] {
  const w = t ? WITH[t] : undefined, cards: string[] = [], sp = new Set<string>(); let ex = 0, mini = 0, left = 0; const put = (c: string) => { if (cards.length < DECK && cards.filter(x => x === c).length < Math.min(sameOf(c), own(c))) { cards.push(c); return true; } return false; };
  const mons = POKE.filter(c => own(c.id) > 0 && !c.ub && !c.alp).map(c => [cardWorth(c.id) + (t && c.ty.includes(t) ? 26 : 0) + (w?.[1].includes(c.ab) ? 14 : 0) + salt(c.id), c] as const).sort((a, b) => b[0] - a[0]); const seen = new Map<Ty, number>();
  for (const [, c] of mons) { if (left >= 13 || sp.has(c.sp) || (c.g === 1 && ex >= EX_MAX) || (c.g === 2 && mini >= MINI_MAX)) continue; if (!t && c.ty.some(x => (seen.get(x) ?? 0) >= 3)) continue; put(c.id); sp.add(c.sp); left++; c.ty.forEach(x => seen.set(x, (seen.get(x) ?? 0) + 1)); if (c.g === 1) ex++; if (c.g === 2) mini++; }
  for (const c of w?.[0] ?? []) { put(c); if (trainer(c)?.k === 'sup') put(c); } const big = cards.filter(c => isPoke(c) && poke(c).g === 1); if (!(big.some(c => poke(c).mega) && put('t:megastone')) && !(big.some(c => poke(c).gm) && put('t:dynamaxband')) && cards.filter(c => isPoke(c) && ownZ(c)).length > 1) for (const id of ['t:mallow', 't:sophocles', 't:ilima', ...Object.keys(TRIAL)]) if (put(id)) { put('t:hala'); break; } if (cards.filter(c => isPoke(c) && poke(c).gm).length > 2 && put('t:stadium')) put('t:leon');
  for (const x of TRAINERS) if (x.fit && !x.fit.includes('*') && !(x.k === 'gim' && cards.some(c => trainer(c)?.k === 'gim' || isTrialCard(c))) && cards.filter(c => x.fit!.includes(isPoke(c) ? poke(c).sp : '')).length && x.id !== 't:dnasplicers' && x.id !== 't:reinsofunity') put(x.id);
  /* one 우두머리 at most, with 재료 to go with it */ const alp = POKE.filter(c => c.alp && own(c.id) > 0 && !sp.has(c.sp) && (!t || c.ty.includes(t))).map(c => [salt(c.id), c] as const).sort((a, b) => b[0] - a[0])[0]?.[1]; if (alp) { put(alp.id); sp.add(alp.sp); if (own('t:oranberry') > 1 && own('t:tumblestone') > 1) for (const id of ['t:oranberry', 't:tumblestone']) { put(id); put(id); } }
  const tms = TMS.filter(m => own(m.id) > 0 && !cards.some(c => isPoke(c) && poke(c).ty.includes(m.a.t)) && cards.filter(c => isPoke(c) && poke(c).tm.includes(m.m)).length >= 4).slice(0, Math.min(2, TM_MAX)); for (const c of FILL.slice(0, 6)) put(c); for (const m of tms) put(m.id); for (const c of FILL.slice(6)) put(c); const forms = cards.some(c => isPoke(c) && poke(c).evo && cards.some(x => isPoke(x) && poke(x).sp === poke(c).evo)); if (forms) put('t:dawnstone'); for (const c of ALL_CARDS) { const q = trainer(c); if (q && q.k !== 'gim' && q.k !== 'trial' && q.k !== 'std' && q.k !== 'mat' && suits(c, cards) && (!q.ty || cards.some(x => isPoke(x) && poke(x).ty.includes(q.ty!)))) while (put(c)); } return cards;
}
/** 추천 덱: what can be put together from what is owned, one for each type that carries a deck, the strongest first. */
export function recommend(meta: Meta, max = 4): Deck[] {
  const own = (id: string) => have(meta, id), out: (Deck & { score: number })[] = []; for (const t of [null, ...TYPES]) { const cards = build(own, t), n = t ? cards.filter(c => isPoke(c) && poke(c).ty.includes(t)).length : 13; if (n < 6) continue; const d: Deck = { id: `s:${t ?? 'all'}`, name: t ? `추천 ${typeKo(t)} 덱` : '추천 골고루 덱', cards }; if (!playable(meta, d)) out.push({ ...d, score: cards.filter(isPoke).reduce((k, c) => k + cardWorth(c), 0) + (t ? n * 3 + (WITH[t] ? 12 : 0) : 14) }); }
  return out.sort((a, b) => b.score - a.score).slice(0, max).map(({ score: _s, ...d }) => d);
}

// ---- what a match brings
/** TP for a match against a computer: by its length (a turn of either side is some 17 s of play), how strong it was, and who won. No friend matches. */
export const matchPay = (win: boolean, lv: 1 | 2 | 3, turns: number) => Math.round(Math.max(4, Math.min(30, turns)) * 40 * [0.75, 1, 1.25][lv - 1]! * (win ? 1 : 0.4) / 10) * 10;
/** 게임 포인트 for it, by the same measure: some five wins of twenty turns buy a 베이직팩 */
export const matchGp = (win: boolean, lv: 1 | 2 | 3, turns: number) => Math.round(Math.max(4, Math.min(30, turns)) * 2 * [0.75, 1, 1.25][lv - 1]! * (win ? 1 : 0.4));
export const LESSON_GP = 100;
/** The first win over a 도전 deck: its GP (the TP goes through payRound). false = beaten before */
export function firstWin(meta: Meta, id: string): boolean { const t = tcgOf(meta), r = RIVALS.find(x => x.id === id); if (!r || t.wins?.includes(id)) return false; t.wins = [...(t.wins ?? []), id]; addGp(meta, r.gp); return true; }
/** the 도전 opens one after the other, those of an 확장팩 by themselves */
export const openRival = (meta: Meta, i: number) => i === 0 || RIVALS[i]!.s !== RIVALS[i - 1]!.s || !!meta.tcg?.wins?.includes(RIVALS[i - 1]!.id);
/** a lesson done: GP the first time */
export function lessonDone(meta: Meta, id: string): boolean { const t = tcgOf(meta); if (t.less?.includes(id)) return false; t.less = [...(t.less ?? []), id]; addGp(meta, LESSON_GP); return true; }
/** Kept small: counts of what exists, decks that still make sense; what the first card game left goes. */
export function trimTcg(meta: Meta) { if (!meta.tcg) return; if (meta.tcg.v !== 2) { delete meta.tcg; return; } const t = meta.tcg; if (t.own) for (const c of Object.keys(t.own)) if (!isCard(c) || !(t.own[c]! > 0)) delete t.own[c]; if (t.shiny) t.shiny = t.shiny.filter(isPoke); if (t.decks) { const gone = Object.keys(t.decks).filter(k => !t.decks![k]); for (const k of gone.slice(0, Math.max(0, gone.length - 20))) delete t.decks[k]; } if (t.wins) t.wins = t.wins.filter(w => RIVALS.some(r => r.id === w)); }
