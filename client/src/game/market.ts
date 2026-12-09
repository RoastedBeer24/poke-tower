// 포켓 증권: a stock market in TP. Every price is a pure function of the clock (10-minute ticks), so every trainer sees
// the same board with no server. What moves the prices:
//   - each company's own drift (smooth random knots, not a sine anyone could read off the chart) and tick noise;
//   - company news (특보, about one 6-hour window in six), whispered half an hour early as a 소문 that is right ~2/3 of the time;
//   - the tower town's week, read from the same clock: the plaza's weather (6-hour windows), today's popular goods, the
//     building weeks, observatory nights, the Saturday facility festival and the Sunday tournament final, and the
//     괴도단's raids on a sector.
// Everything is read in Korea's time (KST) so that a player anywhere sees the same price.
// Fair play: prices are bounded (no drift: buy-and-hold earns nothing but dividends), every trade pays a fee, and the
// TP you can put in is capped by how far you have climbed, so reading the news is an edge but never an infinite TP machine.
import type { Meta } from './types';
import { addTp, tpOf } from './tp';
import { iga } from './battle/josa';

// ---- Clock ----
export const TICK_MS = 10 * 60 * 1000; // prices move every 10 minutes
export const tickNow = (now = Date.now()) => Math.floor(now / TICK_MS);
export const TICKS_PER_DAY = 144;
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
  { id: 'silph', name: '실프주식회사', desc: '몬스터볼과 기술머신의 명가', base: 600, swing: 0.25, sector: 'tech', yield: 0 },
  { id: 'devon', name: '데봉코퍼레이션', desc: '호연의 기술 기업. 포켓내비 제조', base: 450, swing: 0.3, sector: 'tech', yield: 0 },
  { id: 'macro', name: '매크로코스모스', desc: '가라르의 거대 복합 기업', base: 900, swing: 0.2, sector: 'tech', yield: 0.001 },
  { id: 'aether', name: '에테르재단', desc: '포켓몬 보호와 연구… 라고 한다', base: 300, swing: 0.45, sector: 'lab', yield: 0 },
  { id: 'stars', name: '타워 전망대', desc: '탑 꼭대기의 전망대. 야간 개장하는 밤이면 손님이 몰린다', base: 250, swing: 0.35, sector: 'lab', yield: 0 },
  { id: 'friendly', name: '프렌들리숍', desc: '어느 마을에나 있는 그 가게', base: 200, swing: 0.15, sector: 'retail', yield: 0.0025 },
  { id: 'dept', name: '광장 백화점', desc: '타워 광장의 큰 백화점. 옥상에서 경품 추첨도 한다', base: 350, swing: 0.2, sector: 'retail', yield: 0.002 },
  { id: 'caravan', name: '타워 물류', desc: '탑의 층마다 물자를 나르는 운송 회사. 인기 상품이 바뀌면 바빠진다', base: 180, swing: 0.3, sector: 'retail', yield: 0 },
  { id: 'forge', name: '타워 대장간', desc: '광장 골목의 대장간. 광석과 연장을 다룬다', base: 220, swing: 0.2, sector: 'industry', yield: 0.002 },
  { id: 'glass', name: '광장 유리공방', desc: '불가마에서 푸른 유리구슬을 굽는다. 공사 주간이면 창유리 주문이 는다', base: 150, swing: 0.3, sector: 'industry', yield: 0 },
  { id: 'port', name: '포켓 해운', desc: '여러 지방으로 배를 띄우는 해운 회사. 비가 오면 배가 묶인다', base: 400, swing: 0.25, sector: 'industry', yield: 0.003 },
  { id: 'garden', name: '나무열매 농원', desc: '광장 뒤편 농원에서 나무열매를 기른다. 비를 반긴다', base: 120, swing: 0.3, sector: 'food', yield: 0 },
  { id: 'fish', name: '포켓 수산', desc: '항구의 고깃배들. 비가 오면 고기가 잘 문다', base: 160, swing: 0.25, sector: 'food', yield: 0.0025 },
  { id: 'river', name: '포켓 농업조합', desc: '들판에 농사를 짓는다. 맑은 날이 이어지면 물 대기에 바쁘다', base: 100, swing: 0.2, sector: 'food', yield: 0.003 },
  { id: 'race', name: '배틀 시설 연합', desc: '배틀타워와 배틀팩토리를 운영한다. 토요일은 시설 페스티벌', base: 280, swing: 0.35, sector: 'leisure', yield: 0 },
  { id: 'contest', name: '월드 토너먼트 협회', desc: '포켓몬 월드 토너먼트를 여는 협회. 일요일은 결승전', base: 240, swing: 0.3, sector: 'leisure', yield: 0 },
];
const membersOf = (sector: SectorId | 'all') => COMPANIES.filter(c => sector === 'all' || c.sector === sector);
/** Sector funds: one share follows the average of its companies (100 TP = all at their base price). Lower fees. */
export const FUNDS: Company[] = [
  ...SECTORS.map(s => ({ id: `fund:${s.id}`, name: `${s.name} 펀드`, desc: `${membersOf(s.id).map(c => c.name).join(', ')}에 나눠 투자한다`, base: 100, swing: 0.15, sector: s.id, fund: true, yield: membersOf(s.id).reduce((n, c) => n + c.yield, 0) / membersOf(s.id).length * 0.8 })),
  { id: 'fund:all', name: '포켓 종합 펀드', desc: '포켓 증권의 모든 회사에 나눠 투자한다', base: 100, swing: 0.08, sector: 'all', fund: true, yield: COMPANIES.reduce((n, c) => n + c.yield, 0) / COMPANIES.length * 0.8 },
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
  stars: [['타워 전망대, 새 망원경으로 혜성 발견!', '타워 전망대 꼭대기 카페 개장'], ['타워 전망대 엘리베이터 점검으로 휴관', '전망대 관측 장비 고장']],
  friendly: [['프렌들리숍, 전 지방 동시 할인 행사!', '프렌들리숍 신상품 상처약 맛 사탕 대박'], ['프렌들리숍 점원 파업 예고', '프렌들리숍 재고 부족 사태']],
  dept: [['광장 백화점 옥상 경품 추첨 대성황', '광장 백화점 바겐세일에 손님 인산인해'], ['광장 백화점 승강기 고장으로 손님 뚝', '광장 백화점 납품 비리 의혹']],
  caravan: [['타워 물류, 화물 엘리베이터 증설!', '타워 물류 당일 배송 개시'], ['타워 물류 화물 분실 사고', '화물 엘리베이터 고장으로 배송 지연']],
  forge: [['타워 대장간의 연장, 배틀 시설 납품 결정', '타워 대장간 새 합금 개발 성공'], ['타워 대장간 화덕 무너지는 사고', '광석 값 급등에 대장간 시름']],
  glass: [['광장 유리구슬, 백화점 입점', '유리공방 새 가마 완공, 생산량 두 배'], ['유리공방 불가마 꺼져 생산 중단', '가짜 유리구슬 대량 유통']],
  port: [['포켓 해운, 새 항로 개설 발표', '포켓 해운 화물량 역대 최고'], ['태풍 경보로 출항 금지', '화물선 좌초 사고 발생']],
  garden: [['나무열매 농원, 희귀 나무열매 수확', '농원 체험 관광객 급증'], ['농원에 벌레 떼 습격', '농원 물길이 막혀 열매가 시든다']],
  fish: [['포구에 대어 풍년!', '포켓 수산, 신선 직송 시작'], ['앞바다에 독파리 떼 출몰', '고깃배 엔진 고장 줄줄이']],
  river: [['포켓 농업조합, 풍년 예고', '농업조합 새 물레방아 완공'], ['들판 둑 일부가 무너졌다', '농업조합 창고에 꼬렛 떼 습격']],
  race: [['배틀타워에 새 타워 타이쿤 등장!', '배틀 시설 관중석 증축 확정'], ['배틀 시설 승부 조작 의혹!', '대여 포켓몬 관리 부실 논란']],
  contest: [['월드 토너먼트, 역대 챔피언 총출동 확정', '토너먼트 스타 탄생, 표가 매진'], ['토너먼트 대진 공정성 논란', '토너먼트 경기장 보수 공사로 휴관']],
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
    // Fully priced the moment it is published (reading the news can't buy the rest of the move for sure).
    const k = at >= EVENT_TICKS - 6 ? (EVENT_TICKS - at) / 7 : 1;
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

// ---- The tower town's week ----
export interface WorldEvent { id: string; icon: string; text: string; moves: Record<string, number> }
export const coName = (id: string) => assetOf(id)?.name ?? id;
/** Goods that are the rage for a day (the same for everyone): the company that makes them, and how big the craze is. */
const HOT: [string, string][] = [
  ['dept', '광장 백화점의 한정판 인형'], ['forge', '대장간의 은방울'], ['glass', '푸른 유리구슬'], ['garden', '나무열매 주스'],
  ['fish', '말린 잉어킹 과자'], ['silph', '새 몬스터볼'], ['devon', '포켓내비 신형'], ['friendly', '프렌들리숍 할인 쿠폰'],
];
export const hotOf = (day: number) => HOT[Math.floor(h(`hot${day}`) * HOT.length)]!;
/** Plaza weather in 6-hour windows: rain, a clear spell, or nothing special. */
export function plazaWeather(tick: number): 'rain' | 'clear' | null {
  const x = h(`wx${Math.floor(tick / EVENT_TICKS)}`);
  return x < 0.28 ? 'rain' : x > 0.8 ? 'clear' : null;
}
/** Building weeks: every other KST week the tower's lower floors are worked on (industry up, logistics busy). */
export const buildingWeek = (day: number) => Math.floor((day + 3) / 7) % 2 === 0;
/** Observatory nights (19:00 → 06:00), told from noon. */
export const observatoryNight = (day: number) => h(`obs${day}`) < 0.18;
export const GIWON_WINDOW = 72; // 12 hours
const GIWON_ODDS = 0.13;
const GIWON_SECTORS: SectorId[] = ['industry', 'lab', 'retail', 'food'];
/** A 괴도단 raid on a sector in a 12-hour window (the same for everyone). */
export function giwonRaid(win: number): { sector: SectorId; size: number } | null {
  if (h(`giwon${win}`) >= GIWON_ODDS) return null;
  return { sector: GIWON_SECTORS[Math.floor(h(`giwonS${win}`) * GIWON_SECTORS.length)]!, size: 0.08 + h(`giwonZ${win}`) * 0.08 };
}
const THIEVES = '괴도단';
const GIWON_TEXT: Record<string, string> = {
  industry: `${iga(THIEVES)} 항구 창고를 털었다! 산업 업종 일제히 하락`,
  lab: `${iga(THIEVES)} 전망대와 에테르재단 연구실에 침입! 연구 업종 하락`,
  retail: `${iga(THIEVES)} 광장 상점가에 나타났다! 손님 발길이 끊겨 유통 업종 하락`,
  food: `${iga(THIEVES)} 밤새 농원과 들판을 짓밟았다! 식품 업종 하락`,
};

/** What the town is doing to the market at a tick. */
export function worldEvents(tick: number): WorldEvent[] {
  const hour = kstHour(tick), wd = weekday(tick), day = kstDay(tick);
  const out: WorldEvent[] = [];
  // Today's craze: its maker sells out, and the logistics company runs it up every floor.
  const [hot, what] = hotOf(day);
  out.push({ id: 'hot', icon: '🔥', text: `오늘의 인기 상품은 ${what}! ${coName(hot)} 매출 기대`, moves: { [hot]: 0.05, caravan: 0.02 } });
  // Building weeks.
  if (buildingWeek(day)) out.push({ id: 'build', icon: '🏗️', text: '타워 아래층 공사 주간. 자재 주문이 몰린다', moves: { forge: 0.05, glass: 0.04, caravan: 0.03, race: -0.02 } });
  else out.push({ id: 'calm', icon: '🧱', text: '공사가 쉬는 주간. 대장간과 유리공방은 한산하다', moves: { forge: -0.02, glass: -0.02 } });
  // Plaza weather.
  const wx = plazaWeather(tick);
  if (wx === 'rain') out.push({ id: 'w-rain', icon: '🌧️', text: '광장에 비. 배는 묶이고 고기는 잘 물고, 농원은 물을 머금는다', moves: { port: -0.04, fish: 0.05, garden: 0.04, race: -0.03 } });
  if (wx === 'clear') out.push({ id: 'w-clear', icon: '☀️', text: '맑은 날이 이어진다. 들판은 물 대기에 바쁘고 시설 관중석은 꽉 찬다', moves: { river: -0.03, race: 0.03, dept: 0.02 } });
  // Observatory nights.
  if ((hour >= 12 || hour < 6) && observatoryNight(hour < 6 ? day - 1 : day)) out.push({ id: 'meteor', icon: '🌠', text: hour >= 19 || hour < 6 ? '타워 전망대 야간 개장! 별을 보려는 줄이 길다' : '오늘 밤 타워 전망대 야간 개장 예정! 예약이 꽉 찼다', moves: { stars: hour >= 19 || hour < 6 ? 0.08 : 0.04 } });
  // The weekly festival and the tournament final: bought on the rumour, sold on the news.
  const RACE = [-0.04, 0, 0, 0, 0.02, 0.04, 0.07][wd]!, CONTEST = [0.07, -0.04, 0, 0, 0, 0.02, 0.04][wd]!;
  if (RACE) out.push({ id: 'race', icon: '🏟️', text: wd === 6 ? '오늘은 배틀 시설 페스티벌! 관중석이 꽉 찼다' : wd === 0 ? '페스티벌이 끝났다. 배틀 시설은 한산하다' : '토요일 배틀 시설 페스티벌을 앞두고 표가 팔려 나간다', moves: { race: RACE } });
  if (CONTEST) out.push({ id: 'contest', icon: '🏆', text: wd === 0 ? '오늘은 월드 토너먼트 결승! 경기장이 북적인다' : wd === 1 ? '결승이 끝났다. 토너먼트 협회는 쉬어 간다' : '일요일 월드 토너먼트 결승을 앞두고 표가 팔려 나간다', moves: { contest: CONTEST } });
  // 괴도단 raids.
  const gw = Math.floor(tick / GIWON_WINDOW), gat = tick - gw * GIWON_WINDOW, raid = giwonRaid(gw);
  if (raid) {
    const k = gat >= GIWON_WINDOW - 24 ? (GIWON_WINDOW - gat) / 25 : 1; // fully priced when it happens
    out.push({ id: 'giwon', icon: '⚠️', text: GIWON_TEXT[raid.sector]!, moves: Object.fromEntries(membersOf(raid.sector).map(c => [c.id, -raid.size * k])) });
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
/** How much TP you may have in the market (cost of shares + short collateral + reserved buy orders): grows as you climb. */
export function investCap(meta: Meta): number {
  return Math.min(25_000, 5_000 + (meta.bestStage ?? 0) * 1_000 + Math.min(5, meta.clears ?? 0) * 2_000);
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

// ---- Market effects on the rest of the game (TP shop discounts etc.: same clock, so the same for everyone) ----
export interface MarketEffect { id: string; on: boolean; text: string; cond: string }
const co = (id: string) => COMPANIES.find(x => x.id === id)!;
const boom = (id: string, tick: number) => price(co(id), tick) >= co(id).base * 1.15;
const slump = (id: string, tick: number) => price(co(id), tick) <= co(id).base * 0.8;
export function marketEffects(tick = tickNow()): MarketEffect[] {
  return [
    { id: 'silph', on: boom('silph', tick), cond: '실프주식회사 호황', text: 'TP 상점 지닌 도구 10% 할인' },
    { id: 'friendly', on: boom('friendly', tick), cond: '프렌들리숍 호황', text: 'TP 상점 기술 10% 할인' },
    { id: 'devon', on: boom('devon', tick), cond: '데봉코퍼레이션 호황', text: '등반 시작 자금 +500원' },
    { id: 'aether', on: slump('aether', tick), cond: '에테르재단 폭락', text: '게임코너 영업 연장: 슬롯 하루 +10회' },
    { id: 'macro', on: boom('macro', tick), cond: '매크로코스모스 호황', text: '포켓 증권 매수 수수료 2% → 1%' },
  ];
}
export const effectOn = (id: string, tick = tickNow()) => marketEffects(tick).find(e => e.id === id)!.on;
/** Discounted TP price while a market effect is on. */
export const marketBp = (bp: number, id: 'silph' | 'friendly') => (effectOn(id) ? Math.max(1, Math.round(bp * 0.9)) : bp);

// ---- News feed ----
export type Tone = 'up' | 'down' | 'info';
export interface NewsItem { key: string; icon: string; text: string; tone: Tone; ids: string[]; tag: string }
const toneOf = (moves: Record<string, number>): Tone => { const s = Object.values(moves).reduce((a, b) => a + b, 0); return s > 0.001 ? 'up' : s < -0.001 ? 'down' : 'info'; };
/** Everything worth reading right now: 특보, 소문, the town, and a tip about the next raid just before it. */
export function newsFeed(tick: number): NewsItem[] {
  const out: NewsItem[] = [];
  for (const c of COMPANIES) {
    const ev = newsEventOf(c, tick);
    if (ev) out.push({ key: `ev:${c.id}`, icon: '📰', text: ev.headline, tone: ev.up ? 'up' : 'down', ids: [c.id], tag: '특보' });
  }
  for (const e of worldEvents(tick)) out.push({ key: `w:${e.id}`, icon: e.icon, text: e.text, tone: toneOf(e.moves), ids: Object.keys(e.moves), tag: e.id === 'giwon' ? '사건' : '광장' });
  {
    // A tip is a rumour too: not every raid is tipped, and some tips name a raid that never comes.
    const gw = Math.floor(tick / GIWON_WINDOW), gat = tick - gw * GIWON_WINDOW, raid = giwonRaid(gw + 1);
    const next = raid ? (h(`giwonT${gw + 1}`) < RUMOR_TRUE ? raid : null)
      : h(`giwonF${gw + 1}`) < 0.15 ? { sector: GIWON_SECTORS[Math.floor(h(`giwonFS${gw + 1}`) * GIWON_SECTORS.length)]!, size: 0 } : null;
    if (next && gat >= GIWON_WINDOW - 6) out.push({ key: 'tip', icon: '🕵️', text: `국제경찰의 제보: ${iga(THIEVES)} 곧 ${sectorName(next.sector)} 업종을 노린다는 첩보가 있다`, tone: 'down', ids: membersOf(next.sector).map(c => c.id), tag: '제보' });
  }
  for (const c of COMPANIES) {
    const r = rumorOf(c, tick);
    if (r) out.push({ key: `ru:${c.id}`, icon: '💬', text: r.text, tone: r.up ? 'up' : 'down', ids: [c.id], tag: '소문' });
  }
  return out;
}
/** What everyone can see coming: tomorrow's craze, the building weeks, the weekend. */
export function schedule(tick: number): { when: string; text: string }[] {
  const out: { when: string; text: string }[] = [];
  const day = kstDay(tick);
  for (let d = 1; d <= 2; d++) {
    const [c, what] = hotOf(day + d);
    out.push({ when: d === 1 ? '내일' : '모레', text: `인기 상품: ${what} (${coName(c)})` });
  }
  let k = 1;
  while (k < 8 && buildingWeek(day + k) === buildingWeek(day)) k++;
  out.push({ when: k === 1 ? '내일' : `${k}일 뒤`, text: buildingWeek(day) ? '공사 주간이 끝난다' : '공사 주간이 시작된다 (대장간, 유리공방)' });
  const wd = weekday(tick);
  const toSat = (6 - wd + 7) % 7, toSun = (7 - wd) % 7;
  out.push({ when: toSat ? `${toSat}일 뒤` : '오늘', text: '배틀 시설 페스티벌 (배틀 시설 연합)' });
  out.push({ when: toSun ? `${toSun}일 뒤` : '오늘', text: '월드 토너먼트 결승 (토너먼트 협회)' });
  return out;
}

// ---- Accounts: holdings, shorts, reserved orders, dividends, records ----
export interface Holding { qty: number; cost: number; at?: number } // cost = TP paid for the shares held; at = tick of the last buy
export interface ShortPos { qty: number; entry: number; paid: number; borrow: number; at: number } // entry = price × qty when shorted (the collateral), paid = entry + opening fees, borrow = fees accrued up to tick `at`
export interface Order { id: string; side: 'buy' | 'sell'; limit: number; qty: number; placed: number; escrow: number }
export interface MarketSave {
  shorts?: Record<string, ShortPos>;
  orders?: Order[];
  settled?: number; // last tick dividends and orders were processed up to
  days?: [number, number][]; // KST day → realized profit (TP), last 30 days
  div?: number; // lifetime dividends
  fees?: number; // lifetime fees and taxes
  trades?: number;
  best?: number; // best single trade
  ach?: string[]; // 증권 업적 already rewarded
}
export const holdings = (meta: Meta): Record<string, Holding> => meta.stocks ?? {};
export const marketOf = (meta: Meta): MarketSave => (meta.market ??= {});

/** TP tied up in the market (against the cap). */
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

// 증권 업적: one-time TP rewards.
export interface MarketAch { id: string; name: string; desc: string; won: number }
export const MARKET_ACH: MarketAch[] = [
  { id: 'first', name: '첫 주문', desc: '주식이나 펀드를 처음 산다.', won: 100 },
  { id: 'spread', name: '분산 투자', desc: '여섯 업종의 회사 주식을 한꺼번에 가진다.', won: 500 },
  { id: 'div', name: '배당 생활', desc: '배당금을 모두 500 TP 받는다.', won: 300 },
  { id: 'scoop', name: '특종을 잡다', desc: '호재 특보 전에 사 둔 주식을 특보 중에 이익을 남기고 판다.', won: 300 },
  { id: 'short', name: '하락에 건 승부', desc: '공매도로 한 번에 2,000 TP 넘게 번다.', won: 300 },
  { id: 'order', name: '예약 체결', desc: '예약 주문이 체결된다.', won: 200 },
  { id: 'bigday', name: '대박의 날', desc: '하루에 실현 수익 3,000 TP를 낸다.', won: 1000 },
];
export const rewardText = (a: MarketAch) => `${a.won.toLocaleString()} TP`;
/** Give an achievement's reward once; returns the message to show, or null if already had. */
export function grant(meta: Meta, id: string): string | null {
  const m = marketOf(meta), a = MARKET_ACH.find(x => x.id === id);
  if (!a || (m.ach ??= []).includes(id)) return null;
  m.ach.push(id);
  addTp(meta, a.won, 'stocks');
  return `증권 업적 「${a.name}」 달성! 보상: ${rewardText(a)}`;
}
function checkAch(meta: Meta, tick: number, out: string[]) {
  const push = (id: string) => { const msg = grant(meta, id); if (msg) out.push(msg); };
  const held = holdings(meta);
  const sectors = new Set(Object.keys(held).map(id => COMPANIES.find(c => c.id === id)?.sector).filter(Boolean));
  if (sectors.size >= SECTORS.length) push('spread');
  if ((meta.market?.div ?? 0) >= 500) push('div');
  if (todayProfit(meta, tick) >= 3000) push('bigday');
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
  if (invested(meta) + pay > investCap(meta)) return fail(`투자 한도(${investCap(meta).toLocaleString()} TP)를 넘어요. 탑을 높이 오를수록 한도가 늘어요.`);
  if (pay > tpOf(meta)) return fail('TP가 모자라요.');
  const x = ((meta.stocks ??= {})[id] ??= { qty: 0, cost: 0 });
  addTp(meta, -pay, 'stocks');
  x.qty += n; x.cost += pay; x.at = tick;
  const m = marketOf(meta);
  m.trades = (m.trades ?? 0) + 1;
  m.fees = (m.fees ?? 0) + (pay - price(a, tick) * n);
  const notes: string[] = [];
  const g = grant(meta, 'first'); if (g) notes.push(g);
  checkAch(meta, tick, notes);
  return { ok: true, msg: `${a.name} ${n}주를 샀다. (-${pay.toLocaleString()} TP)`, notes };
}

/** Sell up to n shares. */
export const sell = settled(sellCore);
function sellCore(meta: Meta, id: string, n: number, tick: number): TradeResult {
  const a = assetOf(id), x = holdings(meta)[id];
  if (!a || !x || n <= 0) return fail('팔 주식이 없어요.');
  const k = Math.min(n, x.qty);
  const get = sellPrice(a, tick) * k;
  const paid = Math.round(x.cost * (k / x.qty));
  addTp(meta, get, 'stocks');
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
  return { ok: true, msg: `${a.name} ${k}주를 팔았다. (+${get.toLocaleString()} TP, ${profit >= 0 ? '수익' : '손실'} ${Math.abs(profit).toLocaleString()} TP)`, notes };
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
  if (invested(meta) + pay > investCap(meta)) return fail(`투자 한도(${investCap(meta).toLocaleString()} TP)를 넘어요.`);
  if (pay > tpOf(meta)) return fail('담보로 낼 돈이 모자라요.');
  const s = ((m.shorts ??= {})[id] ??= { qty: 0, entry: 0, paid: 0, borrow: 0, at: tick });
  accrue(s, tick);
  addTp(meta, -pay, 'stocks');
  s.qty += n; s.entry += entry; s.paid += pay;
  m.trades = (m.trades ?? 0) + 1;
  m.fees = (m.fees ?? 0) + fee;
  return { ok: true, msg: `${a.name} ${n}주를 공매도했다. (담보 ${pay.toLocaleString()} TP)`, notes: [] };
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
  addTp(meta, back, 'stocks');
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
  return { ok: true, msg: `${a.name} 공매도 ${k}주를 갚았다. (+${back.toLocaleString()} TP, ${profit >= 0 ? '수익' : '손실'} ${Math.abs(profit).toLocaleString()} TP)`, notes };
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
    if (invested(meta) + escrow > investCap(meta)) return fail(`투자 한도(${investCap(meta).toLocaleString()} TP)를 넘어요.`);
    if (escrow > tpOf(meta)) return fail('TP가 모자라요.');
    addTp(meta, -escrow, 'stocks');
  } else {
    const x = holdings(meta)[id];
    if (!x) return fail('팔 주식이 없어요.');
    qty = Math.min(qty, x.qty);
  }
  orders.push({ id, side, limit, qty, placed: tick, escrow });
  return { ok: true, msg: side === 'buy' ? `${a.name}: 사는 값이 ${limit.toLocaleString()} TP 이하가 되면 ${qty}주를 산다.` : `${a.name}: 파는 값이 ${limit.toLocaleString()} TP 이상이 되면 ${qty}주를 판다.`, notes: [] };
}
export function cancelOrder(meta: Meta, id: string): TradeResult {
  const m = marketOf(meta), i = (m.orders ?? []).findIndex(o => o.id === id);
  if (i < 0) return fail('예약 주문이 없어요.');
  const [o] = m.orders!.splice(i, 1);
  if (o!.escrow) addTp(meta, o!.escrow, 'stocks');
  return { ok: true, msg: `${coName(id)} 예약 주문을 취소했다.`, notes: [] };
}

/** Bring an account up to `tick`: fill reserved orders and pay midnight dividends in order (at most the last 7 days
 *  are walked; older orders just expire). Returns messages to show. Safe to call at any time, any number of times. */
export function settle(meta: Meta, tick: number): string[] {
  const m = meta.market;
  const msgs: string[] = [];
  const hasDiv = Object.keys(holdings(meta)).some(id => (assetOf(id)?.yield ?? 0) > 0);
  if (!m?.orders?.length && !hasDiv) { marketOf(meta).settled = Math.max(marketOf(meta).settled ?? tick, tick); return msgs; }
  const mm = marketOf(meta);
  let t = Math.max((mm.settled ?? tick) + 1, tick - 7 * TICKS_PER_DAY);
  let divGot = 0;
  for (; t <= tick; t++) {
    for (const o of [...(mm.orders ?? [])]) {
      const a = assetOf(o.id);
      const drop = () => mm.orders!.splice(mm.orders!.indexOf(o), 1);
      if (!a) { if (o.escrow) addTp(meta, o.escrow, 'stocks'); drop(); continue; }
      if (t > o.placed + ORDER_TICKS) { if (o.escrow) addTp(meta, o.escrow, 'stocks'); drop(); msgs.push(`${a.name} 예약 주문이 기한이 지나 취소되었다.`); continue; }
      if (t <= o.placed) continue;
      if (o.side === 'buy' && buyPrice(a, t) <= o.limit) {
        // Never past the share cap (shares bought directly since the order was placed): the rest is refunded.
        o.qty = Math.min(o.qty, MAX_SHARES - (meta.stocks?.[o.id]?.qty ?? 0));
        if (o.qty <= 0) { addTp(meta, o.escrow, 'stocks'); drop(); msgs.push(`${a.name} 예약 주문은 보유 한도(${MAX_SHARES}주)에 걸려 취소되었다.`); continue; }
        const unit = buyPrice(a, t), pay = unit * o.qty;
        addTp(meta, o.escrow - pay, 'stocks');
        const x = ((meta.stocks ??= {})[o.id] ??= { qty: 0, cost: 0 });
        x.qty += o.qty; x.cost += pay; x.at = t;
        mm.fees = (mm.fees ?? 0) + (pay - price(a, t) * o.qty);
        mm.trades = (mm.trades ?? 0) + 1;
        drop();
        msgs.push(`예약 체결: ${a.name} ${o.qty}주를 ${unit.toLocaleString()} TP에 샀다.`);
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
        addTp(meta, pay, 'stocks');
        book(meta, pay, t);
        mm.div = (mm.div ?? 0) + pay;
        divGot += pay;
      }
    }
  }
  mm.settled = Math.max(mm.settled ?? tick, tick); // never back (a clock set back must not walk midnights twice)
  if (divGot) msgs.push(`배당금 ${divGot.toLocaleString()} TP를 받았다.`);
  checkAch(meta, tick, msgs);
  return msgs;
}

/** Whether `settle` has something to do (to avoid saving every second). */
export const needsSettle = (meta: Meta, tick: number) => !!(meta.market?.orders?.length || Object.keys(holdings(meta)).some(id => (assetOf(id)?.yield ?? 0) > 0)) && (meta.market?.settled ?? -1) < tick;

/** Volatility, in words. */
export const calmness = (c: Company) => (c.swing >= 0.33 ? '변동 큼' : c.swing >= 0.22 ? '변동 보통' : '변동 작음');
