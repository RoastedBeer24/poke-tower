// 비밀기지 (지하대동굴, down the old ladder): Emerald's Red Cave secret base, decorated with Emerald's dolls and
// cushions (overworld sprites, tools/town/sprites.py). Decorations and held items come from the 구슬 상인 for spheres.
// Your layout goes up with your trainer card so friends can drop by. State: meta.asdal.base.
import type { Meta } from './types';
import { paySpheres, type Sphere } from './dig';

export interface Decor { id: string; name: string; big?: boolean; cost: Partial<Record<Sphere, number>> }
const doll = (id: string, name: string, cost: Partial<Record<Sphere, number>>, big = false): Decor => ({ id, name, cost, ...(big ? { big } : {}) });
export const DECOR: Decor[] = [
  doll('pikachu_doll', '피카츄 인형', { red: 6 }), doll('pichu_doll', '피츄 인형', { red: 4, pale: 1 }), doll('marill_doll', '마릴 인형', { blue: 6 }),
  doll('jigglypuff_doll', '푸린 인형', { red: 3, pale: 2 }), doll('clefairy_doll', '삐삐 인형', { red: 3, pale: 2 }), doll('ditto_doll', '메타몽 인형', { green: 4, pale: 2 }),
  doll('togepi_doll', '토게피 인형', { pale: 4 }), doll('skitty_doll', '에나비 인형', { red: 5 }), doll('swablu_doll', '파비코 인형', { blue: 5 }),
  doll('treecko_doll', '나무지기 인형', { green: 6 }), doll('torchic_doll', '아차모 인형', { red: 6 }), doll('mudkip_doll', '물짱이 인형', { blue: 6 }),
  doll('chikorita_doll', '치코리타 인형', { green: 6 }), doll('cyndaquil_doll', '브케인 인형', { red: 6 }), doll('totodile_doll', '리아코 인형', { blue: 6 }),
  doll('meowth_doll', '나옹 인형', { pale: 3, red: 2 }), doll('kecleon_doll', '켈리몬 인형', { green: 5 }), doll('duskull_doll', '해골몽 인형', { blue: 3, green: 3 }),
  doll('azurill_doll', '루리리 인형', { blue: 4 }), doll('wynaut_doll', '마자 인형', { blue: 4 }), doll('baltoy_doll', '오뚝군 인형', { green: 4, red: 2 }),
  doll('gulpin_doll', '꼴깍몬 인형', { green: 4 }), doll('lotad_doll', '연꽃몬 인형', { green: 4 }), doll('seedot_doll', '도토링 인형', { green: 4 }),
  doll('smoochum_doll', '뽀뽀라 인형', { red: 3, pale: 2 }),
  doll('ball_cushion', '볼 쿠션', { red: 2 }), doll('pika_cushion', '피카 쿠션', { red: 3 }), doll('round_cushion', '동글 쿠션', { pale: 2 }),
  doll('kiss_cushion', '키스 쿠션', { red: 3 }), doll('zigzag_cushion', '지그재그 쿠션', { green: 2 }), doll('spin_cushion', '회오리 쿠션', { blue: 3 }),
  doll('diamond_cushion', '다이아 쿠션', { pale: 3 }), doll('grass_cushion', '풀 쿠션', { green: 3 }), doll('fire_cushion', '불꽃 쿠션', { red: 3 }),
  doll('water_cushion', '물 쿠션', { blue: 3 }),
  doll('big_snorlax_doll', '큰 잠만보 인형', { green: 15, pale: 5 }, true), doll('big_lapras_doll', '큰 라프라스 인형', { blue: 15, pale: 5 }, true),
  doll('big_charizard_doll', '큰 리자몽 인형', { red: 15, prism: 2 }, true), doll('big_venusaur_doll', '큰 이상해꽃 인형', { green: 15, prism: 2 }, true),
  doll('big_blastoise_doll', '큰 거북왕 인형', { blue: 15, prism: 2 }, true), doll('big_wailmer_doll', '큰 고래왕자 인형', { blue: 12 }, true),
  doll('big_rhydon_doll', '큰 코뿌리 인형', { red: 8, green: 8 }, true), doll('big_regirock_doll', '큰 레지락 인형', { red: 10, prism: 4 }, true),
  doll('big_regice_doll', '큰 레지아이스 인형', { blue: 10, prism: 4 }, true), doll('big_registeel_doll', '큰 레지스틸 인형', { pale: 8, prism: 4 }, true),
];
export const decor = (id: string) => DECOR.find(d => d.id === id);

/** Held items the trader swaps for spheres (into your item bag, for box Pokémon). */
export const TRADE_ITEMS: { id: string; name: string; cost: Partial<Record<Sphere, number>> }[] = [
  { id: 'hardstone', name: '딱딱한돌', cost: { green: 6 } }, { id: 'charcoal', name: '목탄', cost: { red: 6 } }, { id: 'mysticwater', name: '신비의물방울', cost: { blue: 6 } },
  { id: 'miracleseed', name: '기적의씨', cost: { green: 6 } }, { id: 'quickclaw', name: '선제공격손톱', cost: { blue: 8, pale: 2 } },
  { id: 'shellbell', name: '조개껍질방울', cost: { pale: 8 } }, { id: 'scopelens', name: '초점렌즈', cost: { red: 8, pale: 2 } },
  { id: 'lightclay', name: '빛의점토', cost: { pale: 6, green: 4 } }, { id: 'leftovers', name: '먹다남은음식', cost: { green: 12, prism: 2 } },
  { id: 'lifeorb', name: '생명의구슬', cost: { red: 12, prism: 3 } },
];

export interface BaseItem { id: string; x: number; y: number }
export interface BaseSave { items: BaseItem[]; owned: Record<string, number> }
export const baseOf = (meta: Meta): BaseSave => { const a = (meta.asdal ??= {}); return (a.base ??= { items: [], owned: {} }); };
export const MAX_DECOR = 16;

export function buyDecor(meta: Meta, id: string): boolean {
  const d = decor(id);
  if (!d || !paySpheres(meta, d.cost)) return false;
  const b = baseOf(meta);
  b.owned[id] = (b.owned[id] ?? 0) + 1;
  return true;
}
export function buyItem(meta: Meta, id: string): boolean {
  const it = TRADE_ITEMS.find(x => x.id === id);
  if (!it || !paySpheres(meta, it.cost)) return false;
  const bag = (meta.itemBag ??= {});
  bag[id] = (bag[id] ?? 0) + 1;
  return true;
}
/** Owned but not yet placed. */
export const spare = (b: BaseSave, id: string) => (b.owned[id] ?? 0) - b.items.filter(i => i.id === id).length;
export function placeDecor(meta: Meta, id: string, x: number, y: number): boolean {
  const b = baseOf(meta);
  if (spare(b, id) <= 0 || b.items.length >= MAX_DECOR || b.items.some(i => i.x === x && i.y === y)) return false;
  b.items.push({ id, x, y });
  return true;
}
export function removeDecor(meta: Meta, i: number) { baseOf(meta).items.splice(i, 1); }
