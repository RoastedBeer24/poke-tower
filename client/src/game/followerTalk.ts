// Talking to the follower (HGSS style, 개선안 15): what it does depends on where you are, the time of day, the day's
// weather and its own types. Pure: Town passes the map, TownLobby the rest. Emotions = emote_follow.png's balloons
// (pokeemerald-expansion's FOLLOWER_EMOTION_*).
import { eun, iga } from './battle/josa';
import { species } from './dex';

export const EMO = { happy: 0, neutral: 1, sad: 2, upset: 3, angry: 4, pensive: 5, love: 6, surprise: 7, curious: 8, music: 9 } as const;
export type Phase = 'dawn' | 'day' | 'dusk' | 'night';
export interface PetAt { map: string; surfing: boolean; phase: Phase; weather: 'rain' | 'snow' | null }
interface Line { t: string; e: number }

/** Which kind of place a map is. */
export function placeKind(map: string): 'plaza' | 'tower' | 'corner' | 'shop' | 'lab' | 'smithy' | 'mine' | 'beach' | 'fishhouse' | 'forest' | 'desert' | 'volcano' | 'swamp' | 'ruins' | 'skypillar' | 'snowfield' | 'island' | 'moonwood' | 'flowerhill' | 'other' {
  if (map === 'mauville') return 'plaza';
  if (map === 'towerlobby') return 'tower';
  if (map === 'corner') return 'corner';
  if (map === 'mart') return 'shop';
  if (map === 'house1') return 'lab';
  if (map === 'asdal/smithy') return 'smithy';
  if (map === 'asdal/underground') return 'mine';
  if (map === 'asdal/beach') return 'beach';
  if (map === 'asdal/fishhouse') return 'fishhouse';
  if (map === 'asdal/forest') return 'forest';
  if (map === 'asdal/desert') return 'desert';
  if (map === 'asdal/volcano') return 'volcano';
  if (map === 'asdal/swamp') return 'swamp';
  if (map === 'asdal/ruins') return 'ruins';
  if (map === 'asdal/skypillar') return 'skypillar';
  if (map === 'asdal/snowfield') return 'snowfield';
  if (map === 'asdal/island') return 'island';
  if (map === 'asdal/moonwood') return 'moonwood';
  if (map === 'asdal/flowerhill') return 'flowerhill';
  return 'other';
}

/** The candidate lines for a follower here; `n` = its name. */
export function petLines(sp: string, n: string, at: PetAt): Line[] {
  const types = species(sp).types as string[];
  const has = (t: string) => types.includes(t);
  const out: Line[] = [];
  const add = (e: number, ...ts: string[]) => { for (const t of ts) out.push({ t, e }); };
  const place = placeKind(at.map), outdoor = place === 'plaza' || place === 'beach' || place === 'forest' || place === 'desert' || place === 'volcano' || place === 'swamp' || place === 'skypillar' || place === 'snowfield' || place === 'island' || place === 'moonwood' || place === 'flowerhill';
  // Where you are.
  switch (place) {
    case 'plaza': add(EMO.happy, `${iga(n)} 광장 구경에 신이 났다.`, `${iga(n)} 지나가는 사람들을 흥미롭게 바라보고 있다.`); add(EMO.curious, `${iga(n)} 노점 쪽에서 나는 냄새에 코를 킁킁거린다.`); break;
    case 'tower': add(EMO.pensive, `${iga(n)} 배틀 타워를 올려다보며 각오를 다지고 있다.`); add(EMO.happy, `${iga(n)} 빨리 배틀하고 싶어서 몸이 근질근질한 것 같다.`); break;
    case 'corner': add(EMO.surprise, `${iga(n)} 반짝이는 기계 소리에 깜짝 놀랐다.`); add(EMO.music, `${iga(n)} 슬롯머신 소리에 맞춰 몸을 흔들고 있다.`); break;
    case 'shop': add(EMO.curious, `${iga(n)} 진열대의 물건을 하나하나 살펴보고 있다.`); break;
    case 'lab': add(EMO.curious, `${iga(n)} 도감 연구원의 책상을 궁금한 듯 들여다본다.`); break;
    case 'smithy':
      if (has('Fire') || has('Steel')) add(EMO.happy, `${iga(n)} 화덕의 열기가 마음에 드는 모양이다.`, `${iga(n)} 망치 소리에 맞춰 신나게 꼬리를 흔든다.`);
      else if (has('Water') || has('Ice') || has('Grass')) add(EMO.sad, `${iga(n)} 화덕의 열기에 조금 지친 것 같다.`);
      else add(EMO.surprise, `${iga(n)} 망치 소리가 울릴 때마다 움찔한다.`);
      break;
    case 'mine':
      if (has('Rock') || has('Ground') || has('Steel')) add(EMO.happy, `${iga(n)} 동굴 냄새가 고향처럼 느껴지는 모양이다.`, `${iga(n)} 반짝이는 벽을 앞발로 톡톡 두드리고 있다.`);
      else if (has('Dark') || has('Ghost')) add(EMO.happy, `${iga(n)} 어두컴컴한 동굴이 편안한 것 같다.`);
      else if (has('Flying') || has('Fire')) add(EMO.sad, `${iga(n)} 좁고 어두운 동굴이 조금 답답한 것 같다.`);
      else add(EMO.curious, `${iga(n)} 동굴 안쪽을 조심스레 살피고 있다.`);
      break;
    case 'beach':
      if (at.surfing) add(EMO.happy, `${iga(n)} 파도를 가르며 신나게 헤엄치고 있다.`);
      if (has('Water')) add(EMO.happy, `${iga(n)} 바닷바람에 기분이 아주 좋아 보인다.`, `${iga(n)} 당장이라도 바다에 뛰어들고 싶어 한다.`);
      else if (has('Fire') || has('Rock') || has('Ground')) add(EMO.upset, `${iga(n)} 파도가 밀려올 때마다 슬금슬금 뒤로 물러난다.`);
      else add(EMO.happy, `${iga(n)} 모래사장에 발자국을 남기며 즐거워한다.`);
      add(EMO.curious, `${iga(n)} 바닷속에 뭔가 있는 걸 알아챈 것 같다.`);
      break;
    case 'forest':
      if (has('Grass') || has('Bug')) add(EMO.happy, `${iga(n)} 숲 냄새를 맡고 신이 났다.`, `${iga(n)} 풀숲 사이를 폴짝폴짝 뛰어다니고 싶어 한다.`);
      else if (has('Fire')) add(EMO.pensive, `${iga(n)} 나뭇가지에 불똥이 튀지 않게 조심하고 있다.`);
      else add(EMO.curious, `${iga(n)} 풀숲이 바스락거릴 때마다 그쪽을 쳐다본다.`);
      add(EMO.music, `${iga(n)} 숲속 새소리에 귀를 기울이고 있다.`);
      break;
    case 'desert':
      if (has('Ground') || has('Rock') || has('Fire')) add(EMO.happy, `${iga(n)} 뜨끈한 모래가 마음에 드는 모양이다.`);
      else if (has('Water') || has('Ice') || has('Grass')) add(EMO.sad, `${iga(n)} 메마른 바람에 조금 지친 것 같다.`, `${iga(n)} 물이 마시고 싶은 눈치다.`);
      else add(EMO.surprise, `${iga(n)} 모래바람에 눈을 질끈 감았다.`);
      add(EMO.curious, `${iga(n)} 모래 속에서 뭔가 움직인 걸 본 것 같다.`);
      break;
    case 'volcano':
      if (has('Fire')) add(EMO.happy, `${iga(n)} 화산의 열기에 기운이 펄펄 넘친다.`, `${iga(n)} 용암을 보며 고향에 온 듯 눈을 반짝인다.`);
      else if (has('Water') || has('Ice') || has('Grass') || has('Bug')) add(EMO.upset, `${iga(n)} 뜨거운 땅 위에서 발을 동동 구르고 있다.`);
      else add(EMO.surprise, `${iga(n)} 발밑에서 올라오는 열기에 깜짝 놀랐다.`);
      add(EMO.pensive, `${iga(n)} 흩날리는 화산재를 가만히 바라보고 있다.`);
      break;
    case 'swamp':
      if (has('Water') || has('Poison') || has('Ground')) add(EMO.happy, `${iga(n)} 질척한 늪이 마음에 드는 모양이다.`, `${iga(n)} 물웅덩이를 첨벙첨벙 밟으며 놀고 있다.`);
      else if (has('Fire') || has('Electric')) add(EMO.upset, `${iga(n)} 발이 젖을 때마다 몸을 부르르 떤다.`);
      else add(EMO.curious, `${iga(n)} 웅덩이에 비친 제 얼굴을 들여다보고 있다.`);
      add(EMO.pensive, `${iga(n)} 축축한 공기에 귀를 쫑긋 세우고 있다.`);
      break;
    case 'ruins':
      if (has('Psychic') || has('Ghost') || has('Rock')) add(EMO.pensive, `${iga(n)} 오래된 돌벽에서 무언가를 느끼는 것 같다.`, `${iga(n)} 벽에 새겨진 점무늬를 가만히 바라보고 있다.`);
      else add(EMO.surprise, `${iga(n)} 발소리가 울리자 깜짝 놀라 두리번거린다.`);
      add(EMO.curious, `${iga(n)} 바위 뒤에 뭔가 있는지 살피고 있다.`);
      break;
    case 'skypillar':
      if (has('Flying') || has('Dragon')) add(EMO.happy, `${iga(n)} 높은 하늘 바람에 기분이 아주 좋아 보인다.`, `${iga(n)} 구름 너머를 향해 크게 울었다.`);
      else add(EMO.surprise, `${iga(n)} 아래를 내려다보고는 얼른 고개를 돌렸다.`);
      add(EMO.pensive, `${iga(n)} 하늘 저편을 말없이 바라보고 있다.`);
      break;
    case 'snowfield':
      if (has('Ice')) add(EMO.happy, `${iga(n)} 눈밭을 신나게 뛰어다니고 있다.`, `${iga(n)} 차가운 바람이 기분 좋은지 눈을 가늘게 떴다.`);
      else if (has('Fire')) add(EMO.pensive, `${iga(n)} 내뿜는 숨결에 눈송이가 녹아내린다.`);
      else if (has('Grass') || has('Dragon') || has('Flying') || has('Ground')) add(EMO.upset, `${iga(n)} 추운지 몸을 잔뜩 웅크리고 있다.`);
      else add(EMO.surprise, `${iga(n)} 발이 눈에 푹 빠져서 깜짝 놀랐다.`);
      add(EMO.curious, `${iga(n)} 눈 위에 찍힌 발자국을 킁킁 맡고 있다.`);
      break;
    case 'island':
      if (has('Water') || has('Flying')) add(EMO.happy, `${iga(n)} 바닷바람을 맞으며 기분 좋게 기지개를 켰다.`, `${iga(n)} 파도 소리에 맞춰 몸을 흔들고 있다.`);
      else if (has('Fire') || has('Ground')) add(EMO.pensive, `${iga(n)} 뜨거운 모래사장이 마음에 드는 것 같다.`);
      else add(EMO.surprise, `${iga(n)} 밀려온 파도에 발이 젖어서 깜짝 놀랐다.`);
      add(EMO.curious, `${iga(n)} 모래 속에서 조개껍데기를 찾고 있다.`);
      break;
    case 'moonwood':
      if (has('Ghost') || has('Dark') || has('Fairy')) add(EMO.happy, `${iga(n)} 달빛 아래에서 한결 생기가 도는 것 같다.`, `${iga(n)} 나무 사이의 어둠을 반가운 듯 바라보고 있다.`);
      else add(EMO.surprise, `${iga(n)} 어디선가 들려온 웃음소리에 깜짝 놀라 뒤를 돌아봤다.`, `${iga(n)} 바짝 붙어서 떨어지려 하지 않는다.`);
      add(EMO.pensive, `${iga(n)} 나뭇잎 사이로 비치는 달을 올려다보고 있다.`);
      break;
    case 'flowerhill':
      if (has('Fairy') || has('Grass') || has('Bug')) add(EMO.happy, `${iga(n)} 꽃향기에 취해 콧노래를 흥얼거린다.`, `${iga(n)} 꽃 사이를 신나게 뛰어다니고 있다.`);
      else if (has('Fire')) add(EMO.pensive, `${iga(n)} 꽃이 타지 않게 조심조심 걷고 있다.`);
      else add(EMO.curious, `${iga(n)} 꽃잎 위에 앉은 벌레를 신기하게 바라보고 있다.`);
      add(EMO.happy, `${iga(n)} 바람에 흔들리는 꽃밭을 기분 좋게 바라보고 있다.`);
      break;
    case 'fishhouse': add(EMO.curious, `${iga(n)} 벽에 걸린 낚싯대를 신기하게 보고 있다.`); break;
    default: add(EMO.happy, `${iga(n)} 이쪽을 바라보며 웃고 있다.`);
  }
  // Time of day (outdoors).
  if (outdoor) {
    if (at.phase === 'night') {
      if (has('Ghost') || has('Dark')) add(EMO.happy, `${iga(n)} 밤이 되자 오히려 기운이 넘친다.`);
      else add(EMO.pensive, `${iga(n)} 졸린 듯 눈을 비비고 있다.`, `${iga(n)} 밤하늘의 별을 올려다보고 있다.`);
    } else if (at.phase === 'dawn') add(EMO.happy, `${iga(n)} 아침 공기를 크게 들이마신다.`);
    else if (at.phase === 'dusk') add(EMO.pensive, `${iga(n)} 붉게 물든 하늘을 바라보고 있다.`);
    else if (has('Grass') || has('Fire')) add(EMO.happy, `${iga(n)} 따스한 햇볕을 듬뿍 쬐고 있다.`);
  }
  // Weather (outdoors).
  if (outdoor && at.weather === 'rain') {
    if (has('Water') || has('Grass')) add(EMO.music, `${iga(n)} 빗방울을 맞으며 콧노래를 부르고 있다.`, `${iga(n)} 물웅덩이에서 첨벙첨벙 놀고 있다.`);
    else if (has('Fire')) add(EMO.sad, `${iga(n)} 비를 피해 몸을 잔뜩 웅크렸다.`);
    else add(EMO.neutral, `${iga(n)} 몸을 부르르 떨어 빗물을 털어 냈다.`);
  }
  if (outdoor && at.weather === 'snow') {
    if (has('Ice')) add(EMO.happy, `${iga(n)} 눈 내리는 날이 너무 좋은 모양이다.`);
    else if (has('Fire')) add(EMO.happy, `${iga(n)} 주위의 눈을 녹이며 걷고 있다.`);
    else add(EMO.surprise, `${iga(n)} 코끝에 내려앉은 눈송이에 깜짝 놀랐다.`);
  }
  return out;
}

/** One line (seeded by `r` in [0, 1)). */
export function petTalk(sp: string, n: string, at: PetAt, r = Math.random()): { text: string; emotion: number } {
  const ls = petLines(sp, n, at);
  const l = ls[Math.min(ls.length - 1, Math.floor(r * ls.length))] ?? { t: `${eun(n)} 기분이 좋아 보인다.`, e: EMO.happy };
  return { text: l.t, emotion: l.e };
}

/** A balloon on its own now and then: the mood of a random line here (or null, most of the time). */
export function petIdle(sp: string, n: string, at: PetAt, r = Math.random()): number | null {
  if (r > 0.35) return null;
  return petTalk(sp, n, at, r / 0.35).emotion;
}
