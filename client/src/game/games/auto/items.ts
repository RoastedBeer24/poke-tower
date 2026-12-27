// 도구: bought from the shop's one item place, two to a Pokemon. Two of the same basic one in one place (the item bench, or one
// Pokemon) become one 강화 도구 by themselves. They can't be sold: a Pokemon may hand one back to the item bench, and any may be
// thrown away (some do something when thrown). Numbers are [basic, 강화]. What one does in a fight is effects.ts.
import type { Grade } from './roster';

export interface Held { id: string; plus?: boolean }
export interface ItemDef { id: string; tier: Grade; text: string; n: [number, number]; toss?: true; use?: 'promote'; cap?: true }
const I = (tier: Grade, id: string, text: string, n: [number, number], more: Partial<ItemDef> = {}): ItemDef => ({ id, tier, text, n, ...more });
export const ITEMS: ItemDef[] = [
  I(1, 'muscleband', '공격 +{n}%', [15, 25]),
  I(1, 'assaultvest', '받는 피해 -{n}%', [10, 18]),
  I(1, 'nugget', '버리면 자금 +{n}', [1, 2], { toss: true }),
  I(1, 'blankplate', '지닌 채로 버리면 그 포켓몬의 타입 유대 축적 +{n}', [3, 6], { toss: true }),
  I(1, 'lifeorb', '공격 +{n}%. 대신 다른 포켓몬의 치료를 받지 못함', [35, 55]),
  I(2, 'powerherb', '기술 위력 +{n}%', [20, 35]),
  I(2, 'amuletcoin', '버리면 다음 라운드 자금 +{n}', [2, 4], { toss: true }),
  I(2, 'leftovers', '1초마다 HP {n}% 회복', [1.5, 2.5]),
  I(2, 'rockyhelmet', '자신을 가까이서 때린 적에게 공격력의 {n}% 피해', [40, 70]),
  I(3, 'widelens', '떨어져 있는 적에게 주는 피해 +{n}%', [25, 40]),
  I(3, 'focussash', '공격 +{n}%. 쓰러질 타격을 한 번 HP 1로 버팀', [10, 25]),
  I(3, 'scopelens', '급소율 +{n}%', [20, 35]),
  I(3, 'quickclaw', '공격 속도 +{n}%', [20, 35]),
  I(4, 'maxrevive', '쓰러지면 잠시 뒤 제자리로 돌아옴 (라운드마다 {n}번)', [1, 2]),
  I(4, 'choiceband', '공격 +{n}%. 대신 받는 피해 +20%', [45, 70]),
  I(4, 'shellbell', '때릴 때마다 HP {n}% 회복', [2, 3.5]),
  I(4, 'eviolite', '승급하지 않은 포켓몬의 HP와 방어 +{n}%', [50, 80]),
  I(4, 'expertbelt', '자신과 같은 타입의 공격 +{n}%, 효과가 별로인 상대에게도 피해가 줄지 않음', [15, 30]),
  I(5, 'rarecandy', '건네면 그 포켓몬이 바로 승급 (쓰면 사라짐)', [1, 1], { use: 'promote' }),
  I(5, 'kingsrock', '맞은 적의 공격과 방어 -{n}% (3초)', [15, 25]),
  I(5, 'weaknesspolicy', 'HP가 절반 아래면 공격 +{n}%', [50, 80]),
  I(6, 'linkingcord', '필드에 있는 포켓몬이 지니면 필드에 하나 더 둘 수 있음', [1, 1], { cap: true }),
  I(6, 'souldew', '라운드마다 지닌 포켓몬의 타입 유대 축적 +{n}', [2, 4]),
];
const BY = new Map(ITEMS.map(i => [i.id, i]));
export const itemOf = (id: string): ItemDef => BY.get(id)!;
export const isItem = (id: unknown): id is string => typeof id === 'string' && BY.has(id);
/** Price by tier; copies of each in a game. */
export const ITEM_PRICE = [0, 1, 2, 2, 3, 3, 4], ITEM_COPIES = [0, 4, 6, 7, 7, 7, 3];
export const itemNum = (h: Held) => itemOf(h.id).n[h.plus ? 1 : 0];
export const itemText = (h: Held) => itemOf(h.id).text.replace('{n}', String(itemNum(h)));
/** The number of an item among those held (0 = not held; two of one add up). */
export const held = (items: Held[] | undefined, id: string) => (items ?? []).reduce((a, h) => a + (h.id === id ? itemNum(h) : 0), 0);
