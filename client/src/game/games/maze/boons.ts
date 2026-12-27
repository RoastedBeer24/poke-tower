// 시공의 미궁: what makes every run different. 주얼 (four of each of twelve types, up to Lv.3; three different ones of a type = 공명), 합체 (two types together), held items and the heroes' own abilities.
// Only words and numbers here; engine.ts asks for them by id where they matter (`lv(h, 'fire1')`).
export type GemType = 'fire' | 'water' | 'grass' | 'electric' | 'ice' | 'psychic' | 'fighting' | 'poison' | 'ghost' | 'flying' | 'rock' | 'dark';
export const GEM: Record<GemType, { ko: string; type: string; el: string; res: string }> = {
  fire: { ko: '불꽃', type: 'Fire', el: 'fire', res: '화상이 8번까지 겹치고 두 배 빨리 타오른다.' }, water: { ko: '물', type: 'Water', el: 'water', res: '물결의 피해와 물의 베일이 두 배가 된다.' },
  grass: { ko: '풀', type: 'Grass', el: 'grass', res: '씨앗이 가까운 적에게 옮겨붙고, 모든 회복이 50% 늘어난다.' }, electric: { ko: '전기', type: 'Electric', el: 'volt', res: '번개가 세 마리까지 이어진다.' },
  ice: { ko: '얼음', type: 'Ice', el: 'ice', res: '얼어붙은 적이 쓰러지거나 녹을 때 산산이 부서지며 둘레에 큰 피해를 준다.' }, psychic: { ko: '에스퍼', type: 'Psychic', el: 'psy', res: '사념의 구슬이 두 배로 나온다.' },
  fighting: { ko: '격투', type: 'Fighting', el: 'fight', res: '열 번 맞힐 때마다 충격파가 둘레를 휩쓴다.' }, poison: { ko: '독', type: 'Poison', el: 'poison', res: '독이 20번까지 겹친다.' },
  ghost: { ko: '고스트', type: 'Ghost', el: 'ghost', res: '저주가 터질 때 둘레의 적도 함께 다친다.' }, flying: { ko: '비행', type: 'Flying', el: 'wind', res: '구르기를 한 번 더 이어서 할 수 있다.' },
  rock: { ko: '바위', type: 'Rock', el: 'rock', res: '공격에 맞으면 땅이 흔들려 둘레의 적에게 되돌려 준다.' }, dark: { ko: '악', type: 'Dark', el: 'dark', res: 'HP가 12% 아래로 내려간 적은 그대로 쓰러진다 (우두머리 제외).' },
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
  electric2: B('electric', '방전 구르기', [16, 24, 32], n => `구르기가 끝날 때 전기를 내뿜는다. 피해 ${n}`),
  electric3: B('electric', '충전', [45, 70, 95], n => `2초 동안 기술을 쓰지 않으면 다음 기술의 피해 +${n}%`),
  electric4: B('electric', '전광석화', [12, 18, 24], n => `기본 공격이 ${n}% 빨라진다`),
  ice1: B('ice', '냉기', [1, 1.5, 2], n => `맞은 적이 점점 느려지다 얼어붙는다. 냉기 ${n}배`),
  ice2: B('ice', '고드름 낙하', [18, 26, 34], n => `기술을 두 번 쓸 때마다 고드름이 가까운 적 셋에게 떨어진다. 피해 ${n}`),
  ice3: B('ice', '얼음 부수기', [22, 34, 46], n => `느려지거나 얼어붙은 적에게 주는 피해 +${n}%`),
  ice4: B('ice', '빙판길', [6, 9, 12], n => `구른 자리에 빙판이 깔려 적을 느리게 한다. 1초에 피해 ${n}`),
  psychic1: B('psychic', '사념의 구슬', [10, 15, 20], n => `기술을 쓰면 적을 쫓는 구슬 두 개가 나온다. 피해 ${n}`),
  psychic2: B('psychic', '약점 간파', [12, 18, 24], n => `기술에 맞은 적은 5초 동안 받는 피해 +${n}%`),
  psychic3: B('psychic', '텔레포트', [30, 45, 60], n => `구르기 대신 순간이동을 한다. 거리 +${n}%`),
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
  rock1: B('rock', '단단한 몸', [9, 14, 19], n => `받는 피해 -${n}%`),
  rock2: B('rock', '뾰족한 돌', [13, 19, 25], n => `기술을 쓰면 발밑에 뾰족한 돌 세 개를 뿌린다. 밟은 적에게 피해 ${n}`),
  rock3: B('rock', '맴도는 돌', [2, 3, 4], n => `돌 ${n}개가 둘레를 돌며 닿은 적을 때린다. 피해 12`),
  rock4: B('rock', '바위 갑옷', [12, 19, 26], n => `방에 들어설 때 피해를 ${n}까지 막아 주는 갑옷을 두른다`),
  dark1: B('dark', '급소 노리기', [10, 16, 22], n => `급소에 맞힐 확률 +${n}%`),
  dark2: B('dark', '숨통 끊기', [30, 45, 60], n => `HP가 35% 아래인 적에게 주는 피해 +${n}%`),
  dark3: B('dark', '노려보는 눈', [0.7, 1, 1.4], n => `적을 쓰러뜨리면 모든 기술의 재사용 시간 -${n}초`),
  dark4: B('dark', '잔혹한 일격', [40, 60, 80], n => `급소에 맞혔을 때의 피해 +${n}%`),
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
};
export const fusionsFor = (types: Set<GemType>, own: string[]) => Object.keys(FUSIONS).filter(k => !own.includes(k) && types.has(FUSIONS[k]!.a) && types.has(FUSIONS[k]!.b));

export const ITEMS: Record<string, { ko: string; price: number }> = {
  lifeorb: { ko: '주는 피해 +22%, 대신 받는 피해 +10%', price: 130 }, muscleband: { ko: '물리 기술의 피해 +18%', price: 90 }, wiseglasses: { ko: '특수 기술의 피해 +18%', price: 90 }, expertbelt: { ko: '효과가 굉장한 기술의 피해 +25%', price: 100 },
  scopelens: { ko: '급소에 맞힐 확률 +12%', price: 100 }, quickclaw: { ko: '기본 공격이 15% 빨라진다', price: 90 }, widelens: { ko: '기술이 닿는 범위 +20%', price: 100 }, metronome: { ko: '쉬지 않고 맞힐수록 피해가 늘어난다 (최대 +30%)', price: 110 },
  leftovers: { ko: '방을 정리할 때마다 HP 4 회복', price: 100 }, shellbell: { ko: '준 피해의 1%만큼 회복 (1초에 최대 2)', price: 130 }, bigroot: { ko: '모든 회복 +35%', price: 80 }, focussash: { ko: '쓰러질 공격을 HP 1로 버틴다 (구역마다 한 번)', price: 120 },
  assaultvest: { ko: '받는 피해 -13%', price: 110 }, rockyhelmet: { ko: '맞으면 때린 적에게 피해 40', price: 80 }, floatstone: { ko: '이동 속도 +10%', price: 80 }, lightclay: { ko: '베일과 갑옷이 60% 두꺼워진다', price: 80 },
  powerherb: { ko: '방마다 처음 쓰는 기술은 바로 다시 쓸 수 있다', price: 100 }, throatspray: { ko: '둘레로 퍼지는 기술의 피해 +30%', price: 90 }, blackbelt: { ko: '돌진하는 기술의 피해 +30%', price: 90 }, amuletcoin: { ko: '줍는 코인 +40%', price: 70 },
  kingsrock: { ko: '기술에 맞은 적이 15%로 잠시 움츠린다', price: 90 }, heavydutyboots: { ko: '바닥에 남은 불길이나 독의 피해를 받지 않는다', price: 80 }, maxrevive: { ko: '쓰러져도 한 번 HP 절반으로 일어난다', price: 220 },
};

export interface HeroLine { id: string; st: string[]; first: string[]; ability: string; ab: string; open: { ko: string; need: (m: { best: number; clears: number; kills: number }) => boolean } | null }
const H = (st: string[], first: string[], ability: string, ab: string, open: HeroLine['open'] = null): HeroLine => ({ id: st[0]!, st, first, ability, ab, open });
const at = (n: number, ko: string) => ({ ko, need: (m: { best: number }) => m.best >= n }), win = (n: number) => ({ ko: `미궁을 ${n}번 끝까지 통과`, need: (m: { clears: number }) => m.clears >= n });
/** `best` = rooms got through in one run (seven a zone). */
export const HEROES: HeroLine[] = [
  H(['bulbasaur', 'ivysaur', 'venusaur'], ['vinewhip', 'razorleaf', 'sludge'], 'overgrow', 'HP가 절반 아래면 풀타입 기술의 피해 +40%'),
  H(['charmander', 'charmeleon', 'charizard'], ['scratch', 'flamethrower', 'dragonclaw'], 'blaze', 'HP가 절반 아래면 불꽃타입 기술의 피해 +40%'),
  H(['squirtle', 'wartortle', 'blastoise'], ['watergun', 'waterpulse', 'rapidspin'], 'torrent', 'HP가 절반 아래면 물타입 기술의 피해 +40%'),
  H(['pikachu', 'pikachu', 'raichu'], ['thundershock', 'thunderbolt', 'quickattack'], 'static', '맞으면 때린 적을 마비시킨다'),
  H(['riolu', 'riolu', 'lucario'], ['forcepalm', 'quickattack', 'metalclaw'], 'innerfocus', '기술을 준비하는 동안 받는 피해 -35%', at(7, '첫 번째 구역 통과')),
  H(['ralts', 'kirlia', 'gardevoir'], ['confusion', 'psychic', 'drainingkiss'], 'synchronize', '적에게 거는 상태 이상이 50% 더 오래간다', at(7, '첫 번째 구역 통과')),
  H(['gastly', 'haunter', 'gengar'], ['lick', 'shadowball', 'sludgebomb'], 'cursedbody', '맞으면 4초 동안 주는 피해 +25%', at(14, '두 번째 구역 통과')),
  H(['froakie', 'frogadier', 'greninja'], ['watershuriken', 'waterpulse', 'nightslash'], 'protean', '다른 타입의 기술을 이어 쓰면 피해 +15%', at(14, '두 번째 구역 통과')),
  H(['gible', 'gabite', 'garchomp'], ['bite', 'dragonclaw', 'dig'], 'roughskin', '맞으면 때린 적에게 피해 30', at(21, '세 번째 구역 통과')),
  H(['swinub', 'piloswine', 'mamoswine'], ['iceshard', 'iciclecrash', 'earthpower'], 'thickfat', '받는 피해 -12%, 이동 속도 -5%', at(21, '세 번째 구역 통과')),
  H(['rowlet', 'dartrix', 'decidueye'], ['leafage', 'razorleaf', 'aerialace'], 'longreach', '날려 보내는 기술의 피해 +15%', { ko: '적 300마리 쓰러뜨리기', need: m => m.kills >= 300 }),
  H(['litwick', 'lampent', 'chandelure'], ['ember', 'shadowball', 'willowisp'], 'flashfire', '불길을 밟아도 다치지 않고, 불꽃타입 기술의 피해 +12%', { ko: '적 1,000마리 쓰러뜨리기', need: m => m.kills >= 1000 }),
  H(['zorua', 'zorua', 'zoroark'], ['furyswipes', 'darkpulse', 'uturn'], 'illusion', '구른 뒤 1.5초 동안 적이 어디로 갔는지 놓친다', win(1)),
  H(['dratini', 'dragonair', 'dragonite'], ['dragontail', 'dragonpulse', 'aquatail'], 'marvelscale', 'HP가 절반 아래면 받는 피해 -20%', win(1)),
  H(['larvitar', 'pupitar', 'tyranitar'], ['bite', 'rockslide', 'stompingtantrum'], 'sandstream', '4초마다 모래바람이 가까운 적에게 피해 10', win(2)),
  H(['eevee', 'eevee', 'eevee'], ['tackle', 'swift', 'bite'], 'adaptability', '자신과 같은 타입의 기술 피해가 더 커진다. 진화는 모은 주얼에 따라 달라진다', win(3)),
];
export const heroLine = (id: string) => HEROES.find(h => h.id === id) ?? HEROES[0]!;
/** What Eevee becomes: the type it holds the most 주얼 of. */
export const EEVEE: [GemType, string][] = [['water', 'vaporeon'], ['electric', 'jolteon'], ['fire', 'flareon'], ['psychic', 'espeon'], ['dark', 'umbreon'], ['grass', 'leafeon'], ['ice', 'glaceon']];
