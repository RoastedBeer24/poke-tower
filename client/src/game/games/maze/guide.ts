// What a set of starting moves is like, in a few words for the hero picker: how easy it is to handle, from how far it strikes, what it lives by. The first is measured (guide.json, made by the MAZEGUIDE run in tests/maze.test.ts: how far a
// clumsy bot gets with it and how much it is hurt on the way), the others are read off the moves.
import { HEROES, lineOf, heroLine } from './boons';
import { mmove, type MMove } from './moves';
import EASE from '../../../data/mazeguide.json';

export type Ease = 0 | 1 | 2;
export const EASE_KO = ['다루기 쉬움', '보통', '손이 많이 감'] as const;
export type Reach = 'near' | 'far' | 'both'; export type Style = 'up' | 'guard' | 'heal' | 'ail' | 'hit';
export const REACH_KO: Record<Reach, string> = { near: '가까이서', far: '멀리서', both: '가까이 · 멀리' };
export const STYLE_KO: Record<Style, [string, string]> = {
  up: ['능력치형', '능력치가 오른 동안 몰아치세요. 방에 들어서자마자 먼저 쓰고, 다시 찰 때마다 또 써요.'], guard: ['방어형', '맞을 것 같을 때 막는 기술을 써요. 버티면서 천천히 이기는 묶음이에요.'], heal: ['회복형', 'HP를 스스로 채울 수 있어서 오래 버텨요. 다쳤을 때 회복이 되는 기술을 아껴 두세요.'],
  ail: ['상태 이상형', '상태 이상을 먼저 걸고 나머지 기술로 때려요. 적이 많은 방에서 힘을 내요.'], hit: ['공격형', '세 기술이 모두 공격이에요. 쓸 수 있게 되는 대로 이어서 쓰면 돼요.'],
};
const isFar = (m: MMove) => !m.contact && m.way !== 'dash';
export interface SetGuide { ease: Ease; reach: Reach; style: Style }
export function guideOf(line: string): SetGuide {
  const L = heroLine(line), n = Math.min(lineOf(line)[1], L.sets.length - 1), l = L.sets[n]!.m.map(id => mmove(id)).filter((m): m is MMove => !!m), hits = l.filter(m => m.dmg > 0), far = hits.filter(isFar).length, sum = (o?: Partial<Record<string, number>> | null) => Object.values(o ?? {}).reduce((a: number, b) => a + (b ?? 0), 0);
  const reach: Reach = far === hits.length ? 'far' : far === 0 ? 'near' : 'both', up = l.find(m => m.dmg <= 0 && sum(m.self) > 0), style: Style = l.some(m => m.guard) || (up && !up.self?.atk && !up.self?.spe) ? 'guard' : up ? 'up' : l.some(m => m.heal || m.drain) ? 'heal' : l.some(m => m.dmg <= 0) || l.filter(m => m.ail && m.ailP >= 0.3).length > 1 ? 'ail' : 'hit';
  return { ease: ((EASE as Record<string, number>)[n ? `${L.id}:${n}` : L.id] ?? 1) as Ease, reach, style };
}
export const ALL_SETS = HEROES.flatMap(h => h.sets.map((_, n) => (n ? `${h.id}:${n}` : h.id)));
