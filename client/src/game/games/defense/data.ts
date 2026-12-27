// 타워 디펜스: what a run is made of besides its 소장품: 분대, 난이도, 층의 이변, 우연한 만남, the 우두머리 and the endings. All of it is this game's own.
import type { Pos } from '../front';
import type { Fx } from './relics';

export type TicketPos = Pos | 'any';
export interface Ticket { pos: TicketPos; /** 고급: only ★2-3, a ball cheaper */ high?: boolean }
export interface Squad { id: string; ko: string; text: string; tickets: Ticket[]; fx: Fx; /** 소장품 it starts with (drawn) */ relics?: number; lock?: string }
const T = (pos: TicketPos, high = false): Ticket => (high ? { pos, high } : { pos });
export const SQUADS: Squad[] = [
  { id: 'guide', ko: '길잡이 분대', text: '치우침 없는 편성. 몬스터볼 +2.', tickets: [T('vanguard'), T('sniper'), T('any', true)], fx: { balls: 2 } },
  { id: 'spear', ko: '선봉 분대', text: '뱅가드 · 가드의 배치 코스트 -1, 시작 배치 코스트 +4.', tickets: [T('vanguard'), T('guard'), T('sniper', true)], fx: { pos: { vanguard: { costCut: 1 }, guard: { costCut: 1 } }, cost0: 4 } },
  { id: 'wall', ko: '방벽 분대', text: '디펜더 · 메딕의 HP +12%. 목숨 최대치 +1.', tickets: [T('defender'), T('medic'), T('caster', true)], fx: { pos: { defender: { hp: 0.12 }, medic: { hp: 0.12 } }, maxLives: 1, lives: 1 } },
  { id: 'range', ko: '사격 분대', text: '스나이퍼 · 캐스터의 공격 +8%, 배치 코스트 -1.', tickets: [T('sniper'), T('caster'), T('any', true)], fx: { pos: { sniper: { atk: 0.08, costCut: 1 }, caster: { atk: 0.08, costCut: 1 } } }, lock: 'w1' },
  { id: 'trick', ko: '책략 분대', text: '서포터 · 스페셜리스트의 배치 코스트 -2, 재배치 대기 시간 -25%.', tickets: [T('supporter'), T('specialist'), T('vanguard', true)], fx: { pos: { supporter: { costCut: 2 }, specialist: { costCut: 2 } }, rules: { redeploy: -0.25 } }, lock: 'w1' },
  { id: 'trade', ko: '상단 분대', text: '코인 +6, 상인의 값 -20%.', tickets: [T('vanguard'), T('caster'), T('any', true)], fx: { coins: 6, shopK: -0.2 }, lock: 'w3' },
  { id: 'elite', ko: '소수 정예 분대', text: '편성 상한 -1. 대신 승급에 드는 몬스터볼 -1, 승급 2인 아군의 공격 +8%.', tickets: [T('guard', true), T('sniper', true), T('any')], fx: { cap: -1, promoCut: 1, top: { atk: 0.08 } }, lock: 'd2' },
  { id: 'relic', ko: '수집 분대', text: '소장품 둘을 들고 시작하고, 작전 보상의 선택지 +1.', tickets: [T('vanguard'), T('sniper'), T('any', true)], fx: { pick: 1 }, relics: 2, lock: 'r30' },
];
/** What each 난이도 adds to the ones below it. The foes' HP and attack are x(1 + 0.05 a step): x1.5 at 10. */
export const MAX_DIFF = 10;
export const DIFF_TEXT = ['제약 없음', '시작 몬스터볼 -1', '긴급 작전의 적 +15%', '목숨 -1', '상인의 값 +25%', '1층에도 층의 이변', '갈림길 셋째 칸의 작전이 모두 긴급 작전', '지휘 경험치 -15%', '목숨 -1', '우두머리의 HP +20%', '놓친 적이 목숨을 하나 더 깎음'];
export const foeK = (d: number) => 1 + 0.05 * d;

/** 층의 이변: one a floor (from the second on; from the first at 난이도 5). */
export interface Twist { id: string; ko: string; text: string; fx: Fx; /** read by waves.ts */ fly?: number; more?: number; bonus?: number }
export const TWISTS: Twist[] = [
  { id: 'calm', ko: '고요', text: '아무 일도 없습니다.', fx: {} },
  { id: 'fog', ko: '짙은 안개', text: '모두의 범위가 승급 0일 때의 넓이로 줄어듭니다. 작전마다 코인 +1.', fx: { rules: { rangeCut: 1 }, clean: 0 }, bonus: 1 },
  { id: 'gale', ko: '거센 바람', text: '날아다니는 적이 많이 섞여 옵니다.', fx: {}, fly: 1 },
  { id: 'harvest', ko: '풍년', text: '배치 코스트가 25% 빨리 찹니다.', fx: { rate: 0.25 } },
  { id: 'swarm', ko: '몰려드는 무리', text: '적이 20% 더 옵니다. 작전마다 코인 +1.', fx: {}, more: 0.2, bonus: 1 },
  { id: 'shell', ko: '단단한 껍질', text: '적의 방어 +25%.', fx: { foe: { def: 0.25 } } },
  { id: 'rage', ko: '성난 무리', text: '적의 공격 +15%, 지휘 경험치 +20%.', fx: { foe: { atk: 0.15 }, expK: 0.2 } },
  { id: 'swift', ko: '빠른 발', text: '적의 이동 속도 +12%.', fx: { foe: { spd: 0.12 } } },
  { id: 'narrow', ko: '좁은 진지', text: '배치 상한 -1, 대신 시작 배치 코스트 +8.', fx: { limit: -1, cost0: 8 } },
  { id: 'stars', ko: '별이 쏟아지는 밤', text: '난입 포켓몬이 나올 확률 +25%p.', fx: { bonus: 0.25 } },
  { id: 'thin', ko: '옅은 공기', text: '재배치 대기 시간 +40%, 대신 철수할 때 돌려받는 배치 코스트 +40%.', fx: { rules: { redeploy: 0.4, refund: 0.4 } } },
];

/** The 우두머리: who waits at the end of the second floor, at the end of the third (an ending each), and in the hidden floor. */
export const MID_BOSSES = ['entei', 'raikou', 'suicune'], FINAL_BOSSES = ['groudon', 'kyogre', 'rayquaza'], HIDDEN_BOSS = 'mewtwo';
export const ENDINGS: Record<string, { ko: string; text: string }> = {
  groudon: { ko: '대지의 끝', text: '갈라지던 땅이 잠잠해졌습니다.' }, kyogre: { ko: '바다의 끝', text: '끝없이 내리던 비가 그쳤습니다.' }, rayquaza: { ko: '하늘의 끝', text: '구름 위의 포효가 멎었습니다.' },
  mewtwo: { ko: '틈 너머', text: '뒤틀린 틈이 닫혔습니다. 이 길의 가장 깊은 곳까지 다녀왔습니다.' }, fall: { ko: '물러남', text: '지키던 곳이 뚫렸습니다.' },
};

/** What a choice gives (a minus takes). `relic`: 0 = any 소장품, 1-3 = of that tier; `lose` = one of your own at random; `up` = the lost one comes back a tier higher. */
export interface Get { coins?: number; balls?: number; lives?: number; maxLives?: number; exp?: number; relic?: 0 | 1 | 2 | 3; id?: string; ticket?: Ticket; promote?: number; lose?: boolean; up?: boolean; final?: string }
export interface Choice { ko: string; /** shown only when it can be paid: coins / balls a choice costs come from its `get`; these are needed besides */ need?: { relics?: number; lives?: number }; get?: Get; say?: string; /** chances: [share, what, words] */ roll?: [number, Get, string][] }
export interface TdEvent { id: string; ko: string; /** a Pokemon or an item shown beside the words */ pic: string; text: string; floors?: [number, number]; once?: boolean; choices: Choice[] }
const ev = (id: string, ko: string, pic: string, text: string, choices: Choice[], o: Partial<TdEvent> = {}): TdEvent => ({ id, ko, pic, text, choices, ...o });
const c = (ko: string, get: Get | undefined, say: string, o: Partial<Choice> = {}): Choice => ({ ko, get, say, ...o });
const roll = (ko: string, get: Get | undefined, rolls: [number, Get, string][], o: Partial<Choice> = {}): Choice => ({ ko, get, roll: rolls, ...o });
export const EVENTS: TdEvent[] = [
  ev('berrytree', '열매가 잔뜩 열린 나무', 'sitrusberry', '길가의 나무에 잘 익은 열매가 가지가 휘도록 달려 있습니다.', [c('나눠 먹는다', { lives: 1 }, '모두 기운을 차렸습니다.'), c('잘 싸서 챙겨 간다', { relic: 1 }, '쓸 만한 것이 섞여 있었습니다.'), c('포켓몬들에게 양보한다', { exp: 25 }, '포켓몬들이 한결 잘 따릅니다.')]),
  ev('cart', '뒤집힌 수레', 'nugget', '상인의 수레가 진창에 빠져 뒤집혀 있습니다. 주인은 보이지 않습니다.', [c('수레를 일으켜 둔다', { coins: 4 }, '돌아온 상인이 사례를 쥐여 주었습니다.'), roll('흩어진 물건을 살핀다', undefined, [[0.6, { relic: 1 }, '주인 없는 물건 하나를 주웠습니다.'], [0.4, { lives: -1 }, '수레가 무너지며 발이 깔렸습니다.']])]),
  ev('veteran', '은퇴한 트레이너', 'expshare', '모닥불 곁에 앉은 노인이 지나온 싸움 이야기를 들려주겠다고 합니다.', [c('끝까지 듣는다', { exp: 35 }, '배울 것이 많은 밤이었습니다.'), c('한 수 가르쳐 달라고 한다', { balls: -2, promote: 1 }, '노인의 손길에 한 마리가 눈에 띄게 달라졌습니다.'), c('인사만 하고 떠난다', { coins: 2 }, '노인이 노잣돈을 조금 쥐여 주었습니다.')]),
  ev('shrine', '이끼 낀 사당', 'sacredash', '숲속에 오래된 사당이 있습니다. 누가 다녀간 흔적은 없습니다.', [c('코인을 바친다', { coins: -4, maxLives: 1, lives: 1 }, '어깨가 가벼워졌습니다.'), roll('두 손을 모은다', undefined, [[0.5, { balls: 3 }, '사당 뒤에서 몬스터볼이 굴러 나왔습니다.'], [0.5, {}, '바람만 지나갔습니다.']]), c('그냥 지나친다', undefined, '갈 길이 멉니다.')]),
  ev('gambler', '떠돌이 승부사', 'amuletcoin', '동전을 굴리던 사내가 한 판 하자며 자리를 폅니다.', [roll('코인을 건다', { coins: -3 }, [[0.5, { coins: 8 }, '동전이 원하던 쪽으로 섰습니다.'], [0.5, {}, '건 코인을 잃었습니다.']]), roll('몬스터볼을 건다', { balls: -2 }, [[0.45, { balls: 6 }, '사내가 혀를 차며 볼을 내놓았습니다.'], [0.55, {}, '건 볼을 잃었습니다.']]), c('사양한다', undefined, '사내가 어깨를 으쓱했습니다.')]),
  ev('egg', '버려진 알', 'luckyegg', '풀숲 한가운데에 따뜻한 알 하나가 놓여 있습니다.', [c('데려가 품는다', { ticket: { pos: 'any' } }, '알에서 깨어난 포켓몬이 따라나섰습니다.'), c('보호소에 맡긴다', { coins: 3 }, '사례를 받았습니다.')]),
  ev('storm', '갑작스러운 폭풍', 'utilityumbrella', '하늘이 순식간에 어두워졌습니다. 건너편에 무언가 반짝입니다.', [c('폭풍을 뚫고 간다', { lives: -1, relic: 2 }, '흠뻑 젖었지만 손에 쥔 것이 있습니다.'), c('바위 밑에서 기다린다', { exp: 15 }, '기다리는 동안 대열을 가다듬었습니다.')]),
  ev('spa', '숨은 온천', 'heatrock', '바위틈에서 김이 오릅니다. 아무도 모르는 온천입니다.', [c('푹 쉰다', { lives: 2 }, '몸이 풀렸습니다.'), c('더운 김 속에서 훈련한다', { exp: 40 }, '땀을 뺀 만큼 손발이 맞습니다.')]),
  ev('collector', '수집가', 'bignugget', '주렁주렁 짐을 멘 사람이 가진 물건을 보여 달라고 합니다.', [c('소장품 하나를 판다', { lose: true, coins: 8 }, '값을 후하게 쳐 주었습니다.', { need: { relics: 1 } }), c('수집품 하나를 산다', { coins: -6, relic: 2 }, '보기 드문 물건입니다.'), c('구경만 한다', undefined, '눈이 즐거웠습니다.')]),
  ev('ballsmith', '볼 장인', 'ultraball', '규토리를 깎던 장인이 고개를 듭니다.', [c('코인을 주고 맞춘다', { coins: -3, balls: 3 }, '갓 만든 볼을 받았습니다.'), c('며칠 일을 거든다', { lives: -1, balls: 6 }, '손은 부르텄지만 볼이 넉넉합니다.'), c('지나친다', undefined, '망치 소리가 멀어집니다.')]),
  ev('rival', '길목의 라이벌', 'choiceband', '낯익은 얼굴이 길을 막고 섭니다.', [c('한 수 배운다', { balls: -3, promote: 1, exp: 20 }, '진 뒤에 남는 것이 있었습니다.'), roll('겨룬다', undefined, [[0.55, { coins: 6, exp: 20 }, '이겼습니다. 상대가 깨끗이 물러났습니다.'], [0.45, { lives: -1 }, '졌습니다. 상처가 남았습니다.']])]),
  ev('fog', '갈림길의 안개', 'smokeball', '안개 속으로 지름길처럼 보이는 길이 나 있습니다.', [roll('지름길로 간다', undefined, [[0.5, { relic: 1, coins: 3 }, '아무도 다니지 않은 길에 남은 것이 있었습니다.'], [0.5, { lives: -1 }, '한참을 헤맸습니다.']]), c('아는 길로 돌아간다', { exp: 10 }, '늦었지만 무사합니다.')]),
  ev('whisper', '한밤의 속삭임', 'spelltag', '잠결에 누가 부르는 소리가 들립니다. 따라오면 좋은 것을 주겠다고 합니다.', [c('따라간다', { maxLives: -1, relic: 3 }, '눈을 뜨니 낯선 물건을 쥐고 있었습니다. 어쩐지 기운이 없습니다.'), c('귀를 막는다', { balls: 1 }, '아침에 보니 머리맡에 볼이 하나 놓여 있었습니다.')]),
  ev('picnic', '피크닉 자리', 'honey', '누가 차려 놓고 간 자리에 먹을 것이 남아 있습니다.', [c('둘러앉아 먹는다', { lives: 1, exp: 15 }, '배가 든든합니다.'), c('재료를 챙겨 판다', { coins: 5 }, '제값을 받았습니다.')]),
  ev('dig', '발굴 현장', 'helixfossil', '땅을 파던 사람들이 일손이 모자란다고 합니다.', [roll('하루 거든다', undefined, [[0.4, { relic: 2 }, '흙 속에서 나온 것을 품삯으로 받았습니다.'], [0.6, { coins: 3 }, '품삯을 받았습니다.']]), c('나온 것을 산다', { coins: -5, relic: 2 }, '흙을 털어 보니 쓸 만합니다.')]),
  ev('scout', '스카우터', 'masterball', '눈매가 날카로운 사람이 좋은 포켓몬을 소개해 주겠다고 합니다.', [c('이름난 포켓몬을 소개받는다', { coins: -5, ticket: { pos: 'any', high: true } }, '고급 영입권을 받았습니다.'), c('아무나 소개받는다', { coins: -2, ticket: { pos: 'any' } }, '영입권을 받았습니다.'), c('사양한다', undefined, '명함만 받았습니다.')]),
  ev('hurt', '다친 포켓몬', 'potion', '길가에 다친 포켓몬이 웅크리고 있습니다.', [c('볼에 넣어 보살핀다', { balls: -1, ticket: { pos: 'medic' }, exp: 10 }, '낫자마자 곁을 떠나지 않습니다.'), c('약을 발라 주고 보낸다', { coins: -2, lives: 1 }, '돌아보며 몇 번이고 울었습니다.'), c('지나친다', undefined, '마음이 무겁습니다.')]),
  ev('bridge', '무너진 다리', 'ironball', '골짜기를 건너는 다리가 끊겨 있습니다.', [c('고쳐서 건넌다', { coins: -3, exp: 45 }, '함께 일하며 손발이 맞아 갑니다.'), roll('헤엄쳐 건넌다', undefined, [[0.7, { exp: 20 }, '무사히 건넜습니다.'], [0.3, { lives: -1 }, '물살에 휩쓸렸습니다.']])]),
  ev('chest', '잠긴 상자', 'relicgold', '덩굴에 덮인 상자가 있습니다. 자물쇠가 녹슬었습니다.', [roll('부순다', undefined, [[0.5, { coins: 7 }, '코인이 쏟아졌습니다.'], [0.3, { relic: 1 }, '안에 든 것은 멀쩡합니다.'], [0.2, { lives: -1 }, '튄 조각에 다쳤습니다.']]), c('열쇠공을 부른다', { coins: -3, relic: 1 }, '깔끔하게 열렸습니다.')]),
  ev('mirror', '이상한 거울', 'brightpowder', '비친 모습이 조금씩 다릅니다. 손에 든 것도 달라 보입니다.', [c('소장품 하나를 비춰 본다', { lose: true, up: true }, '거울에서 꺼낸 것은 다른 물건이었습니다.', { need: { relics: 1 } }), c('깨뜨린다', { coins: 3 }, '조각 사이에 코인이 끼어 있었습니다.')]),
  ev('meteor', '별똥별', 'starpiece', '밤하늘에 긴 꼬리가 지나갑니다.', [roll('소원을 빈다', undefined, [[0.34, { balls: 4 }, '주머니가 묵직해졌습니다.'], [0.33, { coins: 6 }, '발밑에 코인이 떨어져 있었습니다.'], [0.33, { lives: 1 }, '몸이 가벼워졌습니다.']]), c('떨어진 조각을 찾는다', { relic: 1 }, '아직 따뜻한 조각을 주웠습니다.')]),
  ev('bandits', '길을 막는 무리', 'blackglasses', '험상궂은 무리가 통행료를 내라고 합니다.', [c('통행료를 낸다', { coins: -4 }, '무리가 길을 비켰습니다.'), roll('쫓아낸다', undefined, [[0.6, { coins: 5, exp: 20 }, '무리가 떨어뜨리고 간 것을 주웠습니다.'], [0.4, { lives: -1 }, '쫓아내긴 했지만 다쳤습니다.']]), c('몬스터볼을 내준다', { balls: -2 }, '무리가 볼을 챙겨 사라졌습니다.')]),
  ev('fair', '마을 축제', 'ribbonsweet', '작은 마을에 축제가 한창입니다.', [c('구경한다', { exp: 20 }, '모두 즐거워합니다.'), c('노점에서 산다', { coins: -3, relic: 1 }, '마음에 드는 것을 골랐습니다.'), roll('경품을 뽑는다', { coins: -2 }, [[0.3, { relic: 2 }, '큰 상에 걸렸습니다.'], [0.7, { balls: 1 }, '참가상으로 볼을 받았습니다.']])]),
  ev('dojo', '수련장', 'blackbelt', '기합 소리가 담장 밖까지 들립니다.', [c('단련을 청한다', { balls: -2, promote: 1 }, '한 마리가 수련을 마치고 돌아왔습니다.'), c('담 너머로 구경한다', { exp: 25 }, '보는 것만으로도 배웁니다.')]),
  ev('spring', '맑은 샘', 'freshwater', '바위 사이에서 찬물이 솟습니다.', [c('목을 축인다', { lives: 1 }, '정신이 맑아졌습니다.'), c('볼을 씻어 손질한다', { balls: 2 }, '못 쓰게 된 줄 알았던 볼이 살아났습니다.')]),
  ev('scholar', '연구원', 'wiseglasses', '수첩을 든 연구원이 이 근처를 조사하고 있습니다.', [c('조사를 돕는다', { exp: 30 }, '덕분에 이 땅을 더 잘 알게 되었습니다.'), c('소장품을 표본으로 내준다', { lose: true, balls: 5 }, '연구원이 볼로 값을 치렀습니다.', { need: { relics: 1 } })]),
  ev('rockfall', '낙석', 'hardstone', '길에 돌무더기가 쏟아져 있습니다.', [roll('치우고 지나간다', undefined, [[0.75, { coins: 4, exp: 20 }, '돌 밑에 누가 흘린 코인이 있었습니다.'], [0.25, { lives: -1 }, '돌이 한 번 더 굴렀습니다.']]), c('멀리 돌아간다', undefined, '시간은 걸렸지만 무사합니다.')]),
  ev('guest', '가면을 쓴 손님', 'oddkeystone', '가면을 쓴 손님이 낡은 쐐기돌을 내밉니다. 「끝을 본 뒤에도 더 가고 싶다면.」', [c('값을 치르고 받는다', { coins: -6, id: 'oddkeystone' }, '쐐기돌이 손안에서 희미하게 웁니다.'), c('사양한다', { coins: 3 }, '손님이 코인 몇 닢을 두고 사라졌습니다.')], { floors: [2, 3], once: true }),
  ev('twins', '쌍둥이의 수수께끼', 'twistedspoon', '똑같이 생긴 두 아이가 수수께끼를 냅니다.', [roll('답한다', undefined, [[0.5, { relic: 1 }, '맞혔습니다. 아이들이 아끼던 것을 내줍니다.'], [0.5, { exp: 15 }, '틀렸습니다. 그래도 즐거웠습니다.']]), c('모르는 척한다', { coins: 2 }, '아이들이 깔깔 웃으며 코인을 쥐여 줍니다.')]),
  ev('beacon', '꺼진 등대', 'lightclay', '바닷가 등대에 불이 꺼져 있습니다.', [c('불을 밝힌다', { coins: -2, exp: 30, balls: 1 }, '멀리서 뱃고동이 답합니다.'), c('안에서 쉬어 간다', { lives: 1 }, '바람을 피해 눈을 붙였습니다.')]),
  ev('altar', '세 갈래 제단', 'redorb', '땅과 바다와 하늘을 새긴 제단입니다. 손을 얹는 쪽으로 길이 바뀝니다.', [c('땅에 손을 얹는다', { final: 'groudon' }, '발밑이 울립니다.'), c('바다에 손을 얹는다', { final: 'kyogre' }, '멀리서 파도 소리가 들립니다.'), c('하늘에 손을 얹는다', { final: 'rayquaza' }, '구름이 갈라집니다.'), c('손대지 않는다', { exp: 15 }, '길은 그대로입니다.')], { floors: [3, 3], once: true }),
  ev('swap', '교환을 청하는 아이', 'pearl', '아이가 가진 것을 바꾸자고 조릅니다.', [c('볼 둘을 코인으로 바꾼다', { balls: -2, coins: 5 }, '아이가 볼을 받고 좋아합니다.'), c('코인으로 볼을 산다', { coins: -4, balls: 3 }, '아이의 주머니에서 볼이 나왔습니다.'), c('다음에 하자고 한다', undefined, '아이가 손을 흔듭니다.')]),
  ev('sleeper', '길을 막고 자는 포켓몬', 'pokeflute', '커다란 포켓몬이 길 한가운데에서 자고 있습니다.', [roll('흔들어 깨운다', undefined, [[0.5, { ticket: { pos: 'defender' } }, '눈을 뜨더니 따라나섭니다.'], [0.5, { lives: -1 }, '잠결에 휘두른 팔에 맞았습니다.']]), c('먹을 것으로 꾄다', { coins: -2, ticket: { pos: 'defender' } }, '배를 채우고는 따라나섭니다.'), c('깰 때까지 기다린다', { exp: 10 }, '한참 뒤에야 길이 열렸습니다.')]),
  ev('camp', '버려진 야영지', 'kingsrock', '불 꺼진 야영지에 짐이 그대로 남아 있습니다.', [c('쓸 만한 것을 챙긴다', { relic: 1 }, '주인이 돌아올 것 같지는 않습니다.'), c('하룻밤 묵는다', { lives: 1, exp: 10 }, '오랜만에 지붕 아래에서 잤습니다.')]),
];
export const EVENT: Record<string, TdEvent> = Object.fromEntries(EVENTS.map(e => [e.id, e]));
