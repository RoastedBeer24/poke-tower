import { CUSTOM_KO, REGION_FORMS, REGION_FORM_IDS, CUSTOM_LEVEL_MOVES, CUSTOM_MACHINE_MOVES, CUSTOM_DROP_MOVES, CUSTOM_MOVE_DESC_OVERRIDE, CUSTOM_ABILITY_DESC_OVERRIDE } from './battle/custom'; // first: this game's own moves / abilities go into the data
import { Dex } from '@pkmn/sim';
import ko from '../data/gen/ko.json';
import specData from '../data/gen/species.json';
import learnData from '../data/gen/learnsets.json';
import type { Species } from '@pkmn/sim';

export { Dex };
export const toID = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

type SpecMeta = { growth: number; catchRate: number; baseExp: number; legendary: boolean; mythical: boolean; gen: number };
const SPEC = specData.species as Record<string, SpecMeta>;
const EXP = specData.exp as Record<string, number[]>;
const SPRITES = specData.sprites as Record<string, number>;
export const REGION_DEX = specData.regionDex as Record<string, number[]>;
export const STARTER_COSTS = specData.costs as Record<string, number>;
const KO = ko as { species: Record<string, string>; moves: Record<string, string>; abilities: Record<string, string>; items: Record<string, string>; natures: Record<string, string>; types: Record<string, string> };

export function species(id: string): Species {
  return Dex.species.get(id);
}

export function specMeta(id: string): SpecMeta {
  return SPEC[species(id).num] ?? { growth: 2, catchRate: 45, baseExp: 100, legendary: false, mythical: false, gen: 9 };
}

const FORME_KO: Record<string, string> = {
  Pomona: '포모나', Mega: '메가', 'Mega-X': '메가X', 'Mega-Y': '메가Y', Alola: '알로라', Galar: '가라르', Hisui: '히스이', Paldea: '팔데아',
  Gmax: '거다이맥스', Primal: '원시', Origin: '오리진', Therian: '영물', Black: '블랙', White: '화이트', Crowned: '검왕',
  'Paldea-Combat': '팔데아 컴뱃종', 'Paldea-Blaze': '팔데아 블레이즈종', 'Paldea-Aqua': '팔데아 워터종', Bloodmoon: '붉은달',
  'Alola-Totem': '알로라 주인', Totem: '주인', 'Busted-Totem': '주인', Cosplay: '옷갈아입기', 'Rock-Star': '하드록', Belle: '마담',
  'Pop-Star': '아이돌', PhD: '닥터', Libre: '마스크드', Original: '500년 전의 색', Hoenn: '호연캡', Sinnoh: '신오캡', Unova: '하나캡',
  Kalos: '칼로스캡', Partner: '파트너캡', World: '월드캡', 'Spiky-eared': '삐쭉귀', Sunny: '태양의 모습', Rainy: '빗방울의 모습',
  Snowy: '설운의 모습', Attack: '어택폼', Defense: '디펜스폼', Speed: '스피드폼', Sandy: '모래땅도롱', Trash: '슈레도롱',
  Sunshine: '포지폼', East: '동쪽바다', Heat: '히트', Wash: '워시', Frost: '프로스트', Fan: '스핀', Mow: '커트', Sky: '스카이폼',
  Bug: '벌레', Dark: '악', Dragon: '드래곤', Electric: '전기', Fairy: '페어리', Fighting: '격투', Fire: '불꽃', Flying: '비행',
  Ghost: '고스트', Grass: '풀', Ground: '땅', Ice: '얼음', Poison: '독', Psychic: '에스퍼', Rock: '바위', Steel: '강철', Water: '물',
  'Blue-Striped': '푸른줄무늬', 'White-Striped': '하얀줄무늬', Zen: '달마모드', 'Galar-Zen': '가라르 달마모드', Summer: '여름',
  Autumn: '가을', Winter: '겨울', Resolute: '각오의 모습', Pirouette: '스텝폼', Douse: '아쿠아카세트', Shock: '번개카세트',
  Burn: '블레이즈카세트', Chill: '프리즈카세트', Bond: '유대변화', Ash: '지우개굴닌자', 'Icy Snow': '빙설', Polar: '설국',
  Tundra: '설원', Continental: '대륙', Garden: '정원', Elegant: '우아', Modern: '모던', Marine: '마린', Archipelago: '군도',
  'High Plains': '황야', Sandstorm: '사진', River: '리버', Monsoon: '스콜', Savanna: '사바나', Sun: '태양', Ocean: '오션',
  Jungle: '정글', Fancy: '팬시', Pokeball: '볼', Eternal: '영원의 꽃', F: '암컷', Blade: '블레이드폼', Small: '작은 사이즈',
  Large: '큰 사이즈', Super: '특대 사이즈', Complete: '퍼펙트폼', Unbound: '굴레를 벗어난 모습', 'Pom-Pom': '파칙파칙스타일',
  "Pa'u": '훌라훌라스타일', Sensu: '하늘하늘스타일', Dusk: '황혼의 모습', Midnight: '한밤중의 모습', School: '군집의 모습',
  Orange: '주황', Yellow: '노랑', Green: '초록', Blue: '파랑', Indigo: '남색', Violet: '보라', Meteor: '유성의 모습',
  Busted: '정체가 드러난 모습', 'Dusk-Mane': '황혼의 갈기', 'Dawn-Wings': '새벽의 날개', Ultra: '울트라', Gulping: '그대로 삼킨 모습',
  Gorging: '통째로 삼킨 모습', 'Low-Key': '로우한 모습', 'Low-Key-Gmax': '거다이맥스', Antique: '진품', 'Ruby-Cream': '루비크림',
  'Matcha-Cream': '말차크림', 'Mint-Cream': '민트크림', 'Lemon-Cream': '레몬크림', 'Ruby-Swirl': '루비믹스',
  'Caramel-Swirl': '캐러멜믹스', 'Rainbow-Swirl': '트리플믹스', Noice: '나이스페이스', Hangry: '배고픈 모양', Eternamax: '무한다이맥스',
  'Rapid-Strike': '연격의 태세', 'Rapid-Strike-Gmax': '거다이맥스 (연격)', Dada: '아빠', Shadow: '흑마 탄 모습', Four: '네 식구',
  Hero: '마이티폼', Droopy: '축 늘어진 모습', Stretchy: '쭉 뻗은 모습', 'Three-Segment': '세 마디폼', Roaming: '도보폼',
  Artisan: '범작', Masterpiece: '걸작', Wellspring: '우물의 가면', Hearthflame: '화덕의 가면', Cornerstone: '주춧돌의 가면',
  'Teal-Tera': '벽록의 가면 테라스탈', 'Wellspring-Tera': '우물의 가면 테라스탈', 'Hearthflame-Tera': '화덕의 가면 테라스탈',
  'Cornerstone-Tera': '주춧돌의 가면 테라스탈', Terastal: '테라스탈폼', Stellar: '스텔라폼',
};
/** Formes whose name means something else for one species (Calyrex rides a horse; Pikachu wears Ash's caps). */
// The Legends Z-A / Champions Mega Evolutions (battle/champions.ts).
Object.assign(FORME_KO, { 'Mega-Z': '메가Z', 'M-Mega': '메가', 'F-Mega': '메가', 'Curly-Mega': '메가', 'Droopy-Mega': '메가', 'Stretchy-Mega': '메가', 'Original-Mega': '메가' });
const SPECIES_FORME_KO: Record<string, string> = {
  'Calyrex-Ice': '백마 탄 모습', 'Zamazenta-Crowned': '방패왕', 'Xerneas-Neutral': '릴렉스모드', 'Pikachu-Original': '오리지널캡', 'Pikachu-Alola': '알로라캡',
};
export const koSpeciesNum = (num: number) => KO.species[num] ?? '???';
export function koSpecies(id: string): string {
  const s = species(id);
  const base = KO.species[s.num] ?? s.name;
  if (!s.forme) return base;
  return `${base} (${SPECIES_FORME_KO[`${s.baseSpecies}-${s.forme}`] ?? FORME_KO[s.forme] ?? s.forme})`;
}
export const koMove = (id: string) => KO.moves[toID(id)] ?? CUSTOM_KO.moves[toID(id)] ?? MOVE_KO_EXTRA[toID(id)] ?? Dex.moves.get(id).name;
/** Z-Moves and G-Max moves (Korean names from Sun / Moon and Sword / Shield; missing from the name data). */
const MOVE_KO_EXTRA: Record<string, string> = {
  breakneckblitz: '울트라대시어택', alloutpummeling: '전력무쌍격렬권', supersonicskystrike: '파이널다이브클래시', aciddownpour: '애시드포이즌딜리트',
  tectonicrage: '라이징랜드오버', continentalcrush: '월즈엔드폴', savagespinout: '절대포식회전참', neverendingnightmare: '무한암야로의유인',
  corkscrewcrash: '초월나선연격', infernooverdrive: '다이내믹풀플레임', hydrovortex: '슈퍼아쿠아토네이도', bloomdoom: '블룸샤인엑스트라',
  gigavolthavoc: '스파킹기가볼트', shatteredpsyche: '맥시멈사이브레이커', subzeroslammer: '레이징지오프리즈', devastatingdrake: '얼티밋드래곤번',
  blackholeeclipse: '블랙홀이클립스', twinkletackle: '러블리스타임팩트',
  gmaxvinelash: '거다이편타', gmaxwildfire: '거다이전화', gmaxcannonade: '거다이포격', gmaxbefuddle: '거다이갈팡질팡', gmaxvoltcrash: '거다이만뢰',
  gmaxgoldrush: '거다이금화', gmaxchistrike: '거다이회심격', gmaxterror: '거다이그림자숨기', gmaxresonance: '거다이선율', gmaxcuddle: '거다이포옹',
  gmaxreplenish: '거다이재생', gmaxmalodor: '거다이악취', gmaxmeltdown: '거다이용해', gmaxdrumsolo: '거다이난타', gmaxfireball: '거다이화구',
  gmaxhydrosnipe: '거다이저격', gmaxwindrage: '거다이폭풍', gmaxgravitas: '거다이천도', gmaxstonesurge: '거다이암진', gmaxvolcalith: '거다이분석',
  gmaxtartness: '거다이산격', gmaxsweetness: '거다이감로', gmaxsandblast: '거다이사진', gmaxstunshock: '거다이감전', gmaxcentiferno: '거다이백화',
  gmaxsmite: '거다이천벌', gmaxsnooze: '거다이수면', gmaxfinale: '거다이피날레', gmaxsteelsurge: '거다이강철', gmaxdepletion: '거다이감쇠',
  gmaxoneblow: '거다이일격', gmaxrapidflow: '거다이연격', gmaxfoamburst: '거다이거품',
};
export const koAbility = (id: string) => KO.abilities[toID(id)] ?? CUSTOM_KO.abilities[toID(id)] ?? Dex.abilities.get(id).name;
export const koItem = (id: string) => KO.items[toID(id)] ?? ITEM_KO_EXTRA[toID(id)] ?? Dex.items.get(id).name ?? id;
const KD = KO as unknown as { moveDesc?: Record<string, string>; abilityDesc?: Record<string, string> };
// 완전 운빨 대전's own versions (battle/luckFormat.ts): its screens switch these on with setLuckText.
export const LUCK_MOVE_DESC: Record<string, string> = {
  aurawheel: '누구나 쓸 수 있다. 사용자의 첫 번째 타입의 공격이 되고, 사용 후 자신의 스피드가 1랭크 오른다. (모르페코는 원작대로)',
  hyperspacefury: '누구나 쓸 수 있다. 방어 같은 기술을 무시하고 없앤다. 사용 후 자신의 방어가 1랭크 내려간다.',
  doubleshock: '전기 타입이 쓰면 자신의 전기 타입이 사라진다. 전기 타입이 아니면 실패하지 않고 대신 자신의 공격이 3랭크 떨어진다.',
  lockon: '상대를 노린다. 자신이나 상대가 교체될 때까지 자신의 기술이 그 상대에게 반드시 맞는다.',
};
export const LUCK_ABILITY_DESC: Record<string, string> = {
  forecast: '날씨에 맞게 자신의 타입이 바뀐다(맑음 불꽃, 비 물, 눈 얼음, 모래바람 바위). 날씨가 없으면 원래 타입. (캐스퐁은 원작대로)',
  flowergift: '맑음일 때 자신과 같은 편의 공격·특수방어가 1.5배.',
  hungerswitch: '매 턴 끝에 배부른 모양(공격·특수공격 1.1배)과 배고픈 모양(스피드 1.25배)이 번갈아 바뀐다. (모르페코는 원작대로)',
  poisonpuppeteer: '자신이 독·맹독으로 만든 상대는 혼란에도 빠진다.',
  teraformzero: '처음 등장할 때와 테라스탈할 때 날씨와 필드를 모두 없앤다.',
  embodyaspectteal: '처음 등장할 때 스피드가 1랭크, 테라스탈하면 1랭크 더 오른다. (오거폰은 원작대로)',
  embodyaspecthearthflame: '처음 등장할 때 공격이 1랭크, 테라스탈하면 1랭크 더 오른다. (오거폰은 원작대로)',
  embodyaspectwellspring: '처음 등장할 때 특수방어가 1랭크, 테라스탈하면 1랭크 더 오른다. (오거폰은 원작대로)',
  embodyaspectcornerstone: '처음 등장할 때 방어가 1랭크, 테라스탈하면 1랭크 더 오른다. (오거폰은 원작대로)',
  battlebond: '상대를 쓰러뜨리면 공격·특수공격·스피드가 1랭크씩 오른다(한 번).',
  disguise: '처음 받는 공격 기술의 피해를 막는다. 대신 최대 HP의 1/8을 잃는다(한 번). (따라큐는 원작대로)',
  iceface: '처음 받는 물리 공격의 피해를 막는다. 눈이 내리면 다시 막을 수 있게 된다. (빙큐보는 원작대로)',
  multitype: '등장할 때 자신의 타입이 플레이트의 타입, 없으면 첫 번째 기술의 타입이 된다. (아르세우스는 원작대로)',
  rkssystem: '등장할 때 자신의 타입이 지금 상대에게 가장 효과가 좋은 자신의 공격 기술 타입이 된다. (실버디는 원작대로)',
  powerconstruct: '처음으로 HP가 절반 이하가 되면 턴 끝에 최대 HP의 절반을 회복한다(한 번). (지가르데는 원작대로)',
  schooling: 'HP가 최대 HP의 1/4보다 많은 동안 공격·방어·특수공격·특수방어가 1.1배. (약어리는 원작대로)',
  shieldsdown: 'HP가 절반보다 많은 동안 상태이상에 걸리지 않고 방어·특수방어가 1.1배. 처음으로 절반 이하가 되면 스피드가 1랭크 오른다. (메테노는 원작대로)',
  stancechange: '실드 상태(방어·특수방어 1.1배, 공격·특수공격 0.9배)로 시작해 공격 기술을 쓰면 블레이드 상태(그 반대), 변화 기술을 쓰면 다시 실드 상태가 된다. (킬가르도는 원작대로)',
  terashift: '처음 등장할 때 방어와 특수방어가 각각 50% 확률로 1랭크 오른다. (테라파고스는 원작대로)',
  zenmode: 'HP가 절반 이하인 동안 특수공격·특수방어가 1.2배, 스피드가 0.8배. (불비달마는 원작대로)',
  zerotohero: '한 번 교체되어 물러났다가 다시 나오면 그 대전 동안 공격·특수공격이 1.2배. (돌핀맨은 원작대로)',
  telepathy: '상대가 자신에게 쓰는 변화 기술이 30% 확률로 빗나간다. 편의 공격도 받지 않는다.',
  healer: '매 턴 끝에 30% 확률로 자신의 상태이상을 고친다. 옆에 있는 편의 상태이상도 30% 확률로 고친다.',
  receiver: '기절한 자신의 포켓몬 대신 나오면 그 포켓몬의 특성을 물려받는다. 더블에서는 옆의 편이 기절해도 물려받는다.',
  powerofalchemy: '자신이 쓰러뜨린 상대의 특성을 얻는다. 더블에서는 옆의 편이 기절해도 물려받는다.',
  powerspot: '자신의 물리 기술 위력이 1.2배. 더블에서는 편의 기술 위력도 1.3배.',
  costar: '나왔을 때 편이 없으면 상대의, 있으면 편의 능력 변화를 그대로 베낀다.',
  flowerveil: '자신은 상대에 의해 능력이 떨어지지 않고 잠들지 않는다. 풀 타입인 편도 원작대로 지킨다.',
  runaway: '교체를 막는 특성·기술에 걸리지 않는다. 교체되어 물러날 때 HP를 1/8 회복한다.',
  anticipation: '나왔을 때 상대가 가진 효과가 굉장한 기술이나 일격기 중 가장 강한 것을 감지한다. 자신이 필드에 있는 동안 같은 편은 그 기술을 받지 않는다(효과가 없다).',
  forewarn: '나왔을 때 상대가 가진 가장 위력이 높은 기술을 감지한다. 자신이 필드에 있는 동안 같은 편은 그 기술을 받지 않는다(효과가 없다).',
  aurabreak: '페어리오라·다크오라의 효과를 반대로 만든다. 나왔을 때 필드·룸 효과와 자신의 진영의 함정을 모두 없애고, 없앤 것이 있으면 자신의 가장 높은 능력이 1랭크 오른다. 함정의 영향을 받지 않는다.',
  battlearmor: '급소에 맞지 않는다. 급소를 막아내면 그 공격의 피해가 절반이 되고, 방어·특수방어 중 높은 쪽이 1랭크 오른다.',
  shellarmor: '급소에 맞지 않는다. 급소를 막아내면 그 공격의 피해가 절반이 되고, 공격·특수공격 중 높은 쪽이 1랭크 오른다.',
  bigpecks: '상대에 의해 방어·특수방어가 떨어지지 않는다. 방어와 특수방어가 1.2배.',
  colorchange: '나왔을 때와 매 턴의 시작과 끝에 자신의 타입이 무작위 타입(하나 또는 둘)으로 바뀐다.',
  damp: '자신이 필드에 있는 동안 모든 포켓몬이 받는 불꽃 기술의 피해가 절반, 물 기술의 명중률이 15 오르고, 자폭·대폭발 같은 기술을 쓸 수 없다. 맑음(끝의대지 포함) 동안에는 효과가 없다.',
  defeatist: 'HP가 절반보다 많으면 공격·특수공격이 1.3배, 절반 이하면 0.85배.',
  heavymetal: '자신의 무게가 2배가 된다. 접촉 기술의 위력이 1.15배, 헤비봄버·히트스탬프의 위력이 2배.',
  illuminate: '명중률이 떨어지지 않고 상대의 회피율을 무시한다. 자신이 필드에 있는 동안 모든 포켓몬의 공격 기술(일격기 제외)은 명중률 100으로 다뤄진다.',
  innerfocus: '풀죽음·혼란에 걸리지 않고 위협에 공격이 떨어지지 않는다. 이것을 막아낼 때마다 공격·특수공격 중 높은 쪽이 1랭크 오른다.',
  keeneye: '명중률이 떨어지지 않고 상대의 회피율을 무시한다. 자신의 모든 기술의 명중률이 15 오른다.',
  klutz: '자신은 지닌 도구를 쓸 수 없다. 자신이 필드에 있는 동안 상대 포켓몬이 지닌 도구도 효과가 없다(나무열매와 내던지기는 그대로).',
  lightmetal: '자신의 무게가 절반이 된다. 원래 무게가 무거울수록 스피드가 많이 오른다(5~25%).',
  longreach: '접촉하지 않고 공격한다. 원래 접촉하지 않는 기술의 피해가 1.15배.',
  magmaarmor: '얼음 상태가 되지 않는다. 얼음 기술의 피해가 절반. 접촉 공격을 한 상대는 50% 확률로 마그마에 데어 피해를 입는다(스텔스록처럼 불꽃 상성에 따라).',
  propellertail: '상대의 기술을 끌어당기는 효과를 무시한다. 물 기술을 받으면 피해 없이 스피드가 1랭크 오르고, 물 기술을 써도 스피드가 1랭크 오른다.',
  rivalry: '종족값 합계가 자신보다 높은 상대에게 주는 피해가 1.3배.',
  slowstart: '나온 뒤 3턴 동안 공격·방어·특수공격·특수방어·스피드가 절반. 3턴이 지나면 공격·방어·특수공격·특수방어·스피드가 모두 최대(6랭크)로 오른다.',
  stall: '자신의 기술이 늦게 나온다. 자신이 필드에 있는 동안 같은 편 포켓몬이 상대 기술에 잘 맞지 않는다(명중률 0.8배).',
  stalwart: '상대의 기술을 끌어당기는 효과를 무시하고 강제로 교체되지 않는다. 강제 교체 기술을 받으면 다음 공격 기술이 반드시 맞고 피해가 1.3배.',
  suctioncups: '강제로 교체되지 않는다. 강제 교체를 막아내면 방어·특수방어 중 높은 쪽이 1랭크 오른다. 매 턴 끝에 최대 HP의 1/16을 회복한다.',
  tangledfeet: '상대 기술에 잘 맞지 않는다(명중률 0.9배).',
  truant: '기술을 쓴 다음 턴은 쉰다. 쉬는 턴에는 받는 피해가 절반이 되고 최대 HP의 1/8을 회복한다.',
  unnerve: '자신이 필드에 있는 동안 상대 포켓몬이 지닌 도구는 효과가 없다(나무열매도 먹을 수 없다).',
};
export const LUCK_ITEM_DESC: Record<string, string> = {
  absorbbulb: '물 기술을 받거나 쓰면(효과가 없어도) 특수공격이 1랭크 오른다. 한 번 쓰면 없어진다.',
  cellbattery: '전기 기술을 받거나 쓰면(효과가 없어도) 공격이 1랭크 오른다. 한 번 쓰면 없어진다.',
  luminousmoss: '물 기술을 받거나 쓰면(효과가 없어도) 특수방어가 1랭크 오른다. 한 번 쓰면 없어진다.',
  snowball: '얼음 기술을 받거나 쓰면(효과가 없어도) 공격이 1랭크 오른다. 한 번 쓰면 없어진다.',
  electricseed: '일렉트릭필드가 되거나 전기 기술을 받거나 쓰면(효과가 없어도) 방어가 1랭크 오른다. 한 번 쓰면 없어진다.',
  grassyseed: '그래스필드가 되거나 풀 기술을 받거나 쓰면(효과가 없어도) 방어가 1랭크 오른다. 한 번 쓰면 없어진다.',
  mistyseed: '미스트필드가 되거나 페어리 기술을 받거나 쓰면(효과가 없어도) 특수방어가 1랭크 오른다. 한 번 쓰면 없어진다.',
  psychicseed: '사이코필드가 되거나 에스퍼 기술을 받거나 쓰면(효과가 없어도) 특수방어가 1랭크 오른다. 한 번 쓰면 없어진다.',
  flameorb: '턴 끝에 지닌 포켓몬을 화상으로 만든다. 처음부터 지니고 나온 포켓몬은 화상의 피해와 공격 감소를 받지 않는다(빼앗은 포켓몬은 그대로 받는다).',
  toxicorb: '턴 끝에 지닌 포켓몬을 맹독으로 만든다. 처음부터 지니고 나온 포켓몬은 맹독의 피해를 받지 않는다(빼앗은 포켓몬은 그대로 받는다).',
  ringtarget: '지닌 포켓몬의 공격 기술이 상대의 타입 상성 무효(효과가 없음)를 무시하고 맞는다.',
  shedshell: '교체를 막는 특성·기술에 걸리지 않는다. 교체되어 물러날 때 최대 HP의 1/8을 회복한다.',
};
let LUCK_TEXT = false;
export const setLuckText = (on: boolean) => { LUCK_TEXT = on; };
const luckMark = (t: string | undefined) => (LUCK_TEXT && t ? `[운빨] ${t}` : undefined);
export const koMoveDesc = (id: string) => luckMark(LUCK_MOVE_DESC[toID(id)]) ?? CUSTOM_MOVE_DESC_OVERRIDE[toID(id)] ?? KD.moveDesc?.[toID(id)] ?? CUSTOM_KO.moveDesc[toID(id)] ?? zMoveDesc(id) ?? '';
/** The generic Z-Moves (the 18 typed ones) have no Korean text in the name data; the simulator's English texts are not bundled. */
const zMoveDesc = (id: string) => (Dex.moves.get(id).isZ && Dex.moves.get(id).basePower === 1 ? 'Z파워로 온 힘을 다해 공격한다. 위력은 원래 기술에 따라 달라진다.' : undefined);
/** The original games' text, before this game's or Champions' change (the 고유 요소 도감's before → after). */
export const koMoveDescOriginal = (id: string) => KD.moveDesc?.[toID(id)] ?? '';
export const koAbilityDescOriginal = (id: string) => KD.abilityDesc?.[toID(id)] ?? '';
export const koAbilityDesc = (id: string) => luckMark(LUCK_ABILITY_DESC[toID(id)]) ?? CUSTOM_ABILITY_DESC_OVERRIDE[toID(id)] ?? KD.abilityDesc?.[toID(id)] ?? CUSTOM_KO.abilityDesc[toID(id)] ?? '';
export const koItemDesc = (id: string): string | undefined => luckMark(LUCK_ITEM_DESC[toID(id)]) ?? (KO as { itemDesc?: Record<string, string> }).itemDesc?.[toID(id)] ?? megaStoneDesc(id);
/** The new Mega Stones (Legends Z-A / Champions, battle/champions.ts) have no text in the name data: the official wording of the others. */
function megaStoneDesc(id: string): string | undefined {
  const it = Dex.items.get(id);
  const user = it.megaStone && it.itemUser?.[0];
  return user ? `${koSpecies(Dex.species.get(user).baseSpecies)}에게 지니게 하면 배틀할 때 메가진화할 수 있는 신비한 메가스톤의 일종.` : undefined;
}
/** A move's type as every Pokemon here uses it: a plain Hidden Power is Dark, since every Pokemon in this game has
 *  perfect IVs (the battle sets all to 31); "Hidden Power Fire" and the like keep their own. Battle-only changes (Weather
 *  Ball, -ate abilities, plates...) are worked out in battle/calc.ts `moveTypeOf`. */
export const moveType = (id: string): string => (toID(id) === 'hiddenpower' ? 'Dark' : Dex.moves.get(id).type);
/** One-line move summary + description for tooltips. */
export function moveTip(id: string, power?: number, baseId?: string): string {
  const m = Dex.moves.get(id);
  // A Z-Move / Max Move takes its category from the move it is built on (the data has them all physical).
  const base = baseId ? Dex.moves.get(baseId) : undefined;
  const category = base?.exists && base.category !== 'Status' && m.category !== 'Status' ? base.category : m.category;
  const cat = category === 'Physical' ? '물리' : category === 'Special' ? '특수' : '변화';
  const bits = [`${koType(moveType(m.id))} · ${cat}`];
  if (power ?? m.basePower) bits.push(`위력 ${power ?? m.basePower}`);
  bits.push(`명중 ${m.accuracy === true ? '—' : m.accuracy}`);
  if (m.priority) bits.push(`우선도 ${m.priority > 0 ? '+' : ''}${m.priority}`);
  if (m.flags.contact) bits.push('접촉');
  return `${koMove(m.id)} (${bits.join(' · ')})\n${koMoveDesc(m.id)}`;
}
export const abilityTip = (id: string) => `${koAbility(id)}: ${koAbilityDesc(id)}`;
export const koType = (t: string) => KO.types[toID(t)] ?? t;
export const koNature = (n: string) => KO.natures[toID(n)] ?? n;
const ITEM_KO_EXTRA: Record<string, string> = {
  linkingcord: '연결의끈', flygonite: '플라이곤나이트', jumpluffite: '솜솜코나이트', infernapite: '초염몽나이트', empoleonite: '엠페르트나이트', torterrite: '토대부기나이트', serperiorite: '샤로다나이트', samurottite: '대검귀나이트', parasectite: '파라섹트나이트', tropiusite: '트로피우스나이트', whiscashite: '메깅나이트', bronzongite: '동탁군나이트', torkoalite: '코터스나이트', palossandite: '모래성이당나이트', abilitycapsule: '특성캡슐', leek: '대파', mail: '메일',
  // Z-Crystals (Sun / Moon Korean names; missing from the name data)
  normaliumz: '노말Z', firiumz: '불꽃Z', wateriumz: '물Z', electriumz: '전기Z', grassiumz: '풀Z', iciumz: '얼음Z',
  fightiniumz: '격투Z', poisoniumz: '독Z', groundiumz: '땅Z', flyiniumz: '비행Z', psychiumz: '에스퍼Z', buginiumz: '벌레Z',
  rockiumz: '바위Z', ghostiumz: '고스트Z', dragoniumz: '드래곤Z', darkiniumz: '악Z', steeliumz: '강철Z', fairiumz: '페어리Z',
  pikaniumz: '피카츄Z', aloraichiumz: '라이츄Z', decidiumz: '모크나이퍼Z', inciniumz: '어흥염Z', primariumz: '누리레느Z',
  tapuniumz: '카푸Z', marshadiumz: '마샤도Z', snorliumz: '잠만보Z', eeviumz: '이브이Z', mewniumz: '뮤Z', pikashuniumz: '지우피카츄Z',
  solganiumz: '솔가레오Z', lunaliumz: '루나아라Z', ultranecroziumz: '울트라네크로Z', mimikiumz: '따라큐Z', lycaniumz: '루가루암Z',
  kommoniumz: '짜랑고우거Z',
  // Gen 2 items
  berry: '열매', berserkgene: '버서크유전자', bitterberry: '쓴열매', burntberry: '탄열매', goldberry: '금열매', iceberry: '얼음열매',
  mintberry: '박하열매', miracleberry: '기적의열매', mysteryberry: '신비의열매', pinkbow: '분홍리본', polkadotbow: '물방울리본',
  przcureberry: '마비치료열매', psncureberry: '독치료열매',
};

export const TYPES = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
export const NATURES = Dex.natures.all().map(n => n.id);

// ---------- sprites ----------
const SPRITE_ROOT = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
/** Forms with no sprite of their own that look like another. */
const SPRITE_SAME: Record<string, string> = { meowsticmmega: 'meowsticfmega' };
export function spriteId(id: string): number {
  const s = species(id);
  return SPRITES[s.id] ?? SPRITES[SPRITE_SAME[s.id] ?? ''] ?? s.num;
}
export function spriteUrls(id: string, opts: { back?: boolean; shiny?: boolean } = {}): string[] {
  const n = spriteId(id);
  const back = opts.back ? 'back/' : '';
  const shiny = opts.shiny ? 'shiny/' : '';
  return [
    `${SPRITE_ROOT}/pokemon/other/showdown/${back}${shiny}${n}.gif`,
    `${SPRITE_ROOT}/pokemon/${back}${shiny}${n}.png`,
    `${SPRITE_ROOT}/pokemon/${back}${species(id).num}.png`,
  ];
}
export const iconUrl = (id: string) => `${SPRITE_ROOT}/pokemon/${spriteId(id)}.png`;
export const itemIconUrl = (id: string) => {
  const name = Dex.items.get(id).name.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');
  return `${SPRITE_ROOT}/items/${name}.png`;
};
export const cryUrl = (id: string) => `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${species(id).num}.ogg`;

// ---------- learnsets ----------
// Compact table built by tools/build-learnsets.mjs (the simulator's full learnsets are left out of the build).
type Compact = { L: [number, string][]; E: string[]; M: string[] };
const LEARN = learnData as unknown as Record<string, Compact>;
// This game's own level-up moves (battle/custom.ts).
for (const [id, moves] of Object.entries(CUSTOM_LEVEL_MOVES)) if (LEARN[id] && !moves.every(([, m]) => LEARN[id].L.some(([, x]) => x === m))) LEARN[id].L.push(...moves);
// 포모나 regional forms: the original's learnset, changed (battle/regionForms.ts).
for (const [id, f] of Object.entries(REGION_FORMS)) {
  const b = LEARN[f.base];
  const drop = new Set([...f.drop, ...f.level, ...(f.evoMoves ?? [])]);
  LEARN[id] = { L: [...b.L.filter(([, m]) => !drop.has(m)), ...(f.evoMoves ?? []).map(m => [0, m] as [number, string]), ...f.level.map(m => [1, m] as [number, string])],
    E: [...b.E], M: [...new Set([...b.M.filter(m => !f.drop.includes(m)), ...f.machine])] } as Compact;
}
for (const [id, moves] of Object.entries(CUSTOM_MACHINE_MOVES)) if (LEARN[id]) for (const m of moves) if (!LEARN[id].M.includes(m)) LEARN[id].M.push(m);
for (const [id, moves] of Object.entries(CUSTOM_DROP_MOVES)) if (LEARN[id]) {
  const l = LEARN[id];
  LEARN[id] = { L: l.L.filter(([, m]) => !moves.includes(m)), E: l.E.filter(m => !moves.includes(m)), M: l.M.filter(m => !moves.includes(m)) };
}
function learnsetOf(id: string): Compact | undefined {
  let s = species(id);
  for (let i = 0; i < 4; i++) {
    const ls = LEARN[s.id];
    if (ls) return ls;
    const next = s.changesFrom || s.baseSpecies;
    if (!next || toID(next) === s.id) break;
    s = species(next);
  }
  return undefined;
}
const usable = (m: string) => Dex.moves.get(m).exists && !Dex.moves.get(m).isNonstandard;
/** [level, moveId] pairs from the latest generation the species appeared in. */
export function levelMoves(id: string): [number, string][] {
  return (learnsetOf(id)?.L ?? []).filter(([, m]) => usable(m)).map(([l, m]) => [l, m] as [number, string]).sort((a, b) => a[0] - b[0]);
}
export function movesAtLevel(id: string, level: number): string[] {
  return levelMoves(id).filter(([l]) => l === level).map(([, m]) => m);
}
/** Default moveset: last four distinct level-up moves at or below `level`. */
export function defaultMoves(id: string, level: number): string[] {
  const learned = levelMoves(id).filter(([l]) => l <= level).map(([, m]) => m);
  const uniq = [...new Set(learned.reverse())];
  const attacking = uniq.filter(m => Dex.moves.get(m).category !== 'Status');
  const status = uniq.filter(m => Dex.moves.get(m).category === 'Status');
  const pick = [...attacking.slice(0, 3), ...status.slice(0, 1)];
  for (const m of uniq) if (pick.length < 4 && !pick.includes(m)) pick.push(m);
  // A few species have no level-up learnset in the data; fall back to what they can learn otherwise.
  if (!pick.length) {
    const other = tmMoves(id).filter(m => Dex.moves.get(m).category !== 'Status').slice(0, 4);
    return other.length ? other : ['tackle'];
  }
  return pick.slice(0, 4);
}
export function relearnable(id: string, level: number): string[] {
  return [...new Set(levelMoves(id).filter(([l]) => l <= level).map(([, m]) => m))];
}
function sourceMoves(id: string, kind: 'E' | 'M'): string[] {
  // Walk back to the base form for egg moves.
  let s = species(id);
  if (kind === 'E') while (s.prevo) s = species(s.prevo);
  return (learnsetOf(s.id)?.[kind] ?? []).filter(usable);
}
/** How many species (forms included) can learn a move at all: 1-2 means a signature move. */
let LEARNERS: Map<string, number> | null = null;
export function moveLearners(move: string): number {
  if (!LEARNERS) {
    LEARNERS = new Map();
    for (const ls of Object.values(LEARN)) for (const m of new Set([...ls.L.map(([, x]) => x), ...ls.E, ...ls.M])) LEARNERS.set(m, (LEARNERS.get(m) ?? 0) + 1);
  }
  return LEARNERS.get(move) ?? 0;
}
export const eggMoves = (id: string) => sourceMoves(id, 'E');
export const tmMoves = (id: string) => sourceMoves(id, 'M');

// ---------- evolution ----------
export const prevoOf = (id: string): string | undefined => { const p = species(id).prevo; return p ? species(p).id : undefined; };
export function baseForm(id: string): string {
  let s = species(id);
  if (s.battleOnly) s = species(Array.isArray(s.battleOnly) ? s.battleOnly[0] : s.battleOnly);
  while (s.prevo) s = species(s.prevo);
  return s.id;
}

export interface EvoOption {
  to: string;
  by: 'level' | 'item' | 'trade' | 'friendship' | 'other';
  level?: number;
  item?: string;
  /** Only at night (the 포모나 forms' stone evolutions; bag.ts asks the clock). */
  night?: boolean;
  /** Only once the Pokemon has fainted this many times (`Mon.faints`, counted in climb battles). */
  faints?: number;
  /** A friendship evolution's own bar (else mon.ts FRIEND_EVOLVE) and a move type it must know (달코퀸 포모나: Fairy). */
  friendship?: number;
  moveType?: string;
}
/** The extra condition of a 포모나 form's stone evolution (night, fainted N times). */
function regionEvo(id: string): Partial<EvoOption> {
  const e = REGION_FORM_IDS.includes(id) ? REGION_FORMS[id].evo : undefined;
  return { ...(e?.night ? { night: true } : {}), ...(e?.faints ? { faints: e.faints } : {}),
    ...(e?.friendship ? { friendship: e.friendship } : {}), ...(e?.moveType ? { moveType: e.moveType } : {}) };
}
/** Whether an evolution's extra condition holds for this Pokemon now. */
export function evoConditionMet(e: EvoOption, m: { faints?: number; friendship?: number; moves?: { id: string }[] }, night: boolean): boolean {
  return (!e.night || night) && (m.faints ?? 0) >= (e.faints ?? 0) && (m.friendship ?? 70) >= (e.friendship ?? 0)
    && (!e.moveType || (m.moves ?? []).some(x => Dex.moves.get(x.id).type === e.moveType));
}
/** The extra condition in words, for menus ('' when there is none). */
export function evoConditionText(e: EvoOption): string {
  return [e.night ? '밤에' : '', e.faints ? `${e.faints}번 이상 기절한 뒤` : '', e.friendship ? `친밀도 ${e.friendship} 이상` : '',
    e.moveType ? `${koType(e.moveType)}타입 기술을 알 때` : ''].filter(Boolean).join(' ');
}
export function evolutions(id: string): EvoOption[] {
  const s = species(id);
  const out: EvoOption[] = [];
  for (const e of s.evos ?? []) {
    const t = species(e);
    if (!t.exists || t.isNonstandard === 'CAP' || t.isNonstandard === 'Custom') continue;
    if (t.evoType === 'useItem') out.push({ to: t.id, by: 'item', item: toID(t.evoItem ?? ''), ...regionEvo(t.id) });
    else if (t.evoType === 'trade') out.push({ to: t.id, by: 'trade', item: t.evoItem ? toID(t.evoItem) : undefined });
    else if (t.evoType === 'levelFriendship') out.push({ to: t.id, by: 'friendship', level: 20, ...regionEvo(t.id) });
    else if (!t.evoType && t.evoLevel) out.push({ to: t.id, by: 'level', level: t.evoLevel });
    else out.push({ to: t.id, by: 'other', level: t.evoLevel ?? 32 });
  }
  return out;
}
/** Evolutions that trigger on level up at `level`. */
export function levelEvos(id: string, level: number): string[] {
  return evolutions(id).filter(e => e.by !== 'item' && e.by !== 'trade' && level >= (e.level ?? 999)).map(e => e.to);
}
/** For generated enemies: evolve the species as far as its level reasonably allows. */
export function evolveForLevel(id: string, level: number, pick: <T>(a: T[]) => T): string {
  let cur = id;
  for (let i = 0; i < 3; i++) {
    const evos = evolutions(cur).filter(e => {
      if (e.by === 'item' || e.by === 'trade') return level >= 34;
      return level >= (e.level ?? 32);
    });
    if (!evos.length) break;
    cur = pick(evos).to;
  }
  return cur;
}

// ---------- exp ----------
export function expForLevel(id: string, level: number): number {
  const table = EXP[specMeta(id).growth] ?? EXP[2];
  return table[Math.min(100, Math.max(1, level))] ?? 0;
}

export function bst(id: string): number {
  const b = species(id).baseStats;
  return b.hp + b.atk + b.def + b.spa + b.spd + b.spe;
}

/** The Paradox Pokemon (Koraidon / Miraidon apart: those are restricted legendaries). */
export const isParadox = (id: string) => species(id).tags.includes('Paradox');

export function isLegendary(id: string): boolean {
  const m = specMeta(id);
  return m.legendary || m.mythical || species(id).tags.includes('Sub-Legendary') || species(id).tags.includes('Paradox');
}

/** Species that can appear in the game (no CAP, no Pokestar etc). */
export const ALL_SPECIES = Dex.species
  .all()
  .filter(s => s.num > 0 && s.num <= 1025 && (!s.forme || REGION_FORM_IDS.includes(s.id)) && s.isNonstandard !== 'CAP' && s.isNonstandard !== 'Custom' && s.isNonstandard !== 'LGPE')
  .map(s => s.id);
/** Only the original games' Pokemon (no 포모나 region forms): the quiz, high-low and other guessing games. */
export const ORIGINAL_SPECIES = ALL_SPECIES.filter(id => !REGION_FORM_IDS.includes(id));
