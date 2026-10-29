// Talking to the follower (HGSS walks): the Pokemon behind you reacts to where you are, the weather, the hour, how it
// is doing and how fond of you it is, with one of HGSS's emote balloons (public/town/emote_follow.png from
// pokeemerald-expansion's HGSS rip, tools/town/emotes.py). Talking makes it a little fonder of you (capped per day),
// and now and then, in 아스달, it hands over something it picked up (once a day at most; 아스달 bag items only).
import { iga, eun, eul } from './battle/josa';
import type { Weather } from './weather';

/** HGSS emote balloons in emote_follow.png order (FOLLOWER_EMOTION_*): two frames each. */
export const EMOTIONS = ['happy', 'neutral', 'sad', 'upset', 'angry', 'pensive', 'love', 'surprise', 'curious', 'music', 'poisoned'] as const;
export type Emotion = typeof EMOTIONS[number];
export const emotionIndex = (e: Emotion) => EMOTIONS.indexOf(e);

export type PlaceKind = 'center' | 'gym' | 'league' | 'tower' | 'mart' | 'home' | 'lab' | 'cave' | 'ruins' | 'forest' | 'desert'
  | 'mountain' | 'sea' | 'shore' | 'town' | 'route' | 'indoor';

/** What kind of place a map is, from its key and what the region index says about it. */
export function placeKind(key: string, info: { name?: string; outdoor?: boolean; sea?: boolean } = {}, surfing = false): PlaceKind {
  const k = key.replace(/^asdal\//, ''), name = info.name ?? '';
  if (surfing) return 'sea';
  if (k === 'center' || k === 'center2' || name.includes('포켓몬센터')) return 'center';
  if (k === 'gym' || k.startsWith('gym_')) return 'gym';
  if (k.startsWith('lg_')) return 'league';
  if (k === 'towerlobby' || k === 'towertop') return 'tower';
  if (k === 'mart' || /상점|마트|백화점/.test(name)) return 'mart';
  if (k === 'home' || k === 'home2f') return 'home';
  if (name.includes('연구소')) return 'lab';
  if (/^(icecave|slab|underground|vr_|hideout)/.test(k) || name.includes('동굴')) return 'cave';
  if (/^(ruins|rockruins|tomb|ujet|sp_|st_|abydos)/.test(k)) return 'ruins';
  if (k === 'forest' || k === 'sf_nw' || name.includes('숲')) return 'forest';
  if (k === 'route6') return 'desert';
  if (k === 'musan') return 'mountain';
  if (!info.outdoor && k !== 'mauville') return 'indoor';
  if (info.sea) return 'shore';
  if (k === 'mauville' || /(시티|마을|시)$/.test(name) || k === 'nineveh' || k === 'ur') return 'town';
  return 'route';
}

export interface PetCtx {
  /** Nickname or species name. */
  name: string;
  /** Lower-case type names ('fire', 'water'...). */
  types: string[];
  friendship: number;
  /** HP left, 0-1. */
  hp: number;
  status?: string;
  /** The map key (story places have their own lines). */
  map: string;
  place: PlaceKind;
  outdoor: boolean;
  weather: Weather | null;
  phase: 'dawn' | 'day' | 'evening' | 'night';
  season: 'spring' | 'summer' | 'autumn' | 'winter';
}
export interface PetLine { text: string; emotion: Emotion }
type Line = [Emotion, (n: string) => string];

const STATUS: Record<string, Line[]> = {
  psn: [['poisoned', n => `${iga(n)} 독 때문에 몸을 떨고 있다…`], ['poisoned', n => `${iga(n)} 독이 퍼져 괴로운 듯하다. 서둘러 치료해 주자.`]],
  brn: [['upset', n => `${iga(n)} 화상 때문에 괴로워 보인다…`], ['upset', n => `${iga(n)} 덴 곳이 쓰라린지 얼굴을 찡그리고 있다.`]],
  par: [['upset', n => `${iga(n)} 몸이 저려서 떨고 있다.`], ['upset', n => `${iga(n)} 마비 때문에 걸음이 무거워 보인다.`]],
  slp: [['neutral', n => `${iga(n)} 꾸벅꾸벅 졸면서 따라오고 있다…`]],
  frz: [['sad', n => `${iga(n)} 얼어붙어서 덜덜 떨고 있다.`]],
};
STATUS.tox = STATUS.psn;

const TIRED: Line[] = [
  ['sad', n => `${iga(n)} 많이 지쳐 보인다… 쉬게 해 주자.`],
  ['sad', n => `${iga(n)} 비틀거리면서도 열심히 따라오고 있다.`],
  ['sad', n => `${iga(n)} 숨을 고르며 힘겹게 걷고 있다.`],
];

const FRIEND: [number, Line[]][] = [
  [220, [
    ['love', n => `${iga(n)} 몸을 꼭 붙이며 행복해하고 있다!`],
    ['love', n => `${iga(n)} 깊은 믿음이 담긴 눈으로 이쪽을 바라보고 있다.`],
    ['love', n => `${eun(n)} 언제까지나 함께하고 싶다는 듯 곁을 떠나지 않는다.`],
    ['happy', n => `${eun(n)} 함께 걷는 것이 무엇보다 즐거운 모양이다.`],
  ]],
  [150, [
    ['happy', n => `${iga(n)} 즐거운 듯이 몸을 흔들고 있다.`],
    ['happy', n => `${iga(n)} 신이 나서 폴짝 뛰었다!`],
    ['happy', n => `${iga(n)} 이쪽을 보며 기쁜 듯이 울었다.`],
    ['music', n => `${iga(n)} 콧노래라도 부르듯 가볍게 걷고 있다.`],
  ]],
  [70, [
    ['neutral', n => `${iga(n)} 이쪽을 빤히 바라보고 있다.`],
    ['curious', n => `${iga(n)} 주위를 두리번거리고 있다.`],
    ['neutral', n => `${iga(n)} 발걸음을 맞추며 따라오고 있다.`],
  ]],
  [0, [
    ['pensive', n => `${iga(n)} 아직 조금 낯을 가리는 것 같다.`],
    ['neutral', n => `${iga(n)} 슬쩍 시선을 피했다.`],
    ['pensive', n => `${eun(n)} 어딘가 데면데면한 태도다.`],
  ]],
];

const PLACE: Record<PlaceKind, Line[]> = {
  center: [
    ['happy', n => `${iga(n)} 포켓몬센터의 익숙한 냄새에 안심한 듯하다.`],
    ['curious', n => `${iga(n)} 회복 기계 쪽을 힐끔거리고 있다.`],
    ['neutral', n => `${iga(n)} 푹신한 소파 옆에서 느긋하게 쉬고 있다.`],
  ],
  gym: [
    ['pensive', n => `${iga(n)} 체육관의 팽팽한 공기에 몸을 바짝 긴장하고 있다.`],
    ['angry', n => `${iga(n)} 어서 싸우고 싶어 안달이 난 듯하다.`],
    ['neutral', n => `${iga(n)} 관장이 있는 쪽을 똑바로 노려보고 있다.`],
  ],
  league: [
    ['pensive', n => `${iga(n)} 긴장한 얼굴로 앞을 똑바로 보고 있다.`],
    ['angry', n => `${eun(n)} 여기까지 온 이상 물러설 생각이 없어 보인다.`],
  ],
  tower: [
    ['angry', n => `${iga(n)} 탑 위쪽을 올려다보며 의욕을 불태우고 있다.`],
    ['pensive', n => `${iga(n)} 높이 솟은 탑의 기척에 귀를 기울이고 있다.`],
  ],
  mart: [
    ['curious', n => `${iga(n)} 진열대의 물건을 하나하나 살펴보고 있다.`],
    ['neutral', n => `${iga(n)} 계산대 앞에서 얌전히 기다리고 있다.`],
  ],
  home: [
    ['happy', n => `${iga(n)} 집에 돌아와 마음이 놓인 것 같다.`],
    ['love', n => `${iga(n)} 부엌에서 풍기는 좋은 냄새에 코를 킁킁거리고 있다.`],
  ],
  lab: [
    ['curious', n => `${iga(n)} 연구소의 기계 소리를 신기한 듯 듣고 있다.`],
    ['curious', n => `${iga(n)} 책장에 꽂힌 두꺼운 책들을 올려다보고 있다.`],
  ],
  cave: [
    ['sad', n => `${iga(n)} 어둠 속에서 바짝 붙어 걷고 있다.`],
    ['curious', n => `${iga(n)} 동굴 안에 울리는 발소리에 귀를 기울이고 있다.`],
    ['surprise', n => `천장에서 떨어진 물방울에 ${iga(n)} 흠칫 놀랐다.`],
  ],
  ruins: [
    ['pensive', n => `${iga(n)} 오래된 돌벽을 가만히 올려다보고 있다.`],
    ['curious', n => `${iga(n)} 낯선 기척을 느꼈는지 주위를 살피고 있다.`],
    ['pensive', n => `${eun(n)} 이곳의 고요함에 숨을 죽이고 있다.`],
  ],
  forest: [
    ['happy', n => `${iga(n)} 나뭇잎 사이로 들어오는 빛을 올려다보고 있다.`],
    ['curious', n => `${iga(n)} 풀숲에서 들린 소리에 귀를 기울였다.`],
    ['happy', n => `${iga(n)} 숲의 맑은 공기를 깊이 들이마셨다.`],
  ],
  desert: [
    ['upset', n => `${iga(n)} 뜨거운 모래 때문에 발을 동동 구르고 있다.`],
    ['curious', n => `${iga(n)} 멀리 피어오르는 아지랑이를 바라보고 있다.`],
    ['sad', n => `${iga(n)} 목이 마른지 혀를 내밀고 있다.`],
  ],
  mountain: [
    ['happy', n => `${iga(n)} 산꼭대기에서 부는 바람을 시원하게 맞고 있다.`],
    ['pensive', n => `${iga(n)} 발아래 펼쳐진 풍경을 말없이 내려다보고 있다.`],
  ],
  sea: [
    ['happy', n => `${iga(n)} 파도를 가르며 기분 좋게 바닷바람을 맞고 있다.`],
    ['curious', n => `${iga(n)} 물속을 들여다보며 무언가를 찾고 있다.`],
  ],
  shore: [
    ['happy', n => `${iga(n)} 바다 냄새를 맡으며 즐거워하고 있다.`],
    ['pensive', n => `${iga(n)} 밀려오는 파도 소리에 귀를 기울이고 있다.`],
    ['surprise', n => `갈매기 울음소리에 ${iga(n)} 고개를 번쩍 들었다.`],
  ],
  town: [
    ['curious', n => `${iga(n)} 지나가는 사람들을 구경하고 있다.`],
    ['happy', n => `${iga(n)} 마을 풍경을 즐기며 걷고 있다.`],
    ['neutral', n => `${iga(n)} 사람들 틈에서 놓치지 않으려고 바짝 따라오고 있다.`],
  ],
  route: [
    ['happy', n => `${iga(n)} 풀 냄새를 맡으며 신나게 걷고 있다.`],
    ['surprise', n => `${iga(n)} 풀숲 쪽에서 야생 포켓몬의 기척을 느낀 듯하다.`],
    ['neutral', n => `${iga(n)} 발맞춰 나란히 걷고 있다.`],
  ],
  indoor: [
    ['curious', n => `${iga(n)} 방 안을 두리번거리며 구경하고 있다.`],
    ['neutral', n => `${iga(n)} 편안한 듯 바닥에 엎드려 쉬고 있다.`],
  ],
};

const WEATHER: Record<Weather, Line[]> = {
  rain: [
    ['neutral', n => `${iga(n)} 빗방울을 털어 내려고 몸을 부르르 떨었다.`],
    ['pensive', n => `${iga(n)} 빗소리에 가만히 귀를 기울이고 있다.`],
  ],
  fog: [
    ['curious', n => `${iga(n)} 짙은 안개 속에서 놓치지 않으려고 바짝 붙어 걷는다.`],
    ['pensive', n => `${iga(n)} 안개 너머를 뚫어지게 바라보고 있다.`],
  ],
  snow: [
    ['happy', n => `${iga(n)} 발밑에 쌓인 눈을 신기한 듯 밟아 보고 있다.`],
    ['sad', n => `${iga(n)} 추운지 몸을 잔뜩 웅크리고 있다.`],
  ],
  sand: [
    ['upset', n => `${iga(n)} 모래바람에 눈을 질끈 감았다.`],
    ['upset', n => `${iga(n)} 몸에 붙은 모래를 털어 내고 있다.`],
  ],
};

/** Lines for one type, when the context fits. */
function typeLines(t: string, c: PetCtx): Line[] {
  const out: Line[] = [];
  const add = (ok: boolean, ...l: Line[]) => { if (ok) out.push(...l); };
  const sunny = c.outdoor && !c.weather && (c.phase === 'day' || c.phase === 'dawn');
  switch (t) {
    case 'fire':
      add(c.weather === 'rain', ['sad', n => `${iga(n)} 비가 싫은지 몸을 잔뜩 웅크렸다.`]);
      add(c.weather === 'snow', ['neutral', n => `${iga(n)} 몸에 닿은 눈송이가 금세 녹아 김이 피어오른다.`]);
      add(c.place === 'desert' || (sunny && c.season === 'summer'), ['happy', n => `${iga(n)} 뜨거운 햇살에 기운이 넘쳐 보인다!`]);
      add(c.place === 'cave', ['happy', n => `${iga(n)} 내뿜는 불빛이 어두운 동굴을 환하게 밝혀 준다.`]);
      add(c.map === 'asdal/smithy' || c.map === 'asdal/gamagol', ['happy', n => `${iga(n)} 후끈한 열기에 무척 기분이 좋아 보인다.`]);
      break;
    case 'water':
      add(c.weather === 'rain', ['music', n => `${iga(n)} 비를 맞으며 즐거워하고 있다!`]);
      add(c.place === 'sea' || c.place === 'shore', ['happy', n => `${iga(n)} 물 냄새에 잔뜩 들뜬 것 같다!`]);
      add(c.place === 'desert' || c.weather === 'sand', ['sad', n => `${iga(n)} 메마른 공기에 지친 기색이다.`]);
      break;
    case 'grass':
      add(c.place === 'forest', ['happy', n => `${iga(n)} 숲의 기운을 받아 생기가 넘친다.`]);
      add(sunny, ['happy', n => `${iga(n)} 햇볕을 듬뿍 쬐며 기분 좋게 걷고 있다.`]);
      add(c.weather === 'snow', ['sad', n => `${iga(n)} 추위에 잎이 축 처져 있다.`]);
      add(c.weather === 'rain', ['happy', n => `${iga(n)} 빗물을 반기듯 몸을 활짝 폈다.`]);
      break;
    case 'electric':
      add(c.weather === 'rain', ['surprise', n => `빗물이 닿자 ${iga(n)} 찌릿하고 불꽃을 튀겼다!`]);
      add(['center', 'lab', 'tower', 'mart'].includes(c.place), ['curious', n => `${iga(n)} 기계에서 나는 소리에 귀를 쫑긋 세우고 있다.`]);
      break;
    case 'ice':
      add(c.weather === 'snow' || c.season === 'winter' && c.outdoor, ['happy', n => `${iga(n)} 차가운 공기에 기운이 펄펄 나는 것 같다!`]);
      add(c.place === 'desert' || (sunny && c.season === 'summer'), ['sad', n => `${iga(n)} 더위에 축 늘어져 있다…`]);
      add(c.map === 'asdal/icecave', ['happy', n => `${eun(n)} 이 동굴의 냉기가 마음에 드는 모양이다.`]);
      break;
    case 'ghost':
      add(c.phase === 'night', ['happy', n => `${iga(n)} 밤이 되자 오히려 생기가 도는 것 같다.`]);
      add(c.place === 'ruins', ['pensive', n => `${iga(n)} 보이지 않는 무언가와 이야기를 나누는 듯하다…`]);
      add(sunny, ['neutral', n => `${iga(n)} 밝은 햇볕을 피해 그림자 속으로 숨었다.`]);
      break;
    case 'dark':
      add(c.phase === 'night', ['happy', n => `${iga(n)} 어둠 속에서 눈을 반짝이며 즐거워하고 있다.`]);
      add(c.place === 'cave', ['neutral', n => `${eun(n)} 어둠이 전혀 두렵지 않은 모양이다.`]);
      break;
    case 'rock':
    case 'ground':
      add(c.place === 'desert' || c.weather === 'sand', ['happy', n => `${eun(n)} 모래바람 속에서도 끄떡없다.`]);
      add(c.place === 'cave', ['happy', n => `${iga(n)} 동굴의 바위를 톡톡 두드려 보고 있다.`]);
      add(c.weather === 'rain' || c.place === 'sea', ['upset', n => `${iga(n)} 물이 싫은지 한 발 물러섰다.`]);
      break;
    case 'steel':
      add(c.map === 'asdal/smithy' || c.map === 'asdal/museum', ['curious', n => `${iga(n)} 쇠붙이들을 유심히 살펴보고 있다.`]);
      add(c.weather === 'rain', ['neutral', n => `${iga(n)} 녹이라도 슬까 봐 빗방울을 털어 내고 있다.`]);
      break;
    case 'flying':
      add(c.outdoor && (c.place === 'route' || c.place === 'shore' || c.place === 'mountain'), ['happy', n => `${iga(n)} 바람을 타고 날아오르고 싶어 하는 눈치다.`]);
      add(c.place === 'cave', ['upset', n => `${iga(n)} 좁은 동굴이 답답한 모양이다.`]);
      break;
    case 'bug':
      add(c.place === 'forest' || c.place === 'route', ['happy', n => `${iga(n)} 풀잎 위를 기어가는 벌레들을 반가워하고 있다.`]);
      add(c.phase === 'night' && c.place === 'town', ['curious', n => `${iga(n)} 가로등 불빛에 이끌리고 있다.`]);
      break;
    case 'poison':
      add(c.place === 'cave', ['happy', n => `${iga(n)} 축축한 동굴 공기가 마음에 드는 듯하다.`]);
      break;
    case 'psychic':
      add(c.place === 'ruins' || c.map === 'asdal/er_obs', ['pensive', n => `${iga(n)} 무언가를 감지한 듯 조용히 눈을 감고 있다.`]);
      break;
    case 'dragon':
      add(c.map.startsWith('asdal/sp_') || c.map === 'asdal/towertop', ['pensive', n => `${iga(n)} 하늘 높은 곳을 향해 낮게 울었다.`]);
      add(c.place === 'mountain', ['happy', n => `${iga(n)} 높은 곳의 바람을 맞으며 당당하게 서 있다.`]);
      break;
    case 'fairy':
      add(c.phase === 'night' && c.outdoor, ['music', n => `${iga(n)} 달빛 아래에서 춤추듯 빙그르르 돌았다.`]);
      add(c.place === 'forest', ['music', n => `${iga(n)} 꽃향기를 따라 사뿐사뿐 걷고 있다.`]);
      break;
    case 'fighting':
      add(c.place === 'gym' || c.map === 'asdal/musan', ['angry', n => `${iga(n)} 주먹을 불끈 쥐며 기합을 넣었다!`]);
      break;
    case 'normal':
      add(c.place === 'town', ['happy', n => `${iga(n)} 사람들 구경이 즐거운 모양이다.`]);
      break;
  }
  return out;
}

/** Story places: something in the air there. */
const SPECIAL: Record<string, Line[]> = {
  'asdal/solmoe': [['happy', n => `${iga(n)} 익숙한 마을 냄새에 마음이 놓인 듯하다.`]],
  'asdal/forest': [['pensive', n => `${iga(n)} 숲 깊은 곳, 별 제단이 있는 쪽을 신경 쓰고 있다.`]],
  'asdal/museum': [['curious', n => `${iga(n)} 화석 전시물 앞에서 걸음을 멈췄다.`]],
  'asdal/museum2': [['pensive', n => `${iga(n)} 오래된 기록들을 가만히 들여다보고 있다.`]],
  'asdal/smithy': [['surprise', n => `망치 소리가 울릴 때마다 ${iga(n)} 움찔한다.`]],
  'asdal/gamagol': [['happy', n => `${iga(n)} 온천의 따뜻한 김을 쐬며 느긋해 보인다.`]],
  'asdal/hideout1': [['angry', n => `${iga(n)} 기원단의 기척에 털을 곤두세우고 있다.`]],
  'asdal/hideout2': [['angry', n => `${iga(n)} 낯선 사람들의 냄새를 맡고 낮게 으르렁거렸다.`]],
  'asdal/ruins': [['pensive', n => `${iga(n)} 부서진 석상들 사이를 조심스럽게 살피고 있다.`]],
  'asdal/tomb': [['pensive', n => `${iga(n)} 벽에 새겨진 글자를 가만히 바라보고 있다.`]],
  'asdal/rockruins': [['surprise', n => `${iga(n)} 돌 속 깊은 곳에서 거대한 기척을 느낀 듯하다.`]],
  'asdal/icecave': [['surprise', n => `${iga(n)} 얼음 너머의 거대한 기척에 몸을 떨었다.`]],
  'asdal/sp_top': [['pensive', n => `${iga(n)} 하늘 끝을 말없이 올려다보고 있다…`]],
  'asdal/sp_outside': [['upset', n => `${iga(n)} 거센 바람에 몸을 낮추고 버티고 있다.`]],
  'asdal/ujet': [['pensive', n => `${iga(n)} 성소의 고요함에 숨을 죽이고 있다.`]],
  'asdal/abydos': [['curious', n => `${iga(n)} 계곡 벽의 오래된 그림을 올려다보고 있다.`]],
  'asdal/st_4f': [['pensive', n => `${iga(n)} 별빛이 쏟아지는 제단 앞에서 넋을 잃은 듯하다.`]],
  'asdal/towertop': [['upset', n => `${iga(n)} 굳게 닫힌 문 쪽을 경계하고 있다.`]],
  'asdal/er_obs': [['curious', n => `${iga(n)} 커다란 망원경을 신기한 듯 올려다보고 있다.`]],
  'asdal/mc_harbor': [['pensive', n => `${iga(n)} 검은 배가 떠나간 바다 쪽을 바라보고 있다.`]],
  'asdal/underground': [['curious', n => `${iga(n)} 어둠 속에서 반짝이는 벽을 발견한 것 같다.`]],
  'asdal/lg_fame': [['love', n => `${iga(n)} 전당에 새겨진 기록을 자랑스러운 듯 바라보고 있다.`]],
  'asdal/lab': [['happy', n => `${iga(n)} 시더 박사의 연구소를 반가워하고 있다.`]],
  towerlobby: [['angry', n => `${eun(n)} 이번에야말로 꼭대기까지 오를 생각인 것 같다.`]],
  corner: [['surprise', n => `슬롯머신 소리에 ${iga(n)} 귀를 쫑긋 세웠다.`]],
};

const SKY: Line[] = [['pensive', n => `${iga(n)} 밤하늘의 별을 올려다보고 있다.`]];
const PHASE: Record<PetCtx['phase'], Line[]> = {
  night: [['neutral', n => `${iga(n)} 하품을 했다. 졸린 모양이다.`]],
  dawn: [['happy', n => `${iga(n)} 아침 공기를 마시며 기지개를 켰다.`]],
  evening: [['pensive', n => `${iga(n)} 노을빛을 받으며 조용히 걷고 있다.`]],
  day: [],
};
const SEASON: Record<PetCtx['season'], Line[]> = {
  spring: [['happy', n => `${iga(n)} 흩날리는 꽃잎을 쫓아다니고 있다.`]],
  summer: [['neutral', n => `${iga(n)} 더운지 그늘을 찾고 있다.`]],
  autumn: [['happy', n => `${iga(n)} 바스락거리는 낙엽을 밟으며 즐거워하고 있다.`]],
  winter: [['curious', n => `${iga(n)} 하얀 입김을 신기한 듯 바라보고 있다.`]],
};

/** What it does when you talk to it: a weighted pick among the lines that fit (rng in [0, 1)). */
export function petLine(c: PetCtx, rng: () => number = Math.random): PetLine {
  const n = c.name;
  const one = (l: Line[]): PetLine => { const [emotion, f] = l[Math.floor(rng() * l.length) % l.length]!; return { emotion, text: f(n) }; };
  const st = c.status && STATUS[c.status];
  if (st) return one(st);
  if (c.hp < 0.3 && rng() < 0.75) return one(TIRED);
  const pool: [number, Line[]][] = [];
  const add = (w: number, l: Line[] | undefined) => { if (l?.length) pool.push([w, l]); };
  add(2.5, SPECIAL[c.map]);
  add(3, c.types.flatMap(t => typeLines(t, c)));
  if (c.outdoor && c.weather) add(2, WEATHER[c.weather]);
  add(2, PLACE[c.place]);
  if (c.outdoor) { add(1, PHASE[c.phase]); if (c.phase === 'night') add(0.8, SKY); add(0.7, SEASON[c.season]); }
  else if (c.phase === 'night') add(0.5, PHASE.night);
  add(c.friendship >= 220 ? 2.5 : 1.5, (FRIEND.find(([min]) => c.friendship >= min) ?? FRIEND[FRIEND.length - 1]!)[1]);
  const total = pool.reduce((s, [w]) => s + w, 0);
  let r = rng() * total;
  for (const [w, l] of pool) { if ((r -= w) < 0) return one(l); }
  return one(pool[pool.length - 1]![1]);
}

/** The balloon it shows on its own now and then while you walk. */
export function idleEmotion(c: PetCtx, rng: () => number = Math.random): Emotion {
  return petLine(c, rng).emotion;
}

// ---- Friendship and found items (saved in meta.pet) ----

export interface PetSave { day: number; talks: number; found?: number }
/** Friendship from talking: +1 a talk, up to this many a day. */
export const TALK_GAIN_MAX = 3;

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const unit = (s: string) => hash(s) / 4294967296;

/** Its chance to have found something on one of today's counted talks: 4% shy, up to 16% at full friendship. */
export const findChance = (friendship: number) => 0.04 + 0.12 * Math.min(255, Math.max(0, friendship)) / 255;

/** Things it may pick up (아스달 bag ids), weight and the friendship it takes. */
const FINDS: [string, number, number][] = [
  ['oranberry', 30, 0], ['pechaberry', 12, 0], ['cheriberry', 10, 0], ['chestoberry', 10, 0], ['rawstberry', 8, 0], ['aspearberry', 8, 0],
  ['persimberry', 6, 0], ['razzberry', 6, 0], ['potion', 14, 0], ['pokeball', 12, 0], ['fullheal', 5, 0],
  ['sitrusberry', 6, 150], ['superpotion', 6, 150], ['greatball', 4, 150], ['lumberry', 2, 220],
];
export const findPool = (friendship: number) => FINDS.filter(([, , min]) => friendship >= min);

export interface TalkResult { save: PetSave; gain: number; item: string | null }

/** One talk: friendship (capped a day) and maybe a found item (only in 아스달, once a day). Deterministic: the roll comes
 *  from the Pokemon, the day and how many times it was talked to today. */
export function petTalk(save: PetSave | undefined, day: number, uid: string, friendship: number, asdal: boolean): TalkResult {
  const s: PetSave = save && save.day === day ? { ...save } : { day, talks: 0, found: save?.found };
  const counted = s.talks < TALK_GAIN_MAX;
  s.talks += 1;
  const gain = counted && friendship < 255 ? 1 : 0;
  let item: string | null = null;
  if (asdal && counted && s.found !== day && unit(`${uid}:${day}:${s.talks}`) < findChance(friendship)) {
    const pool = findPool(friendship);
    const total = pool.reduce((a, [, w]) => a + w, 0);
    let r = unit(`${uid}:${day}:${s.talks}:item`) * total;
    for (const [id, w] of pool) { if ((r -= w) < 0) { item = id; break; } }
    item ??= pool[0]![0];
    s.found = day;
  }
  return { save: s, gain, item };
}

/** The words for handing over what it found. */
export function foundText(name: string, item: string, me: string): string {
  return `${iga(name)} 무언가를 주워 온 것 같다…\n\n${eul(me)} 올려다보며 내밀었다.\n\n${name}에게서 ${eul(item)} 받았다!`;
}

/** Seeded generator for tests and repeatable picks (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
