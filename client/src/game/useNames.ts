// Names of the admin statistics' usage keys (game/stats.ts `noteStat` / `noteUse`). A new counter gets its name here (tests/useNames.test.ts).
import { GAMES } from './games/common';
import { MODE_KO } from './growth';

export const USE_KO: Record<string, string> = {
  climbRuns: '탑 등반 (끝난 등반)', forge: '대장간 제작', forgeTop: '대장간 명품', orders: '대장간 주문·수리', engrave: '도구 각인', appraise: '원석 감정', appraiseRare: '원석 감정 (귀한 것)', masterpiece: '걸작 완성',
  scout: '스카우트 영입', scoutShiny: '스카우트 색이 다른 포켓몬', quiz: '퀴즈 정답', cryquiz: '울음소리 퀴즈 정답', bigwin: '큰 당첨 (5,000 TP+)', gp: '게임 포인트(GP) 획득', capsule: '캡슐 머신', prize: '경품 교환',
  harvest: '마이 하우스 수확', shipTp: '마이 하우스 출하 TP', dig: '발굴', vein: '광맥 채굴', stocks: '포켓 증권 거래', 'play:slots': '슬롯 회전',
  sighting: '야생 사진 찍기', sightShiny: '색이 다른 포켓몬 사진', ballThrow: '볼 던지기', catch: '야생 포획', catchShiny: '색이 다른 포켓몬 포획', catchLegend: '전설 포획', catchAlpha: '우두머리 포획', catchRoam: '배회 전설 포획',
  taxi: '아머까오 택시', dowse: '다우징', petfind: '동행 포켓몬 줍기', trip: '파견 원정', 'obstacle:rock': '금이 간 바위', 'obstacle:boulder': '커다란 바위', 'obstacle:bush': '빽빽한 덤불',
  spa: '화산 온천', dive: '잠수', seafind: '해저 보물', plantfind: '발전소 보물', refresh: '포켓리프레', poffin: '포핀 만들기', sandwich: '샌드위치 만들기', cook: '요리 만들기', giftSent: '친구 선물 보냄', giftGot: '친구 선물 받음',
  raid: '레이드 참가', raidWin: '레이드 승리', raidCatch: '레이드 포획', legend: '전설 보스전 승리', legendClean: '전설 보스전 무피해 승리', legendWin: '전설 보스전 이김', legendLose: '전설 보스전 짐',
  alphaWin: '우두머리 배틀 승리', alphaLose: '우두머리 배틀 패배', alphaMultiWin: '우두머리 배틀 (친구와) 승리', batch: '가공기 완성', smelt: '제련로 완성', cask: '숙성통 꺼내기', barn: '축사 생산물', mush: '버섯 따기', raceroom: '함께 보는 레이스 (마권을 산 경주)', cardroom: '친구 카드 테이블 판',
  'tcg:win': '카드 배틀 승리', 'tcg:loss': '카드 배틀 패배', 'tcg:hard': '카드 배틀 어려움 승리', 'tcg:pack': '카드 팩 열기', 'tcg:pack:pomona': '포모나팩 열기', 'tcg:pack:form': '폼체인지팩 열기', 'tcg:pack:alola': '알로라팩 열기', 'tcg:pack:galar': '가라르팩 열기', 'tcg:pack:hisui': '히스이팩 열기', 'tcg:pack:paldea': '팔데아팩 열기', 'tcg:pack:evil': '악의 조직팩 열기', 'tcg:deco': 'PCB 상점 구매', 'tcg:draft': '카드 배틀 골라 뽑아 대전', 'tcg:lesson': '카드 배틀 배우기', 'tcg:online': '카드 배틀 친구 대전', 'tcg:online:win': '카드 배틀 친구 대전 승리',
  'shaft': '깊은 갱도', 'shaft:online': '깊은 갱도 (함께)', 'shaftWin': '깊은 갱도 우두머리 승리', 'shaftLose': '깊은 갱도 우두머리 패배', 'raid:online': '레이드 (함께)', 'volley:online': '피카츄 배구 친구 대전', 'volley:online:win': '피카츄 배구 친구 대전 승리', 'partymini': '포켓몬 파티 미니게임', 'party:online': '포켓몬 파티 친구와 함께', 'party:online:win': '포켓몬 파티 친구와 함께 1등', 'maze:duo': '시공의 미궁 둘이서 통과', 'auto:duo': '오토배틀 협동 통과', 'maze:top': '시공의 미궁 난이도 5 통과', 'hide:online': '숨바꼭질 친구와 함께', 'hide:online:win': '숨바꼭질 친구와 함께 1등', 'rhythm:full': '리듬 스테이지 풀 콤보', 'rhythm:online': '리듬 스테이지 친구와 함께', 'rhythm:online:win': '리듬 스테이지 친구와 함께 1등', 'golf:online': '골프 친구와 함께', 'golf:online:win': '골프 친구와 함께 1등', 'golf:ace': '골프 홀인원', 'pleague:online': '퍼즐리그 친구 대전', 'pleague:online:win': '퍼즐리그 친구 대전 승리',
};
/** `play:<game>`, `clear:<game>`, `battle:<mode>` or one of the plain counters. */
export function useName(k: string): string {
  if (USE_KO[k]) return USE_KO[k];
  const [kind, id] = k.split(':'), game = (GAMES as Record<string, { name: string } | undefined>)[id ?? '']?.name;
  if (kind === 'play' && game) return `${game} 판`;
  if (kind === 'clear' && game) return `${game} 클리어`;
  if (kind === 'battle') return `${(MODE_KO as Record<string, string>)[id ?? ''] ?? id} 배틀`;
  return k;
}
