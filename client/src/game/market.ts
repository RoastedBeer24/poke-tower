// 포켓 증권: a stock market in 원 (the story money, never BP). Every price is a pure function of the clock (10-minute
// ticks), so every trainer sees the same board with no server. What moves the prices:
//   - each company's own drift (smooth random knots, not a sine anyone could read off the chart) and tick noise;
//   - company news (특보, about one 6-hour window in six), whispered half an hour early as a 소문 that is right ~2/3 of the time;
//   - the 아스달 world, read from the same clock as the field: the caravan's town (game/caravan.ts), the river's flood
//     weeks (game/flood.ts), field weather on a few roads (game/weather.ts), the radio's 대량발생 (game/radio.ts),
//     meteor nights (game/stars.ts), the Saturday chariot race and the Sunday contest, and 기원단 raids on a sector.
// World things are read in Korea's time (KST) so that a player anywhere sees the same price; for players in Korea it is
// exactly what their field shows. Story flags never move a price (that would differ per player): they only change how
// the news is worded and give a 제보 (tip) about the next 기원단 raid to those who have met 나부.
// Fair play: prices are bounded (no drift: buy-and-hold earns nothing but dividends), every trade pays a fee, and the
// money you can put in is capped by your badges, so reading the news is an edge but never an infinite 원 machine.
import type { Meta } from './types';
import type { RegionIndex } from '../ui/asdal';
import { caravanTown } from './caravan';
import { flooded, daysLeft } from './flood';
import { weatherOf, type Weather } from './weather';
import { outbreak } from './radio';
import { meteorNight } from './stars';
import { addMoney, bagOf, itemName, money } from './asdalBag';
import { iga } from './battle/josa';

// ---- Clock ----
export const TICK_MS = 10 * 60 * 1000; // prices move every 10 minutes
export const tickNow = (now = Date.now()) => Math.floor(now / TICK_MS);
export const TICKS_PER_DAY = 144;
const DAY = 86_400_000;
const KST = 9 * 3_600_000;
const KST_TICKS = KST / TICK_MS; // 54
/** A Date whose local fields read Korea's time, so the field's own functions (which read local time) give the KST answer. */
export function kstDate(ms: number): Date {
  const off = new Date(ms).getTimezoneOffset();
  const d = new Date(ms + KST + off * 60_000);
  const off2 = d.getTimezoneOffset();
  return off2 === off ? d : new Date(ms + KST + off2 * 60_000);
}
/** Day number in KST (changes at midnight in Korea). */
export const kstDay = (tick: number) => Math.floor((tick + KST_TICKS) / TICKS_PER_DAY);
export const kstHour = (tick: number) => Math.floor((((tick + KST_TICKS) % TICKS_PER_DAY) + TICKS_PER_DAY) % TICKS_PER_DAY / 6);
/** 0 = Sunday … 6 = Saturday (1970-01-01 was a Thursday). */
export const weekday = (tick: number) => (((kstDay(tick) + 4) % 7) + 7) % 7;
/** The first tick of a KST day. */
export const dayStart = (day: number) => day * TICKS_PER_DAY - KST_TICKS;
const msOf = (tick: number) => tick * TICK_MS;

/** FNV-1a with a murmur3 finish (so keys that differ in one digit still land far apart): 0..1. */
const h = (s: string) => {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 2 ** 32;
};
const smooth = (x: number) => x * x * (3 - 2 * x);
/** Smooth random knots every `every` ticks, in -1..1. */
function knots(key: string, tick: number, every: number) {
  const k = Math.floor(tick / every), f = (tick - k * every) / every;
  const a = h(`${key}:${k}`) * 2 - 1, b = h(`${key}:${k + 1}`) * 2 - 1;
  return a + (b - a) * smooth(f);
}

// ---- Companies ----
export type SectorId = 'tech' | 'lab' | 'retail' | 'industry' | 'food' | 'leisure';
export const SECTORS: { id: SectorId; name: string; icon: string }[] = [
  { id: 'tech', name: '기술', icon: '⚙️' },
  { id: 'lab', name: '연구', icon: '🔭' },
  { id: 'retail', name: '유통', icon: '🛍️' },
  { id: 'industry', name: '산업', icon: '⚒️' },
  { id: 'food', name: '식품', icon: '🌾' },
  { id: 'leisure', name: '레저', icon: '🏁' },
];
export const sectorName = (id: SectorId | 'all') => (id === 'all' ? '종합' : SECTORS.find(s => s.id === id)!.name);

export interface Company {
  id: string; name: string; desc: string; base: number;
  /** How far the price wanders from its base (0.15 = calm … 0.45 = wild). */
  swing: number;
  sector: SectorId | 'all';
  /** Dividend paid at midnight (KST) per share, as a share of the price. */
  yield: number;
  fund?: boolean;
}
export const COMPANIES: Company[] = [
  { id: 'silph', name: '실프주식회사', desc: '몬스터볼과 기술머신의 명가', base: 6000, swing: 0.25, sector: 'tech', yield: 0 },
  { id: 'devon', name: '데봉코퍼레이션', desc: '호연의 기술 기업. 포켓내비 제조', base: 4500, swing: 0.3, sector: 'tech', yield: 0 },
  { id: 'macro', name: '매크로코스모스', desc: '가라르의 거대 복합 기업', base: 9000, swing: 0.2, sector: 'tech', yield: 0.001 },
  { id: 'aether', name: '에테르재단', desc: '포켓몬 보호와 연구… 라고 한다', base: 3000, swing: 0.45, sector: 'lab', yield: 0 },
  { id: 'stars', name: '에리두 별 관측소', desc: '로켓을 쏘고 별을 본다. 유성우가 오는 밤이면 손님이 몰린다', base: 2500, swing: 0.35, sector: 'lab', yield: 0 },
  { id: 'friendly', name: '프렌들리숍', desc: '어느 마을에나 있는 그 가게', base: 2000, swing: 0.15, sector: 'retail', yield: 0.0025 },
  { id: 'dept', name: '해송 백화점', desc: '해송시의 큰 백화점. 옥상에서 경품 추첨도 한다', base: 3500, swing: 0.2, sector: 'retail', yield: 0.002 },
  { id: 'caravan', name: '사막 대상단', desc: '하마돈과 폭타를 거느리고 마을을 도는 교역단', base: 1800, swing: 0.3, sector: 'retail', yield: 0 },
  { id: 'forge', name: '청동 대장간', desc: '청동시의 이름난 대장간. 광석과 연장을 다룬다', base: 2200, swing: 0.2, sector: 'industry', yield: 0.002 },
  { id: 'glass', name: '가마골 유리공방', desc: '가마골 불가마에서 푸른 유리구슬을 굽는다', base: 1500, swing: 0.3, sector: 'industry', yield: 0 },
  { id: 'port', name: '미추홀항 해운', desc: '미추홀항에서 아스달 바다 곳곳으로 배를 띄운다', base: 4000, swing: 0.25, sector: 'industry', yield: 0.003 },
  { id: 'garden', name: '공중정원 농원', desc: '니네베 공중정원의 텃밭에서 나무열매를 기른다', base: 1200, swing: 0.3, sector: 'food', yield: 0 },
  { id: 'fish', name: '곰나루 수산', desc: '곰나루 포구의 고깃배들. 비가 오면 고기가 잘 문다', base: 1600, swing: 0.25, sector: 'food', yield: 0.0025 },
  { id: 'river', name: '하피 강 농업조합', desc: '강이 넘친 뒤 남는 기름진 땅에 농사를 짓는다', base: 1000, swing: 0.2, sector: 'food', yield: 0.003 },
  { id: 'race', name: '니네베 전차 경주', desc: '제브라이카와 만마드가 달리는 경주장. 토요일은 대상경주', base: 2800, swing: 0.35, sector: 'leisure', yield: 0 },
  { id: 'contest', name: '해송 콘테스트 협회', desc: '포켓몬 콘테스트를 여는 협회. 일요일은 마스터랭크 대회', base: 2400, swing: 0.3, sector: 'leisure', yield: 0 },
];
const membersOf = (sector: SectorId | 'all') => COMPANIES.filter(c => sector === 'all' || c.sector === sector);
/** Sector funds: one share follows the average of its companies (1,000원 = all at their base price). Lower fees. */
export const FUNDS: Company[] = [
  ...SECTORS.map(s => ({ id: `fund:${s.id}`, name: `${s.name} 펀드`, desc: `${membersOf(s.id).map(c => c.name).join(', ')}에 나눠 투자한다`, base: 1000, swing: 0.15, sector: s.id, fund: true, yield: membersOf(s.id).reduce((n, c) => n + c.yield, 0) / membersOf(s.id).length * 0.8 })),
  { id: 'fund:all', name: '아스달 종합 펀드', desc: '포켓 증권의 모든 회사에 나눠 투자한다', base: 1000, swing: 0.08, sector: 'all', fund: true, yield: COMPANIES.reduce((n, c) => n + c.yield, 0) / COMPANIES.length * 0.8 },
];
export const ASSETS: Company[] = [...COMPANIES, ...FUNDS];
export const assetOf = (id: string) => ASSETS.find(a => a.id === id);

// ---- Company news (특보) and rumours (소문) ----
export const EVENT_TICKS = 36; // 6-hour windows
export const RUMOR_TICKS = 3;  // a rumour goes round the last half hour before the news
const EVENT_ODDS = 0.18, RUMOR_TRUE = 0.6, RUMOR_FALSE = 0.08;
const EVENTS: Record<string, [string[], string[]]> = {
  silph: [['실프, 신형 하이퍼볼 출시 발표!', '실프 기술머신 신작, 트레이너들 사이에서 대유행'], ['실프 본사에 수상한 무리 침입!', '실프 몬스터볼 불량 대량 리콜']],
  devon: [['데봉, 차세대 포켓내비 공개!', '데봉 잠수정 개발 성공, 심해 탐사 시대 개막'], ['데봉 기밀 부품 도난 사건!', '데봉 사장, 돌연 여행을 떠났다는 소식']],
  macro: [['매크로코스모스, 다이맥스 에너지 신기술 발표!', '가라르 리그 시청률 사상 최고'], ['매크로코스모스 회장 관련 의혹 보도!', '가라르 정전 사태, 원인은 다이맥스?']],
  aether: [['에테르재단, 포켓몬 보호구역 대규모 확장!', '에테르재단 신약, 포켓몬 치료에 혁신'], ['에테르재단 지하 연구소 의혹 폭로!', '에테르재단 대표 행방불명…']],
  stars: [['별 관측소, 로켓 발사 성공!', '별 관측소 새 망원경으로 혜성 발견'], ['별 관측소 로켓 발사 연기', '별 관측소 관측 장비 고장']],
  friendly: [['프렌들리숍, 아스달 전역 동시 할인 행사!', '프렌들리숍 신상품 상처약 맛 사탕 대박'], ['프렌들리숍 점원 파업 예고', '프렌들리숍 재고 부족 사태']],
  dept: [['해송 백화점 옥상 경품 추첨 대성황', '해송 백화점 바겐세일에 손님 인산인해'], ['해송 백화점 승강기 고장으로 손님 뚝', '해송 백화점 납품 비리 의혹']],
  caravan: [['사막 대상단, 남쪽 향신료 길을 새로 열었다', '대상단 하마돈 새끼 출산, 행렬이 길어진다'], ['사막 도적 기승, 대상단 짐 털려', '대상단 폭타 열병으로 행렬 멈춰']],
  forge: [['청동 대장간의 칼, 무학사 납품 결정', '청동 대장간 새 합금 개발 성공'], ['청동 대장간 화덕 무너지는 사고', '광석 값 급등에 대장간 시름']],
  glass: [['가마골 유리구슬, 해송 백화점 입점', '유리공방 새 가마 완공, 생산량 두 배'], ['가마골 불가마 꺼져 생산 중단', '가짜 유리구슬 대량 유통']],
  port: [['미추홀항, 새 항로 개설 발표', '미추홀항 화물량 역대 최고'], ['미추홀항 태풍 경보로 출항 금지', '화물선 좌초 사고 발생']],
  garden: [['공중정원 농원, 희귀 나무열매 수확', '니네베 공중정원 관광객 급증'], ['공중정원 텃밭에 벌레 떼 습격', '공중정원 물길이 막혀 열매가 시든다']],
  fish: [['곰나루 포구에 대어 풍년!', '곰나루 수산, 신선 직송 시작'], ['곰나루 앞바다에 독파리 떼 출몰', '곰나루 고깃배 엔진 고장 줄줄이']],
  river: [['하피 강 농업조합, 풍년 예고', '농업조합 새 물레방아 완공'], ['하피 강 둑 일부가 무너졌다', '농업조합 창고에 꼬렛 떼 습격']],
  race: [['전차 경주에 새 스타 기수 등장!', '니네베 경주장 관중석 증축 확정'], ['전차 경주 승부 조작 의혹!', '경주용 제브라이카 부상 속출']],
  contest: [['해송 콘테스트 협회, 순회 공연 확정', '콘테스트 스타 탄생, 표가 매진'], ['콘테스트 심사 공정성 논란', '콘테스트 홀 보수 공사로 휴관']],
};
interface RawEvent { up: boolean; size: number; headline: string }
function rawEvent(c: Company, win: number): RawEvent | null {
  if (c.fund || h(`${c.id}ev${win}`) >= EVENT_ODDS) return null;
  const up = h(`${c.id}up${win}`) < 0.5;
  const size = (0.12 + h(`${c.id}sz${win}`) * 0.18) * (up ? 1 : -1);
  const list = EVENTS[c.id]?.[up ? 0 : 1] ?? [`${c.name} 특별 뉴스`];
  return { up, size, headline: list[Math.floor(h(`${c.id}hl${win}`) * list.length)]! };
}
export interface CoEvent extends RawEvent { k: number; start: number; early?: boolean }
/** A company's news at a tick: `k` is how much of the move is in the price. `early` = not out yet (insiders are moving it). */
export function eventOf(c: Company, tick: number): CoEvent | null {
  const win = Math.floor(tick / EVENT_TICKS), at = tick - win * EVENT_TICKS;
  const cur = rawEvent(c, win);
  if (cur) {
    const k = at === 0 ? 0.6 : at === 1 ? 0.85 : at >= EVENT_TICKS - 6 ? (EVENT_TICKS - at) / 7 : 1;
    return { ...cur, k, start: win * EVENT_TICKS };
  }
  if (at >= EVENT_TICKS - RUMOR_TICKS) {
    const nx = rawEvent(c, win + 1);
    if (nx) return { ...nx, k: 0.2, start: (win + 1) * EVENT_TICKS, early: true };
  }
  return null;
}
/** The published news (not the quiet pre-move). */
export const newsEventOf = (c: Company, tick: number) => { const e = eventOf(c, tick); return e && !e.early ? e : null; };
/** A rumour about the next window: right about 2/3 of the time. */
export function rumorOf(c: Company, tick: number): { up: boolean; text: string } | null {
  if (c.fund) return null;
  const win = Math.floor(tick / EVENT_TICKS), at = tick - win * EVENT_TICKS;
  if (at < EVENT_TICKS - RUMOR_TICKS) return null;
  const nx = rawEvent(c, win + 1), w = win + 1;
  if (!(nx ? h(`${c.id}ru${w}`) < RUMOR_TRUE : h(`${c.id}fr${w}`) < RUMOR_FALSE)) return null;
  const up = nx ? nx.up : h(`${c.id}fu${w}`) < 0.5;
  const pick = h(`${c.id}rt${w}`) < 0.5;
  const text = up ? (pick ? `${c.name}에 큰 호재가 있다는 소문` : `${c.name} 사람들이 웃으며 퇴근했다는 목격담`) : (pick ? `${c.name}에 악재가 터진다는 소문` : `${c.name} 임원들이 밤늦게까지 회의 중이라는 소문`);
  return { up, text };
}

// ---- The 아스달 world ----
export interface WorldEvent { id: string; icon: string; text: string; moves: Record<string, number> }
const TOWN_CO: Record<string, string> = {
  'asdal/cheongdong': 'forge', 'asdal/gomnaru': 'fish', 'asdal/haesong': 'dept', 'asdal/gamagol': 'glass', 'asdal/michuhol': 'port', 'asdal/eridu': 'stars',
};
/** Field weather tables of the roads the market watches (copied from tools/region/maps; tests compare with index.json). */
export const FIELD_WEATHER: Record<string, [Weather, number][]> = {
  'asdal/route6': [['sand', 70]], 'asdal/route4': [['rain', 35]], 'asdal/nineveh': [['rain', 25]],
};
/** Maps the radio can name for a 대량발생 (radio.ts `outbreak`'s filter over index.json; tests check it), and the
 *  company the visiting trainers spend their money at. */
export const OUTBREAK_MAPS: Record<string, [string, string]> = {
  'asdal/abydos': ['아비도스 계곡', 'caravan'], 'asdal/forest': ['쑥마늘 숲', 'forge'], 'asdal/river': ['하피 강', 'river'],
  'asdal/river_flood': ['하피 강', 'river'], 'asdal/route1': ['1번 도로', 'friendly'], 'asdal/route2': ['2번 도로', 'friendly'],
  'asdal/route3': ['3번 도로', 'fish'], 'asdal/route5': ['5번 도로', 'dept'], 'asdal/route6': ['6번 도로', 'glass'],
  'asdal/ruins': ['옛 도읍 유적', 'stars'], 'asdal/sf_north': ['사파리존', 'aether'], 'asdal/sf_nw': ['사파리존', 'aether'],
  'asdal/sf_south': ['사파리존', 'aether'], 'asdal/sf_sw': ['사파리존', 'aether'],
};
const OUTBREAK_INDEX = Object.fromEntries(Object.keys(OUTBREAK_MAPS).map(k => [k, { outdoor: true, name: k, npcs: [], signs: [], wild: [{ species: '?', min: 1, max: 1, weight: 1 }], grass: Array.from({ length: 11 }, () => [0, 0]) }])) as unknown as RegionIndex;
export const coName = (id: string) => assetOf(id)?.name ?? id;
export const GIWON_WINDOW = 72; // 12 hours
const GIWON_ODDS = 0.13;
const GIWON_SECTORS: SectorId[] = ['industry', 'lab', 'retail', 'food'];
/** A 기원단 raid on a sector in a 12-hour window (the same for everyone). */
export function giwonRaid(win: number): { sector: SectorId; size: number } | null {
  if (h(`giwon${win}`) >= GIWON_ODDS) return null;
  return { sector: GIWON_SECTORS[Math.floor(h(`giwonS${win}`) * GIWON_SECTORS.length)]!, size: 0.08 + h(`giwonZ${win}`) * 0.08 };
}
const GIWON_TEXT: Record<string, (who: string) => string> = {
  industry: who => `${iga(who)} 미추홀항 창고를 털었다! 산업 업종 일제히 하락`,
  lab: who => `${iga(who)} 별 관측소와 에테르재단 연구실에 침입! 연구 업종 하락`,
  retail: who => `${iga(who)} 마을 상점가에 나타났다! 손님 발길이 끊겨 유통 업종 하락`,
  food: who => `${iga(who)} 밤새 공중정원 텃밭과 강가 밭을 짓밟았다! 식품 업종 하락`,
};

/** What the world is doing to the market at a tick (who = how this player's story names the 기원단). */
export function worldEvents(tick: number, who = '기원단'): WorldEvent[] {
  const at = kstDate(msOf(tick)), hour = kstHour(tick), wd = weekday(tick);
  const out: WorldEvent[] = [];
  // The caravan's stop: its host town's trade picks up; rich towns (lapis, silk) are good days for the caravan itself.
  const town = caravanTown(at), co = TOWN_CO[town.key];
  const rich = town.makes.includes('lapis') || town.makes.includes('silk');
  out.push({ id: 'caravan', icon: '🐫', text: `사막 대상단이 오늘 ${town.name}에 머문다. ${co ? `${coName(co)} 매출 기대` : ''}${rich ? ', 귀한 물건이 오가 대상단도 들썩' : ''}`, moves: { ...(co ? { [co]: 0.05 } : {}), caravan: rich ? 0.04 : -0.02 } });
  // The river: flood weeks wash silt onto the fields (good for farmers once the water starts to fall) and cut the river road.
  if (flooded(at)) {
    const left = daysLeft(at);
    out.push({ id: 'flood', icon: '🌊', text: left <= 4 ? '하피 강 물이 빠지기 시작했다. 기름진 흙이 남아 농업조합 기대감' : '하피 강이 넘쳤다! 강변 길이 끊겨 대상단은 돌아가야 한다', moves: left <= 4 ? { river: 0.09, caravan: -0.03 } : { river: 0.03, caravan: -0.04 } });
  } else out.push({ id: 'dry', icon: '🏜️', text: '하피 강 건기. 농업조합은 물 대기에 바쁘다', moves: { river: -0.03 } });
  // Field weather (6-hour rolls, exactly as on the roads).
  if (weatherOf(FIELD_WEATHER['asdal/route6'], 'asdal/route6', at) !== 'sand') out.push({ id: 'w-sand', icon: '🐪', text: '6번 도로의 모래바람이 걷혔다. 대상단 길이 활짝 열렸다', moves: { caravan: 0.05, glass: 0.02 } });
  if (weatherOf(FIELD_WEATHER['asdal/route4'], 'asdal/route4', at) === 'rain') out.push({ id: 'w-sea', icon: '🌧️', text: '4번 수로에 비. 배는 묶이고 고기는 잘 문다', moves: { port: -0.04, fish: 0.05 } });
  if (weatherOf(FIELD_WEATHER['asdal/nineveh'], 'asdal/nineveh', at) === 'rain') out.push({ id: 'w-nineveh', icon: '☔', text: '니네베에 비. 텃밭은 물을 머금고 경주장은 진흙탕', moves: { garden: 0.05, race: -0.05 } });
  // Today's 대량발생 on the radio draws trainers (and their money) to one place.
  const ob = outbreak(OUTBREAK_INDEX, at);
  const obc = ob && OUTBREAK_MAPS[ob.map];
  if (obc) out.push({ id: 'outbreak', icon: '📻', text: `단목 박사의 방송: 오늘 ${obc[0]}에 대량발생! 트레이너가 몰려 ${coName(obc[1])} 손님이 는다`, moves: { [obc[1]]: 0.04, silph: 0.01 } });
  // Meteor nights (19:00 → 06:00): told from noon.
  if ((hour >= 12 || hour < 6) && meteorNight(at)) out.push({ id: 'meteor', icon: '🌠', text: hour >= 19 || hour < 6 ? '유성우가 쏟아지는 밤! 별 관측소 망원경 앞에 긴 줄' : '오늘 밤 유성우 예보! 별 관측소 예약이 꽉 찼다', moves: { stars: hour >= 19 || hour < 6 ? 0.08 : 0.04 } });
  // The weekly races and contests: bought on the rumour, sold on the news.
  const RACE = [-0.04, 0, 0, 0, 0.02, 0.04, 0.07][wd]!, CONTEST = [0.07, -0.04, 0, 0, 0, 0.02, 0.04][wd]!;
  if (RACE) out.push({ id: 'race', icon: '🏇', text: wd === 6 ? '오늘은 니네베 대상경주! 관중석이 꽉 찼다' : wd === 0 ? '대상경주가 끝났다. 경주장은 한산하다' : `토요일 니네베 대상경주를 앞두고 표가 팔려 나간다`, moves: { race: RACE } });
  if (CONTEST) out.push({ id: 'contest', icon: '🎀', text: wd === 0 ? '오늘은 해송 마스터랭크 대회! 콘테스트 홀이 북적인다' : wd === 1 ? '마스터랭크 대회가 끝났다. 콘테스트 홀은 쉬어 간다' : '일요일 마스터랭크 대회를 앞두고 콘테스트 표가 팔려 나간다', moves: { contest: CONTEST } });
  // 기원단 raids.
  const gw = Math.floor(tick / GIWON_WINDOW), gat = tick - gw * GIWON_WINDOW, raid = giwonRaid(gw);
  if (raid) {
    const k = gat === 0 ? 0.5 : gat === 1 ? 0.85 : gat >= GIWON_WINDOW - 24 ? (GIWON_WINDOW - gat) / 25 : 1;
    out.push({ id: 'giwon', icon: '⚠️', text: GIWON_TEXT[raid.sector]!(who), moves: Object.fromEntries(membersOf(raid.sector).map(c => [c.id, -raid.size * k])) });
  }
  return out;
}
const worldCache = new Map<number, Record<string, number>>();
/** Product of the world's moves on each company at a tick. */
function worldMult(tick: number): Record<string, number> {
  let m = worldCache.get(tick);
  if (m) return m;
  m = {};
  for (const e of worldEvents(tick)) for (const [id, v] of Object.entries(e.moves)) m[id] = (m[id] ?? 1) * (1 + v);
  if (worldCache.size > 6000) worldCache.clear();
  worldCache.set(tick, m);
  return m;
}
/** Tests: forget cached world moves (e.g. after changing the time zone). */
export const clearMarketCache = () => worldCache.clear();

// ---- Prices ----
/** A company's (or fund's) price at a tick: drift + noise around its base, news, the world. Never below 1. */
export function price(c: Company, tick: number): number {
  if (c.fund) {
    const m = membersOf(c.sector as SectorId | 'all');
    return Math.max(1, Math.round((c.base * m.reduce((n, x) => n + price(x, tick) / x.base, 0)) / m.length));
  }
  // Drift: a slow tide (a new knot each day), a 6-hour swell, small 1-hour ripples and a little tick noise.
  const w = (knots(`${c.id}s`, tick, TICKS_PER_DAY) * 0.8 + knots(`${c.id}m`, tick, 36) * 0.35 + knots(`${c.id}f`, tick, 6) * 0.12 + (h(`${c.id}:${tick}`) - 0.5) * 0.12) * c.swing;
  const ev = eventOf(c, tick);
  return Math.max(1, Math.round(c.base * (1 + w) * (ev ? 1 + ev.size * ev.k : 1) * (worldMult(tick)[c.id] ?? 1)));
}
export const priceOf = (id: string, tick: number) => price(assetOf(id)!, tick);
/** Prices over time for a chart: n points, `step` ticks apart, ending at `tick`. */
export const series = (c: Company, tick: number, n: number, step = 1) => Array.from({ length: n }, (_, i) => price(c, tick - (n - 1 - i) * step));

// ---- Fees and limits ----
export const BUY_FEE = 0.02, BUY_FEE_LOW = 0.01, SELL_TAX = 0.01, FUND_FEE = 0.005;
export const SHORT_FEE = 0.02, COVER_FEE = 0.01, BORROW_PER_DAY = 0.0025;
export const MAX_SHARES = 99;
export const MAX_ORDERS = 5;
export const ORDER_TICKS = 3 * TICKS_PER_DAY; // a reservation lasts 3 days
/** How much 원 you may have in the market (cost of shares + short collateral + reserved buy orders): grows with badges. */
export function investCap(meta: Meta): number {
  const badges = meta.asdal?.badges?.length ?? 0;
  return Math.min(250_000, 50_000 + badges * 20_000 + ((meta.asdal?.flags ?? []).includes('champion') ? 40_000 : 0));
}
/** Buying pays a fee over the price (rounded up), so flipping inside one tick never pays. */
export const buyPrice = (c: Company, tick: number) => Math.ceil(price(c, tick) * (1 + (c.fund ? FUND_FEE : effectOn('macro', tick) ? BUY_FEE_LOW : BUY_FEE)));
/** Selling pays a small tax (rounded against you). */
export const sellPrice = (c: Company, tick: number) => Math.floor(price(c, tick) * (1 - (c.fund ? FUND_FEE : SELL_TAX)));

/** A one-line headline for how a company moved since the last tick. */
export function moveNews(c: Company, tick: number): string {
  const a = price(c, tick - 1), b = price(c, tick);
  const pct = ((b - a) / a) * 100;
  const pick = (l: string[]) => l[Math.floor(h(`${c.id}~${tick}`) * l.length)]!;
  if (pct >= 6) return pick([`${c.name}, 매수세 몰리며 급등`, `${c.name}에 사자 주문 쇄도`]);
  if (pct >= 2) return pick([`${c.name} 소폭 상승`, `${c.name}, 꾸준히 오름세`]);
  if (pct <= -6) return pick([`${c.name}, 팔자 주문에 급락`, `${c.name} 투자자들 한숨`]);
  if (pct <= -2) return pick([`${c.name} 약보합`, `${c.name}, 경쟁사에 밀려 주춤`]);
  return `${c.name} 보합세`;
}

// ---- Market effects on the rest of the game (BP shop discounts etc.: same clock, so the same for everyone) ----
export interface MarketEffect { id: string; on: boolean; text: string; cond: string }
const co = (id: string) => COMPANIES.find(x => x.id === id)!;
const boom = (id: string, tick: number) => price(co(id), tick) >= co(id).base * 1.15;
const slump = (id: string, tick: number) => price(co(id), tick) <= co(id).base * 0.8;
export function marketEffects(tick = tickNow()): MarketEffect[] {
  return [
    { id: 'silph', on: boom('silph', tick), cond: '실프주식회사 호황', text: 'BP 상점 지닌 도구 10% 할인' },
    { id: 'friendly', on: boom('friendly', tick), cond: '프렌들리숍 호황', text: 'BP 상점 기술 10% 할인' },
    { id: 'devon', on: boom('devon', tick), cond: '데봉코퍼레이션 호황', text: '등반 시작 자금 +500원' },
    { id: 'aether', on: slump('aether', tick), cond: '에테르재단 폭락', text: '게임코너 영업 연장: 슬롯 하루 +10회' },
    { id: 'macro', on: boom('macro', tick), cond: '매크로코스모스 호황', text: '포켓 증권 매수 수수료 2% → 1%' },
  ];
}
export const effectOn = (id: string, tick = tickNow()) => marketEffects(tick).find(e => e.id === id)!.on;
/** Discounted BP price while a market effect is on. */
export const marketBp = (bp: number, id: 'silph' | 'friendly') => (effectOn(id) ? Math.max(1, Math.round(bp * 0.9)) : bp);

// ---- News feed ----
export type Tone = 'up' | 'down' | 'info';
export interface NewsItem { key: string; icon: string; text: string; tone: Tone; ids: string[]; tag: string }
/** How this player's story names the cult (story flags change words, never prices). */
export const giwonName = (flags: string[]) => (flags.includes('giwon') ? '기원단의 남은 자들' : flags.includes('ch1') ? '기원단' : '검은 옷의 무리');
const toneOf = (moves: Record<string, number>): Tone => { const s = Object.values(moves).reduce((a, b) => a + b, 0); return s > 0.001 ? 'up' : s < -0.001 ? 'down' : 'info'; };
/** Everything worth reading right now: 특보, 소문, the world, and (for those who met 나부) a tip about the next raid. */
export function newsFeed(tick: number, flags: string[] = []): NewsItem[] {
  const out: NewsItem[] = [];
  for (const c of COMPANIES) {
    const ev = newsEventOf(c, tick);
    if (ev) out.push({ key: `ev:${c.id}`, icon: '📰', text: ev.headline, tone: ev.up ? 'up' : 'down', ids: [c.id], tag: '특보' });
  }
  for (const e of worldEvents(tick, giwonName(flags))) out.push({ key: `w:${e.id}`, icon: e.icon, text: e.text, tone: toneOf(e.moves), ids: Object.keys(e.moves), tag: e.id === 'giwon' ? '사건' : '아스달' });
  if (flags.includes('nabu')) {
    const gw = Math.floor(tick / GIWON_WINDOW), gat = tick - gw * GIWON_WINDOW, next = giwonRaid(gw + 1);
    if (next && gat >= GIWON_WINDOW - 12) out.push({ key: 'tip', icon: '🕵️', text: `나부의 제보: ${iga(giwonName(flags))} 곧 ${sectorName(next.sector)} 업종을 노린다`, tone: 'down', ids: membersOf(next.sector).map(c => c.id), tag: '제보' });
  }
  for (const c of COMPANIES) {
    const r = rumorOf(c, tick);
    if (r) out.push({ key: `ru:${c.id}`, icon: '💬', text: r.text, tone: r.up ? 'up' : 'down', ids: [c.id], tag: '소문' });
  }
  return out;
}
/** What everyone can see coming: the caravan's next stops, the river, the weekend races. */
export function schedule(tick: number): { when: string; text: string }[] {
  const out: { when: string; text: string }[] = [];
  const ms = msOf(tick);
  for (let d = 1; d <= 2; d++) {
    const t = caravanTown(kstDate(ms + d * DAY)), c = TOWN_CO[t.key];
    out.push({ when: d === 1 ? '내일' : '모레', text: `사막 대상단 → ${t.name}${c ? ` (${coName(c)})` : ''}` });
  }
  const at = kstDate(ms), left = daysLeft(at);
  out.push({ when: left === 1 ? '내일' : `${left}일 뒤`, text: flooded(at) ? '하피 강 홍수가 끝난다' : '하피 강이 넘친다 (농업조합)' });
  const wd = weekday(tick);
  const toSat = (6 - wd + 7) % 7, toSun = (7 - wd) % 7;
  out.push({ when: toSat ? `${toSat}일 뒤` : '오늘', text: '니네베 대상경주 (전차 경주)' });
  out.push({ when: toSun ? `${toSun}일 뒤` : '오늘', text: '해송 마스터랭크 대회 (콘테스트 협회)' });
  return out;
}

// ---- Accounts: holdings, shorts, reserved orders, dividends, records ----
export interface Holding { qty: number; cost: number; at?: number } // cost = 원 paid for the shares held; at = tick of the last buy
export interface ShortPos { qty: number; entry: number; paid: number; borrow: number; at: number } // entry = price × qty when shorted (the collateral), paid = entry + opening fees, borrow = fees accrued up to tick `at`
export interface Order { id: string; side: 'buy' | 'sell'; limit: number; qty: number; placed: number; escrow: number }
export interface MarketSave {
  shorts?: Record<string, ShortPos>;
  orders?: Order[];
  settled?: number; // last tick dividends and orders were processed up to
  days?: [number, number][]; // KST day → realized profit (원), last 30 days
  div?: number; // lifetime dividends
  fees?: number; // lifetime fees and taxes
  trades?: number;
  best?: number; // best single trade
  ach?: string[]; // 증권 업적 already rewarded
}
export const holdings = (meta: Meta): Record<string, Holding> => meta.stocks ?? {};
export const marketOf = (meta: Meta): MarketSave => (meta.market ??= {});

/** 원 tied up in the market (against the cap). */
export function invested(meta: Meta): number {
  const m = meta.market ?? {};
  return Object.values(holdings(meta)).reduce((n, x) => n + x.cost, 0)
    + Object.values(m.shorts ?? {}).reduce((n, x) => n + x.paid, 0)
    + (m.orders ?? []).reduce((n, o) => n + o.escrow, 0);
}
const accrue = (s: ShortPos, tick: number) => { if (tick > s.at) { s.borrow += (s.entry * BORROW_PER_DAY * (tick - s.at)) / TICKS_PER_DAY; s.at = tick; } };
/** What closing k shares of a short gives back now (collateral ± the move, minus fees), never below 0. */
export function coverValue(s: ShortPos, p: number, k: number, tick: number): number {
  const share = k / s.qty;
  const borrow = s.borrow + (tick > s.at ? (s.entry * BORROW_PER_DAY * (tick - s.at)) / TICKS_PER_DAY : 0);
  return Math.max(0, Math.round(2 * s.entry * share - k * p - Math.ceil(k * p * COVER_FEE) - borrow * share));
}
/** What everything would sell for now. */
export function portfolioValue(meta: Meta, tick: number): number {
  let n = 0;
  for (const [id, x] of Object.entries(holdings(meta))) { const a = assetOf(id); if (a) n += x.qty * sellPrice(a, tick); }
  for (const [id, s] of Object.entries(meta.market?.shorts ?? {})) { const a = assetOf(id); if (a) n += coverValue(s, price(a, tick), s.qty, tick); }
  return n;
}

/** Record a realized profit (or loss) for today and the lifetime total. */
function book(meta: Meta, amount: number, tick: number) {
  const m = marketOf(meta), day = kstDay(tick);
  const days = (m.days ??= []);
  const last = days[days.length - 1];
  if (last && last[0] === day) last[1] += amount; else days.push([day, amount]);
  if (days.length > 30) days.splice(0, days.length - 30);
  (meta.corner ??= {}).profit = (meta.corner.profit ?? 0) + amount;
}
export const todayProfit = (meta: Meta, tick: number) => { const d = meta.market?.days ?? []; const l = d[d.length - 1]; return l && l[0] === kstDay(tick) ? l[1] : 0; };

// 증권 업적: one-time rewards in 원 or adventure items (never BP).
export interface MarketAch { id: string; name: string; desc: string; won?: number; item?: [string, number] }
export const MARKET_ACH: MarketAch[] = [
  { id: 'first', name: '첫 주문', desc: '주식이나 펀드를 처음 산다.', item: ['potion', 3] },
  { id: 'spread', name: '분산 투자', desc: '여섯 업종의 회사 주식을 한꺼번에 가진다.', won: 5000 },
  { id: 'div', name: '배당 생활', desc: '배당금을 모두 5,000원 받는다.', item: ['superpotion', 3] },
  { id: 'scoop', name: '특종을 잡다', desc: '호재 특보 전에 사 둔 주식을 특보 중에 이익을 남기고 판다.', item: ['greatball', 5] },
  { id: 'short', name: '하락에 건 승부', desc: '공매도로 한 번에 2,000원 넘게 번다.', won: 3000 },
  { id: 'order', name: '예약 체결', desc: '예약 주문이 체결된다.', item: ['pokeball', 10] },
  { id: 'bigday', name: '대박의 날', desc: '하루에 실현 수익 30,000원을 낸다.', won: 10000 },
];
export const rewardText = (a: MarketAch) => (a.won ? `${a.won.toLocaleString()}원` : a.item ? `${itemName(a.item[0])} ${a.item[1]}개` : '');
/** Give an achievement's reward once; returns the message to show, or null if already had. */
export function grant(meta: Meta, id: string): string | null {
  const m = marketOf(meta), a = MARKET_ACH.find(x => x.id === id);
  if (!a || (m.ach ??= []).includes(id)) return null;
  m.ach.push(id);
  if (a.won) addMoney(meta, a.won);
  if (a.item) { const bag = bagOf(meta); bag[a.item[0]] = (bag[a.item[0]] ?? 0) + a.item[1]; }
  return `증권 업적 「${a.name}」 달성! 보상: ${rewardText(a)}`;
}
function checkAch(meta: Meta, tick: number, out: string[]) {
  const push = (id: string) => { const msg = grant(meta, id); if (msg) out.push(msg); };
  const held = holdings(meta);
  const sectors = new Set(Object.keys(held).map(id => COMPANIES.find(c => c.id === id)?.sector).filter(Boolean));
  if (sectors.size >= SECTORS.length) push('spread');
  if ((meta.market?.div ?? 0) >= 5000) push('div');
  if (todayProfit(meta, tick) >= 30000) push('bigday');
}

export interface TradeResult { ok: boolean; msg: string; notes: string[] }
const fail = (msg: string): TradeResult => ({ ok: false, msg, notes: [] });

/** Every trade first brings the account up to now (orders, dividends), so nothing is paid twice or for days not held. */
const settled = (fn: (meta: Meta, id: string, n: number, tick: number) => TradeResult) => (meta: Meta, id: string, n: number, tick: number): TradeResult => {
  const pre = settle(meta, tick);
  const r = fn(meta, id, n, tick);
  return { ...r, notes: [...pre, ...r.notes] };
};

/** Buy n shares (fewer if the 99-share limit is near). */
export const buy = settled(buyCore);
function buyCore(meta: Meta, id: string, n: number, tick: number): TradeResult {
  const a = assetOf(id);
  if (!a || n <= 0) return fail('살 수 없어요.');
  const h0 = holdings(meta)[id];
  n = Math.min(n, MAX_SHARES - (h0?.qty ?? 0));
  if (n <= 0) return fail(`한 종목은 ${MAX_SHARES}주까지 가질 수 있어요.`);
  const unit = buyPrice(a, tick), pay = unit * n;
  if (invested(meta) + pay > investCap(meta)) return fail(`투자 한도(${investCap(meta).toLocaleString()}원)를 넘어요. 배지를 모으면 한도가 늘어요.`);
  if (pay > money(meta)) return fail('돈이 모자라요.');
  const x = ((meta.stocks ??= {})[id] ??= { qty: 0, cost: 0 });
  addMoney(meta, -pay);
  x.qty += n; x.cost += pay; x.at = tick;
  const m = marketOf(meta);
  m.trades = (m.trades ?? 0) + 1;
  m.fees = (m.fees ?? 0) + (pay - price(a, tick) * n);
  const notes: string[] = [];
  const g = grant(meta, 'first'); if (g) notes.push(g);
  checkAch(meta, tick, notes);
  return { ok: true, msg: `${a.name} ${n}주를 샀다. (-${pay.toLocaleString()}원)`, notes };
}

/** Sell up to n shares. */
export const sell = settled(sellCore);
function sellCore(meta: Meta, id: string, n: number, tick: number): TradeResult {
  const a = assetOf(id), x = holdings(meta)[id];
  if (!a || !x || n <= 0) return fail('팔 주식이 없어요.');
  const k = Math.min(n, x.qty);
  const get = sellPrice(a, tick) * k;
  const paid = Math.round(x.cost * (k / x.qty));
  addMoney(meta, get);
  const profit = get - paid;
  book(meta, profit, tick);
  const m = marketOf(meta);
  m.trades = (m.trades ?? 0) + 1;
  m.fees = (m.fees ?? 0) + (price(a, tick) * k - get);
  m.best = Math.max(m.best ?? 0, profit);
  const notes: string[] = [];
  const ev = newsEventOf(a, tick);
  if (ev?.up && profit > 0 && x.at !== undefined && x.at < ev.start) { const g = grant(meta, 'scoop'); if (g) notes.push(g); }
  x.cost -= paid; x.qty -= k;
  if (!x.qty) delete meta.stocks![id];
  checkAch(meta, tick, notes);
  return { ok: true, msg: `${a.name} ${k}주를 팔았다. (+${get.toLocaleString()}원, ${profit >= 0 ? '수익' : '손실'} ${Math.abs(profit).toLocaleString()}원)`, notes };
}

/** Short n shares of a company (not funds): post the price as collateral plus a fee; win if it falls. */
export const short = settled(shortCore);
function shortCore(meta: Meta, id: string, n: number, tick: number): TradeResult {
  const a = assetOf(id);
  if (!a || a.fund || n <= 0) return fail('공매도는 회사 주식만 할 수 있어요.');
  const m = marketOf(meta), s0 = m.shorts?.[id];
  n = Math.min(n, MAX_SHARES - (s0?.qty ?? 0));
  if (n <= 0) return fail(`한 종목은 ${MAX_SHARES}주까지 공매도할 수 있어요.`);
  const p = price(a, tick), entry = p * n, fee = Math.ceil(entry * SHORT_FEE), pay = entry + fee;
  if (invested(meta) + pay > investCap(meta)) return fail(`투자 한도(${investCap(meta).toLocaleString()}원)를 넘어요.`);
  if (pay > money(meta)) return fail('담보로 낼 돈이 모자라요.');
  const s = ((m.shorts ??= {})[id] ??= { qty: 0, entry: 0, paid: 0, borrow: 0, at: tick });
  accrue(s, tick);
  addMoney(meta, -pay);
  s.qty += n; s.entry += entry; s.paid += pay;
  m.trades = (m.trades ?? 0) + 1;
  m.fees = (m.fees ?? 0) + fee;
  return { ok: true, msg: `${a.name} ${n}주를 공매도했다. (담보 ${pay.toLocaleString()}원)`, notes: [] };
}

/** Close up to n shares of a short. */
export const cover = settled(coverCore);
function coverCore(meta: Meta, id: string, n: number, tick: number): TradeResult {
  const a = assetOf(id), m = marketOf(meta), s = m.shorts?.[id];
  if (!a || !s || n <= 0) return fail('갚을 공매도가 없어요.');
  const k = Math.min(n, s.qty);
  accrue(s, tick);
  const back = coverValue(s, price(a, tick), k, tick);
  const share = k / s.qty, paid = Math.round(s.paid * share);
  addMoney(meta, back);
  const profit = back - paid;
  book(meta, profit, tick);
  m.trades = (m.trades ?? 0) + 1;
  m.fees = (m.fees ?? 0) + Math.ceil(k * price(a, tick) * COVER_FEE) + Math.round(s.borrow * share);
  m.best = Math.max(m.best ?? 0, profit);
  s.entry -= Math.round(s.entry * share); s.borrow -= s.borrow * share; s.paid -= paid; s.qty -= k;
  if (!s.qty) delete m.shorts![id];
  const notes: string[] = [];
  if (profit > 2000) { const g = grant(meta, 'short'); if (g) notes.push(g); }
  checkAch(meta, tick, notes);
  return { ok: true, msg: `${a.name} 공매도 ${k}주를 갚았다. (+${back.toLocaleString()}원, ${profit >= 0 ? '수익' : '손실'} ${Math.abs(profit).toLocaleString()}원)`, notes };
}

/** Reserve an order: buy when the buying price falls to `limit` or below (money set aside now), or sell when the
 *  selling price rises to `limit` or above. It is checked against every tick, even while you are away. One per stock. */
export function placeOrder(meta: Meta, id: string, side: 'buy' | 'sell', limit: number, qty: number, tick: number): TradeResult {
  const pre = settle(meta, tick);
  const r = placeCore(meta, id, side, limit, qty, tick);
  return { ...r, notes: [...pre, ...r.notes] };
}
function placeCore(meta: Meta, id: string, side: 'buy' | 'sell', limit: number, qty: number, tick: number): TradeResult {
  const a = assetOf(id), m = marketOf(meta);
  limit = Math.round(limit);
  if (!a || qty <= 0 || limit <= 0) return fail('주문할 수 없어요.');
  const orders = (m.orders ??= []);
  if (orders.some(o => o.id === id)) return fail('이 종목에는 이미 예약 주문이 있어요.');
  if (orders.length >= MAX_ORDERS) return fail(`예약 주문은 ${MAX_ORDERS}개까지 걸 수 있어요.`);
  let escrow = 0;
  if (side === 'buy') {
    qty = Math.min(qty, MAX_SHARES - (holdings(meta)[id]?.qty ?? 0));
    if (qty <= 0) return fail(`한 종목은 ${MAX_SHARES}주까지 가질 수 있어요.`);
    escrow = limit * qty;
    if (invested(meta) + escrow > investCap(meta)) return fail(`투자 한도(${investCap(meta).toLocaleString()}원)를 넘어요.`);
    if (escrow > money(meta)) return fail('돈이 모자라요.');
    addMoney(meta, -escrow);
  } else {
    const x = holdings(meta)[id];
    if (!x) return fail('팔 주식이 없어요.');
    qty = Math.min(qty, x.qty);
  }
  orders.push({ id, side, limit, qty, placed: tick, escrow });
  return { ok: true, msg: side === 'buy' ? `${a.name}: 사는 값이 ${limit.toLocaleString()}원 이하가 되면 ${qty}주를 산다.` : `${a.name}: 파는 값이 ${limit.toLocaleString()}원 이상이 되면 ${qty}주를 판다.`, notes: [] };
}
export function cancelOrder(meta: Meta, id: string): TradeResult {
  const m = marketOf(meta), i = (m.orders ?? []).findIndex(o => o.id === id);
  if (i < 0) return fail('예약 주문이 없어요.');
  const [o] = m.orders!.splice(i, 1);
  if (o!.escrow) addMoney(meta, o!.escrow);
  return { ok: true, msg: `${coName(id)} 예약 주문을 취소했다.`, notes: [] };
}

/** Bring an account up to `tick`: fill reserved orders and pay midnight dividends in order (at most the last 7 days
 *  are walked; older orders just expire). Returns messages to show. Safe to call at any time, any number of times. */
export function settle(meta: Meta, tick: number): string[] {
  const m = meta.market;
  const msgs: string[] = [];
  const hasDiv = Object.keys(holdings(meta)).some(id => (assetOf(id)?.yield ?? 0) > 0);
  if (!m?.orders?.length && !hasDiv) { marketOf(meta).settled = tick; return msgs; }
  const mm = marketOf(meta);
  let t = Math.max((mm.settled ?? tick) + 1, tick - 7 * TICKS_PER_DAY);
  let divGot = 0;
  for (; t <= tick; t++) {
    for (const o of [...(mm.orders ?? [])]) {
      const a = assetOf(o.id);
      const drop = () => mm.orders!.splice(mm.orders!.indexOf(o), 1);
      if (!a) { if (o.escrow) addMoney(meta, o.escrow); drop(); continue; }
      if (t > o.placed + ORDER_TICKS) { if (o.escrow) addMoney(meta, o.escrow); drop(); msgs.push(`${a.name} 예약 주문이 기한이 지나 취소되었다.`); continue; }
      if (t <= o.placed) continue;
      if (o.side === 'buy' && buyPrice(a, t) <= o.limit) {
        const unit = buyPrice(a, t), pay = unit * o.qty;
        addMoney(meta, o.escrow - pay);
        const x = ((meta.stocks ??= {})[o.id] ??= { qty: 0, cost: 0 });
        x.qty += o.qty; x.cost += pay; x.at = t;
        mm.fees = (mm.fees ?? 0) + (pay - price(a, t) * o.qty);
        mm.trades = (mm.trades ?? 0) + 1;
        drop();
        msgs.push(`예약 체결: ${a.name} ${o.qty}주를 ${unit.toLocaleString()}원에 샀다.`);
        const g = grant(meta, 'order'); if (g) msgs.push(g);
      } else if (o.side === 'sell' && sellPrice(a, t) >= o.limit) {
        const x = holdings(meta)[o.id];
        drop();
        if (!x) continue;
        const r = sellCore(meta, o.id, o.qty, t);
        msgs.push(`예약 체결: ${r.msg}`, ...r.notes);
        const g = grant(meta, 'order'); if (g) msgs.push(g);
      }
    }
    if ((t + KST_TICKS) % TICKS_PER_DAY === 0) {
      for (const [id, x] of Object.entries(holdings(meta))) {
        const a = assetOf(id);
        if (!a?.yield) continue;
        const pay = Math.round(price(a, t) * a.yield * x.qty);
        if (pay <= 0) continue;
        addMoney(meta, pay);
        book(meta, pay, t);
        mm.div = (mm.div ?? 0) + pay;
        divGot += pay;
      }
    }
  }
  mm.settled = tick;
  if (divGot) msgs.push(`배당금 ${divGot.toLocaleString()}원을 받았다.`);
  checkAch(meta, tick, msgs);
  return msgs;
}

/** Whether `settle` has something to do (to avoid saving every second). */
export const needsSettle = (meta: Meta, tick: number) => !!(meta.market?.orders?.length || Object.keys(holdings(meta)).some(id => (assetOf(id)?.yield ?? 0) > 0)) && (meta.market?.settled ?? -1) < tick;

/** Volatility, in words. */
export const calmness = (c: Company) => (c.swing >= 0.33 ? '변동 큼' : c.swing >= 0.22 ? '변동 보통' : '변동 작음');
