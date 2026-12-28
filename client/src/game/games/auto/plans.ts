// 작전: chosen once at the start of a game. Each has a start HP and one rule of its own; a trainer is its face. 범용 ones fit any
// team; a 전문가's is tied to one type and is offered only in games where that type is in play.
export interface PlanDef {
  id: string; name: string; who: string; face: string; hp: number; text: string;
  /** on = always, press = a button (costs funds), drag = pressed, then a Pokemon chosen. */
  kind: 'on' | 'press' | 'drag'; type?: string; once?: true;
}
const G = (id: string, name: string, who: string, face: string, hp: number, kind: PlanDef['kind'], text: string, once?: true): PlanDef => ({ id, name, who, face, hp, kind, text, once });
/** The three shapes a 전문가's rule takes. */
const PRO = {
  a: { hp: 28, kind: 'on' as const, text: '{t} 포켓몬을 살 때마다 다음 라운드 자금 +1 (라운드마다 3까지).' },
  b: { hp: 24, kind: 'press' as const, text: '눌러 씀: 자금 1(쓸 때마다 1씩 비싸짐)로 지금 가게 등급까지의 {t} 포켓몬 하나를 얻음 (그 등급에 없으면 가장 낮은 등급의 것).' },
  c: { hp: 23, kind: 'on' as const, text: '라운드마다 처음 사는 {t} 포켓몬의 값이 1.' },
};
const E = (type: string, ko: string, who: string, face: string, shape: keyof typeof PRO): PlanDef => ({ id: 'pro:' + type, name: `${ko} 전문`, who, face, type, hp: PRO[shape].hp, kind: PRO[shape].kind, text: PRO[shape].text.replace('{t}', ko) + ` ${ko} 유대가 둘째 단계까지 깨어 있으면 그 축적이 2배로 쌓임.` });
export const PLANS: PlanDef[] = [
  G('wall', '든든한 버팀', '레드', 'red', 33, 'on', '고유 규칙이 없는 대신 HP가 가장 많음.'),
  G('mix', '다채로운 팀', '오박사', 'oak', 25, 'on', '깨어 있는 유대가 3 · 4 · 5가지 이상이면 모두의 공격과 HP +10 · 16 · 22%.'),
  G('save', '알뜰한 살림', '그린', 'blue', 27, 'on', '준비가 끝나도 남은 자금이 사라지지 않고, 5 이상 남기면 +1.'),
  G('fast', '빠른 승급', '목호', 'lance', 28, 'drag', '눌러 씀: 고른 포켓몬 하나를 바로 승급 (한 판에 한 번).', true),
  G('twin', '쌍둥이', '일목', 'will', 28, 'drag', '눌러 씀: 고른 포켓몬 하나를 지닌 도구째로 하나 더 만듦 (한 판에 한 번).', true),
  G('sweep', '싹쓸이', '시바', 'bruno', 25, 'press', '눌러 씀: 자금 9(라운드마다 1씩 싸져 3까지)로 가게에 진열된 포켓몬을 모두 얻음.'),
  G('crate', '보급 상자', '연구원', 'scientist', 22, 'on', '4 · 7 · 10라운드에, 필드에 가장 많은 유대의 포켓몬 셋 가운데 하나를 그냥 받음.'),
  E('Rock', '바위', '웅', 'brock', 'a'), E('Water', '물', '이슬', 'misty', 'b'), E('Electric', '전기', '마티스', 'surge', 'c'), E('Grass', '풀', '민화', 'erika', 'a'),
  E('Psychic', '에스퍼', '초련', 'sabrina', 'b'), E('Poison', '독', '독수', 'koga', 'c'), E('Fire', '불꽃', '강연', 'blaine', 'a'), E('Ground', '땅', '비주기', 'giovanni', 'b'),
  E('Ghost', '고스트', '유빈', 'morty', 'c'), E('Fighting', '격투', '사도', 'chuck', 'a'), E('Steel', '강철', '규리', 'jasmine', 'b'), E('Ice', '얼음', '류옹', 'pryce', 'c'),
  E('Dragon', '드래곤', '이향', 'clair', 'a'), E('Dark', '악', '카렌', 'karen', 'b'),
];
const BY = new Map(PLANS.map(p => [p.id, p]));
export const planOf = (id: string): PlanDef => BY.get(id)!;
export const isPlan = (id: unknown): id is string => typeof id === 'string' && BY.has(id);
/** What 전문가 shape a plan has ('' for a 범용 one). */
export const proShape = (id: string): '' | 'a' | 'b' | 'c' => { const p = planOf(id); if (!p?.type) return ''; return p.hp === 28 ? 'a' : p.hp === 24 ? 'b' : 'c'; };
/** The plans a game with these types offers. */
export const plansFor = (types: string[]) => PLANS.filter(p => !p.type || types.includes(p.type)).map(p => p.id);
/** 보급 상자: the rounds it brings a Pokemon. */
export const giftRounds = (quick?: boolean) => (quick ? [2, 4, 6] : [4, 7, 10]);
/** What a 작전 does, in words (in a 빠른 판 the boxes come sooner and 싹쓸이 gets cheaper faster). */
export const planText = (id: string, quick?: boolean) => (quick && id === 'crate' ? planOf(id).text.replace(giftRounds().join(' · '), giftRounds(true).join(' · ')) : quick && id === 'sweep' ? planOf(id).text.replace('자금 9(라운드마다 1씩', '자금 8(라운드마다 2씩') : planOf(id).text);
export const SWEEP_COST = (round: number) => Math.max(3, 9 - (round - 1));
