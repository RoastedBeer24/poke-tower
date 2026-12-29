// 타워 대장간: the smith's trade, a TP side job. Ores from the mine's veins (곡괭이, game/mine.ts), digging or the smith's stock, a three-step
// forging minigame (heat, hammer, quench) whose score sets the grade, goods sold for TP or delivered to daily orders.
// Prices are a tenth of the old story-money ones. State: meta.works.forge.
// Every smith level gives one skill point for the skill tree (SKILLS: craft / ore / trade branches), reset for TP.
import { NEW_FARM } from './farm/flag';
import { bestStep } from './farm/notes';
import { SMITHY } from './farm/farm';
import { addBalls } from './catch';
import type { Meta } from './types';
import { addTp, today } from './tp';
import { noteStat, noteUse } from './stats';
import { levelOf } from './forgeLevel';
import { gainXp, ranksOf, PROF_TITLES, type Ranks } from './skills';
import { itemName } from './items';
import { DECOR, homeOf, giveItem, FORGED, heldItem, farmTeam, spendItem, bagOf, haveGood, takeGood, sprinklersOwned, tick, MAX_SPRINKLERS, type HomeSave } from './home';
import { UNITS, addUnit, unitN } from './autoFarm';
import { JOB, jobN } from './farmPets';
import { tackleOf, type GearId } from './games/fishing';

export type Ore = 'iron' | 'copper' | 'coal' | 'gold' | 'silver' | 'gem' | 'magma' | 'moon' | 'bar_iron' | 'bar_copper' | 'bar_silver' | 'bar_gold' | 'geode';
/** Silver and gems come only from digging in the 지하 발굴장 (game/dig.ts). */
export const ORES: Record<Ore, { name: string; price?: number }> = {
  iron: { name: '철광석', price: 25 }, copper: { name: '구리광석', price: 30 }, coal: { name: '석탄', price: 10 }, gold: { name: '금광석' },
  silver: { name: '은광석' }, gem: { name: '보석 원석' },
  // 2026-12: the deep rooms' veins now and then (mine.ts pickOre); pictures by tools/minecraft_pl.py (PixelLab)
  magma: { name: '화산석' }, moon: { name: '월장석' },
  // 주괴 (개선안 15): smelted at the private smithy's 제련로 (SMELT) or beaten by hand (the `bar_*` recipes); pictures PixelLab
  bar_iron: { name: '철 주괴' }, bar_copper: { name: '구리 주괴' }, bar_silver: { name: '은 주괴' }, bar_gold: { name: '금 주괴' },
  // 원석 (game/appraise.ts): from veins and walls now and then, cracked open at the smithy's 「원석 감정」 (kept last: the board's ore pool)
  geode: { name: '원석' },
};
/** The metals that become bars, and each one's bar. */
export type Metal = 'iron' | 'copper' | 'silver' | 'gold';
export const METALS: Metal[] = ['iron', 'copper', 'silver', 'gold'];
export const BAR_OF: Record<Metal, Ore> = { iron: 'bar_iron', copper: 'bar_copper', silver: 'bar_silver', gold: 'bar_gold' };
export const isBar = (o: string) => o.startsWith('bar_');
/** Pieces from this recipe level up ask for bars instead of raw metal (owner's call: the high-grade ones). */
export const INGOT_LEVEL = 5;
/** Outdoor balls a forging makes, by grade (보통 / 좋음 / 훌륭함 / 명품). */
const SPECIAL_MADE = [2, 3, 4, 5];
export const BALL_MADE: Record<import('./catch').BallId, number[]> = { poke: [3, 4, 5, 7], great: [2, 3, 4, 5], ultra: [1, 2, 3, 4],
  quick: SPECIAL_MADE, timer: SPECIAL_MADE, dusk: SPECIAL_MADE, net: SPECIAL_MADE, dive: SPECIAL_MADE, heavy: SPECIAL_MADE, moon: SPECIAL_MADE };
/** Raw metal per bar (and one coal to smelt it). */
export const ORE_PER_BAR = 2;
/** A high-grade recipe's needs: each metal as bars (half, rounded up), coal halved (the smelting already burnt some). */
export function ingotNeeds(needs: Partial<Record<Ore, number>>): Partial<Record<Ore, number>> {
  const out: Partial<Record<Ore, number>> = {};
  for (const [o, n] of Object.entries(needs) as [Ore, number][]) {
    if ((METALS as string[]).includes(o)) out[BAR_OF[o as Metal]] = (out[BAR_OF[o as Metal]] ?? 0) + Math.ceil(n / ORE_PER_BAR);
    else if (o === 'coal') out.coal = Math.max(1, Math.ceil(n / 2));
    else out[o] = n;
  }
  return out;
}

export interface Recipe {
  id: string; name: string; desc: string; needs: Partial<Record<Ore, number>>;
  price: number; level: number;
  heat: [number, number];   // the temperature band to hold (0-100)
  strikes: number;           // hammer blows
  key?: boolean;             // a tool for you, made once (not sold)
  spr?: boolean;             // a sprinkler for 마이 하우스 (the bag, else the shed)
  gear?: GearId;             // a fishing tackle (meta.tackle.gear), made once
  held?: string;             // a held item for your box Pokémon (goes to the item bag; better work, more of them)
  decor?: string;            // a piece of furniture for 마이 하우스 (game/home.ts DECOR; goes to the house's furniture)
  tool?: ToolId; tier?: number; // a tool upgrade (TOOLS), made only from the 도구 tab
  icon?: string;             // the picture in public/forge/goods (default: the recipe id)
  ball?: import('./catch').BallId; // 야외용 볼 (game/catch.ts): a few by grade (BALL_MADE), into meta.catchBalls
  unit?: import('./autoFarm').UnitId; // 자동 설비 (game/autoFarm.ts): fitted to the farm's line at once
  bar?: Ore;                 // 주괴 두드리기: heat + forging only, the bar goes into the ore store (명품 = two)
  master?: string;           // 걸작 (game/masterpiece.ts): its forging run (no liquid, never through finishCraft)
}
const BASE_RECIPES: Recipe[] = [
  { id: 'nails', name: '쇠못 묶음', desc: '집 짓는 데 쓰는 못. 대장일의 첫걸음.', needs: { iron: 1, coal: 1 }, price: 60, level: 0, heat: [55, 75], strikes: 5 },
  { id: 'bell', name: '청동 방울', desc: '광장 축제 때 흔드는 방울. 맑은 소리가 나야 제값을 받는다.', needs: { copper: 2, coal: 1 }, price: 150, level: 0, heat: [45, 65], strikes: 6 },
  { id: 'sickle', name: '쇠 낫', desc: '농사꾼의 낫. 날이 고르게 서야 한다.', needs: { iron: 2, coal: 1 }, price: 220, level: 1, heat: [60, 80], strikes: 7 },
  { id: 'mirror', name: '청동 거울', desc: '타워 로비에 걸린 오래된 거울을 본뜬다. 뒷면 무늬까지 새겨야 한다.', needs: { copper: 3, coal: 2 }, price: 450, level: 2, heat: [50, 68], strikes: 9 },
  { id: 'silverbell', name: '은방울', desc: '발굴장에서 캔 은으로 만든 방울. 소리가 오래 남는다.', needs: { silver: 2, coal: 1 }, price: 320, level: 1, heat: [48, 66], strikes: 7 },
  { id: 'hairpin', name: '보석 비녀', desc: '은 비녀에 보석을 박는다. 손이 떨리면 보석이 깨진다.', needs: { silver: 1, gem: 1, coal: 1 }, price: 650, level: 2, heat: [44, 60], strikes: 9 },
  { id: 'jewel', name: '금 장신구', desc: '금과 구리를 엮은 장신구. 가장 섬세한 일이다.', needs: { gold: 1, copper: 1, coal: 1 }, price: 800, level: 3, heat: [40, 58], strikes: 10 },
  // 2026-12: more goods, spread over the smith levels (the higher ones need the enlarged private smithy).
  { id: 'coppercoin', name: '구리 동전', desc: '광장 축제 때 나눠 줄 기념 동전. 테두리를 고르게 눌러야 한다.', needs: { copper: 1, coal: 1 }, price: 90, level: 0, heat: [48, 66], strikes: 5 },
  { id: 'bottlecap', name: '은 병뚜껑', desc: '은을 얇게 펴 누른 병뚜껑. 모으는 사람이 많다.', needs: { silver: 1, coal: 1 }, price: 280, level: 1, heat: [46, 64], strikes: 6 },
  { id: 'lock', name: '쇠 자물쇠', desc: '창고 문에 거는 튼튼한 자물쇠. 걸쇠가 꼭 맞아야 한다.', needs: { iron: 2, copper: 1, coal: 1 }, price: 300, level: 2, heat: [56, 74], strikes: 8 },
  { id: 'target', name: '구리 과녁', desc: '배틀 연습장에 거는 둥근 과녁.', needs: { copper: 3, iron: 1, coal: 1 }, price: 380, level: 2, heat: [50, 68], strikes: 8 },
  { id: 'kettle', name: '쇠 주전자', desc: '카페에서 쓰는 무쇠 주전자. 주둥이를 매끈하게 뽑아야 한다.', needs: { iron: 3, coal: 2 }, price: 420, level: 3, heat: [58, 76], strikes: 9 },
  { id: 'silvercoin', name: '은화', desc: '배틀 시설 기념 은화. 무늬가 또렷해야 값이 나간다.', needs: { silver: 2, coal: 1 }, price: 520, level: 3, heat: [46, 62], strikes: 8 },
  { id: 'vase', name: '청동 항아리', desc: '도감 연구소 로비에 둘 커다란 항아리.', needs: { copper: 4, coal: 2 }, price: 600, level: 4, heat: [50, 66], strikes: 10 },
  { id: 'sword', name: '강철 검', desc: '장식용이지만 날은 진짜다. 오래 두드려야 한다.', needs: { iron: 4, coal: 3 }, price: 900, level: 5, heat: [62, 80], strikes: 12 },
  { id: 'goldcoin', name: '금화', desc: '게임코너 우수 고객에게 주는 금화.', needs: { gold: 1, coal: 1 }, price: 700, level: 6, heat: [42, 56], strikes: 9 },
  { id: 'shield', name: '강철 방패', desc: '징을 박은 둥근 방패. 배틀타워 장식으로 인기다.', needs: { iron: 5, copper: 1, coal: 2 }, price: 1000, level: 6, heat: [60, 78], strikes: 12 },
  { id: 'statue', name: '청동 석상', desc: '보석 눈을 박은 작은 석상. 광장 분수대에 둘 것이다.', needs: { copper: 5, gem: 1, coal: 2 }, price: 1300, level: 7, heat: [48, 64], strikes: 13 },
  { id: 'goldcap', name: '금 병뚜껑', desc: '금을 눌러 만든 병뚜껑. 트레이너들이 탐내는 물건.', needs: { gold: 2, coal: 1 }, price: 1500, level: 9, heat: [40, 54], strikes: 11 },
  { id: 'crown', name: '금관', desc: '배틀 시설 우승 기념 금관. 금과 보석, 그리고 명장의 손이 있어야 한다.', needs: { gold: 2, gem: 2, silver: 1, coal: 2 }, price: 1800, level: 4, heat: [42, 56], strikes: 12 },
  // Held items (지닌 물건 단조): into the item bag, HELD_COUNT[grade] of them.
  { id: 'f_hardstone', name: '딱딱한돌', desc: '쇠를 품은 단단한 돌. 바위 기술의 위력이 오른다.', needs: { iron: 2, coal: 1 }, price: 0, level: 1, heat: [58, 76], strikes: 7, held: 'hardstone' },
  { id: 'f_magnet', name: '자석', desc: '쇠와 구리를 감아 만든 자석. 전기 기술의 위력이 오른다.', needs: { iron: 2, copper: 2, coal: 1 }, price: 0, level: 1, heat: [52, 70], strikes: 8, held: 'magnet' },
  { id: 'f_sharpbeak', name: '예리한부리', desc: '보석으로 끝을 세운 부리. 비행 기술의 위력이 오른다.', needs: { iron: 1, gem: 1, coal: 1 }, price: 0, level: 2, heat: [50, 66], strikes: 9, held: 'sharpbeak' },
  { id: 'f_metalcoat', name: '금속코트', desc: '은으로 두른 얇은 막. 강철 기술의 위력이 오른다.', needs: { iron: 3, silver: 1, coal: 1 }, price: 0, level: 2, heat: [54, 70], strikes: 9, held: 'metalcoat' },
  { id: 'f_dragonfang', name: '용의이빨', desc: '금과 보석으로 깎은 송곳니. 드래곤 기술의 위력이 오른다.', needs: { gem: 2, gold: 1, coal: 1 }, price: 0, level: 3, heat: [44, 58], strikes: 11, held: 'dragonfang' },
  ...([
    ['charcoal', '석탄을 오래 구워 굳힌 숯. 불꽃 기술의 위력이 오른다.', { coal: 4 }, 1, [60, 80], 6],
    ['ironball', '쇠를 통째로 두드려 만든 무거운 공. 지니면 느려지고 땅에 붙는다.', { iron: 4, coal: 1 }, 2, [62, 80], 8],
    ['silverpowder', '은을 곱게 갈아 낸 가루. 벌레 기술의 위력이 오른다.', { silver: 2, coal: 1 }, 2, [46, 62], 8],
    ['rockyhelmet', '쇠와 구리로 가시를 세운 투구. 접촉한 상대가 다친다.', { iron: 3, copper: 2, coal: 1 }, 3, [56, 72], 10],
    ['mysticwater', '은 그릇에 보석을 담아 굳힌 물방울. 물 기술의 위력이 오른다.', { gem: 1, silver: 1, coal: 1 }, 3, [44, 60], 10],
    ['widelens', '구리 테에 보석을 갈아 끼운 렌즈. 기술의 명중률이 오른다.', { gem: 1, copper: 2, coal: 1 }, 4, [46, 60], 11],
    ['scopelens', '보석 두 알을 겹친 렌즈. 급소에 맞히기 쉬워진다.', { gem: 2, copper: 1, coal: 1 }, 4, [44, 58], 11],
    ['kingsrock', '금에 보석을 박은 왕관 모양 돌. 상대를 풀죽게 할 때가 있다.', { gold: 1, gem: 1, coal: 1 }, 5, [42, 56], 12],
    ['choicespecs', '은테에 보석 알을 끼운 안경. 특수공격이 오르지만 한 기술만 쓸 수 있다.', { gem: 2, gold: 1, silver: 1, coal: 2 }, 6, [40, 54], 13],
    ['lifeorb', '금으로 감싼 보석 구슬. 기술의 위력이 오르지만 쓸 때마다 HP가 준다.', { gem: 3, gold: 2, coal: 2 }, 8, [38, 52], 14],
    ['heavydutyboots', '쇠 징을 박은 두꺼운 장화. 깔아 둔 함정의 피해를 받지 않는다.', { iron: 3, copper: 1, coal: 2 }, 5, [56, 72], 11],
    ['safetygoggles', '구리 테에 얇은 보석을 끼운 고글. 날씨와 가루 기술을 막는다.', { copper: 2, gem: 1, coal: 1 }, 4, [48, 62], 10],
    ['protectivepads', '쇠 비늘을 엮은 보호대. 접촉해도 상대 특성·도구의 효과를 받지 않는다.', { iron: 2, silver: 1, coal: 1 }, 4, [52, 68], 10],
    ['bindingband', '구리로 감은 조임 띠. 조이기 기술의 피해가 커진다.', { copper: 3, coal: 1 }, 3, [50, 66], 9],
    ['metalpowder', '은과 쇠를 곱게 간 가루. 메타몽의 방어가 오른다.', { iron: 1, silver: 1, coal: 1 }, 2, [50, 66], 8],
    ['twistedspoon', '은을 비틀어 만든 숟가락. 에스퍼 기술의 위력이 오른다.', { silver: 2, coal: 1 }, 2, [46, 62], 8],
    ['poisonbarb', '쇠끝에 은을 입힌 가시. 독 기술의 위력이 오른다.', { iron: 1, silver: 1, coal: 1 }, 2, [52, 68], 8],
    ['quickclaw', '보석을 박은 가벼운 손톱. 먼저 움직일 때가 있다.', { iron: 2, gem: 1, coal: 1 }, 3, [50, 66], 9],
    ['gripclaw', '갈고리처럼 휜 쇠 손톱. 조이기 기술이 오래간다.', { iron: 3, coal: 1 }, 3, [58, 76], 9],
    ['ejectbutton', '구리 스프링을 넣은 단추. 공격을 받으면 교체된다.', { copper: 2, iron: 1, coal: 1 }, 3, [50, 66], 9],
    ['blackglasses', '보석을 검게 그을려 끼운 안경. 악 기술의 위력이 오른다.', { gem: 1, iron: 1, copper: 1, coal: 1 }, 4, [48, 62], 10],
    ['zoomlens', '구리 통에 보석을 갈아 끼운 렌즈. 늦게 움직이면 명중률이 오른다.', { gem: 1, copper: 2, coal: 1 }, 4, [46, 60], 10],
    ['punchingglove', '쇠와 구리로 감싼 장갑. 펀치 기술이 세지고 접촉하지 않는다.', { iron: 2, copper: 2, coal: 1 }, 5, [54, 70], 11],
    ['razorclaw', '보석으로 날을 세운 손톱. 급소에 맞히기 쉬워진다.', { iron: 3, gem: 1, coal: 1 }, 5, [54, 70], 11],
    ['ironplate', '두드려 편 강철 판. 강철 기술의 위력이 오른다.', { iron: 5, coal: 2 }, 6, [60, 78], 12],
    ['stoneplate', '보석 가루를 굳혀 입힌 판. 바위 기술의 위력이 오른다.', { iron: 2, gem: 2, coal: 2 }, 6, [52, 68], 12],
    ['utilityumbrella', '쇠 살에 은을 입힌 우산. 비와 햇살의 영향을 받지 않는다.', { iron: 2, copper: 2, silver: 1, coal: 1 }, 6, [50, 66], 12],
    ['shellbell', '은방울에 보석 조개를 단 방울. 준 피해의 일부만큼 회복한다.', { silver: 2, gem: 1, coal: 1 }, 7, [44, 58], 12],
    ['protector', '쇠와 은을 겹친 단단한 보호대.', { iron: 4, silver: 2, coal: 2 }, 7, [56, 72], 13],
    ['loadeddice', '금과 구리로 무게를 맞춘 주사위. 여러 번 치는 기술이 많이 맞는다.', { gold: 1, copper: 1, coal: 1 }, 7, [42, 56], 12],
    ['metronome', '구리 추에 금을 단 메트로놈. 같은 기술을 이어 쓰면 세진다.', { copper: 3, gold: 1, coal: 1 }, 8, [44, 58], 13],
    // 2026-12: the deep rooms' 화산석 / 월장석
    ['heatrock', '화산석을 통째로 달궈 식힌 바위. 쾌청이 오래간다.', { magma: 2, coal: 1 }, 3, [64, 82], 9],
    ['lightclay', '월장석 가루를 구리 틀에 굳힌 점토. 벽 기술이 오래간다.', { moon: 1, copper: 2, coal: 1 }, 4, [46, 60], 10],
    ['flameorb', '화산석의 불씨를 보석에 가둔 구슬. 지니면 화상을 입는다.', { magma: 2, gem: 1, coal: 1 }, 5, [62, 80], 11],
    ['brightpowder', '월장석을 곱게 갈아 은과 섞은 가루. 상대의 명중률이 떨어진다.', { moon: 1, silver: 1, coal: 1 }, 5, [44, 58], 11],
    ['flameplate', '화산석을 녹여 쇠에 입힌 판. 불꽃 기술의 위력이 오른다.', { magma: 3, iron: 1, coal: 1 }, 6, [64, 82], 12],
    ['assaultvest', '쇠사슬을 은으로 엮은 조끼. 특수방어가 오르지만 공격 기술만 쓸 수 있다.', { iron: 4, silver: 2, coal: 2 }, 9, [54, 70], 14],
  ] as [string, string, Recipe['needs'], number, [number, number], number][]).map(([held, desc, needs, level, heat, strikes]): Recipe =>
    ({ id: 'f_' + held, name: itemName(held), desc, needs, price: 0, level, heat, strikes, held })),
  // Furniture for 마이 하우스 (the secret base decorations that look forged): into the house's furniture.
  ...([
    ['hard_chair', '쇠를 구부려 만든 딱딱한 의자.', { iron: 3, coal: 1 }, 2, [56, 74], 8],
    ['heavy_chair', '쇠판을 두드려 짠 묵직한 의자. 누가 앉아도 끄떡없다.', { iron: 4, coal: 2 }, 3, [58, 76], 9],
    ['camp_chair', '구리 다리를 접는 캠프 의자.', { copper: 3, iron: 1, coal: 1 }, 3, [50, 66], 9],
    ['small_desk', '쇠 테두리를 두른 작은 책상.', { iron: 3, copper: 1, coal: 2 }, 4, [54, 70], 10],
    ['solid_board', '쇠띠로 묶은 튼튼한 판자.', { iron: 2, coal: 1 }, 1, [58, 76], 7],
    ['brick_chair', '불에 구운 벽돌을 쇠로 엮은 의자.', { iron: 2, copper: 2, coal: 2 }, 5, [60, 78], 10],
    ['red_brick', '불에 구워 쇠띠를 두른 빨간 벽돌.', { copper: 2, coal: 2 }, 1, [62, 80], 6],
    ['yellow_brick', '불에 구워 쇠띠를 두른 노란 벽돌.', { copper: 2, coal: 2 }, 1, [62, 80], 6],
    ['blue_brick', '불에 구워 쇠띠를 두른 파란 벽돌.', { copper: 2, coal: 2 }, 2, [62, 80], 6],
    ['tv', '구리선을 감고 보석 화면을 끼운 TV.', { copper: 3, iron: 2, gem: 1, coal: 1 }, 6, [48, 64], 12],
    ['round_tv', '둥근 쇠 틀에 보석 화면을 끼운 TV.', { copper: 3, iron: 2, gem: 1, coal: 1 }, 7, [48, 64], 12],
    ['copper_lantern', '구리 갓 속에 불을 밝히는 등불.', { copper: 3, coal: 2 }, 2, [52, 68], 8],
    ['weathervane', '구리 수탉이 바람을 따라 도는 풍향계.', { copper: 4, iron: 1, coal: 1 }, 3, [52, 68], 9],
    ['cute_tv', '은으로 귀엽게 꾸민 작은 TV.', { copper: 2, silver: 2, gem: 1, coal: 1 }, 8, [46, 62], 12],
    ['g_scarecrow', '쇠 뼈대에 짚을 두른 허수아비. 농장에 세우면 날아드는 손님이 줄고 밤의 밭 서리꾼이 얼씬도 못 한다.', { iron: 4, copper: 1, coal: 2 }, 2, [54, 72], 8],
  ] as [string, string, Recipe['needs'], number, [number, number], number][]).map(([k, desc, needs, level, heat, strikes]): Recipe =>
    ({ id: 'd_' + k, name: DECOR['decor_' + k]?.name ?? k, desc, needs, price: 0, level, heat, strikes, decor: 'decor_' + k })),
  // 2026-12: copper for the farm and the pond
  { id: 'copperspr', name: '스프링클러 조립', desc: '구리 관을 구부려 연꽃몬 스프링클러를 하나 짠다. 마이 하우스 밭의 둘레 8칸에 물을 준다.', needs: { copper: 14, iron: 6, coal: 6 }, price: 0, level: 2, heat: [50, 66], strikes: 9, spr: true },
  // 2026-12: outdoor balls for catching the town's wild visitors (game/catch.ts)
  { id: 'ball_poke', name: '몬스터볼 만들기', desc: '구리 껍데기에 쇠 경첩을 단 야외용 몬스터볼. 잘 만들수록 한 번에 여러 개가 나온다.', needs: { copper: 3, iron: 2, coal: 1 }, price: 0, level: 1, heat: [52, 70], strikes: 6, ball: 'poke' },
  { id: 'ball_great', name: '슈퍼볼 만들기', desc: '은 주괴로 테를 두른 야외용 슈퍼볼. 몬스터볼보다 잘 잡힌다.', needs: { silver: 2, copper: 2, coal: 2 }, price: 0, level: 5, heat: [48, 64], strikes: 8, ball: 'great' },
  // 조건부 볼 (owner's pick, 2026-12): each works best in its own situation (catch.ts ballMult)
  { id: 'ball_net', name: '네트볼 만들기', desc: '구리 그물무늬를 두른 야외용 네트볼. 물 · 벌레 타입이 잘 잡힌다.', needs: { copper: 4, iron: 2, coal: 1 }, price: 0, level: 3, heat: [50, 68], strikes: 7, ball: 'net' },
  { id: 'ball_heavy', name: '헤비볼 만들기', desc: '쇠를 두껍게 두드린 야외용 헤비볼. 무거운 포켓몬일수록 잘 잡힌다.', needs: { iron: 6, coal: 2 }, price: 0, level: 3, heat: [50, 68], strikes: 8, ball: 'heavy' },
  { id: 'ball_timer', name: '타이머볼 만들기', desc: '쇠 톱니를 넣은 야외용 타이머볼. 여러 번 던질수록 잘 잡힌다.', needs: { iron: 3, copper: 3, coal: 1 }, price: 0, level: 3, heat: [50, 68], strikes: 7, ball: 'timer' },
  { id: 'ball_dusk', name: '다크볼 만들기', desc: '석탄 가루로 검게 그을린 야외용 다크볼. 밤이나 동굴 · 유적에서 잘 잡힌다.', needs: { iron: 3, coal: 4 }, price: 0, level: 4, heat: [48, 66], strikes: 7, ball: 'dusk' },
  { id: 'ball_dive', name: '다이브볼 만들기', desc: '은으로 이음매를 막은 야외용 다이브볼. 물가에서 잘 잡힌다.', needs: { copper: 3, silver: 1, coal: 1 }, price: 0, level: 4, heat: [48, 66], strikes: 8, ball: 'dive' },
  { id: 'ball_quick', name: '퀵볼 만들기', desc: '금 줄무늬를 새긴 야외용 퀵볼. 처음 던질 때 아주 잘 잡힌다.', needs: { copper: 3, gold: 1, coal: 1 }, price: 0, level: 5, heat: [46, 62], strikes: 8, ball: 'quick' },
  { id: 'ball_moon', name: '문볼 만들기', desc: '월장석을 박은 야외용 문볼. 달의돌로 진화하는 포켓몬이 잘 잡힌다.', needs: { silver: 2, moon: 1, coal: 1 }, price: 0, level: 6, heat: [44, 60], strikes: 9, ball: 'moon' },
  { id: 'ball_ultra', name: '하이퍼볼 만들기', desc: '금 주괴로 무늬를 새긴 야외용 하이퍼볼. 가장 잘 잡힌다.', needs: { gold: 2, silver: 2, coal: 2 }, price: 0, level: 7, heat: [42, 58], strikes: 10, ball: 'ultra' },
  { id: 'baitbox', name: '구리 미끼통', desc: '구리를 두드려 만든 미끼통. 낚시 도구로 달면 미끼가 덜 든다.', needs: { copper: 5, coal: 2 }, price: 0, level: 3, heat: [50, 66], strikes: 10, gear: 'baitbox' },
  // 농장 자동 설비 (owner's pick 11, 2026-12)
  { id: 'u_chest', name: '보관 상자', desc: '쇠로 테를 두른 커다란 상자. 마이 하우스 창고에 300개를 더 넣어 둘 수 있다.', needs: { iron: 12, copper: 4, coal: 8 }, price: 0, level: 3, heat: [56, 74], strikes: 9, unit: 'chest', icon: 'u_chest' },
  { id: 'u_feeder', name: '가공 연결관', desc: '창고와 가공기를 잇는 관. 고른 작물을 알아서 넣고 꺼낸다.', needs: { copper: 14, iron: 6, coal: 10 }, price: 0, level: 4, heat: [50, 66], strikes: 10, unit: 'feeder', icon: 'u_feeder' },
  { id: 'u_mister', name: '자동 분무기', desc: '버섯 재배장의 습도를 정한 값으로 맞춰 주는 분무기.', needs: { copper: 12, silver: 2, coal: 8 }, price: 0, level: 4, heat: [48, 64], strikes: 10, unit: 'mister', icon: 'u_mister' },
  { id: 'u_harvester', name: '자동 수확기', desc: '밭을 돌며 익은 작물을 거두는 기계. 세 대까지 둘 수 있다.', needs: { iron: 16, copper: 8, silver: 2, coal: 10 }, price: 0, level: 5, heat: [56, 72], strikes: 12, unit: 'harvester', icon: 'u_harvester' },
  { id: 'u_casker', name: '숙성 연결관', desc: '가공품을 숙성통에 채우고, 다 익으면 꺼내는 관.', needs: { copper: 12, silver: 4, gold: 2, coal: 10 }, price: 0, level: 6, heat: [46, 60], strikes: 12, unit: 'casker', icon: 'u_casker' },
];

/** Beating bars by hand (owner's call: the furnace is the slow way, the anvil the quick one): 2 ore + 1 coal -> a bar. */
const BAR_RECIPES: Recipe[] = METALS.map((m, i): Recipe => ({
  id: BAR_OF[m], name: `${ORES[BAR_OF[m]].name} 두드리기`, desc: `${ORES[m].name}을 녹여 붓고 두드려 주괴로 굳힌다. 명품이면 두 개가 나온다.`,
  needs: { [m]: ORE_PER_BAR, coal: 1 }, price: 0, level: [1, 1, 2, 2][i]!, heat: ([[60, 78], [52, 70], [48, 64], [42, 58]] as [number, number][])[i]!, strikes: 4, bar: BAR_OF[m],
}));
export const RECIPES: Recipe[] = [
  ...BASE_RECIPES.map(r => (r.level >= INGOT_LEVEL ? { ...r, needs: ingotNeeds(r.needs) } : r)),
  ...BAR_RECIPES,
];

// --- tools: the smith upgrades the player's own tools (owner's call, 2026-12). Each upgrade is a forging of its own
// (any grade does), paid in TP and ore. 곡괭이: the mine (veins and walls); 물뿌리개: 마이 하우스 (game/home.ts CANS). ---
export type ToolId = 'pickaxe' | 'can' | 'hoe' | 'reel';
/** The icon of each tool before any upgrade (the one the 노점 sells; the reel is the rod's own). */
export const TOOL_BASE_ICON: Record<ToolId, string> = { pickaxe: 't_pickaxe', can: 't_can', hoe: 't_hoe', reel: 't_reel' };
export interface ToolTier { name: string; needs: Recipe['needs']; tp: number; level: number; heat: [number, number]; strikes: number; icon: string; what: string }
export const TOOLS: Record<ToolId, { name: string; base: string; tiers: ToolTier[] }> = {
  pickaxe: { name: '곡괭이', base: '낡은 곡괭이', tiers: [
    { name: '강철 곡괭이', needs: { iron: 20, coal: 12 }, tp: 1000, level: 3, heat: [58, 76], strikes: 9, icon: 't_pickaxe2', what: '광맥의 맞는 구간이 넓어지고, 벽을 덜 무너뜨린다' },
    { name: '금 곡괭이', needs: { gold: 4, iron: 16, coal: 12 }, tp: 3000, level: 7, heat: [48, 64], strikes: 11, icon: 't_pickaxe3', what: '광맥이 끝날 때 광석을 하나 더 캔다' },
    { name: '명장의 곡괭이', needs: { gem: 2, gold: 6, silver: 4, coal: 16 }, tp: 6500, level: 12, heat: [42, 56], strikes: 13, icon: 't_pickaxe4', what: '광맥이 한 번 더 버티고, 벽을 훨씬 덜 무너뜨린다' },
  ] },
  can: { name: '물뿌리개', base: '물뿌리개', tiers: [
    { name: '코덕물뿌리개', needs: { copper: 16, coal: 8 }, tp: 2000, level: 2, heat: [50, 66], strikes: 8, icon: 't_can', what: '앞으로 3칸에 물 주기 · 심기 · 수확' },
    { name: '골덕물뿌리개', needs: { gold: 4, copper: 12, coal: 12 }, tp: 6000, level: 6, heat: [44, 60], strikes: 11, icon: 't_can2', what: '앞으로 5칸에 물 주기 · 심기 · 수확' },
  ] },
  // 괭이 (home.ts HOES): tills farmland in a line; its tier lives in the house (home.ts `hoe`). Icons: PixelLab (tools/home.py).
  hoe: { name: '괭이', base: '괭이', tiers: [
    { name: '구리괭이', needs: { copper: 16, coal: 8 }, tp: 1500, level: 2, heat: [52, 68], strikes: 8, icon: 't_hoe2', what: '앞으로 3칸을 한 번에 간다' },
    { name: '황금괭이', needs: { gold: 4, copper: 12, coal: 12 }, tp: 5000, level: 6, heat: [44, 60], strikes: 11, icon: 't_hoe3', what: '앞으로 5칸을 한 번에 간다' },
  ] },
  // 낚싯대 릴 (games/fishing.ts gearTune): read by the fishing bar
  reel: { name: '낚싯대 릴', base: '기본 릴', tiers: [
    { name: '강철 릴', needs: { iron: 16, copper: 8, coal: 8 }, tp: 1500, level: 3, heat: [56, 72], strikes: 9, icon: 't_reel', what: '초록 막대가 조금 커지고, 놓쳤을 때 게이지가 덜 준다' },
    { name: '금 릴', needs: { gold: 4, iron: 12, coal: 12 }, tp: 4000, level: 7, heat: [48, 64], strikes: 11, icon: 't_reel', what: '초록 막대가 더 커지고, 게이지가 더 버틴다' },
    { name: '명장의 릴', needs: { gem: 1, gold: 4, silver: 4, coal: 12 }, tp: 8000, level: 11, heat: [42, 56], strikes: 13, icon: 't_reel', what: '초록 막대가 더욱 커지고, 더 멀리 던진다' },
  ] },
};
export const TOOL_IDS = (Object.keys(TOOLS) as ToolId[]).filter(t => !NEW_FARM || (t !== 'hoe' && t !== 'can'));
/** The tier a tool is at (0 = the one you start with). The can's tier lives in the house (home.ts `can`). */
export function toolTier(meta: Meta, t: ToolId): number {
  if (t === 'can') return meta.home?.can ?? 0;
  if (t === 'hoe') return meta.home?.hoe ?? 0;
  return forgeOf(meta).tools?.[t] ?? 0;
}
/** The forging that makes tier `tier` (1-based) of a tool. */
export function toolRecipe(t: ToolId, tier: number): Recipe | null {
  const d = TOOLS[t].tiers[tier - 1];
  if (!d) return null;
  return { id: `t_${t}_${tier}`, name: d.name, desc: d.what, needs: d.level >= INGOT_LEVEL ? ingotNeeds(d.needs) : d.needs, price: 0, level: d.level, heat: d.heat, strikes: d.strikes, tool: t, tier, icon: d.icon };
}
/** The smithy's fee for a tool's tier (강철 타입 농장 포켓몬 take JOB.steelFee off each). */
export const toolFee = (meta: Meta, t: ToolId, tier: number) => Math.round((TOOLS[t].tiers[tier - 1]?.tp ?? 0) * (1 - (NEW_FARM ? 0.04 * bestStep(meta, 'craft') : JOB.steelFee * jobN(farmTeam(meta), 'Steel'))));
/** Why the next tier can't be made now, or null. */
export function toolBlock(meta: Meta, t: ToolId): string | null {
  const tier = toolTier(meta, t) + 1, r = toolRecipe(t, tier), f = forgeOf(meta);
  if (!r) return '가장 좋은 것이에요.';
  if (!homeSmithy(meta)) return '사설 대장간에서 해요.';
  if (t !== 'reel' && !(meta.works?.flags ?? []).includes(`tool:${t}`)) return `먼저 노점 거리에서 ${t === 'pickaxe' ? '곡괭이를' : t === 'hoe' ? '괭이를' : '물뿌리개를'} 사야 해요.`;
  if (t === 'reel' && !meta.tackle?.rod) return '먼저 낚시의 집에서 낚싯대를 사야 해요.';
  if (levelOf(f.xp) < r.level) return `대장장이 레벨 ${r.level + 1}부터 만들 수 있어요.`;
  if (!canMake(f, r)) return '광석이 모자라요.';
  if ((meta.tp ?? 0) < toolFee(meta, t, tier)) return 'TP가 모자라요.';
  return null;
}
/** Start the upgrade: the fee is paid now (the forging then can't be dodged); the ores go when it is done. */
export function startTool(meta: Meta, t: ToolId): Recipe | null {
  if (toolBlock(meta, t)) return null;
  const tier = toolTier(meta, t) + 1, r = toolRecipe(t, tier)!;
  addTp(meta, -toolFee(meta, t, tier), 'forge');
  startCraft(meta, r, undefined, 'home');
  return r;
}
function applyTool(meta: Meta, r: Recipe) {
  if (!r.tool || !r.tier) return;
  if (r.tool === 'can') {
    const h = homeOf(meta);
    h.can = Math.max(h.can, r.tier);
  } else if (r.tool === 'hoe') {
    const h = homeOf(meta);
    h.hoe = Math.max(h.hoe ?? 0, r.tier);
  } else {
    const f = forgeOf(meta);
    f.tools = { ...(f.tools ?? {}), [r.tool]: Math.max(f.tools?.[r.tool] ?? 0, r.tier) };
  }
}
/** Any recipe by id, tool upgrades included. */
export function findRecipe(id: string): Recipe | undefined {
  const m = /^t_(\w+)_(\d+)$/.exec(id);
  if (m && m[1]! in TOOLS) return toolRecipe(m[1] as ToolId, +m[2]!) ?? undefined;
  return RECIPES.find(r => r.id === id);
}

// --- the smithy itself: upgrades bought with TP (owner's call, 2026-12), each with a few steps ---
export type FacId = 'bellows' | 'anvil' | 'wheel' | 'trough' | 'shelf' | 'store' | 'furnace';
// Facilities cost some TP AND ore (owner's call, 2026-12: cheaper, TP + resources): `ores[step]`.
export type OreCost = Partial<Record<Ore, number>>;
const FAC_ORE: OreCost[] = [{ copper: 30, coal: 30 }, { iron: 45, copper: 30, coal: 45 }, { gold: 3, iron: 60, coal: 60 }];
export const FACILITIES: Record<FacId, { name: string; desc: string; prices: number[]; ores: OreCost[]; level: number[] }> = {
  bellows: { name: '가죽 풀무', desc: '바람이 세져 쇠가 빨리 달궈진다', prices: [1000, 3000, 7000], ores: FAC_ORE, level: [0, 4, 8] },
  anvil: { name: '큰 모루', desc: '모루가 열을 품어 쇠가 천천히 식는다', prices: [1500, 3500, 8000], ores: [{ iron: 36, coal: 24 }, { iron: 60, coal: 45 }, { iron: 75, silver: 4, coal: 60 }], level: [2, 5, 9] },
  wheel: { name: '물 숫돌', desc: '숫돌에 물이 흘러 날이 덜 달궈진다', prices: [1500, 3500, 8000], ores: FAC_ORE, level: [2, 5, 9] },
  trough: { name: '물통', desc: '큰 물통 → 기름 물통. 단계마다 품질 +2점, 담금질이 빨라진다. 3단계 기름 물통은 명품 기준도 2점 낮아진다', prices: [1000, 3000, 8000], ores: [{ copper: 36, coal: 18 }, { copper: 45, iron: 30, coal: 30 }, { copper: 60, silver: 4, coal: 45 }], level: [0, 6, 10] },
  shelf: { name: '진열대', desc: '판매대가 단계마다 4% 더 비싸게 사 준다', prices: [2000, 4000, 10000], ores: [{ copper: 30, iron: 15 }, { iron: 45, silver: 3 }, { silver: 6, gold: 3, iron: 45 }], level: [2, 6, 10] },
  furnace: { name: '제련로', desc: '광석 2개와 석탄 1개를 넣어 두면 시간이 지나 주괴가 된다. 단계마다 칸이 하나 늘고 빨라진다', prices: [1500, 4000, 9000], ores: [{ copper: 40, iron: 30, coal: 30 }, { iron: 60, copper: 40, coal: 50 }, { iron: 80, gold: 3, coal: 80 }], level: [1, 5, 8] },
  store: { name: '석탄 창고', desc: '석탄이 눅눅해지지 않아 아낄 때가 있다 (단계마다 10%)', prices: [2000, 5000], ores: [{ copper: 45, coal: 30 }, { iron: 60, coal: 60 }], level: [3, 8] },
};
/** Whether the smithy's ore holds `c`; take it; and a price in words ("1,000 TP · 구리광석 10개"). */
export const hasOres = (meta: Meta, c: OreCost = {}) => Object.entries(c).every(([o, n]) => (forgeOf(meta).ore[o as Ore] ?? 0) >= (n ?? 0));
export function takeOres(meta: Meta, c: OreCost = {}) { const f = forgeOf(meta); for (const [o, n] of Object.entries(c)) f.ore[o as Ore] = (f.ore[o as Ore] ?? 0) - (n ?? 0); }
export const costText = (tp: number, c: OreCost = {}) => [tp ? `${tp.toLocaleString()} TP` : '', ...Object.entries(c).map(([o, n]) => `${ORES[o as Ore].name} ${n}개`)].filter(Boolean).join(' · ');
export const FAC_IDS = Object.keys(FACILITIES) as FacId[];
export type Fac = Partial<Record<FacId, number>>;
export const facOf = (meta: Meta): Fac => forgeOf(meta).fac ?? {};
/** Why the next step of a facility can't be bought, or null. */
export function facBlock(meta: Meta, id: FacId): string | null {
  const lv = facOf(meta)[id] ?? 0, d = FACILITIES[id];
  if (lv >= d.prices.length) return '다 고쳤어요.';
  if (lv >= homeSmithy(meta)) return homeSmithy(meta) ? `${SMITHIES[lv]!.name}부터` : '사설 대장간부터';
  if (levelOf(forgeOf(meta).xp) < d.level[lv]!) return `대장장이 레벨 ${d.level[lv]! + 1}부터`;
  if ((meta.tp ?? 0) < d.prices[lv]!) return 'TP가 모자라요.';
  if (!hasOres(meta, d.ores[lv])) return '광석이 모자라요.';
  return null;
}
export function buyFac(meta: Meta, id: FacId): boolean {
  if (facBlock(meta, id)) return false;
  const f = forgeOf(meta), lv = f.fac?.[id] ?? 0;
  addTp(meta, -FACILITIES[id].prices[lv]!, 'forge');
  takeOres(meta, FACILITIES[id].ores[lv]);
  f.fac = { ...(f.fac ?? {}), [id]: lv + 1 };
  return true;
}

// --- where the work is done (owner's call, 2026-12): the plaza's 타워 대장간 makes only the basic pieces (recipe level up to
// TOWN_MAX_LEVEL, no tool upgrades) and has no upgrades; the 사설 대장간 at 마이 하우스 (bought, then enlarged: SMITHIES)
// makes the rest, and the smithy upgrades (FACILITIES) are fitted there, one step per smithy level, and only work there. ---
export type Place = 'town' | 'home';
export const TOWN_MAX_LEVEL = 2;
export const SMITHIES = [
  // The first one costs ore, not TP (owner's call, 2026-12).
  { name: '사설 대장간', desc: '마이 하우스에 내 대장간을 짓는다. 중급 물건과 도구 강화, 시설 1단계.', price: 0, ores: { copper: 50, iron: 50, coal: 50 } as Partial<Record<Ore, number>>, level: 2, maxLevel: 5 },
  { name: '대장간 증축', desc: '화덕과 작업대를 늘린다. 상급 물건, 시설 2단계.', price: 15000, ores: { iron: 120, copper: 90, silver: 8, coal: 120 } as Partial<Record<Ore, number>>, level: 5, maxLevel: 8 },
  { name: '명장의 대장간', desc: '무엇이든 만들 수 있는 대장간. 시설 3단계.', price: 40000, ores: { iron: 180, silver: 15, gold: 10, gem: 3, coal: 180 } as Partial<Record<Ore, number>>, level: 9, maxLevel: 99 },
];
export const homeSmithy = (meta: Meta): number => forgeOf(meta).home ?? 0;
/** The highest recipe level that can be made here. */
export const placeMaxLevel = (meta: Meta, place: Place) => (place === 'town' ? TOWN_MAX_LEVEL : homeSmithy(meta) ? SMITHIES[homeSmithy(meta) - 1]!.maxLevel : -1);
/** Why recipe r can't be made here (the place's limit), or null. Tools are upgraded only at home. */
export function placeBlock(meta: Meta, r: Recipe, place: Place): string | null {
  if (r.tool && place === 'town') return '도구 강화는 사설 대장간에서';
  if (r.spr && sprinklersOwned(homeOf(meta)) >= MAX_SPRINKLERS) return `스프링클러는 ${MAX_SPRINKLERS}개까지`;
  if (r.unit && unitN(homeOf(meta), r.unit) >= UNITS[r.unit].max) return '더 달 수 없음';
  if (r.level > placeMaxLevel(meta, place)) {
    if (place === 'town') return '사설 대장간에서';
    const k = SMITHIES.findIndex(d => d.maxLevel >= r.level);
    return `${SMITHIES[k]!.name}부터`;
  }
  return null;
}
/** Why the next smithy step can't be bought, or null. */
export function smithyBlock(meta: Meta): string | null {
  const k = homeSmithy(meta), d = SMITHIES[k];
  if (!d) return '다 지었어요.';
  if (levelOf(forgeOf(meta).xp) < d.level) return `대장장이 레벨 ${d.level + 1}부터`;
  if ((meta.tp ?? 0) < d.price) return 'TP가 모자라요.';
  if (d.ores && !Object.entries(d.ores).every(([o, n]) => (forgeOf(meta).ore[o as Ore] ?? 0) >= (n ?? 0))) return '광석이 모자라요.';
  return null;
}
/** What a smithy step costs, in words (TP and / or ore). */
export const smithyCost = (d: (typeof SMITHIES)[number]) => costText(d.price, d.ores);
export function buySmithy(meta: Meta): boolean {
  if (smithyBlock(meta)) return false;
  const f = forgeOf(meta), k = f.home ?? 0, d = SMITHIES[k]!;
  if (d.price) addTp(meta, -d.price, 'forge');
  for (const [o, n] of Object.entries(d.ores ?? {})) f.ore[o as Ore] = (f.ore[o as Ore] ?? 0) - (n ?? 0);
  f.home = k + 1;
  return true;
}
SMITHY.block = smithyBlock; SMITHY.buy = buySmithy; SMITHY.price = lv => SMITHIES[lv]?.price ?? 0;   // the new farm builds it (farm/farm.ts)
/** Old saves fitted the upgrades in the plaza's smithy: they get the private smithy those steps need, free. */
export function migrateForge(meta: Meta) {
  migrateForgeGoods(meta);
  const f = meta.works?.forge;
  if (!f || f.home !== undefined) return;
  const top = Math.max(0, ...Object.values(f.fac ?? {}).map(n => n ?? 0));
  f.home = Math.min(SMITHIES.length, top);
}

export const recipe = (id: string) => RECIPES.find(r => r.id === id)!;

// --- 제작품 = items (owner's call, 2026-12): made pieces live in the bag (가방, Tab) and the shed, 'forge:<recipe>:<grade>' ---
export const forgedId = (id: string, g: number) => `forge:${id}:${g}`;
FORGED.name = key => { const [id, g] = key.split(':'); const r = findRecipe(id!); return r ? `${r.name} (${GRADES[+g!] ?? ''})` : '제작품'; };
FORGED.icon = key => { const r = findRecipe(key.split(':')[0]!); return `${import.meta.env.BASE_URL}forge/goods/${r?.icon ?? r?.id ?? 'nail'}.png`; };
/** Every made piece held (bag + shed), by recipe and grade. */
export function madeGoods(meta: Meta): { id: string; g: number; n: number }[] {
  const h = homeOf(meta), keys = new Set<string>();
  for (const x of bagOf(h)) if (x?.id.startsWith('forge:')) keys.add(x.id.slice(6));
  for (const [k, n] of Object.entries(h.forged ?? {})) if (n > 0) keys.add(k);
  return [...keys].map(k => { const [id, g] = k.split(':'); return { id: id!, g: +g!, n: heldItem(h, `forge:${k}`) }; })
    .filter(x => x.n > 0 && findRecipe(x.id)).sort((a, b) => a.id.localeCompare(b.id) || a.g - b.g);
}
export const madeCount = (meta: Meta) => madeGoods(meta).reduce((a, x) => a + x.n, 0);
/** Take one piece of the recipe at grade >= min, the lowest such grade first; returns its grade (-1 = none). */
export function takeMade(meta: Meta, id: string, min: number): number {
  const h = homeOf(meta);
  for (let g = min; g < GRADES.length; g++) if (heldItem(h, forgedId(id, g)) > 0 && spendItem(h, forgedId(id, g), 1)) return g;
  return -1;
}
/** Old saves kept made pieces in forge.goods: they go to the shed (runs on every load, idempotent). */
export function migrateForgeGoods(meta: Meta) {
  const f = meta.works?.forge;
  if (!f?.goods?.length) return;
  const h: HomeSave = homeOf(meta);
  for (const x of f.goods) if (findRecipe(x.id)) { const k = `${x.id}:${Math.max(0, Math.min(GRADES.length - 1, x.g | 0))}`; (h.forged ??= {})[k] = (h.forged[k] ?? 0) + 1; }
  f.goods = [];
}
/** How many held items one forging gives, by grade. */
export const HELD_COUNT = [1, 1, 2, 3];

/** Smith level from experience: what you may make, and one skill point per level. */
export { levelOf, nextLevelAt } from './forgeLevel'; // (own file: achievements.ts reads it without loading the recipes)
export const LEVEL_NAME = PROF_TITLES.smith;

// The smithy's skills live in game/skills.ts (tree 'smith'); `Ranks` = what was learnt there.
const rank = (sk: Ranks, id: string) => sk[id] ?? 0;
/** The smith's ranks (game/skills.ts). */
export const smithSkills = (meta: Meta): Ranks => ranksOf(meta, 'smith');
/** The minigame's knobs after skills. */
export function tuning(sk: Ranks, fac: Fac = {}) {
  return {
    heatPad: 3 * rank(sk, 'bellows'), heatUp: (rank(sk, 'blaze') ? 1.25 : 1) * (1 + 0.12 * (fac.bellows ?? 0)),
    anvilCool: (1 - 0.15 * rank(sk, 'keepheat')) * (1 - 0.1 * (fac.anvil ?? 0)),
    hammerSpeed: 1 - 0.15 * rank(sk, 'steady'), hitTol: 0.18 + 0.06 * rank(sk, 'eye'),
    quenchPad: 0, airCool: 1, /* the quench is one press now (owner's call): its skill / facility raise the quality */ grindPad: 0.03 * rank(sk, 'whet'),
    edgeHeat: 1 - 0.15 * (fac.wheel ?? 0),
    masterAt: 85 - 4 * rank(sk, 'master') - ((fac.trough ?? 0) >= 3 ? 2 : 0),
    /** seconds the quench takes (the trough's steps shorten it) */
    soak: SOAK_BY_TROUGH[Math.min(SOAK_BY_TROUGH.length - 1, fac.trough ?? 0)]!,
    /** added to the score before grading: 장인의 혼 5, 단단한 담금질 3 a rank, the 큰 물통 2 a step (private smithy) */
    qBonus: (rank(sk, 'artisan') ? 5 : 0) + 3 * rank(sk, 'quench') + 2 * (fac.trough ?? 0),
  };
}
const SOAK_BY_TROUGH = [1.2, 0.8, 0.5, 0.2];
/** The minigame's knobs for this save: skills, and the smithy's upgrades when working in the private smithy; with
 *  `liquid`, the chosen 담금질액 too (a piece that is quenched; never a repair). */
export function smithTuning(meta: Meta, place: Place = 'home', liquid = false) {
  const t = tuning(smithSkills(meta), place === 'home' ? facOf(meta) : {});
  const l = liquid ? liquidOn(meta) : null;
  if (l) { t.qBonus += LIQUIDS[l].q ?? 0; t.masterAt -= LIQUIDS[l].master ?? 0; }
  return t;
}

// --- 담금질액 (owner's call, 2026-12): one used per piece that is quenched, chosen before making ---
export type LiquidId = 'salt' | 'oil' | 'herbal';
export const LIQUIDS: Record<LiquidId, { name: string; desc: string; q?: number; master?: number; price?: number; basil?: number }> = {
  salt: { name: '소금물', desc: '품질 +3점', q: 3, price: 50 },
  oil: { name: '올리브 기름', desc: '명품 기준 4점 낮아짐', master: 4, price: 150 },
  herbal: { name: '허브 담금질액', desc: '품질 +5점 · 마이 하우스의 바질 3개로 만든다', q: 5, basil: 3 },
};
export const LIQUID_IDS = Object.keys(LIQUIDS) as LiquidId[];
export const liquidCount = (meta: Meta, l: LiquidId) => forgeOf(meta).liquid?.[l] ?? 0;
/** The liquid that the next piece will use (the chosen one, while there is any left). */
export const liquidOn = (meta: Meta): LiquidId | null => { const l = forgeOf(meta).useLiquid; return l && l in LIQUIDS && liquidCount(meta, l) > 0 ? l : null; };
export function chooseLiquid(meta: Meta, l: LiquidId | null) { const f = forgeOf(meta); if (l) f.useLiquid = l; else delete f.useLiquid; }
export function buyLiquid(meta: Meta, l: LiquidId, n: number): boolean {
  const price = LIQUIDS[l].price;
  if (!price || (meta.tp ?? 0) < price * n) return false;
  addTp(meta, -price * n, 'forge');
  const f = forgeOf(meta); (f.liquid ??= {})[l] = (f.liquid[l] ?? 0) + n;
  return true;
}
/** 허브 담금질액 from home-grown basil (the shed's and the bag's). */
export function brewHerbal(meta: Meta, n = 1): boolean {
  const need = LIQUIDS.herbal.basil! * n, h = homeOf(meta);
  if (haveGood(h, 'basil') < need) return false;
  takeGood(h, 'basil', need);
  const f = forgeOf(meta); (f.liquid ??= {}).herbal = (f.liquid.herbal ?? 0) + n;
  return true;
}
export type Tuning = ReturnType<typeof tuning>;

export const GRADES = ['보통', '좋음', '훌륭함', '명품'];
export const gradeOf = (q: number, masterAt = 85) => (q >= masterAt ? 3 : q >= 65 ? 2 : q >= 40 ? 1 : 0);
const MULT = [0.7, 1, 1.4, 2];
/** A piece's worth before the counter's cut: orders and repairs pay from this. */
export const worth = (r: Recipe, g: number) => r.price * MULT[g]!;
/** The counter pays a third-ish of a piece's worth (owner's call, 2026-12: bought ore made it the best TP source by far). */
export const COUNTER_CUT = 0.25;   // 2026-12 economy pass (0.35: high-grade pieces paid ~1,000 TP a minute)
/** The counter's price: skills 흥정 / 대상인 / 단골손님 and the 진열대 facility raise it. No daily limit (owner's call, 2026-12). */
export const salePrice = (r: Recipe, g: number, sk: Ranks = {}, fac: Fac = {}) => Math.round(worth(r, g) * COUNTER_CUT * (1 + 0.08 * rank(sk, 'haggle') + (rank(sk, 'tycoon') ? 0.2 : 0) + 0.05 * rank(sk, 'regulars') + 0.04 * (fac.shelf ?? 0)));
export const heldCount = (sk: Ranks, g: number) => HELD_COUNT[g] + rank(sk, 'bulk');
export const oreCost = (sk: Ranks, o: Ore) => Math.round((ORES[o].price ?? 0) * (1 - 0.1 * rank(sk, 'discount')));

export interface ForgeState {
  ore: Partial<Record<Ore, number>>; xp: number; goods: { id: string; g: number }[]; orders?: { day: number; done: number[] };
  sold?: { day: number; n: number };
  /** A piece on the anvil (set when the minigame starts): a reload before it is settled finishes it at the lowest quality,
   *  so reloading can never re-roll a grade (settleForge). */
  pending?: { recipe: string; repair?: number; job?: string; day: number; at?: Place };
  /** Tool tiers made here (the can's is the house's), the smithy's upgrades, the big commission (CommissionState). */
  tools?: Partial<Record<ToolId, number>>; fac?: Fac; big?: unknown;
  /** The shared commission board (game/forgeBoard.ts): orders this save finished, commissions done today. */
  taken?: string[]; board?: { day: number; n: number; tp?: number };
  /** The private smithy at 마이 하우스 (SMITHIES steps built; undefined = not migrated yet). */
  home?: number;
  /** 담금질액 held, and the one chosen for the next pieces. */
  liquid?: Partial<Record<LiquidId, number>>; useLiquid?: LiquidId;
  /** 제련로 batches: `n` bars of `metal`, put in at `at`, done at `end` (ms). The ores are taken when it starts. */
  smelt?: { id: string; metal: Metal; n: number; at: number; end: number }[];
  /** The batches taken out last (oldest first): 「다시 돌리기」 puts them in again (game/rerun.ts). */
  resmelt?: { metal: Metal; n: number }[];
  /** 각인: one engraving per tool (ENGRAVES), cut at the private smithy. */
  engrave?: Partial<Record<ToolId, EngraveId>>;
  /** 걸작 제작 (game/masterpiece.ts) and the 원석 being cracked (game/appraise.ts: its seed, kept until the result is in). */
  master?: import('./masterpiece').MasterSave; crack?: import('./appraise').CrackSave;
}
export function forgeOf(meta: Meta): ForgeState {
  const a = (meta.works ??= {});
  return (a.forge ??= { ore: {}, xp: 0, goods: [] });
}
export const canMake = (f: ForgeState, r: Recipe) => Object.entries(r.needs).every(([o, n]) => (f.ore[o as Ore] ?? 0) >= (n ?? 0));

/** The minigame starts: note the piece (settled at the lowest quality if the page goes away before it ends). */
export function startCraft(meta: Meta, r: Recipe, repair?: number, place: Place = 'town') {
  forgeOf(meta).pending = { recipe: r.id, ...(repair !== undefined ? { repair } : {}), day: today(), at: place };
}
/** A piece left on the anvil by a reload or a crash: finished at the lowest quality (a repair: that day only). */
export function settleForge(meta: Meta): string | null {
  const f = forgeOf(meta), p = f.pending;
  if (!p) return null;
  if (p.job) return null;                       // a board repair: game/forgeBoard.ts settleJob
  delete f.pending;
  if (p.repair !== undefined) return null;      // an old daily repair (the daily orders are gone)
  const r = findRecipe(p.recipe);
  if (!r || !canMake(f, r) || (r.key && (meta.works?.flags ?? []).includes(r.id))) return null;
  finishCraft(meta, r, 0, () => 1, p.at ?? 'town');
  return `중단된 ${r.name} 작업을 마무리했다. (${GRADES[0]})`;
}

/** Take the ores, add the result (a tool sets its flag instead), gain experience. */
export function finishCraft(meta: Meta, r: Recipe, q: number, rnd = Math.random, place: Place = 'home'): { g: number; levelUp: boolean; savedCoal: boolean; n: number; twice?: boolean; liquid?: LiquidId | null } {
  const f = forgeOf(meta), sk = smithSkills(meta);
  delete f.pending;
  const savedCoal = !!r.needs.coal && rnd() < 0.25 * rank(sk, 'thrifty') + (place === 'home' ? 0.1 * (f.fac?.store ?? 0) : 0);
  const save = 0.08 * rank(sk, 'oresave');   // 광석 아끼기: one ore of a kind less now and then (no roll without the skill)
  for (const [o, n] of Object.entries(r.needs)) {
    if (o === 'coal' && savedCoal) continue;
    const less = o !== 'coal' && save > 0 && (n ?? 0) > 1 && rnd() < save ? 1 : 0;
    f.ore[o as Ore] = (f.ore[o as Ore] ?? 0) - (n ?? 0) + less;
  }
  const liq = r.tool || r.bar ? null : liquidOn(meta), tu = smithTuning(meta, place, !!liq), g = gradeOf(q + tu.qBonus, tu.masterAt);
  if (liq) f.liquid![liq] = liquidCount(meta, liq) - 1;
  // 담금질의 달인: a 명품 now and then comes out twice (goods, held items, furniture)
  const twice = g === GRADES.length - 1 && rank(sk, 'quenchmaster') > 0 && !r.tool && !r.key && !r.gear && !r.unit && !r.bar && rnd() < 0.25;
  const levelUp = gainXp(meta, 'smith', 1 + g) > 0;
  noteStat(meta, 'forge');
  if (g === GRADES.length - 1) noteStat(meta, 'forgeTop');
  const bars = r.bar ? (g === GRADES.length - 1 ? 2 : 1) : 0;
  if (r.tool) applyTool(meta, r);
  else if (r.bar) f.ore[r.bar] = (f.ore[r.bar] ?? 0) + bars;
  else if (r.decor) {
    const h = homeOf(meta);
    h.decor[r.decor] = (h.decor[r.decor] ?? 0) + (twice ? 2 : 1);
  } else if (r.spr) {
    giveItem(homeOf(meta), 'spr', 1);
  } else if (r.unit) {
    tick(meta);   // the hours so far without it
    addUnit(homeOf(meta), r.unit);
  } else if (r.ball) {
    addBalls(meta, r.ball, BALL_MADE[r.ball][g]! * (twice ? 2 : 1));
  } else if (r.gear) {
    const t = tackleOf(meta);
    if (!t.gear.includes(r.gear)) t.gear.push(r.gear);
  } else if (r.key) {
    const a = (meta.works ??= {});
    a.flags = [...new Set([...(a.flags ?? []), r.id])];
  } else if (r.held) {
    const bag = (meta.itemBag ??= {});
    bag[r.held] = (bag[r.held] ?? 0) + heldCount(sk, g) * (twice ? 2 : 1);
  } else giveItem(homeOf(meta), forgedId(r.id, g), twice ? 2 : 1);
  return { g, levelUp, savedCoal, n: r.bar ? bars : (r.held ? heldCount(sk, g) : r.ball ? BALL_MADE[r.ball][g]! : 1) * (twice ? 2 : 1), twice, liquid: liq };
}

/** Sell one made piece (recipe id, grade): from the shed first, then the bag. Returns the TP paid. */
export function sell(meta: Meta, id: string, g: number): number {
  const f = forgeOf(meta), sk = smithSkills(meta), r = findRecipe(id);
  if (!r || spendItem(homeOf(meta), forgedId(id, g), 1) !== 1) return 0;
  const p = salePrice(r, g, sk, f.fac);
  const day = today();
  f.sold = { day, n: (f.sold?.day === day ? f.sold.n : 0) + 1 };
  addTp(meta, p, 'forge');
  return p;
}

/** A repair job: grind the edge, a few hammer blows. */
export const repairRecipe = (r: Recipe): Recipe => ({ ...r, strikes: Math.max(3, Math.ceil(r.strikes / 2)) });
export const buyOre = (meta: Meta, o: Ore, n: number): boolean => {
  const f = forgeOf(meta), price = oreCost(smithSkills(meta), o);
  if (!price || (meta.tp ?? 0) < price * n) return false;
  addTp(meta, -price * n, 'forge');
  f.ore[o] = (f.ore[o] ?? 0) + n;
  return true;
};

// --- 제련로 (개선안 15): the private smithy's furnace turns ore into bars in real time ---
/** Minutes per bar, by metal, at furnace step 1; each later step is faster (`SMELT_SPEED`). */
export const SMELT_MIN: Record<Metal, number> = { iron: 2, copper: 2, silver: 4, gold: 6 };
export const SMELT_SPEED = [1, 0.75, 0.5];
export const SMELT_MAX = 20;   // bars in one batch
export const smeltSlots = (meta: Meta) => facOf(meta).furnace ?? 0;
export const smeltMs = (meta: Meta, m: Metal, n: number) => Math.round(n * SMELT_MIN[m] * 60_000 * (SMELT_SPEED[Math.max(0, smeltSlots(meta) - 1)] ?? 0.5) * (1 - (NEW_FARM ? 0.07 * bestStep(meta, 'fire') : JOB.electric * jobN(farmTeam(meta), 'Electric'))) / (NEW_FARM && (meta.farm?.power ?? 0) > (meta.farm?.t ?? 0) ? 1.3 : 1));   // 전기 타입 농장 포켓몬
export const smeltCost = (m: Metal, n: number): Partial<Record<Ore, number>> => ({ [m]: n * ORE_PER_BAR, coal: n });
/** Why a batch of n bars can't go in now, or null. */
export function smeltBlock(meta: Meta, m: Metal, n: number): string | null {
  const slots = smeltSlots(meta);
  if (!slots) return '제련로를 먼저 들여야 해요. (대장간 시설)';
  if (n < 1 || n > SMELT_MAX) return `한 번에 1~${SMELT_MAX}개까지 넣을 수 있어요.`;
  if ((forgeOf(meta).smelt ?? []).length >= slots) return '빈 칸이 없어요.';
  if (!hasOres(meta, smeltCost(m, n))) return '광석이나 석탄이 모자라요.';
  return null;
}
export function startSmelt(meta: Meta, m: Metal, n: number, now = Date.now()): boolean {
  if (smeltBlock(meta, m, n)) return false;
  const f = forgeOf(meta);
  takeOres(meta, smeltCost(m, n));
  const again = f.resmelt?.findIndex(x => x.metal === m) ?? -1;
  if (again >= 0) f.resmelt!.splice(again, 1);
  if (f.resmelt && !f.resmelt.length) delete f.resmelt;
  (f.smelt ??= []).push({ id: `${now.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, metal: m, n, at: now, end: now + smeltMs(meta, m, n) });
  return true;
}
/** Take out every finished batch (bars into the ore store). Returns what came out. */
export function collectSmelt(meta: Meta, now = Date.now()): [Ore, number][] {
  const f = forgeOf(meta), out: [Ore, number][] = [];
  if (!f.smelt?.length) return out;
  f.smelt = f.smelt.filter(b => {
    if (b.end > now) return true;
    const o = BAR_OF[b.metal];
    f.ore[o] = (f.ore[o] ?? 0) + b.n;
    out.push([o, b.n]);
    f.resmelt = [...(f.resmelt ?? []), { metal: b.metal, n: b.n }].slice(-3);
    return false;
  });
  if (!f.smelt.length) delete f.smelt;
  noteUse(meta, 'smelt', out.length);
  return out;
}

// --- 각인 (engraving): one small lasting effect per tool, cut at the private smithy with TP and bars ---
export type EngraveId = 'p_luck' | 'p_tough' | 'r_calm' | 'r_find' | 'h_rich' | 'h_star' | 'c_big' | 'c_rain';
export interface Engrave { id: EngraveId; tool: ToolId; name: string; what: string; tp: number; needs: Partial<Record<Ore, number>>; home: number }
export const ENGRAVES: Record<EngraveId, Engrave> = {
  p_luck: { id: 'p_luck', tool: 'pickaxe', name: '행운', what: '광맥에서 금이 더 잘 나오고, 발굴 벽에 보물이 하나 더 묻혀 있을 때가 있다', tp: 2500, needs: { bar_silver: 2, bar_gold: 1 }, home: 1 },
  p_tough: { id: 'p_tough', tool: 'pickaxe', name: '강인', what: '광맥이 금 한 번을 더 버틴다', tp: 2000, needs: { bar_iron: 4 }, home: 1 },
  r_calm: { id: 'r_calm', tool: 'reel', name: '인내', what: '놓쳤을 때 낚시 게이지가 12% 덜 준다', tp: 2000, needs: { bar_copper: 3, bar_iron: 1 }, home: 1 },
  r_find: { id: 'r_find', tool: 'reel', name: '보물찾기', what: '보물이 걸릴 확률이 오른다 (+6%p)', tp: 2500, needs: { bar_silver: 2, bar_copper: 1 }, home: 1 },
  h_rich: { id: 'h_rich', tool: 'hoe', name: '풍요', what: '수확할 때 은별 · 금별 확률이 오른다 (+6%p · +3%p)', tp: 2500, needs: { bar_gold: 1, bar_copper: 2 }, home: 1 },
  h_star: { id: 'h_star', tool: 'hoe', name: '다산', what: '수확할 때 10% 확률로 하나 더 딴다', tp: 3000, needs: { bar_gold: 2 }, home: 2 },
  c_big: { id: 'c_big', tool: 'can', name: '넉넉함', what: '물뿌리개에 물이 1.5배 들어간다', tp: 1500, needs: { bar_copper: 3 }, home: 1 },
  c_rain: { id: 'c_rain', tool: 'can', name: '단비', what: '물을 줄 때 20% 확률로 물이 줄지 않는다', tp: 2000, needs: { bar_copper: 2, bar_silver: 1 }, home: 1 },
};
export const ENGRAVE_IDS = (Object.keys(ENGRAVES) as EngraveId[]).filter(e => !NEW_FARM || (ENGRAVES[e].tool !== 'hoe' && ENGRAVES[e].tool !== 'can'));
export const engraveOf = (meta: Meta | undefined, t: ToolId): EngraveId | undefined => meta?.works?.forge?.engrave?.[t];
export const engraved = (meta: Meta | undefined, id: EngraveId) => !!meta && engraveOf(meta, ENGRAVES[id].tool) === id;
/** Does the player have this tool (bought or upgraded)? The reel comes with any rod. */
function ownsTool(meta: Meta, t: ToolId): boolean {
  if (t === 'reel') return (meta.tackle?.rod ?? (Object.keys(meta.fishDex ?? {}).length ? 1 : 0)) >= 1;
  return (meta.works?.flags ?? []).includes(`tool:${t}`);
}
export function engraveBlock(meta: Meta, id: EngraveId): string | null {
  const e = ENGRAVES[id], f = forgeOf(meta);
  if ((f.home ?? 0) < e.home) return e.home <= 1 ? '사설 대장간에서만 새길 수 있어요.' : `사설 대장간 ${e.home}단계부터 새길 수 있어요.`;
  if (!ownsTool(meta, e.tool)) return `${TOOLS[e.tool].name}${e.tool === 'reel' ? '(낚싯대)' : ''}부터 있어야 해요.`;
  if (engraveOf(meta, e.tool) === id) return '이미 새겨져 있어요.';
  if ((meta.tp ?? 0) < e.tp) return 'TP가 모자라요.';
  if (!Object.entries(e.needs).every(([o, n]) => (f.ore[o as Ore] ?? 0) >= (n ?? 0))) return '주괴가 모자라요.';
  return null;
}
/** Cut an engraving (replaces the tool's old one). */
export function engrave(meta: Meta, id: EngraveId): boolean {
  if (engraveBlock(meta, id)) return false;
  const e = ENGRAVES[id], f = forgeOf(meta);
  addTp(meta, -e.tp, 'forge');
  for (const [o, n] of Object.entries(e.needs)) f.ore[o as Ore] = (f.ore[o as Ore] ?? 0) - (n ?? 0);
  (f.engrave ??= {})[e.tool] = id;
  noteStat(meta, 'engrave');
  return true;
}
