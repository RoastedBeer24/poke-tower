// 도구: bought from the shop's one item place, two to a Pokemon. Two of the same basic one become one 강화 도구 by themselves.
// They can't be sold: a Pokemon may hand one back to the item bench, and any may be thrown away (some do something when thrown).
// Numbers are [basic, 강화]. What an effect does in a fight is the arena's part (it reads `Held`).
import type { Grade } from './roster';

export interface Held { id: string; plus?: boolean }
export interface ItemDef { id: string; tier: Grade; text: string; n: [number, number]; m?: [number, number]; toss?: true; use?: 'promote'; cap?: true }
const I = (tier: Grade, id: string, text: string, n: [number, number], more: Partial<ItemDef> = {}): ItemDef => ({ id, tier, text, n, ...more });
export const ITEMS: ItemDef[] = [
  I(1, 'muscleband', '공격 +{n}%', [15, 25]),
  I(1, 'assaultvest', '특수방어 +{n}', [20, 35]),
  I(1, 'nugget', '버리면 자금 +{n}', [1, 2], { toss: true }),
  I(1, 'blankplate', '지닌 채로 버리면 그 포켓몬의 타입 유대 축적 +{n}', [3, 6], { toss: true }),
  I(1, 'lifeorb', '공격 +{n}%, 대신 초당 HP 1.5%를 잃음', [40, 60]),
  I(2, 'powerherb', '기술 게이지가 {n}% 빨리 참', [20, 35]),
  I(2, 'amuletcoin', '버리면 다음 라운드 자금 +{n}', [2, 4], { toss: true }),
  I(2, 'leftovers', '초당 HP {n}% 회복', [1.5, 2.5]),
  I(2, 'rockyhelmet', '막고 있는 적에게 맞을 때마다 최대 HP의 {n}%를 돌려줌', [4, 7]),
  I(3, 'widelens', '3칸 넘게 떨어진 적에게 주는 피해 +{n}%', [30, 50]),
  I(3, 'focussash', '공격 +{n}%. 처음 쓰러질 타격을 받으면 8초 동안 쓰러지지 않음', [25, 45]),
  I(3, 'scopelens', '급소율 +{n}%', [20, 35]),
  I(3, 'quickclaw', '공격 속도 +{n}', [20, 35]),
  I(4, 'maxrevive', '쓰러지면 HP 절반으로 바로 일어남 ({n}번)', [1, 2]),
  I(4, 'choiceband', '공격 +{n}%, 대신 기술을 쓰지 않음', [45, 70]),
  I(4, 'shellbell', '준 피해의 {n}%만큼 회복', [12, 20]),
  I(4, 'eviolite', '승급하지 않은 포켓몬의 HP와 방어 +{n}%', [50, 80]),
  I(4, 'expertbelt', '약점을 찌른 공격의 피해 +{n}%', [30, 50]),
  I(5, 'rarecandy', '쥐여 주면 그 포켓몬이 바로 승급 (쓰면 사라짐)', [0, 0], { use: 'promote' }),
  I(5, 'kingsrock', '공격이 {n}% 확률로 적을 0.6초 동안 멈춰 세움', [15, 25]),
  I(5, 'weaknesspolicy', 'HP가 절반 아래로 내려가면 공격과 공격 속도 +{n}%', [50, 80]),
  I(6, 'linkingcord', '필드에 선 포켓몬이 지니면 한 마리 더 세울 수 있음 (9마리)', [1, 1], { cap: true }),
  I(6, 'souldew', '지닌 포켓몬의 타입 유대가 라운드마다 축적 +{n}', [2, 4]),
];
const BY = new Map(ITEMS.map(i => [i.id, i]));
export const itemOf = (id: string): ItemDef => BY.get(id)!;
export const isItem = (id: unknown): id is string => typeof id === 'string' && BY.has(id);
/** Price by tier, and how many of each item a game holds. */
export const ITEM_PRICE = [0, 1, 2, 2, 3, 3, 4], ITEM_COPIES = [0, 4, 6, 7, 7, 7, 3];
export const itemNum = (h: Held) => itemOf(h.id).n[h.plus ? 1 : 0];
export const itemText = (h: Held) => itemOf(h.id).text.replace('{n}', String(itemNum(h)));
/** One item's number, summed over what a Pokemon holds (0 = it holds none). */
export const held = (items: Held[] | undefined, id: string) => (items ?? []).reduce((a, h) => a + (h.id === id ? itemNum(h) : 0), 0);
