// Game Corner: a slot machine paid in BP, and 포켓 증권 — a small stock market (in 원, the story money) whose prices every client
// computes from the clock (no server), so everyone sees the same board.

// ---- Slots ----
export type Reel = 'seven' | 'bar' | 'pikachu' | 'marill' | 'oddish' | 'cherry';
export const REEL: Reel[] = ['seven', 'bar', 'pikachu', 'marill', 'oddish', 'cherry'];
const WEIGHT: Record<Reel, number> = { seven: 1, bar: 2, pikachu: 3, marill: 4, oddish: 5, cherry: 5 };
const TRIPLE: Record<Reel, number> = { seven: 100, bar: 30, pikachu: 15, marill: 8, oddish: 5, cherry: 4 };
export const SPINS_PER_DAY = 30;
export const BETS = [1, 3, 5] as const;

function weighted(r: () => number): Reel {
  let x = r() * 20;
  for (const s of REEL) { x -= WEIGHT[s]; if (x < 0) return s; }
  return 'cherry';
}
export const spin = (r: () => number = Math.random): [Reel, Reel, Reel] => [weighted(r), weighted(r), weighted(r)];

/** Payout as a multiple of the bet: three of a kind, else cherries from the left. */
export function payout(reels: Reel[]): number {
  if (reels[0] === reels[1] && reels[1] === reels[2]) return TRIPLE[reels[0]];
  if (reels[0] === 'cherry' && reels[1] === 'cherry') return 5;
  if (reels[0] === 'cherry') return 2;
  return 0;
}
/** Expected return per BP bet (for the tests: the house keeps a little). */
export function slotReturn(): number {
  let ev = 0;
  for (const a of REEL) for (const b of REEL) for (const c of REEL) ev += (WEIGHT[a] / 20) * (WEIGHT[b] / 20) * (WEIGHT[c] / 20) * payout([a, b, c]);
  return ev;
}
export const today = () => new Date().toDateString();

// ---- Stocks ----
export interface Company { id: string; name: string; desc: string; base: number; swing: number }
export const COMPANIES: Company[] = [
  { id: 'silph', name: '실프주식회사', desc: '몬스터볼과 기술머신의 명가', base: 6000, swing: 0.25 },
  { id: 'devon', name: '데봉코퍼레이션', desc: '호연의 기술 기업. 포켓내비 제조', base: 4500, swing: 0.3 },
  { id: 'macro', name: '매크로코스모스', desc: '가라르의 거대 복합 기업', base: 9000, swing: 0.2 },
  { id: 'aether', name: '에테르재단', desc: '포켓몬 보호와 연구… 라고 한다', base: 3000, swing: 0.45 },
  { id: 'friendly', name: '프렌들리숍', desc: '어느 마을에나 있는 그 가게', base: 2000, swing: 0.15 },
];
export const TICK_MS = 10 * 60 * 1000; // prices move every 10 minutes
export const tickNow = (now = Date.now()) => Math.floor(now / TICK_MS);
export const MAX_SHARES = 99;
const h = (s: string) => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return (x >>> 0) / 2 ** 32; };

/** A company's price at a tick: slow waves plus a little noise, around its base, never below 1. */
export function price(c: Company, tick: number): number {
  const p1 = 30 + h(c.id + 'p1') * 40, p2 = 6 + h(c.id + 'p2') * 8; // periods in ticks (5-12 h, 1-2 h)
  const w = Math.sin((2 * Math.PI * tick) / p1 + h(c.id) * 6.28) * c.swing
    + Math.sin((2 * Math.PI * tick) / p2 + h(c.id + 'b') * 6.28) * c.swing * 0.45
    + (h(`${c.id}:${tick}`) - 0.5) * c.swing * 0.5;
  const ev = eventOf(c, tick);
  return Math.max(1, Math.round(c.base * (1 + w) * (ev ? 1 + ev.size * ev.k : 1)));
}

/** Special news: in some 6-hour windows a company has big news that moves its price for hours. */
export const EVENT_TICKS = 36;
const EVENTS: Record<string, [string[], string[]]> = {
  silph: [['실프, 신형 하이퍼볼 출시 발표!', '실프 기술머신 신작, 트레이너들 사이에서 대유행'], ['실프 본사 로켓단 점거 사건 발생!', '실프 몬스터볼 불량 대량 리콜']],
  devon: [['데봉, 차세대 포켓내비 공개!', '데봉 잠수정 개발 성공, 심해 탐사 시대 개막'], ['데봉 기밀 부품 도난 사건!', '데봉 사장, 돌연 여행을 떠났다는 소식']],
  macro: [['매크로코스모스, 다이맥스 에너지 신기술 발표!', '가라르 리그 시청률 사상 최고'], ['매크로코스모스 회장 관련 의혹 보도!', '가라르 정전 사태, 원인은 다이맥스?']],
  aether: [['에테르재단, 포켓몬 보호구역 대규모 확장!', '에테르재단 신약, 포켓몬 치료에 혁신'], ['에테르재단 지하 연구소 의혹 폭로!', '에테르재단 대표 행방불명…']],
  friendly: [['프렌들리숍, 전국 동시 대할인 행사!', '프렌들리숍 신메뉴 상처약 맛? 대박'], ['프렌들리숍 점원 파업 예고', '프렌들리숍 재고 부족 사태']],
};
export function eventOf(c: Company, tick: number): { up: boolean; size: number; k: number; headline: string } | null {
  const win = Math.floor(tick / EVENT_TICKS), at = tick - win * EVENT_TICKS;
  if (h(`${c.id}ev${win}`) >= 0.22) return null;
  const up = h(`${c.id}up${win}`) < 0.55;
  const size = (0.2 + h(`${c.id}sz${win}`) * 0.3) * (up ? 1 : -1);
  const k = at < 4 ? (at + 1) / 4 : at >= EVENT_TICKS - 6 ? (EVENT_TICKS - at) / 6 : 1;
  const list = EVENTS[c.id]?.[up ? 0 : 1] ?? [`${c.name} 특별 뉴스`];
  return { up, size, k, headline: list[Math.floor(h(`${c.id}hl${win}`) * list.length)] };
}

/** How the market touches the rest of the game (all from the same clock, so everyone sees the same). */
export interface MarketEffect { id: string; on: boolean; text: string; cond: string }
const boom = (id: string, tick: number) => { const c = COMPANIES.find(x => x.id === id)!; return price(c, tick) >= c.base * 1.15; };
const slump = (id: string, tick: number) => { const c = COMPANIES.find(x => x.id === id)!; return price(c, tick) <= c.base * 0.8; };
export function marketEffects(tick = tickNow()): MarketEffect[] {
  return [
    { id: 'silph', on: boom('silph', tick), cond: '실프주식회사 호황', text: 'BP 상점 지닌 도구 10% 할인' },
    { id: 'friendly', on: boom('friendly', tick), cond: '프렌들리숍 호황', text: 'BP 상점 기술 10% 할인' },
    { id: 'devon', on: boom('devon', tick), cond: '데봉코퍼레이션 호황', text: '등반 시작 자금 +500원' },
    { id: 'aether', on: slump('aether', tick), cond: '에테르재단 폭락', text: '게임코너 영업 연장: 슬롯 하루 +10회' },
    { id: 'macro', on: boom('macro', tick), cond: '매크로코스모스 호황', text: '포켓 증권 수수료 3% → 1%' },
  ];
}
export const effectOn = (id: string, tick = tickNow()) => marketEffects(tick).find(e => e.id === id)!.on;
/** Discounted BP price while a market effect is on. */
export const marketBp = (bp: number, id: 'silph' | 'friendly') => (effectOn(id) ? Math.max(1, Math.round(bp * 0.9)) : bp);
export const spinsToday = () => SPINS_PER_DAY + (effectOn('aether') ? 10 : 0);
/** Buying costs 3% over the price (rounded up), so flipping inside one tick never pays. */
export const buyPrice = (c: Company, tick: number) => Math.ceil(price(c, tick) * (effectOn('macro', tick) ? 1.01 : 1.03));
export const sellPrice = price;

/** A headline for how a company moved since the last tick. */
export function news(c: Company, tick: number): string {
  const ev = eventOf(c, tick);
  if (ev) return `[특보] ${ev.headline}`;
  const a = price(c, tick - 1), b = price(c, tick);
  const pct = ((b - a) / a) * 100;
  const pick = (l: string[]) => l[Math.floor(h(`${c.id}~${tick}`) * l.length)];
  if (pct >= 8) return pick([`${c.name}, 신제품 발표로 주가 급등!`, `${c.name} 실적 호조… 투자자들 환호`, `${c.name}, 챔피언과 후원 계약 체결 소문`]);
  if (pct >= 2) return pick([`${c.name} 소폭 상승세`, `${c.name}, 매장 앞에 줄이 길어졌다`]);
  if (pct <= -8) return pick([`${c.name}, 리콜 사태로 주가 급락!`, `${c.name} 본사에 수상한 조직 출몰…?`, `${c.name} 실적 부진 발표`]);
  if (pct <= -2) return pick([`${c.name} 약보합`, `${c.name}, 경쟁사 신제품에 주춤`]);
  return `${c.name} 보합세`;
}
