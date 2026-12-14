// 몬스터볼 룰렛: a single-zero (European) roulette with Poke Balls. Pocket 0 is the Master Ball; 1-36 carry the 18 balls
// twice (n and n + 18), red or blue like a real wheel's red / black. Pays are what comes back (stake included):
// a number x36, a ball (its two numbers) x18, a dozen x3, red / blue, odd / even, 1-18 / 19-36 x2. The zero loses every
// outside bet, so the house keeps 1/37 (2.7%) of every bet.
export const WHEEL_BALLS = ['pokeball', 'greatball', 'ultraball', 'premierball', 'healball', 'netball', 'nestball', 'diveball', 'duskball',
  'timerball', 'quickball', 'repeatball', 'luxuryball', 'levelball', 'lureball', 'moonball', 'friendball', 'loveball'] as const;
export const BALL_KO: Record<string, string> = {
  masterball: '마스터볼', pokeball: '몬스터볼', greatball: '슈퍼볼', ultraball: '하이퍼볼', premierball: '프레미어볼', healball: '힐볼', netball: '넷트볼',
  nestball: '네스트볼', diveball: '다이브볼', duskball: '다크볼', timerball: '타이머볼', quickball: '퀵볼', repeatball: '리피드볼', luxuryball: '럭셔리볼',
  levelball: '레벨볼', lureball: '루어볼', moonball: '문볼', friendball: '프렌드볼', loveball: '러브러브볼',
};
/** The pockets in wheel order (a European wheel's). */
export const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const ballOf = (n: number) => (n === 0 ? 'masterball' : WHEEL_BALLS[(n - 1) % 18]!);
export const colourOf = (n: number): 'red' | 'blue' | 'green' => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'blue');
export const WHEEL_CHIPS = [10, 50, 100, 500] as const;
/** Most TP on the table in one spin. */
export const WHEEL_MAX = 5000;

/** A bet: 'n:<0-36>' a number, 'b:<ball>' a ball's two numbers, 'd1'-'d3' dozens, 'red' / 'blue' / 'odd' / 'even' / 'low' / 'high'. */
export type WheelBet = string;
export const WHEEL_OUTSIDE: { key: WheelBet; label: string }[] = [
  { key: 'low', label: '1~18' }, { key: 'even', label: '짝' }, { key: 'red', label: '빨강' }, { key: 'blue', label: '파랑' }, { key: 'odd', label: '홀' }, { key: 'high', label: '19~36' },
];
export const WHEEL_DOZENS: { key: WheelBet; label: string }[] = [{ key: 'd1', label: '1~12' }, { key: 'd2', label: '13~24' }, { key: 'd3', label: '25~36' }];
/** The numbers a bet covers. */
export function covers(bet: WheelBet): number[] {
  const all = Array.from({ length: 36 }, (_, i) => i + 1);
  if (bet.startsWith('n:')) return [Number(bet.slice(2))];
  if (bet.startsWith('b:')) { const i = WHEEL_BALLS.indexOf(bet.slice(2) as (typeof WHEEL_BALLS)[number]); return i < 0 ? [] : [i + 1, i + 19]; }
  switch (bet) {
    case 'd1': return all.slice(0, 12);
    case 'd2': return all.slice(12, 24);
    case 'd3': return all.slice(24);
    case 'red': return all.filter(n => RED.has(n));
    case 'blue': return all.filter(n => !RED.has(n));
    case 'odd': return all.filter(n => n % 2);
    case 'even': return all.filter(n => !(n % 2));
    case 'low': return all.slice(0, 18);
    case 'high': return all.slice(18);
  }
  return [];
}
/** What a winning bet returns per TP staked (36 / numbers covered). */
export const betMult = (bet: WheelBet) => { const c = covers(bet).length; return c ? 36 / c : 0; };
export const betLabel = (bet: WheelBet, ko: (ball: string) => string = b => BALL_KO[b] ?? b) =>
  bet.startsWith('n:') ? (bet === 'n:0' ? '마스터볼 (0)' : `${bet.slice(2)}번`) : bet.startsWith('b:') ? ko(bet.slice(2)) : [...WHEEL_OUTSIDE, ...WHEEL_DOZENS].find(x => x.key === bet)?.label ?? bet;
/** Everything the table pays back for pocket n. */
export function wheelPay(bets: Record<WheelBet, number>, n: number): number {
  let out = 0;
  for (const [k, v] of Object.entries(bets)) if (v > 0 && covers(k).includes(n)) out += v * betMult(k);
  return Math.round(out);
}
export const spinWheel = (r: () => number = Math.random) => Math.floor(r() * 37);
