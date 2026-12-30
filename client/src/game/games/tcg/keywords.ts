// 포켓몬 카드 배틀: the words every card uses in the same sense (owner's call, 2026-12: keywords). One place: the cards' texts (cards.ts), the marks and bubbles of ui/richText.ts ('tc'), the explanations under a card and the search by keyword. No imports: other games' windows load it too.
/** `also` = other forms of the word in a sentence; `find` = offered as a filter in the card book */
export interface Keyword { ko: string; tip: string; also?: string[]; find?: 1; /** only these forms are the keyword (the word alone means something else too) */ only?: string[] }
export const KEYWORDS: Keyword[] = [
  { ko: '선공', find: 1, tip: '상대의 대응 기술보다 먼저 나가서, 막히거나 되받아치이지 않아요. 사이코필드에서는 땅에 있는 상대에게 통하지 않아요.' },
  { ko: '대응', find: 1, tip: '내 턴에 준비해 두면, 상대 턴에 조건이 맞을 때 저절로 나가요.' },
  { ko: '필중', find: 1, tip: '빗나가지 않아요.' },
  { ko: '급소', find: 1, tip: 'd20이 20이면 급소에 맞아 피해가 1.5배가 돼요. 「급소 +1」마다 급소에 맞는 눈이 하나씩 늘어나요(19, 18…).' },
  { ko: '관통', find: 1, tip: '상대가 준비한 막는 기술과, 받는 피해를 줄이는 효과를 모두 무시해요.' },
  { ko: '연속', find: 1, tip: '주사위로 정한 횟수만큼 때려요. 1 · 2면 2번, 3 · 4면 3번, 5 · 6이면 4번이에요.' },
  { ko: '광역', find: 1, tip: '상대의 벤치 포켓몬 모두에게도 그만큼 피해를 줘요.' },
  { ko: '저격', find: 1, tip: '고른 상대 벤치 포켓몬 하나에게도 그만큼 피해를 줘요.' },
  { ko: '강화', find: 1, tip: '스택 1개마다 주는 피해 +10. 6스택까지 쌓이고, 벤치로 물러나면 사라져요.' },
  { ko: '약화', find: 1, tip: '스택 1개마다 다음 턴에 주는 피해 -10. 4스택까지 쌓이고, 그 턴이 끝나면 사라져요.' },
  { ko: '경감', find: 1, tip: '스택 1개마다 기술로 받는 피해 -10. 4스택까지 쌓이고, 벤치로 물러나면 사라져요.' },
  { ko: '흡수', find: 1, tip: '준 피해의 절반만큼 HP를 회복해요.' },
  { ko: '교대', find: 1, tip: '기술을 쓰고 나서 고른 벤치 포켓몬과 교체해요. PP도, 이번 턴의 교체 횟수도 들지 않아요.' },
  { ko: '끌어내기', find: 1, tip: '상대 배틀 포켓몬을 무작위 벤치 포켓몬과 교체시켜요.' },
  { ko: '속박', find: 1, tip: '다음 턴에 상대는 교체할 수 없어요.' },
  { ko: '반동', find: 1, tip: '기술을 쓴 자신도 그만큼 피해를 받아요.' },
  { ko: '재충전', find: 1, tip: '기술을 쓰고 나면 다음 내 턴에는 기술을 쓸 수 없어요.' },
  { ko: '빈틈', find: 1, tip: '다음 상대 턴에 받는 피해가 20 늘어나요.' },
  { ko: '자폭', find: 1, tip: '기술을 쓰고 나면 자신은 쓰러져요.' },
  { ko: '등장', find: 1, tip: '배틀 자리에 나올 때마다 한 번 일어나요.' },
  { ko: '접촉', tip: '몸이 닿는 기술이에요. 닿으면 일어나는 특성과 도구가 있어요.' },
  { ko: '부가 효과', tip: '피해를 주는 기술에 딸려 있는 상태 이상, 혼란, 풀죽음, 약화, PP 없애기예요.' },
  { ko: '상태 이상', tip: '독, 맹독, 화상, 마비, 잠듦, 얼음 중 하나만 걸려요. 뒤의 숫자는 스택 수예요. 벤치로 물러나면 나아요.' },
  { ko: '풀죽음', also: ['풀죽는다'], tip: '이번 내 턴에는 대응 기술을 준비할 수 없어요.' },
  { ko: '독', find: 1, only: ['독 2', '독이나', '독과 맹독'], tip: '내 턴이 끝날 때 스택 수 x 10 피해를 받아요. 다시 걸리면 1스택 늘어요(6까지).' },
  { ko: '맹독', find: 1, tip: '내 턴이 끝날 때 스택 수 x 10 피해를 받고, 스택이 1 늘어요(6까지).' },
  { ko: '화상', find: 1, tip: '주는 피해가 20 줄고, 내 턴이 끝날 때 20 피해를 받아요. 그때 주사위가 스택 수 이상이면 낫고, 아니면 스택이 1 줄어요.' },
  { ko: '마비', find: 1, tip: '기술을 쓸 때 주사위가 스택 수 이하면 실패해요. 다시 걸리면 1스택 늘어요(4까지).' },
  { ko: '잠듦', find: 1, tip: '기술을 쓸 수 없어요. 내 턴이 시작될 때 주사위가 스택 수 이상이면 깨고, 아니면 스택이 1 줄어요.' },
  { ko: '얼음', find: 1, only: ['얼음 5', '얼음 상태'], tip: '기술을 쓸 수 없어요. 내 턴이 시작될 때 주사위가 스택 수 이상이면 녹고, 아니면 스택이 1 줄어요. PP 2개를 내거나 불꽃 기술에 맞아도 녹아요.' },
  { ko: '혼란', find: 1, tip: '공격할 때 주사위가 스택 수 이하면 실패하고 자신이 30 피해를 받아요. 6이면 나아요. 다시 걸리면 1스택 늘어요(4까지).' },
  { ko: '같은 타입 기술', tip: '포켓몬과 타입이 같은 기술은 피해가 10 늘고, 다르면 10 줄어요.' },
];
const formsOf = (k: Keyword) => k.only ?? [k.ko, ...(k.also ?? [])];
export const KEY_OF = new Map(KEYWORDS.map(k => [k.ko, k]));
/** what richText.ts reads: 'form|form' -> its words */
export const TC_GLOSS: Record<string, string> = Object.fromEntries(KEYWORDS.map(k => [formsOf(k).join('|'), k.tip]));
/** the keywords in a text, in this list's order */
export const keysIn = (text: string): Keyword[] => KEYWORDS.filter(k => formsOf(k).some(w => new RegExp(`(?<![가-힣])${w}`).test(text)));
