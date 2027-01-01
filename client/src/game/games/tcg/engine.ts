// 포켓몬 카드 배틀: the match. Pure and seeded: one JSON state (`Game`), `legal(g, side)` = what may be done, `act(g, side, a)` does it and notes what happened in `g.ev`.
// 30 cards; no evolution but for the 포모나 forms, which may be laid over the 미니 they come from (`evolve`); cards of the 폼체인지팩 have more than one side (`flip`, `settle`), some are joined with a partner (`fuse`): one of a Pokemon, two of anything else, three ex, two 미니, three 기술머신 and one gimmick at most. One in front, five on the bench. Two PP a turn (one on the very first, and no attack then), typeless, up to six on a Pokemon, SPENT by moves; what is left over attaches itself.
// A move counts by its own type: +10 / -10 for the user's types, then the type chart against the other's real types, down to tens. Every blow rolls a d20 (1 misses, 20 is critical); states and side effects a d6. Six points win (보통 2, ex 3, 미니 1), or the other having nobody left.
import { ST_MAX, ST_START, FD_CARD, isCard, isPoke, isPomona, POINTS, poke, spOf, tmOf, trainer, WX_CARD, type Atk, type Fd, type Fx, type PokeCard, type Re, type St, type Ty, type Wx, abilityName, canLearn, cardName, FD_KO, isQuick, typeKo, WX_KO, faceLook, sideOf, sidesOf, PLAIN, SAME_AS, type Flip, type When, isTrialCard, isUb, TRIAL, zFrom, G_OWN, GMAX_HP, GMAX_UP, isGm, ownZ, ALP_PP, isAlp, isMat, MIX, robs } from './cards';

export type Side = 0 | 1;
export interface Gim { k: 'mega' | 'gmax' | 'tera'; till?: number; ty?: Ty }
export interface Body {
  /** its own number on the table (the picture follows it) */ u: number; c: string; /** damage on it */ d: number; pp: number; tool?: string; tm?: string; gim?: Gim;
  st?: St; /** the state's stacks (cards.ts ST_START) */ sk?: number; /** 혼란's stacks */ conf?: number; /** each until the end of turn n */ flin?: number; weak?: [number, number]; guard?: [number, number]; open?: number; trap?: number; rest?: number; up?: [number, number];
  /** what its own moves added while it is out */ grow?: number; wall?: number; mox?: number; sta?: number; fire?: 1; lock?: string; used?: 1; /** the last own turn it struck in */ hot?: number;
  /** a prepared move: its place in the list, -1 = only pretending; the PP put aside for it */ re?: number; res?: number; /** the turn its 막기 last held */ prot?: number; /** the turn its last hit came */ hit?: number;
  /** the type it has been turned into (변색, 정화의물방울) */ cty?: Ty; /** 미라 took its ability away */ noab?: 1; /** 순환의고리: so much 강화 comes at turn n */ cyc?: [number, number];
  /** the side of its card that is up (0 / none = the front) */ fc?: number; /** since which turn (only where a side has its time) */ fs?: number; /** the turn it last changed */ tn?: number; /** nothing changes it by itself until the end of turn n */ keep?: number; /** the partner's card under it (`[합체]`) */ fu?: string; /** whose card it copies, and which side */ as?: [string, number]; /** 주인 포켓몬: it has put on its aura */ au?: 1; /** 위기회피: it leaves once the attack is over */ run?: 1;
  /** the move it used last; not the same one twice running until the end of turn n (거다이융격) */ last?: string; tor?: number; /** held and hurt: so much at the end of its own turns until n */ bind?: [number, number]; /** falls asleep at the end of turn n */ nod?: number; /** 멸망의바디: falls at the end of turn n */ per?: number; /** 의태 gave it its type */ mim?: 1; /** 숙달의씨: every blow of it has [숙달] */ mst?: 1; /** 눈속임환: a blow of turn n may miss it */ smoke?: number; /** 슬로스타트 until the end of turn n */ lazy?: number; /** 부스트에너지 has woken it, until it goes back */ boo?: 1; /** told that it is awake (`awakeOf` asks for real) */ aw?: 1;
  /** 전리품 (`[강탈]`): 'pp' (each one PP of the other's, spent last) and cards lying under it (copies share it: always a new one) */ lt?: string[]; /** the tool it holds is the other's (no more once it holds another: `worn`) */ wt?: string; /** brought down by a move: what it stole goes back (`[탈환]`) */ fell?: 1; /** the turn it came to the front */ on?: number; /** 도발: no 변화 기술 and no 대응 until the end of turn n */ gag?: number;
}
export interface SideState { deck: string[]; hand: string[]; trash: string[]; f: (Body | null)[]; pts: number; /** PP to attach this turn */ pp: number; /** PP more next turn (somebody fell) */ more: number; sup?: 1; sw?: 1; /** has used its move this turn (속공: the turn goes on) */ did?: 1; /** 재료 put together this turn */ mk?: 1; /** 윤슬: a 강공 takes no more PP */ bold?: 1; gim?: 1; dire?: 1; /** this turn's own damage */ plus?: number; /** 마티스, 강연, 카렌, 청목 */ zap?: 1; burn?: 1; dark?: 1; plain?: 1; /** 웅, 디펜드업: until the end of turn */ rockw?: number; /** 물리 / 특수 screens, until the end of turn */ sp?: number; ss?: number; /** what lies on this side: 스텔스록 (1) + 압정뿌리기 (2) + 강철 가시 (4) */ rocks?: number; mull?: 1; ready?: 1; /** the 시련 laid open: its card, how far it is, what has counted already, since which turn (copies share it: always a new one) */ tr?: { c: string; n: number; l?: string[]; k?: number }; /** a Z크리스탈 not used yet */ zc?: 1;
  /** 함성: the crowd is mine: a 거다이맥스 without the band, or two cards */ cheer?: 1; /** the turn a good blow last drew the 함성 */ yell?: number; /** 거다이회심격: 급소 +n for the whole match */ chi?: number; /** 거다이포말: changing places is dearer until the end of turn n */ slow?: number; /** 20 at the end of its turns until n, but for that type */ sc?: [Ty, number];
  /** [두목]: who stands on this side; t = the turn it last gave a card, k = 구즈마 has stayed once (copies share it: always a new one) */ boss?: { c: string; t?: number; k?: 1 }; /** the turn it last stole something: once a turn */ rob?: number; /** the turn one of its Pokemon last fell */ lost?: number }
export type Ev = { e: 'd6'; s: Side; v: number; ok: boolean; why: string } | { e: 'd20'; s: Side; v: number; k: 'miss' | 'crit' } | { e: 'hit' | 'heal'; s: Side; at: number; n: number; /** by an attack of this type, and how well it works */ t?: Ty; m?: number; crit?: 1 } | { e: 'no'; s: Side; at: number; why: 'immune' | 'block' | 'ab' | 'fail' | 'fd' } | { e: 'ko'; s: Side; at: number; c: string }
  | { e: 'atk'; s: Side; m: string; /** as a 속공 (2) or a 강공 (3) */ y?: 2 | 3 } | { e: 'mix'; s: Side; /** what the two 재료 became (cards.ts MIX) */ k: number } | { e: 're'; s: Side; m: string } | { e: 'prep'; s: Side } | { e: 'play'; s: Side; c: string; at?: number; to?: Side } | { e: 'put' | 'evo'; s: Side; at: number; c: string } | { e: 'pp'; s: Side; at: number; n: number } | { e: 'draw'; s: Side; n: number } | { e: 'st'; s: Side; at: number; k: string } | { e: 'well'; s: Side; at: number; k: string } | { e: 'tick'; s: Side; at: number; k: 'psn' | 'tox'; /** stacks */ n: number } | { e: 'sw'; s: Side } | { e: 'turn'; s: Side } | { e: 'pt'; s: Side; n: number }
  | { e: 'wx'; k: Wx | '' } | { e: 'fd'; k: Fd | '' } | { e: 'ext'; /** lasts longer: what, and turns left */ k: 'wx' | 'fd'; n: number } | { e: 'up'; s: Side; at: number; n: number } | { e: 'rock'; s: Side; on: boolean; k?: 1 | 2 | 4 } | { e: 'gim'; s: Side; at: number; k: Gim['k'] | '' } | { e: 'look'; s: Side; hand: string[]; re: string | null } | { e: 'end'; w: number } | { e: 'form'; s: Side; at: number; /** the card whose side `n` is up now */ c: string; n: number; /** joined with its partner */ fu?: 1 } | { e: 'ab'; s: Side; at: number; a: string } | { e: 'trial'; s: Side; c: string; /** how far now; -1 = just laid open */ n: number; /** met: 1 = it brought a Z크리스탈, 0 = two cards instead */ z?: 0 | 1 } | { e: 'roar'; s: Side; /** where the 함성 stands now (+ = side 0's); */ n: number; /** the 스타디움 is laid / it is full, that side's */ k?: 'open' | 'full' | 'use' } | { e: 'z'; s: Side; m: string } | { e: 'hole'; on: boolean } | { e: 'aura'; s: Side; at: number } | { e: 'rob'; /** the thief's */ s: Side; /** PP taken */ n?: number; /** the card taken */ c?: string; hand?: 1 } | { e: 'back'; /** who got it back */ s: Side; n: number; l: string[] } | { e: 'boss'; s: Side; c: string; k: 'in' | 'out' | 'stay' | 'act' };
export interface Game {
  v: 2; rng: number; turn: number; who: Side; ph: 'setup' | 'play' | 'pro' | 'end'; sd: [SideState, SideState]; wx?: { k: Wx; till: number }; fd?: { k: Fd; till: number }; /** the 울트라홀 is open until the end of that turn */ hole?: number; /** the 함성 of the 스타디움 (none = none laid): -ROAR..ROAR, + = side 0's */ roar?: number; /** 거다이천도: nobody misses until the end of that turn */ grav?: number;
  /** who has to send somebody out */ pro: Side[]; /** 0 = the turn goes on, 1 = it is over (its end comes yet), 2 = its end is done too */ pass: 0 | 1 | 2; /** 0 / 1 = that side won, 2 = a draw */ win: number | null; ev: Ev[]; /** events told so far */ n: number; /** bodies made so far */ m: number; mute?: 1;
}
/** How a move is used: 1 = as a Z기술, 2 = 속공, 3 = 강공 (none = as it stands) */
export type How = 1 | 2 | 3;
export type Act = { k: 'mull'; h: number[] } | { k: 'set'; f: number[] } | { k: 'put'; h: number; /** the 미니 it evolves from, or the one it joins with: laid over it */ on?: number } | { k: 'pp'; at: number } | { k: 'use'; /** the place in the hand; below 0 = a stolen card (`lootAt`) */ h: number; at?: number; /** 테라스탈: which move's type; a card that changes the form: which side; 재료: what to make */ x?: number } | { k: 'sw'; to: number } | { k: 'prep'; /** the move's place, -1 = pretend, -2 = put it away again */ i: number } | { k: 'thaw' } | { k: 'atk'; i: number; to?: number; z?: How } | { k: 'pro'; to: number } | /** the 함성 is mine: 1 = 거다이맥스, 0 = two cards */ { k: 'roar'; x: 0 | 1 } | { k: 'end' };
/** the turn from which on a turn brings three PP (each side's fourth) */
export const MORE_AT = 7;
/** PP a turn brings */
export const ppOf = (turn: number) => (turn === 1 ? 1 : turn < MORE_AT ? PP_TURN : PP_TURN + 1);
export const DECK = 30, HAND = 5, HAND_MAX = 10, WIN = 6, TURNS = 60, SAME = 2, BENCH = 5, PP_TURN = 2, PP_MAX = 6, EX_MAX = 3, MINI_MAX = 2, TM_MAX = 3, GIM_MAX = 1, SPOTS = [0, 1, 2, 3, 4, 5], WX_TURNS = 4, /** [연장]: never more turns than this at a time */ WX_MAX = 6, HOLE_TURNS = 3, /** 시련 in a deck */ TRIAL_MAX = 2, /** steps from the middle of the 함성 to its end */ ROAR = 3, /** 전리품 on one Pokemon */ LOOT_MAX = 3;

const rnd = (g: Game) => { g.rng = (g.rng + 0x6d2b79f5) >>> 0; let t = g.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const irnd = (g: Game, n: number) => Math.floor(rnd(g) * n);
const mix = <T,>(g: Game, a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = irnd(g, i + 1); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
let film: { ev: Ev; g: Game }[] | null = null;
const say = (g: Game, e: Ev) => { if (g.mute) return; if (e.e === 'ab') { const b = g.sd[e.s].f[e.at]; if (b && SAME_AS[abOf(b)] === e.a) e.a = abOf(b); } g.ev.push(e); g.n++; if (g.ev.length > 60) g.ev.splice(0, g.ev.length - 60); film?.push({ ev: e, g: copy(g) }); };
/** Do it on a copy, with what lay on the table after everything that was told: how the screen plays a step. null = not allowed. */
export function filmed(g: Game, s: Side, a: Act): { g: Game; film: { ev: Ev; g: Game }[] } | null { const c = structuredClone(g); film = []; try { return act(c, s, a) ? { g: c, film } : null; } finally { film = null; } }
/** a d6 with `faces` good ones (the highest) */
const dice = (g: Game, s: Side, faces: number, why: string) => { if (faces >= 6) return true; const v = 1 + irnd(g, 6), ok = v > 6 - faces; say(g, { e: 'd6', s, v, ok, why }); return ok; };
export const other = (s: Side): Side => (s ? 0 : 1);

// ---- type chart (matters every blow, so a table of our own instead of asking the simulator)
const W: Record<Ty, string> = { Normal: 'Rock- Steel- Ghost0', Fire: 'Grass+ Ice+ Bug+ Steel+ Fire- Water- Rock- Dragon-', Water: 'Fire+ Ground+ Rock+ Water- Grass- Dragon-', Electric: 'Water+ Flying+ Electric- Grass- Dragon- Ground0', Grass: 'Water+ Ground+ Rock+ Fire- Grass- Poison- Flying- Bug- Dragon- Steel-', Ice: 'Grass+ Ground+ Flying+ Dragon+ Fire- Water- Ice- Steel-', Fighting: 'Normal+ Ice+ Rock+ Dark+ Steel+ Poison- Flying- Psychic- Bug- Fairy- Ghost0', Poison: 'Grass+ Fairy+ Poison- Ground- Rock- Ghost- Steel0', Ground: 'Fire+ Electric+ Poison+ Rock+ Steel+ Grass- Bug- Flying0', Flying: 'Grass+ Fighting+ Bug+ Electric- Rock- Steel-', Psychic: 'Fighting+ Poison+ Psychic- Steel- Dark0', Bug: 'Grass+ Psychic+ Dark+ Fire- Fighting- Poison- Flying- Ghost- Steel- Fairy-', Rock: 'Fire+ Ice+ Flying+ Bug+ Fighting- Ground- Steel-', Ghost: 'Psychic+ Ghost+ Dark- Normal0', Dragon: 'Dragon+ Steel- Fairy0', Dark: 'Psychic+ Ghost+ Fighting- Dark- Fairy-', Steel: 'Ice+ Rock+ Fairy+ Fire- Water- Electric- Steel-', Fairy: 'Fighting+ Dragon+ Dark+ Fire- Poison- Steel-' };
const CH = new Map<string, number>(); for (const a in W) for (const w of W[a as Ty].split(' ')) CH.set(a + w.slice(0, -1), w.endsWith('+') ? 1 : w.endsWith('-') ? -1 : -9);
export const TIMES = [0.5, 0.7, 1, 1.5, 2];
/** how well a move of that type works on somebody of those types: 0, 0.5, 0.7, 1, 1.5, 2 */
export const against = (t: Ty, on: Ty[], ghostToo = false): number => { let n = 0; for (const x of on) { const k = CH.get(t + x) ?? 0; if (k === -9) { if (ghostToo && x === 'Ghost') continue; return 0; } n += k; } return TIMES[Math.max(-2, Math.min(2, n)) + 2]!; };
const tens = (n: number) => Math.floor(n / 10 + 1e-6) * 10;

// ---- what a Pokemon on the table is
const COPIES = new Map<string, PokeCard>();
/** one that has taken another's look: that one's types, ability and moves, its own HP and points */
function copied(c: string, [of, n]: [string, number]): PokeCard { const k = `${c}|${of}|${n}`; let x = COPIES.get(k); if (!x) { const o = sideOf(of, n), { fl: _fl, ...own } = poke(c); x = { ...own, ty: o.ty, ab: o.ab, a: o.a, l: faceLook(of, n) }; COPIES.set(k, x); } return x; }
/** its card with the side that is up */
export const cardOf = (b: Body): PokeCard => (b.as ? copied(b.c, b.as) : b.fc ? sideOf(b.c, b.fc) : poke(b.c));
const megaOf = (b: Body) => (b.gim?.k === 'mega' ? cardOf(b).mega : undefined);
export const typesOf = (b: Body): Ty[] => (b.gim?.k === 'tera' ? [b.gim.ty!] : b.cty ? [b.cty] : b.tm && eff(b) === 'rkssystem' ? [tmOf(b.tm)!.a.t] : megaOf(b)?.[1] ?? cardOf(b).ty);
export const abOf = (b: Body): string => (b.noab ? '' : megaOf(b)?.[2] ?? cardOf(b).ab);
/** the ability as the rules know it (some do the very same as another) */
const eff = (b: Body): string => SAME_AS[abOf(b)] ?? abOf(b);
export const maxHp = (b: Body) => cardOf(b).hp + (b.gim?.k === 'mega' ? 40 : b.gim?.k === 'gmax' ? GMAX_HP : 0);
export const hpOf = (b: Body) => Math.max(0, maxHp(b) - b.d);
export const atksOf = (b: Body): Atk[] => { const l = b.tm ? [...cardOf(b).a, tmOf(b.tm)!.a] : cardOf(b).a; return b.gim?.k === 'gmax' ? l.map(a => gOf(b, a) ?? a) : b.mst ? l.map(a => (a.d && !a.mst && !a.x?.re ? { ...a, mst: 1 as const } : a)) : l; };
/** 거다이맥스기술: what a blow of its one type becomes while it is 거다이맥스. The move's own effects are gone, its PP stay. */
export function gOf(b: Body, a: Atk): Atk | null { const o = G_OWN[cardOf(b).gm ?? '']; return o && a.d && !a.x?.re && typeOf(b, a) === o[1] ? { m: o[0], o: a.m, t: o[1], c: a.c, d: a.d * (a.x?.hits ? 3 : 1) + (o[3] ?? 0), k: a.k, x: o[2] } : null; }
/** the move it is by rights */
const nameOf = (a: Atk) => a.o ?? a.m;
/** the look it has now (a species) */
export const lookOf = (b: Body) => megaOf(b)?.[0] ?? (b.gim?.k === 'gmax' ? cardOf(b).gm : undefined) ?? cardOf(b).l ?? cardOf(b).sp;
export const ptsOf = (b: Body) => POINTS[cardOf(b).g]! + (cardOf(b).alp ? 1 : 0) + (b.gim?.k === 'mega' ? 1 : 0) + (b.fu ? 1 : 0);
export const bench = (s: SideState) => [1, 2, 3, 4, 5].filter(i => s.f[i]);
const has = (b: Body | null | undefined, ...a: string[]) => !!b && a.includes(eff(b));
const grounded = (b: Body) => !typesOf(b).includes('Flying') && !has(b, 'levitate');
const calm = (g: Game) => has(g.sd[0].f[0], 'airlock', 'cloudnine') || has(g.sd[1].f[0], 'airlock', 'cloudnine'), wxIs = (g: Game, k: Wx) => g.wx?.k === k && !calm(g), fdIs = (g: Game, k: Fd) => g.fd?.k === k;
/** [고대활성] and [쿼크차지]: what wakes them, and what is better then (each one's best stat): 0 = 피해 +20, 1 = 받는 피해 -20, 2 = 교체 PP 0 and 급소 +1 */
const AWAKE: Record<string, ['sun' | 'electric', 0 | 1 | 2]> = Object.fromEntries((['protosynthesis', 'quarkdrive'] as const).flatMap(a => ([0, 1, 2] as const).map(n => [`${a}:${n}`, [a === 'quarkdrive' ? 'electric' : 'sun', n]])));
/** Is it awake, and with what? undefined = asleep, or not one of them */
export const awakeOf = (g: Game, b: Body): 0 | 1 | 2 | undefined => { const w = AWAKE[eff(b)]; return w && (b.boo || (w[0] === 'sun' ? wxIs(g, 'sun') : fdIs(g, 'electric'))) ? w[1] : undefined; };
export const sleeper = (b: Body) => AWAKE[eff(b)]?.[0];
/** [재앙]: one of these four anywhere on the table changes every blow, but for those who have the same ability. `but` = a side whose own don't count (its ability is ignored). */
export const RUIN = ['tabletsofruin', 'vesselofruin', 'swordofruin', 'beadsofruin'] as const;
/** which of the 재앙 lie on the whole table now (the bench counts too) */
export const ruinsOn = (g: Game, of?: Side) => RUIN.filter(k => ([0, 1] as const).some(s => (of === undefined || s === of) && g.sd[s].f.some(b => b && hpOf(b) > 0 && has(b, k))));
const ruin = (g: Game, k: (typeof RUIN)[number], not: Body, but?: Side) => !has(not, k) && ([0, 1] as const).some(s => s !== but && g.sd[s].f.some(b => b && hpOf(b) > 0 && has(b, k)));
export const SKIN: Record<string, Ty> = { pixilate: 'Fairy', refrigerate: 'Ice', aerilate: 'Flying', dragonize: 'Dragon', galvanize: 'Electric' };
/** does its ability turn that move into another type (and add 10)? */
const turned = (ab: string, a: Atk) => (!!SKIN[ab] && a.t === 'Normal') || (ab === 'liquidvoice' && a.f === 'sound');
/** the type a move has in that Pokemon's hands */
export const typeOf = (b: Body, a: Atk): Ty => (a.d && a.f === 'sound' && has(b, 'liquidvoice') ? 'Water' : a.t === 'Normal' && a.d ? SKIN[eff(b)] ?? ((a.m === 'multiattack' || a.m === 'judgment') && has(b, 'rkssystem') ? typesOf(b)[0]! : a.t) : a.t);
const clear = (b: Body) => { for (const k of ['st', 'sk', 'conf', 'flin', 'weak', 'guard', 'open', 'trap', 'rest', 'up', 'grow', 'wall', 'mox', 'sta', 'fire', 'lock', 're', 'prot', 'hot', 'cty', 'noab', 'cyc', 'as', 'run', 'last', 'tor', 'bind', 'nod', 'per', 'mst', 'smoke', 'lazy', 'boo', 'aw', 'gag'] as const) delete b[k]; if (b.res) { b.pp = Math.min(PP_MAX, b.pp + b.res); } delete b.res; delete b.mim; };
/** PP as the other sees it: what is put aside for a prepared move doesn't show */
export const seenPp = (b: Body) => Math.min(PP_MAX, b.pp + (b.res ?? 0));

// ---- [강탈], [탈환], [두목]
/** the other's tool in its hands */
export const worn = (b: Body) => (b.tool && b.wt === b.tool ? b.tool : undefined);
/** its 전리품 that are still there: 'pp' for each PP not spent yet (its own are spent first), cards */
export const lootOf = (b: Body): string[] => { const w = worn(b), l = b.lt ?? []; let pp = b.pp + (b.res ?? 0); return [...(w ? [w] : []), ...l.filter(c => c !== 'pp' || pp-- > 0)]; };
/** The cards `s` has stolen and may use as its own: [the `h` of Act `use`, the card, whose 전리품 it is]. Not in the turn it was taken. */
export const lootAt = (g: Game, s: Side): [number, string, number][] => (g.sd[s].rob === g.turn ? [] : g.sd[s].f.flatMap((b, at) => (b?.lt ?? []).flatMap((c, i): [number, string, number][] => (trainer(c)?.k === 'item' ? [[-1 - at * LOOT_MAX - i, c, at]] : []))));
/** the card an Act `use` is about: out of the hand, or a stolen one */
export const cardAt = (g: Game, s: Side, h: number): string | undefined => (h >= 0 ? g.sd[s].hand[h] : lootAt(g, s).find(x => x[0] === h)?.[1]);
/** `s`'s front takes something of the other's: its PP, its 도구 (PP when it has none), or an item out of the hand. Once a turn, three on a Pokemon. */
function steal(g: Game, s: Side, [what, n]: NonNullable<Fx['rob']>, touch = false) {
  const q = g.sd[s], O = other(s), o = g.sd[O], b = q.f[0]!, v = o.f[0], room = LOOT_MAX - lootOf(b).length; if (q.rob === g.turn || room <= 0 || hpOf(b) <= 0) return;
  if (what === 'hand') { const l = o.hand.flatMap((c, i) => (trainer(c)?.k === 'item' ? [i] : [])); if (!l.length) return; const c = o.hand.splice(l[irnd(g, l.length)]!, 1)[0]!; b.lt = [...(b.lt ?? []), c]; q.rob = g.turn; say(g, { e: 'rob', s, c, hand: 1 }); return; }
  if (!v || hpOf(v) <= 0) return; if (touch && v.tool === 't:protectivepads') { say(g, { e: 'no', s: O, at: 0, why: 'block' }); return; }
  if (what === 'tool' && v.tool && !has(v, 'queenlyradiance')) { if (has(v, 'stickyhold')) { say(g, { e: 'ab', s: O, at: 0, a: 'stickyhold' }); return; } const c = v.tool; delete v.tool; delete v.lock; if (v.wt === c) { delete v.wt; (q.hand.length < HAND_MAX ? q.hand : q.trash).push(c); } else if (b.tool) b.lt = [...(b.lt ?? []), c]; else { b.tool = c; b.wt = c; } q.rob = g.turn; say(g, { e: 'rob', s, c }); return; }
  const k = Math.min(n, v.pp, PP_MAX - seenPp(b), room); if (k <= 0) return; v.pp -= k; b.pp += k; b.lt = [...(b.lt ?? []), ...Array<string>(k).fill('pp')]; q.rob = g.turn; say(g, { e: 'rob', s, n: k });
}
/** [탈환]: everything `b` still has of `s`'s goes back (PP to the front, cards to the hand), and a card is drawn. */
function giveBack(g: Game, s: Side, b: Body) {
  const l = lootOf(b), q = g.sd[s], n = l.filter(c => c === 'pp').length, cards = l.filter(c => c !== 'pp'), f = q.f[0]; if (!l.length) return; if (worn(b)) delete b.tool; delete b.wt; delete b.lt; b.pp = Math.max(0, b.pp - n);
  if (n) { if (f && hpOf(f) > 0) f.pp = Math.min(PP_MAX, f.pp + n); else q.more += n; } for (const c of cards) (q.hand.length < HAND_MAX ? q.hand : q.trash).push(c); say(g, { e: 'back', s, n, l: cards }); draw(g, s, 1);
}
/** Is that [두목] standing on this side? */
const led = (q: SideState, who: string) => q.boss?.c === `t:boss${who}`;
/** 게치스: a card for what the other has just done, once a turn */
const spy = (g: Game, s: Side) => { const q = g.sd[s]; if (!led(q, 'ghetsis') || q.boss!.t === g.turn || !q.deck.length || q.hand.length >= HAND_MAX) return; q.boss = { ...q.boss!, t: g.turn }; say(g, { e: 'boss', s, c: q.boss.c, k: 'act' }); draw(g, s, 1); };

// ---- a new match
export function newGame(decks: [string[], string[]], seed: number, first?: Side): Game {
  const side = (): SideState => ({ deck: [], hand: [], trash: [], f: [null, null, null, null, null, null], pts: 0, pp: 0, more: 0 });
  const g: Game = { v: 2, rng: seed >>> 0, turn: 0, who: 0, ph: 'setup', sd: [side(), side()], pro: [], pass: 0, win: null, ev: [], n: 0, m: 0 }; g.who = first ?? (rnd(g) < 0.5 ? 0 : 1);
  for (const i of [0, 1] as const) { const s = g.sd[i]; s.deck = mix(g, [...decks[i]]); sureOne(g, s, HAND); } return g;
}
/** a Pokemon that may stand there from the start: 울트라비스트 need the 울트라홀, 우두머리 the PP of a turn */
export const mayStart = (id: string) => isPoke(id) && !isUb(id) && !isAlp(id);
/** may that Pokemon be put down out of the hand now? */
export const mayPut = (g: Game, id: string, s: Side = g.who) => isPoke(id) && (!isUb(id) || g.hole !== undefined) && (!isAlp(id) || g.sd[s].pp >= ALP_PP);
/** Draw `n`, a Pokemon among the hand for certain. */
function sureOne(g: Game, s: SideState, n: number) { s.hand.push(...s.deck.splice(0, n)); if (s.hand.some(mayStart)) return; const i = s.deck.findIndex(mayStart); if (i < 0) return; const c = s.deck[i]!; s.deck[i] = s.hand.pop()!; s.hand.push(c); mix(g, s.deck); }
function draw(g: Game, s: Side, n: number) { const q = g.sd[s]; let k = 0; while (k < n && q.deck.length && q.hand.length < HAND_MAX) { q.hand.push(q.deck.shift()!); k++; } if (k) say(g, { e: 'draw', s, n: k }); return k; }
function begin(g: Game) {
  g.turn++; g.ph = 'play'; const s = g.who, q = g.sd[s]; if (g.wx && g.turn > g.wx.till) { delete g.wx; say(g, { e: 'wx', k: '' }); } if (g.fd && g.turn > g.fd.till) { delete g.fd; say(g, { e: 'fd', k: '' }); } if (g.hole !== undefined && g.turn > g.hole) shutHole(g); if (g.grav !== undefined && g.turn > g.grav) delete g.grav; if (q.tr?.c === 't:acerola' && q.tr.n === 1 && g.turn - 1 > q.tr.k!) trial(g, s, 't:acerola', 1);
  for (const k of ['sup', 'sw', 'did', 'mk', 'bold', 'dire', 'plus', 'zap', 'burn', 'dark', 'plain'] as const) delete q[k]; for (const b of q.f) if (b && b.re !== undefined) { b.pp = Math.min(PP_MAX, b.pp + (b.res ?? 0)); delete b.re; delete b.res; }
  q.pp = ppOf(g.turn) + q.more; q.more = 0; say(g, { e: 'turn', s }); draw(g, s, 1);
  const b = q.f[0]; if (b?.cyc && g.turn >= b.cyc[1]) { const n = b.cyc[0]; delete b.cyc; b.grow = Math.min(60, (b.grow ?? 0) + n); say(g, { e: 'ab', s, at: 0, a: 'cyclering' }); say(g, { e: 'up', s, at: 0, n }); } if (b && (b.st === 'slp' || b.st === 'frz')) { const k = b.st; if (dice(g, s, 7 - stackOf(b), k)) { delete b.st; delete b.sk; say(g, { e: 'well', s, at: 0, k }); } else b.sk = stackOf(b) - 1; }
}

// ---- weather, field, coming out
// (copies share these two: always a new one, never changed in place)
/** how long what `s` turns on stays (뜨거운바위, 그라운드코트 on the one in front); the same thing once more never shortens it */
const until = (g: Game, s: Side, tool: string, was: number) => Math.min(g.turn + WX_MAX, Math.max(was, g.turn + WX_TURNS + (g.sd[s].f[0]?.tool === tool ? 2 : 0)));
const setWx = (g: Game, k: Wx, s: Side) => { const told = g.wx?.k !== k; g.wx = { k, till: until(g, s, 't:heatrock', told ? 0 : g.wx!.till) }; if (told) say(g, { e: 'wx', k }); };
const setFd = (g: Game, k: Fd, s: Side) => { const told = g.fd?.k !== k; g.fd = { k, till: until(g, s, 't:terrainextender', told ? 0 : g.fd!.till) }; if (told) say(g, { e: 'fd', k }); };
/** [연장] */
const extend = (g: Game, w: 'wx' | 'fd', n: number) => { const was = g[w]; if (!was) return; const till = Math.min(g.turn + WX_MAX, was.till + n); if (till <= was.till) return; if (w === 'wx') g.wx = { k: g.wx!.k, till }; else g.fd = { k: g.fd!.k, till }; say(g, { e: 'ext', k: w, n: till - g.turn }); };
const openHole = (g: Game) => { const told = g.hole === undefined; g.hole = g.turn + HOLE_TURNS; if (told) say(g, { e: 'hole', on: true }); }, shutHole = (g: Game) => { if (g.hole === undefined) return; delete g.hole; say(g, { e: 'hole', on: false }); };
const BRING: Record<string, Wx> = { drought: 'sun', drizzle: 'rain', maelstrom: 'rain', sandstream: 'sand', snowwarning: 'snow', orichalcumpulse: 'sun', desolateland: 'sun', primordialsea: 'rain' }, LAY: Record<string, Fd> = { electricsurge: 'electric', grassysurge: 'grassy', mistysurge: 'misty', psychicsurge: 'psychic', hadronengine: 'electric' };
/** its own damage is brought down by the other (위협, a move) */
function lessen(g: Game, s: Side, n: number, till: number) { const b = g.sd[s].f[0]; if (!b || b.tool === 't:clearamulet' || has(b, 'clearbody', 'hypercutter', 'durandal')) return; if (has(b, 'guarddog')) { say(g, { e: 'ab', s, at: 0, a: 'guarddog' }); b.grow = Math.min(60, (b.grow ?? 0) + 20); say(g, { e: 'up', s, at: 0, n: 20 }); return; } if (has(b, 'defiant', 'competitive')) { say(g, { e: 'ab', s, at: 0, a: eff(b) }); b.up = [40, till]; return; } b.weak = [Math.min(40, n + (b.weak && b.weak[1] >= till ? b.weak[0] : 0)), till]; say(g, { e: 'up', s, at: 0, n: -n }); trial(g, other(s), 't:mina', 1); }
// ---- 시련 and Z기술
/** Something counted for the 시련 `s` has laid open, if it is that one. `key` = counts once. */
function trial(g: Game, s: Side, c: string, n: number, key?: string) {
  const q = g.sd[s], t = q.tr; if (!t || t.c !== c || n <= 0 || (key && t.l?.includes(key))) return; const { goal } = TRIAL[c]!, now = Math.min(goal, t.n + n); q.tr = { ...t, n: now, ...(key ? { l: [...(t.l ?? []), key] } : {}) };
  if (now < goal) { say(g, { e: 'trial', s, c, n: now }); return; } delete q.tr; q.trash.push(c); const z = q.zc || q.gim ? 0 : 1; if (z) q.zc = 1; say(g, { e: 'trial', s, c, n: now, z }); const k = (z ? 0 : 2) + (c === 't:grandtrial' ? 2 : 0); if (k) draw(g, s, k);
}
/** The Z기술 that move becomes in the hands of a Pokemon with one of its own (null = none). Never misses, half of it goes through a 막기, and what the move costs its user or does besides is gone. */
export function zOf(b: Body, a: Atk): Atk | null { const o = zFrom(lookOf(b), cardOf(b).sp, [a])?.[0]; return o ? { m: o[1], o: a.m, t: o[2], c: a.c, d: a.d ? a.d * (a.x?.hits ? 3 : 1) + o[3] : 0, k: a.k, x: { sure: 1, ...o[4] } } : null; }
/** Is there a Z크리스탈 for this move, and may it still be used (one 기믹 a match)? */
export const hasZ = (g: Game, s: Side, b: Body, a: Atk) => !g.sd[s].gim && !!g.sd[s].zc && !a.x?.re && !!zOf(b, a);
/** may the move of the one in front be used as a Z기술 now? */
export const canZ = (g: Game, s: Side, i: number) => { const b = g.sd[s].f[0], a = b && atksOf(b)[i]; return !!b && !!a && canAttack(g, s, i) && hasZ(g, s, b, a); };
// ---- 속공 and 강공
/** A [숙달] move used the quick way (20 less, [선공], the turn goes on) or with all its strength (30 more for one PP more, and it is left open). */
export function styled(a: Atk, how: 2 | 3, free = false): Atk | null { if (!a.mst || !a.d || a.x?.re) return null; const n = a.x?.hits ? 10 : how === 2 ? 20 : 30; return how === 2 ? { ...a, d: Math.max(10, a.d - n), x: { ...a.x, quick: 1 } } : { ...a, c: a.c + (free ? 0 : 1), d: a.d + n, x: { ...a.x, open: 1 } }; }
/** a move as it is when used that way (null = it can't be) */
export const howOf = (g: Game, s: Side, b: Body, a: Atk, how?: How): Atk | null => (!how ? a : how === 1 ? (hasZ(g, s, b, a) ? zOf(b, a) : null) : styled(a, how, !!g.sd[s].bold));
/** may the move of the one in front be used that way now? */
export const canHow = (g: Game, s: Side, i: number, how: How): boolean => { if (how === 1) return canZ(g, s, i); const b = g.sd[s].f[0], a = b && atksOf(b)[i], x = a && howOf(g, s, b, a, how); return !!b && !!x && canAttack(g, s, i) && b.pp >= costOf(g, s, x); };
// ---- 함성: one gauge for both, open once somebody has laid the 스타디움
/** `s` draws the 함성 by so many steps; `once` = for a good blow, once a turn. At its end it is that side's (two cards if it has it already) and goes back to the middle. */
function cheer(g: Game, s: Side, n: number, once = false) {
  if (g.roar === undefined || n <= 0) return; const q = g.sd[s], d = s ? -1 : 1; if (once) { if (q.yell === g.turn) return; q.yell = g.turn; } g.roar = Math.max(-ROAR, Math.min(ROAR, g.roar + d * n)); if (g.roar !== d * ROAR) { say(g, { e: 'roar', s, n: g.roar }); return; }
  say(g, { e: 'roar', s, n: g.roar, k: 'full' }); g.roar = 0; if (q.cheer) draw(g, s, 2); else q.cheer = 1;
}
/** may it be spent, on a 거다이맥스 (1) or on two cards (0)? */
export const canRoar = (g: Game, s: Side, x: 0 | 1): boolean => { const q = g.sd[s], b = q.f[0]; return g.ph === 'play' && g.who === s && !!q.cheer && (x ? !q.gim && !!b && mayGrow(b) : q.deck.length > 0); };
/** 거다이맥스 is for those with a Gigantamax look only */
const mayGrow = (b: Body) => !!cardOf(b).gm && !b.gim;
const growBig = (g: Game, s: Side) => { g.sd[s].f[0]!.gim = { k: 'gmax', till: g.turn + 4 }; say(g, { e: 'gim', s, at: 0, k: 'gmax' }); };
/** its time is up: as large as before, never knocked out by it */
const shrink = (g: Game, s: Side) => { const b = g.sd[s].f[0]!; delete b.gim; b.d = Math.min(b.d, maxHp(b) - 10); say(g, { e: 'gim', s, at: 0, k: '' }); };
/** the next own turn of side `s` from now */
const nextOwn = (g: Game, s: Side) => (g.who === s && g.ph !== 'setup' && !(g.pass) ? g.turn : g.turn + (g.who === s ? 2 : 1));
function arrive(g: Game, s: Side) {
  const q = g.sd[s], O = other(s), o = g.sd[O], b = q.f[0]; if (!b) return; { const r = turns(g, b, 'out'); if (r) flip(g, s, 0, r[2], false); } if (has(o.f[0], 'neutralizinggas') && !b.noab && b.tool !== 't:abilityshield') { say(g, { e: 'ab', s: O, at: 0, a: 'neutralizinggas' }); b.noab = 1; } const a = eff(b), told = () => say(g, { e: 'ab', s, at: 0, a });
  const safe = has(b, 'magicguard', 'queenscommand') || b.tool === 't:heavydutyboots', sharp = (t: Ty) => { const n = Math.min(hpOf(b) - 10, Math.max(10, tens(20 * against(t, typesOf(b))))); if (n > 0) hurt(g, s, 0, n); }; if ((q.rocks ?? 0) & 2 && !safe && grounded(b)) { const n = Math.min(hpOf(b) - 10, 20); if (n > 0) hurt(g, s, 0, n); }
  if ((q.rocks ?? 0) & 1 && !safe) sharp('Rock'); if ((q.rocks ?? 0) & 4 && !safe) sharp('Steel');
  if (BRING[a]) { if (!wxIs(g, BRING[a]!)) told(); setWx(g, BRING[a]!, s); } if (LAY[a]) { if (!fdIs(g, LAY[a]!)) told(); setFd(g, LAY[a]!, s); }
  if (a === 'intimidate' && o.f[0] && !has(o.f[0], 'innerfocus', 'owntempo', 'scrappy', 'oblivious')) { told(); lessen(g, O, 20, g.turn === 0 ? 2 : nextOwn(g, O)); } if (a === 'download') { told(); b.up = [20, g.turn === 0 ? 2 : nextOwn(g, s)]; } if (a === 'slowstart') b.lazy = g.turn ? g.turn + 3 : s === g.who ? 3 : 4; if (a === 'pickup' && g.turn) { told(); draw(g, s, 1); }
  if (a === 'frisk' && o.f[0]?.re !== undefined) { told(); shut(o.f[0]); } if (a === 'neutralizinggas' && o.f[0] && !o.f[0].noab && o.f[0].tool !== 't:abilityshield') { told(); o.f[0].noab = 1; } if (a === 'ballfetch') { const i = q.trash.findIndex(c => c === 't:pokeball' || c === 't:greatball'); if (i >= 0 && q.hand.length < HAND_MAX) { told(); q.hand.push(q.trash.splice(i, 1)[0]!); say(g, { e: 'draw', s, n: 1 }); } } if (a === 'selflessness') { told(); for (const p of [b, o.f[0]]) if (p) for (const k of ['grow', 'wall', 'mox', 'sta', 'weak', 'cyc'] as const) delete p[k]; }
  if (a === 'intrepidsword') { told(); b.grow = Math.min(60, (b.grow ?? 0) + 20); say(g, { e: 'up', s, at: 0, n: 20 }); } if (a === 'dauntlessshield') { told(); b.wall = Math.min(40, (b.wall ?? 0) + 20); } if (a === 'teraformzero' && (g.wx || g.fd)) { told(); if (g.wx) { delete g.wx; say(g, { e: 'wx', k: '' }); } if (g.fd) { delete g.fd; say(g, { e: 'fd', k: '' }); } } if (a === 'imposter' && g.sd[O].f[0]) { told(); become(g, s); }
  if (cardOf(b).alp && !b.au) { b.au = 1; say(g, { e: 'aura', s, at: 0 }); lessen(g, O, 20, g.turn === 0 ? 2 : nextOwn(g, O)); }
  if (cardOf(b).tot && !b.au) { b.au = 1; say(g, { e: 'aura', s, at: 0 }); b.grow = Math.min(60, (b.grow ?? 0) + 20); say(g, { e: 'up', s, at: 0, n: 20 }); const at = SPOTS.find(i => i && !q.f[i]), i = q.deck.flatMap((c, k) => (isPoke(c) && poke(c).g === 2 && !poke(c).evo && !isUb(c) ? [k] : [])); if (at && i.length) { const c = q.deck.splice(i[irnd(g, i.length)]!, 1)[0]!; mix(g, q.deck); q.f[at] = body(g, s, c); say(g, { e: 'put', s, at, c }); } }
}
// ---- 폼체인지, 합체: the sides of a card (cards.ts `fl`: what turns it)
/** changes that come from a thing and not from the Pokemon's own ability: 미라 doesn't stop them */
const THINGS: When[] = ['tool', 'notool', 'item', 'fuse', 'frz'];
/** the rule that turns this one now, if anything lets it */
function turns(g: Game, b: Body, w: When, x?: string): Flip | undefined { const fl = b.as ? undefined : cardOf(b).fl; if (!fl) return undefined; const r = fl.find(f => f[0] === w && (x === undefined || f[1] === x)); return !r || b.tool === 't:everstone' || (b.noab && !THINGS.includes(w)) || (b.keep !== undefined && g.turn <= b.keep) ? undefined : r; }
/** Another side comes up: types, moves, ability, HP and look are that side's; PP, 도구, 기술머신, damage and states stay. Never knocks out: 10 HP are left at least. */
function flip(g: Game, s: Side, at: number, to: number, acts = true) {
  const b = g.sd[s].f[at]!, was = abOf(b), up = hpOf(b) > 0, m = b.re !== undefined && b.re >= 0 ? atksOf(b)[b.re]!.m : ''; if (to) b.fc = to; else delete b.fc; b.tn = g.turn; delete b.cty; if (cardOf(b).fl?.some(f => f[0] === 'till')) b.fs = g.turn; else delete b.fs; if (up) b.d = Math.min(b.d, maxHp(b) - 10);
  if (m) { const i = atksOf(b).findIndex(a => a.m === m && a.x?.re); if (i >= 0) b.re = i; else shut(b); } if (b.lock && !atksOf(b).some(a => nameOf(a) === b.lock)) delete b.lock; say(g, { e: 'form', s, at, c: b.c, n: to, ...(b.fu ? { fu: 1 as const } : {}) }); if (acts && !at && abOf(b) !== was) arrive2(g, s);
}
/** Does what stands on the table ask for this change (HP, weather, field, bench, 도구)? */
function asks(g: Game, s: Side, at: number, [w, x]: Flip): boolean {
  const q = g.sd[s], b = q.f[at]!; switch (w) { case 'half': return hpOf(b) * 2 <= maxHp(b); case 'over': return hpOf(b) * 2 > maxHp(b); case 'frz': return b.st === 'frz'; case 'wx': return wxIs(g, x as Wx); case 'nowx': return !wxIs(g, x as Wx); case 'fd': return fdIs(g, x as Fd); case 'nofd': return !fdIs(g, x as Fd); case 'bench': return bench(q).length >= Number(x); case 'few': return bench(q).length < Number(x); case 'tool': return b.tool === `t:${x}`; case 'notool': return b.tool !== `t:${x}`; default: return false; }
}
/** Turn whatever the state of the table turns, on the bench too. */
function settle(g: Game) { for (const s of [0, 1] as const) { if (g.sd[other(s)].hand.length > 6) spy(g, s); for (const b of g.sd[s].f) if (b?.lt) { const l = lootOf(b).slice(worn(b) ? 1 : 0); if (!l.length) delete b.lt; else if (l.length < b.lt.length) b.lt = l; } const f = g.sd[s].f[0]; if (f && hpOf(f) > 0) { if (sleeper(f) && f.tool === 't:boosterenergy' && awakeOf(g, f) === undefined) { g.sd[s].trash.push(f.tool); delete f.tool; f.boo = 1; say(g, { e: 'play', s, c: 't:boosterenergy', at: 0 }); } if (awakeOf(g, f) === undefined) delete f.aw; else if (!f.aw) { f.aw = 1; say(g, { e: 'ab', s, at: 0, a: eff(f) }); } } for (const b of g.sd[s].f) if (b && has(b, 'mimicry')) { if (g.fd) { b.cty = ({ electric: 'Electric', grassy: 'Grass', misty: 'Fairy', psychic: 'Psychic' } as const)[g.fd.k]; b.mim = 1; } else if (b.mim) { delete b.mim; delete b.cty; } } const t = g.sd[s].tr; if (t?.c === 't:sophocles') { const m = Math.max(0, ...g.sd[s].f.map(b => (b ? seenPp(b) : 0))); if (m > t.n) trial(g, s, t.c, m - t.n); else if (m < t.n) g.sd[s].tr = { ...t, n: m }; } } for (let n = 0, more = true; more && n < 3; n++) { more = false; for (const s of [0, 1] as const) for (const at of SPOTS) { const b = g.sd[s].f[at]; if (!b || b.as || hpOf(b) <= 0) continue; const r = cardOf(b).fl?.find(f => asks(g, s, at, f) && turns(g, b, f[0], f[1])); if (r) { flip(g, s, at, r[2]); more = true; } } } }
/** 「공격할 때」: before the blow */
const poise = (g: Game, s: Side, a: Atk) => { const b = g.sd[s].f[0]!, r = a.d ? turns(g, b, 'strike') : undefined; if (r) flip(g, s, 0, r[2]); };
/** the partner that card is to this one: the side they make together */
export const fuses = (b: Body, c: string): number | null => (b.fu || b.as || !isPoke(c) || hpOf(b) <= 0 ? null : cardOf(b).fl?.find(f => f[0] === 'fuse' && f[1] === spOf(c))?.[2] ?? null);
function fuse(g: Game, s: Side, at: number, c: string) { const b = g.sd[s].f[at]!, to = fuses(b, c)!; b.fu = c; flip(g, s, at, to); }
/** 변신 */
function become(g: Game, s: Side) { const b = g.sd[s].f[0]!, v = g.sd[other(s)].f[0]; if (!v || cardOf(v).ab === 'imposter') { say(g, { e: 'no', s, at: 0, why: 'fail' }); return; } shut(b); b.as = v.as ?? [v.c, v.fc ?? 0]; delete b.cty; delete b.lock; b.tn = g.turn; say(g, { e: 'form', s, at: 0, c: b.as[0], n: b.as[1] }); arrive2(g, s); }
/** The sides a card may turn this one to: more than one = the player says which. */
export function sidesFor(g: Game, s: Side, id: string, at: number): number[] {
  const q = g.sd[s], b = q.f[at], k = id.slice(2), fl = b && !b.as ? cardOf(b).fl ?? [] : []; if (!b || hpOf(b) <= 0 || b.as) return [];
  if (k === 'dnasplicers' || k === 'reinsofunity') return trainer(id)!.fit!.includes(cardOf(b).sp) ? fl.filter(f => f[0] === 'fuse' && !b.fu && q.deck.some(c => spOf(c) === f[1])).map(f => f[2]) : [];
  if (b.tool === 't:everstone') return []; if (k === 'petrel') return poke(b.c).fl?.some(f => f[0] === 'fuse') ? [] : Array.from({ length: sidesOf(b.c) }, (_, i) => i).filter(i => i !== (b.fc ?? 0)); return fl.filter(f => f[0] === 'item' && f[1] === k).map(f => f[2]);
}
/** a prepared move is put away, its PP go back */
const shut = (v: Body) => { if (v.re === undefined) return; v.pp = Math.min(PP_MAX, v.pp + (v.res ?? 0)); delete v.re; delete v.res; };
/** the one in front changes places with a bench one */
function swap(g: Game, s: Side, to: number) {
  const q = g.sd[s], a = q.f[0] ?? null, b = q.f[to]!; q.f[0] = b; q.f[to] = a; b.on = g.turn; if (a) { clear(a); if (a.gim?.k === 'gmax') { delete a.gim; if (hpOf(a) <= 0 && a.d <= maxHp(a) + GMAX_HP) a.d = maxHp(a) - 10; } say(g, { e: 'sw', s }); if (hpOf(a) > 0 && a.d) { if (has(a, 'regenerator')) heal(g, s, to, 30); else if (has(a, 'naturalcure')) heal(g, s, to, 20); } const r = hpOf(a) > 0 ? turns(g, a, 'leave') : undefined; if (r) flip(g, s, to, r[2]); } else say(g, { e: 'sw', s }); arrive(g, s);
}

// ---- hurting and healing
const heal = (g: Game, s: Side, at: number, n: number) => { const b = g.sd[s].f[at]; if (!b || b.d <= 0 || hpOf(b) <= 0) return 0; const k = Math.min(b.d, n); b.d -= k; say(g, { e: 'heal', s, at, n: k }); trial(g, s, 't:lana', k); return k; };
/** Damage that is not an attack's own hit (recoil, helmet, poison...): 매직가드 shuts it out. */
function hurt(g: Game, s: Side, at: number, n: number) { const b = g.sd[s].f[at]; if (!b || n <= 0 || hpOf(b) <= 0 || has(b, 'magicguard')) return; b.d += n; say(g, { e: 'hit', s, at, n }); }
const IMMUNE: Record<St, Ty[]> = { slp: [], par: ['Electric'], frz: ['Ice'], brn: ['Fire'], psn: ['Poison', 'Steel'], tox: ['Poison', 'Steel'] }, WARD: Record<St, string[]> = { slp: ['insomnia', 'vitalspirit'], par: ['limber'], frz: ['magmaarmor'], brn: ['waterveil', 'thermalexchange', 'waterbubble'], psn: ['immunity'], tox: ['immunity'] };
/** 강화 and 경감 as they count, whatever they came from (moves, 자기과신, 지구력): never past what the keywords say */
export const boostOf = (b: Body) => Math.max(-60, Math.min(60, (b.grow ?? 0) + (b.mox ?? 0))), wallOf = (b: Body) => Math.min(40, (b.wall ?? 0) + (b.sta ?? 0));
/** how many stacks its state has */
export const stackOf = (b: Body) => (b.st ? b.sk ?? ST_START[b.st] : 0);
/** Can this state take hold, or grow by a stack if it is there already? */
export function mayAil(g: Game, b: Body, k: St | 'conf', by?: Body | null): boolean {
  if (hpOf(b) <= 0 || fdIs(g, 'misty') || has(b, 'purifyingsalt', 'comatose', 'shieldsdown:0')) return false; if (k === 'conf') return (b.conf ?? 0) < ST_MAX.conf && !has(b, 'innerfocus', 'owntempo'); if ((b.st && !(b.st === k ? k !== 'slp' && k !== 'frz' && stackOf(b) < ST_MAX[k] : b.st === 'psn' && k === 'tox')) || WARD[k].includes(eff(b)) || (k === 'slp' && fdIs(g, 'electric')) || (k === 'frz' && wxIs(g, 'sun'))) return false; return typesOf(b).every(t => !IMMUNE[k].includes(t)) || ((k === 'psn' || k === 'tox') && has(by, 'corrosion'));
}
function ail(g: Game, s: Side, k: St | 'conf', by?: Body | null, back = true): boolean {
  const q = g.sd[s], b = q.f[0]; if (!b || !mayAil(g, b, k, by)) return false; if (k === 'conf') b.conf = Math.min(ST_MAX.conf, b.conf ? b.conf + 1 : ST_START.conf); else { b.sk = b.st === k ? (k === 'brn' ? ST_START.brn : stackOf(b) + 1) : b.st === 'psn' ? Math.max(stackOf(b), ST_START[k]) : ST_START[k]; b.st = k; } say(g, { e: 'st', s, at: 0, k }); if (g.who !== s || (by && g.sd[other(s)].f.includes(by))) trial(g, other(s), 't:mina', 1); if ((k === 'slp' || k === 'frz') && b.re !== undefined) { b.pp = Math.min(PP_MAX, b.pp + (b.res ?? 0)); delete b.re; delete b.res; }
  if (b.tool === 't:lumberry') { cure(b); q.trash.push(b.tool); delete b.tool; say(g, { e: 'play', s, c: 't:lumberry', at: 0 }); } else if (back && has(b, 'synchronize') && (k === 'par' || k === 'brn' || k === 'psn' || k === 'tox')) { say(g, { e: 'ab', s, at: 0, a: 'synchronize' }); ail(g, other(s), k, b, false); } return true;
}
const cure = (b: Body) => { const k = b.st ?? (b.conf ? 'conf' : ''); delete b.st; delete b.sk; delete b.conf; return k; };

// ---- what may be done
export const inFront = (g: Game, s: Side) => g.sd[s].f[0] ?? null;
/** what it costs to change places */
export function switchCost(g: Game, s: Side): number { const q = g.sd[s], b = q.f[0]!, v = g.sd[other(s)].f[0], more = (has(v, 'shadowtag') && !typesOf(b).includes('Ghost') ? 1 : 0) + (has(v, 'arenatrap') && grounded(b) ? 1 : 0) + (b.tool === 't:ironball' ? 1 : 0) + ((q.slow ?? 0) >= g.turn ? 1 : 0) + (PLAIN[abOf(b)]?.[2] ? 1 : 0); return (has(b, 'speedboost', 'runaway', 'limber') || awakeOf(g, b) === 2 || b.tool === 't:heavydutyboots' || PLAIN[abOf(b)]?.[2] === 0 || (has(b, 'unburden') && !b.tool) || (led(q, 'archie') && typesOf(b).some(t => t === 'Water' || t === 'Dark')) || (has(b, 'maelstrom') && wxIs(g, 'rain')) || (q.zap && typesOf(b).includes('Electric')) ? 0 : 1) + more; }
export const canSwitch = (g: Game, s: Side) => { const q = g.sd[s], b = q.f[0], v = g.sd[other(s)].f[0]; return !!b && !q.sw && !has(b, 'unaware:1') && bench(q).length > 0 && (has(b, 'runaway') || (!(b.trap && b.trap >= g.turn) && !(has(v, 'magnetpull') && typesOf(b).includes('Steel')))) && b.pp + q.pp >= switchCost(g, s) && b.pp >= switchCost(g, s); };
/** the PP a move takes now */
export function costOf(g: Game, s: Side, a: Atk): number {
  const b = g.sd[s].f[0]!, v = g.sd[other(s)].f[0]; let c = a.c; if (a.x?.ease && wxIs(g, a.x.ease)) c--; if (has(b, 'surgesurfer') && fdIs(g, 'electric')) c--; const w = ({ chlorophyll: 'sun', swiftswim: 'rain', sandrush: 'sand', slushrush: 'snow' } as Record<string, Wx>)[eff(b)]; if (w && wxIs(g, w)) c--; c = Math.max(Math.min(1, a.c), c); if (a.k === 'z' && has(b, 'prankster')) c = Math.max(0, c - 1); if (a.d && has(v, 'pressure')) c++; return c;
}
const still = (g: Game, b: Body) => b.st === 'slp' || b.st === 'frz' || !!(b.rest && b.rest >= g.turn);
/** '' = the move may be used now, else why not */
export function atkWhy(g: Game, s: Side, i: number): string {
  const b = g.sd[s].f[0], a = b && atksOf(b)[i]; if (!b || !a) return '없는 기술'; if (a.x?.re) return '턴 끝에 준비하는 기술'; if (g.sd[s].did) return '이번 턴에는 이미 기술을 썼어요'; if (g.turn === 1 && a.d) return '첫 턴에는 공격할 수 없어요'; if (b.gag && b.gag >= g.turn && a.k === 'z') return '도발: 변화 기술은 못 써요'; if (b.st === 'slp') return '잠들어 있어요'; if (b.st === 'frz') return '얼어 있어요'; if (b.rest && b.rest >= g.turn) return '이번 턴에는 쉬어요'; if (b.lock && b.lock !== nameOf(a)) return '구애머리띠: 다른 기술은 못 써요'; if (b.tor && b.tor >= g.turn && b.last === nameOf(a)) return '같은 기술은 이어서 못 써요';
  const c = costOf(g, s, a); return b.pp < c ? `PP ${c - b.pp}개 부족` : '';
}
export const canAttack = (g: Game, s: Side, i: number) => g.ph === 'play' && g.who === s && !atkWhy(g, s, i);
export const reOf = (b: Body): number[] => atksOf(b).flatMap((a, i) => (a.x?.re ? [i] : []));
export function canPrep(g: Game, s: Side, i: number): boolean {
  const b = g.sd[s].f[0]; if (!b || g.ph !== 'play' || g.who !== s || g.sd[s].did || still(g, b) || (b.flin && b.flin >= g.turn) || (b.gag && b.gag >= g.turn) || b.tool === 't:choiceband') return false; const l = reOf(b); if (!l.length) return false; if (i === -2) return b.re !== undefined; if (i === b.re) return false; if (i === -1) return true;
  const a = atksOf(b)[i]; return !!a?.x?.re && b.pp + (b.res ?? 0) >= costOf(g, s, a) && !(a.x.re === 'protect' && b.prot !== undefined && b.prot === g.turn - 1);
}
/** What this 재료 can become now, with another one out of the hand (places in cards.ts MIX): once a turn. */
export function mixes(g: Game, s: Side, id: string): number[] {
  const q = g.sd[s], o = g.sd[other(s)], v = o.f[0], n = (c: string) => q.hand.filter(x => x === c).length; if (q.mk) return [];
  return MIX.flatMap(([a, b], k) => { if ((a !== id && b !== id) || (a === b ? n(a) < 2 : !n(a) || !n(b))) return []; switch (k) { case 0: return q.f.some(p => p && p.d > 0) ? [k] : []; case 1: return q.f.some(p => p && (p.st || p.conf)) || (q.f[0]?.d ?? 0) > 0 ? [k] : []; case 4: return (o.rocks ?? 0) & 1 ? [] : [k]; case 5: return v ? [k] : []; default: return q.f[0] ? [k] : []; } });
}
function mix2(g: Game, s: Side, k: number) {
  const q = g.sd[s], O = other(s), o = g.sd[O]; q.mk = 1; say(g, { e: 'mix', s, k }); switch (k) {
    case 0: { let m = 0; q.f.forEach((p, i) => { if (p && p.d > (q.f[m]?.d ?? 0)) m = i; }); heal(g, s, m, 70); break; } case 1: q.f.forEach((p, i) => { const w = p && cure(p); if (w) say(g, { e: 'well', s, at: i, k: w }); }); heal(g, s, 0, 40); break;
    case 2: q.plus = (q.plus ?? 0) + 30; break; case 3: { const f = q.f[0]!; f.guard = [(f.guard && f.guard[1] > g.turn ? f.guard[0] : 0) + 30, g.turn + 1]; break; } case 4: o.rocks = (o.rocks ?? 0) | 1; say(g, { e: 'rock', s: O, on: true, k: 1 }); break; case 5: if (o.f[0]) shut(o.f[0]); hurt(g, O, 0, 20); break;
  } draw(g, s, 2);
}
/** may this card be used (on that target)? */
export function canUse(g: Game, s: Side, id: string, at?: number): boolean {
  const q = g.sd[s], o = g.sd[other(s)], tm = tmOf(id); if (tm) return at === undefined ? SPOTS.some(i => canUse(g, s, id, i)) : !!q.f[at] && !q.f[at]!.tm && canLearn(q.f[at]!.c, id);
  const t = trainer(id); if (t?.k === 'trial') return q.tr?.c !== id; if (t?.k === 'std') return g.roar === undefined; if (t?.k === 'mat') return mixes(g, s, id).length > 0; if (!t || ((t.k === 'sup' || t.k === 'boss') && q.sup) || (t.k === 'gim' && q.gim)) return false; const b = at === undefined ? null : t.aim === 'foe' || t.aim === 'theirs' ? o.f[at] : q.f[at];
  if (t.aim !== 'none') { const spots = t.aim === 'own' ? SPOTS.filter(i => q.f[i]) : t.aim === 'bench' ? bench(q) : t.aim === 'theirs' ? SPOTS.filter(i => o.f[i]) : bench(o); if (at === undefined) return spots.some(i => canUse(g, s, id, i)); if (!spots.includes(at)) return false; }
  if (id === 't:ironball') return !has(b, 'queenlyradiance'); if (has(o.f[0], 'unnerve') && ['t:potion', 't:hyperpotion', 't:figyberry', 't:maxmushrooms'].includes(id)) return false; if (id === 't:boosterenergy' && !sleeper(b!)) return false; if (t.k === 'boss') return q.boss?.c !== id; if (t.k === 'tool') return !b!.tool; if (t.k === 'wx') return g.wx?.k !== WX_CARD[id]; if (t.k === 'fd') return !fdIs(g, FD_CARD[id]!); const f = q.f[0];
  switch (id.slice(2)) {
    case 'ether': case 'xattack': case 'xdefense': case 'direhit': case 'whiteherb': case 'brock': case 'surge': case 'blaine': case 'itemfinder': case 'koga': return true;
    case 'potion': return b!.d > 0; case 'hyperpotion': return b!.d > 0 && b!.pp > 0; case 'fullheal': return !!b!.st || !!b!.conf; case 'joy': return b!.d > 0 || !!b!.st; case 'pokeball': return q.deck.some(isPoke); case 'greatball': return !!f && q.deck.some(c => isPoke(c) && poke(c).ty.some(x => typesOf(f).includes(x)));
    case 'revive': return q.trash.some(c => isPoke(c) && poke(c).g !== 1); case 'ejectbutton': return true; case 'oak': case 'sabrina': return q.deck.length > 0; case 'misty': return typesOf(b!).includes('Water') && seenPp(b!) < PP_MAX; case 'erika': return q.f.some(x => x && typesOf(x).includes('Grass') && (x.d > 0 || !!x.st)); case 'giovanni': return o.f[0]?.gim?.k !== 'gmax' && !has(o.f[0], 'queenlyradiance', 'guarddog', 'stalwart');
    case 'dawnstone': return !!cardOf(b!).evo && hpOf(b!) > 0 && q.deck.some(c => evolves(b!, c)); case 'moonstone': return q.deck.some(c => isPoke(c) && (isPomona(c) || !!poke(c).evo)); case 'figyberry': return at === 0 && b!.d > 0; case 'linkingcord': return true;
    case 'morty': return !!o.f[0] && seenPp(o.f[0]) > 0; case 'pryce': case 'karen': return true; case 'clair': return !!f && typesOf(f).includes('Dragon'); case 'jasmine': return !!f && typesOf(f).includes('Steel');
    case 'rotomcatalog': case 'ogremask': case 'gracidea': case 'prisonbottle': case 'revealglass': case 'dnasplicers': case 'reinsofunity': case 'petrel': return sidesFor(g, s, id, at!).length > 0; case 'n': return q.deck.length > 0; case 'cyrus': return !!o.f[0]; case 'moonflute': return g.hole === undefined; case 'beastball': return q.deck.some(isUb); case 'lusamine': return g.hole === undefined || q.deck.some(isUb); case 'zpowerring': return q.deck.some(isTrialCard) || (!!q.zc && !!f && seenPp(f) < PP_MAX); case 'dynamaxcandy': return f?.gim?.k === 'gmax'; case 'maxmushrooms': return b!.d > 0; case 'wishingpiece': return q.deck.some(c => c === 't:stadium' || c === 't:dynamaxband') || g.roar !== undefined; case 'leon': case 'raihan': case 'piers': case 'marnie': case 'oleana': return true; case 'rose': case 'sonia': return q.deck.length > 0; case 'hala': case 'gladion': return true;
    case 'craftingkit': return q.deck.some(isMat); case 'celesticaflute': return q.deck.some(isAlp); case 'masteryseed': return hpOf(b!) > 0 && atksOf(b!).some(a => a.d && !a.mst && !a.x?.re); case 'stickyglob': case 'smokebomb': return !!o.f[0]; case 'adaman': return q.deck.length > 0 || q.trash.length > 0; case 'irida': case 'rei': case 'mela': case 'iono': case 'larry': case 'hassel': return true; case 'geeta': return q.deck.length > 0 || !!g.wx || !!g.fd; case 'katy': return q.f.some(p => p && p.d > 0); case 'ortega': return q.deck.some(c => trainer(c)?.k === 'tool') || (!!f && typesOf(f).includes('Fairy')); case 'akari': case 'volo': return q.deck.length > 0;
    case 'smokeball': return !!f && lootOf(f).length > 0; case 'colress': return q.deck.some(c => trainer(c)?.k === 'tool' || !!tmOf(c)); case 'archer': return q.deck.length > 0; case 'cassiopeia': return q.deck.length > 0 || (!!o.f[0] && lootOf(o.f[0]).length > 0);
    case 'redorb': return at === 0 && !!cardOf(b!).prim && !b!.gim; case 'megastone': return at === 0 && !!cardOf(b!).mega && !cardOf(b!).prim && !b!.gim; case 'dynamaxband': return at === 0 && mayGrow(b!); case 'teraorb': return at === 0 && !b!.gim;
  } return false;
}
/** Everything `s` may do now (the first hand's exchange apart). */
export function legal(g: Game, s: Side): Act[] {
  const q = g.sd[s], out: Act[] = []; if (g.ph === 'pro') return g.pro[0] === s ? bench(q).map(to => ({ k: 'pro', to })) : [];
  if (g.ph === 'setup') return q.ready ? [] : q.hand.flatMap((c, h) => (mayStart(c) ? [{ k: 'set', f: [h] } as Act] : [])); if (g.ph !== 'play' || g.who !== s) return [];
  const free = SPOTS.some(i => i && !q.f[i]), f = q.f[0]!, o = g.sd[other(s)]; [...q.hand.map((c, h): [string, number] => [c, h]), ...lootAt(g, s).map(([h, c]): [string, number] => [c, h])].forEach(([c, h]) => {
    if (isMat(c)) { for (const x of mixes(g, s, c)) out.push({ k: 'use', h, x }); return; } if (isPoke(c)) { if (free && mayPut(g, c, s)) out.push({ k: 'put', h }); for (const on of SPOTS) if (q.f[on] && (evolves(q.f[on]!, c) || fuses(q.f[on]!, c) !== null)) out.push({ k: 'put', h, on }); return; } const t = trainer(c); if (t?.aim === 'none') { if (canUse(g, s, c)) out.push({ k: 'use', h }); return; }
    for (const at of SPOTS) if (canUse(g, s, c, at)) { if (c === 't:teraorb') { const seen = new Set<Ty>(); atksOf(f).forEach((a, x) => { if (a.d && !seen.has(a.t)) { seen.add(a.t); out.push({ k: 'use', h, at, x }); } }); } else { const l = t && !['tool', 'gim'].includes(t.k) && t.fit ? sidesFor(g, s, c, at) : []; if (l.length > 1) for (const x of l) out.push({ k: 'use', h, at, x }); else out.push({ k: 'use', h, at }); } }
  });
  if (q.pp > 0) q.f.forEach((b, at) => { if (b && seenPp(b) < PP_MAX) out.push({ k: 'pp', at }); }); if (canSwitch(g, s)) for (const to of bench(q)) out.push({ k: 'sw', to }); if (f.st === 'frz' && f.pp >= 2) out.push({ k: 'thaw' }); for (const i of [...reOf(f), -1, -2]) if (canPrep(g, s, i)) out.push({ k: 'prep', i });
  atksOf(f).forEach((a, i) => { if (!canAttack(g, s, i)) return; const l = a.x?.out || a.x?.pp ? bench(q) : a.x?.snipe ? bench(o) : []; for (const z of [undefined, 2, 3] as const) if (!z || canHow(g, s, i, z)) { const w = z ? { z } : {}; if (l.length) for (const to of l) out.push({ k: 'atk', i, to, ...w }); else out.push({ k: 'atk', i, ...w }); } if (canZ(g, s, i)) out.push({ k: 'atk', i, z: 1 }); }); for (const x of [1, 0] as const) if (canRoar(g, s, x)) out.push({ k: 'roar', x }); out.push({ k: 'end' }); return out;
}

// ---- a blow
const EXTRA = (x?: Fx) => !!x && !!(x.st ?? x.conf ?? x.flinch ?? x.weaken ?? x.cut);
const SOAK: Record<string, [Ty, 'heal' | 'fire' | 'grow' | 'pp' | 'wall' | '']> = { wellbakedbody: ['Fire', 'wall'], waterabsorb: ['Water', 'heal'], dryskin: ['Water', 'heal'], voltabsorb: ['Electric', 'heal'], eartheater: ['Ground', 'heal'], flashfire: ['Fire', 'fire'], stormdrain: ['Water', 'grow'], lightningrod: ['Electric', 'grow'], motordrive: ['Electric', 'pp'], sapsipper: ['Grass', 'grow'], levitate: ['Ground', ''], desolateland: ['Water', ''], primordialsea: ['Fire', ''] };
const TOUCHES = (b: Body, a: Atk) => !!a.con && !has(b, 'longreach') && !(b.tool === 't:punchingglove' && a.f === 'punch');
/** 막기 and what brings damage down don't count against it */
const cuts = (b: Body, a: Atk) => !!a.x?.pierce || has(b, 'infiltrator') || (!!a.con && has(b, 'unseenfist', 'piercingdrill'));
/** a blow that is 급소 whenever it lands */
const deadly = (b: Body, a: Atk, v: Body | null | undefined) => !!a.d && (!!a.x?.ace || (has(b, 'sharpmelody') && a.f === 'sound')) && (has(b, 'moldbreaker') || !has(v, 'shellarmor', 'battlearmor'));
export interface Blow { n: number; /** how well it works */ m: number; t: Ty; /** an ability that swallows it */ soak?: string; /** the field shuts it out */ fd?: 1 }
/** 선공 in that one's hands (힐링시프트 too) */
const quick = (b: Body, a: Atk) => isQuick(a) || (!!a.x?.drain && has(b, 'triage'));
/** 선공 does nothing to one who stands on 사이코필드 (여왕의위엄 is asked for in `blow`) */
const outrun = (g: Game, b: Body, a: Atk, v: Body) => quick(b, a) && fdIs(g, 'psychic') && grounded(v);
/** how a number came about: [words, what it adds], or ['x', words, times] */
export type Why = [string, number] | ['x', string, number];
/** The number a blow of `s`'s front comes to: `hits` for moves that strike several times, `crit`. */
export function blow(g: Game, s: Side, a: Atk, hits = 3, crit = false, why?: Why[]): Blow {
  const q = g.sd[s], O = other(s), o = g.sd[O], b0 = q.f[0]!, poised = a.d ? turns(g, b0, 'strike') : undefined, b = poised ? { ...b0, fc: poised[2], tn: g.turn } : b0, v = o.f[0], x: Fx = a.x ?? {}, T = g.turn, t = typeOf(b, a), own = typesOf(b), ab = eff(b); if (!a.d || !v) return { n: 0, m: 1, t };
  const vt = typesOf(v), breaks = (ab === 'moldbreaker' || !!x.raw) && v.tool !== 't:abilityshield', va = breaks ? '' : eff(v), full = v.d === 0, phys = a.k === 'p';
  let m = against(t, vt, ab === 'scrappy' && (t === 'Normal' || t === 'Fighting')); const w = SOAK[va]; if (m && w && w[0] === t) return { n: 0, m: 0, t, soak: va }; if (m && ((va === 'soundproof' && a.f === 'sound') || (va === 'bulletproof' && (a.f === 'bullet' || a.f === 'pulse')))) return { n: 0, m: 0, t, soak: va }; if (!m) return { n: 0, m: 0, t }; if (va === 'windrider' && a.f === 'wind') return { n: 0, m: 0, t, soak: va }; if (va === 'queenlymajesty' && quick(b, a)) return { n: 0, m: 0, t, soak: va }; if (outrun(g, b, a, v)) return { n: 0, m: 0, t, fd: 1 };
  let d = 0; const p = (n: number, w: string) => { if (n) { d += n; why?.push([w, n]); } }, times = (k: number, w: string, floor = 0) => { d = tens(Math.max(floor, d) * k); if (k !== 1) why?.push(['x', w, k]); }, self = why ? abilityName(abOf(b)) : '', his = why ? abilityName(abOf(v)) : '', tool = (b2: Body) => cardName(b2.tool!), half = hpOf(b) * 2 <= maxHp(b);
  p(a.d * (x.hits ? hits : 1), x.hits ? `기본 (${hits}번)` : '기본'); if (x.hurt && half) p(x.hurt, 'HP 절반 이하'); if (x.fresh && !b.d) p(x.fresh, 'HP 가득'); if (x.hex && (v.st || v.conf)) p(x.hex, '상대의 상태 이상'); if (x.avenge && b.hit === T - 1) p(x.avenge, '지난 턴에 맞음'); if (x.bare && !b.tool) p(x.bare, '도구 없음'); if (x.stack) p(x.stack * b.pp, `남은 PP ${b.pp}개`); if (x.stself && b.st) p(x.stself, '자신의 상태 이상'); if (x.mad && b.conf) p(x.mad, '자신의 혼란'); if (x.venom && (v.st === 'psn' || v.st === 'tox')) p(x.venom, '상대의 독'); if (x.armed && v.tool) p(x.armed, '상대의 도구'); if (x.turned && b.tn === T) p(x.turned, '이번 턴의 폼체인지'); if (x.giant && (v.gim?.k === 'gmax' || v.gim?.k === 'mega')) p(x.giant, '거인 사냥'); if (x.ahead && !(b.hit && b.hit >= g.turn - 1)) p(x.ahead, '맞기 전에'); if (x.onfd && g.fd) p(x.onfd, FD_KO[g.fd.k][0]); if (x.onwx && g.wx && !calm(g)) p(x.onwx, WX_KO[g.wx.k][0]); if (x.insun && wxIs(g, 'sun')) p(x.insun, WX_KO.sun[0]); if (x.onel && fdIs(g, 'electric')) p(x.onel, FD_KO.electric[0]); if (x.lost) p(x.lost * o.pts, `상대 점수 ${o.pts}점`); if (b.lazy && b.lazy >= T && ab === 'slowstart') p(-40, self); if (x.loot && lootOf(v).length) p(x.loot, '상대의 전리품'); if (x.gang) p(x.gang * bench(q).length, `내 벤치 ${bench(q).length}마리`); if (x.grief && q.lost === T - 1) p(x.grief, '쓰러진 내 포켓몬'); if (x.wallhit) p(wallOf(b), '자신의 경감'); if (x.foe) p(Math.max(0, boostOf(v)), '상대의 강화');
  // the user
  if (b.gim?.k === 'tera' && b.gim.ty === t) p(30, '테라스탈 타입'); else if (own.includes(t) || ab === 'protean' || ab === 'libero' || (ab === 'steelworker' && t === 'Steel')) p(ab === 'adaptability' ? 30 : ab === 'simianmastery' ? 20 : 10, '같은 타입 기술'); else p(-10, '다른 타입 기술'); if (turned(ab, a)) p(10, self);
  if (b.gim?.k === 'mega') p(20, '메가진화'); if (b.gim?.k === 'gmax') p(GMAX_UP, '거다이맥스'); if (b.tool === 't:choiceband') p(30, tool(b)); if (b.tool === 't:lifeorb' || (b.tool === 't:punchingglove' && a.f === 'punch')) p(20, tool(b)); if (awakeOf(g, b) === 0) p(20, self); if ((b.tool === 't:griseousorb' && (t === 'Ghost' || t === 'Dragon')) || (b.tool === 't:rustedsword' && a.f === 'slice')) p(10, tool(b)); { const i = bench(q).find(k => has(q.f[k], 'commander')); if (i) p(10, abilityName(abOf(q.f[i]!))); } if (t === 'Steel' && q.f.some(y => has(y, 'steelyspirit'))) p(20, abilityName('steelyspirit')); if (q.f.some(y => has(y, 'flowergift:1'))) p(20, abilityName('flowergift'));
  if (va !== 'unaware') p(boostOf(b), '강화'); p(q.plus ?? 0, '이번 턴의 카드'); if (b.up && b.up[1] >= T) p(b.up[0], self); if (q.zap && t === 'Electric') p(40, cardName('t:surge')); if (q.burn && t === 'Fire') p(50, cardName('t:blaine')); if (b.fire && t === 'Fire') p(30, self); if (q.dark && t === 'Dark') p(40, cardName('t:karen')); if (q.plain && t === 'Normal') p(40, cardName('t:larry')); if (b.tool === 't:fairyfeather' && t === 'Fairy') p(20, tool(b)); if (t === 'Fairy' && has(b, 'fairyaura')) p(20, self); if (t === 'Fairy' && va === 'fairyaura') p(20, his); if (t === 'Dark' && ab === 'darkaura') p(20, self); if (t === 'Dark' && va === 'darkaura') p(20, his); if (led(q, 'giovanni') && lootOf(b).length) p(30, '비주기'); if (led(q, 'guzma') && own.some(y => y === 'Bug' || y === 'Dark')) p(10, '구즈마');
  let k = PLAIN[ab]?.[0] ?? 0; if (ab === 'forecast' && g.wx && !calm(g)) k += 10; if ((ab === 'overgrow' && t === 'Grass') || (ab === 'blaze' && t === 'Fire') || (ab === 'torrent' && t === 'Water') || (ab === 'swarm' && t === 'Bug')) { if (half) k += 30; }
  if (phys && (ab === 'hugepower' || ab === 'purepower')) k += 20; if (phys && ab === 'hustle') k += 30; if (ab === 'guts' && b.st) k += 40; if (ab === 'technician' && a.c <= 1) k += 20; if (ab === 'sheerforce' && EXTRA(x)) k += 20; if ((ab === 'ironfist' || ab === 'meteorfist') && a.f === 'punch') k += 20; if (ab === 'strongjaw' && a.f === 'bite') k += 20; if (ab === 'megalauncher' && a.f === 'pulse') k += 20; if (ab === 'savagefang' && a.f === 'bite' && !(b.hit && b.hit >= T - 1)) k += 30; if (ab === 'stakeout' && v.on !== undefined && v.on >= T - 1) k += 30; if (ab === 'sharpness' && a.f === 'slice') k += 20; if (ab === 'punkrock' && a.f === 'sound') k += 20;
  if (ab === 'durandal' && a.f === 'slice') k += 10; if (ab === 'stancechange') k += 20; if (ab === 'reckless' && x.me) k += 20; if (ab === 'toughclaws' && TOUCHES(b, a)) k += 10; if (ab === 'solarpower' && !phys && wxIs(g, 'sun')) k += 30; if (ab === 'sandforce' && wxIs(g, 'sand')) k += 20; if (ab === 'corrosion' && (v.st === 'psn' || v.st === 'tox')) k += 20; if (ab === 'supremeoverlord') k += Math.floor(o.pts / 2) * 10; if ((ab === 'transistor' && t === 'Electric') || (ab === 'dragonsmaw' && t === 'Dragon')) k += 20; if (ab === 'steelworker' && t === 'Steel') k += 10; if (ab === 'rockypayload' && t === 'Rock') k += 20; if (ab === 'orichalcumpulse' && phys && wxIs(g, 'sun')) k += 10; if (ab === 'hadronengine' && !phys && fdIs(g, 'electric')) k += 10; if (ab === 'waterbubble' && t === 'Water') k += 20; if ((ab === 'plus' || ab === 'minus') && bench(q).some(i => typesOf(q.f[i]!).includes('Electric'))) k += 20; p(k, self);
  if (wxIs(g, 'sun')) p(t === 'Fire' ? 20 : t === 'Water' ? -20 : 0, WX_KO.sun[0]); if (wxIs(g, 'rain')) p(t === 'Water' ? 20 : t === 'Fire' ? -20 : 0, WX_KO.rain[0]); if (g.fd && grounded(b) && ({ electric: 'Electric', grassy: 'Grass', misty: '', psychic: 'Psychic' } as const)[g.fd.k] === t) p(20, FD_KO[g.fd.k][0]); if (fdIs(g, 'misty') && t === 'Dragon') p(-20, FD_KO.misty[0]);
  if (b.st === 'brn' && ab !== 'guts' && ab !== 'clearbody' && ab !== 'hypercutter') p(-20, '화상'); if (b.weak && b.weak[1] >= T) p(-b.weak[0], '약화'); { const k = phys ? 'tabletsofruin' : 'vesselofruin'; if (ruin(g, k, b, breaks ? O : undefined)) p(-20, abilityName(k)); }
  if (m < 1 && ab === 'tintedlens') { m = 1; why?.push([self, 0]); } times(m, `상성 (${typeKo(t)})`, 10); if (m > 1 && ab === 'neuroforce') p(20, self); if (m > 1 && x.apt) p(x.apt, '효과가 굉장함'); if (crit) times(ab === 'sniper' ? 2 : 1.5, '급소');
  // the one that is struck
  const pierce = cuts(b, a), take = PLAIN[va]?.[1] ?? 0; if (take > 0) p(take, his); { const k = phys ? 'swordofruin' : 'beadsofruin'; if (ruin(g, k, v)) p(20, abilityName(k)); } if (v.open && v.open >= T) p(20, '상대의 빈틈'); if (va === 'fluffy' && t === 'Fire') p(20, his); if (va === 'dryskin' && t === 'Fire') p(20, his);
  if (!pierce) {
    p(-wallOf(v), '상대의 경감'); if (v.guard && v.guard[1] >= T) p(-v.guard[0], cardName('t:xdefense')); if (led(o, 'maxie') && vt.some(y => y === 'Ground' || y === 'Fire')) p(-10, '마적'); if (o.rockw && o.rockw >= T) p(vt.includes('Rock') ? -30 : -10, cardName('t:brock')); if (((phys ? o.sp : o.ss) ?? 0) >= T) p(-20, phys ? '물리 장막' : '특수 장막'); if (!phys && v.tool === 't:assaultvest') p(-20, tool(v)); if (v.tool === 't:everstone' || v.tool === 't:abilityshield' || (v.tool === 't:rustedshield' && phys)) p(-10, tool(v)); if (wxIs(g, 'snow') && vt.includes('Ice')) p(-20, WX_KO.snow[0]);
    let l = take < 0 ? -take : 0; if (va === 'thickfat' && (t === 'Fire' || t === 'Ice')) l += 30; if ((va === 'filter' || va === 'solidrock' || va === 'sustainingpower') && m > 1) l += 20; if (va === 'queenscommand' && full) l += 20; if (va === 'furcoat' && phys) l += 20; if (va === 'icescales' && !phys) l += 20; if (va === 'stancechange' && !(v.hot && v.hot >= T - 1)) l += 40; if (va === 'fluffy' && TOUCHES(b, a)) l += 30; if (va === 'marvelscale' && v.st) l += 30; if (va === 'overcoat') l += 10; if (va === 'snowcloak' && wxIs(g, 'snow')) l += 20; if (va === 'waterbubble' && t === 'Fire') l += 30; if (va === 'punkrock' && a.f === 'sound') l += 20; if (va === 'purifyingsalt' && t === 'Ghost') l += 30; if (!breaks && awakeOf(g, v) === 1) l += 20; p(-l, his); if (va === 'multiscale' && full) times(0.5, his);
  }
  if (x.half) times(0.5, '막기');
  return { n: Math.max(10, d), m, t };
}
/** what a move of the one in front would do now, dice apart (the screen, the computer) */
export const foretell = (g: Game, s: Side, i: number, why?: Why[], z?: How): Blow => { const b = g.sd[s].f[0]!; const a0 = atksOf(b)[i]!, a = (z === 1 ? zOf(b, a0) : howOf(g, s, b, a0, z)) || a0; return blow(g, s, a, has(b, 'skilllink') ? 4 : 3, deadly(b, a, g.sd[other(s)].f[0]), why); };

/** Strike the other's front. Returns the damage dealt, -1 = it missed or didn't work at all. */
function strike(g: Game, s: Side, a: Atk): number {
  poise(g, s, a);
  const q = g.sd[s], O = other(s), o = g.sd[O], b = q.f[0]!, v = o.f[0]!, x: Fx = a.x ?? {}, ab = eff(b), breaks = (ab === 'moldbreaker' || !!x.raw) && v.tool !== 't:abilityshield';
  const plain = blow(g, s, a); if (plain.soak) { say(g, { e: 'ab', s: O, at: 0, a: plain.soak }); const k = plain.soak === 'windrider' ? 'grow' : SOAK[plain.soak]?.[1]; if (k === 'heal') heal(g, O, 0, 30); else if (k === 'fire') v.fire = 1; else if (k === 'wall') v.wall = Math.min(40, (v.wall ?? 0) + 20); else if (k === 'grow') { v.grow = Math.min(60, (v.grow ?? 0) + 20); say(g, { e: 'up', s: O, at: 0, n: 20 }); } else if (k === 'pp') { v.pp = Math.min(PP_MAX, v.pp + 1); say(g, { e: 'pp', s: O, at: 0, n: 1 }); } return -1; }
  if (!plain.m) { say(g, { e: 'no', s: O, at: 0, why: plain.fd ? 'fd' : 'immune' }); return -1; }
  const die = 1 + irnd(g, 20), sure = !!x.sure || (g.grav ?? 0) >= g.turn || ab === 'compoundeyes' || ab === 'keeneye' || ab === 'illuminate' || (ab === 'simianmastery' && typesOf(b).includes(plain.t)) || ab === 'noguard' || has(v, 'noguard'), at = Math.min(20 - (x.crit ? 1 : 0) - (ab === 'superluck' ? 1 : 0) - (b.tool === 't:scopelens' ? 1 : 0) - (ab === 'keenpincer' && a.con ? 4 : 0) - (q.chi ?? 0) - (awakeOf(g, b) === 2 ? 1 : 0), q.dire ? 17 : 20), luck = die >= at && (breaks || !has(v, 'shellarmor', 'battlearmor')), crit = luck || deadly(b, a, v);
  if (die <= (ab === 'hustle' && a.k === 'p' ? 3 : 1) && !sure) { say(g, { e: 'd20', s, v: die, k: 'miss' }); return -1; } if (!breaks && has(v, 'illusion') && !v.used) { v.used = 1; if (dice(g, O, 3, 'illusion')) { say(g, { e: 'ab', s: O, at: 0, a: 'illusion' }); return -1; } } if (!sure && (v.smoke ?? 0) >= g.turn && dice(g, O, 3, 'smoke')) { delete v.smoke; say(g, { e: 'no', s: O, at: 0, why: 'fail' }); return -1; } if (!breaks && !sure && v.conf && has(v, 'tangledfeet') && dice(g, O, 3, 'tangledfeet')) { say(g, { e: 'ab', s: O, at: 0, a: 'tangledfeet' }); return -1; } if (luck) say(g, { e: 'd20', s, v: die, k: 'crit' });
  let hits = 3; if (x.hits) { if (ab === 'skilllink') hits = 4; else { const r = 1 + irnd(g, 6); hits = r <= 2 ? (b.tool === 't:loadeddice' ? 3 : 2) : r <= 4 ? 3 : 4; say(g, { e: 'd6', s, v: r, ok: true, why: `hits${hits}` }); } }
  const w = blow(g, s, a, hits, crit); let d = w.n; if (!breaks && has(v, 'disguise') && !v.used) { v.used = 1; say(g, { e: 'ab', s: O, at: 0, a: 'disguise' }); say(g, { e: 'hit', s: O, at: 0, n: 0, t: w.t, m: w.m }); return 0; }
  if (!breaks && a.k === 'p' && has(v, 'iceface:0')) { const r = turns(g, v, 'block'); if (r) { say(g, { e: 'ab', s: O, at: 0, a: eff(v) }); say(g, { e: 'hit', s: O, at: 0, n: 0, t: w.t, m: w.m }); flip(g, O, 0, r[2]); return 0; } }
  if (d >= hpOf(v) && v.d === 0) { if (!breaks && has(v, 'sturdy')) { d = hpOf(v) - 10; say(g, { e: 'ab', s: O, at: 0, a: 'sturdy' }); } else if (v.tool === 't:focussash') { d = hpOf(v) - 10; o.trash.push(v.tool); delete v.tool; say(g, { e: 'play', s: O, c: 't:focussash', at: 0 }); } }
  d = Math.min(d, 990); const real = Math.min(d, hpOf(v)), over = hpOf(v) * 2 > maxHp(v); v.d += d; v.hit = g.turn; say(g, { e: 'hit', s: O, at: 0, n: d, t: w.t, m: w.m, ...(crit ? { crit: 1 as const } : {}) }); if (ab === 'parentalbond' && hpOf(v) > 0) { v.d += 10; say(g, { e: 'hit', s: O, at: 0, n: 10, t: w.t, m: 1 }); }
  // what being struck sets off
  const va = eff(v), alive = hpOf(v) > 0, told = () => say(g, { e: 'ab', s: O, at: 0, a: va }); if (v.st === 'frz' && w.t === 'Fire' && alive) { delete v.st; delete v.sk; say(g, { e: 'well', s: O, at: 0, k: 'frz' }); }
  if (real > 0 && (w.m > 1 || crit)) cheer(g, s, 1, true); if (real > 0) trial(g, s, 't:ilima', 1, w.t); if (!alive && b.d > 0) trial(g, s, 't:kiawe', 1); if (alive && over && hpOf(v) * 2 <= maxHp(v)) { if (va === 'berserk') { told(); v.grow = Math.min(60, (v.grow ?? 0) + 30); say(g, { e: 'up', s: O, at: 0, n: 30 }); } else if (va === 'emergencyexit') v.run = 1; }
  if (alive) { if (va === 'stamina') v.sta = Math.min(30, (v.sta ?? 0) + 10); if (va === 'weakarmor') v.grow = Math.min(60, (v.grow ?? 0) + 10); if (va === 'justified' && w.t === 'Dark') { told(); v.grow = Math.min(60, (v.grow ?? 0) + 30); } if (va === 'thermalexchange' && w.t === 'Fire') { told(); v.grow = Math.min(60, (v.grow ?? 0) + 20); }
    if (va === 'watercompaction' && w.t === 'Water') { told(); v.wall = Math.min(40, (v.wall ?? 0) + 20); } if (va === 'steamengine' && (w.t === 'Water' || w.t === 'Fire') && v.pp < PP_MAX) { told(); const n = Math.min(2, PP_MAX - v.pp); v.pp += n; say(g, { e: 'pp', s: O, at: 0, n }); } if (va === 'colorchange' && !(typesOf(v).length === 1 && typesOf(v)[0] === w.t)) { told(); v.cty = w.t; } if (va === 'sustainingpower') heal(g, O, 0, 10); if (va === 'sandspit' && !wxIs(g, 'sand')) { told(); setWx(g, 'sand', O); } if (va === 'seedsower' && !fdIs(g, 'grassy')) { told(); setFd(g, 'grassy', O); } if (va === 'electromorphosis' && v.pp < PP_MAX) { told(); v.pp++; say(g, { e: 'pp', s: O, at: 0, n: 1 }); }
    if (ab === 'toxicchain' && mayAil(g, v, 'tox', b) && dice(g, s, 2, 'toxicchain')) ail(g, O, 'tox', b); }
  else { if (v.tool === 't:reapercloth' && b.pp) { const n = Math.min(2, b.pp); b.pp -= n; say(g, { e: 'play', s: O, c: v.tool, at: 0 }); say(g, { e: 'pp', s, at: 0, n: -n }); } if (va === 'innardsout') { told(); hurt(g, s, 0, 60); } if (va === 'parasitism' && mayAil(g, b, 'tox', v)) { told(); ail(g, s, 'tox', v, false); } }
  if (!alive) v.fell = 1; if (alive && ab === 'magician' && v.tool && !x.rob) { say(g, { e: 'ab', s, at: 0, a: ab }); steal(g, s, ['tool', 0], TOUCHES(b, a)); }
  if (va === 'gulpmissile:1' && real > 0 && turns(g, v, 'struck')) { told(); hurt(g, s, 0, 40); if (hpOf(b) > 0) lessen(g, s, 20, g.who === s ? g.turn + 2 : g.turn + 1); } if (alive) { const r = turns(g, v, 'struck'); if (r) flip(g, O, 0, r[2]); }
  if (ab === 'gorgeouswings' && a.k === 's' && (w.t === 'Bug' || w.t === 'Flying') && b.pp < PP_MAX) { say(g, { e: 'ab', s, at: 0, a: ab }); b.pp++; say(g, { e: 'pp', s, at: 0, n: 1 }); }
  if (TOUCHES(b, a) && v.tool === 't:stickybarb' && !b.tool && !has(v, 'stickyhold')) { b.tool = v.tool; if (v.wt !== v.tool) b.wt = v.tool; else delete b.wt; delete v.tool; delete v.wt; say(g, { e: 'play', s: O, c: 't:stickybarb', at: 0, to: s }); } if (TOUCHES(b, a) && b.tool !== 't:protectivepads') { if (v.tool === 't:rockyhelmet') hurt(g, s, 0, 20); if (va === 'roughskin' || va === 'ironbarbs') { told(); hurt(g, s, 0, 20); } if (va === 'gooey' && b.pp) { told(); b.pp--; say(g, { e: 'pp', s, at: 0, n: -1 }); } if (va === 'mummy' && !b.noab && b.tool !== 't:abilityshield') { told(); b.noab = 1; } if (va === 'perishbody' && !b.per) { told(); const own = g.who === s; b.per = g.turn + (own ? 2 : 3); if (alive && !v.per) v.per = g.turn + (own ? 3 : 2); say(g, { e: 'st', s, at: 0, k: 'per' }); } if (va === 'aftermath' && !alive) { told(); hurt(g, s, 0, 40); }
    const k = ({ static: 'par', flamebody: 'brn', poisonpoint: 'psn', effectspore: 'slp', cutecharm: 'conf' } as Record<string, St | 'conf'>)[va]; if (k && hpOf(b) > 0 && mayAil(g, b, k) && dice(g, O, 2, va)) { told(); ail(g, s, k, v, false); } if (ab === 'poisontouch' && alive && mayAil(g, v, 'psn', b) && dice(g, s, 2, 'poisontouch')) ail(g, O, 'psn', b); }
  if (va === 'cursedbody' && b.pp && dice(g, O, 3, 'cursedbody')) { told(); b.pp--; say(g, { e: 'pp', s, at: 0, n: -1 }); }
  if (b.tool === 't:lifeorb') hurt(g, s, 0, 10); if (!alive && hpOf(b) > 0 && ab === 'beastboost:1') { b.wall = Math.min(40, (b.wall ?? 0) + 20); say(g, { e: 'ab', s, at: 0, a: ab }); } if (!alive && hpOf(b) > 0 && ab === 'beastboost:2' && b.pp < PP_MAX) { const n = Math.min(2, PP_MAX - b.pp); b.pp += n; say(g, { e: 'ab', s, at: 0, a: ab }); say(g, { e: 'pp', s, at: 0, n }); } if (!alive && (ab === 'moxie' || ab === 'beastboost') && hpOf(b) > 0) { b.mox = Math.min(40, (b.mox ?? 0) + 20); say(g, { e: 'ab', s, at: 0, a: ab }); } return real;
}
const RE = (b: Body): Re | null => (b.re !== undefined && b.re >= 0 ? atksOf(b)[b.re]!.x!.re! : null);
const spend = (b: Body) => { delete b.re; delete b.res; };
const AIMED = (a: Atk) => a.d > 0 || !!a.x && !!(a.x.st ?? a.x.conf ?? a.x.flinch ?? a.x.weaken ?? a.x.cut ?? a.x.drag ?? a.x.trap ?? a.x.knock ?? a.x.soak ?? a.x.rob ?? a.x.gag);

function attack(g: Game, s: Side, i: number, to?: number, how?: How) {
  const q = g.sd[s], O = other(s), o = g.sd[O], b = q.f[0]!, z = how === 1, a0 = (!z && howOf(g, s, b, atksOf(b)[i]!, how)) || atksOf(b)[i]!; let a = (z && zOf(b, a0)) || a0; const T = g.turn, ab = eff(b), con = ab === 'contrary' ? -1 : 1; let x: Fx = a.x ?? {};
  if (b.st === 'par' && !dice(g, s, 6 - stackOf(b), 'par')) { say(g, { e: 'no', s, at: 0, why: 'fail' }); return; }
  if (b.conf && !x.mad) { const v = 1 + irnd(g, 6); say(g, { e: 'd6', s, v, ok: v > b.conf, why: 'conf' }); if (v <= b.conf) { say(g, { e: 'no', s, at: 0, why: 'fail' }); hurt(g, s, 0, 30); return; } if (v === 6) { delete b.conf; say(g, { e: 'well', s, at: 0, k: 'conf' }); } }
  b.pp -= costOf(g, s, a0); if (b.tool === 't:choiceband') b.lock = nameOf(a0); b.last = nameOf(a0); if (z) { delete q.zc; q.gim = 1; say(g, { e: 'z', s, m: a.m }); } say(g, { e: 'atk', s, m: a.m, ...(how && how > 1 ? { y: how as 2 | 3 } : {}) }); poise(g, s, a); if (ab === 'truant') b.rest = T + 2; let v = o.f[0]!, dealt = 0;
  // moves without damage: turned back, shut out
  let S = O; if (!a.d && AIMED(a)) { if (has(v, 'goodasgold') || (ab === 'prankster' && typesOf(v).includes('Dark')) || (a.f === 'powder' && typesOf(v).includes('Grass')) || (has(v, 'soundproof') && a.f === 'sound')) { say(g, { e: 'no', s: O, at: 0, why: 'immune' }); return; } if (has(v, 'magicbounce')) { say(g, { e: 'ab', s: O, at: 0, a: 'magicbounce' }); S = s; v = b; } }
  if (ab === 'quickdraw' && a.d && v.re !== undefined && !x.quick && dice(g, s, 3, 'quickdraw')) { say(g, { e: 'ab', s, at: 0, a: 'quickdraw' }); x = { ...x, quick: 1 }; a = { ...a, x }; } const re = S === O && AIMED(a) && !x.quick && !quick(b, a) ? RE(v) : null; if (a.d) b.hot = T; let back: 'counter' | 'mirrorcoat' | null = null, bond = false;
  if (re === 'protect' && z && !cuts(b, a)) { say(g, { e: 're', s: O, m: atksOf(v)[v.re!]!.m }); spend(v); v.prot = T; x = { ...x, half: 1 }; a = { ...a, x }; }
  else if (re === 'protect' && !cuts(b, a)) { say(g, { e: 're', s: O, m: atksOf(v)[v.re!]!.m }); spend(v); v.prot = T; say(g, { e: 'no', s: O, at: 0, why: 'block' }); if (a.d) insured(g, s); return; }
  const jump = re === 'suckerpunch' ? atksOf(v)[v.re!]! : null; if (jump && a.d && ab !== 'queenlymajesty' && !outrun(g, v, jump, b)) { const k = jump; say(g, { e: 're', s: O, m: k.m }); spend(v); strike(g, O, { ...k, x: { quick: 1 } }); if (hpOf(b) <= 0) return; }
  if ((re === 'counter' && a.d && a.k === 'p') || (re === 'mirrorcoat' && a.d && a.k === 's')) back = re; if (re === 'destinybond' && a.d) bond = true;
  if (a.d) {
    dealt = strike(g, s, a); if (dealt < 0) { if (x.boom) hurtOut(g, s); else insured(g, s); return; }
    if (hpOf(v) <= 0 && bond) { say(g, { e: 're', s: O, m: atksOf(v)[v.re!]!.m }); spend(v); hurtOut(g, s); } else if (back && dealt > 0 && hpOf(v) > 0) { say(g, { e: 're', s: O, m: atksOf(v)[v.re!]!.m }); spend(v); if (hpOf(b) > 0) { b.d += dealt; if (hpOf(b) <= 0) b.fell = 1; say(g, { e: 'hit', s, at: 0, n: dealt }); } }
    if (ab === 'sheerforce') x = { ...x, st: undefined, conf: undefined, flinch: undefined, weaken: undefined, cut: undefined }; else if ((has(v, 'shielddust') && ab !== 'moldbreaker') || v.tool === 't:covertcloak') x = { ...x, soak: undefined, st: undefined, conf: undefined, flinch: undefined, weaken: undefined, cut: undefined, knock: undefined, trap: undefined, any: undefined, echo: undefined, gape: undefined, bind: undefined, nod: undefined };
  }
  const f = (n: number) => (ab === 'serenegrace' && a.d ? Math.min(6, n * 2) : n), live = () => hpOf(v) > 0;
  if (live()) {
    if (x.st && (mayAil(g, v, x.st[0], b) ? dice(g, s, f(x.st[1]), x.st[0]) : (a.d ? false : (say(g, { e: 'no', s: S, at: 0, why: 'fail' }), false)))) ail(g, S, x.st[0], b); if (x.conf && mayAil(g, v, 'conf') && dice(g, s, f(x.conf), 'conf')) ail(g, S, 'conf', b); if (x.flinch && !has(v, 'innerfocus', 'oblivious') && dice(g, s, f(x.flinch), 'flinch')) { v.flin = T + 1; say(g, { e: 'st', s: S, at: 0, k: 'flinch' }); }
    if (x.weaken) lessen(g, S, x.weaken, T + 1); if (x.any) { const l = x.any.filter(k => mayAil(g, v, k, b)); if (l.length) ail(g, S, l[irnd(g, l.length)]!, b); } if (x.trap && !has(v, 'runaway', 'oblivious', 'stalwart')) v.trap = T + 1; if (x.bind) { if (!has(v, 'runaway', 'oblivious', 'stalwart')) v.trap = T + 3; v.bind = [x.bind, T + 3]; } if (x.gag) { v.gag = T + 1; if (!a.d) shut(v); say(g, { e: 'st', s: S, at: 0, k: 'gag' }); } if (x.echo) v.tor = T + 3; if (x.gape) v.open = T + 2; if (x.nod) { v.nod = T + 1; say(g, { e: 'st', s: S, at: 0, k: 'nod' }); } if (x.soak && !(typesOf(v).length === 1 && typesOf(v)[0] === 'Water') && v.gim?.k !== 'tera') { v.cty = 'Water'; say(g, { e: 'st', s: S, at: 0, k: 'soak' }); } if (x.knock && v.tool && !has(v, 'queenlyradiance')) { g.sd[S].trash.push(v.tool); say(g, { e: 'play', s, c: v.tool, at: 0, to: S }); delete v.tool; } if (x.cut && v.pp) { const n = Math.min(v.pp, x.cut); v.pp -= n; say(g, { e: 'pp', s: S, at: 0, n: -n }); }
  }
  { const safe = (k: number) => has(o.f[k], 'queenlyradiance'); if (x.spread) for (const k of bench(o)) if (!safe(k)) hurt(g, O, k, x.spread); if (x.snipe && to !== undefined && o.f[to] && !safe(to)) hurt(g, O, to, x.snipe); for (const p of o.f) if (p && hpOf(p) <= 0) p.fell = 1; } if (x.rob && S === O) steal(g, s, x.rob, TOUCHES(b, a));
  if (x.drain && dealt > 0) { const n = tens(dealt / 2 + 5); if (has(v, 'liquidooze')) { say(g, { e: 'ab', s: O, at: 0, a: 'liquidooze' }); hurt(g, s, 0, n); } else heal(g, s, 0, n); } if (x.heal) heal(g, s, 0, x.heal); if (x.mend) { let m = 0; q.f.forEach((p, k) => { if (p && p.d > (q.f[m]?.d ?? 0)) m = k; }); heal(g, s, m, x.mend); }
  if (x.cure) q.f.forEach((p, k) => { if (p) { const w = cure(p); if (w) say(g, { e: 'well', s, at: k, k: w }); } }); if (x.draw) draw(g, s, x.draw); if (x.pp && to !== undefined && q.f[to]) { const n = Math.min(x.pp, PP_MAX - q.f[to]!.pp); q.f[to]!.pp += n; if (n) say(g, { e: 'pp', s, at: to, n }); }
  if (hpOf(b) > 0) {
    if (x.copy) become(g, s); if (x.grow) { b.grow = Math.max(-60, Math.min(60, (b.grow ?? 0) + x.grow * con)); say(g, { e: 'up', s, at: 0, n: x.grow * con }); const d = o.f[0]; if (con > 0 && d && has(d, 'dancer')) { say(g, { e: 'ab', s: O, at: 0, a: 'dancer' }); d.grow = Math.min(60, (d.grow ?? 0) + 20); say(g, { e: 'up', s: O, at: 0, n: 20 }); } if (con > 0 && d?.tool === 't:mirrorherb' && hpOf(d) > 0) { o.trash.push(d.tool); delete d.tool; say(g, { e: 'play', s: O, c: 't:mirrorherb', at: 0 }); d.grow = Math.min(60, (d.grow ?? 0) + x.grow); say(g, { e: 'up', s: O, at: 0, n: x.grow }); } } if (x.fade) { b.grow = Math.max(-60, Math.min(60, (b.grow ?? 0) - x.fade * con)); say(g, { e: 'up', s, at: 0, n: -x.fade * con }); if (ab === 'cyclering') b.cyc = [x.fade + 10, T + 2]; } if (x.growon && dice(g, s, f(x.growon), 'grow')) { b.grow = Math.min(60, (b.grow ?? 0) + 20); say(g, { e: 'up', s, at: 0, n: 20 }); } if (x.confme) ail(g, s, 'conf', null, false); if (x.wall) b.wall = Math.min(40, (b.wall ?? 0) + x.wall); if (x.open) { if (con < 0) b.wall = Math.min(40, (b.wall ?? 0) + 20); else b.open = T + 1; }
    if (x.rest) b.rest = T + 2; if (x.me && ab !== 'rockhead') hurt(g, s, 0, x.me); if (q.burn && typeOf(b, a) === 'Fire' && a.d) hurt(g, s, 0, 10);
  }
  if (x.lash) o.sc = [a.t, T + 3]; if (x.slow) o.slow = T + 3; if (x.chi) q.chi = Math.min(3, (q.chi ?? 0) + 1); if (x.grav) g.grav = T + 4; if (x.all) q.f.forEach((_, k) => heal(g, s, k, x.all!)); if (x.reuse) { const l = q.trash.flatMap((c, k) => (trainer(c)?.k === 'tool' ? [k] : [])); if (l.length && q.hand.length < HAND_MAX) { q.hand.push(...q.trash.splice(l[irnd(g, l.length)]!, 1)); say(g, { e: 'draw', s, n: 1 }); } }
  if (x.again) { const l = q.trash.flatMap((c, k) => (trainer(c)?.k === 'item' ? [k] : [])); if (l.length && q.hand.length < HAND_MAX) { q.hand.push(...q.trash.splice(l[irnd(g, l.length)]!, 1)); say(g, { e: 'draw', s, n: 1 }); } }
  if (x.gale) { delete o.sp; delete o.ss; if (g.fd) { delete g.fd; say(g, { e: 'fd', k: '' }); } } if (b.tool === 't:throatspray' && a0.f === 'sound' && hpOf(b) > 0) { q.trash.push(b.tool); delete b.tool; say(g, { e: 'play', s, c: 't:throatspray', at: 0 }); b.grow = Math.min(60, (b.grow ?? 0) + 30); say(g, { e: 'up', s, at: 0, n: 30 }); }
  if (x.screen && x.screen !== 's') q.sp = T + 5; if (x.screen && x.screen !== 'p') q.ss = T + 5; if (x.wx) setWx(g, x.wx, s); if (x.fd) setFd(g, x.fd, s); if (x.nofd && g.fd) { delete g.fd; say(g, { e: 'fd', k: '' }); } if (x.back) { const l = q.trash.flatMap((c, k) => (isPoke(c) && poke(c).g !== 1 ? [k] : [])); if (l.length && q.hand.length < HAND_MAX) { q.hand.push(...q.trash.splice(l[irnd(g, l.length)]!, 1)); say(g, { e: 'draw', s, n: 1 }); } } if (x.rock && !((o.rocks ?? 0) & x.rock)) { o.rocks = (o.rocks ?? 0) | x.rock; say(g, { e: 'rock', s: O, on: true, k: x.rock }); } if ((x.spin || x.gale) && q.rocks) { delete q.rocks; say(g, { e: 'rock', s, on: false }); } if (x.boom) hurtOut(g, s);
  if (x.drag && live() && v.gim?.k !== 'gmax' && !has(v, 'queenlyradiance', 'guarddog', 'stalwart') && S === O) { const l = bench(o).filter(k => hpOf(o.f[k]!) > 0); if (l.length) swap(g, O, l[irnd(g, l.length)]!); }
  if (o.f[0] === v && v.tool === 't:redcard' && a.d && live() && hpOf(b) > 0 && b.gim?.k !== 'gmax' && !has(b, 'queenlyradiance', 'guarddog', 'stalwart')) { const l = bench(q).filter(k => hpOf(q.f[k]!) > 0); if (l.length) { o.trash.push(v.tool); delete v.tool; say(g, { e: 'play', s: O, c: 't:redcard', at: 0 }); swap(g, s, l[irnd(g, l.length)]!); } }
  if (v.run) { delete v.run; const l = bench(o).filter(k => hpOf(o.f[k]!) > 0).sort((c, d) => hpOf(o.f[d]!) - hpOf(o.f[c]!)); if (o.f[0] === v && live() && l.length) { say(g, { e: 'ab', s: O, at: 0, a: 'emergencyexit' }); swap(g, O, l[0]!); } }
  if (x.out && hpOf(b) > 0 && q.f[0] === b) { const l = bench(q).filter(k => hpOf(q.f[k]!) > 0), k = to !== undefined && l.includes(to) ? to : l[0]; if (k !== undefined) swap(g, s, k); }
  if (hpOf(b) > 0) { const at = q.f.indexOf(b), r = at < 0 ? undefined : turns(g, b, 'use', nameOf(a0)); if (r) flip(g, s, at, r[2]); }
}
/** 허탕보험: the blow came to nothing */
function insured(g: Game, s: Side) { const q = g.sd[s], b = q.f[0]; if (b?.tool !== 't:blunderpolicy' || hpOf(b) <= 0) return; q.trash.push(b.tool); delete b.tool; say(g, { e: 'play', s, c: 't:blunderpolicy', at: 0 }); b.grow = Math.min(60, (b.grow ?? 0) + 40); say(g, { e: 'up', s, at: 0, n: 40 }); }
/** its own move, or 길동무, takes it down whatever it has left */
function hurtOut(g: Game, s: Side) { const b = g.sd[s].f[0]; if (!b || hpOf(b) <= 0) return; const n = hpOf(b); b.d = maxHp(b); say(g, { e: 'hit', s, at: 0, n }); }

/** the [두목] leaves */
const dismiss = (g: Game, s: Side) => { const q = g.sd[s], c = q.boss!.c; delete q.boss; q.trash.push(c); say(g, { e: 'boss', s, c, k: 'out' }); };
/** Whoever has no HP left goes; points; is it over? true = somebody must come out first (or it is over). */
function reap(g: Game, pass: 0 | 1 | 2): boolean {
  for (const s of [0, 1] as const) { const q = g.sd[s]; let out = false; q.f.forEach((b, at) => { if (!b || hpOf(b) > 0) return; say(g, { e: 'ko', s, at, c: b.c }); q.f[at] = null; out = true; q.lost = g.turn; if (b.fell) giveBack(g, other(s), b); else { const l = lootOf(b).filter(c => c !== 'pp'); g.sd[other(s)].trash.push(...l); if (worn(b)) delete b.tool; } q.trash.push(b.c, ...(b.fu ? [b.fu] : []), ...(b.tool ? [b.tool] : []), ...(b.tm ? [b.tm] : [])); cheer(g, other(s), g.sd[other(s)].pts < q.pts ? 2 : 1); const n = ptsOf(b); g.sd[other(s)].pts += n; say(g, { e: 'pt', s: other(s), n }); q.more++; draw(g, s, 1); if (cardOf(b).g === 1) trial(g, other(s), 't:grandtrial', 1); if (q.tr?.c === 't:acerola') { if (q.tr.n) q.tr = { ...q.tr, k: g.turn }; else { q.tr = { ...q.tr, k: g.turn }; trial(g, s, 't:acerola', 1); } } for (const k of [0, 1] as const) { const p = g.sd[k].f[0]; if (p && hpOf(p) > 0 && has(p, 'soulheart')) { say(g, { e: 'ab', s: k, at: 0, a: 'soulheart' }); p.grow = Math.min(60, (p.grow ?? 0) + 20); say(g, { e: 'up', s: k, at: 0, n: 20 }); } } }); if (out && q.boss) { if (led(q, 'guzma') && !q.boss.k) { q.boss = { ...q.boss, k: 1 }; say(g, { e: 'boss', s, c: q.boss.c, k: 'stay' }); } else dismiss(g, s); } }
  const lost = ([0, 1] as const).map(s => g.sd[other(s)].pts >= WIN || !g.sd[s].f.some(Boolean)); if (lost[0] || lost[1]) { over(g, lost[0] && lost[1] ? (g.sd[0].pts === g.sd[1].pts ? 2 : g.sd[0].pts > g.sd[1].pts ? 0 : 1) : lost[0] ? 1 : 0); return true; }
  const pro = ([other(g.who), g.who] as Side[]).filter(s => !g.sd[s].f[0]); if (!pro.length) return false; g.ph = 'pro'; g.pro = pro; g.pass = pass; return true;
}
const over = (g: Game, w: number) => { g.ph = 'end'; g.win = w; g.pro = []; say(g, { e: 'end', w }); };
/** PP nobody got goes to the one in front, then along the bench. */
function lay(g: Game, s: Side) { const q = g.sd[s]; for (const at of SPOTS) { const b = q.f[at]; if (!b || !q.pp) continue; const n = Math.min(q.pp, PP_MAX - b.pp - (b.res ?? 0)); if (n > 0) { b.pp += n; q.pp -= n; say(g, { e: 'pp', s, at, n }); } } q.pp = 0; }
/** The end of a turn, for the one in front whose turn it was: food, field and weather, then its state. */
function finishTurn(g: Game) {
  const s = g.who, q = g.sd[s], b = q.f[0]; lay(g, s);
  if (b) {
    const a = eff(b), ty = typesOf(b), told = () => say(g, { e: 'ab', s, at: 0, a }); const nerve = has(g.sd[other(s)].f[0], 'unnerve'); if (b.tool === 't:leftovers' && !nerve) heal(g, s, 0, 10); if (b.tool === 't:blacksludge') { if (ty.includes('Poison')) { if (!nerve) heal(g, s, 0, 20); } else hurt(g, s, 0, 10); } if (b.tool === 't:stickybarb') hurt(g, s, 0, 20); if (a === 'cheekpouch' || a === 'hungerswitch:0' || a === 'powerconstruct:0') heal(g, s, 0, 10); if (a === 'sandhardening' && wxIs(g, 'sand')) heal(g, s, 0, 20); if (a === 'hornofplenty') heal(g, s, 0, fdIs(g, 'grassy') ? 30 : 20); if (fdIs(g, 'grassy') && grounded(b)) heal(g, s, 0, 10); if ((a === 'raindish' && wxIs(g, 'rain')) || (a === 'icebody' && wxIs(g, 'snow'))) heal(g, s, 0, 20); if (a === 'harvest') heal(g, s, 0, wxIs(g, 'sun') ? 20 : 10); if (a === 'solarpower' && wxIs(g, 'sun')) hurt(g, s, 0, 10);
    if (wxIs(g, 'sand') && !ty.some(t => t === 'Rock' || t === 'Ground' || t === 'Steel') && !['sandforce', 'sandrush', 'sandstream', 'sandhardening', 'overcoat', 'forecast', 'sandspit'].includes(a)) hurt(g, s, 0, 10);
    if (hpOf(b) > 0) {
      if (b.st && ((a === 'shedskin' && dice(g, s, 3, 'shedskin')) || (a === 'hydration' && wxIs(g, 'rain')))) { told(); const k = b.st; delete b.st; delete b.sk; say(g, { e: 'well', s, at: 0, k }); }
      if (b.st === 'psn' || b.st === 'tox') { if (a === 'poisonheal') { if (b.d) told(); heal(g, s, 0, 30); } else if (a !== 'magicguard') { const n = stackOf(b); say(g, { e: 'tick', s, at: 0, k: b.st, n }); hurt(g, s, 0, n * 10); if (b.st === 'tox') b.sk = Math.min(ST_MAX.tox, n + 1); } }
      else if (b.st === 'brn') { hurt(g, s, 0, 20); if (hpOf(b) > 0) { if (dice(g, s, 7 - stackOf(b), 'brn')) { delete b.st; delete b.sk; say(g, { e: 'well', s, at: 0, k: 'brn' }); } else b.sk = stackOf(b) - 1; } } if (b.st === 'slp' && has(g.sd[other(s)].f[0], 'baddreams')) { say(g, { e: 'ab', s: other(s), at: 0, a: 'baddreams' }); hurt(g, s, 0, 30); }
    }
    if (q.sc && !ty.includes(q.sc[0])) hurt(g, s, 0, 20); if (b.bind) { if (b.bind[1] >= g.turn) hurt(g, s, 0, b.bind[0]); if (b.bind[1] <= g.turn) delete b.bind; } if (b.nod && g.turn >= b.nod) { delete b.nod; if (hpOf(b) > 0) ail(g, s, 'slp', null, false); } if (b.per && g.turn >= b.per) hurtOut(g, s);
    if (b.gim?.k === 'gmax' && hpOf(b) > 0 && g.turn >= b.gim.till!) shrink(g, s);
  }
  if (led(q, 'lysandre')) { say(g, { e: 'boss', s, c: q.boss!.c, k: 'act' }); hurt(g, s, 0, 10); hurt(g, other(s), 0, 10); const l = bench(q).sort((i, j) => q.f[j]!.d - q.f[i]!.d); if (l.length) heal(g, s, l[0]!, 20); }
  if (q.sc && g.turn >= q.sc[1]) delete q.sc; for (const i of bench(q)) { if (has(q.f[i], 'naturalcure')) heal(g, s, i, 10); if (has(q.f[i], 'healer')) heal(g, s, 0, 10); }
  if (b && hpOf(b) > 0) { const m = b.re !== undefined && b.re >= 0 ? atksOf(b)[b.re]!.m : '', r = (m && turns(g, b, 'prep', m)) || turns(g, b, 'end'); if (r) flip(g, s, 0, r[2]); }
  for (const at of SPOTS) { const p = q.f[at], r = p && hpOf(p) > 0 ? turns(g, p, 'till') : undefined; if (r && g.turn >= (p!.fs ?? 0) + 2 * (Number(r[1]) - 1)) flip(g, s, at, r[2]); }
  settle(g); if (!reap(g, 2)) next(g);
}
function next(g: Game) { if (g.turn >= TURNS) { over(g, g.sd[0].pts === g.sd[1].pts ? 2 : g.sd[0].pts > g.sd[1].pts ? 0 : 1); return; } g.pass = 0; g.who = other(g.who); begin(g); }

function use(g: Game, s: Side, id: string, at?: number, x?: number) {
  const q = g.sd[s], O = other(s), o = g.sd[O], b = at === undefined ? null : q.f[at], T = g.turn, f = q.f[0]; const from = (l: string[], ok: (c: string) => boolean) => { const k = l.flatMap((c, i) => (ok(c) ? [i] : [])); if (k.length && q.hand.length < HAND_MAX) { q.hand.push(...l.splice(k[irnd(g, k.length)]!, 1)); say(g, { e: 'draw', s, n: 1 }); } };
  if (WX_CARD[id]) return setWx(g, WX_CARD[id]!, s); if (FD_CARD[id]) return setFd(g, FD_CARD[id]!, s);
  switch (id.slice(2)) {
    case 'ether': q.pp++; break; case 'potion': heal(g, s, at!, 40); break; case 'hyperpotion': b!.pp--; heal(g, s, at!, 90); break; case 'fullheal': case 'joy': { const w = cure(b!); if (w) say(g, { e: 'well', s, at: at!, k: w }); heal(g, s, at!, id === 't:joy' ? 70 : 20); break; }
    case 'pokeball': from(q.deck, isPoke); mix(g, q.deck); break; case 'greatball': from(q.deck, c => isPoke(c) && poke(c).ty.some(t => typesOf(f!).includes(t))); mix(g, q.deck); break; case 'revive': from(q.trash, c => isPoke(c) && poke(c).g !== 1); break;
    case 'xattack': q.plus = (q.plus ?? 0) + 20; break; case 'xdefense': f!.guard = [(f!.guard && f!.guard[1] > T ? f!.guard[0] : 0) + 20, T + 1]; break; case 'ejectbutton': swap(g, s, at!); break; case 'direhit': q.dire = 1; break; case 'whiteherb': delete f!.weak; delete f!.trap; if ((f!.grow ?? 0) < 0) delete f!.grow; draw(g, s, 1); break;
    case 'oak': draw(g, s, 3); break; case 'brock': q.rockw = T + 1; break; case 'misty': { b!.pp++; say(g, { e: 'pp', s, at: at!, n: 1 }); draw(g, s, 1); break; } case 'surge': q.zap = 1; break; case 'blaine': q.burn = 1; break;
    case 'erika': q.f.forEach((p, k) => { if (p && typesOf(p).includes('Grass')) { const w = cure(p); if (w) say(g, { e: 'well', s, at: k, k: w }); heal(g, s, k, 40); } }); break; case 'koga': if (o.f[0]!.st === 'psn' || o.f[0]!.st === 'tox') hurt(g, O, 0, 50); else ail(g, O, 'psn', null); break;
    case 'sabrina': draw(g, s, Math.min(4, 1 + q.f.filter(p => p && typesOf(p).includes('Psychic')).length)); break; case 'giovanni': swap(g, O, at!); if (f && typesOf(f).includes('Ground')) q.plus = (q.plus ?? 0) + 20; break;
    case 'ironball': { const v = o.f[at!]!; if (v.tool) o.trash.push(v.tool); v.tool = id; break; } case 'itemfinder': { const v = o.f[0]!, r = RE(v); say(g, { e: 'look', s, hand: [...o.hand], re: v.re === undefined ? null : r ? atksOf(v)[v.re]!.m : '' }); shut(v); draw(g, s, 1); break; }
    case 'dawnstone': { const i = q.deck.findIndex(c => evolves(b!, c)), c = q.deck.splice(i, 1)[0]!; mix(g, q.deck); evolve(g, s, at!, c); break; } case 'moonstone': from(q.deck, isPomona); from(q.deck, c => isPoke(c) && !!poke(c).evo); mix(g, q.deck); break;
    case 'figyberry': heal(g, s, 0, 100); ail(g, s, 'conf', null, false); break; case 'linkingcord': { swap(g, s, at!); const old = q.f[at!], v = q.f[0]!; if (old?.pp) { const n = Math.min(old.pp, PP_MAX - v.pp); old.pp -= n; v.pp += n; if (n) { say(g, { e: 'pp', s, at: at!, n: -n }); say(g, { e: 'pp', s, at: 0, n }); } } break; }
    case 'morty': { const v = o.f[0]!, n = Math.min(3, 1 + q.f.filter(p => p && typesOf(p).includes('Ghost')).length, v.pp); if (n) { v.pp -= n; say(g, { e: 'pp', s: O, at: 0, n: -n }); } break; } case 'pryce': { const v = o.f[0]!; if (!has(v, 'runaway', 'oblivious')) v.trap = T + 1; lessen(g, O, typesOf(f!).includes('Ice') ? 40 : 20, T + 1); break; } case 'karen': q.dark = 1; shut(o.f[0]!); break;
    case 'clair': case 'jasmine': { const d = id === 't:clair'; if (d) { f!.grow = Math.min(60, (f!.grow ?? 0) + 20); say(g, { e: 'up', s, at: 0, n: 20 }); } else heal(g, s, 0, 60); f!.wall = Math.min(40, (f!.wall ?? 0) + (d ? 10 : 20)); break; }
    case 'smokeball': swap(g, s, at!); draw(g, s, 1); break; case 'colress': from(q.deck, c => trainer(c)?.k === 'tool'); from(q.deck, c => !!tmOf(c)); mix(g, q.deck); break; case 'archer': from(q.deck, c => trainer(c)?.k === 'boss'); from(q.deck, robs); mix(g, q.deck); break; case 'cassiopeia': if (o.f[0]) giveBack(g, s, o.f[0]); draw(g, s, 1); break;
    case 'redorb': case 'megastone': b!.gim = { k: 'mega' }; say(g, { e: 'gim', s, at: 0, k: 'mega' }); arrive2(g, s); break; case 'dynamaxband': growBig(g, s); break; case 'teraorb': b!.gim = { k: 'tera', ty: atksOf(b!)[x ?? 0]?.t ?? typesOf(b!)[0]! }; say(g, { e: 'gim', s, at: 0, k: 'tera' }); { const r = turns(g, b!, 'tera'); if (r) flip(g, s, 0, r[2]); } break;
    case 'rotomcatalog': case 'ogremask': case 'gracidea': case 'prisonbottle': case 'revealglass': flip(g, s, at!, x!); if (id === 't:gracidea' && !has(o.f[0], 'unnerve')) heal(g, s, at!, 30); draw(g, s, 1); break; case 'dnasplicers': case 'reinsofunity': { const sp = cardOf(b!).fl!.find(r => r[0] === 'fuse' && r[2] === x)![1], c = q.deck.splice(q.deck.findIndex(y => spOf(y) === sp), 1)[0]!; mix(g, q.deck); fuse(g, s, at!, c); break; }
    case 'moonflute': openHole(g); break; case 'beastball': from(q.deck, isUb); mix(g, q.deck); break; case 'lusamine': openHole(g); from(q.deck, isUb); mix(g, q.deck); break; case 'gladion': shutHole(g); draw(g, s, 2); if (o.f[0] && cardOf(o.f[0]).ub) lessen(g, O, 40, T + 1); break;
    case 'zpowerring': { from(q.deck, isTrialCard); mix(g, q.deck); if (q.zc && f) { const n = Math.min(2, PP_MAX - seenPp(f)); if (n > 0) { f.pp += n; say(g, { e: 'pp', s, at: 0, n }); } } break; } case 'hala': draw(g, s, 2); if (q.tr) trial(g, s, q.tr.c, q.tr.c === 't:acerola' && q.tr.n ? 0 : TRIAL[q.tr.c]!.step); if (q.tr?.c === 't:acerola') q.tr = { ...q.tr, k: T }; break;
    case 'dynamaxcandy': f!.gim = { ...f!.gim!, till: f!.gim!.till! + 2 }; draw(g, s, 1); break; case 'maxmushrooms': heal(g, s, at!, b!.gim?.k === 'gmax' ? 100 : 30); break; case 'wishingpiece': from(q.deck, c => c === 't:stadium' || c === 't:dynamaxband'); mix(g, q.deck); cheer(g, s, 1); break;
    case 'leon': draw(g, s, 2); cheer(g, s, 1); break; case 'marnie': draw(g, s, 1); cheer(g, s, q.pts < o.pts ? 2 : 1); break; case 'raihan': from(q.deck, c => trainer(c)?.k === 'wx'); mix(g, q.deck); draw(g, s, 1); if (g.wx) q.plus = (q.plus ?? 0) + 20; break; case 'rose': from(q.deck, c => c === 't:stadium'); from(q.deck, isGm); mix(g, q.deck); break; case 'sonia': from(q.deck, isPoke); from(q.deck, c => { const t = trainer(c); return !!t && t.k !== 'sup'; }); mix(g, q.deck); break;
    case 'piers': { draw(g, s, 1); lessen(g, O, 20, T + 1); const v = o.f[0]; if (v?.gim?.k === 'gmax') { v.gim = { ...v.gim, till: v.gim.till! - 2 }; if (v.gim.till! < T) shrink(g, O); } break; } case 'oleana': { draw(g, s, 1); const v = o.f[0]; if (v) { shut(v); if (v.tool && !has(v, 'queenlyradiance')) { o.trash.push(v.tool); say(g, { e: 'play', s, c: v.tool, at: 0, to: O }); delete v.tool; } } break; }
    case 'craftingkit': from(q.deck, isMat); from(q.deck, isMat); mix(g, q.deck); break; case 'celesticaflute': from(q.deck, isAlp); mix(g, q.deck); q.pp++; break; case 'masteryseed': b!.mst = 1; draw(g, s, 1); break; case 'stickyglob': { const v = o.f[0]!; if (!has(v, 'runaway', 'oblivious', 'stalwart')) v.trap = T + 1; lessen(g, O, 20, T + 1); break; } case 'smokebomb': f!.smoke = T + 1; break;
    case 'adaman': from(q.trash, c => { const t = trainer(c); return (!!t && t.k !== 'sup') || !!tmOf(c); }); draw(g, s, 1); break; case 'irida': swap(g, s, at!); heal(g, s, at!, 50); break; case 'rei': from(q.deck, isPoke); from(q.deck, isMat); from(q.deck, isMat); mix(g, q.deck); break; case 'akari': draw(g, s, 2); q.bold = 1; break; case 'volo': draw(g, s, Math.max(1, Math.min(4, o.hand.length - q.hand.length))); break;
    case 'mela': if (g.wx?.k === 'sun') extend(g, 'wx', 2); else setWx(g, 'sun', s); draw(g, s, 1); break; case 'iono': if (g.fd?.k === 'electric') extend(g, 'fd', 2); else setFd(g, 'electric', s); draw(g, s, 1); break; case 'geeta': draw(g, s, 2); extend(g, 'wx', 1); extend(g, 'fd', 1); break;
    case 'larry': q.plain = 1; heal(g, s, 0, 30); break; case 'katy': q.f.forEach((p, k) => { if (p) heal(g, s, k, typesOf(p).includes('Bug') ? 50 : 20); }); break; case 'ortega': from(q.deck, c => trainer(c)?.k === 'tool'); mix(g, q.deck); if (f && typesOf(f).includes('Fairy')) q.plus = (q.plus ?? 0) + 20; break; case 'hassel': q.plus = (q.plus ?? 0) + 10 + 10 * bench(q).filter(i => typesOf(q.f[i]!).includes('Dragon')).length; break;
    case 'petrel': flip(g, s, at!, x!); b!.keep = T + 1; break; case 'n': from(q.deck, c => sidesOf(c) > 1); from(q.deck, c => { const t = trainer(c); return !!t?.fit && t.k !== 'sup' && c !== 't:everstone'; }); mix(g, q.deck); break;
    case 'cyrus': { const v = o.f[0]!; if (v.as) { shut(v); delete v.as; delete v.lock; say(g, { e: 'form', s: O, at: 0, c: v.c, n: 0 }); } else if (v.fc) { if (v.fu) { (o.hand.length < HAND_MAX ? o.hand : o.trash).push(v.fu); delete v.fu; } flip(g, O, 0, 0); v.keep = T + 1; } lessen(g, O, 20, T + 1); break; }
  }
}
/** a Mega Evolution's own ability that acts on coming out */
function arrive2(g: Game, s: Side) { const q = g.sd[s], was = q.rocks; delete q.rocks; arrive(g, s); if (was) q.rocks = was; }
const body = (g: Game, s: Side, c: string): Body => ({ u: ++g.m, c, d: 0, pp: 0, ...(poke(c).fl?.some(f => f[0] === 'till') ? { fs: g.turn || (g.who === s ? 1 : 2) } : {}) });
/** Is that card the 포모나 form this one becomes? */
export const evolves = (b: Body, c: string) => !!cardOf(b).evo && cardOf(b).evo === spOf(c) && isPoke(c) && hpOf(b) > 0;
/** [진화]: the form is laid over its 미니 (which goes to the used cards): PP, 도구, 기술머신 and damage stay, states go, a card is drawn. In the battle place its ability acts as on coming out. */
function evolve(g: Game, s: Side, at: number, c: string) {
  const q = g.sd[s], b = q.f[at]!; shut(b); q.trash.push(b.c); b.c = c; cure(b); for (const k of ['lock', 'cty', 'noab', 'used', 'rest'] as const) delete b[k]; if (b.tm && !canLearn(c, b.tm)) { q.trash.push(b.tm); delete b.tm; } say(g, { e: 'evo', s, at, c }); draw(g, s, 1); if (!at) arrive2(g, s);
}

/** Do it. false = not allowed (nothing changed). */
export function act(g: Game, s: Side, a: Act): boolean { if (!step(g, s, a)) return false; if (g.ph === 'play') settle(g); return true; }
function step(g: Game, s: Side, a: Act): boolean {
  const q = g.sd[s], hand = (l: unknown): l is number[] => Array.isArray(l) && new Set(l).size === l.length && l.every(h => Number.isInteger(h) && q.hand[h as number] !== undefined);
  if (a.k === 'mull') { if (g.ph !== 'setup' || q.ready || q.mull || !hand(a.h) || !a.h.length) return false; const back = q.hand.filter((_, h) => a.h.includes(h)); q.hand = q.hand.filter((_, h) => !a.h.includes(h)); q.mull = 1; const n = back.length; q.deck.push(...back); mix(g, q.deck); sureOne(g, q, n); return true; }
  if (a.k === 'set') {
    if (g.ph !== 'setup' || q.ready || !hand(a.f) || !a.f.length || a.f.length > SPOTS.length || !a.f.every(h => mayStart(q.hand[h]!))) return false; a.f.forEach((h, i) => { q.f[i] = body(g, s, q.hand[h]!); }); q.hand = q.hand.filter((_, h) => !a.f.includes(h)); q.ready = 1;
    if (g.sd[other(s)].ready) { arrive(g, g.who); arrive(g, other(g.who)); begin(g); } return true;
  }
  if (a.k === 'pro') { if (g.ph !== 'pro' || g.pro[0] !== s || !bench(q).includes(a.to)) return false; g.ph = 'play'; swap(g, s, a.to); g.pro.shift(); if (g.pro.length) { g.ph = 'pro'; return true; } if (g.pass === 2) next(g); else if (g.pass) finishTurn(g); return true; }
  if (g.ph !== 'play' || g.who !== s) return false; const f = q.f[0]!; g.pass = 0;
  switch (a.k) {
    case 'put': { if (a.on !== undefined) { const c = q.hand[a.h], b = q.f[a.on]; if (!c || !b || (!evolves(b, c) && fuses(b, c) === null)) return false; q.hand.splice(a.h, 1); if (fuses(b, c) !== null) fuse(g, s, a.on, c); else evolve(g, s, a.on, c); return true; } const c = q.hand[a.h], at = SPOTS.find(i => i && !q.f[i]); if (!c || !mayPut(g, c, s) || !at) return false; q.hand.splice(a.h, 1); if (isAlp(c)) q.pp -= ALP_PP; q.f[at] = body(g, s, c); say(g, { e: 'put', s, at, c }); return true; }
    case 'pp': { const b = q.f[a.at]; if (!q.pp || !b || b.pp + (b.res ?? 0) >= PP_MAX) return false; b.pp++; q.pp--; say(g, { e: 'pp', s, at: a.at, n: 1 }); return true; }
    case 'use': {
      const c = cardAt(g, s, a.h), lent = a.h < 0; if (!c || isPoke(c)) return false; if (isMat(c)) { if (a.at !== undefined || !mixes(g, s, c).includes(a.x!)) return false; const [m, n] = MIX[a.x!]!; q.hand.splice(a.h, 1); q.trash.push(c, ...q.hand.splice(q.hand.indexOf(m === c ? n : m), 1)); say(g, { e: 'play', s, c }); mix2(g, s, a.x!); reap(g, 0); return true; } const t = trainer(c), tm = tmOf(c); if ((!tm && t!.aim === 'none') !== (a.at === undefined) || !canUse(g, s, c, a.at) || (c === 't:teraorb' && !atksOf(f)[a.x ?? 0]?.d)) return false; const l = !tm && t!.fit && t!.aim === 'own' && t!.k !== 'tool' && t!.k !== 'gim' ? sidesFor(g, s, c, a.at!) : null, side = l ? (a.x === undefined && l.length === 1 ? l[0] : a.x) : a.x; if (l && !l.includes(side!)) return false; if (lent) { const [, , on] = lootAt(g, s).find(y => y[0] === a.h)!, p = q.f[on]!; p.lt = p.lt!.filter((_, i) => i !== -1 - a.h - on * LOOT_MAX); } else q.hand.splice(a.h, 1); const T = t?.aim === 'foe' || t?.aim === 'theirs'; say(g, { e: 'play', s, c, ...(a.at !== undefined ? { at: a.at } : {}), ...(T ? { to: other(s) } : {}) });
      if (tm) { q.f[a.at!]!.tm = c; return true; } if (t!.k === 'trial') { if (q.tr) q.trash.push(q.tr.c); q.tr = { c, n: 0 }; say(g, { e: 'trial', s, c, n: -1 }); return true; } trial(g, s, 't:mallow', 1); if (t!.k === 'tool') { const p = q.f[a.at!]!; p.tool = c; delete p.wt; spy(g, other(s)); return true; } if (t!.k === 'boss') { q.sup = 1; if (q.boss) dismiss(g, s); q.boss = { c }; say(g, { e: 'boss', s, c, k: 'in' }); if (c === 't:bossmaxie') setWx(g, 'sun', s); if (c === 't:bossarchie') setWx(g, 'rain', s); return true; } if (t!.k === 'sup') q.sup = 1; if (t!.k === 'gim') q.gim = 1; if (t!.k === 'std') { g.roar = 0; q.trash.push(c); say(g, { e: 'roar', s, n: 0, k: 'open' }); return true; } if (c !== 't:ironball') (lent ? g.sd[other(s)] : q).trash.push(c); use(g, s, c, a.at, side); if (reap(g, 0)) return true; return true;
    }
    case 'sw': { if (!canSwitch(g, s) || !bench(q).includes(a.to)) return false; f.pp -= switchCost(g, s); q.sw = 1; swap(g, s, a.to); return true; }
    case 'prep': { if (!Number.isInteger(a.i) || !canPrep(g, s, a.i)) return false; f.pp += f.res ?? 0; delete f.re; delete f.res; if (a.i === -2) return true; f.re = a.i; if (a.i >= 0) { f.res = costOf(g, s, atksOf(f)[a.i]!); f.pp -= f.res; } say(g, { e: 'prep', s }); return true; }
    case 'thaw': if (f.st !== 'frz' || f.pp < 2) return false; f.pp -= 2; delete f.st; delete f.sk; say(g, { e: 'pp', s, at: 0, n: -2 }); say(g, { e: 'well', s, at: 0, k: 'frz' }); return true;
    case 'atk': if (!canAttack(g, s, a.i)) return false; if (a.z && (![1, 2, 3].includes(a.z) || !canHow(g, s, a.i, a.z))) return false; q.did = 1; attack(g, s, a.i, a.z === 1 ? undefined : a.to, a.z); settle(g); if (a.z === 2) { reap(g, 0); return true; } if (!reap(g, 1)) finishTurn(g); return true;
    case 'roar': { if ((a.x !== 0 && a.x !== 1) || !canRoar(g, s, a.x)) return false; delete q.cheer; say(g, { e: 'roar', s, n: g.roar ?? 0, k: 'use' }); if (a.x) { q.gim = 1; growBig(g, s); } else draw(g, s, 2); return true; }
    case 'end': finishTurn(g); return true;
  }
  return false;
}
/** A copy to try things on (the computer's thinking) and to show. */
export const copy = (g: Game): Game => ({ ...g, ev: [], mute: 1, pro: [...g.pro], sd: g.sd.map(s => ({ ...s, deck: [...s.deck], hand: [...s.hand], trash: [...s.trash], f: s.f.map(b => (b ? { ...b } : null)) })) as [SideState, SideState] });

/** '' = the deck may be played, else why not */
export function deckProblem(deck: string[]): string {
  if (deck.length !== DECK) return `카드가 ${DECK}장이어야 해요. (지금 ${deck.length}장)`; const n = new Map<string, number>(); let ex = 0, mini = 0, tm = 0, gim = 0, mons = 0, tr = 0, ub = 0;
  for (const c of deck) { if (!isCard(c)) return '없는 카드가 들어 있어요.'; const k = isPoke(c) ? spOf(c) : c; n.set(k, (n.get(k) ?? 0) + 1); if (isPoke(c)) { mons++; if (!mayStart(c)) ub++; if (n.get(k)! > 1) return '같은 포켓몬은 한 장만 넣을 수 있어요.'; if (poke(c).g === 1) ex++; if (poke(c).g === 2) mini++; } else if (n.get(k)! > sameOf(c)) return isTrialCard(c) ? '같은 시련 카드는 1장까지예요.' : `같은 카드는 ${SAME}장까지예요.`; if (isTrialCard(c)) tr++; if (tmOf(c)) tm++; if (trainer(c)?.k === 'gim') gim++; }
  if (!mons) return '포켓몬이 한 장은 있어야 해요.'; if (ex > EX_MAX) return `ex 카드는 ${EX_MAX}장까지예요.`; if (mini > MINI_MAX) return `미니 카드는 ${MINI_MAX}장까지예요.`; if (tm > TM_MAX) return `기술머신은 ${TM_MAX}장까지예요.`; if (gim > GIM_MAX) return '기믹 카드는 한 장만 넣을 수 있어요.'; if (tr > TRIAL_MAX) return `시련 카드는 ${TRIAL_MAX}장까지예요.`; if (ub && ub === mons) return '울트라비스트나 우두머리만으로는 대전을 시작할 수 없어요. 다른 포켓몬도 넣어 주세요.'; if (tr && !deck.some(ownZ)) return '시련 카드는 자기만의 Z기술이 있는 포켓몬과 함께 넣어야 해요.'; if (deck.includes('t:dynamaxband') && !deck.some(isGm)) return '다이맥스밴드는 거다이맥스하는 포켓몬과 함께 넣어야 해요.'; return '';
}
/** how many of that card a deck may hold */
export const sameOf = (id: string) => (isPoke(id) || isTrialCard(id) || trainer(id)?.k === 'gim' ? 1 : SAME);
/** the types of a deck's Pokemon, the most first */
export function typesIn(deck: string[]): Ty[] { const n = new Map<Ty, number>(); for (const c of deck) if (isPoke(c)) poke(c).ty.forEach((t, i) => n.set(t, (n.get(t) ?? 0) + (i ? 0.6 : 1))); return [...n].sort((a, b) => b[1] - a[1]).map(x => x[0]); }
