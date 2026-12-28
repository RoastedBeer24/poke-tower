// 사건 카드: before some rounds one of three is taken. Some give something at once, some change a rule for the rest of the game
// (`rule`: kept in the game's `rules`).
import { koType } from '../../dex';

export interface CardDef { id: string; name: string; text: string; rule?: true; needs?: string[]; up?: string[]; down?: string[] }
const W = (id: string, name: string, up: string[], down: string[]): CardDef => ({ id, name, rule: true, needs: [...up, ...down], up, down, text: `남은 판 동안 ${up.map(koType).join(' · ')} 유대의 축적이 2배로 쌓이고, ${down.map(koType).join(' · ')} 유대는 절반만 쌓임.` });
export const CARDS: CardDef[] = [
  { id: 'coins', name: '용돈', text: '이번 준비에 쓸 자금 +4.' },
  { id: 'tool', name: '도구 상자', text: '지금 가게 등급에 나오는 도구 하나를 받음.' },
  { id: 'friend', name: '새 동료', text: '필드에 가장 많은 타입의 포켓몬 하나를 받음 (가게보다 한 등급 위까지).' },
  { id: 'rolls', name: '단골 손님', text: '공짜 새로 고침 4번.' },
  { id: 'sale', name: '공사 할인', text: '가게 등급을 올리는 값 -3.' },
  { id: 'rest', name: '휴식', text: 'HP를 4 회복.' },
  { id: 'study', name: '특훈', text: '깨어 있는 유대의 축적이 모두 +6.' },
  W('sun', '쾌청', ['Fire', 'Grass'], ['Water', 'Ice']),
  W('rain', '비', ['Water', 'Electric'], ['Fire', 'Rock']),
  W('sand', '모래바람', ['Rock', 'Ground', 'Steel'], ['Grass', 'Fairy']),
  W('snow', '설경', ['Ice', 'Ghost'], ['Dragon', 'Flying']),
  W('moon', '달밤', ['Dark', 'Fairy', 'Psychic'], ['Fighting', 'Bug']),
  W('gale', '센바람', ['Flying', 'Dragon', 'Bug'], ['Poison', 'Normal']),
  { id: 'storm', name: '폭풍', rule: true, text: '남은 판 동안 나는 적이 늘지만, 한 마리도 놓치지 않고 막을 때마다 다음 라운드 자금 +1.' },
  { id: 'fog', name: '안개', rule: true, text: '남은 판 동안 적이 15% 느려지고, 내 포켓몬의 공격 속도도 8% 줄어듦.' },
  { id: 'horde', name: '대이동', rule: true, text: '남은 판 동안 적이 20% 많아지지만, 라운드에서 받는 TP +20%.' },
];
const BY = new Map(CARDS.map(c => [c.id, c]));
export const cardOf = (id: string): CardDef => BY.get(id)!;
export const isCard = (id: unknown): id is string => typeof id === 'string' && BY.has(id);
/** Rounds before which a card is taken. */
export const CARD_ROUNDS = [3, 7, 10], QUICK_CARDS = [3, 5];
export const cardRounds = (quick?: boolean) => (quick ? QUICK_CARDS : CARD_ROUNDS);
/** How fast a type's 축적 grows under the game's rules (weather cards). */
export function growRate(rules: string[], type: string): number { let k = 1; for (const r of rules) { const c = cardOf(r); if (c?.up?.includes(type)) k *= 2; if (c?.down?.includes(type)) k *= 0.5; } return k; }
