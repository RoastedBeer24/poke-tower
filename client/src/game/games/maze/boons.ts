// 시공의 미궁: what makes every run different. 주얼 (six of each of the eighteen types, up to Lv.3; three different ones of a type = 공명), 합체 (two types together), 희귀 주얼 (one a run: it changes how one plays),
// held items (never used up) and the heroes' own abilities and starting moves.
// Only words and numbers here; engine.ts asks for them by id where they matter (`lv(h, 'fire1')`).
export type GemType = 'fire' | 'water' | 'grass' | 'electric' | 'ice' | 'psychic' | 'fighting' | 'poison' | 'ghost' | 'flying' | 'rock' | 'dark' | 'normal' | 'bug' | 'ground' | 'steel' | 'dragon' | 'fairy';
/** How many 주얼 a type has. */
export const PER_TYPE = 6;
export const GEM: Record<GemType, { ko: string; type: string; el: string; res: string }> = {
  fire: { ko: '불꽃', type: 'Fire', el: 'fire', res: '화상이 8번까지 겹치고 두 배 빨리 타오른다.' }, water: { ko: '물', type: 'Water', el: 'water', res: '물결의 피해와 물의 베일이 두 배가 된다.' },
  grass: { ko: '풀', type: 'Grass', el: 'grass', res: '씨앗이 가까운 적에게 옮겨붙고, 모든 회복이 50% 늘어난다.' }, electric: { ko: '전기', type: 'Electric', el: 'volt', res: '번개가 세 마리까지 이어진다.' },
  ice: { ko: '얼음', type: 'Ice', el: 'ice', res: '얼어붙은 적이 쓰러지거나 녹을 때 산산이 부서지며 둘레에 큰 피해를 준다.' }, psychic: { ko: '에스퍼', type: 'Psychic', el: 'psy', res: '사념의 구슬이 두 배로 나온다.' },
  fighting: { ko: '격투', type: 'Fighting', el: 'fight', res: '열 번 맞힐 때마다 충격파가 둘레를 휩쓴다.' }, poison: { ko: '독', type: 'Poison', el: 'poison', res: '독이 20번까지 겹친다.' },
  ghost: { ko: '고스트', type: 'Ghost', el: 'ghost', res: '저주가 터질 때 둘레의 적도 함께 다친다.' }, flying: { ko: '비행', type: 'Flying', el: 'wind', res: '구르기를 한 번 더 이어서 할 수 있다.' },
  rock: { ko: '바위', type: 'Rock', el: 'rock', res: '공격에 맞으면 땅이 흔들려 둘레의 적에게 되돌려 준다.' }, dark: { ko: '악', type: 'Dark', el: 'dark', res: 'HP가 12% 아래로 내려간 적은 그대로 쓰러진다 (우두머리 제외).' },
  normal: { ko: '노말', type: 'Normal', el: 'normal', res: '기본 공격의 피해가 30% 커진다.' }, bug: { ko: '벌레', type: 'Bug', el: 'bug', res: '적을 쓰러뜨릴 때마다 벌레 두 마리가 다른 적에게 날아간다. 한 마리에 피해 12' },
  ground: { ko: '땅', type: 'Ground', el: 'ground', res: '공격에 맞은 적이 1.5초 동안 느려지고, 느려지거나 멈춘 적에게 주는 피해가 20% 커진다.' }, steel: { ko: '강철', type: 'Steel', el: 'steel', res: '공격에 맞을 때마다 받는 피해가 3 줄어든다 (바닥에 깔린 것은 1). 갑옷을 두르고 있는 동안 주는 피해가 10% 커진다.' },
  dragon: { ko: '드래곤', type: 'Dragon', el: 'dragon', res: 'HP가 절반 이상이면 주는 피해가 20% 커진다.' }, fairy: { ko: '페어리', type: 'Fairy', el: 'fairy', res: '회복한 양의 절반만큼 베일이 쌓이고 (최대 25), 베일을 두르고 있는 동안 주는 피해가 20% 커진다.' },
};
export const GEM_TYPES = Object.keys(GEM) as GemType[];
export interface Boon { type: GemType; ko: string; n: number[]; desc: (n: number) => string }
const B = (type: GemType, ko: string, n: number[], desc: (n: number) => string): Boon => ({ type, ko, n, desc });
export const MAX_LV = 3;
export const BOONS: Record<string, Boon> = {
  fire1: B('fire', '타오르는 일격', [2, 3, 4], n => `기술이 맞으면 화상을 남긴다. 한 번 겹칠 때마다 1초에 ${n}의 피해`),
  fire2: B('fire', '불꽃 발자국', [12, 18, 24], n => `구르면 지나간 자리에 불길이 남는다. 피해 ${n}`),
  fire3: B('fire', '연소', [18, 28, 38], n => `화상을 입은 적에게 주는 피해 +${n}%`),
  fire4: B('fire', '유폭', [26, 40, 54], n => `쓰러뜨린 적이 폭발해 둘레에 피해 ${n}`),
  water1: B('water', '젖은 몸', [10, 15, 20], n => `기술이 맞으면 적을 적셔 느리게 하고, 젖은 적에게 주는 피해 +${n}%`),
  water2: B('water', '물대포 연사', [15, 22, 30], n => `기본 공격 네 번째마다 물줄기가 뻗어 나간다. 피해 ${n}`),
  water3: B('water', '물의 베일', [10, 15, 20], n => `구르면 피해를 ${n}까지 막아 주는 베일을 두른다 (6초마다)`),
  water4: B('water', '밀려오는 물결', [12, 18, 24], n => `기술을 쓰면 물결이 퍼져 적을 밀어낸다. 피해 ${n}`),
  grass1: B('grass', '씨뿌리기', [4, 6, 8], n => `기술이 맞으면 씨앗을 심는다. 4초 동안 1초에 ${n}의 피해를 주고 조금씩 회복`),
  grass2: B('grass', '기가드레인', [1.2, 1.8, 2.4], n => `적을 쓰러뜨리면 HP ${n} 회복`),
  grass3: B('grass', '흩날리는 잎', [9, 13, 17], n => `구르면 잎날 여섯 장이 사방으로 날아간다. 한 장에 피해 ${n}`),
  grass4: B('grass', '무성한 기운', [15, 23, 31], n => `HP가 70% 이상이면 주는 피해 +${n}%`),
  electric1: B('electric', '번지는 전류', [9, 13, 17], n => `기술이 맞으면 번개가 가까운 적에게 이어진다. 피해 ${n}`),
  electric2: B('electric', '방전 구르기', [16, 24, 32], n => `구르기를 시작할 때와 끝낼 때 둘레에 전기를 내뿜는다. 피해 ${n}`),
  electric3: B('electric', '충전', [45, 70, 95], n => `2초 동안 기술을 쓰지 않으면 다음 기술의 피해 +${n}%`),
  electric4: B('electric', '전광석화', [12, 18, 24], n => `기본 공격이 ${n}% 빨라진다`),
  ice1: B('ice', '냉기', [1, 1.5, 2], n => `맞은 적이 점점 느려지다 얼어붙는다. 냉기 ${n}배`),
  ice2: B('ice', '고드름 낙하', [18, 26, 34], n => `기술을 두 번 쓸 때마다 고드름이 가까운 적 셋에게 떨어진다. 피해 ${n}`),
  ice3: B('ice', '얼음 부수기', [22, 34, 46], n => `느려지거나 얼어붙은 적에게 주는 피해 +${n}%`),
  ice4: B('ice', '빙판길', [6, 9, 12], n => `구른 자리에 빙판이 깔려 적을 느리게 한다. 1초에 피해 ${n}`),
  psychic1: B('psychic', '사념의 구슬', [10, 15, 20], n => `기술을 쓰면 적을 쫓는 구슬 두 개가 나온다. 피해 ${n}`),
  psychic2: B('psychic', '약점 간파', [12, 18, 24], n => `기술에 맞은 적은 5초 동안 받는 피해 +${n}%`),
  psychic3: B('psychic', '텔레포트', [30, 45, 60], n => `구르기 대신 순간이동을 한다. 기둥이나 벽을 넘어가며, 거리는 구르기보다 ${n}% 길다`),
  psychic4: B('psychic', '맑은 정신', [12, 18, 24], n => `기술의 재사용 시간 -${n}%`),
  fighting1: B('fighting', '근접전', [18, 28, 38], n => `바로 곁의 적에게 주는 피해 +${n}%`),
  fighting2: B('fighting', '연속 공격', [60, 90, 120], n => `기본 공격 세 번째 타격의 피해 +${n}%`),
  fighting3: B('fighting', '근성', [25, 38, 50], n => `HP가 절반 아래면 주는 피해 +${n}%`),
  fighting4: B('fighting', '받아치기', [60, 90, 120], n => `공격을 아슬아슬하게 피하면 4초 안의 다음 기술 피해 +${n}%`),
  poison1: B('poison', '독 묻은 일격', [1.4, 2, 2.6], n => `맞을 때마다 독이 겹친다. 한 번 겹칠 때마다 1초에 ${n}의 피해`),
  poison2: B('poison', '독구름', [9, 13, 17], n => `기술을 쓴 자리에 독구름이 남는다. 0.5초마다 피해 ${n}`),
  poison3: B('poison', '옮는 독', [50, 75, 100], n => `독에 걸린 적이 쓰러지면 독의 ${n}%가 둘레로 옮는다`),
  poison4: B('poison', '힘을 빼는 독', [12, 18, 24], n => `독에 걸린 적이 주는 피해 -${n}%`),
  ghost1: B('ghost', '저주', [28, 40, 52], n => `기술에 맞은 적은 2초 뒤 저주가 터진다. 그동안 받은 피해의 ${n}%와 추가 피해`),
  ghost2: B('ghost', '남겨진 그림자', [24, 36, 48], n => `구른 자리에 그림자가 남았다가 터진다. 피해 ${n}`),
  ghost3: B('ghost', '길동무', [3, 4.5, 6], n => `그 방에서 적을 쓰러뜨릴 때마다 주는 피해 +${n}% (최대 10번)`),
  ghost4: B('ghost', '유체화', [26, 38, 50], n => `맞으면 1초 더 무적이 되고 둘레에 피해 ${n}`),
  flying1: B('flying', '가벼운 발', [10, 15, 20], n => `이동 속도 +${n}%`),
  flying2: B('flying', '순풍', [20, 30, 40], n => `구른 뒤 2.5초 동안 이동과 기본 공격이 ${n}% 빨라진다`),
  flying3: B('flying', '에어커터', [40, 60, 80], n => `기본 공격 세 번째마다 바람의 칼날이 날아간다. 피해는 기본 공격의 ${n}%`),
  flying4: B('flying', '날렵한 구르기', [20, 30, 40], n => `구르기를 다시 쓸 수 있을 때까지 -${n}%`),
  rock1: B('rock', '단단한 몸', [14, 21, 28], n => `받는 피해 -${n}%`),
  rock2: B('rock', '뾰족한 돌', [13, 19, 25], n => `기술을 쓰면 발밑에 뾰족한 돌 세 개를 뿌린다. 밟은 적에게 피해 ${n}`),
  rock3: B('rock', '맴도는 돌', [2, 3, 4], n => `돌 ${n}개가 둘레를 돌며 닿은 적을 때린다. 피해 12`),
  rock4: B('rock', '바위 갑옷', [12, 19, 26], n => `방에 들어설 때 피해를 ${n}까지 막아 주는 갑옷을 두른다`),
  dark1: B('dark', '급소 노리기', [10, 16, 22], n => `급소에 맞힐 확률 +${n}%`),
  dark2: B('dark', '숨통 끊기', [30, 45, 60], n => `HP가 35% 아래인 적에게 주는 피해 +${n}%`),
  dark3: B('dark', '노려보는 눈', [0.7, 1, 1.4], n => `적을 쓰러뜨리면 모든 기술의 재사용 시간 -${n}초`),
  dark4: B('dark', '잔혹한 일격', [40, 60, 80], n => `급소에 맞혔을 때의 피해 +${n}%`),
  // the fifth and sixth of the first twelve types (2026-12)
  fire5: B('fire', '불꽃 터뜨리기', [20, 30, 40], n => `기본 공격 세 번째 타격에 불꽃이 터진다. 둘레에 피해 ${n}`),
  fire6: B('fire', '달아오른 몸', [20, 30, 40], n => `방에 들어서고 10초 동안 주는 피해 +${n}%`),
  water5: B('water', '물보라', [20, 30, 40], n => `구르기를 시작할 때와 끝낼 때 둘레에 물보라가 인다. 피해 ${n}, 맞은 적은 젖는다`),
  water6: B('water', '파도타기', [22, 33, 44], n => `구르는 동안 스친 적을 밀쳐낸다. 피해 ${n}`),
  grass5: B('grass', '덩굴 올가미', [1, 1.5, 2], n => `기술에 맞은 적이 ${n}초 동안 느려진다`),
  grass6: B('grass', '꽃가루', [14, 21, 28], n => `HP를 회복할 때마다 둘레의 적에게 피해 ${n} (1초에 한 번)`),
  electric5: B('electric', '찌릿찌릿', [14, 21, 28], n => `기술에 맞은 적이 ${n}% 확률로 3초 동안 마비되어 굼떠진다`),
  electric6: B('electric', '과전류', [25, 38, 50], n => `마비된 적에게 주는 피해 +${n}%`),
  ice5: B('ice', '혹한', [20, 30, 40], n => `얼어붙은 적이 녹거나 차가워진 적이 쓰러지면 얼음이 터진다. 둘레에 피해 ${n}, 맞은 적은 차가워진다`),
  ice6: B('ice', '서릿발', [10, 15, 20], n => `기본 공격 세 번째마다 얼음 조각 셋이 퍼져 날아간다. 한 조각에 피해 ${n}`),
  psychic5: B('psychic', '예지', [30, 45, 60], n => `기술을 쓰면 가장 가까운 적의 발밑에서 1.2초 뒤 사념이 터진다. 피해 ${n}`),
  psychic6: B('psychic', '미래시', [24, 36, 48], n => `4초마다 가장 가까운 적의 발밑에 사념이 떨어진다. 피해 ${n}`),
  fighting5: B('fighting', '버티기', [25, 37, 50], n => `HP가 절반 아래면 받는 피해 -${n}%`),
  fighting6: B('fighting', '연타', [5, 7.5, 10], n => `같은 적을 이어서 맞힐 때마다 그 적에게 주는 피해 +${n}% (최대 5번)`),
  poison5: B('poison', '맹독', [30, 45, 60], n => `독의 피해 +${n}%, 독이 ${n}% 더 오래간다`),
  poison6: B('poison', '부식', [1.5, 2.2, 3], n => `독이 한 번 겹쳐 있을 때마다 그 적이 받는 피해 +${n}% (최대 10번)`),
  ghost5: B('ghost', '혼불', [18, 27, 36], n => `적을 쓰러뜨리면 그 자리에서 다른 적을 쫓는 혼불이 나온다. 피해 ${n}`),
  ghost6: B('ghost', '원한', [300, 450, 600], n => `공격에 맞으면 받은 피해의 ${n}%를 때린 적에게 되돌려 준다`),
  flying5: B('flying', '회오리 구르기', [18, 27, 36], n => `구르기 시작할 때 둘레의 적을 멀리 밀쳐낸다. 피해 ${n}`),
  flying6: B('flying', '바람타기', [2, 3, 4], n => `구르기로 공격을 피하면 HP ${n} 회복`),
  rock5: B('rock', '굳히기', [3, 4.5, 6], n => `기술을 쓸 때마다 갑옷이 ${n}씩 쌓인다 (최대 ${n * 4})`),
  rock6: B('rock', '바위 굴리기', [22, 33, 44], n => `구르면 바위가 앞으로 굴러가며 적을 꿰뚫는다. 피해 ${n}`),
  dark5: B('dark', '기습', [25, 38, 50], n => `HP가 90% 이상 남은 적에게 주는 피해 +${n}%`),
  dark6: B('dark', '도둑질', [1, 2, 3], n => `적을 쓰러뜨릴 때마다 코인 ${n}개를 더 얻는다`),
  // the six types that had none
  normal1: B('normal', '속공', [12, 18, 24], n => `기본 공격의 피해 +${n}%`),
  normal2: B('normal', '응급 처치', [12, 18, 24], n => `HP가 30% 아래로 내려가면 HP ${n} 회복 (방마다 한 번)`),
  normal3: B('normal', '메아리', [15, 22, 30], n => `기술을 쓰면 ${n}% 확률로 0.5초 뒤 다시 쓸 수 있다`),
  normal4: B('normal', '행운', [5, 8, 11], n => `쓰러뜨린 적이 열매를 떨어뜨릴 확률 +${n}%`),
  normal5: B('normal', '다재다능', [3, 4.5, 6], n => `지닌 주얼의 타입 하나마다 주는 피해 +${n}%`),
  normal6: B('normal', '빠른 손', [15, 22, 30], n => `기술을 준비하는 시간 -${n}%`),
  bug1: B('bug', '벌레 떼', [8, 12, 16], n => `기술을 두 번 쓸 때마다 벌레 세 마리가 가까운 적을 쫓아가 문다. 한 마리에 피해 ${n}`),
  bug2: B('bug', '실 뿜기', [1.5, 2.2, 3], n => `구른 자리에 거미줄이 남아, 밟은 적이 ${n}초 동안 느려진다`),
  bug3: B('bug', '연속자르기', [4, 6, 8], n => `기본 공격을 이어 갈 때마다 기본 공격의 피해 +${n}% (최대 8번, 1.5초 쉬면 사라진다)`),
  bug4: B('bug', '기세', [12, 18, 24], n => `적을 쓰러뜨리면 5초 동안 이동과 기본 공격이 ${n}% 빨라진다`),
  bug5: B('bug', '색안경', [35, 52, 70], n => `효과가 별로인 기술의 피해 +${n}%`),
  bug6: B('bug', '마구 찌르기', [14, 21, 28], n => `기본 공격이 ${n}% 확률로 두 배의 피해를 준다`),
  ground1: B('ground', '지진', [30, 45, 60], n => `기술을 두 번 쓸 때마다 땅이 흔들린다. 둘레에 피해 ${n}`),
  ground2: B('ground', '진흙 뿌리기', [20, 30, 40], n => `기술에 맞은 적은 4초 동안 주는 피해 -${n}%`),
  ground3: B('ground', '모래 지옥', [10, 15, 20], n => `기술을 쓴 자리에 모래 구덩이가 생겨 적을 느리게 한다. 0.5초마다 피해 ${n}`),
  ground4: B('ground', '대지의 힘', [25, 38, 50], n => `느려지거나 멈춘 적에게 주는 피해 +${n}%`),
  ground5: B('ground', '든든한 발', [30, 45, 60], n => `받는 피해 -${n / 3}%, 바닥에 깔린 것에서 받는 피해는 -${n}%`),
  ground6: B('ground', '땅울림', [16, 24, 32], n => `기본 공격 세 번째 타격이 땅을 울려 둘레의 적을 잠깐 멈춰 세운다. 피해 ${n}`),
  steel1: B('steel', '강철 몸', [3, 4.5, 6], n => `적을 쓰러뜨릴 때마다 갑옷이 ${n}씩 쌓인다 (최대 30)`),
  steel2: B('steel', '날카로운 날', [15, 22, 30], n => `휘두르거나 돌진하는 기술의 피해 +${n}%`),
  steel3: B('steel', '철벽', [2, 3, 4], n => `기술을 쓰면 ${n}초 동안 받는 피해 -30%`),
  steel4: B('steel', '무거운 일격', [20, 30, 40], n => `다시 쓰기까지 5초 이상 걸리는 기술의 피해 +${n}%`),
  steel5: B('steel', '톱니바퀴', [14, 21, 28], n => `2초마다 톱니가 몸 둘레를 훑는다. 피해 ${n}`),
  steel6: B('steel', '정밀 타격', [12, 18, 24], n => `급소에 맞히면 3초 동안 주는 피해 +${n}%`),
  dragon1: B('dragon', '역린', [4, 6, 8], n => `공격을 맞힐 때마다 주는 피해 +${n}% (최대 5번). 3초 동안 맞히지 못하면 사라진다`),
  dragon2: B('dragon', '용의 숨결', [24, 36, 48], n => `기술을 두 번 쓸 때마다 겨눈 쪽으로 숨결을 내뿜는다. 피해 ${n}`),
  dragon3: B('dragon', '용의 비늘', [20, 30, 40], n => `HP가 70% 이상이면 받는 피해 -${n}%`),
  dragon4: B('dragon', '용의 춤', [10, 15, 20], n => `기술을 쓰면 3초 동안 이동과 기본 공격이 ${n}% 빨라진다`),
  dragon5: B('dragon', '패기', [10, 15, 20], n => `정예와 우두머리에게 주는 피해 +${n}%`),
  dragon6: B('dragon', '용의 파동', [16, 24, 32], n => `기술을 쓰면 겨눈 쪽으로 파동이 적을 꿰뚫고 나아간다. 피해 ${n}`),
  fairy1: B('fairy', '매혹', [10, 15, 20], n => `기술에 맞은 적이 ${n}% 확률로 넋을 잃고 1.2초 동안 멈춘다 (우두머리 제외)`),
  fairy2: B('fairy', '요정의 입맞춤', [1, 1.5, 2], n => `기술이 적에게 맞으면 HP ${n} 회복 (기술마다 한 번)`),
  fairy3: B('fairy', '달빛', [28, 42, 56], n => `기술을 두 번 쓸 때마다 가장 가까운 적에게 달빛이 떨어진다. 피해 ${n}`),
  fairy4: B('fairy', '애교', [18, 27, 36], n => `가까이 있는 적이 주는 피해 -${n}%`),
  fairy5: B('fairy', '소원', [12, 18, 24], n => `방을 정리하면 잃은 HP의 ${n}%를 회복한다`),
  fairy6: B('fairy', '별가루', [5, 8, 11], n => `기본 공격 세 번째마다 적을 쫓는 별 셋이 날아간다. 한 개에 피해 ${n}`),
};
export const boonIcon = (id: string) => `${BOONS[id]!.type}gem`;

export interface Fusion { a: GemType; b: GemType; ko: string; desc: string }
const F = (a: GemType, b: GemType, ko: string, desc: string): Fusion => ({ a, b, ko, desc });
export const FUSIONS: Record<string, Fusion> = {
  steam: F('fire', 'water', '수증기 폭발', '불타면서 젖어 있는 적을 맞히면 수증기가 터진다. 피해 45 (적마다 1.5초에 한 번)'),
  storm: F('water', 'electric', '감전', '젖은 적에게 이어진 번개의 피해가 세 배가 된다.'),
  cloud: F('electric', 'flying', '뇌운', '3초마다 가까운 적에게 벼락이 떨어진다. 피해 34'),
  blizzard: F('ice', 'flying', '눈보라', '몸 둘레에 눈보라가 몰아쳐 가까운 적이 계속 차가워진다.'),
  spore: F('grass', 'poison', '독포자', '씨앗이 심긴 적은 독도 함께 겹치고, 쓰러지면 독포자를 남긴다.'),
  nightmare: F('psychic', 'ghost', '악몽', '저주가 터질 때 적을 쫓는 구슬 세 개가 나온다.'),
  assassin: F('fighting', 'dark', '급소 연타', '기본 공격 세 번째 타격은 반드시 급소에 맞는다.'),
  magma: F('fire', 'rock', '용암', '뾰족한 돌과 맴도는 돌에 닿은 적이 화상을 두 번 입고, 돌의 피해가 두 배가 된다.'),
  quarry: F('fighting', 'rock', '바위깨기 권법', '기본 공격 세 번째마다 겨눈 자리에 바위가 떨어진다. 피해 30'),
  fangs: F('poison', 'dark', '독이빨', '급소에 맞히면 독이 네 번 더 겹친다.'),
  spring: F('water', 'grass', '생명의 물방울', '방을 정리할 때마다 HP를 6 회복한다.'),
  wisp: F('fire', 'ghost', '도깨비불', '저주가 터지면 둘레의 적 모두가 화상을 세 번 입는다.'),
  thunderfist: F('electric', 'fighting', '번개 주먹', '기본 공격 세 번째 타격에 벼락이 함께 떨어진다. 피해 26'),
  mirage: F('psychic', 'ice', '얼음 거울', '구르면 제자리에 얼음 거울이 남아 2초 동안 적의 탄환을 막는다.'),
  sandstorm: F('ground', 'rock', '모래바람', '4초마다 모래바람이 불어 가까운 적에게 피해 14를 주고 느리게 한다.'),
  forge: F('fire', 'steel', '달군 강철', '기본 공격 세 번째 타격이 화상을 세 번 입힌다.'),
  meadow: F('grass', 'fairy', '꽃밭', '방을 정리할 때마다 HP를 5 회복하고, HP가 가득 차 있으면 주는 피해가 12% 커진다.'),
  galewing: F('dragon', 'flying', '폭풍 날개', '구른 뒤 2초 안에 쓰는 기술의 피해가 40% 커진다.'),
  stinger: F('bug', 'poison', '독침', '기본 공격 세 번째 타격이 독을 다섯 번 겹친다.'),
  spirit: F('normal', 'fighting', '투지', '기본 공격 세 번째 타격이 모든 기술의 재사용 시간을 0.5초 줄인다.'),
  magnet: F('electric', 'steel', '자기장', '기술을 쓰면 가장 가까운 적이 2초 동안 마비된다.'),
  mud: F('water', 'ground', '진흙탕', '젖은 적은 느려지고, 받는 피해가 10% 커진다.'),
  ambush: F('ghost', 'dark', '그림자 습격', '구른 뒤 1.2초 안의 타격은 반드시 급소에 맞는다.'),
  pollen: F('grass', 'bug', '꽃가루 경단', '쓰러뜨린 적이 15% 확률로 열매를 하나 더 떨어뜨린다.'),
  bastion: F('rock', 'steel', '철옹성', '방에 들어설 때 피해를 15까지 막아 주는 갑옷을 더 두른다.'),
  dragonfire: F('fire', 'dragon', '용의 불꽃', '화상을 입은 적에게는 급소에 맞힐 확률이 20% 높아진다.'),
  stardust: F('psychic', 'fairy', '별의 기도', '매혹되거나 약점을 간파당한 적을 쓰러뜨리면 HP를 2 회복한다.'),
  frostbite: F('ice', 'dark', '살을 에는 추위', '차가워지거나 얼어붙은 적에게는 급소 피해가 50% 더 커진다.'),
};
/** Whether a hero holds a 공명 of a type: three different 주얼 of it. */
export const resIn = (gems: Record<string, number>, t: GemType) => { let n = 0; for (let k = 1; k <= PER_TYPE; k++) if (gems[t + k]) n++; return n >= 3; };
export const boonIds = (t: GemType) => Array.from({ length: PER_TYPE }, (_, k) => t + (k + 1));
export const fusionsFor = (types: Set<GemType>, own: string[]) => Object.keys(FUSIONS).filter(k => !own.includes(k) && types.has(FUSIONS[k]!.a) && types.has(FUSIONS[k]!.b));

export const ITEMS: Record<string, { ko: string; price: number }> = {
  lifeorb: { ko: '주는 피해 +22%, 대신 받는 피해 +10%', price: 130 }, muscleband: { ko: '물리 기술의 피해 +18%', price: 90 }, wiseglasses: { ko: '특수 기술의 피해 +18%', price: 90 }, expertbelt: { ko: '효과가 굉장한 기술의 피해 +25%', price: 100 },
  scopelens: { ko: '급소에 맞힐 확률 +12%', price: 100 }, quickclaw: { ko: '기본 공격이 15% 빨라진다', price: 90 }, widelens: { ko: '기술이 닿는 범위 +20%', price: 100 }, metronome: { ko: '쉬지 않고 맞힐수록 피해가 늘어난다 (최대 +30%)', price: 110 },
  leftovers: { ko: '방을 정리할 때마다 HP 4 회복', price: 100 }, shellbell: { ko: '준 피해의 1%만큼 회복 (1초에 최대 2)', price: 130 }, bigroot: { ko: '모든 회복 +35%', price: 80 }, focussash: { ko: '쓰러질 공격을 HP 1로 버틴다 (구역마다 한 번)', price: 120 },
  assaultvest: { ko: '받는 피해 -13%', price: 110 }, rockyhelmet: { ko: '맞으면 때린 적에게 피해 40', price: 80 }, floatstone: { ko: '이동 속도 +10%', price: 80 }, lightclay: { ko: '베일과 갑옷이 60% 두꺼워진다', price: 80 },
  powerherb: { ko: '방마다 처음 쓰는 기술은 바로 다시 쓸 수 있다', price: 100 }, throatspray: { ko: '둘레로 퍼지는 기술의 피해 +30%', price: 90 }, blackbelt: { ko: '돌진하는 기술의 피해 +30%', price: 90 }, amuletcoin: { ko: '줍는 코인 +40%', price: 70 },
  kingsrock: { ko: '기술에 맞은 적이 15%로 잠시 움츠린다', price: 90 }, heavydutyboots: { ko: '바닥에 남은 불길이나 독의 피해를 받지 않는다', price: 80 }, maxrevive: { ko: '쓰러져도 한 번 HP 절반으로 일어난다', price: 220 },
  // 2026-12: eighteen more, none of them used up
  choiceband: { ko: '기본 공격의 피해 +35%, 대신 다른 기술의 재사용 시간 +15%', price: 110 }, choicespecs: { ko: '기본 공격이 아닌 기술의 피해 +30%, 대신 기본 공격의 피해 -15%', price: 110 }, choicescarf: { ko: '이동 속도 +14%, 구르기를 다시 쓸 수 있을 때까지 -15%', price: 100 },
  razorclaw: { ko: '급소에 맞혔을 때의 피해 +35%', price: 90 }, focusband: { ko: '쓰러질 공격을 12% 확률로 HP 1로 버틴다', price: 100 }, brightpowder: { ko: '맞을 공격을 8% 확률로 흘려보낸다', price: 100 },
  toxicorb: { ko: '기술이 맞으면 독이 두 번 더 겹친다', price: 90 }, flameorb: { ko: '기술이 맞으면 화상을 한 번 입힌다', price: 90 }, airballoon: { ko: '방마다 처음 맞는 공격을 막아 준다', price: 120 },
  weaknesspolicy: { ko: '공격에 맞으면 5초 동안 주는 피해 +30%', price: 100 }, redcard: { ko: '공격에 맞으면 때린 적을 멀리 밀쳐내고 1초 동안 멈춰 세운다 (우두머리 제외)', price: 80 }, ejectbutton: { ko: '공격에 맞으면 구르기를 바로 다시 쓸 수 있다', price: 80 },
  zoomlens: { ko: '멀리 떨어진 적에게 주는 피해 +20%', price: 90 }, loadeddice: { ko: '기술을 쓰면 20% 확률로 재사용 시간이 절반이 된다', price: 100 }, eviolite: { ko: '마지막 모습으로 진화하기 전까지 받는 피해 -22%', price: 100 },
  covertcloak: { ko: '느려지지 않는다', price: 70 }, gripclaw: { ko: '적에게 건 화상·독·마비·둔화가 40% 더 오래간다', price: 80 }, ironball: { ko: '주는 피해 +15%, 밀쳐내는 힘 두 배, 대신 이동 속도 -8%', price: 100 },
};
/** 희귀 주얼: one a run at most, and it changes how the run is played (owner's call, 2026-12). `icon` = the item whose picture it wears. */
export interface Rare { ko: string; icon: string; desc: string }
export const RARES: Record<string, Rare> = {
  vampire: { ko: '흡혈의 주얼', icon: 'redorb', desc: '준 피해의 3%만큼 회복한다 (1초에 최대 4). 대신 다른 방법으로는 절반만 회복한다.' },
  onemove: { ko: '일격의 주얼', icon: 'adamantorb', desc: '기본 공격이 아닌 기술의 피해가 2.3배가 되고, 재사용 시간은 두 배가 된다.' },
  rapid: { ko: '속사의 주얼', icon: 'lustrousorb', desc: '기본 공격이 70% 빨라진다. 대신 다른 기술의 피해가 30% 줄어든다.' },
  glass: { ko: '유리의 주얼', icon: 'prismscale', desc: '주는 피해가 60% 커진다. 대신 최대 HP가 40% 줄어든다.' },
  giant: { ko: '거인의 주얼', icon: 'hardstone', desc: '최대 HP가 60 늘고 받는 피해가 15% 줄어든다. 대신 이동 속도가 12% 느려진다.' },
  gambler: { ko: '도박사의 주얼', icon: 'relicgold', desc: '모든 타격의 피해가 맞을 때마다 0.3배에서 2.3배 사이로 달라진다.' },
  echo: { ko: '메아리의 주얼', icon: 'souldew', desc: '기술을 쓰면 0.45초 뒤 같은 기술이 70%의 힘으로 한 번 더 나간다. 대신 재사용 시간이 15% 길어진다.' },
  hunter: { ko: '사냥꾼의 주얼', icon: 'duskstone', desc: '정예와 우두머리에게 주는 피해가 45% 커진다. 대신 다른 적에게 주는 피해가 15% 줄어든다.' },
  lantern: { ko: '등불의 주얼', icon: 'shinystone', desc: '잃은 HP 1%마다 주는 피해가 1% 커진다.' },
  clock: { ko: '시간의 주얼', icon: 'blueorb', desc: '구르면 모든 적이 1.2초 동안 멈춘다 (우두머리는 0.4초). 9초마다 한 번.' },
  chain: { ko: '사슬의 주얼', icon: 'lightball', desc: '적을 쓰러뜨리면 모든 기술을 바로 다시 쓸 수 있다.' },
  gold: { ko: '황금의 주얼', icon: 'bignugget', desc: '방에 들어설 때 지닌 코인 25개마다 주는 피해가 3% 커진다 (최대 +60%).' },
};

/** What a hero's record must hold for it to open. */
export interface HeroNeed { best: number; clears: number; kills: number; finals: number; heroes: number }
/** `sets` = the moves it can start with (the first is the usual one): the quick attack, then two moves. */
export interface HeroLine { id: string; st: string[]; first: string[]; sets: { ko: string; m: string[] }[]; ability: string; ab: string; open: { ko: string; need: (m: HeroNeed) => boolean } | null }
const H = (st: string[], sets: [string, string][], ability: string, ab: string, open: HeroLine['open'] = null): HeroLine => { const l = sets.map(([ko, m]) => ({ ko, m: m.split(' ') })); return { id: st[0]!, st, first: l[0]!.m, sets: l, ability, ab, open }; };
const at = (n: number, ko: string) => ({ ko, need: (m: HeroNeed) => m.best >= n }), win = (n: number) => ({ ko: `미궁을 ${n}번 끝까지 통과`, need: (m: HeroNeed) => m.clears >= n }), slain = (n: number) => ({ ko: `적 ${n.toLocaleString('en-US')}마리 쓰러뜨리기`, need: (m: HeroNeed) => m.kills >= n });
/** `best` = rooms got through in one run (seven a zone). */
export const HEROES: HeroLine[] = [
  H(['bulbasaur', 'ivysaur', 'venusaur'], [['덩굴과 독', 'vinewhip razorleaf sludge'], ['멀리서 심기', 'magicalleaf leechseed sludgebomb'], ['몸으로 밀기', 'tackle seedbomb growth']], 'overgrow', 'HP가 절반 아래면 풀타입 기술의 피해 +40%'),
  H(['charmander', 'charmeleon', 'charizard'], [['발톱과 불', 'scratch flamethrower dragonclaw'], ['불씨 뿌리기', 'ember firespin dragonbreath'], ['춤추는 발톱', 'metalclaw firepunch dragondance']], 'blaze', 'HP가 절반 아래면 불꽃타입 기술의 피해 +40%'),
  H(['squirtle', 'wartortle', 'blastoise'], [['물줄기', 'watergun waterpulse rapidspin'], ['껍질 깨기', 'tackle icepunch shellsmash'], ['진흙과 김', 'mudshot scald protect']], 'torrent', 'HP가 절반 아래면 물타입 기술의 피해 +40%'),
  H(['pikachu', 'pikachu', 'raichu'], [['번개', 'thundershock thunderbolt quickattack'], ['스파크 주먹', 'spark thunderpunch agility'], ['전기 그물', 'shockwave electroweb thunderwave']], 'static', '맞으면 때린 적을 마비시킨다'),
  H(['riolu', 'riolu', 'lucario'], [['손바닥과 발톱', 'forcepalm quickattack metalclaw'], ['주먹 연타', 'bulletpunch drainpunch swordsdance'], ['진공파', 'vacuumwave insightstrike detect']], 'innerfocus', '기술을 준비하는 동안 받는 피해 -35%', at(7, '첫 번째 구역 통과')),
  H(['ralts', 'kirlia', 'gardevoir'], [['염력', 'confusion psychic drainingkiss'], ['잎과 목소리', 'magicalleaf disarmingvoice calmmind'], ['불과 이슬', 'shockwave mysticalfire lifedew']], 'synchronize', '적에게 거는 상태 이상이 50% 더 오래간다', at(7, '첫 번째 구역 통과')),
  H(['gastly', 'haunter', 'gengar'], [['혀와 구슬', 'lick shadowball sludgebomb'], ['저주', 'nightshade hex willowisp'], ['독안개', 'venoshock clearsmog hypnosis']], 'cursedbody', '맞으면 4초 동안 주는 피해 +25%', at(14, '두 번째 구역 통과')),
  H(['froakie', 'frogadier', 'greninja'], [['수리검', 'watershuriken waterpulse nightslash'], ['파고들기', 'aerialace waterfall rocktomb'], ['물과 얼음', 'watergun scald icywind']], 'protean', '다른 타입의 기술을 이어 쓰면 피해 +15%', at(14, '두 번째 구역 통과')),
  H(['gible', 'gabite', 'garchomp'], [['물고 파고들기', 'bite dragonclaw dig'], ['진흙과 숨결', 'mudshot dragonbreath sandtomb'], ['꼬리와 칼춤', 'dragontail bulldoze swordsdance']], 'roughskin', '맞으면 때린 적에게 피해 30', at(21, '세 번째 구역 통과')),
  H(['swinub', 'piloswine', 'mamoswine'], [['얼음과 대지', 'iceshard iciclecrash earthpower'], ['엄니와 발구르기', 'icefang stompingtantrum bulldoze'], ['진흙과 눈', 'mudshot powdersnow ancientpower']], 'thickfat', '받는 피해 -12%, 이동 속도 -5%', at(21, '세 번째 구역 통과')),
  H(['rowlet', 'dartrix', 'decidueye'], [['잎사귀', 'leafage razorleaf aerialace'], ['부리와 잎날', 'pluck leafblade swordsdance'], ['바람과 햇살', 'magicalleaf airslash synthesis']], 'longreach', '날려 보내는 기술의 피해 +15%', slain(300)),
  H(['litwick', 'lampent', 'chandelure'], [['불씨와 그림자', 'ember shadowball willowisp'], ['태우는 저주', 'nightshade incinerate hex'], ['신비한 불', 'shockwave mysticalfire confuseray']], 'flashfire', '불길을 밟아도 다치지 않고, 불꽃타입 기술의 피해 +12%', slain(1000)),
  H(['zorua', 'zorua', 'zoroark'], [['할퀴고 빠지기', 'furyswipes darkpulse uturn'], ['밤의 속임수', 'nightshade snarl nastyplot'], ['기습', 'knockoff suckerpunch swordsdance']], 'illusion', '구른 뒤 1.5초 동안 적이 어디로 갔는지 놓친다', win(1)),
  H(['dratini', 'dragonair', 'dragonite'], [['꼬리와 파동', 'dragontail dragonpulse aquatail'], ['숨결과 마비', 'waterpulse dragonbreath thunderwave'], ['신속의 춤', 'aquajet extremespeed dragondance']], 'marvelscale', 'HP가 절반 아래면 받는 피해 -20%', win(1)),
  H(['larvitar', 'pupitar', 'tyranitar'], [['물고 무너뜨리기', 'bite rockslide stompingtantrum'], ['돌팔매', 'smackdown ancientpower sandtomb'], ['진흙과 어둠', 'mudshot darkpulse scaryface']], 'sandstream', '4초마다 모래바람이 가까운 적에게 피해 10', win(2)),
  H(['eevee', 'eevee', 'eevee'], [['몸통박치기', 'tackle swift bite'], ['고양이돈받기', 'payday shadowball calmmind'], ['두 번 차기', 'quickattack doublekick workup']], 'adaptability', '자신과 같은 타입의 기술 피해가 더 커진다. 진화는 모은 주얼에 따라 달라지고, 진화하면 그 타입의 특별한 기술을 배운다', win(3)),
  // 2026-12: eight more
  H(['scyther', 'scyther', 'scizor'], [['낫', 'furycutter xscissor aerialace'], ['바람 가르기', 'vacuumwave airslash agility'], ['베고 빠지기', 'furycutter nightslash uturn']], 'technician', '기본 공격의 피해 +25%', slain(500)),
  H(['aron', 'lairon', 'aggron'], [['강철 머리', 'metalclaw ironhead rocktomb'], ['무게로 누르기', 'stomp bodypress irondefense'], ['돌과 껍질', 'metalclaw rockslide harden']], 'rockhead', '돌진하는 기술의 피해 +20%, 반동으로 다치지 않는다', at(28, '네 번째 구역 통과')),
  H(['flabebe', 'floette', 'florges'], [['꽃잎과 달빛', 'magicalleaf moonblast drainingkiss'], ['요정의 바람', 'fairywind dazzlinggleam synthesis'], ['꽃보라', 'vinewhip petalblizzard calmmind']], 'flowerveil', 'HP가 70% 이상이면 받는 피해 -18%', { ko: '서로 다른 포켓몬 셋으로 통과', need: m => m.heroes >= 3 }),
  H(['goomy', 'sliggoo', 'goodra'], [['물의 파동과 용의 파동', 'waterpulse dragonpulse sludgebomb'], ['독꼬리', 'poisontail dragonbreath acidarmor'], ['빨아들이기', 'absorb muddywater lifedew']], 'gooey', '맞으면 때린 적이 3초 동안 느려진다', slain(2000)),
  H(['helioptile', 'helioptile', 'heliolisk'], [['전기 모으기', 'thundershock paraboliccharge quickattack'], ['번개와 어둠', 'thundershock wildcharge darkpulse'], ['그물과 눈초리', 'shockwave electroweb glare']], 'solarpower', 'HP가 70% 이상이면 특수 기술의 피해 +25%', win(2)),
  H(['starly', 'staravia', 'staraptor'], [['날갯짓', 'quickattack wingattack aircutter'], ['부리와 강철 날개', 'pluck steelwing agility'], ['제비반환', 'aerialace airslash featherdance']], 'intimidate', '가까이 있는 적이 주는 피해 -15%', { ko: '최종 보스 셋을 이기기', need: m => m.finals >= 3 }),
  H(['sneasel', 'sneasel', 'weavile'], [['손톱과 얼음 주먹', 'furyswipes icepunch shadowclaw'], ['얼음 조각', 'iceshard iciclespear icywind'], ['목 조르기', 'quickattack throatchop swordsdance']], 'keeneye', '급소에 맞힐 확률 +15%', { ko: '서로 다른 포켓몬 여섯으로 통과', need: m => m.heroes >= 6 }),
  H(['chimchar', 'monferno', 'infernape'], [['불주먹', 'furyswipes firepunch thunderpunch'], ['불씨와 꾀', 'ember incinerate nastyplot'], ['불바퀴와 발차기', 'flamewheel blazekick bulkup']], 'ironfist', '주먹 기술의 피해 +25%', win(5)),
];
/** A hero and its starting moves in one word (`riolu`, `riolu:2`): what a room and a kept run carry. */
export const lineOf = (s: string): [string, number] => { const i = s.indexOf(':'), id = i < 0 ? s : s.slice(0, i), n = i < 0 ? 0 : Number(s.slice(i + 1)); return [id, Number.isInteger(n) && n >= 0 ? n : 0]; };
export const lineOk = (s: unknown): s is string => { if (typeof s !== 'string' || s.length > 30) return false; const [id, n] = lineOf(s), h = HEROES.find(q => q.id === id); return !!h && n < h.sets.length && (n ? s === `${id}:${n}` : s === id); };
export const heroLine = (id: string) => HEROES.find(h => h.id === lineOf(id)[0]) ?? HEROES[0]!;
/** What Eevee becomes: the type it holds the most 주얼 of. */
export const EEVEE: [GemType, string][] = [['water', 'vaporeon'], ['electric', 'jolteon'], ['fire', 'flareon'], ['psychic', 'espeon'], ['dark', 'umbreon'], ['grass', 'leafeon'], ['ice', 'glaceon'], ['fairy', 'sylveon']];
