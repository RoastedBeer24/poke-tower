// 포켓몬 카드 게임: what the cards are. The 200 Pokemon come out of the game's own numbers (src/data/tcgcards.json, made by tools/tcgcards.ts), the 30 트레이너스 are written here. No picture, frame or text of the real card game: Pokemon sprites in our own frame, effects of our own.
import data from '../../../data/tcgcards.json';
import { koAbility, koMove, koSpecies } from '../../dex';

export type En = 'G' | 'R' | 'W' | 'L' | 'P' | 'F' | 'D' | 'M';
export type CardType = En | 'N' | 'C';
export const ENERGY: En[] = ['G', 'R', 'W', 'L', 'P', 'F', 'D', 'M'];
export const TYPE_KO: Record<CardType, string> = { G: '풀', R: '불꽃', W: '물', L: '번개', P: '초', F: '격투', D: '악', M: '강철', N: '드래곤', C: '무색' };
/** the game's own type symbol that stands for each */
export const TYPE_SYM: Record<CardType, string> = { G: 'Grass', R: 'Fire', W: 'Water', L: 'Electric', P: 'Psychic', F: 'Fighting', D: 'Dark', M: 'Steel', N: 'Dragon', C: 'Normal' };
export const TYPE_COLOR: Record<CardType, [string, string]> = { G: ['#4f9a48', '#cfe8c4'], R: ['#c9502e', '#f8d6bf'], W: ['#3a7fc0', '#c8e2f5'], L: ['#c79a1c', '#faecb4'], P: ['#8d57a8', '#e8d3f0'], F: ['#a4623a', '#eed6c0'], D: ['#454a63', '#cdd0de'], M: ['#6c7d8c', '#dde5ea'], N: ['#8c7a2b', '#ece2b2'], C: ['#8b8579', '#efece4'] };
export interface Fx { hits?: number; quick?: number; crit?: number; hurt?: number; hex?: number; avenge?: number; bare?: number; mine?: number; theirs?: number; pack?: number; fresh?: number; grow?: number; heal?: number; mend?: number; team?: number; me?: number; all?: number; spread?: number; rest?: number; burnE?: number; soft?: number; soften?: number; weaken?: number; trap?: number; drag?: number; out?: number; knock?: number; par?: number; slp?: number; psn?: number; brn?: number; conf?: number; tri?: number; pierce?: number; draw?: number }
export interface Atk { m: string; c: string; d: number; x?: Fx }
export interface PokeCard { id: string; t: CardType; hp: number; s: 0 | 1 | 2; f?: string; w?: En; r: 1 | 2 | 3 | 4; a: Atk[]; ab?: string; r2: number; two?: 1; en: string }
export const POKE = data as unknown as PokeCard[];
const BY = new Map(POKE.map(c => [c.id, c]));
export const poke = (id: string): PokeCard => BY.get(id)!;
export const isPoke = (id: string) => BY.has(id);
export const evolvesTo = (id: string) => POKE.filter(c => c.f === id);

/** what a trainer card is aimed at: nothing, one of mine (0 = in front, 1-3 = bench), one of my bench, one of the other's bench */
export type Aim = 'none' | 'own' | 'bench' | 'foe';
export interface Trainer { id: string; k: 'item' | 'tool' | 'sup'; name: string; text: string; r: 1 | 2 | 3; aim: Aim; /** the item's own icon, or the person's portrait */ pic: string }
const T = (id: string, k: Trainer['k'], name: string, r: Trainer['r'], aim: Aim, text: string, pic = id): Trainer => ({ id: `t:${id}`, k, name, r, aim, text, pic });
export const TRAINERS: Trainer[] = [
  T('pokeball', 'item', '몬스터볼', 1, 'none', '덱에서 기본 포켓몬 1장을 무작위로 손으로 가져온다.', 'poke-ball'), T('greatball', 'item', '슈퍼볼', 2, 'none', '덱에서 진화 포켓몬 1장을 무작위로 손으로 가져온다.', 'great-ball'),
  T('potion', 'item', '상처약', 1, 'own', '내 포켓몬 하나의 HP를 20 회복한다.'), T('superpotion', 'item', '좋은상처약', 2, 'own', '내 포켓몬 하나의 HP를 60 회복하고, 그 포켓몬의 에너지를 1개 버린다.', 'super-potion'),
  T('fullheal', 'item', '만병통치제', 1, 'none', '내 배틀 포켓몬의 상태 이상을 모두 고친다.', 'full-heal'), T('rarecandy', 'item', '이상한사탕', 2, 'own', '내 기본 포켓몬을 손에 있는 2진화 포켓몬으로 바로 진화시킨다. 이번 차례에 꺼낸 포켓몬에는 쓸 수 없다.', 'rare-candy'),
  T('xattack', 'item', '플러스파워', 1, 'none', '이번 차례에 내 배틀 포켓몬이 주는 데미지가 10 늘어난다.', 'x-attack'), T('xdefense', 'item', '디펜드업', 1, 'none', '다음 상대 차례에 내 배틀장의 포켓몬이 받는 데미지가 20 줄어든다.', 'x-defense'),
  T('xspeed', 'item', '스피드업', 1, 'none', '이번 차례에 후퇴에 드는 에너지가 2개 줄어든다.', 'x-speed'), T('redcard', 'item', '레드카드', 2, 'none', '상대는 손을 덱에 섞고 3장을 뽑는다.', 'red-card'),
  T('revive', 'item', '기력의조각', 2, 'none', '버린 카드에서 포켓몬 1장을 무작위로 손으로 가져온다.'), T('ether', 'item', 'PP에이드', 2, 'bench', '고른 벤치 포켓몬의 에너지 1개를 배틀 포켓몬에게 옮긴다.'),
  T('leftovers', 'tool', '먹다남은음식', 2, 'own', '배틀장에 있으면, 내 차례가 끝날 때마다 HP를 10 회복한다.'), T('rockyhelmet', 'tool', '울퉁불퉁멧', 2, 'own', '배틀장에서 기술의 데미지를 받으면, 공격한 포켓몬에게 20 데미지를 준다.', 'rocky-helmet'),
  T('focussash', 'tool', '기합의띠', 2, 'own', 'HP가 가득할 때 쓰러질 데미지를 받으면 HP 10으로 버틴다. 한 번 버티면 버린다.', 'focus-sash'), T('lifeorb', 'tool', '생명의구슬', 3, 'own', '기술의 데미지가 20 늘어난다. 데미지를 주는 기술을 쓸 때마다 자신도 10 데미지를 받는다.', 'life-orb'),
  T('assaultvest', 'tool', '돌격조끼', 2, 'own', '기술로 받는 데미지가 10 줄어든다.', 'assault-vest'), T('floatstone', 'tool', '가벼운돌', 1, 'own', '후퇴에 드는 에너지가 2개 줄어든다.', 'float-stone'),
  T('lumberry', 'tool', '리샘열매', 1, 'own', '상태 이상이 되면 바로 고치고 버린다.', 'lum-berry'), T('sitrusberry', 'tool', '자뭉열매', 1, 'own', 'HP가 절반 이하가 되면 40 회복하고 버린다.', 'sitrus-berry'),
  T('oak', 'sup', '오박사', 2, 'none', '손이 5장이 될 때까지 덱에서 뽑는다. 이미 4장 이상이면 1장을 뽑는다.'), T('brock', 'sup', '웅', 2, 'none', '다음 상대 차례에 내 포켓몬 모두가 기술로 받는 데미지가 20 줄어든다.'),
  T('misty', 'sup', '이슬', 2, 'bench', '내 배틀 포켓몬을 고른 벤치 포켓몬과 교대하고, 물러난 포켓몬의 HP를 20 회복한다.'), T('surge', 'sup', '마티스', 3, 'bench', '고른 벤치 포켓몬에게 에너지를 1개 더 붙인다.'),
  T('erika', 'sup', '민화', 2, 'none', '내 포켓몬 모두의 HP를 20씩 회복한다.'), T('sabrina', 'sup', '초련', 2, 'none', '상대의 손에서 1장을 무작위로 덱에 되돌리고, 나는 1장을 뽑는다.'),
  T('koga', 'sup', '독수', 2, 'none', '상대 배틀 포켓몬을 독 상태로 만든다.'), T('blaine', 'sup', '강연', 2, 'none', '이번 차례에 내 배틀 포켓몬이 주는 데미지가 30 늘어난다. 그 대신 그 포켓몬은 20 데미지를 받는다(HP가 20 이하면 쓸 수 없다).'),
  T('giovanni', 'sup', '비주기', 3, 'foe', '상대의 벤치 포켓몬 하나를 골라 배틀장으로 끌어낸다.'), T('red', 'sup', '레드', 3, 'none', '상대가 나보다 점수를 많이 얻었을 때만 쓸 수 있다. 덱에서 3장을 뽑는다.'),
];
const TR = new Map(TRAINERS.map(t => [t.id, t]));
export const trainer = (id: string): Trainer | undefined => TR.get(id);
export const ALL_CARDS: string[] = [...POKE.map(c => c.id), ...TRAINERS.map(t => t.id)];
export const isCard = (id: string) => BY.has(id) || TR.has(id);
export const cardName = (id: string) => TR.get(id)?.name ?? koSpecies(id);
export const rarityOf = (id: string): 1 | 2 | 3 | 4 => TR.get(id)?.r ?? BY.get(id)!.r;
export const RARITY_KO = ['', '보통', '고급', '희귀', '전설'];
export const KIND_KO = { item: '아이템', tool: '지니는 도구', sup: '서포터' } as const, STAGE_KO = ['기본', '1진화', '2진화'];

/** what an attack says besides its number */
export function fxText(x?: Fx): string {
  if (!x) return ''; const o: string[] = [], coin = (v: number | undefined, t: string) => (v ? (v < 1 ? `동전을 던져 앞면이면 ${t}` : t) : ''), add = (s: string) => { if (s) o.push(s); };
  if (x.hits) add(`동전을 ${x.hits}번 던져 앞면이 나온 수만큼 데미지를 준다.`); if (x.quick ?? x.crit) add(`동전을 던져 앞면이면 데미지 +${x.quick ?? x.crit}.`); if (x.hurt) add('이 포켓몬이 받은 데미지만큼 데미지가 늘어난다.');
  if (x.hex) add(`상대가 상태 이상이면 데미지 +${x.hex}.`); if (x.avenge) add(`지난 상대 차례에 데미지를 받았다면 데미지 +${x.avenge}.`); if (x.bare) add(`지니는 도구가 없으면 데미지 +${x.bare}.`); if (x.mine) add(`이 포켓몬에게 붙은 에너지 하나마다 데미지 +${x.mine}.`);
  if (x.theirs) add(`상대에게 붙은 에너지 하나마다 데미지 +${x.theirs}.`); if (x.pack) add(`내 벤치 포켓몬 하나마다 데미지 +${x.pack}.`); if (x.fresh) add(`HP가 가득하면 데미지 +${x.fresh}.`); if (x.pierce) add('데미지를 줄이는 효과를 무시한다.');
  if (x.grow) add(`다음 내 차례에 이 포켓몬의 데미지 +${x.grow}.`); if (x.heal) add(`이 포켓몬의 HP를 ${x.heal} 회복한다.`); if (x.mend) add(`가장 많이 다친 내 포켓몬의 HP를 ${x.mend} 회복한다.`); if (x.team) add(`내 포켓몬 모두의 HP를 ${x.team}씩 회복한다.`);
  if (x.me) add(`이 포켓몬도 ${x.me} 데미지를 받는다.`); if (x.all) add(`양쪽 벤치 포켓몬 모두에게 ${x.all} 데미지.`); if (x.spread) add(`상대 벤치 포켓몬 모두에게도 ${x.spread} 데미지.`); if (x.rest) add('다음 내 차례에는 기술을 쓸 수 없다.');
  if (x.burnE) add(`이 포켓몬의 에너지를 ${x.burnE}개 버린다.`); if (x.soft) add(`다음 상대 차례에 받는 데미지 +${x.soft}.`); if (x.soften) add(`다음 상대 차례에 받는 데미지 -${x.soften}.`); if (x.weaken) add(`다음 상대 차례에 상대 배틀 포켓몬이 주는 데미지 -${x.weaken}.`);
  if (x.trap) add('다음 상대 차례에 상대 배틀 포켓몬은 후퇴할 수 없다.'); if (x.drag) add('상대 배틀 포켓몬을 무작위 벤치 포켓몬과 교대시킨다.'); if (x.out) add('이 포켓몬을 벤치 포켓몬과 교대한다.'); if (x.knock) add('상대 배틀 포켓몬의 도구를 버린다.'); if (x.draw) add(`덱에서 ${x.draw}장 뽑는다.`);
  add(coin(x.par, '상대를 마비 상태로 만든다.')); add(coin(x.slp, '상대를 잠듦 상태로 만든다.')); add(coin(x.psn, '상대를 독 상태로 만든다.')); add(coin(x.brn, '상대를 화상 상태로 만든다.')); add(coin(x.conf, '상대를 혼란 상태로 만든다.'));
  if (x.tri) add('동전을 던져 앞면이면 상대를 마비, 독, 화상 가운데 하나로 만든다.'); return o.join(' ');
}
export const ABILITIES: Record<string, string> = {
  static: '배틀장에서 기술의 데미지를 받으면 동전을 던져, 앞면이면 공격한 포켓몬을 마비시킨다.', flamebody: '배틀장에서 기술의 데미지를 받으면 동전을 던져, 앞면이면 공격한 포켓몬을 화상 상태로 만든다.', effectspore: '배틀장에서 기술의 데미지를 받으면 동전을 던져, 앞면이면 공격한 포켓몬을 잠재운다.',
  roughskin: '배틀장에서 기술의 데미지를 받으면 공격한 포켓몬에게 20 데미지를 준다.', intimidate: '배틀장에 있는 동안 상대 배틀 포켓몬이 주는 데미지가 10 줄어든다.', levitate: '후퇴에 에너지가 들지 않는다.', runaway: '후퇴에 에너지가 들지 않는다.', naturalcure: '배틀장에서 벤치로 물러나면 HP를 30 회복한다.',
  blaze: 'HP가 절반 이하면 기술의 데미지가 30 늘어난다.', overgrow: 'HP가 절반 이하면 기술의 데미지가 30 늘어난다.', torrent: 'HP가 절반 이하면 기술의 데미지가 30 늘어난다.', swarm: 'HP가 절반 이하면 기술의 데미지가 30 늘어난다.', guts: '상태 이상이면 기술의 데미지가 40 늘어난다.',
  sturdy: 'HP가 가득할 때 기술로 쓰러질 데미지를 받아도 HP 10으로 버틴다.', thickfat: '불꽃 포켓몬과 물 포켓몬의 기술로 받는 데미지가 30 줄어든다.', moxie: '기술로 상대를 쓰러뜨릴 때마다 이 포켓몬의 데미지가 20씩 늘어난다.', magnetpull: '배틀장에 있는 동안 상대 배틀 포켓몬의 후퇴에 에너지가 1개 더 든다.',
  innerfocus: '잠듦, 마비, 혼란 상태가 되지 않는다.', pressure: '배틀장에 있는 동안, 에너지가 3개 이상 드는 상대의 기술에 에너지가 1개 더 든다.', clearbody: '기술로 받는 데미지가 10 줄어든다.', solidrock: '약점으로 늘어나는 데미지를 받지 않는다.', magicguard: '기술의 데미지 말고는 데미지를 받지 않는다.',
  synchronize: '상대 때문에 상태 이상이 되면 상대 배틀 포켓몬도 같은 상태가 된다.', serenegrace: '기술에서 던진 동전이 뒷면이면 한 번 다시 던진다.', disguise: '기술로 받는 데미지를 처음 한 번만 0으로 만든다.', battlearmor: '동전으로 늘어나는 데미지를 받지 않는다.', cursedbody: '배틀장에서 기술의 데미지를 받으면 동전을 던져, 앞면이면 공격한 포켓몬은 다음 차례에 기술을 쓸 수 없다.',
  technician: '적힌 데미지가 40 이하인 기술의 데미지가 20 늘어난다.', adaptability: '약점을 찌르면 데미지가 20 더 늘어난다.', baddreams: '배틀장에 있는 동안, 차례가 끝날 때마다 잠든 상대 배틀 포켓몬에게 20 데미지를 준다.', keeneye: '주는 데미지가 줄어들지 않는다.', hypercutter: '주는 데미지가 줄어들지 않는다.',
};
export const abilityName = (id: string) => koAbility(id), moveName = (id: string) => koMove(id);
