// 포켓몬 카드 배틀: what the cards are. 200 Pokemon out of src/data/tcgcards.json (made by tools/tcgcards.ts: last stages only, two or three moves each really learns, its real types, one ability), 40 트레이너스, 24 기술머신 and three gimmick cards written here.
// Nobody pays with colours: PP has no type, a MOVE has. No picture, frame or text of the real card game: the game's own sprites in a frame of ours, rules and words of our own.
import data from '../../../data/tcgcards.json';
import { koAbility, koMove, koSpecies, koType } from '../../dex';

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
  grow?: number; wall?: number; weaken?: number; screen?: 'p' | 's';
  out?: 1; drag?: 1; trap?: 1; spread?: number; snipe?: number; cut?: number; pp?: number;
  hex?: number; hurt?: number; avenge?: number; bare?: number; fresh?: number; stack?: number; /** more while it has a state itself */ stself?: number; /** counts how much sturdier it has made itself */ wallhit?: 1; /** counts the damage the other has added to itself */ foe?: 1; /** confuses itself */ confme?: 1; /** on 5 / 6 its damage grows by 20 */ growon?: number;
  knock?: 1; wx?: Wx; fd?: Fd; ease?: Wx; rock?: 1; spin?: 1; re?: Re;
}
export interface Atk { m: string; t: Ty; /** PP */ c: number; d: number; /** 물리 / 특수 / 변화 */ k: 'p' | 's' | 'z'; /** touches */ con?: 1; /** what the move is, for abilities: punch bite slice pulse sound bullet wind powder */ f?: string; x?: Fx }
/** 0 = 보통 (2 points), 1 = ex (3), 2 = 미니 (1) */
export type Grade = 0 | 1 | 2;
export interface PokeCard { id: string; /** the Pokemon it is (one card of a Pokemon a deck) */ sp: string; g: Grade; hp: number; ty: Ty[]; ab: string; a: Atk[]; r: 1 | 2 | 3 | 4; /** the 기술머신 it can be given */ tm: string[]; /** its Mega Evolution: [species, types, ability] */ mega?: [string, Ty[], string]; /** has a Gigantamax look */ gm?: string }
export const POKE = data as unknown as PokeCard[];
const BY = new Map(POKE.map(c => [c.id, c]));
export const poke = (id: string): PokeCard => BY.get(id)!;
export const isPoke = (id: string) => BY.has(id);
export const spOf = (id: string) => BY.get(id)?.sp ?? id;
export const GRADE_KO = ['보통', 'ex', '미니'], POINTS = [2, 3, 1];

// ---- 기술머신: one more move for a Pokemon that can really learn it
export interface Tm { id: string; m: string; r: 1 | 2 | 3; a: Atk }
const M = (m: string, t: Ty, c: number, d: number, k: Atk['k'], r: Tm['r'], x?: Fx, f?: string, con?: 1): Tm => ({ id: `tm:${m}`, m, r, a: { m, t, c, d, k, ...(con ? { con } : {}), ...(f ? { f } : {}), ...(x ? { x } : {}) } });
export const TMS: Tm[] = [
  M('firepunch', 'Fire', 2, 50, 'p', 1, undefined, 'punch', 1), M('flamethrower', 'Fire', 3, 80, 's', 2, { st: ['brn', 1] }), M('icepunch', 'Ice', 2, 50, 'p', 1, undefined, 'punch', 1), M('icebeam', 'Ice', 3, 80, 's', 2, { st: ['frz', 1] }),
  M('thunderpunch', 'Electric', 2, 50, 'p', 1, undefined, 'punch', 1), M('thunderbolt', 'Electric', 3, 80, 's', 2, { st: ['par', 1] }), M('surf', 'Water', 3, 80, 's', 2, { spread: 10 }), M('energyball', 'Grass', 3, 80, 's', 2),
  M('seedbomb', 'Grass', 2, 50, 'p', 1, undefined, 'bullet'), M('earthquake', 'Ground', 4, 110, 'p', 2, { spread: 10 }), M('rockslide', 'Rock', 2, 50, 'p', 1, { flinch: 2 }), M('stoneedge', 'Rock', 4, 110, 'p', 2, { crit: 1 }),
  M('drainpunch', 'Fighting', 2, 40, 'p', 2, { drain: 1 }, 'punch', 1), M('brickbreak', 'Fighting', 2, 50, 'p', 1, { pierce: 1 }, undefined, 1), M('psychic', 'Psychic', 3, 80, 's', 2), M('shadowball', 'Ghost', 3, 80, 's', 2, undefined, 'bullet'),
  M('uturn', 'Bug', 2, 40, 'p', 2, { out: 1 }, undefined, 1), M('knockoff', 'Dark', 2, 50, 'p', 2, { knock: 1 }, undefined, 1), M('sludgebomb', 'Poison', 3, 80, 's', 1, { st: ['psn', 2] }, 'bullet'), M('ironhead', 'Steel', 3, 80, 'p', 1, { flinch: 2 }, undefined, 1),
  M('dazzlinggleam', 'Fairy', 3, 70, 's', 1, { spread: 10 }), M('dragonclaw', 'Dragon', 3, 80, 'p', 1, undefined, undefined, 1), M('aerialace', 'Flying', 2, 50, 'p', 1, { sure: 1 }, 'slice', 1), M('protect', 'Normal', 2, 0, 'z', 3, { re: 'protect' }),
];
const TMB = new Map(TMS.map(t => [t.id, t])); export const tmOf = (id: string) => TMB.get(id);
export const canLearn = (id: string, tm: string) => !!BY.get(id)?.tm.includes(tm.replace('tm:', ''));

// ---- 트레이너스
/** what a card is aimed at: nothing, one of mine (0 = in front, 1-5 = bench), one of my bench, one of the other's bench, any of the other's */
export type Aim = 'none' | 'own' | 'bench' | 'foe' | 'theirs';
export type Kind = 'item' | 'tool' | 'sup' | 'wx' | 'fd' | 'gim';
export interface Trainer { id: string; k: Kind; name: string; text: string; r: 1 | 2 | 3 | 4; aim: Aim; /** the item's own icon, or the person's portrait */ pic: string; ty?: Ty }
const T = (id: string, k: Kind, name: string, r: Trainer['r'], aim: Aim, text: string, pic = id, ty?: Ty): Trainer => ({ id: `t:${id}`, k, name, r, aim, text, pic, ...(ty ? { ty } : {}) });
export const TRAINERS: Trainer[] = [
  T('ether', 'item', 'PP에이드', 1, 'none', '이번 턴에 PP를 1개 더 받는다.'), T('potion', 'item', '상처약', 1, 'own', '내 포켓몬 하나의 HP를 40 회복한다.'), T('hyperpotion', 'item', '고급상처약', 2, 'own', '내 포켓몬 하나의 HP를 90 회복하고, 그 포켓몬의 PP를 1개 버린다.', 'hyper-potion'),
  T('fullheal', 'item', '만병통치제', 1, 'own', '내 포켓몬 하나의 상태 이상을 모두 고치고 HP를 20 회복한다.', 'full-heal'), T('pokeball', 'item', '몬스터볼', 1, 'none', '덱에서 포켓몬 1장을 무작위로 손에 넣는다.', 'poke-ball'), T('greatball', 'item', '슈퍼볼', 2, 'none', '덱에서 내 배틀 포켓몬과 같은 타입의 포켓몬 1장을 무작위로 손에 넣는다.', 'great-ball'),
  T('revive', 'item', '기력의조각', 2, 'none', '버린 카드에서 포켓몬 1장을 무작위로 손에 넣는다. ex는 가져올 수 없다.'), T('xattack', 'item', '플러스파워', 1, 'none', '이번 턴에 내 배틀 포켓몬이 주는 피해가 20 늘어난다.', 'x-attack'), T('xdefense', 'item', '디펜드업', 1, 'none', '다음 상대 턴에 내 배틀 포켓몬이 받는 피해가 20 줄어든다.', 'x-defense'),
  T('ejectbutton', 'item', '탈출버튼', 2, 'bench', '내 배틀 포켓몬을 고른 벤치 포켓몬과 교체한다. PP가 들지 않고, 이번 턴의 교체 횟수에도 들어가지 않는다.', 'eject-button'), T('direhit', 'item', '크리티컷', 2, 'none', '이번 턴에 내 공격은 17 이상이면 치명타가 된다.', 'dire-hit'), T('whiteherb', 'item', '화이트허브', 1, 'none', '내 배틀 포켓몬에게 걸린 「주는 피해 감소」와 「교체할 수 없음」을 없앤다. 카드를 1장 뽑는다.', 'white-herb'),
  T('leftovers', 'tool', '먹다남은음식', 2, 'own', '배틀 자리에 있으면, 내 턴이 끝날 때마다 HP를 10 회복한다.'), T('focussash', 'tool', '기합의띠', 2, 'own', 'HP가 가득할 때 기술 한 번에 쓰러질 피해를 받으면 HP 10으로 버틴다. 버티고 나면 버린다.', 'focus-sash'), T('choiceband', 'tool', '구애머리띠', 3, 'own', '기술의 피해가 30 늘어난다. 대신 처음 쓴 기술만 쓸 수 있고, 대응 기술도 준비할 수 없다. 벤치로 물러나면 다시 고를 수 있다.', 'choice-band'),
  T('rockyhelmet', 'tool', '울퉁불퉁멧', 2, 'own', '배틀 자리에서 접촉 기술의 피해를 받으면, 공격한 포켓몬이 20 피해를 받는다.', 'rocky-helmet'), T('scopelens', 'tool', '초점렌즈', 2, 'own', '공격할 때 19도 치명타가 된다. 급소를 잘 맞히는 기술이면 18도 된다.', 'scope-lens'), T('assaultvest', 'tool', '돌격조끼', 2, 'own', '특수 기술로 받는 피해가 20 줄어든다.', 'assault-vest'),
  T('lumberry', 'tool', '리샘열매', 1, 'own', '상태 이상이 되면 바로 고치고 버린다.', 'lum-berry'), T('lifeorb', 'tool', '생명의구슬', 3, 'own', '기술의 피해가 20 늘어난다. 피해를 주는 기술을 쓸 때마다 자신도 10 피해를 받는다.', 'life-orb'),
  T('oak', 'sup', '오박사', 2, 'none', '카드를 3장 뽑는다.'), T('joy', 'sup', '간호순', 1, 'own', '내 포켓몬 하나의 HP를 70 회복하고 상태 이상을 고친다.', 'nurse'), T('brock', 'sup', '웅', 2, 'none', '다음 상대 턴에 내 바위 타입 포켓몬이 기술로 받는 피해가 30, 그 밖의 포켓몬은 10 줄어든다.', 'brock', 'Rock'), T('misty', 'sup', '이슬', 2, 'own', '내 물 타입 포켓몬 하나에게 PP를 1개 붙이고, 카드를 1장 뽑는다.', 'misty', 'Water'),
  T('surge', 'sup', '마티스', 2, 'none', '이번 턴에 내 전기 기술의 피해가 40 늘어난다. 전기 타입 포켓몬의 교체에 PP가 들지 않는다.', 'surge', 'Electric'), T('erika', 'sup', '민화', 2, 'none', '내 풀 타입 포켓몬 모두의 HP를 40씩 회복하고 상태 이상을 고친다.', 'erika', 'Grass'), T('koga', 'sup', '독수', 2, 'none', '독이나 맹독 상태인 상대 배틀 포켓몬에게 50 피해를 준다. 독이 없으면 독 상태로 만든다.', 'koga', 'Poison'),
  T('sabrina', 'sup', '초련', 2, 'none', '카드를 1장 뽑는다. 내 자리의 에스퍼 타입 포켓몬 하나마다 1장 더 뽑는다(모두 4장까지).', 'sabrina', 'Psychic'), T('blaine', 'sup', '강연', 2, 'none', '이번 턴에 내 불꽃 기술의 피해가 50 늘어난다. 공격한 포켓몬은 10 피해를 받는다.', 'blaine', 'Fire'), T('giovanni', 'sup', '비주기', 3, 'foe', '상대의 벤치 포켓몬 하나를 골라 배틀 자리로 끌어낸다. 내 배틀 포켓몬이 땅 타입이면 이번 턴에 피해도 20 늘어난다.', 'giovanni', 'Ground'),
  T('sunnyday', 'wx', '쾌청', 1, 'none', '날씨를 쾌청으로 바꾼다. 불꽃 기술 +20, 물 기술 -20.', 'heat-rock', 'Fire'), T('raindance', 'wx', '비바라기', 1, 'none', '날씨를 비로 바꾼다. 물 기술 +20, 불꽃 기술 -20.', 'damp-rock', 'Water'), T('sandstorm', 'wx', '모래바람', 1, 'none', '날씨를 모래바람으로 바꾼다. 바위·땅·강철 타입이 아닌 배틀 포켓몬은 자기 턴이 끝날 때 10 피해를 받는다.', 'smooth-rock', 'Rock'), T('snowscape', 'wx', '설경', 1, 'none', '날씨를 눈으로 바꾼다. 얼음 타입 포켓몬이 받는 피해가 20 줄어든다.', 'icy-rock', 'Ice'),
  T('electricterrain', 'fd', '일렉트릭필드', 1, 'none', '필드를 일렉트릭필드로 바꾼다. 전기 기술 +20, 잠듦 상태가 되지 않는다.', 'electric-seed', 'Electric'), T('grassyterrain', 'fd', '그래스필드', 1, 'none', '필드를 그래스필드로 바꾼다. 풀 기술 +20, 배틀 포켓몬은 자기 턴이 끝날 때 HP를 10 회복한다.', 'grassy-seed', 'Grass'), T('mistyterrain', 'fd', '미스트필드', 1, 'none', '필드를 미스트필드로 바꾼다. 드래곤 기술 -20, 상태 이상이 되지 않는다.', 'misty-seed', 'Fairy'), T('psychicterrain', 'fd', '사이코필드', 1, 'none', '필드를 사이코필드로 바꾼다. 에스퍼 기술 +20, 벤치를 노리는 공격이 통하지 않는다.', 'psychic-seed', 'Psychic'),
  T('ironball', 'item', '검은철구', 2, 'theirs', '상대 포켓몬 하나의 도구를 버리고 검은철구를 붙인다. 붙은 포켓몬은 교체에 PP가 1개 더 든다.', 'iron-ball'), T('itemfinder', 'item', '다우징머신', 1, 'none', '상대의 손과, 준비한 대응 기술을 본다. 준비한 것이 있으면 그 기술을 못 쓰게 한다. 카드를 1장 뽑는다.', 'dowsing-machine'),
  T('megastone', 'gim', '메가스톤', 4, 'own', '메가진화할 수 있는 배틀 포켓몬을 메가진화시킨다. 타입과 특성이 바뀌고, HP +40, 기술의 피해 +20. 대신 쓰러지면 상대가 1점을 더 얻는다.', 'charizardite-x'), T('dynamaxband', 'gim', '다이맥스밴드', 4, 'own', '배틀 포켓몬을 내 턴 세 번 동안 다이맥스시킨다. HP +60, 기술의 피해 +10. 억지로 교체되지 않는다. 거다이맥스하는 포켓몬이면 피해가 +20이 된다.', 'dynamax-band'), T('teraorb', 'gim', '테라스탈오브', 4, 'own', '배틀 포켓몬의 타입을 가진 기술 하나의 타입으로 바꾼다. 그 타입의 기술은 +10 대신 +30이 된다.', 'tera-orb'),
];
const TR = new Map(TRAINERS.map(t => [t.id, t]));
export const trainer = (id: string): Trainer | undefined => TR.get(id);
export const WX_CARD: Record<string, Wx> = { 't:sunnyday': 'sun', 't:raindance': 'rain', 't:sandstorm': 'sand', 't:snowscape': 'snow' }, FD_CARD: Record<string, Fd> = { 't:electricterrain': 'electric', 't:grassyterrain': 'grassy', 't:mistyterrain': 'misty', 't:psychicterrain': 'psychic' };
export const WX_KO: Record<Wx, [string, string]> = { sun: ['쾌청', '불꽃 기술 +20, 물 기술 -20'], rain: ['비', '물 기술 +20, 불꽃 기술 -20'], sand: ['모래바람', '바위·땅·강철이 아니면 턴 끝에 10 피해'], snow: ['설경', '얼음 타입이 받는 피해 -20'] };
export const FD_KO: Record<Fd, [string, string]> = { electric: ['일렉트릭필드', '전기 기술 +20, 잠들지 않음'], grassy: ['그래스필드', '풀 기술 +20, 턴 끝에 10 회복'], misty: ['미스트필드', '드래곤 기술 -20, 상태 이상 없음'], psychic: ['사이코필드', '에스퍼 기술 +20, 벤치를 노리는 공격 무효'] };
export const ST_KO: Record<St | 'conf' | 'flinch', [string, string]> = {
  psn: ['독', '내 턴이 끝날 때 주사위를 굴려 1~3이면 10, 4~6이면 30 피해를 받는다.'], tox: ['맹독', '내 턴이 끝날 때 주사위를 굴려 나온 눈 x 10 피해를 받는다.'], brn: ['화상', '주는 피해가 20 줄어든다. 내 턴이 끝날 때 20 피해를 받고, 주사위가 5나 6이면 낫는다.'], par: ['마비', '기술을 쓸 때 주사위가 1이나 2면 실패한다. PP는 남는다.'],
  slp: ['잠듦', '기술을 쓸 수 없다. 내 턴이 시작될 때 주사위가 4 이상이면 깬다. 다음 턴에는 3 이상, 세 번째 턴에는 반드시 깬다.'], frz: ['얼음', '기술을 쓸 수 없다. 내 턴이 시작될 때 주사위가 5 이상이면 녹는다. PP 2개를 내거나 불꽃 기술에 맞아도 녹고, 세 번째 턴에는 반드시 녹는다.'], conf: ['혼란', '공격할 때 주사위가 1이나 2면 실패하고 자신이 30 피해를 받는다. 6이면 낫는다.'], flinch: ['풀죽음', '이번 내 턴에는 대응 기술을 준비할 수 없다.'],
};
export const RE_KO: Record<Re, string> = { protect: '다음 상대 턴에 이 포켓몬에게 오는 기술을 한 번 막는다. 막은 다음 턴에는 준비할 수 없다.', counter: '상대가 물리 기술로 공격하면, 받은 피해만큼 돌려준다.', mirrorcoat: '상대가 특수 기술로 공격하면, 받은 피해만큼 돌려준다.', suckerpunch: '상대가 피해를 주는 기술을 쓰면 먼저 공격한다.', destinybond: '상대의 기술로 쓰러지면 상대 배틀 포켓몬도 함께 쓰러진다.' };

export const ALL_CARDS: string[] = [...POKE.map(c => c.id), ...TRAINERS.map(t => t.id), ...TMS.map(t => t.id)];
export const isCard = (id: string) => BY.has(id) || TR.has(id) || TMB.has(id);
export const cardName = (id: string): string => { const p = BY.get(id); if (p) return koSpecies(p.sp) + (p.g === 1 ? ' ex' : ''); return TR.get(id)?.name ?? (TMB.has(id) ? `기술머신 ${koMove(TMB.get(id)!.m)}` : koSpecies(id)); };
export const rarityOf = (id: string): 1 | 2 | 3 | 4 => TR.get(id)?.r ?? TMB.get(id)?.r ?? BY.get(id)!.r;
export const RARITY_KO = ['', '보통', '고급', '희귀', '특급'];
export const KIND_KO: Record<Kind | 'tm', string> = { item: '아이템', tool: '지니는 도구', sup: '서포터', wx: '날씨', fd: '필드', gim: '기믹', tm: '기술머신' };
export const kindOf = (id: string): Kind | 'tm' | 'poke' => (BY.has(id) ? 'poke' : TMB.has(id) ? 'tm' : TR.get(id)!.k);
export const moveName = (id: string) => koMove(id), abilityName = (id: string) => koAbility(id);

const face = (n: number) => (n >= 6 ? '' : n === 1 ? '주사위가 6이면 ' : n === 2 ? '주사위가 5·6이면 ' : `주사위가 ${7 - n} 이상이면 `);
/** what a move says besides its number */
export function fxText(x?: Fx): string {
  if (!x) return ''; const o: string[] = [], add = (s: string | false | undefined | 0) => { if (s) o.push(s); };
  add(x.re && `[대응] ${RE_KO[x.re]}`); add(x.hits && '주사위로 정한 횟수(2~4번)만큼 때린다.'); add(x.sure && '빗나가지 않는다.'); add(x.quick && '상대의 대응 기술보다 빨라, 막히거나 되받아치이지 않는다.'); add(x.crit && '19도 치명타가 된다.'); add(x.pierce && '막기와 피해 줄이기를 무시한다.');
  add(x.hurt && `HP가 절반 이하면 피해 +${x.hurt}.`); add(x.fresh && `HP가 가득하면 피해 +${x.fresh}.`); add(x.hex && `상대가 상태 이상이면 피해 +${x.hex}.`); add(x.avenge && `지난 상대 턴에 피해를 받았으면 피해 +${x.avenge}.`); add(x.bare && `지니는 도구가 없으면 피해 +${x.bare}.`); add(x.stself && `자신이 상태 이상이면 피해 +${x.stself}.`); add(x.wallhit && '이 포켓몬이 쌓은 받는 피해 줄이기만큼 피해가 늘어난다.'); add(x.foe && '상대가 쌓은 피해 늘리기만큼 피해가 늘어난다.'); add(x.stack && `이 포켓몬에게 남은 PP 하나마다 피해 +${x.stack}.`);
  if (x.st) add(`${face(x.st[1])}상대를 ${ST_KO[x.st[0]][0]} 상태로 만든다.`); add(x.conf && `${face(x.conf)}상대를 혼란 상태로 만든다.`); add(x.flinch && `${face(x.flinch)}상대가 풀죽는다.`);
  add(x.drain && '준 피해의 절반만큼 HP를 회복한다.'); add(x.heal && `HP를 ${x.heal} 회복한다.`); add(x.mend && `가장 많이 다친 내 포켓몬의 HP를 ${x.mend} 회복한다.`); add(x.cure && '내 포켓몬 모두의 상태 이상을 고친다.'); add(x.draw && `카드를 ${x.draw}장 뽑는다.`); add(x.pp && `벤치 포켓몬 하나에게 PP를 ${x.pp}개 붙인다.`);
  add(x.grow && `이 포켓몬이 주는 피해 +${x.grow}(두 번까지 쌓이고, 물러나면 사라진다).`); add(x.growon && `${face(x.growon)}이 포켓몬이 주는 피해 +20.`); add(x.wall && `이 포켓몬이 받는 피해 -${x.wall}(두 번까지 쌓이고, 물러나면 사라진다).`); add(x.weaken && `다음 턴에 상대 배틀 포켓몬이 주는 피해 -${x.weaken}.`); add(x.screen && `상대 턴 세 번 동안 내 포켓몬이 ${x.screen === 'p' ? '물리' : '특수'} 기술로 받는 피해 -20.`);
  add(x.spread && `상대 벤치 포켓몬 모두에게도 ${x.spread} 피해.`); add(x.snipe && `상대 벤치 포켓몬 하나에게도 ${x.snipe} 피해.`); add(x.cut && `상대 배틀 포켓몬의 PP를 ${x.cut}개 없앤다.`); add(x.knock && '상대 배틀 포켓몬의 도구를 버린다.');
  add(x.trap && '다음 턴에 상대는 교체할 수 없다.'); add(x.drag && '상대 배틀 포켓몬을 무작위 벤치 포켓몬과 교체시킨다.'); add(x.out && '쓰고 나서 벤치 포켓몬과 교체한다.'); add(x.rock && '상대 자리에 뾰족한 바위를 띄운다. 상대가 새 포켓몬을 배틀 자리에 내보낼 때마다 바위 상성에 따라 10~40 피해를 준다.'); add(x.spin && '내 자리의 바위를 치운다.');
  add(x.wx && `날씨를 ${WX_KO[x.wx][0]}${x.wx === 'rain' ? '로' : '으로'} 바꾼다.`); add(x.fd && `필드를 ${FD_KO[x.fd][0]}로 바꾼다.`); add(x.ease && `날씨가 ${WX_KO[x.ease][0]}이면 PP가 1개 덜 든다.`);
  add(x.me && `자신도 ${x.me} 피해를 받는다.`); add(x.confme && '쓰고 나면 자신이 혼란에 빠진다.'); add(x.boom && '쓰고 나면 자신은 쓰러진다.'); add(x.rest && '다음 내 턴에는 기술을 쓸 수 없다.'); add(x.fade && `쓰고 나면 이 포켓몬이 주는 피해 -${x.fade}.`); add(x.open && '다음 상대 턴에 받는 피해 +20.');
  return o.join(' ');
}
const HALF = (t: string) => `HP가 절반 이하면 ${t} 기술의 피해가 30 늘어난다.`, SEEP = (t: string) => `${t} 기술의 피해를 받지 않고, 맞으면 HP를 30 회복한다.`, FIRST = '배틀 자리에 나오면', TOUCH = '배틀 자리에서 접촉 기술의 피해를 받으면', SWIFT = (w: string) => `날씨가 ${w}이면 이 포켓몬의 기술에 PP가 1개 덜 든다(1개는 든다).`;
export const ABILITIES: Record<string, string> = {
  overgrow: HALF('풀'), blaze: HALF('불꽃'), torrent: HALF('물'), swarm: HALF('벌레'), hugepower: '물리 기술의 피해가 20 늘어난다.', purepower: '물리 기술의 피해가 20 늘어난다.', guts: '상태 이상이면 피해가 40 늘어나고, 화상으로 피해가 줄지 않는다.', technician: 'PP가 1개 드는 기술의 피해가 20 늘어난다.', adaptability: '같은 타입 기술의 덤이 +10 대신 +30이 된다.', sheerforce: '부가 효과가 있는 공격은 그 효과가 없어지는 대신 피해가 20 늘어난다.',
  ironfist: '주먹 기술의 피해가 20 늘어난다.', strongjaw: '무는 기술의 피해가 20 늘어난다.', megalauncher: '파동 기술의 피해가 20 늘어난다.', sharpness: '베는 기술의 피해가 20 늘어난다.', punkrock: '소리 기술의 피해가 20 늘어나고, 받는 피해는 20 줄어든다.', reckless: '반동이 있는 기술의 피해가 20 늘어난다.', rockhead: '기술의 반동 피해를 받지 않는다.', toughclaws: '접촉 기술의 피해가 10 늘어난다.', tintedlens: '효과가 별로인 상대에게도 피해가 줄지 않는다.',
  scrappy: '노말과 격투 기술이 고스트 타입에게도 통한다. 위협을 받지 않는다.', pixilate: '노말 기술이 페어리 기술이 되고 피해가 10 늘어난다.', refrigerate: '노말 기술이 얼음 기술이 되고 피해가 10 늘어난다.', aerilate: '노말 기술이 비행 기술이 되고 피해가 10 늘어난다.', infiltrator: '막기와 피해 줄이기를 무시한다.', moldbreaker: '상대의 특성에 막히거나 줄지 않는다.', keeneye: '공격이 빗나가지 않는다.', meteorfist: '주먹 기술의 피해가 20 늘어난다.', dragonize: '노말 기술이 드래곤 기술이 되고 피해가 10 늘어난다.', piercingdrill: '접촉 기술은 막기와 피해 줄이기를 무시한다.', noguard: '내 공격도 상대의 공격도 빗나가지 않는다.', compoundeyes: '공격이 빗나가지 않는다.', superluck: '공격할 때 19도 치명타가 된다.', sniper: '치명타의 피해가 1.5배 대신 2배가 된다.',
  moxie: '기술로 상대를 쓰러뜨릴 때마다 주는 피해가 20 늘어난다(두 번까지).', beastboost: '기술로 상대를 쓰러뜨릴 때마다 주는 피해가 20 늘어난다(두 번까지).', supremeoverlord: '상대가 얻은 점수 2점마다 주는 피해가 10 늘어난다.', skilllink: '여러 번 때리는 기술은 언제나 네 번 때린다.', serenegrace: '기술의 부가 효과가 나올 주사위 눈이 두 배가 된다.', protean: '모든 기술을 같은 타입 기술로 친다(+10).', libero: '모든 기술을 같은 타입 기술로 친다(+10).', contrary: '자신의 기술로 피해가 줄거나 약해지는 대신, 그만큼 늘어나고 단단해진다.', parentalbond: '피해를 주는 기술로 10 피해를 한 번 더 준다.',
  solarpower: '날씨가 쾌청이면 특수 기술의 피해가 30 늘어나고, 내 턴이 끝날 때 10 피해를 받는다.', sandforce: '날씨가 모래바람이면 피해가 20 늘어난다.', chlorophyll: SWIFT('쾌청'), swiftswim: SWIFT('비'), sandrush: SWIFT('모래바람'), slushrush: SWIFT('설경'), speedboost: '교체에 PP가 들지 않는다.', runaway: '교체에 PP가 들지 않고, 억지로 붙잡히지 않는다.', prankster: '피해가 없는 기술에 PP가 1개 덜 든다(없을 수도 있다). 악 타입에게는 통하지 않는다.', truant: '기술을 쓴 다음 내 턴에는 기술을 쓸 수 없다.',
  drought: `${FIRST} 날씨를 쾌청으로 바꾼다.`, drizzle: `${FIRST} 날씨를 비로 바꾼다.`, sandstream: `${FIRST} 날씨를 모래바람으로 바꾼다.`, snowwarning: `${FIRST} 날씨를 설경으로 바꾼다.`, electricsurge: `${FIRST} 필드를 일렉트릭필드로 바꾼다.`, grassysurge: `${FIRST} 필드를 그래스필드로 바꾼다.`, mistysurge: `${FIRST} 필드를 미스트필드로 바꾼다.`, psychicsurge: `${FIRST} 필드를 사이코필드로 바꾼다.`, intimidate: `${FIRST} 상대 배틀 포켓몬이 다음 턴에 주는 피해를 20 줄인다.`, download: `${FIRST} 이번 턴 동안 주는 피해가 20 늘어난다.`, frisk: `${FIRST} 상대가 준비한 대응 기술을 못 쓰게 한다.`,
  regenerator: '벤치로 물러나면 HP를 30 회복한다.', naturalcure: '벤치로 물러나면 HP를 20 회복한다. 벤치에 있는 동안 내 턴이 끝날 때마다 HP를 10 회복한다.', static: `${TOUCH} 주사위가 5·6일 때 공격한 포켓몬이 마비된다.`, flamebody: `${TOUCH} 주사위가 5·6일 때 공격한 포켓몬이 화상을 입는다.`, poisonpoint: `${TOUCH} 주사위가 5·6일 때 공격한 포켓몬이 독에 걸린다.`, effectspore: `${TOUCH} 주사위가 5·6일 때 공격한 포켓몬이 잠든다.`, cutecharm: `${TOUCH} 주사위가 5·6일 때 공격한 포켓몬이 혼란에 빠진다.`, poisontouch: '접촉 기술로 피해를 주면 주사위가 5·6일 때 상대가 독에 걸린다.', roughskin: `${TOUCH} 공격한 포켓몬이 20 피해를 받는다.`, ironbarbs: `${TOUCH} 공격한 포켓몬이 20 피해를 받는다.`, gooey: `${TOUCH} 공격한 포켓몬의 PP가 1개 사라진다.`, cursedbody: '배틀 자리에서 기술의 피해를 받으면 주사위가 4 이상일 때 공격한 포켓몬의 PP가 1개 사라진다.', aftermath: '접촉 기술에 맞아 쓰러지면 공격한 포켓몬이 40 피해를 받는다.', stamina: '기술의 피해를 받을 때마다 받는 피해가 10 줄어든다(세 번까지).', weakarmor: '기술의 피해를 받을 때마다 주는 피해가 10 늘어난다(세 번까지).', justified: '악 기술의 피해를 받으면 주는 피해가 30 늘어난다.',
  sturdy: 'HP가 가득할 때 기술 한 번에 쓰러질 피해를 받아도 HP 10으로 버틴다.', multiscale: 'HP가 가득하면 기술로 받는 피해가 절반이 된다.', thickfat: '불꽃과 얼음 기술로 받는 피해가 30 줄어든다.', filter: '효과가 굉장한 기술로 받는 피해가 20 줄어든다.', solidrock: '효과가 굉장한 기술로 받는 피해가 20 줄어든다.', furcoat: '물리 기술로 받는 피해가 20 줄어든다.', icescales: '특수 기술로 받는 피해가 20 줄어든다.', fluffy: '접촉 기술로 받는 피해가 30 줄어든다. 불꽃 기술로 받는 피해는 20 늘어난다.', marvelscale: '상태 이상이면 기술로 받는 피해가 30 줄어든다.', overcoat: '날씨 피해를 받지 않고, 받는 피해가 10 줄어든다.', disguise: '기술로 받는 피해를 처음 한 번 0으로 만든다.',
  clearbody: '주는 피해가 줄어들지 않는다.', hypercutter: '주는 피해가 줄어들지 않는다.', defiant: '상대가 주는 피해를 줄이면 오히려 40 늘어난다.', competitive: '상대가 주는 피해를 줄이면 오히려 40 늘어난다.', innerfocus: '혼란과 풀죽음에 걸리지 않고, 위협을 받지 않는다.', owntempo: '혼란에 걸리지 않고, 위협을 받지 않는다.', limber: '마비되지 않는다. 교체에 PP가 들지 않는다.', insomnia: '잠들지 않는다.', vitalspirit: '잠들지 않는다.', immunity: '독과 맹독에 걸리지 않는다.', waterveil: '화상을 입지 않는다.', magmaarmor: '얼지 않는다.', thermalexchange: '화상을 입지 않고, 불꽃 기술에 맞으면 주는 피해가 20 늘어난다.', purifyingsalt: '상태 이상이 되지 않고, 고스트 기술로 받는 피해가 30 줄어든다.', shielddust: '상대 기술의 부가 효과를 받지 않는다.', goodasgold: '상대의 피해가 없는 기술이 통하지 않는다.',
  magicguard: '기술의 피해 말고는 피해를 받지 않는다.', magicbounce: '상대가 쓴 피해가 없는 기술을 되돌려 준다.', synchronize: '상대 때문에 독, 화상, 마비에 걸리면 상대 배틀 포켓몬도 같은 상태가 된다.', unaware: '상대가 쌓은 피해 늘리기를 무시한다.', shellarmor: '치명타를 맞지 않는다.', battlearmor: '치명타를 맞지 않는다.', pressure: '이 포켓몬을 공격하는 기술에 PP가 1개 더 든다.', shadowtag: '배틀 자리에 있는 동안 상대는 교체에 PP가 1개 더 든다.', arenatrap: '배틀 자리에 있는 동안, 땅에 있는 상대는 교체에 PP가 1개 더 든다.', magnetpull: '배틀 자리에 있는 동안, 강철 타입 상대는 교체할 수 없다.',
  levitate: '땅 기술의 피해를 받지 않는다.', waterabsorb: SEEP('물'), voltabsorb: SEEP('전기'), eartheater: SEEP('땅'), dryskin: `${SEEP('물')} 불꽃 기술로 받는 피해는 20 늘어난다.`, flashfire: '불꽃 기술의 피해를 받지 않고, 맞으면 자신의 불꽃 기술이 30 강해진다.', stormdrain: '물 기술의 피해를 받지 않고, 맞으면 주는 피해가 20 늘어난다.', lightningrod: '전기 기술의 피해를 받지 않고, 맞으면 주는 피해가 20 늘어난다.', motordrive: '전기 기술의 피해를 받지 않고, 맞으면 PP를 1개 얻는다.', sapsipper: '풀 기술의 피해를 받지 않고, 맞으면 주는 피해가 20 늘어난다.', soundproof: '소리 기술이 통하지 않는다.', bulletproof: '구슬이나 폭탄 기술이 통하지 않는다.', queenlymajesty: '상대는 대응 기술로 이 포켓몬을 먼저 공격할 수 없다. 상대가 준비한 막기도 통하지 않는다.',
  airlock: '배틀 자리에 있는 동안 날씨의 효과가 모두 사라진다.', cloudnine: '배틀 자리에 있는 동안 날씨의 효과가 모두 사라진다.', illusion: '배틀 자리에 나온 뒤 처음 오는 공격은, 주사위가 4 이상이면 빗나간다.', stancechange: '피해를 주는 기술의 피해가 20 늘어난다. 지난 내 턴에 공격하지 않았으면 받는 피해가 40 줄어든다.', longreach: '접촉 기술을 써도 접촉하지 않은 것으로 친다.', unseenfist: '접촉 기술은 막기와 피해 줄이기를 무시한다.',
  poisonheal: '독이나 맹독이면 피해를 받는 대신 턴이 끝날 때 HP를 30 회복한다.', raindish: '날씨가 비면 내 턴이 끝날 때 HP를 20 회복한다.', icebody: '날씨가 설경이면 내 턴이 끝날 때 HP를 20 회복한다.', shedskin: '내 턴이 끝날 때 주사위가 4 이상이면 상태 이상이 낫는다.', hydration: '날씨가 비면 내 턴이 끝날 때 상태 이상이 낫는다.', baddreams: '상대 배틀 포켓몬이 잠들어 있으면, 상대 턴이 끝날 때 30 피해를 준다.', corrosion: '독과 강철 타입도 독에 걸리게 한다. 독에 걸린 상대에게 주는 피해가 20 늘어난다.', healer: '벤치에 있는 동안 내 턴이 끝날 때 배틀 포켓몬의 HP를 10 회복한다.', steelworker: '강철 기술도 같은 타입 기술로 친다. 강철 기술의 피해가 10 늘어난다.', transistor: '전기 기술의 피해가 20 늘어난다.', dragonsmaw: '드래곤 기술의 피해가 20 늘어난다.', plus: '벤치에 다른 전기 타입 포켓몬이 있으면 피해가 20 늘어난다.', minus: '벤치에 다른 전기 타입 포켓몬이 있으면 피해가 20 늘어난다.', liquidooze: '상대가 이 포켓몬에게서 HP를 빨아들이면 회복하는 대신 그만큼 피해를 받는다.', harvest: '날씨가 쾌청이면 내 턴이 끝날 때 HP를 20 회복한다. 아니어도 10 회복한다.', pickup: '배틀 자리에 나오면 카드를 1장 뽑는다.',
};
