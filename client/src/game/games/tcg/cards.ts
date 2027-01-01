// 포켓몬 카드 배틀: what the cards are. 549 Pokemon out of src/data/tcgcards.json (made by tools/tcgcards.ts: two or three moves each really learns, its real types, one ability; last stages only, but for the 미니 the 포모나 forms come from), 트레이너스, 기술머신 and three gimmick cards written here. `s` = the set a card came with (none = the first; collect.ts).
// Nobody pays with colours: PP has no type, a MOVE has. No picture, frame or text of the real card game: the game's own sprites in a frame of ours, rules and words of our own.
import data from '../../../data/tcgcards.json';
import { koAbility, koMove, koSpecies, koType } from '../../dex';
import { eul } from '../../battle/josa';

export type Ty = 'Normal' | 'Fire' | 'Water' | 'Electric' | 'Grass' | 'Ice' | 'Fighting' | 'Poison' | 'Ground' | 'Flying' | 'Psychic' | 'Bug' | 'Rock' | 'Ghost' | 'Dragon' | 'Dark' | 'Steel' | 'Fairy';
export const TYPES: Ty[] = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
export const typeKo = (t: Ty) => koType(t);
/** [deep, light] of a type */
export const TYPE_COLOR: Record<Ty, [string, string]> = { Normal: ['#7f7a6c', '#ebe8dd'], Fire: ['#c9502e', '#f8d6bf'], Water: ['#3a7fc0', '#c8e2f5'], Electric: ['#b98a12', '#faecb4'], Grass: ['#4f9a48', '#cfe8c4'], Ice: ['#3f98a8', '#d2f0f3'], Fighting: ['#a8442f', '#f0cfc4'], Poison: ['#8a4a9c', '#e6cfee'], Ground: ['#a07838', '#efdfbd'], Flying: ['#6a7fc4', '#d8dff6'], Psychic: ['#c4486f', '#f9d2df'], Bug: ['#7d8f1d', '#e3e9b6'], Rock: ['#8d7840', '#e8dfbf'], Ghost: ['#5e4d86', '#d7cfe8'], Dragon: ['#5444b8', '#d5cff5'], Dark: ['#4b4252', '#d3cdd8'], Steel: ['#667d8c', '#dce6ec'], Fairy: ['#c0628f', '#f8d9e7'] };

/** 'slp' 잠듦, 'par' 마비, 'frz' 얼음, 'brn' 화상, 'psn' 독, 'tox' 맹독: one at a time. 혼란 and 풀죽음 come on top. */
export type St = 'slp' | 'par' | 'frz' | 'brn' | 'psn' | 'tox';
export type Wx = 'sun' | 'rain' | 'sand' | 'snow';
export type Fd = 'electric' | 'grassy' | 'misty' | 'psychic';
/** a move that waits for the other's turn */
export type Re = 'protect' | 'counter' | 'mirrorcoat' | 'suckerpunch' | 'destinybond';
/** What a move does besides its number. Chances are faces of a six-sided die: 6 = always, 2 = on a 5 or 6. */
export interface Fx {
  st?: [St, number]; conf?: number; flinch?: number;
  hits?: 1; sure?: 1; /** no 대응 기술 is quick enough for it */ quick?: 1; crit?: 1; pierce?: 1;
  heal?: number; drain?: 1; mend?: number; cure?: 1; draw?: number;
  me?: number; boom?: 1; rest?: 1; fade?: number; open?: 1;
  grow?: number; wall?: number; weaken?: number; screen?: 'p' | 's' | 'b';
  out?: 1; drag?: 1; trap?: 1; spread?: number; snipe?: number; cut?: number; pp?: number;
  hex?: number; hurt?: number; avenge?: number; bare?: number; fresh?: number; stack?: number; /** more while it has a state itself */ stself?: number; /** counts how much sturdier it has made itself */ wallhit?: 1; /** counts the damage the other has added to itself */ foe?: 1; /** confuses itself */ confme?: 1; /** on 5 / 6 its damage grows by 20 */ growon?: number;
  knock?: 1; /** more while it is confused itself, and 혼란 doesn't make it fail */ mad?: number; /** more on 독 / 맹독 */ venom?: number; /** more on one with a 도구 */ armed?: number; /** always 급소 */ ace?: 1; /** makes the other a 물 타입 */ soak?: 1; /** more in the turn its form changed (`[폼체인지]`) */ turned?: number; /** 변신: takes the other's look, types, ability and moves */ copy?: 1; wx?: Wx; fd?: Fd; ease?: Wx; /** a Z기술 that a 막기 has taken half of */ half?: 1; /** more on one that is 거다이맥스 or 메가진화 */ giant?: number; /** more while there is a field */ onfd?: number; /** more if it was not hit in the other's last turn */ ahead?: number; /** more while there is a weather, in the sun, on 일렉트릭필드 */ onwx?: number; insun?: number; onel?: number; /** more when it is very effective */ apt?: number; /** takes the field away */ nofd?: 1; /** a Pokemon (no ex) out of the used cards */ back?: 1;
  // 거다이맥스기술: one of these states; heals all of mine; the other's ability is no help; 20 at the end of the other's next two turns (not on its own type); 급소 +1 for the whole match; dearer to change places; a used 도구 back; not the same move twice running; clears 설치, 장막 and 필드; nobody misses; the other is wide open; holds and hurts; it falls asleep a turn later
  any?: St[]; all?: number; /** more for every point the other has */ lost?: number; /** an item out of the used cards */ again?: 1; raw?: 1; lash?: 1; chi?: 1; slow?: 1; reuse?: 1; echo?: 1; gale?: 1; grav?: 1; gape?: 1; bind?: number; nod?: 1; /** lays 스텔스록 (1), 압정뿌리기 (2) or 강철 가시 (4) */ rock?: 1 | 2 | 4; spin?: 1; re?: Re;
  /** [강탈]: PP, the 도구 (so many PP when there is none), an item out of the hand */ rob?: ['pp' | 'tool' | 'hand', number]; /** more on one that holds 전리품 */ loot?: number; /** more for each Pokemon on my bench */ gang?: number; /** more when one of mine fell in the last turn */ grief?: number; /** 도발: no 변화 기술 and no 대응 in its next turn */ gag?: 1;
}
export interface Atk { /** [숙달]: may be used as a 속공 or a 강공 (engine.ts `styled`) */ mst?: 1; m: string; /** the move it is by rights, where `m` is the 거다이맥스기술 it has become */ o?: string; t: Ty; /** PP */ c: number; d: number; /** 물리 / 특수 / 변화 */ k: 'p' | 's' | 'z'; /** touches */ con?: 1; /** what the move is, for abilities: punch bite slice pulse sound bullet wind powder */ f?: string; x?: Fx }
/** 0 = 보통 (2 points), 1 = ex (3), 2 = 미니 (1) */
export type Grade = 0 | 1 | 2;
/** What turns a card: [when, what, the side it turns to] (engine.ts `turns`, `whenKo` below). */
export type Flip = [When, string, number];
export type When = 'strike' | 'use' | 'prep' | 'struck' | 'block' | 'leave' | 'out' | 'end' | 'till' | 'half' | 'over' | 'frz' | 'wx' | 'nowx' | 'fd' | 'nofd' | 'bench' | 'few' | 'tool' | 'notool' | 'item' | 'tera' | 'fuse';
/** One more side of a card (`[폼체인지]`, `[합체]`): its look (a species), types, HP, ability, moves and what turns it on from there. */
export interface Face { l: string; ty: Ty[]; hp: number; ab: string; a: Atk[]; fl?: Flip[] }
export interface PokeCard { id: string; /** the Pokemon it is (one card of a Pokemon a deck) */ sp: string; g: Grade; hp: number; ty: Ty[]; ab: string; a: Atk[]; r: 1 | 2 | 3 | 4; /** the 기술머신 it can be given */ tm: string[]; /** its Mega Evolution: [species, types, ability] */ mega?: [string, Ty[], string]; /** that is its 원시회귀: by the orb, not by a 메가스톤 */ prim?: 1; /** has a Gigantamax look */ gm?: string; /** the 포모나 form it becomes (`[진화]`) */ evo?: string; /** 울트라비스트: out of the hand only while the 울트라홀 is open */ ub?: 1; /** 주인 포켓몬: comes out with its aura and calls a 미니 */ tot?: 1; /** 우두머리: a card of its own beside the ordinary one; costs PP to put down, one point more for the other */ alp?: 1; /** the set it came with */ s?: string; /** the look of its front, when that is not the species' plain one */ l?: string; fl?: Flip[]; /** its other sides, 1, 2, ... (0 = the card itself) */ f?: Face[] }
export const POKE = data as unknown as PokeCard[];
const BY = new Map(POKE.map(c => [c.id, c]));
export const poke = (id: string): PokeCard => BY.get(id)!;
export const isPoke = (id: string) => BY.has(id);
const SIDES = new Map<string, PokeCard>();
/** the card with side `n` up: types, HP, ability, moves, look and what turns it are that side's */
export function sideOf(id: string, n = 0): PokeCard { const c = poke(id); if (!n || !c.f?.[n - 1]) return c; const k = `${id}|${n}`; let x = SIDES.get(k); if (!x) { const { fl: _fl, ...rest } = c; x = { ...rest, ...c.f[n - 1]! }; SIDES.set(k, x); } return x; }
/** how many sides it has */
export const sidesOf = (id: string) => 1 + (BY.get(id)?.f?.length ?? 0);
/** the look (a species) of one side */
export const faceLook = (id: string, n = 0) => { const c = sideOf(id, n); return c.l ?? c.sp; };
export const spOf = (id: string) => BY.get(id)?.sp ?? id;
/** 포모나 forms: a Pokemon of its own beside the original */
export const isPomona = (id: string) => spOf(id).endsWith('pomona');
/** 울트라비스트 */
export const isUb = (id: string) => !!BY.get(id)?.ub;
/** 우두머리 */
export const isAlp = (id: string) => !!BY.get(id)?.alp;
/** PP of the turn it takes to put one down */
export const ALP_PP = 1;
export const GRADE_KO = ['보통', 'ex', '미니'], POINTS = [2, 3, 1];

// ---- 기술머신: one more move for a Pokemon that can really learn it
export interface Tm { id: string; m: string; r: 1 | 2 | 3; a: Atk; s?: string }
const M = (m: string, t: Ty, c: number, d: number, k: Atk['k'], r: Tm['r'], x?: Fx, f?: string, con?: 1): Tm => ({ id: `tm:${m}`, m, r, a: { m, t, c, d, k, ...(con ? { con } : {}), ...(f ? { f } : {}), ...(x ? { x } : {}) } });
export const TMS: Tm[] = [
  M('firepunch', 'Fire', 2, 50, 'p', 1, undefined, 'punch', 1), M('flamethrower', 'Fire', 3, 80, 's', 2, { st: ['brn', 1] }), M('icepunch', 'Ice', 2, 50, 'p', 1, undefined, 'punch', 1), M('icebeam', 'Ice', 3, 80, 's', 2, { st: ['frz', 1] }),
  M('thunderpunch', 'Electric', 2, 50, 'p', 1, undefined, 'punch', 1), M('thunderbolt', 'Electric', 3, 80, 's', 2, { st: ['par', 1] }), M('surf', 'Water', 3, 80, 's', 2, { spread: 10 }), M('energyball', 'Grass', 3, 80, 's', 2),
  M('seedbomb', 'Grass', 2, 50, 'p', 1, undefined, 'bullet'), M('earthquake', 'Ground', 4, 110, 'p', 2, { spread: 10 }), M('rockslide', 'Rock', 2, 50, 'p', 1, { flinch: 2 }), M('stoneedge', 'Rock', 4, 110, 'p', 2, { crit: 1 }),
  M('drainpunch', 'Fighting', 2, 40, 'p', 2, { drain: 1 }, 'punch', 1), M('brickbreak', 'Fighting', 2, 50, 'p', 1, { pierce: 1 }, undefined, 1), M('psychic', 'Psychic', 3, 80, 's', 2), M('shadowball', 'Ghost', 3, 80, 's', 2, undefined, 'bullet'),
  M('uturn', 'Bug', 2, 40, 'p', 2, { out: 1 }, undefined, 1), M('knockoff', 'Dark', 2, 50, 'p', 2, { knock: 1 }, undefined, 1), M('sludgebomb', 'Poison', 3, 80, 's', 1, { st: ['psn', 2] }, 'bullet'), M('ironhead', 'Steel', 3, 80, 'p', 1, { flinch: 2 }, undefined, 1),
  M('dazzlinggleam', 'Fairy', 3, 70, 's', 1, { spread: 10 }), M('dragonclaw', 'Dragon', 3, 80, 'p', 1, undefined, undefined, 1), M('aerialace', 'Flying', 2, 50, 'p', 1, { sure: 1 }, 'slice', 1), M('protect', 'Normal', 2, 0, 'z', 3, { re: 'protect' }),
  ...[M('insightstrike', 'Psychic', 2, 60, 's', 2, { re: 'suckerpunch' }), M('dragonchomp', 'Dragon', 3, 80, 'p', 1, undefined, 'bite', 1), M('kingsword', 'Steel', 2, 50, 'p', 1, { crit: 1 }, 'slice', 1), M('ripoff', 'Steel', 2, 40, 'p', 2, { armed: 30, knock: 1 }, undefined, 1),
    M('psychojump', 'Psychic', 2, 40, 's', 3, { out: 1 }), M('purifybubble', 'Water', 3, 70, 's', 1, { soak: 1 }), M('thunderreverb', 'Electric', 3, 60, 's', 2, { sure: 1, st: ['par', 2], spread: 10 }, 'sound'), M('stealthflying', 'Flying', 2, 40, 'p', 1, { wall: 10 }, undefined, 1)].map(t => ({ ...t, s: 'pomona' })),
  // 폼체인지팩: stronger in the turn the form changed
  ...[M('terablast', 'Normal', 3, 70, 's', 2, { turned: 40 }), M('darkpulse', 'Dark', 3, 70, 's', 2, { turned: 30 }, 'pulse'), M('aurasphere', 'Fighting', 3, 60, 's', 1, { sure: 1, turned: 30 }, 'pulse'), M('dragonpulse', 'Dragon', 3, 70, 's', 2, { turned: 30 }, 'pulse'), M('airslash', 'Flying', 2, 40, 's', 1, { flinch: 2, turned: 30 }, 'slice'), M('playrough', 'Fairy', 3, 70, 'p', 1, { turned: 30 }, undefined, 1)].map(t => ({ ...t, s: 'form' })),
  // 가라르팩: heavy ones fall hard, and what a field or the snow makes stronger
  ...[M('lowkick', 'Fighting', 2, 50, 'p', 2, { giant: 50 }, undefined, 1), M('grassknot', 'Grass', 2, 50, 's', 2, { giant: 50 }), M('risingvoltage', 'Electric', 3, 70, 's', 2, { onfd: 40 }), M('expandingforce', 'Psychic', 3, 70, 's', 2, { onfd: 20, spread: 10 }), M('grassyglide', 'Grass', 2, 40, 'p', 1, { quick: 1, onfd: 20 }, undefined, 1), M('blizzard', 'Ice', 4, 100, 's', 1, { ease: 'snow', spread: 10 }, 'wind')].map(t => ({ ...t, s: 'galar' })),
  // 히스이팩: all of them [숙달]
  ...[M('liquidation', 'Water', 3, 80, 'p', 2, undefined, undefined, 1), M('zenheadbutt', 'Psychic', 3, 70, 'p', 2, { flinch: 2 }, undefined, 1), M('poisonjab', 'Poison', 2, 50, 'p', 1, { st: ['psn', 2] }, undefined, 1), M('xscissor', 'Bug', 3, 80, 'p', 1, undefined, 'slice', 1), M('icywind', 'Ice', 2, 40, 's', 1, { cut: 1 }, 'wind'), M('swift', 'Normal', 2, 50, 's', 1, { sure: 1 })].map(t => ({ ...t, a: { ...t.a, mst: 1 as const }, s: 'hisui' })),
  // 팔데아팩: what the weather and the field carry, and one that clears the field
  ...[M('solarbeam', 'Grass', 4, 110, 's', 2, { ease: 'sun' }), M('weatherball', 'Normal', 2, 40, 's', 1, { onwx: 40 }, 'bullet'), M('terrainpulse', 'Normal', 2, 40, 's', 1, { onfd: 40 }, 'pulse'), M('icespinner', 'Ice', 2, 50, 'p', 2, { nofd: 1 }, undefined, 1), M('heatwave', 'Fire', 3, 70, 's', 2, { spread: 10 }, 'wind'), M('thunder', 'Electric', 4, 110, 's', 1, { ease: 'rain', st: ['par', 2] })].map(t => ({ ...t, s: 'paldea' })),
  // 알로라팩: what a 시련 asks for (healing, states, 약화, other types)
  ...[M('gigadrain', 'Grass', 2, 40, 's', 2, { drain: 1 }), M('leechlife', 'Bug', 3, 70, 'p', 2, { drain: 1 }, undefined, 1), M('willowisp', 'Fire', 1, 0, 'z', 3, { st: ['brn', 5] }), M('snarl', 'Dark', 2, 40, 's', 1, { weaken: 10, spread: 10 }, 'sound'), M('acrobatics', 'Flying', 2, 50, 'p', 1, { bare: 30 }, undefined, 1), M('wildcharge', 'Electric', 3, 100, 'p', 1, { me: 20 }, undefined, 1)].map(t => ({ ...t, s: 'alola' })),
  // 악의 조직팩: taking, paying back
  ...[M('thief', 'Dark', 2, 50, 'p', 2, { rob: ['tool', 1] }, undefined, 1), M('trick', 'Psychic', 1, 0, 'z', 3, { rob: ['hand', 1] }), M('beatup', 'Dark', 2, 30, 'p', 1, { gang: 10 }), M('taunt', 'Dark', 1, 0, 'z', 2, { gag: 1, draw: 1 }), M('lashout', 'Dark', 2, 50, 'p', 1, { loot: 50 }, undefined, 1), M('throatchop', 'Dark', 3, 70, 'p', 1, { gag: 1 }, undefined, 1)].map(t => ({ ...t, s: 'evil' })),
];
const TMB = new Map(TMS.map(t => [t.id, t])); export const tmOf = (id: string) => TMB.get(id);
export const canLearn = (id: string, tm: string) => !!BY.get(id)?.tm.includes(tm.replace('tm:', ''));

// ---- 트레이너스
/** what a card is aimed at: nothing, one of mine (0 = in front, 1-5 = bench), one of my bench, one of the other's bench, any of the other's */
export type Aim = 'none' | 'own' | 'bench' | 'foe' | 'theirs';
export type Kind = 'item' | 'tool' | 'sup' | 'wx' | 'fd' | 'gim' | 'trial' | 'std' | 'mat' | 'boss';
export interface Trainer { id: string; k: Kind; name: string; text: string; r: 1 | 2 | 3 | 4; aim: Aim; /** the item's own icon, or the person's portrait */ pic: string; ty?: Ty; s?: string; /** of use only beside Pokemon with an `evo` */ evo?: 1; /** of use only beside 울트라비스트 */ ub?: 1; /** of use only with a 시련 in the deck */ tri?: 1; /** of use only beside a Pokemon with a Gigantamax look */ gm?: 1; /** of use only with a 스타디움 in the deck */ std?: 1; /** of use only beside 우두머리 */ alp?: 1; /** of use only with 재료 in the deck */ mat?: 1; /** of use only beside a move with [숙달] */ mst?: 1; /** of use only beside [고대활성] or [쿼크차지] */ par?: 1; /** of use only beside what turns a weather / a field on */ sky?: 'wx' | 'fd'; /** of use only beside what steals */ rob?: 1; /** of use only beside a [두목] */ led?: 1; /** of use only to these Pokemon ('*' = any whose card has more than one side) */ fit?: string[] }
const T = (id: string, k: Kind, name: string, r: Trainer['r'], aim: Aim, text: string, pic = id, ty?: Ty): Trainer => ({ id: `t:${id}`, k, name, r, aim, text, pic, ...(ty ? { ty } : {}) });
export const TRAINERS: Trainer[] = [
  T('ether', 'item', 'PP에이드', 1, 'none', '이번 턴에 붙일 PP +1'), T('potion', 'item', '상처약', 1, 'own', '[HP회복]: 40'), T('hyperpotion', 'item', '고급상처약', 2, 'own', '[HP회복]: 90, 대신 그 포켓몬의 PP -1', 'hyper-potion'),
  T('fullheal', 'item', '만병통치제', 1, 'own', '[치료] · [HP회복]: 20', 'full-heal'), T('pokeball', 'item', '몬스터볼', 1, 'none', '[드로우]: 포켓몬 1', 'poke-ball'), T('greatball', 'item', '슈퍼볼', 2, 'none', '[드로우]: 포켓몬 1 (내 배틀 포켓몬과 같은 타입)', 'great-ball'),
  T('revive', 'item', '기력의조각', 2, 'none', '[회수]: 포켓몬 1 (ex 제외)'), T('xattack', 'item', '플러스파워', 1, 'none', '[피해]: +20 (이번 턴)', 'x-attack'), T('xdefense', 'item', '디펜드업', 1, 'none', '[받는 피해]: 배틀 포켓몬 -20 (다음 상대 턴)', 'x-defense'),
  T('ejectbutton', 'item', '탈출버튼', 2, 'bench', '[교대]', 'eject-button'), T('direhit', 'item', '크리티컷', 2, 'none', '[급소]: 17 이상 (이번 턴)', 'dire-hit'), T('whiteherb', 'item', '화이트허브', 1, 'none', '[치료]: 약화, 속박, 낮아진 강화 · [드로우]: 1', 'white-herb'),
  T('leftovers', 'tool', '먹다남은음식', 2, 'own', '[턴 끝] [HP회복]: 10 (배틀 자리)'), T('focussash', 'tool', '기합의띠', 2, 'own', '[버티기] (한 번 쓰고 버림)', 'focus-sash'), T('choiceband', 'tool', '구애머리띠', 3, 'own', '[피해]: +30, 대신 처음 쓴 기술만 쓸 수 있고 [대응] 준비 불가 (벤치로 물러나면 풀림)', 'choice-band'),
  T('rockyhelmet', 'tool', '울퉁불퉁멧', 2, 'own', '[반격]: 20 피해', 'rocky-helmet'), T('scopelens', 'tool', '초점렌즈', 2, 'own', '모든 기술에 [급소]: +1', 'scope-lens'), T('assaultvest', 'tool', '돌격조끼', 2, 'own', '[받는 피해]: 특수 기술 -20', 'assault-vest'),
  T('lumberry', 'tool', '리샘열매', 1, 'own', '상태 이상이나 혼란에 걸리면 바로 [치료] (한 번 쓰고 버림)', 'lum-berry'), T('lifeorb', 'tool', '생명의구슬', 3, 'own', '[피해]: +20, 대신 피해를 주는 기술마다 10 피해를 받음', 'life-orb'),
  T('oak', 'sup', '오박사', 2, 'none', '[드로우]: 3'), T('joy', 'sup', '간호순', 1, 'own', '[HP회복]: 70 · [치료]', 'nurse'), T('brock', 'sup', '웅', 2, 'none', '[받는 피해]: 바위 타입 -30, 다른 포켓몬 -10 (다음 상대 턴)', 'brock', 'Rock'), T('misty', 'sup', '이슬', 2, 'own', '[PP충전]: 물 타입 포켓몬 1 · [드로우]: 1', 'misty', 'Water'),
  T('surge', 'sup', '마티스', 2, 'none', '[피해]: 전기 기술 +40 · [교체 PP]: 전기 타입 0 (이번 턴)', 'surge', 'Electric'), T('erika', 'sup', '민화', 2, 'none', '[HP회복]: 풀 타입 모두 40 · [치료]: 풀 타입 모두', 'erika', 'Grass'), T('koga', 'sup', '독수', 2, 'none', '독이나 맹독인 상대에게 50 피해, 아니면 [독]: 2', 'koga', 'Poison'),
  T('sabrina', 'sup', '초련', 2, 'none', '[드로우]: 1 + 내 에스퍼 타입 수 (4까지)', 'sabrina', 'Psychic'), T('blaine', 'sup', '강연', 2, 'none', '[피해]: 불꽃 기술 +50 (이번 턴), 대신 공격한 포켓몬은 10 피해를 받음', 'blaine', 'Fire'), T('giovanni', 'sup', '비주기', 3, 'foe', '[끌어내기]: 고른 벤치 포켓몬 · [피해]: +20 (배틀 포켓몬이 땅 타입, 이번 턴)', 'giovanni', 'Ground'),
  T('sunnyday', 'wx', '쾌청', 1, 'none', '[날씨]: 쾌청 (불꽃 기술 +20, 물 기술 -20)', 'heat-rock', 'Fire'), T('raindance', 'wx', '비바라기', 1, 'none', '[날씨]: 비 (물 기술 +20, 불꽃 기술 -20)', 'damp-rock', 'Water'), T('sandstorm', 'wx', '모래바람', 1, 'none', '[날씨]: 모래바람 (바위, 땅, 강철 타입이 아니면 턴 끝에 10 피해)', 'smooth-rock', 'Rock'), T('snowscape', 'wx', '설경', 1, 'none', '[날씨]: 설경 (얼음 타입이 받는 피해 -20)', 'icy-rock', 'Ice'),
  T('electricterrain', 'fd', '일렉트릭필드', 1, 'none', '[필드]: 일렉트릭필드 (전기 기술 +20, 잠들지 않음)', 'electric-seed', 'Electric'), T('grassyterrain', 'fd', '그래스필드', 1, 'none', '[필드]: 그래스필드 (풀 기술 +20, 턴 끝에 HP 10 회복)', 'grassy-seed', 'Grass'), T('mistyterrain', 'fd', '미스트필드', 1, 'none', '[필드]: 미스트필드 (드래곤 기술 -20, 상태 이상과 혼란 없음)', 'misty-seed', 'Fairy'), T('psychicterrain', 'fd', '사이코필드', 1, 'none', '[필드]: 사이코필드 (에스퍼 기술 +20, 땅에 있으면 [선공] 무효)', 'psychic-seed', 'Psychic'),
  T('ironball', 'item', '검은철구', 2, 'theirs', '[도구 제거] 뒤 검은철구를 붙임 ([교체 PP]: +1)', 'iron-ball'), T('itemfinder', 'item', '다우징머신', 1, 'none', '상대의 손 보기 · [대응 봉인] · [드로우]: 1', 'dowsing-machine'),
  T('megastone', 'gim', '메가스톤', 4, 'own', '[메가진화]: HP +40, 피해 +20, 타입과 특성이 바뀜, 대신 쓰러지면 상대가 1점 더 얻음', 'charizardite-x'), { ...T('dynamaxband', 'gim', '다이맥스밴드', 4, 'own', '[거다이맥스]: HP +60, 피해 +20, 거다이맥스기술 (내 턴 세 번)', 'dynamax-band'), gm: 1 as const }, T('teraorb', 'gim', '테라스탈오브', 4, 'own', '[테라스탈]: 가진 기술 하나의 타입으로 바뀜, 그 타입 기술 +30 (원래 +10)', 'tera-orb'),
  // 포모나팩
  ...[{ ...T('dawnstone', 'item', '각성의돌', 3, 'own', '[진화]: 덱에 있는 포모나 폼으로', 'dawn-stone'), evo: 1 as const }, { ...T('moonstone', 'item', '달의돌', 2, 'none', '[드로우]: 포모나 폼 1, 포모나 폼으로 진화하는 미니 1', 'moon-stone'), evo: 1 as const },
    T('figyberry', 'item', '무화열매', 1, 'own', '[HP회복]: 100 (배틀 포켓몬), 대신 [혼란]: 2', 'figy-berry'), T('linkingcord', 'item', '연결의끈', 2, 'bench', '[교대] · 물러난 포켓몬의 PP를 모두 나온 포켓몬에게 옮김', 'linking-cord'),
    T('blacksludge', 'tool', '검은오물', 1, 'own', '[턴 끝] [HP회복]: 20 (독 타입), 다른 타입이면 대신 10 피해를 받음', 'black-sludge'), T('reapercloth', 'tool', '영계의천', 2, 'own', '기술에 쓰러지면 공격한 포켓몬의 [PP제거]: 2', 'reaper-cloth'), T('covertcloak', 'tool', '은밀망토', 2, 'own', '[무효]: 상대 기술의 부가 효과', 'covert-cloak'),
    T('loadeddice', 'tool', '속임수주사위', 2, 'own', '[연속] 기술은 적어도 3번', 'loaded-dice'), T('fairyfeather', 'tool', '요정의깃털', 1, 'own', '[피해]: 페어리 기술 +20', 'fairy-feather'),
    T('morty', 'sup', '유빈', 2, 'none', '상대 배틀 포켓몬의 [PP제거]: 1 + 내 고스트 타입 수 (3까지)', 'morty', 'Ghost'), T('pryce', 'sup', '류옹', 2, 'none', '상대 배틀 포켓몬에게 [속박] · [약화]: 2 (내 배틀 포켓몬이 얼음 타입이면 4)', 'pryce', 'Ice'), T('karen', 'sup', '카렌', 3, 'none', '[피해]: 악 기술 +40 (이번 턴) · [대응 봉인]', 'karen', 'Dark'),
    T('clair', 'sup', '이향', 3, 'none', '드래곤 타입 배틀 포켓몬의 [강화]: 2 · [경감]: 1', 'clair', 'Dragon'), T('jasmine', 'sup', '규리', 2, 'none', '강철 타입 배틀 포켓몬의 [HP회복]: 60 · [경감]: 2', 'jasmine', 'Steel')].map(t => ({ ...t, s: 'pomona' })),
  // 폼체인지팩
  ...([[T('rotomcatalog', 'item', '로토무카탈로그', 2, 'own', '[폼체인지]: 로토무를 고른 모습으로 · [드로우]: 1', 'rotom-catalog'), 'rotom'], [T('ogremask', 'item', '오거폰의 가면', 2, 'own', '[폼체인지]: 오거폰을 고른 가면으로 · [드로우]: 1', 'hearthflame-mask'), 'ogerpon'],
    [T('gracidea', 'item', '그라시데아꽃', 1, 'own', '[폼체인지]: 쉐이미 · [HP회복]: 30 · [드로우]: 1'), 'shaymin'], [T('prisonbottle', 'item', '굴레의항아리', 2, 'own', '[폼체인지]: 후파 · [드로우]: 1', 'prison-bottle'), 'hoopa'],
    [T('revealglass', 'item', '비추는거울', 2, 'own', '[폼체인지]: 랜드로스, 볼트로스, 토네로스, 러브로스 · [드로우]: 1', 'reveal-glass'), 'landorus thundurus tornadus enamorus'], [T('griseousorb', 'tool', '백금옥', 2, 'own', '[피해]: 고스트, 드래곤 기술 +10 · [폼체인지]: 기라티나', 'griseous-orb'), 'giratina'],
    [T('rustedsword', 'tool', '녹슨검', 2, 'own', '[피해]: 베기 기술 +10 · [폼체인지]: 자시안', 'rusted-sword'), 'zacian'], [T('rustedshield', 'tool', '녹슨방패', 2, 'own', '[받는 피해]: 물리 기술 -10 · [폼체인지]: 자마젠타', 'rusted-shield'), 'zamazenta'],
    [T('dnasplicers', 'item', '유전자쐐기', 2, 'own', '[합체]: 큐레무 + 덱의 레시라무나 제크로무', 'dna-splicers'), 'kyurem'], [T('reinsofunity', 'item', '유대의고삐', 2, 'own', '[합체]: 버드렉스 + 덱의 블리자포스나 레이스포스', 'reins-of-unity'), 'calyrex'],
    [T('everstone', 'tool', '변함없는돌', 1, 'own', '[받는 피해]: -10 · [무효]: 이 포켓몬의 [폼체인지]'), '*'], [T('n', 'sup', 'N', 2, 'none', '[드로우]: 모습이 여럿인 포켓몬 1, [폼체인지]나 [합체] 카드 1', 'n'), '*'], [T('petrel', 'sup', '람다', 3, 'own', '[폼체인지]: 조건 없이 고른 모습으로 (다음 상대 턴까지 그대로)', 'petrel'), '*'],
    [T('cyrus', 'sup', '태홍', 2, 'none', '상대 배틀 포켓몬을 처음 모습으로 (합체도 풀림) · [약화]: 2', 'cyrus'), '']] as [Trainer, string][]).map(([t, w]) => ({ ...t, ...(w ? { fit: w.split(' ') } : {}), s: 'form' })),
  // 알로라팩
  ...[T('ilima', 'trial', '일리마의 시련', 2, 'none', '[시련]: 서로 다른 타입의 기술로 피해 3번 → Z크리스탈'), T('lana', 'trial', '수련의 시련', 2, 'none', '[시련]: 내 포켓몬의 HP를 모두 100 회복 → Z크리스탈'), T('kiawe', 'trial', '키아웨의 시련', 2, 'none', '[시련]: 피해를 받은 포켓몬의 기술로 상대를 쓰러뜨리기 → Z크리스탈'), T('mallow', 'trial', '마오의 시련', 2, 'none', '[시련]: 트레이너스 4장 쓰기 → Z크리스탈'),
    T('sophocles', 'trial', '마마네의 시련', 2, 'none', '[시련]: 내 포켓몬 하나에 PP 5개 모으기 → Z크리스탈'), T('acerola', 'trial', '아세로라의 시련', 2, 'none', '[시련]: 내 포켓몬이 쓰러진 뒤 상대 턴 1번 버티기 → Z크리스탈'), T('mina', 'trial', '말리화의 시련', 2, 'none', '[시련]: 상대에게 상태 이상, 혼란, 약화 2번 걸기 → Z크리스탈'), T('grandtrial', 'trial', '대시련', 3, 'none', '[시련]: 상대 ex 쓰러뜨리기 → Z크리스탈, [드로우] 2', 'olivia'),
    { ...T('moonflute', 'item', '달의피리', 2, 'none', '[울트라홀]: 열기', 'moon-flute'), ub: 1 as const }, { ...T('beastball', 'item', '비스트볼', 2, 'none', '[드로우]: 울트라비스트 1', 'beast-ball'), ub: 1 as const }, { ...T('zpowerring', 'item', 'Z파워링', 2, 'none', '[드로우]: 시련 1 · [PP충전]: 배틀 포켓몬 2 (Z크리스탈이 있으면)', 'z-power-ring'), tri: 1 as const },
    T('hala', 'sup', '할라', 2, 'none', '[드로우]: 2 · 펼쳐 둔 [시련]을 한 걸음 진행', 'hala'), { ...T('lusamine', 'sup', '루자미네', 3, 'none', '[울트라홀]: 열기 · [드로우]: 울트라비스트 1', 'lusamine'), ub: 1 as const }, T('gladion', 'sup', '글라디오', 2, 'none', '[드로우]: 2 · [울트라홀]: 닫기 · [약화]: 4 (상대 배틀 포켓몬이 울트라비스트면)', 'gladion')].map(t => ({ ...t, s: 'alola' })),
  // 가라르팩
  ...[T('stadium', 'std', '스타디움', 2, 'none', '[함성]: 눈금을 연다 (대전 끝까지, 서로 함께 씀)'), { ...T('dynamaxcandy', 'item', '다이맥스사탕', 2, 'none', '[거다이맥스]: 1턴 늘리기 · [드로우]: 1', 'dynamax-candy'), gm: 1 as const }, T('maxmushrooms', 'item', '다이버섯', 1, 'own', '[HP회복]: 30 (거다이맥스 중이면 100)', 'max-mushrooms'),
    { ...T('wishingpiece', 'item', '소원의덩어리', 2, 'none', '[드로우]: 스타디움이나 다이맥스밴드 1 · [함성]: 1', 'wishing-piece'), std: 1 as const }, T('heavydutyboots', 'tool', '통굽부츠', 1, 'own', '[무효]: 설치의 피해 · [교체 PP]: 0', 'heavy-duty-boots'), T('throatspray', 'tool', '목스프레이', 2, 'own', '소리 기술을 쓰면 [강화]: 3 (한 번 쓰고 버림)', 'throat-spray'), T('blunderpolicy', 'tool', '허탕보험', 2, 'own', '공격이 빗나가거나 막히면 [강화]: 4 (한 번 쓰고 버림)', 'blunder-policy'),
    { ...T('leon', 'sup', '단델', 3, 'none', '[드로우]: 2 · [함성]: 1', 'leon'), std: 1 as const }, T('raihan', 'sup', '금랑', 2, 'none', '[드로우]: 날씨 카드 1, 카드 1 · [피해]: +20 (날씨가 있으면, 이번 턴)', 'raihan'), T('piers', 'sup', '두송', 2, 'none', '[드로우]: 1 · [약화]: 2 · 상대의 [거다이맥스]: 1턴 줄이기', 'piers', 'Dark'), { ...T('marnie', 'sup', '마리', 2, 'none', '[드로우]: 1 · [함성]: 1 (점수가 뒤지면 2)', 'marnie'), std: 1 as const },
    { ...T('rose', 'sup', '로즈', 2, 'none', '[드로우]: 스타디움 1, 거다이맥스하는 포켓몬 1', 'rose'), std: 1 as const }, T('oleana', 'sup', '올리브', 2, 'none', '[드로우]: 1 · [도구 제거] · [대응 봉인]', 'oleana'), T('sonia', 'sup', '소니아', 2, 'none', '[드로우]: 포켓몬 1, 서포터가 아닌 트레이너스 1', 'sonia')].map(t => ({ ...t, s: 'galar' })),
  // 히스이팩
  ...[T('oranberry', 'mat', '오랭열매', 1, 'none', '[조합]: 재료 2장으로 물건 하나 · [드로우]: 2', 'oran-berry'), T('tumblestone', 'mat', '옥돌', 1, 'none', '[조합]: 재료 2장으로 물건 하나 · [드로우]: 2'), { ...T('craftingkit', 'item', '공작키트', 2, 'none', '[드로우]: 재료 2', 'crafting-kit'), mat: 1 as const }, T('masteryseed', 'item', '숙달의씨', 2, 'own', '피해를 주는 모든 기술에 [숙달] (벤치로 물러날 때까지) · [드로우]: 1', 'mastery-seed'),
    { ...T('celesticaflute', 'item', '공신의피리', 2, 'none', '[드로우]: 우두머리 1 · 이번 턴에 붙일 PP +1', 'celestica-flute'), alp: 1 as const }, T('stickyglob', 'item', '끈끈환', 1, 'none', '상대 배틀 포켓몬에게 [속박] · [약화]: 2', 'sticky-glob'), T('smokebomb', 'item', '눈속임환', 2, 'none', '다음 상대 턴에 오는 공격이 빗나감 (주사위 4+)', 'smoke-bomb'),
    { ...T('adamantcrystal', 'tool', '큰금강옥', 2, 'own', '디아루가를 오리진폼으로', 'adamant-crystal'), fit: ['dialga'] }, { ...T('lustrousglobe', 'tool', '큰백옥', 2, 'own', '펄기아를 오리진폼으로', 'lustrous-globe'), fit: ['palkia'] },
    T('adaman', 'sup', '찬석', 3, 'none', '[회수]: 서포터가 아닌 트레이너스 1 · [드로우]: 1', 'adaman'), T('irida', 'sup', '주혜', 2, 'bench', '고른 벤치 포켓몬과 [교대] · 물러난 포켓몬 [HP회복]: 50', 'irida'), { ...T('rei', 'sup', '영빈', 2, 'none', '[드로우]: 포켓몬 1, 재료 2', 'rei'), mat: 1 as const }, { ...T('akari', 'sup', '윤슬', 2, 'none', '[드로우]: 2 · 이번 턴 [강공]에 PP가 더 들지 않음', 'akari'), mst: 1 as const },
    T('volo', 'sup', '월로', 2, 'none', '[드로우]: 손이 상대와 같은 수가 될 때까지 (1~4)', 'volo')].map(t => ({ ...t, s: 'hisui' })),
  // 팔데아팩
  ...[{ ...T('boosterenergy', 'tool', '부스트에너지', 2, 'own', '날씨나 필드가 없어도 [고대활성]이나 [쿼크차지]를 깨움 (배틀 자리, 한 번 쓰고 버림)', 'booster-energy'), par: 1 as const }, { ...T('heatrock', 'tool', '뜨거운바위', 1, 'own', '내가 [날씨]를 켜면 [연장]: 2 (배틀 자리)', 'heat-rock'), sky: 'wx' as const }, { ...T('terrainextender', 'tool', '그라운드코트', 1, 'own', '내가 [필드]를 켜면 [연장]: 2 (배틀 자리)', 'terrain-extender'), sky: 'fd' as const },
    T('clearamulet', 'tool', '클리어참', 1, 'own', '[무효]: 약화', 'clear-amulet'), T('abilityshield', 'tool', '특성가드', 1, 'own', '[받는 피해]: -10 · [무효]: 특성이 사라지거나 무시되는 것', 'ability-shield'), T('mirrorherb', 'tool', '흉내허브', 2, 'own', '상대가 기술로 [강화]하면 자신도 같은 만큼 (한 번 쓰고 버림)', 'mirror-herb'), T('punchingglove', 'tool', '펀치글러브', 1, 'own', '[피해]: 주먹 기술 +20 · 주먹 기술로는 접촉하지 않음', 'punching-glove'),
    T('mela', 'sup', '비파', 2, 'none', '[날씨]: 쾌청 (이미 쾌청이면 [연장]: 2) · [드로우]: 1', 'mela', 'Fire'), T('iono', 'sup', '모야모', 2, 'none', '[필드]: 일렉트릭필드 (이미 켜져 있으면 [연장]: 2) · [드로우]: 1', 'iono', 'Electric'), T('geeta', 'sup', '테사', 3, 'none', '[드로우]: 2 · 켜져 있는 날씨와 필드 [연장]: 1', 'geeta'), T('larry', 'sup', '청목', 2, 'none', '[피해]: 노말 기술 +40 (이번 턴) · [HP회복]: 배틀 포켓몬 30', 'larry', 'Normal'),
    T('katy', 'sup', '단풍', 1, 'none', '[HP회복]: 내 포켓몬 모두 20 (벌레 타입은 50)', 'katy', 'Bug'), T('ortega', 'sup', '오르티가', 2, 'none', '[드로우]: 도구 1 · [피해]: +20 (배틀 포켓몬이 페어리 타입, 이번 턴)', 'ortega', 'Fairy'), T('hassel', 'sup', '팔자크', 2, 'none', '[피해]: +10, 벤치의 드래곤 타입마다 +10 (이번 턴)', 'hassel', 'Dragon')].map(t => ({ ...t, s: 'paldea' })),
  // 악의 조직팩
  ...[{ ...T('bossgiovanni', 'boss', '두목 비주기', 3, 'none', '[두목] [피해]: +30 (전리품을 지닌 내 포켓몬)', 'giovanni'), rob: 1 as const }, T('bossmaxie', 'boss', '두목 마적', 2, 'none', '[두목] [등장] [날씨]: 쾌청 · [받는 피해]: 땅, 불꽃 타입 -10', 'maxie', 'Ground'), T('bossarchie', 'boss', '두목 아강', 2, 'none', '[두목] [등장] [날씨]: 비 · [교체 PP]: 물, 악 타입 0', 'archie', 'Water'),
    T('bossghetsis', 'boss', '두목 게치스', 3, 'none', '[두목] 상대가 도구를 붙이거나 손이 6장을 넘으면 [드로우]: 1 (한 턴에 한 번)', 'ghetsis'), T('bosslysandre', 'boss', '두목 플라드리', 3, 'none', '[두목] [턴 끝] 양쪽 배틀 포켓몬에게 10 피해 · [HP회복]: 내 벤치 20', 'lysandre'), T('bossguzma', 'boss', '두목 구즈마', 2, 'none', '[두목] [피해]: 벌레, 악 타입 +10 · 한 번은 물러나지 않음', 'guzma', 'Bug'),
    T('colress', 'sup', '아크로마', 2, 'none', '[드로우]: 도구 1, 기술머신 1', 'colress'), { ...T('archer', 'sup', '아폴로', 2, 'none', '[드로우]: 두목 1, 강탈하는 카드 1', 'archer'), rob: 1 as const, led: 1 as const }, T('cassiopeia', 'sup', '카시오페아', 2, 'none', '상대 배틀 포켓몬에게서 [탈환] · [드로우]: 1', 'cassiopeia'),
    { ...T('smokeball', 'item', '연막탄', 1, 'bench', '[교대] · [드로우]: 1 (배틀 포켓몬이 전리품을 지녔을 때만)', 'smoke-ball'), rob: 1 as const }, T('redcard', 'tool', '레드카드', 2, 'own', '공격한 포켓몬을 [끌어내기] (한 번 쓰고 버림)', 'red-card'), T('protectivepads', 'tool', '방호패드', 1, 'own', '[무효]: 접촉 기술의 [강탈], 자신의 기술에 대한 [반격]', 'protective-pads'), T('stickybarb', 'tool', '끈적끈적바늘', 1, 'own', '[턴 끝] 20 피해를 받음 · [반격]: 공격한 포켓몬에게 옮겨 붙음', 'sticky-barb'),
    { ...T('redorb', 'gim', '주홍구슬과 쪽빛구슬', 4, 'own', '[원시회귀]: HP +40, 피해 +20, 특성과 타입이 바뀜, 대신 쓰러지면 상대가 1점 더 얻음', 'red-orb'), fit: ['groudon', 'kyogre'] }].map(t => ({ ...t, s: 'evil' })),
];
/** 시련: how far one has to get, how far one step of 할라 goes. What counts as progress is the engine's (`trial`). Met = a Z크리스탈 (it has no type: owner's call, 2026-12-31, Z기술 are for Pokemon with one of their own); two cards instead once one has had it. */
export const TRIAL: Record<string, { goal: number; step: number }> = { 't:ilima': { goal: 3, step: 1 }, 't:lana': { goal: 100, step: 40 }, 't:kiawe': { goal: 1, step: 0 }, 't:mallow': { goal: 4, step: 1 }, 't:sophocles': { goal: 5, step: 0 }, 't:acerola': { goal: 2, step: 1 }, 't:mina': { goal: 2, step: 1 }, 't:grandtrial': { goal: 1, step: 0 } };
export const isTrialCard = (id: string) => id in TRIAL;
/** Pokemon with a Z기술 of their own, as in the games, and nobody else (owner's call): [the move it comes from ('*' = any blow of its type), the Z기술, its type, damage more than the move's, what else]. Whatever set the card is of. */
export const Z_OWN: Record<string, [string, string, Ty, number, Fx]> = {
  decidueye: ['spiritshackle', 'sinisterarrowraid', 'Ghost', 50, { spread: 20 }], incineroar: ['darkestlariat', 'maliciousmoonsault', 'Dark', 50, { weaken: 40 }], primarina: ['sparklingaria', 'oceanicoperetta', 'Water', 50, { mend: 60, cure: 1 }], raichualola: ['thunderbolt', 'stokedsparksurfer', 'Electric', 40, { st: ['par', 6] }], kommoo: ['clangingscales', 'clangoroussoulblaze', 'Dragon', 30, { grow: 30 }],
  mimikyu: ['playrough', 'letssnuggleforever', 'Fairy', 50, { cut: 2 }], lycanroc: ['stoneedge', 'splinteredstormshards', 'Rock', 40, { trap: 1 }], marshadow: ['spectralthief', 'soulstealing7starstrike', 'Ghost', 70, { foe: 1 }], tapukoko: ['*', 'guardianofalola', 'Fairy', 50, { pierce: 1 }], tapulele: ['*', 'guardianofalola', 'Fairy', 50, { pierce: 1 }], tapubulu: ['*', 'guardianofalola', 'Fairy', 50, { pierce: 1 }], tapufini: ['*', 'guardianofalola', 'Fairy', 50, { pierce: 1 }],
  solgaleo: ['sunsteelstrike', 'searingsunrazesmash', 'Steel', 50, { pierce: 1 }], lunala: ['moongeistbeam', 'menacingmoonrazemaelstrom', 'Ghost', 50, { pierce: 1 }], necrozmaduskmane: ['sunsteelstrike', 'searingsunrazesmash', 'Steel', 50, { pierce: 1 }], necrozmadawnwings: ['moongeistbeam', 'menacingmoonrazemaelstrom', 'Ghost', 50, { pierce: 1 }], necrozmaultra: ['photongeyser', 'lightthatburnsthesky', 'Psychic', 60, { pierce: 1 }], mew: ['psychic', 'genesissupernova', 'Psychic', 50, { fd: 'psychic' }],
  pikachu: ['electroball', 'catastropika', 'Electric', 110, {}], eevee: ['helpinghand', 'extremeevoboost', 'Normal', 0, { grow: 60, wall: 40 }], snorlax: ['gigaimpact', 'pulverizingpancake', 'Normal', 30, {}],
};
/** The Z기술 one of these moves becomes in that Pokemon's hands: [entry, the move], or nothing. */
export const zFrom = (look: string, sp: string, l: Atk[]): [(typeof Z_OWN)[string], Atk] | null => { const z = Z_OWN[look] ?? Z_OWN[sp], a = z && l.find(m => z[0] === m.m || (z[0] === '*' && m.t === z[2] && m.d > 0)); return a ? [z!, a] : null; };
/** Has a card (any side of it) a Z기술 of its own? */
export const ownZ = (id: string): boolean => { const c = BY.get(id); return !!c && (!!zFrom(c.l ?? c.sp, c.sp, c.a) || !!c.f?.some(f => zFrom(f.l, c.sp, f.a))); };
/** 거다이맥스: only a Pokemon with a Gigantamax look (`gm`), for three of its own turns: so much more HP, damage; its blows of one type become its own 거다이맥스기술: [the move, its type, what it does instead of the move's own effects, damage more]. */
export const GMAX_HP = 60, GMAX_UP = 20;
export const G_OWN: Record<string, [string, Ty, Fx, number?]> = {
  venusaurgmax: ['gmaxvinelash', 'Grass', { lash: 1 }], charizardgmax: ['gmaxwildfire', 'Fire', { lash: 1 }], blastoisegmax: ['gmaxcannonade', 'Water', { lash: 1 }], coalossalgmax: ['gmaxvolcalith', 'Rock', { lash: 1 }], rillaboomgmax: ['gmaxdrumsolo', 'Grass', { raw: 1 }, 20], cinderacegmax: ['gmaxfireball', 'Fire', { raw: 1 }, 20], inteleongmax: ['gmaxhydrosnipe', 'Water', { raw: 1 }, 20],
  butterfreegmax: ['gmaxbefuddle', 'Bug', { any: ['psn', 'par', 'slp'] }], pikachugmax: ['gmaxvoltcrash', 'Electric', { st: ['par', 6], spread: 10 }], meowthgmax: ['gmaxgoldrush', 'Normal', { conf: 6, draw: 1 }], machampgmax: ['gmaxchistrike', 'Fighting', { chi: 1 }], gengargmax: ['gmaxterror', 'Ghost', { trap: 1 }], kinglergmax: ['gmaxfoamburst', 'Water', { slow: 1 }], laprasgmax: ['gmaxresonance', 'Ice', { screen: 'b' }],
  eeveegmax: ['gmaxcuddle', 'Normal', { conf: 6, weaken: 20 }], snorlaxgmax: ['gmaxreplenish', 'Normal', { reuse: 1 }], garbodorgmax: ['gmaxmalodor', 'Poison', { st: ['psn', 6], spread: 10 }], melmetalgmax: ['gmaxmeltdown', 'Steel', { echo: 1 }], corviknightgmax: ['gmaxwindrage', 'Flying', { gale: 1 }], orbeetlegmax: ['gmaxgravitas', 'Psychic', { grav: 1, weaken: 10 }], drednawgmax: ['gmaxstonesurge', 'Water', { rock: 1 }],
  flapplegmax: ['gmaxtartness', 'Grass', { gape: 1 }], appletungmax: ['gmaxsweetness', 'Grass', { cure: 1, mend: 30 }], sandacondagmax: ['gmaxsandblast', 'Ground', { bind: 10 }], toxtricitygmax: ['gmaxstunshock', 'Electric', { any: ['psn', 'par'], spread: 10 }], centiskorchgmax: ['gmaxcentiferno', 'Fire', { bind: 20 }], hatterenegmax: ['gmaxsmite', 'Fairy', { conf: 6, spread: 10 }], grimmsnarlgmax: ['gmaxsnooze', 'Dark', { nod: 1 }],
  alcremiegmax: ['gmaxfinale', 'Fairy', { all: 20 }], copperajahgmax: ['gmaxsteelsurge', 'Steel', { rock: 4 }], duraludongmax: ['gmaxdepletion', 'Dragon', { cut: 2 }], urshifugmax: ['gmaxoneblow', 'Dark', { pierce: 1 }], urshifurapidstrikegmax: ['gmaxrapidflow', 'Water', { pierce: 1 }],
};
export const isGm = (id: string) => !!BY.get(id)?.gm;
const TR = new Map(TRAINERS.map(t => [t.id, t]));
export const trainer = (id: string): Trainer | undefined => TR.get(id);
export const WX_CARD: Record<string, Wx> = { 't:sunnyday': 'sun', 't:raindance': 'rain', 't:sandstorm': 'sand', 't:snowscape': 'snow' }, FD_CARD: Record<string, Fd> = { 't:electricterrain': 'electric', 't:grassyterrain': 'grassy', 't:mistyterrain': 'misty', 't:psychicterrain': 'psychic' };
export const WX_KO: Record<Wx, [string, string]> = { sun: ['쾌청', '불꽃 기술 +20, 물 기술 -20'], rain: ['비', '물 기술 +20, 불꽃 기술 -20'], sand: ['모래바람', '바위·땅·강철이 아니면 턴 끝에 10 피해'], snow: ['설경', '얼음 타입이 기술로 받는 피해 -20'] };
export const FD_KO: Record<Fd, [string, string]> = { electric: ['일렉트릭필드', '전기 기술 +20, 잠들지 않음'], grassy: ['그래스필드', '풀 기술 +20, 턴 끝에 10 회복'], misty: ['미스트필드', '드래곤 기술 -20, 상태 이상 없음'], psychic: ['사이코필드', '에스퍼 기술 +20, 땅에 있으면 선공 기술 무효'] };
/** States and what builds up count in stacks (owner's call, 2026-12): the number behind the word. What is given when it takes hold, and the most there can be. */
export const ST_START: Record<St | 'conf', number> = { psn: 2, tox: 2, brn: 5, par: 2, slp: 4, frz: 5, conf: 2 }, ST_MAX: Record<St | 'conf', number> = { psn: 6, tox: 6, brn: 5, par: 4, slp: 4, frz: 5, conf: 4 };
/** 강화, 약화, 경감: one stack = 10 damage */
export const stacks = (n: number) => n / 10;
export const ST_KO: Record<St | 'conf' | 'flinch', [string, string]> = {
  psn: ['독', '내 턴이 끝날 때 스택 수 x 10 피해를 받는다.'], tox: ['맹독', '내 턴이 끝날 때 스택 수 x 10 피해를 받고, 스택이 1 는다.'], brn: ['화상', '주는 피해 -20, 내 턴이 끝날 때 20 피해. 그때 주사위가 스택 수 이상이면 낫고, 아니면 스택이 1 준다.'], par: ['마비', '기술을 쓸 때 주사위가 스택 수 이하면 실패한다. PP는 남는다.'],
  slp: ['잠듦', '기술을 쓸 수 없다. 내 턴이 시작될 때 주사위가 스택 수 이상이면 깨고, 아니면 스택이 1 준다.'], frz: ['얼음', '기술을 쓸 수 없다. 내 턴이 시작될 때 주사위가 스택 수 이상이면 녹고, 아니면 스택이 1 준다. PP 2개를 내거나 불꽃 기술에 맞아도 녹는다.'], conf: ['혼란', '공격할 때 주사위가 스택 수 이하면 실패하고 자신이 30 피해를 받는다. 6이면 낫는다.'], flinch: ['풀죽음', '이번 내 턴에는 대응 기술을 준비할 수 없다.'],
};
/** a state and its stacks as the cards write it: 「마비 2」 */
export const ailKo = (k: St | 'conf', n = ST_START[k]) => `${ST_KO[k][0]} ${n}`;
/** (what comes after 「[대응]」; more in the keyword's own words and under a move held down) */
export const RE_KO: Record<Re, string> = { protect: '상대 기술 1번 막기 (다음 턴에는 준비 불가)', counter: '물리 기술로 받은 피해를 돌려줌', mirrorcoat: '특수 기술로 받은 피해를 돌려줌', suckerpunch: '상대가 피해를 주는 기술을 쓰면 먼저 공격', destinybond: '상대 기술에 쓰러지면 상대 배틀 포켓몬도 쓰러짐' };

export const ALL_CARDS: string[] = [...POKE.map(c => c.id), ...TRAINERS.map(t => t.id), ...TMS.map(t => t.id)];
/** Is a card that only suits certain Pokemon of any use beside these? */
export function suits(id: string, beside: string[]): boolean { const t = TR.get(id); if (!t) return true; const sp = new Set(beside.map(spOf)); if ((t.ub && !beside.some(isUb)) || (t.tri && !beside.some(isTrialCard)) || (t.k === 'trial' && !beside.some(ownZ)) || (t.gm && !beside.some(isGm)) || (t.std && !beside.includes('t:stadium')) || (t.alp && !beside.some(isAlp)) || (t.mat && !beside.some(isMat)) || (t.mst && !beside.includes('t:masteryseed') && !beside.some(mastered)) || (t.par && !beside.some(isParadox)) || (t.sky && !beside.some(c => lights(c, t.sky!))) || (t.rob && !t.led && !beside.some(robs)) || (t.rob && t.led && !beside.some(c => robs(c) || TR.get(c)?.k === 'boss'))) return false; if (t.evo && !beside.some(c => { const e = BY.get(c)?.evo; return e && sp.has(e); })) return false; return !t.fit || t.fit.some(f => (f === '*' ? beside.some(c => sidesOf(c) > 1) : sp.has(f))); }
/** Does that card steal (`[강탈]`)? */
export const robs = (id: string): boolean => { const c = BY.get(id); return !!TMB.get(id)?.a.x?.rob || (!!c && (c.ab === 'magician' || c.a.some(a => !!a.x?.rob))); };
/** wakes in the sun or on 일렉트릭필드 */
export const isParadox = (id: string) => /^(protosynthesis|quarkdrive):/.test(BY.get(id)?.ab ?? '');
/** Does that card turn a weather / a field on? */
export const lights = (id: string, w: 'wx' | 'fd'): boolean => { const c = BY.get(id), on = w === 'wx' ? ['drought', 'drizzle', 'sandstream', 'snowwarning', 'sandspit', 'maelstrom', 'orichalcumpulse', 'desolateland', 'primordialsea'] : ['electricsurge', 'grassysurge', 'mistysurge', 'psychicsurge', 'seedsower', 'hadronengine']; return TR.get(id)?.k === w || id === (w === 'wx' ? 't:mela' : 't:iono') || (w === 'wx' && (id === 't:bossmaxie' || id === 't:bossarchie')) || (!!c && (on.includes(c.ab) || c.a.some(a => !!a.x?.[w]))); };
/** 재료 */
export const isMat = (id: string) => TR.get(id)?.k === 'mat';
/** Has a card a move with [숙달]? */
export const mastered = (id: string) => !!TMB.get(id)?.a.mst || !!BY.get(id)?.a.some(a => a.mst) || !!BY.get(id)?.f?.some(f => f.a.some(a => a.mst));
/** What two 재료 make (`[조합]`): the two, the thing, what it does, its picture. Two cards are drawn as well (engine.ts `mix`). */
export const MIX: [string, string, string, string, string][] = [
  ['t:oranberry', 't:oranberry', '한방약', '[HP회복]: 가장 많이 다친 내 포켓몬 70', 'potion'], ['t:oranberry', 't:oranberry', '만병통치제', '[치료]: 내 포켓몬 모두의 상태 이상 · [HP회복]: 배틀 포켓몬 40', 'full-heal'],
  ['t:oranberry', 't:tumblestone', '공격의환약', '[피해]: +30 (이번 턴)', 'x-attack'], ['t:oranberry', 't:tumblestone', '방어의환약', '[받는 피해]: 배틀 포켓몬 -30 (다음 상대 턴)', 'x-defense'],
  ['t:tumblestone', 't:tumblestone', '스텔스록', '[설치]: 스텔스록', 'smooth-rock'], ['t:tumblestone', 't:tumblestone', '팡팡환', '상대 배틀 포켓몬에게 20 피해 · [대응 봉인]', 'smoke-bomb'],
];
export const isCard = (id: string) => BY.has(id) || TR.has(id) || TMB.has(id);
export const cardName = (id: string): string => { const p = BY.get(id); if (p) return (p.alp ? '우두머리 ' : '') + koSpecies(p.sp) + (p.g === 1 ? ' ex' : ''); return TR.get(id)?.name ?? (TMB.has(id) ? `기술머신 ${koMove(TMB.get(id)!.m)}` : koSpecies(id)); };
export const rarityOf = (id: string): 1 | 2 | 3 | 4 => TR.get(id)?.r ?? TMB.get(id)?.r ?? BY.get(id)!.r;
export const RARITY_KO = ['', '보통', '고급', '희귀', '특급'];
export const KIND_KO: Record<Kind | 'tm', string> = { item: '아이템', tool: '지니는 도구', sup: '서포터', wx: '날씨', fd: '필드', gim: '기믹', trial: '시련', std: '스타디움', mat: '재료', boss: '두목', tm: '기술머신' };
export const kindOf = (id: string): Kind | 'tm' | 'poke' => (BY.has(id) ? 'poke' : TMB.has(id) ? 'tm' : TR.get(id)!.k);
/** the set a card came with: '' = the first */
export const setIdOf = (id: string): string => BY.get(id)?.s ?? TR.get(id)?.s ?? TMB.get(id)?.s ?? '';
/** ('' = an ability 미라 has taken away) */
export const moveName = (id: string) => koMove(id), abilityName = (id: string) => (id ? koAbility(id.split(':')[0]!) : '없음');

/** what may lie on a side */
export const ROCK_KO: Record<1 | 2 | 4, string> = { 1: '스텔스록', 2: '압정뿌리기', 4: '강철 가시' };
export const rocksOn = (n = 0): string[] => ([1, 2, 4] as const).filter(k => n & k).map(k => ROCK_KO[k]);
const face = (n: number) => (n >= 6 ? '' : ` (주사위 ${7 - n}${n > 1 ? '+' : ''})`);
/** a state as an effect: 「[마비]: 2」 */
const ail = (k: St | 'conf') => `[${ST_KO[k][0]}]: ${ST_START[k]}`;
/** what sort of blow it is, for the abilities and tools that ask (접촉, 주먹...) */
export const FLAG_KO: Record<string, string> = { punch: '주먹', bite: '물기', slice: '베기', pulse: '파동', sound: '소리', bullet: '구슬', wind: '바람', powder: '가루' };
export const sortOf = (a: Atk): string[] => [a.k === 'p' ? '물리' : a.k === 's' ? '특수' : '변화', ...(a.con ? ['접촉'] : []), ...(a.f ? [FLAG_KO[a.f]!] : [])];
/** 선공: 기습 (a 대응 기술) is one too, as in the games */
export const isQuick = (a: Atk) => !!a.x?.quick || a.x?.re === 'suckerpunch';
/** What a move does besides its number, one effect an entry, each as 「[키워드]: 숫자 (조건)」 (owner's call, 2026-12-31: short; what a keyword means stands in keywords.ts). */
export function fxParts(x?: Fx): string[] {
  const out: string[] = []; if (!x) return out; const k = (on: unknown, w: string) => { if (on) out.push(w); }, up = (n: number | undefined, why: string) => { if (n) out.push(`[피해]: +${n} (${why})`); };
  if (x.re) out.push(`[대응]${x.re === 'suckerpunch' ? ' [선공]' : ''}: ${RE_KO[x.re]}`); k(x.quick, '[선공]'); k(x.hits, '[연속]'); k(x.sure, '[필중]'); k(x.crit, '[급소]: +1'); k(x.ace, '[급소]: 언제나'); k(x.pierce, '[관통]'); k(x.drain, '[흡수]'); k(x.spread, `[광역]: ${x.spread}`); k(x.snipe, `[저격]: ${x.snipe}`);
  up(x.hurt, 'HP 절반 이하'); up(x.fresh, 'HP 가득'); up(x.hex, '상대가 상태 이상'); up(x.avenge, '지난 상대 턴에 피해를 받았으면'); up(x.bare, '지니는 도구가 없으면'); up(x.stself, '자신이 상태 이상'); up(x.mad, '자신이 혼란이면. 혼란이어도 실패하지 않음'); up(x.venom, '상대가 독, 맹독'); up(x.armed, '상대가 도구를 지녔으면'); up(x.onfd, '필드가 있으면'); up(x.ahead, '지난 상대 턴에 맞지 않았으면'); up(x.onwx, '날씨가 있으면'); up(x.insun, WX_KO.sun[0]); up(x.onel, FD_KO.electric[0]); up(x.apt, '효과가 굉장하면'); k(x.lost, `[피해]: 상대 점수 1점마다 +${x.lost}`); k(x.giant, `[거인 사냥]: +${x.giant}`); up(x.loot, '상대가 전리품을 지녔으면'); up(x.grief, '지난 상대 턴에 내 포켓몬이 쓰러졌으면'); k(x.gang, `[피해]: 내 벤치 포켓몬마다 +${x.gang}`); k(x.raw, '[무효]: 상대의 특성'); k(x.wallhit, '[피해]: 자신의 [경감]만큼 늘어남'); k(x.foe, '[피해]: 상대의 [강화]만큼 늘어남'); k(x.stack, `[피해]: 남은 PP 하나마다 +${x.stack}`);
  k(x.grow, `[강화]: ${stacks(x.grow!)}`); k(x.growon, `[강화]: 2${face(x.growon!)}`); k(x.wall, `[경감]: ${stacks(x.wall!)}`); k(x.weaken, `[약화]: ${stacks(x.weaken!)}`); if (x.st) out.push(ail(x.st[0]) + face(x.st[1])); if (x.any) out.push(`${x.any.map(s => `[${ST_KO[s][0]}]`).join(', ')} 중 하나`); k(x.conf, ail('conf') + face(x.conf!)); k(x.flinch, `[풀죽음]${face(x.flinch!)}`);
  k(x.heal, `[HP회복]: ${x.heal}`); k(x.mend, `[HP회복]: 가장 많이 다친 내 포켓몬 ${x.mend}`); k(x.cure, '[치료]: 내 포켓몬 모두의 상태 이상'); k(x.draw, `[드로우]: ${x.draw}`); k(x.pp, `[PP충전]: 벤치 포켓몬 ${x.pp}`); k(x.cut, `[PP제거]: ${x.cut}`); k(x.knock, '[도구 제거]'); if (x.rob) out.push(`[강탈]: ${x.rob[0] === 'pp' ? `PP ${x.rob[1]}` : x.rob[0] === 'tool' ? `도구 (없으면 PP ${x.rob[1]})` : '손의 아이템 1'}`); k(x.gag, `${x.draw ? '[대응 봉인] · ' : ''}다음 상대 턴에 변화 기술과 대응을 못 씀`); up(x.turned, '이번 턴에 폼이 바뀌었으면'); k(x.soak, '[변환]: 상대를 물 타입으로'); k(x.copy, '상대의 모습 · 타입 · 특성 · 기술을 베낌'); k(x.screen, `[장막]: ${x.screen === 'p' ? '물리' : x.screen === 's' ? '특수' : '물리, 특수'} 기술 -20`);
  k(x.trap, '[속박]'); k(x.drag, '[끌어내기]'); k(x.out, '[교대]'); k(x.rock, `[설치]: ${ROCK_KO[x.rock!]}`); k(x.spin, '[설치 제거]'); if (x.wx) out.push(`[날씨]: ${WX_KO[x.wx][0]}`); if (x.fd) out.push(`[필드]: ${FD_KO[x.fd][0]}`); if (x.ease) out.push(`[PP절약]: 1 (${WX_KO[x.ease][0]})`);
  k(x.lash, '상대 턴 끝에 20 피해 (두 번, 같은 타입 제외)'); k(x.bind, `[속박] · 상대 턴 끝에 ${x.bind} 피해 (두 번)`); k(x.nod, '다음 상대 턴이 끝나면 [잠듦]'); k(x.echo, '상대는 같은 기술을 이어서 못 씀 (두 턴)'); k(x.slow, '상대의 [교체 PP]: +1 (두 턴)'); k(x.gape, '상대에게 [빈틈]'); k(x.grav, '모두의 공격에 [필중] (4턴)'); k(x.gale, '[설치 제거] · 상대의 장막과 필드를 없앰'); k(x.chi, '[급소]: +1 (대전 내내)'); k(x.reuse, '[회수]: 도구 1'); k(x.again, '[회수]: 아이템 1'); k(x.back, '[회수]: 포켓몬 1 (ex 제외)'); k(x.nofd, '[필드 제거]'); k(x.all, `[HP회복]: 내 포켓몬 모두 ${x.all}`);
  k(x.me, `[반동]: ${x.me}`); k(x.fade, `[강화]: -${stacks(x.fade!)}`); k(x.open, '[빈틈]'); k(x.rest, '[재충전]'); k(x.boom, '[자폭]'); k(x.confme, `자신에게 ${ail('conf')}`);
  return out;
}
/** what a move does, with its [숙달] */
export const atkText = (a: Atk): string => [a.mst ? '[숙달]' : '', ...fxParts(a.x)].filter(Boolean).join(' · ');
/** the same for a move used as a 속공 (2) or a 강공 (3) */
export const wayText = (a: Atk, z?: number): string => (z === 2 || z === 3 ? [z === 2 ? '[속공]' : '[강공]', fxText(z === 3 ? { ...a.x, open: undefined } : { ...a.x, quick: undefined })].filter(Boolean).join(' · ') : atkText(a));
/** the same as one text */
export const fxText = (x?: Fx): string => fxParts(x).join(' · ');
const HALF = (t: string) => `[피해]: ${t} 기술 +30 (HP 절반 이하)`, NONE = (t: string) => `[무효]: ${t}`, SEEP = (t: string) => `[무효]: ${t} 기술, 맞으면 [HP회복]: 30`, SKINS = (t: string) => `[변환]: 노말 기술 → ${t} 기술, 피해 +10`, SORT = (t: string, n = 20) => `[피해]: ${t} 기술 +${n}`, LESS = (t: string, n: number) => `[받는 피해]: ${t} 기술 -${n}`, BACK = (t: string) => `[반격] ${t} (주사위 5+)`, SWIFT = (w: string) => `[PP절약]: 1 (${w})`, WXON = (w: string) => `[등장] [날씨]: ${w}`, FDON = (w: string) => `[등장] [필드]: ${w}`;
/** What the abilities of the 폼체인지팩's sides do in plain numbers: [피해, 받는 피해, 교체 PP (0 = free, 1 = one more)]. A side of a card has its own (`어군` as one fish, as a school): `<ability>:<n>`. */
export const PLAIN: Record<string, [number, number, (0 | 1)?]> = {
  'stancechange:0': [0, -40], 'stancechange:1': [30, 20], 'zerotohero:0': [-20, 0, 0], 'zerotohero:1': [10, 0, 1], 'powerconstruct:1': [0, -10, 1], 'powerconstruct:2': [0, 0, 0], 'zenmode:0': [10, 0], 'zenmode:1': [0, -30], 'zenmode:2': [10, 0], 'zenmode:3': [20, 20], 'shieldsdown:0': [0, -20], 'shieldsdown:1': [20, 20, 0],
  'schooling:0': [0, 0, 0], 'schooling:1': [20, 10, 1], 'iceface:1': [20, 20], 'hungerswitch:1': [20, 10], 'flowergift:0': [0, -10], 'unaware:1': [40, -10], 'gulpmissile:0': [0, -10], 'rattled:0': [0, -20],
};
const plain = (id: string, more = '') => { const [up, take, sw] = PLAIN[id] ?? [0, 0]; return [up ? `[피해]: ${up > 0 ? '+' : ''}${up}` : '', take ? `[받는 피해]: ${take > 0 ? '+' : ''}${take}` : '', sw === undefined ? '' : `[교체 PP]: ${sw ? '+1' : '0'}`, more].filter(Boolean).join(' · '); };
/** An ability works while its Pokemon is in the battle place, unless its words say otherwise. */
export const ABILITIES: Record<string, string> = {
  overgrow: HALF('풀'), blaze: HALF('불꽃'), torrent: HALF('물'), swarm: HALF('벌레'), hugepower: SORT('물리'), purepower: SORT('물리'), guts: '[피해]: +40 (상태 이상) · [무효]: 화상의 피해 감소', technician: '[피해]: PP 1개짜리 기술 +20', adaptability: '[피해]: 같은 타입 기술 +30 (원래 +10)',
  sheerforce: '[피해]: 부가 효과가 있는 기술 +20, 대신 부가 효과가 없어짐', ironfist: SORT('주먹'), meteorfist: SORT('주먹'), strongjaw: SORT('물기'), megalauncher: SORT('파동'), sharpness: SORT('베기'), punkrock: `${SORT('소리')} · ${LESS('소리', 20)}`, reckless: '[피해]: 반동이 있는 기술 +20', rockhead: NONE('자신의 기술 반동'),
  toughclaws: SORT('접촉', 10), tintedlens: NONE('효과가 별로일 때의 피해 감소'), scrappy: '노말, 격투 기술이 고스트 타입에게도 통함 · [무효]: 특성 「위협」', pixilate: SKINS('페어리'), refrigerate: SKINS('얼음'), aerilate: SKINS('비행'), dragonize: SKINS('드래곤'), infiltrator: '모든 기술에 [관통]', piercingdrill: '접촉 기술에 [관통]',
  unseenfist: '접촉 기술에 [관통]', moldbreaker: NONE('상대의 특성 (공격할 때)'), keeneye: '모든 기술에 [필중]', compoundeyes: '모든 기술에 [필중]', noguard: '나와 상대의 모든 기술에 [필중]', superluck: '모든 기술에 [급소]: +1', sniper: '[급소] 피해가 2배 (원래 1.5배)', moxie: '[처치] [강화]: 2 (두 번까지)', beastboost: '[처치] [강화]: 2 (두 번까지)', 'beastboost:1': '[처치] [경감]: 2 (두 번까지)', 'beastboost:2': '[처치] [PP충전]: 자신에게 2',
  supremeoverlord: '[피해]: +10 (상대 점수 2점마다)', skilllink: '[연속] 기술은 언제나 4번', serenegrace: '공격에 딸린 효과가 나올 주사위 눈이 두 배', protean: '모든 기술이 같은 타입 기술', libero: '모든 기술이 같은 타입 기술', contrary: '자신의 기술로 얻는 [강화]가 거꾸로 · [빈틈] 대신 [경감]: 2', parentalbond: '피해를 주는 기술을 쓰면 10 피해 한 번 더', solarpower: '[피해]: 특수 기술 +30, 대신 [턴 끝] 10 피해를 받음 (쾌청)', sandforce: '[피해]: +20 (모래바람) · [무효]: 모래바람의 피해',
  chlorophyll: SWIFT('쾌청'), swiftswim: SWIFT('비'), sandrush: `${SWIFT('모래바람')} · [무효]: 모래바람의 피해`, slushrush: SWIFT('설경'), speedboost: '[교체 PP]: 0', runaway: '[교체 PP]: 0 · [무효]: 속박', prankster: '[PP절약]: 변화 기술 1 (0개도 됨), 대신 변화 기술이 악 타입에게 안 통함', truant: '모든 기술에 [재충전]', drought: WXON('쾌청'),
  drizzle: WXON('비'), sandstream: `${WXON('모래바람')} · [무효]: 모래바람의 피해`, snowwarning: WXON('설경'), electricsurge: FDON('일렉트릭필드'), grassysurge: FDON('그래스필드'), mistysurge: FDON('미스트필드'), psychicsurge: FDON('사이코필드'), intimidate: '[등장] [약화]: 2', download: '[등장] [피해]: +20 (이번 턴)',
  frisk: '[등장] [대응 봉인]', pickup: '[등장] [드로우]: 1', regenerator: '[물러남] [HP회복]: 30', naturalcure: '[물러남] [HP회복]: 20 · [턴 끝] [HP회복]: 10 (벤치)', static: BACK(ail('par')), flamebody: BACK(ail('brn')), poisonpoint: BACK(ail('psn')), effectspore: BACK(ail('slp')), cutecharm: BACK(ail('conf')),
  poisontouch: `접촉 기술로 피해를 주면 ${ail('psn')} (주사위 5+)`, roughskin: '[반격]: 20 피해', ironbarbs: '[반격]: 20 피해', gooey: '[반격] [PP제거]: 1', aftermath: '접촉 기술에 쓰러지면 [반격]: 40 피해', cursedbody: '[피격] [PP제거]: 1 (주사위 4+)', stamina: '[피격] [경감]: 1 (세 번까지)', weakarmor: '[피격] [강화]: 1', justified: '[피격] [강화]: 3 (악 기술)',
  sturdy: '[버티기]', multiscale: '[받는 피해]: 절반 (HP 가득)', thickfat: LESS('불꽃, 얼음', 30), filter: LESS('효과가 굉장한', 20), solidrock: LESS('효과가 굉장한', 20), furcoat: LESS('물리', 20), icescales: LESS('특수', 20), fluffy: '[받는 피해]: 접촉 기술 -30, 대신 불꽃 기술 +20', marvelscale: '[받는 피해]: -30 (상태 이상)',
  overcoat: '[받는 피해]: -10 · [무효]: 날씨의 피해', disguise: NONE('처음 받는 기술 피해 한 번'), clearbody: NONE('약화, 화상의 피해 감소'), hypercutter: NONE('약화, 화상의 피해 감소'), defiant: '[약화]에 걸리면 대신 [피해]: +40 (그 턴)', competitive: '[약화]에 걸리면 대신 [피해]: +40 (그 턴)', innerfocus: NONE('혼란, 풀죽음, 특성 「위협」'), owntempo: NONE('혼란, 특성 「위협」'), limber: '[무효]: 마비 · [교체 PP]: 0',
  insomnia: NONE('잠듦'), vitalspirit: NONE('잠듦'), immunity: NONE('독, 맹독'), waterveil: NONE('화상'), magmaarmor: NONE('얼음 상태'), thermalexchange: '[무효]: 화상 · [피격] [강화]: 2 (불꽃 기술)', purifyingsalt: `${NONE('상태 이상')} · ${LESS('고스트', 30)}`, shielddust: NONE('상대 기술의 부가 효과'), goodasgold: NONE('상대의 변화 기술'),
  magicguard: NONE('기술이 아닌 모든 피해'), magicbounce: '이 포켓몬을 노린 변화 기술을 상대에게 되돌림', synchronize: '상대가 건 독, 화상, 마비를 상대 배틀 포켓몬에게도', unaware: NONE('상대의 강화'), shellarmor: NONE('급소'), battlearmor: NONE('급소'), pressure: '이 포켓몬을 공격하는 기술에 드는 PP +1', shadowtag: '상대의 [교체 PP]: +1 (고스트 타입 제외)', arenatrap: '상대의 [교체 PP]: +1 (땅에 있을 때)',
  magnetpull: '강철 타입 상대는 교체 불가', levitate: NONE('땅 기술'), waterabsorb: SEEP('물'), voltabsorb: SEEP('전기'), eartheater: SEEP('땅'), dryskin: `${SEEP('물')} · [받는 피해]: 불꽃 기술 +20`, flashfire: '[무효]: 불꽃 기술, 맞으면 [피해]: 불꽃 기술 +30', stormdrain: '[무효]: 물 기술, 맞으면 [강화]: 2', lightningrod: '[무효]: 전기 기술, 맞으면 [강화]: 2',
  motordrive: '[무효]: 전기 기술, 맞으면 [PP충전]: 1', sapsipper: '[무효]: 풀 기술, 맞으면 [강화]: 2', soundproof: NONE('소리 기술'), bulletproof: NONE('구슬, 파동 기술'), queenlymajesty: NONE('상대의 선공 기술'), airlock: NONE('날씨의 모든 효과'), cloudnine: NONE('날씨의 모든 효과'), illusion: '처음 오는 공격이 빗나감 (주사위 4+)', stancechange: '[피해]: +20 · [받는 피해]: -40 (지난 내 턴에 공격하지 않았으면)',
  longreach: '접촉 기술을 써도 접촉하지 않음', poisonheal: '독, 맹독이면 피해 대신 [턴 끝] [HP회복]: 30', raindish: '[턴 끝] [HP회복]: 20 (비)', icebody: '[턴 끝] [HP회복]: 20 (설경)', shedskin: '[턴 끝] [치료]: 상태 이상 (주사위 4+)', hydration: '[턴 끝] [치료]: 상태 이상 (비)', baddreams: '잠든 상대 배틀 포켓몬에게 상대 턴이 끝날 때 30 피해', corrosion: '독, 강철 타입도 독에 걸림 · [피해]: +20 (상대가 독, 맹독)', healer: '[턴 끝] [HP회복]: 배틀 포켓몬 10 (벤치에서)',
  steelworker: '[피해]: 강철 기술 +10 · 강철 기술이 같은 타입 기술', transistor: SORT('전기'), dragonsmaw: SORT('드래곤'), plus: '[피해]: +20 (벤치에 전기 타입)', minus: '[피해]: +20 (벤치에 전기 타입)', liquidooze: '[흡수]당하면 상대가 회복하는 대신 그만큼 피해를 받음', harvest: '[턴 끝] [HP회복]: 10 (쾌청이면 20)',
  // 포모나팩, and the Mega Evolutions of our own
  '': '「미라」에 닿아 특성이 사라졌음 (배틀 자리에 있는 동안)', colorchange: '[피격] [변환]: 자신이 맞은 기술의 타입으로', tangledfeet: '[혼란]일 때 오는 공격이 빗나감 (주사위 4+)', toxicchain: `기술로 피해를 주면 ${ail('tox')} (주사위 5+)`, queenlyradiance: '[무효]: 끌어내기, 도구 제거, 벤치에서 받는 기술 피해', fairyaura: '나와 상대 모두의 페어리 기술 [피해]: +20', mummy: '[반격]: 공격한 포켓몬의 특성이 사라짐',
  guarddog: '[약화]에 걸리면 대신 [강화]: 2 · [무효]: 끌어내기', oblivious: NONE('속박, 풀죽음, 특성 「위협」'), illuminate: '모든 기술에 [필중]', sharpmelody: '소리 기술에 [급소]: 언제나', queenscommand: '[받는 피해]: -20 (HP 가득) · [무효]: 설치의 피해', keenpincer: '접촉 기술에 [급소]: +4', gorgeouswings: '벌레, 비행 특수 기술로 피해를 주면 자신에게 [PP충전]: 1',
  simianmastery: '[피해]: 같은 타입 기술 +20 (원래 +10) · 같은 타입 기술에 [필중]', watercompaction: '[피격] [경감]: 2 (물 기술)', sandhardening: '[턴 끝] [HP회복]: 20 (모래바람) · [무효]: 모래바람의 피해', parasitism: `기술에 쓰러지면 공격한 포켓몬에게 ${ail('tox')}`, hornofplenty: '[턴 끝] [HP회복]: 20 (그래스필드면 30)', selflessness: '[등장]: 양쪽 배틀 포켓몬의 강화, 경감, 약화를 없앰',
  maelstrom: `${WXON('비')} · [교체 PP]: 0 (비)`, durandal: `${SORT('베기', 10)} · ${NONE('약화')}`, windrider: '[무효]: 바람 기술, 맞으면 [강화]: 2', sustainingpower: `${LESS('효과가 굉장한', 20)} · [피격] [HP회복]: 10`, cyclering: '자신의 기술로 [강화]가 내려가면, 다음 내 턴에 내려간 것보다 1 더 올라감', steamengine: '[피격]: 불꽃, 물 기술이면 자신에게 [PP충전]: 2',
  // 폼체인지팩
  'stancechange:0': plain('stancechange:0'), 'stancechange:1': plain('stancechange:1'), 'zerotohero:0': plain('zerotohero:0'), 'zerotohero:1': plain('zerotohero:1'), 'powerconstruct:0': '[턴 끝] [HP회복]: 10', 'powerconstruct:1': plain('powerconstruct:1'), 'powerconstruct:2': plain('powerconstruct:2'), 'zenmode:0': plain('zenmode:0'), 'zenmode:1': plain('zenmode:1'), 'zenmode:2': plain('zenmode:2'), 'zenmode:3': plain('zenmode:3'),
  'shieldsdown:0': plain('shieldsdown:0', NONE('상태 이상')), 'shieldsdown:1': plain('shieldsdown:1'), 'schooling:0': plain('schooling:0'), 'schooling:1': plain('schooling:1'), 'iceface:0': NONE('처음 받는 물리 기술 피해'), 'iceface:1': plain('iceface:1'), 'hungerswitch:0': '[턴 끝] [HP회복]: 10', 'hungerswitch:1': plain('hungerswitch:1'),
  'flowergift:0': plain('flowergift:0'), 'flowergift:1': '[피해]: 내 배틀 포켓몬 +20 (벤치에서도)', 'gulpmissile:0': plain('gulpmissile:0'), 'gulpmissile:1': '[피격]: 공격한 포켓몬에게 40 피해 · [약화]: 2', 'rattled:0': plain('rattled:0'),
  magician: '기술로 피해를 주면 [강탈]: 도구', intrepidsword: '[등장] [강화]: 2', dauntlessshield: '[등장] [경감]: 2', turboblaze: NONE('상대의 특성 (공격할 때)'), teravolt: NONE('상대의 특성 (공격할 때)'), unnerve: NONE('상대의 아이템과 도구로 하는 [HP회복]'), asoneglastrier: '[처치] [강화]: 2 (두 번까지)', asonespectrier: '[처치] [강화]: 2 (두 번까지)', chillingneigh: '[처치] [강화]: 2 (두 번까지)', grimneigh: '[처치] [강화]: 2 (두 번까지)',
  prismarmor: LESS('효과가 굉장한', 20), neuroforce: '[피해]: 효과가 굉장한 기술 +20', fullmetalbody: NONE('약화, 화상의 피해 감소'), shadowshield: '[받는 피해]: 절반 (HP 가득)', terashell: '[받는 피해]: 절반 (HP 가득)', terashift: '배틀 자리에 나오면 테라스탈폼이 됨', teraformzero: '[등장]: 날씨와 필드를 없앰', dancer: '상대가 기술로 [강화]하면 자신도 [강화]: 2',
  rkssystem: '[변환]: 붙어 있는 기술머신의 타입으로 (멀티어택도)', forecast: '[피해]: +10 (날씨가 있으면) · [무효]: 날씨의 피해', imposter: '[등장]: 상대 배틀 포켓몬으로 「변신」', commander: '[피해]: 배틀 포켓몬 +10 (벤치에서)', cheekpouch: '[턴 끝] [HP회복]: 10',
  // 알로라팩
  surgesurfer: SWIFT('일렉트릭필드'), galvanize: SKINS('전기'), liquidvoice: '[변환]: 소리 기술 → 물 기술, 피해 +10', snowcloak: '[받는 피해]: -20 (설경)', berserk: '[피격] [강화]: 3 (HP가 절반 이하가 될 때)', emergencyexit: '[피격] [교대]: HP가 가장 많은 벤치 포켓몬 (HP가 절반 이하가 될 때)', waterbubble: `${SORT('물')} · ${LESS('불꽃', 30)} · [무효]: 화상`,
  soulheart: '포켓몬이 쓰러질 때마다 [강화]: 2', comatose: NONE('상태 이상'), innardsout: '기술에 쓰러지면 공격한 포켓몬에게 60 피해', triage: '[흡수] 기술에 [선공]', dazzling: NONE('상대의 선공 기술'), tanglinghair: '[반격] [PP제거]: 1',
  // 가라르팩
  neutralizinggas: '[등장]: 상대 배틀 포켓몬의 특성이 사라짐. 새로 나오는 상대도', quickdraw: '공격할 때 상대가 대응을 준비했으면 [선공] (주사위 4+)', mimicry: '[변환]: 자신이 필드의 타입으로', steelyspirit: '[피해]: 내 배틀 포켓몬의 강철 기술 +20 (벤치에서도)', perishbody: '[반격]: 서로 자기 턴이 두 번 더 끝나면 쓰러짐 (물러나면 풀림)', wanderingspirit: '[반격]: 공격한 포켓몬의 특성이 사라짐',
  hustle: '[피해]: 물리 기술 +30, 대신 d20이 3 이하면 빗나감', sandspit: '[피격] [날씨]: 모래바람 · [무효]: 모래바람의 피해', sweetveil: NONE('잠듦'), powerspot: '[피해]: 배틀 포켓몬 +10 (벤치에서)', stalwart: NONE('끌어내기, 속박'), ballfetch: '[등장] [회수]: 몬스터볼이나 슈퍼볼 1',
  // 히스이팩
  // 팔데아팩
  'protosynthesis:0': '[고대활성] [피해]: +20', 'protosynthesis:1': '[고대활성] [받는 피해]: -20', 'protosynthesis:2': '[고대활성] [교체 PP]: 0 · [급소]: +1', 'quarkdrive:0': '[쿼크차지] [피해]: +20', 'quarkdrive:1': '[쿼크차지] [받는 피해]: -20', 'quarkdrive:2': '[쿼크차지] [교체 PP]: 0 · [급소]: +1',
  orichalcumpulse: `${WXON('쾌청')} · [피해]: 물리 기술 +10 (쾌청)`, hadronengine: `${FDON('일렉트릭필드')} · [피해]: 특수 기술 +10 (이 필드에서)`, tabletsofruin: '[재앙] [피해]: 물리 기술 -20', vesselofruin: '[재앙] [피해]: 특수 기술 -20', swordofruin: '[재앙] [받는 피해]: 물리 기술 +20', beadsofruin: '[재앙] [받는 피해]: 특수 기술 +20',
  seedsower: '[피격] [필드]: 그래스필드', electromorphosis: '[피격] [PP충전]: 1', rockypayload: SORT('바위'), wellbakedbody: '[무효]: 불꽃 기술, 맞으면 [경감]: 2', opportunist: '상대가 기술로 [강화]하면 자신도 [강화]: 2', 'unaware:1': plain('unaware:1', '교체할 수 없음'),
  // 악의 조직팩
  darkaura: '나와 상대 모두의 악 기술 [피해]: +20', stickyhold: '[무효]: 도구의 [강탈]', unburden: '[교체 PP]: 0 (지니는 도구가 없을 때)', stakeout: '[피해]: +30 (지난 상대 턴부터 배틀 자리에 나온 상대)', savagefang: '[피해]: 물기 기술 +30 (지난 상대 턴에 맞지 않았으면)', desolateland: `${WXON('쾌청')} · [무효]: 물 기술`, primordialsea: `${WXON('비')} · [무효]: 불꽃 기술`,
  multitype: '[변환]: 붙어 있는 기술머신의 타입으로 (심판의뭉치도)', slowstart: '[피해]: -40 (배틀 자리에 나와 내 턴 두 번이 끝날 때까지)',
};
/** Abilities that do the very same as another one: the engine asks for that one, the screen shows their own name. */
export const SAME_AS: Record<string, string> = { turboblaze: 'moldbreaker', teravolt: 'moldbreaker', prismarmor: 'solidrock', chillingneigh: 'moxie', grimneigh: 'moxie', asoneglastrier: 'moxie', asonespectrier: 'moxie', fullmetalbody: 'clearbody', shadowshield: 'multiscale', terashell: 'multiscale', dazzling: 'queenlymajesty', tanglinghair: 'gooey', wanderingspirit: 'mummy', sweetveil: 'insomnia', powerspot: 'commander', multitype: 'rkssystem', opportunist: 'dancer' };

// ---- the sides of a card
/** a look's own name, short (the chip beside the name, the line that tells what turns the card) */
export const FORM_KO: Record<string, string> = {
  aegislash: '실드폼', aegislashblade: '블레이드폼', meloetta: '보이스폼', meloettapirouette: '스텝폼', palafin: '나이브폼', palafinhero: '마이티폼', zygarde: '50%폼', zygarde10: '10%폼', zygardecomplete: '퍼펙트폼', hoopa: '굴레에 빠진 모습', hoopaunbound: '굴레를 벗어난 모습', zacian: '역전의 용사', zaciancrowned: '검왕', zamazenta: '역전의 용사', zamazentacrowned: '방패왕',
  rotom: '로토무', rotomheat: '히트', rotomwash: '워시', rotomfrost: '프로스트', rotomfan: '스핀', rotommow: '커트', giratina: '어나더폼', giratinaorigin: '오리진폼', ogerpon: '벽록의 가면', ogerponwellspring: '우물의 가면', ogerponhearthflame: '화덕의 가면', ogerponcornerstone: '주춧돌의 가면', kyurem: '큐레무', kyuremwhite: '화이트큐레무', kyuremblack: '블랙큐레무',
  calyrex: '버드렉스', calyrexice: '백마 탄 모습', calyrexshadow: '흑마 탄 모습', necrozma: '네크로즈마', necrozmaduskmane: '황혼의 갈기', necrozmadawnwings: '새벽의 날개', necrozmaultra: '울트라네크로즈마', cramorant: '평소 모습', cramorantgulping: '삼킨 모습', keldeo: '평상시 모습', keldeoresolute: '각오의 모습', miniormeteor: '유성의 모습', minior: '코어',
  darmanitan: '노말모드', darmanitanzen: '달마모드', darmanitangalar: '노말모드', darmanitangalarzen: '달마모드', terapagos: '노말폼', terapagosterastal: '테라스탈폼', terapagosstellar: '스텔라폼', cherrim: '네거폼', cherrimsunshine: '포지폼', wishiwashi: '단독의 모습', wishiwashischool: '군집의 모습', eiscue: '아이스페이스', eiscuenoice: '나이스페이스', shaymin: '랜드폼', shayminsky: '스카이폼',
  landorus: '화신폼', thundurus: '화신폼', tornadus: '화신폼', enamorus: '화신폼', landorustherian: '영물폼', thundurustherian: '영물폼', tornadustherian: '영물폼', enamorustherian: '영물폼', deoxys: '노말폼', deoxysattack: '어택폼', deoxysdefense: '디펜스폼', deoxysspeed: '스피드폼', oricorio: '이글이글', oricoriopompom: '파칙파칙', oricoriopau: '훌라훌라', oricoriosensu: '하늘하늘',
  xerneasneutral: '릴렉스모드', xerneas: '액티브모드', wormadam: '초목도롱', wormadamsandy: '모래땅도롱', wormadamtrash: '슈레도롱', sawsbuck: '봄', sawsbucksummer: '여름', sawsbuckautumn: '가을', sawsbuckwinter: '겨울', morpeko: '배부른 모양', morpekohangry: '배고픈 모양', castform: '평소 모습', castformsunny: '태양', castformrainy: '빗방울', castformsnowy: '설운',
  dialga: '어나더폼', dialgaorigin: '오리진폼', palkia: '어나더폼', palkiaorigin: '오리진폼', maushold: '세 식구', mausholdfour: '네 식구', dondozo: '혼자', dondozofull: '싸리용을 입에 문 모습', gimmighoul: '상자폼', gimmighoulroaming: '도보폼',
};
/** the name of one side of a card */
export const sideName = (id: string, n = 0): string => FORM_KO[faceLook(id, n)] ?? (n ? koSpecies(lookSp(faceLook(id, n))) : '처음 모습');
/** a look of ours that has no picture of its own: the species to draw and name instead */
export const lookSp = (look: string) => (look === 'dondozofull' ? 'dondozo' : look);
const WX_END: Record<string, string> = { sun: '쾌청이', rain: '비가', sand: '모래바람이', snow: '설경이' }, FD_END: Record<string, string> = { electric: '일렉트릭필드가', grassy: '그래스필드가', misty: '미스트필드가', psychic: '사이코필드가' };
/** which side of a card looks like that (0 when none does: it wears another's look) */
export const sideNo = (id: string, look?: string): number => { if (!look) return 0; for (let n = sidesOf(id) - 1; n > 0; n--) if (faceLook(id, n) === look) return n; return 0; };
/** a side made of two cards: one point more for the other when it falls */
export const joined = (id: string, n: number): boolean => n > 0 && !!poke(id).fl?.some(f => f[0] === 'fuse');
/** what turns a card, in a few words */
export function whenKo([w, x]: Flip): string {
  switch (w) {
    case 'strike': return '공격할 때'; case 'use': return `${named(x)} ${hitsWith(x) ? '맞히면' : '쓰면'}`; case 'prep': return `${named(x)} 준비한 턴 끝에`; case 'struck': return '기술에 맞으면'; case 'block': return '물리 기술에 맞으면'; case 'leave': return '벤치로 물러나면'; case 'out': return '배틀 자리에 나오면';
    case 'end': return '배틀 자리에서 내 턴을 마칠 때마다'; case 'till': return `내 턴 ${x}번이 끝나면`; case 'half': return 'HP 절반 이하'; case 'over': return 'HP가 절반을 넘으면'; case 'frz': return '얼음 상태가 되면'; case 'wx': return WX_KO[x as Wx][0]; case 'nowx': return `${WX_END[x]} 끝나면`; case 'fd': return FD_KO[x as Fd][0]; case 'nofd': return `${FD_END[x]} 끝나면`;
    case 'bench': return `내 벤치 ${x}마리 이상`; case 'few': return `내 벤치 ${x}마리 미만`; case 'tool': return `${TR.get(`t:${x}`)!.name} 지님`; case 'notool': return `${TR.get(`t:${x}`)!.name} 없음`; case 'item': return TR.get(`t:${x}`)!.name; case 'tera': return '테라스탈'; case 'fuse': return koSpecies(x);
  }
}
/** a move that strikes has to land, one that doesn't only has to be used */
const hitsWith = (m: string) => POKE.some(c => [c.a, ...(c.f ?? []).map(f => f.a)].some(l => l.some(a => a.m === m && a.d)));
/** 「옛노래」를 */
const named = (m: string) => `「${koMove(m)}」${eul(koMove(m)).slice(koMove(m).length)}`;
/** The line of a card that is something special: 주인 포켓몬, 울트라비스트, one with a Z기술 or a 거다이맥스기술 of its own. '' = none of these. */
function markText(id: string): string {
  const c = poke(id), z = zFrom(c.l ?? c.sp, c.sp, c.a), o = c.gm ? G_OWN[c.gm] : undefined; if (c.alp) return `[우두머리]: 낼 때 PP ${ALP_PP} · 처음 배틀에 나오면 상대 [약화]: 2`; if (c.tot) return '[주인 포켓몬]: 자신에게 [강화] 2, 덱의 미니 1마리를 벤치로'; if (c.ub) return '[울트라비스트]: [울트라홀]이 열려 있을 때만 손에서 냄';
  return [z ? `[Z기술]: ${koMove(z[0][1])} (${koMove(z[1].m)})` : '', o ? `[거다이맥스]: ${koMove(o[0])} (${typeKo(o[1])} 기술)` : ''].filter(Boolean).join(' · ');
}
/** The line about what turns the side that is up: 「[폼체인지]: 블레이드폼 (공격할 때)」. '' = nothing does. */
export function flipText(id: string, n = 0): string {
  const fl = sideOf(id, n).fl; if (!fl?.length) return n || sidesOf(id) > 1 ? '' : markText(id); const fuse = fl.filter(f => f[0] === 'fuse'), item = fl.filter(f => f[0] === 'item'), rest = fl.filter(f => f[0] !== 'fuse' && f[0] !== 'item'), out: string[] = [];
  if (rest.length || item.length) out.push(`[폼체인지]: ${[...(item.length > 1 ? [`고른 모습 (${whenKo(item[0]!)})`] : item.map(f => `${sideName(id, f[2])} (${whenKo(f)})`)), ...rest.map(f => `${sideName(id, f[2])} (${whenKo(f)})`)].join(', ')}`); if (fuse.length) out.push(`[합체]: ${fuse.map(whenKo).join(', ')}`); return out.join(' · ');
}
