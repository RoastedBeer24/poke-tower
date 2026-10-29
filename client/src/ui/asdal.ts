// 아스달 chapter 1: who stands where in the region maps and what they do, from the region index
// (tools/region/maps/*.py) and the story flags in meta.asdal. TownLobby merges the result into its world.
import type { Meta } from '../game/types';
import type { Spot, Talk, TownPos } from './screens/Town';
import { updateSlot } from './save';
import { toast } from './store';
import { sfx } from './audio';
import { healMon, createMon } from '../game/mon';
import { bagOf, addMoney, money, won, BERRIES, itemName, today } from '../game/asdalBag';
import { SAFARI_FEE, SAFARI_BALLS, SAFARI_STEPS } from '../game/safari';
import { eul, eun, gwa, iga, ieyo } from '../game/battle/josa';
import { asdalDex, caughtIn, DEX_REWARDS } from '../game/asdalDex';
import { mine, forgeOf, ORES, type Ore } from '../game/forge';
import { digOf, dugToday, find as digFind, sellTreasures, sparkling } from '../game/dig';
import { deposit } from '../game/storage';
import { koSpecies } from '../game/dex';
import { startEncounter, adventureParty, LEVEL_CAPS } from './screens/Wild';
import { fieldMoveCutin, playScene, fastTravel } from './screens/Town';
import { weatherOf, type Weather } from '../game/weather';
import { PIECES } from '../game/oldScript';
import { unpaid, RECORD_PRIZE } from '../game/fishRecord';
import { roamersNow, indexWeather } from '../game/roamers';
import { tonight, readTonight, meteorNight, nightKey, METEOR } from '../game/stars';
import { flooded, daysLeft } from '../game/flood';
import { COURSES, FEE, PRIZE, type CourseId } from '../game/race';
import { RANCH_MAP, RANCH_SPOTS, atRanch, visit, mood } from '../game/ranch';
import { garden, plant, harvest, water, stageOf, plotGfx, STAGES, STAGE_MS } from '../game/garden';
import { caravanTown, CAMP, MARTS, load as cargoLoad, robbed, AMBUSH, BANDITS, banditHere, today as tradeDay } from '../game/caravan';

export interface RegionNpc {
  id: string; x: number; y: number; gfx: string; name: string; text: string; wander?: number; face?: Spot['face'];
  when?: string; unless?: string; story?: boolean;
  /** Gives a piece of the 해독표 (game/oldScript.ts) the first time you talk (flag `glyph:<n>`). */
  glyph?: number;
  /** 세상이 반응하는 마을: what they say instead once a flag is set ([flag, text], the last one that holds wins). */
  later?: [string, string][];
  /** An item ball lying on the map: picked up once (flag `item:<id>`). id 'won' = money. */
  item?: { id: string; n: number };
  /** A berry tree: a few berries once a day. */
  berry?: string;
  /** A mining spot: these ores, once a day, with the 곡괭이. */
  ore?: string[];
  /** Only there at this time of day (night: 19-6 o'clock). */
  time?: 'night' | 'day';
  /** Drawn in the map itself (a statue, a sealed door): an invisible, checkable spot. */
  fixture?: boolean;
  /** A sparkling wall in 지하대동굴: the digging minigame (a few of them sparkle each day). */
  dig?: boolean;
  /** A rock / boulder cleared with a badge's field move (then gone: flag `cleared:<id>`). */
  obstacle?: { need: string; move: string; kind: 'rock' | 'boulder' };
  trainer?: { title: string; team: [string, number][]; sprite: string; intro: string; lose: string; sight: number; reward: number; skill: number; boss?: boolean; last?: string };
}
export interface WildRow { species: string; min: number; max: number; weight: number; time?: 'day' | 'night'; weather?: Weather; rod?: 'good'; /** a story flag the row waits for */ when?: string }
export interface RegionMap { sec?: string; weather?: [Weather, number][]; fish?: WildRow[]; surfwild?: WildRow[]; sea?: [number, number][]; arena?: string; name: string; outdoor: boolean; dark?: { base: number; step: number; trainers: string[] }; npcs: RegionNpc[]; signs: { x: number; y: number; text: string }[]; wild?: WildRow[]; grass?: [number, number][] }
export type RegionIndex = Record<string, RegionMap>;

/** Story people whose dialogue portrait isn't their overworld class: the gym leaders and 기원단원. */
const STORY_PORTRAIT: Record<string, string> = {
  // Each story character is an HGSS character: the same person on the field, in the dialogue box and in battle.
  dodam: 'npc:jasmine', naru: 'npc:morty', naru_pier: 'npc:morty', haram: 'npc:clair', danya: 'npc:chuck',
  anu: 'npc:archer', mago1: 'npc:ariana', mago2: 'npc:ariana', hanui1: 'npc:lyra', hanui2: 'npc:lyra', hanui3: 'npc:lyra',
  bulmi: 'npc:blaine', seori: 'npc:pryce', anu2: 'npc:archer', hanui4: 'npc:lyra', hanui_har: 'npc:lyra', chiu: 'npc:giovanni',
  // 4장 and the league
  nisaba: 'npc:sabrina', thoth: 'npc:will', nergal: 'npc:proton', marduk1: 'npc:giovanni', hanui_sky: 'npc:lyra', aruru: 'npc:erika',
  sekhmet: 'npc:karen', anubis: 'npc:koga', ra: 'npc:lance', marduk2: 'npc:giovanni', anu_top: 'npc:archer', ishtar_top: 'npc:ariana',
  ra_top: 'npc:lance', hanui_top: 'npc:lyra',
  // 기원단의 남은 자들 (after 4장): 나부 (Petrel), 네르갈 2, 이슈타르 and 아누 afterwards; 에레시키갈 (a hex maniac) has no bust yet
  nabu: 'npc:petrel', nabu_home: 'npc:petrel', nergal2: 'npc:proton', ishtar_rem: 'npc:ariana', anu_sea: 'npc:archer', gilgamesh: 'npc:bruno', artemisia: 'npc:misty', darius: 'npc:surge', khufu: 'npc:brock', nimrod: 'npc:blue',
  // 5장 「문 너머」
  nergal5: 'npc:proton', ra5: 'npc:lance', lyra5: 'npc:lyra', ra_door: 'npc:lance', thoth_bd: 'npc:will', lyra_seal: 'npc:lyra', marduk3: 'npc:giovanni',
  marduk_bt: 'npc:giovanni', lyra_bt: 'npc:lyra', nergal_after: 'npc:proton', marduk_sea: 'npc:giovanni',
};
/** A story scene line with the speaker's own bust (the HGSS character they are). */
// 기원단 takes its head's and officers' names from the old gods of the clay-tablet kingdom (ids mago*/chiu stay: saved flags use them).
// Player-facing text never names real countries: 「두물 왕국」 (the clay-tablet kingdom) and 「모래강」 (the river kingdom) instead.
const SPEAKER: Record<string, string> = {
  리라: 'npc:lyra', 아누: 'npc:archer', 이슈타르: 'npc:ariana', 마르두크: 'npc:giovanni', 네르갈: 'npc:proton', 나부: 'npc:petrel',
  // 우제트 (Egyptian): 라 (Lance), 토트 (Will), 아누비스 (Koga), 세크메트 (Karen)
  라: 'npc:lance', 토트: 'npc:will', 아누비스: 'npc:koga', 세크메트: 'npc:karen', 니사바: 'npc:sabrina', 아루루: 'npc:erika', 니므롯: 'npc:blue',
};
const story = (t: Talk): Talk => (SPEAKER[t.name] ? { ...t, portrait: SPEAKER[t.name], gfx: undefined } : t);
const asStory = story;   // inside regionWorld `story` is the save's story state
export const STARTERS: [string, string][] = [['rowlet', '나몰빼미'], ['oshawott', '수댕이'], ['cyndaquil', '브케인']];
/** 리라 takes the starter strong against yours, and evolves it by 3번 도로. */
const RIVAL: Record<string, [string, string, string]> = { rowlet: ['cyndaquil', 'quilava', 'typhlosion'], oshawott: ['rowlet', 'dartrix', 'decidueye'], cyndaquil: ['oshawott', 'dewott', 'samurott'] };

export const flags = (meta: Meta) => {
  const f = new Set([...(meta.asdal?.flags ?? []), ...(meta.asdal?.starter ? ['starter'] : []), ...(meta.asdal?.badges ?? []).map(b => `badge:${b}`)]);
  // Saves from before the kings were tracked: a 쇠의 왕 beaten there and in the dex counts as caught.
  if (f.has('registeel') && meta.caught.includes('registeel')) f.add('regi:registeel');
  if (KINGS.every(k => f.has(`regi:${k}`))) f.add('regi3');
  // 5장 opens once the league and the remnants' arc are both behind you.
  if (f.has('fame') && f.has('giwon')) f.add('ch5ready');
  return f;
};
/** The three kings (바위·얼음·쇠의 왕): caught all, and the giant who made them wakes in the 고분 (regi3). */
const KINGS = ['regirock', 'regice', 'registeel'];
/** How far you can see in a dark map (tiles), or null when it is lit: brighter with each listed trainer beaten. */
export function lightIn(index: RegionIndex | null, key: string, meta: Meta): number | null {
  const d = index?.[key]?.dark;
  if (!d) return null;
  const f = flags(meta);
  const n = d.trainers.filter(t => f.has(`t:${t}`)).length;
  return n >= d.trainers.length ? null : d.base + d.step * n;
}
export function setFlag(...fs: string[]) {
  updateSlot(s => { const a = (s.meta.asdal ??= {}); a.flags = [...new Set([...(a.flags ?? []), ...fs])]; });
}
function addBadge(b: string) {
  updateSlot(s => { const a = (s.meta.asdal ??= {}); a.badges = [...new Set([...(a.badges ?? []), b])]; });
}

export interface StoryCtx {
  meta: Meta;
  name: string; // the player's name
  talk: (gfx: string | undefined, name: string, text: string, choices?: Talk['choices']) => Talk;
  notice: (t: Talk) => void;
  quiz: () => void;
  shop: () => void;
  forge: () => void;
  takeStarter: (id: string, ko: string) => void;
  dexVerdict: () => string;
  dig: (spot: string, first: boolean) => void;   // open the digging minigame at this wall
  underground: (down: boolean) => void;           // the 탐사 키트: into 지하대동굴, or back up where you went in
  daycare: () => void;                            // 해송 키우미집
  dex: () => void;                                // the 아스달 도감 (서식지)
  museum?: () => void;                            // 청동 박물관 전시실
  stars?: (done: () => void) => void;             // 별의 신전: the star-joining tablet
  trade?: (town: string, caravan: boolean) => void; // 사막 대상단 / selling goods at a mart
  race?: (id: CourseId, done: (place: number, time: number) => void) => void; // 전차 경주
  sandwich?: (market: boolean) => void;          // 등대시티 장터 / making a sandwich
  ranch?: () => void;                             // 포켓몬 목장: who stays there
  blender: () => void;                            // 포켓블럭 (berry blender, feeding)
  contest: () => void;                            // 해송 콘테스트
  trader: () => void;                             // 구슬 상인 (지하대동굴)
  baseEdit: () => void;                           // 비밀기지 PC
  /** 함께 걷기: fight an ordinary trainer with your partner (resolves false to fight alone). */
  together?: (n: RegionNpc, team: [string, number][], arena: string | undefined, weather: Weather | null | undefined) => Promise<boolean>;
}

/** Which of 지하대동굴's walls sparkle today (game/dig.ts, so the 오늘 할 일 board can count them too). */
export { sparkling } from '../game/dig';

/** People kept on the map while their exit scene plays, though their story flag is already set (so closing
 * the game mid-scene can't leave the story stuck). */
const sceneHold = new Set<string>();
function exitScene(id: string | string[], steps: Parameters<typeof playScene>[0], ...fs: string[]) {
  const ids = typeof id === 'string' ? [id] : id;
  for (const i of ids) sceneHold.add(i);
  setFlag(...fs);
  return playScene(steps).then(() => { for (const i of ids) sceneHold.delete(i); setFlag(`scene:${ids[0]}`); });
}

/** What happens after a story trainer battle (won or not). */
function afterStory(id: string, won: boolean, ctx: StoryCtx) {
  // Story scenes after a battle: the person says their piece and walks off (the flag that removes them is set after).
  if (id === 'hanui1') {
    exitScene('hanui1', [
      { say: story(ctx.talk('lyra', '리라', won ? '…할아버지가 왜 너를 골랐는지, 조금은 알 것 같아.\n\n그래도 탑의 비밀은 내가 먼저 찾을 거야. 두고 봐!' : '에이, 별거 아니네! 다음엔 좀 더 힘내. 그래야 재미있지.\n\n탑의 비밀은 내가 먼저 찾을 거야!')) },
      { who: 'hanui1', walk: ['down', 'down'] }, { hide: 'hanui1' },
    ], 'rival1');
    return;
  }
  if (!won) return;
  if (id === 'dodam') {
    addBadge('rock');
    setFlag('theft');
    sfx('level');
    ctx.notice({ name: '', text: `고인돌 배지를 받았다!\n\n(배지 1개: 포켓몬이 레벨 ${LEVEL_CAPS[1]}까지 자란다.)\n\n…그때, 체육관 밖에서 비명이 들려왔다.\n「박물관이다! 하늘 거울이 없어졌어!」` });
  }
  if (id === 'anu') {
    exitScene('anu', [
      { say: story(ctx.talk('archer', '아누', '…철수한다. 반쪽은 두고 가지. 어차피 거울은 스스로 짝을 찾아간다.\n\n하나만 알아 둬라, 꼬마. 탑의 꿈을 꾸는 건 너만이 아니다.')) },
      { who: 'anu', walk: ['right', 'right', 'right', 'right', 'right', 'right'] }, { hide: 'anu' },
      { say: { name: '', text: '하늘 거울의 반쪽을 되찾았다.\n\n반쪽짜리 거울에 탑의 모습이 비친다. 꼭대기에서, 무언가가 이쪽을 보고 있다…' } },
    ], 'anu', 'mirror1');
  }
  if (id === 'hanui2') {
    exitScene('hanui2', [
      { say: story(ctx.talk('lyra', '리라', '물보라시티에도 청동 목걸이 사람들이 있대. 난 먼저 가 볼게!\n\n…따라와도 돼. 대신 이번엔 내가 먼저 도착할 거야.')) },
      { who: 'hanui2', walk: ['up', 'up', 'up', 'up', 'up'] }, { hide: 'hanui2' },
    ], 'rival2');
  }
  if (id === 'naru') {
    addBadge('water');
    sfx('level');
    ctx.notice({ name: '', text: `물보라 배지를 받았다!\n\n(배지 2개: 포켓몬이 레벨 ${LEVEL_CAPS[2]}까지 자란다.)\n\n「그나저나 나루터에 시더 박사가 와 계시더라. 너를 찾던데?」` });
  }
  // --- 2장 「바다 건너」
  if (id === 'hanui3') {
    exitScene('hanui3', [
      { say: story(ctx.talk('lyra', '리라', '…좋아, 인정할게. 넌 강해.\n\n기원단을 쫓다가 알게 됐어. 그 사람들이 말하는 「탑의 문」, 할아버지가 평생 찾던 게 바로 그거야.\n\n그러니까 이건 우리 집 일이기도 해. 내가 끝까지 지켜볼 거야.')) },
      { say: story(ctx.talk('lyra', '리라', flags(ctx.meta).has('badge:wind')
        ? '아지트는 북동쪽 바다 동굴이야. 파도타기로 갈 수 있어.\n\n…잠깐, 너 벌써 에타나 관장 배지도 땄어? 그럼 입구 단원도 못 막겠네. 난 동굴 주변을 살펴볼게!'
        : '아지트는 북동쪽 바다 동굴이야. 파도타기로 갈 수 있어.\n\n근데 입구의 단원이 배지 없는 사람은 안 들여보내. 에타나 관장부터 이기고 와. 난 동굴 주변을 살펴볼게!')) },
      { who: 'hanui3', walk: ['up', 'up', 'up'] }, { hide: 'hanui3' },
    ], 'rival3');
  }
  if (id === 'haram') {
    addBadge('wind');
    sfx('level');
    ctx.notice({ name: '', text: `에타나에게서 갈매기 배지를 받았다!\n\n(배지 3개: 포켓몬이 레벨 ${LEVEL_CAPS[3]}까지 자란다. 아스달 지도에서 공중날기로 가 본 마을에 날아갈 수 있다.)\n\n「기원단 놈들의 동굴은 북동쪽 바다다. …조심해. 바람이 이상하게 무겁다.」` });
  }
  if (id === 'mago1') {
    exitScene('mago1', [
      { say: story(ctx.talk('ariana', '이슈타르', '…흥, 상관없어. 시간은 충분히 벌었으니까.\n\n거울 반쪽은 옛 도읍, 쇠의 왕이 잠든 곳에 있어. 두 쪽이 모이면 문이 열리지. 그 문을 여는 건 우리야. 잘 기억해 둬.')) },
      { who: 'mago1', walk: ['right', 'right', 'right'] }, { hide: 'mago1' },
      { say: { name: '', text: '이슈타르는 발판을 밟고 사라졌다.\n\n옛 도읍… 천둥봉 동쪽에 있다는 폐허다. 5번 도로를 지나 천둥봉으로 가 보자.' } },
    ], 'hideout');
  }
  if (id === 'danya') {
    addBadge('fist');
    sfx('level');
    ctx.notice({ name: '', text: `엔키두에게서 천둥 배지를 받았다!\n\n(배지 4개: 포켓몬이 레벨 ${LEVEL_CAPS[4]}까지 자란다.)\n\n「하하! 동쪽 유적 길은 내가 지키고 있었다. 이제 네가 가라! 청동 목걸이 녀석들이 벌써 들어갔다. 한 방 먹여 주고 와!」` });
  }
  // --- 3장 「불과 얼음」
  if (id === 'bulmi') {
    addBadge('fire');
    sfx('level');
    ctx.notice({ name: '', text: `사르곤에게서 가마 배지를 받았다!\n\n(배지 5개: 포켓몬이 레벨 ${LEVEL_CAPS[5]}까지 자란다.)\n\n「와하하! 다음 관장은 등대시티의 아다파 영감이다. 그 영감 앞에선 불도 숨을 죽이지. 남동쪽 모래길은 바위 그늘로 가라!」` });
  }
  if (id === 'hanui4') {
    exitScene('hanui4', [
      { say: story(ctx.talk('lyra', '리라', '할아버지는 아직도 나한텐 아무 말 안 해 줘. 탑이 뭔지, 거울이 뭔지.\n\n그러니까 직접 물어볼 거야. 그 답을 안다는 사람한테.\n\n…말리지 마. 너도.')) },
      { who: 'hanui4', walk: ['down', 'down', 'down', 'down'] }, { hide: 'hanui4' },
    ], 'rival4');
  }
  if (id === 'seori') {
    addBadge('ice');
    sfx('level');
    ctx.notice({ name: '', text: `아다파에게서 서리 배지를 받았다!\n\n(배지 6개: 포켓몬이 레벨 ${LEVEL_CAPS[6]}까지 자란다.)\n\n「…항구에 검은 배가 와 있어요. 물은 흐르는 쪽으로 가게 되어 있지요. 가 보시게.」` });
  }
  // --- 4장 「탑의 문」
  if (id === 'nisaba') {
    addBadge('psy');
    sfx('level');
    ctx.notice({ name: '', text: `니사바에게서 별 배지를 받았다!\n\n(배지 7개: 포켓몬이 레벨 ${LEVEL_CAPS[7]}까지 자란다.)\n\n「관측소에 하얀 옷의 남자가 와 있다. 오늘 밤 안에 너를 만날 거다. …그렇게 적혀 있어.」` });
  }
  if (id === 'thoth') {
    exitScene('thoth', [
      { say: story(ctx.talk('will', '토트', '…거울은 너에게 두겠다. 대신 기록해 두어라.\n\n마르두크는 남쪽 바다의 하늘기둥으로 갔다. 그 꼭대기에는 하늘의 길을 지키는 용이 잠들어 있지. 용이 깨어나면, 탑의 문까지 길이 열린다.')) },
      { say: story(ctx.talk('will', '토트', '기둥 앞의 수호자들에게는 내가 일러 두겠다. 남쪽, 9번 수로다.\n\n…서둘러라. 기록은 늘 일이 끝난 뒤에야 적히는 법이니까.')) },
      { who: 'thoth', walk: ['left', 'left', 'down', 'down', 'down'] }, { hide: 'thoth' },
    ]);
  }
  if (id === 'marduk1') {
    exitScene(['marduk1', 'rayquaza', 'hanui_sky'], [
      { say: story(ctx.talk('giovanni', '마르두크', '…하지만 늦었다. 싸움은 처음부터 필요 없었다. 거울이 여기까지 온 것으로 충분했으니까.')) },
      { who: 'rayquaza', face: 'down' },
      { say: { name: '', text: '…크오오오오!\n\n하늘의 용이 눈을 떴다! 품 안의 거울이 뜨겁게 달아오른다.' } },
      { who: 'rayquaza', walk: ['up', 'up', 'up'] }, { hide: 'rayquaza' },
      { say: { name: '', text: '용은 하늘로 솟구쳐, 북쪽 — 첨탑시티의 탑을 향해 날아갔다.' } },
      { say: story(ctx.talk('giovanni', '마르두크', '길이 열렸다. 문 앞에서 보자, 꿈꾸는 아이야.')) },
      { who: 'marduk1', face: 'left' },
      { say: story(ctx.talk('giovanni', '마르두크', '…리라. 너는 여기까지다.\n\n네 할아버지는 너에게 숨긴 게 아니다. 지키고 있었던 거다.\n\n…나에게는 그런 사람이 남아 있지 않았지.')) },
      { who: 'marduk1', walk: ['down', 'down', 'down', 'down'] }, { hide: 'marduk1' },
      { who: 'hanui_sky', face: 'right' },
      { say: story(ctx.talk('lyra', '리라', '…봤어? 저 용의 눈. 화가 나 있었어. 깨우면 안 되는 거였어.\n\n할아버지가 나한테 아무 말 안 한 게… 지키려고 그랬던 거래. 그 말을 저 사람한테서 듣게 될 줄은 몰랐어.')) },
      { say: story(ctx.talk('lyra', '리라', '…미안해. 진짜로.\n\n이제부턴 네 옆에서 볼게. 문 앞까지, 끝까지!')) },
      { who: 'hanui_sky', walk: ['down', 'down', 'down'] }, { hide: 'hanui_sky' },
      { say: { name: '', text: '리라가 돌아왔다.\n\n…니네베로 가는 숲길이 열렸다는 소식이 들려온다. 5번 도로 북쪽 끝이다.' } },
    ], 'sky');
  }
  if (id === 'aruru') {
    addBadge('garden');
    sfx('level');
    ctx.notice({ name: '', text: `아루루에게서 정원 배지를 받았다!\n\n(배지 8개: 포켓몬이 레벨 ${LEVEL_CAPS[8]}까지 자란다.)\n\n「서쪽 문에서 붉은 옷의 여자분이 기다리고 있어요. …조심하세요.」` });
  }
  if (id === 'sekhmet') {
    exitScene('sekhmet', [
      { say: story(ctx.talk('karen', '세크메트', '…네 포켓몬들 눈 봤어. 끝까지 너만 보더라. 그런 건 못 속여.\n\n아비도스 계곡으로 와. 서쪽 문 너머다. 라 님이 직접 말씀하실 거야. …늦지 마.')) },
      { who: 'sekhmet', walk: ['left', 'left', 'left'] }, { hide: 'sekhmet' },
    ]);
  }
  if (id === 'anubis') {
    exitScene('anubis', [
      { say: story(ctx.talk('koga', '아누비스', '…지나가라. 저 아래 구멍이 성소다.')) },
      { who: 'anubis', walk: ['left', 'left'] }, { hide: 'anubis' },
    ]);
  }
  if (id === 'ra') {
    exitScene('ra', [
      { say: story(ctx.talk('lance', '라', '…거울은 네가 지녀라. 우리는 천 년 동안 부술 생각만 했다. 너라면 다른 길을 찾을지도 모르지.\n\n첨탑시티로 가라. 용이 길을 열었으니, 탑의 승강기가 이제 꼭대기까지 오른다.')) },
      { say: story(ctx.talk('lance', '라', '마르두크는 그곳에서 문을 열 것이다. …증오로 하는 일이 아니다. 너무 많은 것을 잃은 자는 처음을 꿈꾸게 되지.\n\n우리도 뒤따르겠다. 문은 거울로 열리고, 눈으로 닫힌다. …그 눈이 우리다.')) },
      { who: 'ra', walk: ['up', 'up'] }, { hide: 'ra' },
    ], 'ujet');
  }
  if (id === 'marduk2') {
    exitScene(['marduk2', 'anu_top', 'ishtar_top', 'ra_top', 'hanui_top'], [
      { say: story(ctx.talk('giovanni', '마르두크', '…이 손으로는 열 수 없다는 건가. 그렇다면—')) },
      { say: { name: '', text: '품 안의 하늘 거울이 저절로 떠올랐다! 거울에서 쏟아진 빛이 탑 꼭대기의 문을 비춘다.\n\n…쿠구구궁. 문이 아주 조금, 손가락 하나만큼 열렸다. 틈 너머에서 짠 바람이 불어온다.' } },
      { say: story(ctx.talk('giovanni', '마르두크', '…이 냄새다. 그날 밤의 바다.\n\n아누, 이슈타르. 너희는 따라올 필요 없다. 여기서부터는 나 혼자 간다.')) },
      { say: story(ctx.talk('giovanni', '마르두크', '꿈꾸는 아이야. 거울은 네가 가져라.\n\n…언젠가 누군가는 이 문 앞에 다시 서야 할 테니.')) },
      { who: 'marduk2', walk: ['up', 'up'] }, { hide: 'marduk2' },
      { say: { name: '', text: '마르두크는 문틈의 빛 속으로 걸어 들어가 사라졌다.\n\n아누가 한 걸음 따라 나섰다가… 그 자리에 멈춰 섰다.' } },
      { who: 'ra_top', walk: ['left', 'left'] },
      { say: story(ctx.talk('lance', '라', '…늦지 않았다. 우제트여, 눈을 떠라.\n\n(라가 문 앞에 손을 얹자, 문틀에 새겨진 눈이 빛나기 시작했다.)')) },
      { say: { name: '', text: '…쿠웅.\n\n문이 다시 닫혔다. 하지만 거울의 빛은 꺼지지 않았다. 문틈에서 새어 나온 바람이 아직도 짠 냄새를 남긴다.' } },
      { say: story(ctx.talk('lance', '라', '…천 년 동안 우리는 거울을 부수는 것만이 문을 닫는 길이라 믿었다.\n\n그 믿음이 틀렸다는 걸, 네가 보여 주었다.')) },
      { say: story(ctx.talk('lance', '라', '봉인은 했다. 그러나 그는 문 너머에 있다. 언젠가 안에서 문을 두드리겠지.\n\n그날을 위해 강해져라. 우르의 리그로 가라. 이 땅에서 가장 높은 계단을 오른 자만이, 다음에 이 문 앞에 설 수 있다.')) },
      { say: story(ctx.talk('archer', '아누', '…명령이 없으니, 갈 곳도 없군.')) },
      { who: 'anu_top', walk: ['left', 'left'] }, { hide: 'anu_top' },
      { say: story(ctx.talk('ariana', '이슈타르', '…따라올 필요 없다, 라니. 끝까지 그런 식이야.\n\n흥. 거울 잘 챙겨, 꼬마. 내 별이 박힌 거니까.')) },
      { who: 'ishtar_top', walk: ['left', 'left'] }, { hide: 'ishtar_top' },
      { who: 'ra_top', walk: ['right', 'right'] }, { hide: 'ra_top' },
      { say: story(ctx.talk('lyra', '리라', '…할아버지가 평생 찾던 게 저 문이었구나. 평생 나한테서 지키던 것도.\n\n돌아가면 다 말할 거야. 우리가 뭘 봤는지. 이번엔 내가 이야기해 줄 차례야.')) },
      { say: story(ctx.talk('lyra', '리라', '그리고— 우르! 리그엔 나도 갈 거야.\n\n거기서 옛날 하프가 나왔대. 왕들 앞에서 켜던 거. 내 이름이 그 하프에서 왔거든!\n\n…거기서 보자. 이번엔 안 져!')) },
      { who: 'hanui_top', walk: ['right', 'right'] }, { hide: 'hanui_top' },
      { say: { name: '', text: '— 아스달 4장 「탑의 문」 끝 —\n\n우르의 아스달 리그로 가는 길이 열렸다. (9번 수로 동쪽 바다)' } },
    ], 'ch4');
  }
  // --- 5장 「문 너머」
  if (id === 'eresh5' && won) {
    void exitScene(['eresh5', 'nergal5', 'ra5', 'lyra5'], [
      { say: ctx.talk('mystic_f', '에레시키갈', '…그분을 데려와 다오. 억지로 끌고 오지 않아도 된다.\n\n다만… 혼자 두지는 마라.') },
      { say: story(ctx.talk('proton', '네르갈', '누님 부탁이야. 나도 부탁할게.\n\n…잘 다녀와. 진심이야.')) },
      { who: 'ra5', walk: ['up'] }, { who: 'ra5', face: 'left' },
      { say: story(ctx.talk('lance', '라', '거울을 들어라. 우리는 눈으로 문을 붙잡고 있겠다. 문이 열려 있는 동안, 너희가 돌아올 길은 우리가 지킨다.\n\n토트가 먼저 들어가 기다리고 있다.')) },
      { say: { name: '', text: '하늘 거울을 들어 올리자, 문틀의 여덟 갈래 별과 하나의 눈이 함께 빛났다.\n\n…쿠구구궁. 문이 열렸다. 이번에는 사람이 지나갈 만큼.\n\n문 너머에서 짠 바람이 불어온다. 파도 소리가 들린다.' } },
      { say: story(ctx.talk('lyra', '리라', '가자! …손, 잡아도 돼?\n\n아, 아니! 무서워서 그러는 거 아니야! 길 잃을까 봐 그러지!')) },
    ], 'ch5_gate').then(() => fastTravel('asdal/bd_harbor', { x: 8, y: 3, dir: 'down' }));
  }
  if (id === 'marduk3' && won) {
    void exitScene(['marduk3', 'vg_boy'], [
      { say: story(ctx.talk('giovanni', '마르두크', '…알고 있었다. 이 사람들은 나를 보지 못한다. 어머니도, 아버지도.\n\n스무 해를 건너왔는데, 아무도 내 이름을 부르지 않는다.')) },
      { who: 'vg_boy', face: 'up' },
      { say: story(ctx.talk('giovanni', '마르두크', '나를 알아본 건 저 아이뿐이었다. 바다만 보던 아이. …나다.\n\n처음으로 돌아가면, 나는 저 아이가 된다. 그리고 내일 아침, 또 바다가 온다. 영원히.')) },
      { say: story(ctx.talk('lyra', '리라', '…그럼 돌아가요. 같이.\n\n에레시키갈 씨도, 네르갈 씨도, 아누 씨도 다 기다리고 있어요. 기다리는 사람이 있는 쪽으로 가요.')) },
      { say: { name: '', text: '…그때였다. 발밑의 뗏목이 크게 흔들렸다.\n\n먼바다에서 물이 벽처럼 일어선다. 마을의 불빛이 하나둘 꺼지고, 사람들의 모습이 물안개처럼 흩어진다.' } },
      { say: story(ctx.talk('giovanni', '마르두크', '…티아마트. 처음의 바다가 깨어났다. 문이 두 번 열리는 동안, 바다가 바깥 냄새를 맡은 거다.\n\n이대로면 물이 문을 넘어 바깥까지 흘러간다. 그날 밤처럼.')) },
      { say: story(ctx.talk('giovanni', '마르두크', '섬의 동굴, 그 가장 깊은 곳이 바다의 심장이다.\n\n…가자. 이번에는 도망치지 않겠다.')) },
      { who: 'marduk3', walk: ['right', 'right'] }, { hide: 'marduk3' }, { hide: 'vg_boy' },
    ], 'ch5_marduk');
  }
  // --- 아스달 리그
  if (id === 'nimrod') {
    sfx('level');
    setFlag('champion');
    ctx.notice({ name: '', text: '아스달 리그 챔피언 니므롯을 이겼다!\n\n(포켓몬이 레벨 70까지 자란다.)\n\n전당으로 가서 이름을 새기자.' });
  }
  if (id === 'anu2') {
    exitScene(['anu2', 'chiu', 'hanui_har'], [
      { who: 'anu2', walk: ['left'] }, { who: 'anu2', face: 'right' },
      { who: 'chiu', walk: ['left'] }, { who: 'chiu', face: 'down' },
      { say: story(ctx.talk('giovanni', '마르두크', `네가 하늘 거울을 맞춘 아이로군, ${ctx.name}.\n\n나는 마르두크. 기원단을 이끈다.\n\n…물러설 것 없다. 오늘은 싸우러 온 게 아니다.`)) },
      { say: story(ctx.talk('giovanni', '마르두크', '북쪽의 저 탑을 옛사람들은 에테메난키라 불렀다. 「하늘과 땅의 기초가 되는 집」.\n\n아스달을 세운 이들도, 바다 건너 두물 왕국의 사제들도, 모래강의 왕들도 같은 계단을 쌓았다. 그리고 꼭대기의 「신들의 문」을 열었다가, 두려워서 다시 닫았지.')) },
      { say: story(ctx.talk('giovanni', '마르두크', '나는 두렵지 않다.\n\n(마르두크는 잠시 말을 멈추고 바다 쪽을 바라보았다.)\n\n…잃을 것은 이미 다 잃었으니까.')) },
      { who: 'hanui_har', face: 'left' },
      { say: story(ctx.talk('lyra', '리라', '…그런 얼굴 하지 마. 나도 알아, 이상한 거.\n\n근데 할아버지는 끝까지 아무 말도 안 해 줬어. 이 사람은 보여 주겠대. 문 너머에 뭐가 있는지.\n\n그러니까 지금은 이쪽에 설게. 내 눈으로 확인할 거야.')) },
      { say: story(ctx.talk('giovanni', '마르두크', '거울은 네가 가지고 있어라. 어차피 꼭대기까지 가져오게 될 테니.\n\n…다시 보자, 꿈꾸는 아이야.')) },
      { who: 'chiu', walk: ['right', 'right', 'right'] }, { hide: 'chiu' },
      { who: 'hanui_har', walk: ['right', 'right'] }, { hide: 'hanui_har' },
      { who: 'anu2', walk: ['right', 'right', 'right', 'right'] }, { hide: 'anu2' },
      { say: { name: '', text: '검은 배가 등대항을 떠났다.\n\n배가 사라진 북쪽 하늘, 첨탑시티의 탑 위로 구름이 소용돌이친다…\n\n— 아스달 3장 「불과 얼음」 끝 —' } },
    ], 'ch3');
  }
  if (id === 'nabu') {
    // 나부 tells where 기원단 came from and what 마르두크 lost; he stays home (nabu_home takes his place).
    exitScene('nabu', [
      { say: story(ctx.talk('petrel', '나부', '…기원단은 새로 생긴 무리가 아니다. 아주 옛날, 탑의 문 앞에는 두 무리의 별지기가 있었다. 여는 자들과 닫는 자들.\n\n닫는 자들이 이겼고, 그 후예가 우제트다. 여는 자들은 쫓겨나 이름마저 잃었지.')) },
      { say: story(ctx.talk('petrel', '나부', '스무 해 전, 나는 이 집 지하에서 그들의 점토판을 찾았다. 그걸 함께 읽은 사람이 마르두크였다.\n\n그가 잊힌 무리를 되살리고 이름을 붙였다. 처음으로 돌아가는 무리, 「기원단」. …그 점토판을 그에게 보여 준 건 나다.')) },
      { say: story(ctx.talk('petrel', '나부', '그분은 등대시티 바닷가 마을에서 자랐다. 어느 해 해일이 마을을 하룻밤에 삼켰고, 그분 혼자 살아남았지.\n\n바다와 뭍이, 산 자와 죽은 자가 갈라져 있어서 사람이 사람을 잃는다. 모든 것이 하나였던 처음으로 돌아가면 아무도 잃지 않는다.\n\n…그분은 그렇게 믿었다. 나도 한때는.')) },
      { say: story(ctx.talk('petrel', '나부', '두목님이 사라진 뒤, 에레시키갈 님이 남은 사람들을 해송의 옛 아지트로 모았다. 네르갈 님의 누이고, 그동안 아지트와 검은 배를 맡아 온 분이다.\n\n그분은 문을 이쪽에서 다시 열어 두목님을 모셔 오려 한다. 그러려면 거울이 필요하겠지.')) },
      { say: story(ctx.talk('petrel', '나부', '나는 기록하는 사람이다.\n\n…이 이야기의 끝은 네가 적어라.')) },
    ], 'nabu');
  }
  if (id === 'ereshkigal') {
    // The remnants scatter: 이슈타르 stops her, 에레시키갈 and 네르갈 will wait below the tower instead.
    exitScene(['ereshkigal', 'ishtar_rem'], [
      { who: 'ishtar_rem', walk: ['right'] },
      { say: story(ctx.talk('ariana', '이슈타르', '…그만해, 에레시키갈. 두목님이 따라오지 말라고 하셨잖아.\n\n그건 명령이 아니었어. 부탁이었지.')) },
      { say: ctx.talk('mystic_f', '에레시키갈', '…알고 있다. 그래도 누군가는 문 앞에서 기다려야 한다. 그분은 혼자 계시니까.') },
      { say: story(ctx.talk('ariana', '이슈타르', '그럼 기다려. 문을 부수지 말고.\n\n거울에 새겨진 여덟 갈래 별, 그건 내 별이야. 그 별이 이 꼬마를 골랐어. …분하지만, 별은 거짓말을 안 해.')) },
      { say: ctx.talk('mystic_f', '에레시키갈', '…기원단은 오늘로 흩어진다. 남은 사람들은 각자 집으로 돌아가라.\n\n나와 네르갈은 탑 아래에서 문을 지켜보겠다. 언젠가 그분이 안에서 문을 두드리면, 누구보다 먼저 들을 수 있도록.') },
      { say: ctx.talk('mystic_f', '에레시키갈', `…거울은 네가 지녀라, ${ctx.name}. 그분이 돌아오는 날, 그 문을 여는 손이 네 손이기를.`) },
      { who: 'ereshkigal', walk: ['left', 'left', 'left'] }, { hide: 'ereshkigal' },
      { who: 'ishtar_rem', walk: ['left', 'left'] }, { hide: 'ishtar_rem' },
      { say: { name: '', text: '기원단의 남은 사람들이 하나둘 아지트를 떠났다.\n\n— 기원단의 남은 자들 끝 —' } },
    ], 'giwon');
  }
  if (id === 'mago2') {
    exitScene('mago2', [
      { say: story(ctx.talk('ariana', '이슈타르', '…웃기지 마. 두 번이나 졌다고 끝난 줄 알아? 거울에 새겨진 건 내 별이야. 거울은 이미 왕을 깨웠어.\n\n들리지, 저 쇳소리? 어디 한번 감당해 봐.')) },
      { who: 'mago2', walk: ['down', 'down', 'down'] }, { hide: 'mago2' },
    ], 'mago2');
  }
}

/** The tower lobby elevator (첨탑시티): once 라 has spoken (ujet), it goes up to the 포켓몬 타워 꼭대기. */
export function towerElevator(meta: Meta): Talk {
  return flags(meta).has('ujet')
    ? { name: '엘리베이터', text: '배틀 시설로 올라가는 엘리베이터다.\n\n…맨 위에 처음 보는 버튼이 하나 생겼다. 「꼭대기」.', choices: [{ label: '꼭대기로 올라간다', run: () => fastTravel('asdal/towertop') }, { label: '그만둔다', run: () => undefined }] }
    : { name: '엘리베이터', text: '배틀 시설로 올라가는 엘리베이터다.\n\n도전은 아래 접수처에서 신청할 수 있다.' };
}

/** 얼음의 왕의 동굴: with its inscription read (ic_read), keeping still this long (ms) in the cave opens the seal. */
export function iceSealOpens(meta: Meta, stillMs: number): boolean {
  const f = flags(meta);
  return f.has('ic_read') && !f.has('ic_open') && stillMs >= 60_000;
}

/** The ruins puzzle (옛 도읍 유적): the statues woken in the order the plaques tell. */
const PUZZLE = ['ne', 'se', 'sw', 'nw'];
const puzzle = { step: 0 };
const isNight = () => { const h = new Date().getHours(); return h >= 19 || h < 6; };

function battle(n: RegionNpc, ctx: StoryCtx, arena?: string, weather?: Weather | null) {
  const t = n.trainer!;
  const party = adventureParty(ctx.meta.storage?.mons ?? []);
  if (!party.some(p => p.hp > 0)) { ctx.notice({ name: '', text: '싸울 수 있는 포켓몬이 없다…\n\n집이나 포켓몬센터에서 쉬게 해 주자.' }); return; }
  const mine = ctx.meta.asdal?.starter ?? 'rowlet';
  const team = t.team.map(([sp, lv]) => [sp === 'RIVAL' ? RIVAL[mine][lv >= 36 ? 2 : lv >= 16 ? 1 : 0] : sp, lv] as [string, number]);
  const solo = () => startEncounter({ kind: 'trainer', id: n.id, name: n.name, title: t.title, sprite: t.sprite, team, skill: t.skill, lose: t.lose, last: t.last, reward: t.reward, boss: t.boss, arena, weather }, (_e, won) => {
    if (won || n.id === 'hanui1') setFlag(`t:${n.id}`);
    if (!won && n.id.startsWith('bandit')) { let k = 0; updateSlot(s => { k = robbed(s.meta); }); if (k) toast(`사막 도적이 교역품 ${k}개를 빼앗아 갔다…`); }
    if (n.story) afterStory(n.id, won, ctx);
  });
  // With a 함께 걷기 partner on this map, an ordinary trainer is fought as a team (story battles stay yours alone).
  if (!n.story && !t.boss && ctx.together) void ctx.together(n, team, arena, weather).then(ok => { if (!ok) solo(); });
  else solo();
}

/** The talk spots and trainers of every region map, for the story so far. */
export function regionWorld(index: RegionIndex, ctx: StoryCtx): Record<string, Spot[]> {
  const { meta, talk } = ctx;
  const f = flags(meta);
  const story = meta.asdal ?? {};
  const heal = () => updateSlot(s => { for (const m of s.meta.storage?.mons ?? []) healMon(m); });
  /** A king (or the giant): fight it; caught, it is yours (regi:<species>); beaten, it sleeps again and stays. */
  const king = (sp: string, level: number, map: string, text: string, after?: () => void) => talk(sp === 'regigigas' ? undefined : sp, '', text, [
    { label: '맞선다', run: () => startEncounter({ kind: 'wild', species: sp, level, map, id: sp, arena: index[map]?.arena }, (_e, won, caught) => {
      if (!won) return;
      after?.();
      if (!caught) { toast(`${eun(koSpecies(sp))} 다시 깊은 잠에 들었다… 언젠가 또 깨어날 것 같다.`); return; }
      setFlag(`regi:${sp}`);
      if (sp === 'regigigas') return;
      const n = KINGS.filter(k => k === sp || f.has(`regi:${k}`)).length;
      toast(n < KINGS.length ? `세 왕 가운데 ${n}마리를 모았다.` : '세 왕이 모두 모였다… 쇠의 왕의 고분 깊은 곳에서 무언가가 깨어나는 기운이 느껴진다.');
    }) },
    { label: '물러선다', run: () => undefined },
  ]);
  // Selling what you dug up (not ores or fossils) to the explorers, for 원.
  const treasureWorth = () => Object.entries(ctx.meta.asdal?.dig?.treasure ?? {}).reduce((sum, [id, k]) => { const r = digFind(id).reward; return sum + ('sell' in r ? r.sell * k : 0); }, 0);
  const ugSell = (n: RegionNpc): NonNullable<Talk['choices']> => (treasureWorth() > 0 ? [{ label: `발굴품 팔기 (${won(treasureWorth())})`, run: () => {
    let got = 0;
    updateSlot(s2 => { got = sellTreasures(s2.meta); });
    sfx('buy');
    ctx.notice({ name: n.name, text: `좋은 물건들이군! ${won(got)}에 사겠네.`, gfx: n.gfx });
  } }] : []);
  const ugTrade = (n: RegionNpc, text: string) => talk(n.gfx, n.name, text, [...ugSell(n), { label: '이야기하기', run: () => ctx.notice({ name: n.name, text: `지금까지 벽을 ${ctx.meta.asdal?.dig?.count ?? 0}번 팠군. 구슬은 대장간에서 녹이면 광석이 되고, 조각이나 별의조각은 보석 원석이 되지.\n\n돌이나 비늘, 플레이트 같은 건 내가 값을 쳐 주겠네. 화석은 박물관 1층의 연구원에게 가져가게.`, gfx: n.gfx }) }, { label: '그만두기', run: () => undefined }]);
  const special: Record<string, (n: RegionNpc, key: string) => Talk> = {
    mom: () => talk('woman_2', '엄마', story.starter
      ? (heal(), `${ctx.name}, 왔구나. 얼굴이 많이 탔네.\n\n포켓몬들도 푹 쉬게 해 뒀어. 밥은 꼭 챙겨 먹고 다니렴.`)
      : '일어났니? 또 탑 꿈 꿨구나. 잠꼬대로 계단을 세더라.\n\n시더 박사님이 너를 찾으셨어. 연구소에 들러 보렴.'),
    prof: (n, key) => {
      // 아스달 도감 milestones first: everything newly earned at once.
      const caught = caughtIn(asdalDex(index), ctx.meta);
      const due = story.starter ? DEX_REWARDS.filter(r => caught >= r.n && !f.has(`dexr:${r.n}`)) : [];
      // 빛나는 부적: the whole 아스달 도감 caught.
      if (story.starter && caught >= asdalDex(index).length && !f.has('charm')) {
        setFlag('charm');
        sfx('level');
        return talk('oak', '시더 박사', `…아스달 도감이 전부 채워졌구나. 이 땅의 포켓몬을 모두 만난 트레이너는 네가 처음일 게다.\n\n이걸 받거라. 빛나는 부적이다. 지니고 있으면 빛깔이 다른 포켓몬을 더 자주 만난다고들 하지. 학자로서 근거는 못 대겠다만, 효과는 있더구나.\n\n(빛나는 부적을 받았다! 이로치를 만날 확률이 크게 올랐다.)`);
      }
      if (due.length) {
        const got: string[] = [];
        updateSlot(s => {
          const bag = bagOf(s.meta);
          for (const r of due) {
            if (r.won) { addMoney(s.meta, r.won); got.push(won(r.won)); }
            for (const [id, k] of r.items ?? []) { bag[id] = (bag[id] ?? 0) + k; got.push(`${itemName(id)} ${k}개`); }
          }
        });
        setFlag(...due.map(r => `dexr:${r.n}`));
        sfx('buy');
        return talk('oak', '시더 박사', `아스달 도감에 벌써 ${caught}종이라. 이 땅의 포켓몬을 이만큼 만난 트레이너는 드물다.\n\n연구비가 남아서 주는 건 아니니 오해 말거라. 고맙다는 뜻이다.\n\n(받은 것: ${got.join(', ')})`);
      }
      return special.prof_base(n, key);
    },
    prof_base: () => (story.starter
      ? talk('oak', '시더 박사', f.has('ch5')
        ? `리라가 하루 종일 이야기를 하는구나. 문 너머의 바다, 물 위의 마을, 그리고 아침.\n\n…녹음해 둘 걸 그랬다. 기록은 내가 하마. 너희는 계속 걸어가거라.\n\n${ctx.dexVerdict()}`
        : f.has('champion')
        ? `…챔피언이라. 리라가 전화로 벌써 세 번째 이야기하는구나. 네 번째 전화는 내가 먼저 끊었다.\n\n니므롯은 처음 탑을 쌓은 왕의 이름이지. 그 이름을 넘은 너라면, 언젠가 문 너머에서 누가 두드려도 맞설 수 있겠지.\n\n${ctx.dexVerdict()}`
        : f.has('ch4')
        ? `…왔구나. 리라에게 다 들었다. 문이 열렸고, 마르두크가 그 너머로 갔다고.\n\n그 아이가 묻더구나. 왜 자기한테는 아무것도 말하지 않았느냐고. …지키고 싶었다고 했더니, 한참을 울다가 웃더군. 고맙다. 그 아이를 데려와 줘서.\n\n우르의 리그로 가거라. 9번 수로 동쪽 바다 끝이다. 문 앞에 다시 설 날을 위해서.${f.has('nabu') ? '' : '\n\n…그리고 에리두의 늙은 서기관이 편지를 보냈더구나. 기원단에 아들이 있었다고. 그 아이가 집에 돌아왔다는구나. 한번 들러 보거라.'}\n\n${ctx.dexVerdict()}`
        : f.has('sky')
        ? `리라가 전화를 했더구나. 하늘기둥에서 돌아왔다고.\n\n미안하다는 말만 몇 번을 하더군. …미안한 건 나다. 끝내 말해 주지 않은 건 나니까.\n\n니네베로 가는 숲길이 열렸다지. 그 너머의 일은 나도 기록으로만 안다. 조심하거라.\n\n${ctx.dexVerdict()}`
        : f.has('ch3')
        ? `…리라가 기원단의 배에 탔다고. 들었다.\n\n답을 찾겠다고 했다지. 내가 끝내 주지 않은 답을. …내가 너무 오래 입을 다물고 있었던 탓이다.\n\n에리두로 가거라. 그곳 별지기들이라면 탑의 문에 대해 나보다 많이 알 게다. 그리고 그 아이를 만나거든… 기다리고 있다고 전해 다오.\n\n${ctx.dexVerdict()}`
        : f.has('ch2')
        ? `거울이 하나가 됐다고… 기록으로만 보던 것을 살아서 보게 될 줄이야.\n\n기뻐할 일만은 아니다. 열쇠가 완성됐다는 건, 누군가 문을 열 수 있게 됐다는 뜻이니까.\n\n${ctx.dexVerdict()}`
        : f.has('ch1')
        ? `리라에게서는 아직 연락이 없다. …그 아이는 나를 닮아 고집이 세지.\n\n기원단의 배는 바다 건너 해송시티로 갔다. 물보라 부두의 우트나 관장에게 바다 건너는 법을 배워 두거라.\n\n${ctx.dexVerdict()}`
        : f.has('mirror1')
        ? `거울 반쪽을 되찾았다고? …그래. 결국 이렇게 되는구나.\n\n나머지 반쪽은 물보라시티 쪽으로 갔다고 들었다. 별빛숲 북쪽, 3번 도로를 따라가거라.\n\n${ctx.dexVerdict()}`
        : f.has('theft')
        ? `하늘 거울을 도둑맞았다고…? 그건 그냥 유물이 아니다. 열쇠다.\n\n자세한 건 나중에 말하마. 별빛숲으로 갔다면, 서둘러 다오.\n\n${ctx.dexVerdict()}`
        : f.has('rival1')
        ? `리라와 붙어 봤다고? 그 아이는 지는 걸 정말 싫어하지. 나를 닮아서.\n\n첨탑시티는 북쪽이다. 가는 길에 만나는 포켓몬은 아스달 도감에 남겨 두거라.\n\n${ctx.dexVerdict()}`
        : ctx.dexVerdict())
      : talk('oak', '시더 박사', `오, ${ctx.name}. 기다리고 있었다. 나는 시더, 이 땅의 옛이야기를 캐는 사람이다.\n\n네 어머니한테 들었다. 또 탑 꿈을 꿨다지? 옛 기록에는, 탑이 깨어날 때 그 꿈을 꾸는 아이가 나타난다고 적혀 있다.\n\n…학자로서는 우연이라고 말하고 싶다만. 자, 셋 중 하나를 데려가거라. 앞으로 너와 함께 걸을 동료다.`,
        STARTERS.map(([id, ko]) => ({ label: ko, run: () => ctx.takeStarter(id, ko) })))),
    aide: () => talk('scientist_1', '연구소 조수', '박사님이 기록을 들여다보시는 동안, 저는 퀴즈를 내요. 한 판 어때요?\n\n실루엣, 울음소리, 타입 문제가 나와요. 한 문제에 100원, 하루 1,000원까지 드려요.', [{ label: '퀴즈 풀기', run: ctx.quiz }, { label: '다음에', run: () => undefined }]),
    nurse: (_n, key) => {
      heal();
      const pos: TownPos = { map: key, x: 7, y: 5, dir: 'up' };
      updateSlot(s => { (s.meta.asdal ??= {}).center = pos as NonNullable<Meta['asdal']>['center']; });
      sfx('heal');
      return talk('nurse', '간호순', '맡기신 포켓몬은 모두 건강해졌어요.\n\n쓰러지면 이곳으로 모셔 올게요. 또 오세요.');
    },
    // 투발 장인 (청동 대장간): the first visit gives the 곡괭이 and a little ore; then the smithy (ui/components/Forge.tsx).
    smith: n => {
      if (!f.has('pickaxe')) {
        setFlag('pickaxe');
        updateSlot(s => { const fo = forgeOf(s.meta); fo.ore.iron = (fo.ore.iron ?? 0) + 2; fo.ore.coal = (fo.ore.coal ?? 0) + 2; });
        sfx('buy');
        return talk(n.gfx, n.name, '대장간은 처음인가? 쇠는 두드릴수록 단단해지지. 사람도, 포켓몬도 마찬가지고.\n\n이 곡괭이를 가져가게. 길가의 광석 바위에서 하루 한 번 광석을 캘 수 있네.\n\n(곡괭이를 받았다! 철광석 2개, 석탄 2개도 받았다.)\n\n재료가 모이면 와서 모루 앞에 서게. 불은 늘 피워 두지.',
          [{ label: '대장일 하기', run: ctx.forge }, { label: '나중에', run: () => undefined }]);
      }
      return talk(n.gfx, n.name, '왔나. 불은 꺼지지 않았네. 뭘 두드려 볼 텐가?', [{ label: '대장일 하기', run: ctx.forge }, { label: '그만두기', run: () => undefined }]);
    },
    // 지하 탐험가 (청동시티 석공의 집): the 탐사 키트 once you can dig, and he buys what you bring up.
    ug_man: n => {
      if (!f.has('pickaxe')) return talk(n.gfx, n.name, '이 땅 밑에는 끝없는 굴이 있다네. 옛사람들이 거울 재료를 캐던 곳이지.\n\n하지만 곡괭이 한 자루 없이 들어갈 데는 아니야. 대장간의 투발 영감부터 만나 보게.');
      if (!f.has('kit')) {
        setFlag('kit');
        sfx('buy');
        return talk(n.gfx, n.name, '오, 투발 영감의 곡괭이로군. 그렇다면 자격은 충분해.\n\n이걸 가져가게. 탐사 키트일세. 바깥이라면 어디서든 X 메뉴에서 꺼내 땅을 파고 지하대동굴로 내려갈 수 있지.\n\n(탐사 키트를 받았다!)\n\n굴 벽이 반짝이는 곳을 파 보게. 구슬이며 돌이며, 운이 좋으면 아주 오래된 화석도 나와. 구슬은 대장간에서 녹여 광석으로 쓰고, 화석은 박물관에서 되살려 준다네.');
      }
      return ugTrade(n, '지하는 어떤가? 반짝이는 벽은 날마다 자리를 옮기니, 매일 내려가 보게. 나도 사십 년째 그러고 있다네.');
    },
    ug_guide: n => talk(n.gfx, n.name, '지하대동굴이에요. 탐험가 아저씨 대신 제가 입구를 지키고 있어요.\n\n반짝이는 벽을 찾아보세요. 하루에 몇 군데씩만 반짝이거든요. 올라가실 땐 저한테 말씀하시고요.', [
      { label: '지상으로 올라가기', run: () => ctx.underground(false) },
      ...ugSell(n),
      { label: '그만두기', run: () => undefined },
    ]),
    // 화석 연구원 (청동 박물관): brings 지하대동굴 fossils back to life.
    fossil_sci: n => {
      const fossils = Object.entries(ctx.meta.asdal?.dig?.fossils ?? {}).filter(([, k]) => k > 0);
      if (!fossils.length) return talk(n.gfx, n.name, '화석에 남은 유전 정보로 옛 포켓몬을 되살리는 연구를 하고 있어요. 관장님은 「전시품을 깨우지 말라」고 하시지만요.\n\n지하대동굴에서 화석을 캐 오면 되살려 드릴게요.');
      return talk(n.gfx, n.name, '화석을 가져오셨군요! 어느 것을 되살릴까요?', [
        ...fossils.map(([id]) => {
          const it = digFind(id), sp = 'fossil' in it.reward ? it.reward.fossil : '';
          return { label: `${it.name} → ${koSpecies(sp)}`, run: () => {
            const lv = Math.min(20, LEVEL_CAPS[Math.min(LEVEL_CAPS.length - 1, ctx.meta.asdal?.badges?.length ?? 0)]);
            const mon = createMon(sp, { level: lv });
            let ok = false;
            updateSlot(s2 => {
              ok = deposit(s2.meta, [mon]) > 0;
              if (!ok) return;
              const d = digOf(s2.meta);
              d.fossils![id] -= 1;
              if (!s2.meta.seen.includes(sp)) s2.meta.seen.push(sp);
              if (!s2.meta.caught.includes(sp)) s2.meta.caught.push(sp);
            });
            if (!ok) { toast('외부 박스가 가득 찼어요. 박스를 정리하고 다시 와 주세요.'); return; }
            sfx('level');
            ctx.notice({ name: n.name, text: `되살아났어요! ${ieyo(koSpecies(sp))}.\n\n(${eul(koSpecies(sp))} 외부 박스에 보냈다. Lv.${lv})`, gfx: n.gfx });
          } };
        }),
        { label: '그만두기', run: () => undefined },
      ]);
    },
    // 2장: 우트나 at the 물보라 pier teaches 파도타기 once 1장 is over.
    naru_pier: n => (f.has('surf')
      ? talk(n.gfx, n.name, '깊은 물을 보고 A를 누르면 파도타기다. 동쪽 바다를 건너면 해송시티고.\n\n옛날에 큰물이 온 땅을 덮었을 때, 배 한 척만 살아남았대. 그 배에 누가 탔느냐면… 나머지는 네가 돌아오면 해 주지.')
      : (setFlag('surf'), sfx('level'), talk(n.gfx, n.name, '왔구나. 기원단 배는 동쪽 바다 건너, 해송시티로 갔어.\n\n네 포켓몬이라면 그 바다를 건널 수 있을 거다. 물보라 배지를 가진 사람한테 이 기술을 전하는 게 내 오랜 일이거든.\n\n(파도타기를 쓸 수 있게 되었다!)\n\n깊은 물을 보고 A를 누르면 돼. 바다 위에도 포켓몬이 산다. 조심해서 다녀와.'))),
    // 천둥봉 주지 스님: rest (like a Pokémon Center).
    monk: (_n, key) => {
      heal();
      updateSlot(s => { (s.meta.asdal ??= {}).center = { map: key, x: 4, y: 5, dir: 'up' } as NonNullable<Meta['asdal']>['center']; });
      sfx('heal');
      return talk('old_man', '주지 스님', '먼 길을 왔구나. 차 한 잔 하고 쉬어 가거라.\n\n(포켓몬들이 모두 기운을 되찾았다.)\n\n쓰러지거든 이리로 오너라. 이 산의 문은 늘 열려 있다.');
    },
    ms_ghost: n => talk(n.gfx, n.name, '…돌을… 차례대로… 해가 뜨고… 지고… 별이 잠들면…\n\n(그림자는 바람에 흩어지듯 사라졌다.)'),
    rp_door: () => ({ name: '', text: '육중한 돌문이다. 틈 하나 없이 닫혀 있다.\n\n둘레에 네 개의 석상이 서 있다. 석판에 무언가 적혀 있는 것 같다.' }),
    registeel: () => king('registeel', 38, 'asdal/tomb', '…끼기기기… 쿵.\n\n거대한 쇳덩이가 눈을 떴다. 일곱 개의 점이 붉게 빛난다!', () => {
      // Beaten or caught, the 쇠의 왕 is quieted; the mirror's other half is left on its pedestal (the first time).
      if (f.has('ch2')) return;
      setFlag('registeel', 'mirror2', 'ch2');
      updateSlot(s => { addMoney(s.meta, 10000); const bag = bagOf(s.meta); bag.greatball = (bag.greatball ?? 0) + 10; });
      sfx('level');
      ctx.notice({ name: '', text: '쇠의 왕이 잠잠해졌다.\n\n받침돌 위에 하늘 거울의 나머지 반쪽이 놓여 있다. 두 쪽을 맞대자, 거울이 하나가 되어 빛을 뿜었다.\n\n빛줄기가 하늘을 가르고, 멀리 첨탑시티의 포켓몬 타워를 가리킨다…\n\n(하늘 거울을 완성했다! 연구 지원금 10,000원과 슈퍼볼 10개를 받았다.)\n\n— 아스달 2장 「바다 건너」 끝 —\n\n…고분을 울리던 쇳소리가 그치자, 옛 도읍 유적 남쪽 길을 막고 있던 돌무더기가 무너져 내렸다.' });
    }),
    regirock: () => king('regirock', 40, 'asdal/rockruins', '…그그그긍.\n\n바위 덩어리가 몸을 일으켰다. 일곱 개의 점이 붉게 빛난다!'),
    regice: () => king('regice', 42, 'asdal/icecave', '…끼이이잉.\n\n얼음 덩어리가 깨어났다. 차가운 공기가 동굴을 가득 채운다!'),
    regigigas: () => king('regigigas', 50, 'asdal/tomb', '…쿠우우웅.\n\n세 왕의 기운이 모이자, 고분 깊은 곳에서 거인이 눈을 떴다!\n\n바위와 얼음과 쇠를 빚었다는 그 거인이다.'),
    dr_seal: () => ({ name: '', text: '단단한 바위벽이 동굴 입구를 막고 있다.\n\n벽에 새겨진 옛 글자를 읽어 보자.' }),
    ic_seal: () => ({ name: '', text: '얼음처럼 차가운 바위벽이 동굴 입구를 막고 있다.\n\n벽에 새겨진 옛 글자를 읽어 보자.' }),
    ic_text: n => { setFlag('ic_read'); return { name: '', text: n.text }; },
    gm_spring: (_n, key) => {
      heal();
      updateSlot(s => { (s.meta.asdal ??= {}).center = { map: key, x: 4, y: 9, dir: 'left' } as NonNullable<Meta['asdal']>['center']; });
      sfx('heal');
      return talk('old_woman', '온천 할머니', '어서 와. 불의 산이 데운 물이란다. 포켓몬이랑 같이 몸을 담그렴.\n\n(따뜻한 물에 몸을 담갔다. 포켓몬들이 모두 기운을 되찾았다.)\n\n쓰러지거든 이리 오렴. 물은 늘 데워져 있으니.');
    },
    sf_desk: n => talk(n.gfx, n.name, `사파리존에 어서 오세요! 이곳에서는 포켓몬과 싸울 수 없어요. 사파리볼과 먹이, 진흙만 쓸 수 있답니다.\n\n입장료는 ${won(SAFARI_FEE)}이에요. 사파리볼 ${SAFARI_BALLS}개를 드리고, ${SAFARI_STEPS}걸음을 걸을 수 있어요.`, [
      { label: `입장한다 (${won(SAFARI_FEE)})`, run: () => {
        if (money(ctx.meta) < SAFARI_FEE) { ctx.notice({ name: n.name, text: '죄송해요, 입장료가 모자라시네요.' }); return; }
        updateSlot(s => { addMoney(s.meta, -SAFARI_FEE); (s.meta.asdal ??= {}).safari = { balls: SAFARI_BALLS, steps: SAFARI_STEPS }; });
        sfx('buy');
        fastTravel('asdal/sf_south', { x: 32, y: 34, dir: 'down' });
      } },
      { label: '그만둔다', run: () => undefined },
    ]),
    chiu: n => talk(n.gfx, '마르두크', '…아누를 넘어서 와라. 이야기는 그다음이다.'),
    hanui_har: n => talk(n.gfx, '리라', '…놀랐어? 나도 내가 여기 서 있는 게 이상해.\n\n지금은 말 걸지 마. 이 사람 이야기, 끝까지 들어 볼 거야.'),
    // 5장 「문 너머」: 라 holds the gate; 토트 takes you back; the deep's heart at the bottom of the island.
    ra_door: () => talk('lance', '라', f.has('ch5')
      ? '문은 닫혔다. 이번엔 부수지도, 억지로 열지도 않았다.\n\n우제트는 여기 남아 문을 지킨다. 기원단의 남은 자들과 함께. …천 년 만에 처음으로, 문 앞에 두 무리가 나란히 섰구나.\n\n처음의 바다를 다시 보고 싶다면 말해라. 우리가 열어 주겠다.'
      : '…문은 우리가 붙잡고 있다. 갈 테냐?', [
      { label: '문 너머로 간다', run: () => fastTravel('asdal/bd_harbor', { x: 8, y: 3, dir: 'down' }) }, { label: '그만둔다', run: () => undefined },
    ]),
    thoth_bd: () => talk('will', '토트', f.has('ch5_marduk')
      ? '…바다가 울고 있다. 섬의 동굴 아래, 가장 깊은 곳이다.\n\n돌아가려면 말해라. 문은 아직 열려 있다.'
      : '…여기가 문 너머다. 기록에는 「처음의 바다」라고 적혀 있지. 하늘과 땅이 갈라지기 전, 모든 것이 물이었던 곳.\n\n돌아가려면 말해라. 문은 라가 붙잡고 있다.', [
      { label: '탑으로 돌아간다', run: () => fastTravel('asdal/towertop') }, { label: '더 둘러본다', run: () => undefined },
    ]),
    kyogre: () => talk(undefined, '', f.has('tiamat')
      ? '깊은 물속에서 거대한 그림자가 잠들어 있다. 숨을 쉴 때마다 물결이 인다…'
      : '…쿠오오오오.\n\n물속에서 거대한 그림자가 떠올랐다! 처음의 바다, 그 심장이 눈을 떴다!', [
      { label: '맞선다', run: () => startEncounter({ kind: 'wild', species: 'kyogre', level: 70, item: 'blueorb', map: 'asdal/bd_bottom', id: 'kyogre', arena: index['asdal/bd_bottom']?.arena }, (_e, won, caught) => {
        if (!won) return;
        if (caught) setFlag('kyo:caught');
        if (f.has('tiamat')) { if (!caught) toast('가이오가는 다시 깊은 잠에 들었다…'); return; }
        void exitScene(['marduk_bt', 'lyra_bt'], [
          { say: { name: '', text: `바다의 울음이 잦아들었다. 차오르던 물이 천천히 가라앉는다.${caught ? '' : '\n\n거대한 그림자는 다시 깊은 물속으로 가라앉았다.'}\n\n하늘 거울이 저절로 빛났다. 거울 속에 잔잔해진 바다와… 떠오르는 해가 비친다.` } },
          { say: asStory(ctx.talk('giovanni', '마르두크', '…아침이다. 저 마을에는 오지 않던 아침.\n\n(마르두크는 오래도록 거울을 바라보았다.)')) },
          { say: asStory(ctx.talk('giovanni', '마르두크', '처음으로 돌아가면 아무도 잃지 않는다고 믿었다. 틀렸다.\n\n처음으로 돌아가면, 잃은 것을 기억하는 사람조차 남지 않는다. …기억하는 사람이 있어야 한다. 그 마을을. 그 저녁을.')) },
          { say: asStory(ctx.talk('lyra', '리라', '그럼 같이 기억해요. 할아버지는 기록하는 사람이고, 나는… 이야기하는 사람이니까.\n\n리라는 왕들 앞에서 옛이야기를 노래하던 하프래요. 이번 이야기는 내가 노래할게요.')) },
          { say: asStory(ctx.talk('giovanni', '마르두크', '…돌아가자. 기다리는 자들에게.')) },
          { say: { name: '', text: '거울의 빛이 모두를 감쌌다.\n\n…탑 꼭대기. 셋이 문을 나서자, 라와 에레시키갈이 함께 문에 손을 얹었다. 별과 눈이 나란히 빛나고, 문이 조용히 닫혔다.\n\n— 아스달 5장 「문 너머」 끝 —\n\n(이제 포켓몬이 레벨 제한 없이 자란다.)' } },
        ], 'tiamat', 'ch5').then(() => fastTravel('asdal/towertop'));
      }) },
      { label: '물러선다', run: () => undefined },
    ]),
    rayquaza: n => talk(n.gfx, '', '하늘의 용이 잠들어 있다. 거대한 몸이 기둥 꼭대기를 감고 있다.\n\n…곁에 서 있는 남자가 무언가를 중얼거리고 있다.'),
    hanui_sky: n => talk(n.gfx, '리라', '…왔구나. 난 아직 모르겠어. 이 사람이 맞는 건지.\n\n막고 싶으면 막아. 이번엔 안 말릴게.'),
    hanui_top: n => talk(n.gfx, '리라', '…괜찮아. 이번엔 내가 네 뒤에 있어. 끝까지.'),
    anu_top: n => talk(n.gfx, '아누', '…명령은 없었다. 우리는 스스로 여기 섰다.'),
    ishtar_top: n => talk(n.gfx, '이슈타르', '…흥, 또 너야? 거울 속 별이 이렇게 빛나는 건 처음 보네.\n\n내 별인데, 네 품에서.'),
    ra_top: n => talk(n.gfx, '라', '…'),
    fame: () => {
      const party = (ctx.meta.storage?.mons ?? []).slice(0, 6).map(m => m.nickname ?? koSpecies(m.species));
      if (!f.has('fame')) { setFlag('fame'); sfx('level'); }
      return { name: '', text: `아스달 리그 전당.\n\n${gwa(ctx.name)} 함께 정상에 오른 포켓몬: ${party.join(', ') || '없음'}\n\n이름이 전당의 석판에 새겨졌다. — 축하합니다! —` };
    },
    daycare: n => {
      const d = ctx.meta.asdal?.daycare;
      return talk(n.gfx, n.name, d?.egg ? '어머, 왔구나! 네가 맡긴 아이들을 돌보다 보니, 글쎄 알이 하나 있지 뭐니.\n\n어디서 왔는지는 나도 모르겠어. 이 일을 오십 년 했는데도 말이야. 가져가겠니?'
        : '키우미집에 어서 오렴. 포켓몬을 맡아 줄까? 네가 걷는 만큼 맡긴 아이들도 자란단다.', [{ label: '키우미집 이용하기', run: ctx.daycare }, { label: '그만두기', run: () => undefined }]);
    },
    ug_trader: n => talk(n.gfx, n.name, '구슬이라면 뭐든 받지. 기지를 꾸밀 인형이나 쿠션, 포켓몬에게 지니게 할 물건과 바꿔 주겠네.\n\n대장간에서 녹이겠다고? 그것도 자네 마음이지. …아깝긴 하지만.', [{ label: '바꾸기', run: ctx.trader }, { label: '그만두기', run: () => undefined }]),
    base_pc: () => talk(undefined, '', '비밀기지의 PC다. 기지를 꾸밀 수 있다.', [{ label: '꾸미기', run: ctx.baseEdit }, { label: '그만두기', run: () => undefined }]),
    contest_desk: n => talk(n.gfx, n.name, '해송 콘테스트 회장에 어서 오세요! 멋짐, 아름다움, 귀여움, 슬기로움, 강인함 — 다섯 부문이 있어요.\n\n포켓블럭으로 컨디션을 올려 두면 첫 심사에서 유리하답니다.', [{ label: '콘테스트에 나간다', run: ctx.contest }, { label: '그만두기', run: () => undefined }]),
    blender: n => talk(n.gfx, n.name, '열매를 블렌더에 넣고 돌리면 포켓블럭이 돼요! 포켓몬에게 먹이면 콘테스트 컨디션이 올라가고, 사이도 좋아진답니다.', [{ label: '포켓블럭 만들기 · 먹이기', run: ctx.blender }, { label: '그만두기', run: () => undefined }]),
    habitat: n => talk(n.gfx, n.name, (() => { const r = roamersNow([...f], indexWeather(index)); return r.length ? `오늘의 목격담이에요. ${r.map(x => `${x.name}: ${index[x.map]?.name ?? '?'}`).join(', ')}. 한 시간마다 자리를 옮기니 서두르세요.\n\n` : ''; })() + '포켓몬은 사는 곳이 저마다 달라요. 풀숲, 물 위, 낚싯대 끝, 그리고 밤에만 나오는 녀석들도 있죠.\n\n아스달 도감에서 만나 본 포켓몬을 누르면 어디에 사는지 알 수 있게 해 두었어요.', [{ label: '아스달 도감 보기', run: ctx.dex }, { label: '고마워요', run: () => undefined }]),
    clerk_ball: (n, key) => talk('mart_employee', n.name, '어서 오세요. 모험에 필요한 물건이라면 여기 다 있어요.', [{ label: '물건 사기', run: ctx.shop }, ...(cargoLoad(meta) && MARTS[key] ? [{ label: '교역품 팔기', run: () => ctx.trade?.(MARTS[key]!, false) }] : []), { label: '괜찮아요', run: () => undefined }]),
    // Beaten on 3번 도로, the fisherman hands over his old rod (fishing in any water you face).
    r3_fisher: n => (f.has('rod')
      ? talk(n.gfx, n.name, '물가에 서서 A로 낚싯대를 드리워 보게. 물보라시티 앞 강에는 더 큰 녀석들이 있지.\n\n큰 놈을 낚으면 나한테 보여 주게. 내가 처음 보는 기록이면 값을 쳐 주지.', [
        { label: '최대어 기록 보여 주기', run: () => {
          const due = unpaid(ctx.meta);
          if (!due.length) { ctx.notice({ name: n.name, text: '…이건 전에 본 기록이군. 더 큰 놈을 낚아 오게. 손바닥만 한 건 안 쳐 줘.', gfx: n.gfx }); return; }
          const pay = due.length * RECORD_PRIZE;
          updateSlot(s => { addMoney(s.meta, pay); for (const [id] of due) s.meta.asdal!.fishRec![id].paid = true; });
          sfx('buy');
          const best = due.map(([id, r]) => `${koSpecies(id)} ${r.cm}cm`).slice(0, 5).join(', ');
          ctx.notice({ name: n.name, text: `호오! ${best}${due.length > 5 ? ' …' : ''}\n\n대단하군. 기록 ${due.length}개, ${won(pay)}을 주지.`, gfx: n.gfx });
        } },
        { label: '그만두기', run: () => undefined },
      ])
      : (setFlag('rod'), sfx('buy'), talk(n.gfx, n.name, '자네, 물을 대하는 자세가 좋더군. 고기 쫓은 값으로 이걸 받게.\n\n(낡은낚싯대를 받았다!)\n\n물가에서 물을 보고 A를 누르면 낚시를 할 수 있네. 물보라시티 앞 강에는 더 큰 녀석들이 있지.'))),
    nv_race: n => {
      const best = meta.asdal?.race ?? {};
      const pick = (id: CourseId) => {
        if (money(meta) < FEE) { ctx.notice({ name: n.name, text: `참가비 ${won(FEE)}이 필요하네.`, gfx: n.gfx }); return; }
        updateSlot(s => addMoney(s.meta, -FEE));
        ctx.race?.(id, (place, time) => {
          const prize = PRIZE[place] ?? 0;
          let record = false;
          updateSlot(s => {
            const r = ((s.meta.asdal ??= {}).race ??= {});
            if (!r[id] || time < r[id]!) { r[id] = Math.round(time * 100) / 100; record = true; }
            addMoney(s.meta, prize);
          });
          ctx.notice({ name: n.name, text: `${place + 1}위! ${prize ? `상금 ${won(prize)}을 받게.` : '아깝군. 박차는 아껴 두었다가 마지막에 쓰는 게 요령일세.'}${record ? `\n\n${COURSES.find(c => c.id === id)!.name} 새 기록이군. ${time.toFixed(2)}초!` : ''}`, gfx: n.gfx });
        });
      };
      return talk(n.gfx, n.name, `니네베 경주장에 온 걸 환영하네! 옛 왕들은 전차를 몰고 사자를 쫓았다지. 여기선 포켓몬 등에 올라 바람을 쫓는다네.\n\n참가비는 ${won(FEE)}, 1위 상금은 ${won(PRIZE[0]!)}. 코스마다 태워 줄 포켓몬이 다르니 골라 보게.`, [
        ...COURSES.map(c => ({ label: `${c.name}${best[c.id] ? ` (기록 ${best[c.id]!.toFixed(2)}초)` : ''}`, run: () => ctx.notice({ name: n.name, text: c.note, gfx: n.gfx, choices: [{ label: '출전한다', run: () => pick(c.id) }, { label: '다른 코스', run: () => undefined }] }) })),
        { label: '그만두기', run: () => undefined },
      ]);
    },
    r2_ranch: n => talk(n.gfx, n.name, `옛 키우미집 뒤 울타리 안은 이제 목장이네. 박스에서 쉬는 포켓몬들을 풀어놓으면 마음껏 뛰어놀지.\n\n오래 지낼수록 자네를 더 따르고, 가끔은 뭘 주워 오기도 해. 지금 ${atRanch(meta).length}마리가 놀고 있네.`, [
      { label: '포켓몬 맡기기·데려가기', run: () => ctx.ranch?.() },
      { label: '그만두기', run: () => undefined },
    ]),
    mc_market: n => talk(n.gfx, n.name, '어서 와요, 등대시티 장터예요! 오늘 아침 배에서 갓 내린 재료들이죠.\n\n빵에 속재료랑 열매를 끼워 먹으면 기운이 나요. 뭘 넣느냐에 따라 나는 기운도 달라지고요. 햄이랑 치즈는 같이 넣어야 제맛인데… 아, 이건 비밀이에요.', [
      { label: '재료 사기', run: () => ctx.sandwich?.(true) },
      ...(meta.asdal?.bag?.bread ? [{ label: '샌드위치 만들기', run: () => ctx.sandwich?.(false) }] : []),
      { label: '그만두기', run: () => undefined },
    ]),
    nv_man: n => {
      if (f.has('pail')) return talk(n.gfx, n.name, '정원의 흙은 어떤가? 서로 다른 열매를 나란히 심어 보게. 가끔은 둘이 섞여 처음 보는 열매가 맺히지.\n\n버치와 유루, 복슝과 복분… 짝을 찾는 건 자네 몫이야.');
      setFlag('pail');
      updateSlot(s => { const bag = bagOf(s.meta); bag.aspearberry = (bag.aspearberry ?? 0) + 2; });
      sfx('level');
      return talk(n.gfx, n.name, '니네베의 정원은 나무 위에 매달려 있어. 옛날 어느 왕비가 산을 그리워해서 만들었다는 이야기가 있지.\n\n자네도 한 뙈기 가꿔 보겠나? 아래쪽 정원의 흙 여섯 칸은 누구든 쓸 수 있네.\n\n(물뿌리개와 배리열매 2개를 받았다!)\n\n열매를 심고, 자랄 때마다 물을 주게. 비 오는 날은 하늘이 대신 주지.');
    },
    caravan: (n, key) => talk(n.gfx, n.name, `사막을 건너는 대상단일세. 짐은 하마돈과 폭타가 지고, 우리는 하루에 한 마을씩 옮겨 가지.\n\n이 마을 물건은 싸게 넘기겠네. 어디서 무엇을 비싸게 쳐 주는지는… 발품을 팔아 알아내게. 그게 장사의 반이야.`, [
      { label: '거래하기', run: () => ctx.trade?.(key, true) },
      { label: '그만두기', run: () => undefined },
    ]),
    rv_keeper: () => {
      const fl = flooded(), d = daysLeft();
      return talk('old_man', '강지기', `${fl ? '지금은 범람의 주일세. 강이 들판을 덮었지. 물 위로 다니면 마른 주에는 못 가는 섬에도 닿을 수 있네.' : '지금은 마른 주일세. 물이 빠진 들판에는 강이 남기고 간 것들이 드러나 있지.'}\n\n저 눈금 기둥을 보게. 옛사람들은 기둥에 물이 차오르는 높이로 한 해 농사를 점쳤다네.\n\n${d === 1 ? '내일이면' : `${d}일 뒤면`} ${fl ? '물이 빠지기 시작할 걸세.' : '강이 다시 넘칠 걸세.'}`);
    },
    st_altar: () => {
      const c = tonight();
      const q = (j: (w: string) => string) => `「${c.name}」${j(c.name).slice(c.name.length)}`;
      if (!isNight()) return talk(undefined, '', `점토판이 놓인 제단이다. 별 그림이 새겨져 있다.\n\n⟪밤하늘의 짐승을 이어라 별이 내려온다⟫\n\n…지금은 해가 떠 있어 별이 보이지 않는다.`);
      if (readTonight(ctx.meta)) return talk(undefined, '', `오늘 밤의 별자리 ${q(eun)} 이미 이어졌다.\n\n별은 다음 밤에 다시 자리를 바꾼다.`);
      const meteor = meteorNight();
      const descend = () => {
        updateSlot(s => { (s.meta.asdal ??= {}).starNight = nightKey(); });
        const [sp, level] = meteor && !f.has('jirachi') ? METEOR : c.mon;
        ctx.notice({ name: '', text: meteor && sp === METEOR[0] ? '별자리가 이어지자 하늘에서 별비가 쏟아진다.\n\n그 가운데 하나가 천천히 제단 위로 내려온다…!' : `별자리 ${q(iga)} 빛나며 하늘에서 무언가가 내려온다!`, then: () => startEncounter({ kind: 'wild', species: sp, level, map: 'asdal/st_4f', id: `stars:${sp}`, arena: index['asdal/st_4f']?.arena }, (_e, _won, caught) => {
          if (caught && sp === METEOR[0]) setFlag('jirachi');
        }) });
      };
      return talk(undefined, '', `점토판이 놓인 제단이다. 별 그림이 새겨져 있다.\n\n⟪밤하늘의 짐승을 이어라 별이 내려온다⟫${meteor ? '\n\n…오늘 밤은 별똥별이 유난히 많다.' : ''}`, [
        { label: '별을 잇는다', run: () => ctx.stars?.(descend) },
        { label: '그만두기', run: () => undefined },
      ]);
    },
    curator: () => talk('scientist_1', '박물관 관장', f.has('mirror1')
      ? '하늘 거울의 반쪽이 돌아왔군요…! 정말 고맙습니다.\n\n그런데 이상합니다. 돌아온 반쪽이 처음 들여왔을 때보다 따뜻해요. 마치 살아 있는 것처럼요.'
      : f.has('theft')
        ? '하늘 거울을… 도둑맞았습니다. 청동 목걸이를 건 자들이었어요. 북쪽 성문 너머, 별빛숲으로 달아났습니다.\n\n그자들은 거울을 「열쇠」라고 불렀어요. 무엇을 여는 열쇠인지는… 생각하고 싶지 않군요.'
        : '청동 박물관에 오신 것을 환영합니다. 가장 안쪽의 「하늘 거울」은 첨탑시티 탑 아래, 가장 오래된 지층에서 나온 청동거울입니다.\n\n뒷면의 문양이 탑의 단면도라는 설이 있지요. 반쪽만 남아 있는 것이 아쉽습니다.',
      [{ label: '전시실 보기', run: () => ctx.museum?.() }, { label: '그만두기', run: () => undefined }]),
    prof_dock: () => {
      const done = () => { setFlag('ch1'); updateSlot(s => { addMoney(s.meta, 5000); const bag = bagOf(s.meta); bag.greatball = (bag.greatball ?? 0) + 5; }); toast('시더 박사에게서 연구 지원금 5,000원과 슈퍼볼 5개를 받았다.'); };
      return talk('oak', '시더 박사', `${ctx.name}, 여기 있었구나.\n\n…저 배를 보거라. 기원단이 나머지 반쪽을 싣고 바다를 건너고 있다.\n\n이제 숨길 수 없겠지. 하늘 거울은 탑의 문을 여는 열쇠다. 두 쪽이 모이면, 탑 꼭대기의 문이 열린다.\n\n그 너머에 무엇이 있는지는 아무도 모른다. 아스달을 세운 이들조차 열었다가 다시 닫았지.\n\n…리라가 그자들 곁을 맴돈다는 소문도 들었다. 그 아이에게는 아무것도 말해 주지 않았다. 지키고 싶어서였는데, 그게 실수였나 보다.\n\n부탁한다. 그 아이를, 그리고 이 땅을.`,
        [{ label: '(고개를 끄덕인다)', run: () => { done(); ctx.notice({ name: '', text: '— 아스달 1장 「하늘 거울」 끝 —\n\n멀어지는 배 위에서, 거울 반쪽이 탑을 향해 희미하게 빛났다.\n\n우트나 관장이 부두에서 무언가를 기다리고 있다…' }); } }]);
    },
  };
  /** 공중정원 텃밭 (game/garden.ts): plant, water, pick. Rain in 니네베 waters every plot. */
  const berryName = (kind: string) => BERRIES.find(b => b.kind === kind)?.name ?? kind;
  const plotTalk = (id: string): Talk => {
    if (weatherOf(index['asdal/nineveh']?.weather, 'asdal/nineveh') === 'rain') updateSlot(s => { for (const p of Object.values(garden(s.meta))) water(p); });
    const p = garden(ctx.meta)[id];
    if (!p) {
      const seeds = BERRIES.filter(b => (ctx.meta.asdal?.bag?.[b.id] ?? 0) > 0);
      if (!seeds.length) return { name: '', text: '부드러운 흙이다. 열매를 심을 수 있을 것 같다.\n\n…심을 열매가 없다.' };
      return { name: '', text: '부드러운 흙이다. 어떤 열매를 심을까?', choices: [...seeds.slice(0, 8).map(b => ({ label: `${b.name} (${ctx.meta.asdal!.bag![b.id]}개)`, run: () => {
        updateSlot(s => { plant(s.meta, id, b.kind); });
        sfx('confirm');
        ctx.notice({ name: '', text: `${eul(b.name)} 심었다.\n\n단계마다 한 번씩 물을 주면 열매가 더 많이 열린다.` });
      } })), { label: '그만두기', run: () => undefined }] };
    }
    const st = stageOf(p), name = berryName(p.kind);
    if (st >= 4) {
      let got: ReturnType<typeof harvest> = null;
      updateSlot(s => { got = harvest(s.meta, id); });
      const r = got as ReturnType<typeof harvest>;
      sfx('buy');
      return { name: '', text: `${name} 나무에 열매가 열렸다!\n\n${eul(name)} ${r?.n ?? 0}개 땄다.${r?.extra ? `\n\n…어라? 낯선 열매가 하나 섞여 있다. ${eul(berryName(r.extra))} 얻었다!` : ''}` };
    }
    const dry = !(p.watered & (1 << st));
    const left = Math.ceil((4 * STAGE_MS - (Date.now() - p.at)) / 3600_000);
    const text = `${name} — ${STAGES[st]}. 열매가 열리기까지 약 ${left}시간.${dry ? '\n\n흙이 말라 있다.' : '\n\n흙이 촉촉하다.'}`;
    if (!dry) return { name: '', text };
    if (!f.has('pail')) return { name: '', text: `${text}\n\n물을 줄 도구가 없다. 정원사에게 물어보자.` };
    return { name: '', text, choices: [{ label: '물을 준다', run: () => { updateSlot(s => { const q = garden(s.meta)[id]; if (q) water(q); }); sfx('heal'); ctx.notice({ name: '', text: `물뿌리개로 ${name}에 물을 주었다.` }); } }, { label: '그만두기', run: () => undefined }] };
  };
  /** A Pokemon at the ranch: it reacts, grows fonder, and may hand over what it found. */
  const ranchTalk = (uid: string): Talk => {
    let res: ReturnType<typeof visit> = { gained: 0, gift: null };
    updateSlot(s => { res = visit(s.meta, uid); });
    const m = atRanch(ctx.meta).find(x => x.uid === uid);
    if (!m) return { name: '', text: '…' };
    const nm = m.nickname ?? koSpecies(m.species);
    const lines = [
      `${eun(nm)} 이쪽을 힐끔 보더니 다시 풀을 뜯는다.`,
      `${eun(nm)} 다가와서 냄새를 킁킁 맡는다.`,
      `${eun(nm)} 반갑다는 듯이 주위를 빙글빙글 돈다!`,
      `${eun(nm)} 달려와 몸을 비빈다. 무척 행복해 보인다!`,
    ];
    const r = res as ReturnType<typeof visit>;
    const gift = r.gift ? `\n\n${nm}에게서 무언가를 받았다! ${r.gift[0] === 'won' ? won(r.gift[1]) : `${itemName(r.gift[0])} ${r.gift[1]}개`}.` : '';
    if (r.gift) sfx('buy');
    return { name: '', text: lines[mood(m)]! + gift };
  };
  /** People who come and go by the day: the caravan where it stands, a bandit on a road when you carry goods. */
  const extraNpcs = (key: string): RegionNpc[] => {
    const out: RegionNpc[] = [];
    if (caravanTown().key === key && CAMP[key] && f.has('badge:rock')) {
      const [x, y] = CAMP[key]!;
      out.push({ id: 'caravan', x, y, gfx: 'man_4', name: '대상단 우두머리', text: '', face: 'down', story: true },
        { id: 'caravan_hippo', x: x + 1, y, gfx: 'mon:hippowdon', name: '', text: '하마돈이 짐을 잔뜩 지고 느긋하게 하품을 한다.' },
        { id: 'caravan_camel', x: x + 1, y: y + 1, gfx: 'mon:camerupt', name: '', text: '폭타의 혹 위에 향신료 자루가 묶여 있다. 등이 따뜻하다.' });
    }
    if (key === RANCH_MAP) atRanch(meta).forEach((m, i) => {
      const [x, y] = RANCH_SPOTS[i % RANCH_SPOTS.length]!;
      out.push({ id: `ranch:${m.uid}`, x, y, gfx: `mon:${m.species}`, name: '', text: '', wander: 2 });
    });
    const amb = AMBUSH[key];
    if (amb && banditHere(key, meta)) {
      const day = tradeDay(), team = BANDITS[day % BANDITS.length]!;
      out.push({ id: `bandit${day}`, x: amb[0], y: amb[1], gfx: 'man_5', name: '사막 도적', text: '…오늘은 운이 좋았군. 다음엔 짐을 두고 가게 될 거다.', face: amb[2],
        unless: `t:bandit${day}`, trainer: { title: '사막 도적', team, sprite: 'biker', intro: '거기, 짐이 무거워 보이는군. 반쯤 덜어 주지.', lose: '…쳇. 오늘은 모래바람이 네 편이군.', sight: 4, reward: 40, skill: 2 } });
    }
    return out;
  };
  const out: Record<string, Spot[]> = {};
  for (const [key, m] of Object.entries(index)) {
    const spots: Spot[] = [];
    const lit = sparkling(m.npcs.filter(x => x.dig).map(x => x.id), today());
    for (const n of [...m.npcs, ...extraNpcs(key)]) {
      if (n.when && !f.has(n.when)) continue;
      if (n.time && (n.time === 'night') !== isNight()) continue;
      if (n.unless && f.has(n.unless) && !sceneHold.has(n.id)) continue;
      const said = () => [...(n.later ?? [])].reverse().find(([fl]) => f.has(fl))?.[1] ?? n.text;
      const base: Spot = { id: n.id, kind: 'npc', x: n.x, y: n.y, gfx: n.gfx, wander: n.wander, face: n.face, talk: () => talk(n.gfx, n.name, said()) };
      // A Pokemon with no Emerald overworld sprite of its own (gfx 'mon:<species>'): drawn with its follower sprite.
      if (n.gfx?.startsWith('mon:')) Object.assign(base, { kind: 'mon', species: n.gfx.slice(4), gfx: undefined });
      if (n.glyph) {
        const g = n.glyph;
        base.talk = () => {
          if (f.has(`glyph:${g}`)) return talk(n.gfx, n.name, said());
          setFlag(`glyph:${g}`);
          sfx('level');
          const have = PIECES.filter((_, i) => i + 1 === g || f.has(`glyph:${i + 1}`)).length;
          return talk(n.gfx, n.name, `${n.text}\n\n(해독표 조각을 받았다! ${have}/${PIECES.length})\n옛 글자 가운데 「${[...PIECES[g - 1]].join(' ')}」를 읽을 수 있게 되었다.`);
        };
      }
      if (/^dr_b\d$/.test(n.id)) {
        // 바위의 왕의 무덤: the inscription says which boulder to push (남쪽 줄 동쪽 끝 = dr_b3), with 괴력 (물보라 배지).
        base.talk = () => {
          if (f.has('dr_open')) return { name: '', text: '커다란 바위다. 이제는 움직일 필요가 없다.' };
          if (!f.has('badge:water')) return { name: '', text: '커다란 바위다. 꿈쩍도 하지 않는다.\n\n(물보라 배지를 얻으면 괴력을 쓸 수 있다.)' };
          if (n.id !== 'dr_b3') { sfx('weak'); return { name: '', text: '괴력으로 바위를 밀어 보았다…\n\n아무 일도 일어나지 않았다. 벽의 글자를 다시 읽어 보자.' }; }
          setFlag('dr_open');
          sfx('level');
          return { name: '', text: '괴력으로 바위를 밀었다!\n\n…쿠구궁. 안쪽 동굴 입구를 막던 바위벽이 무너져 내렸다!' };
        };
      } else if (/^rp_(ne|se|sw|nw)2?$/.test(n.id)) {
        const k = n.id.slice(3, 5);
        base.talk = () => {
          if (f.has('ruins_open')) return { name: '', text: '석상의 눈이 은은하게 빛나고 있다.' };
          if (PUZZLE[puzzle.step] === k) {
            puzzle.step++;
            if (puzzle.step === PUZZLE.length) { puzzle.step = 0; setFlag('ruins_open'); sfx('level'); return { name: '', text: '네 번째 석상의 눈이 빛났다!\n\n…쿠구구궁. 사원 쪽에서 돌문이 열리는 소리가 울렸다.' }; }
            sfx('confirm');
            return { name: '', text: `석상에 손을 대자, 돌로 된 눈이 희미하게 빛나기 시작했다. (${puzzle.step}/${PUZZLE.length})` };
          }
          const lit = puzzle.step;
          puzzle.step = 0;
          sfx('weak');
          return { name: '', text: lit ? '석상에 손을 대자… 빛나던 석상들의 눈이 모두 꺼졌다.\n\n순서가 틀린 것 같다. 석판을 다시 읽어 보자.' : '오래된 석상이다. 손을 대도 아무 일도 일어나지 않는다.\n\n어딘가에 순서가 적혀 있을지도 모른다.' };
        };
      } else if (n.dig) {
        if (!lit.has(n.id) || dugToday(meta, n.id)) continue;
        base.talk = () => talk(undefined, '', '벽 속에서 무언가가 반짝인다…', [
          { label: '파 본다', run: () => ctx.dig(n.id, !meta.asdal?.dig?.count) }, { label: '그만둔다', run: () => undefined }]);
      } else if (n.ore) {
        const kinds = n.ore as Ore[];
        base.talk = () => {
          if (!f.has('pickaxe')) return { name: '', text: '광석이 박힌 바위다. 반짝이는 줄무늬가 보인다.\n\n곡괭이가 있으면 캘 수 있을 것 같다. (청동시티 대장간)' };
          let got: ReturnType<typeof mine> = null;
          updateSlot(s => { got = mine(s.meta, n.id, kinds); });
          if (!got) return { name: '', text: '오늘은 더 캘 만한 광석이 없다.\n\n내일 다시 와 보자.' };
          sfx('hit');
          return { name: '', text: `곡괭이로 바위를 내리쳤다!\n\n${(got as { ore: Ore; n: number }[]).map(g => `${ORES[g.ore].name} ${g.n}개`).join(', ')}를 캤다.` };
        };
      } else if (n.id.startsWith('ranch:')) {
        base.talk = () => ranchTalk(n.id.slice(6));
      } else if (/^gd_\d$/.test(n.id)) {
        base.gfx = plotGfx(garden(meta)[n.id]);
        base.talk = () => plotTalk(n.id);
      } else if (n.berry) {
        const b = BERRIES.find(x => x.kind === n.berry)!;
        const day = today();
        const picked = ctx.meta.asdal?.berryDay?.[n.id] === day;
        base.gfx = picked ? `berry_${n.berry}_bare` : `berry_${n.berry}`;
        base.talk = () => {
          if (picked) return { name: '', text: `${b.name} 나무다. 열매는 다 땄다.\n\n내일이면 다시 열릴 것 같다.` };
          const k = 2 + ([...n.id].reduce((h, c) => h + c.charCodeAt(0), day) % 3);
          updateSlot(s => { const a = (s.meta.asdal ??= {}); (a.berryDay ??= {})[n.id] = day; const bag = bagOf(s.meta); bag[b.id] = (bag[b.id] ?? 0) + k; });
          sfx('buy');
          return { name: '', text: `${b.name} 나무에 열매가 주렁주렁 열려 있다!\n\n${eul(b.name)} ${k}개 땄다.` };
        };
      } else if (n.obstacle) {
        const ob = n.obstacle;
        const what = ob.kind === 'rock' ? '금이 간 바위' : '커다란 바위';
        base.talk = () => f.has(ob.need)
          ? talk(undefined, '', `${what}다. 포켓몬의 ${eul(ob.move)} 쓸 수 있을 것 같다.`, [
            { label: `${eul(ob.move)} 쓴다`, run: () => { const lead = (ctx.meta.storage?.mons ?? []).find(m => m.hp > 0); if (lead) fieldMoveCutin(lead.species); setFlag(`cleared:${n.id}`); sfx('hit'); ctx.notice({ name: '', text: ob.kind === 'rock' ? '포켓몬이 바위를 깨뜨렸다!' : '포켓몬이 바위를 밀어냈다!' }); } },
            { label: '그만둔다', run: () => undefined }])
          : { name: '', text: ob.kind === 'rock'
            ? `${what}다. 단단한 포켓몬이라면 깨뜨릴 수 있을 것 같은데…\n\n(고인돌 배지를 얻으면 바위깨기를 쓸 수 있다.)`
            : `${what}다. 꿈쩍도 하지 않는다.\n\n(물보라 배지를 얻으면 괴력을 쓸 수 있다.)` };
      } else if (n.item) {
        const it = n.item;
        if (f.has(`item:${n.id}`)) continue;
        base.talk = () => {
          const what = it.id === 'won' ? won(it.n) : `${itemName(it.id)}${it.n > 1 ? ` ${it.n}개` : ''}`;
          updateSlot(s => { if (it.id === 'won') addMoney(s.meta, it.n); else { const bag = bagOf(s.meta); bag[it.id] = (bag[it.id] ?? 0) + it.n; } });
          setFlag(`item:${n.id}`);
          sfx('buy');
          return { name: '', text: `${eul(what)} 손에 넣었다!${n.text ? `\n\n${n.text}` : ''}` };
        };
      } else if (n.trainer) {
        const beaten = f.has(`t:${n.id}`);
        if (!beaten) {
          const go = () => battle(n, ctx, m.arena, weatherOf(m.weather, key));
          // Like the games: the trainer says their line on the field, and the battle starts when the box closes.
          const intro = (): Talk => { const t0 = talk(n.gfx, n.name, n.trainer!.intro || '눈이 마주쳤군. 승부다!'); const own = STORY_PORTRAIT[n.id]; return { ...t0, ...(own ? { portrait: own, gfx: undefined } : {}), then: go }; };
          base.sight = n.trainer.sight || undefined;
          base.onSight = () => ctx.notice(intro());
          base.talk = intro;
          if (n.trainer.boss) base.label = n.trainer.title.includes('관장') ? '관장' : undefined;
        }
        else if (special[n.id]) base.talk = () => special[n.id](n, key);
      } else if (n.story && special[n.id]) base.talk = () => special[n.id](n, key);
      else if (special[n.id]) base.talk = () => special[n.id](n, key);
      if (n.id === 'aide') base.label = '퀴즈';
      // The hint over it when faced (Town hintAhead): "?" for things to check, not the A bubble meant for people.
      if (n.item || n.berry || n.ore || n.dig || n.obstacle || n.fixture || /^(gd_\d|rp_|dr_b\d|regi)/.test(n.id)) base.hint = 'check';
      const own = STORY_PORTRAIT[n.id];
      if (own) { const t0 = base.talk; base.talk = () => ({ ...t0(), portrait: own, gfx: undefined }); }
      spots.push(base);
    }
    m.signs.forEach((g, i) => spots.push({ id: `sign${i}`, kind: 'sign', x: g.x, y: g.y, talk: () => ({ name: m.name, text: g.text }) }));
    out[key] = spots;
  }
  // No partner yet: the village children stop you at the edge of the grass.
  if (!story.starter && out['asdal/solmoe']) {
    const stop = '잠깐! 포켓몬 없이 풀숲에 들어가면 위험해.\n\n시더 박사님 연구소에 먼저 들러 봐. 박사님이 너 찾으셨대.';
    out['asdal/solmoe'].push(
      { id: 'guard', kind: 'npc', x: 10, y: 1, gfx: 'boy_1', face: 'down', talk: () => talk('boy_1', '동네 아이', stop) },
      { id: 'guard2', kind: 'npc', x: 11, y: 1, gfx: 'twin', face: 'down', talk: () => talk('twin', '동네 아이', stop) },
    );
  }
  return out;
}
