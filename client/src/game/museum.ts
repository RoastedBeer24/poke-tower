// 박물관 전시 (N1): finds from 지하대동굴 fill the 청동 박물관's halls, one hall per civilisation. A find is
// lent to the museum once you have dug one up (the dig log); a full hall earns a reward from the curator.
import type { Meta } from './types';
import { addMoney, bagOf } from './asdalBag';

export interface Hall { id: string; name: string; note: string; finds: string[]; won: number; items?: [string, number][] }
export const HALLS: Hall[] = [
  { id: 'babylon', name: '두물 왕국관', note: '점토와 별, 쐐기를 새긴 돌. 하늘을 적던 사람들의 방.', finds: ['light_clay', 'star_piece', 'odd_keystone', 'hard_stone'], won: 20000, items: [['ultraball', 5]] },
  { id: 'egypt', name: '모래강 왕국관', note: '태양의 돌과 무덤의 뼈. 모래강 가에서 바다를 건너온 것들.', finds: ['sun_stone', 'rare_bone', 'old_amber', 'oval_stone'], won: 20000, items: [['maxrevive', 2]] },
  { id: 'asdal', name: '아스달관', note: '하늘의 판. 아스달을 세운 이들이 탑에 새긴 여섯 장.', finds: ['flame_plate', 'splash_plate', 'zap_plate', 'meadow_plate', 'icicle_plate', 'iron_plate'], won: 50000, items: [['fullrestore', 5]] },
  { id: 'fossil', name: '화석관', note: '돌 속에 잠든 옛 포켓몬들.', finds: ['helix_fossil', 'dome_fossil', 'claw_fossil', 'root_fossil', 'skull_fossil', 'armor_fossil'], won: 30000, items: [['ultraball', 10]] },
];

export const donated = (meta: Meta) => meta.asdal?.museum ?? [];
export const foundOnce = (meta: Meta, id: string) => (meta.asdal?.dig?.log?.[id] ?? 0) > 0;
export const hallDone = (meta: Meta, h: Hall) => h.finds.every(f => donated(meta).includes(f));

/** Lend every find you have dug up and not yet lent. Returns the halls this completed (rewards given). */
export function donateAll(meta: Meta): { lent: string[]; halls: Hall[] } {
  const a = (meta.asdal ??= {});
  const before = HALLS.filter(h => hallDone(meta, h));
  const lent = HALLS.flatMap(h => h.finds).filter(f => foundOnce(meta, f) && !donated(meta).includes(f));
  a.museum = [...donated(meta), ...lent];
  const halls = HALLS.filter(h => hallDone(meta, h) && !before.includes(h));
  for (const h of halls) {
    addMoney(meta, h.won);
    const bag = bagOf(meta);
    for (const [id, n] of h.items ?? []) bag[id] = (bag[id] ?? 0) + n;
  }
  return { lent, halls };
}
