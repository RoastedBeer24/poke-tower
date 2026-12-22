// TP 벌이 점검: what each TP source pays a day and per minute of play, with a sensible (not perfect) player.
// Slow, opt-in: TPBAL=1 npx vitest run tests/tpEconomy.test.ts  (prints the table used in docs/tp-economy.md)
import { describe, it } from 'vitest';
import { vfBoard, vfHints, vfCoins, vfCleared, vfNextLevel, vfTp } from '../src/game/games/voltorb';
import { memDeck, memPrize, MEM_STAKE } from '../src/game/games/memory';
import { hlPot, HL_MAX, HL_STAKE, randomMon, randomStat, statOf, STATS, type Stat } from '../src/game/games/highlow';
import { GAMES } from '../src/game/games/common';
import { slotReturn, BETS } from '../src/game/corner';
import { FINDS } from '../src/game/dig';
import { RECIPES, salePrice } from '../src/game/forge';
// No daily caps since 2026-12 (owner's call): these are a day's typical play, as the old caps were.
const SPINS_PER_DAY = 300, SELL_PER_DAY = 60, BOARD_TP_CAP = 20000;
const QUIZ_PER_DAY = 100, QUIZ_WON = 10; // ui/components/Quiz.tsx (a UI module: not importable here)
import { FACILITIES, winBp } from '../src/game/facility/facility';
import { ALL_SPECIES, species } from '../src/game/dex';

const run = process.env.TPBAL ? describe : describe.skip;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

/** One Voltorb Flip round by a careful player: flips safe lines first, skips lines that can only hold 1s, otherwise the
 *  least risky cell; cashes out once the next flip is riskier than `quitAt`. Returns [tp, cleared, flipped]. */
function vfRound(level: number, quitAt = 0.3): [number, boolean, number] {
  const b = vfBoard(level), h = vfHints(b), open: boolean[] = new Array(25).fill(false);
  const line = (i: number) => [Math.floor(i / 5), 5 + (i % 5)];
  const cellsOf = (l: number) => (l < 5 ? [0, 1, 2, 3, 4].map(x => l * 5 + x) : [0, 1, 2, 3, 4].map(y => y * 5 + (l - 5)));
  const hint = (l: number) => (l < 5 ? h.rows[l]! : h.cols[l - 5]!);
  let flipped = 0;
  for (;;) {
    if (vfCleared(b, open)) return [vfTp(vfCoins(b, open)), true, flipped];
    // per line: voltorbs and points left among the unopened cells
    const left = (l: number) => { const cs = cellsOf(l).filter(i => !open[i]); const vol = hint(l).volt; const pts = hint(l).sum - cellsOf(l).filter(i => open[i]).reduce((a, i) => a + b[i]!, 0); return { n: cs.length, vol, pts }; };
    const useless = (l: number) => { const x = left(l); return x.pts <= x.n - x.vol; }; // only 1s (and voltorbs) left
    let best = -1, risk = 2;
    for (let i = 0; i < 25; i++) {
      if (open[i]) continue;
      const [r, c] = line(i);
      if (useless(r!) || useless(c!)) continue;
      const lr = left(r!), lc = left(c!);
      const p = Math.max(lr.vol / lr.n, lc.vol / lc.n);
      if (p < risk) { risk = p; best = i; }
    }
    if (best < 0) return [vfTp(vfCoins(b, open)), true, flipped];
    const coins = vfCoins(b, open);
    if (coins > 0 && risk > quitAt) return [vfTp(coins), false, flipped];
    open[best] = true; flipped++;
    if (b[best] === 0) return [0, false, flipped];
  }
}

/** Memory with a perfect memory: misses on a 20-card board. */
function memMisses(): number {
  const d = memDeck(), seen = new Map<string, number>(), gone = new Set<number>();
  let misses = 0;
  const known = (i: number) => { seen.set(d[i] + ':' + i, i); };
  const pairKnown = () => { const by: Record<string, number[]> = {}; for (const [k, i] of seen) { if (gone.has(i)) continue; (by[k.split(':')[0]!] ??= []).push(i); } return Object.values(by).find(v => v.length === 2); };
  while (gone.size < d.length) {
    const p = pairKnown();
    if (p) { gone.add(p[0]!); gone.add(p[1]!); continue; }
    const fresh = d.map((_, i) => i).filter(i => !gone.has(i) && ![...seen.values()].includes(i));
    const a = fresh[0]!; known(a);
    const match = [...seen.entries()].find(([k, i]) => i !== a && !gone.has(i) && k.split(':')[0] === d[a]);
    if (match) { gone.add(a); gone.add(match[1]); continue; }
    const bIdx = fresh[1]!; known(bIdx);
    if (d[bIdx] === d[a]) { gone.add(a); gone.add(bIdx); continue; }
    misses++;
  }
  return misses;
}

/** High-low: guess the likelier side from the stat's distribution, stop when going on is worth less than the pot. */
function hlRound(dist: Record<Stat, number[]>): number {
  let streak = 0, cur = randomMon();
  for (;;) {
    const st = randomStat(), v = statOf(cur, st), all = dist[st];
    const hi = all.filter(x => x > v).length / all.length, lo = all.filter(x => x < v).length / all.length;
    const p = Math.max(hi, lo), tie = 1 - hi - lo;
    const pot = streak ? hlPot(streak) : 0;
    if (streak >= HL_MAX || (streak && (p + tie) * hlPot(streak + 1) <= pot)) return pot - HL_STAKE;
    const nx = randomMon(Math.random, cur), w = statOf(nx, st);
    if (w === v) { cur = nx; continue; }
    if ((w > v) !== (hi >= lo)) return -HL_STAKE;
    streak++; cur = nx;
  }
}

// Rounds in a typical day (there is no limit on plays any more: only the TP cap).
const PLAYS = { voltorb: 12, memory: 6, race: 20, highlow: 10, holdem: 4, blackjack: 30, mahjong: 6 };

run('TP economy', () => {
  it('prints what each source pays', () => {
    const rows: [string, string, number, number, string][] = []; // name, cap note, TP/day (full use), minutes/day, note
    // 볼토리 뒤집기: levels carry over; 12 rounds a day.
    {
      for (const q of [0.2, 0.3, 0.45]) {
        let lv = 1; const days: number[] = [];
        for (let d = 0; d < 300; d++) { let net = 0; for (let k = 0; k < PLAYS.voltorb; k++) { const [tp, won, f] = vfRound(lv, q); net += tp; lv = vfNextLevel(lv, won, f); } days.push(Math.min(GAMES.voltorb.cap, net)); }
        rows.push([`볼토리 뒤집기 (위험 ${q * 100}%까지)`, `${PLAYS.voltorb}판 · 순이익 ${GAMES.voltorb.cap}`, mean(days), PLAYS.voltorb * 1.5, '판돈 없음']);
      }
    }
    {
      const per = mean(Array.from({ length: 2000 }, () => memPrize(memMisses()) - MEM_STAKE));
      rows.push(['짝 맞추기', `${PLAYS.memory}판 · ${GAMES.memory.cap}`, Math.min(GAMES.memory.cap, per * PLAYS.memory), PLAYS.memory * 2, `완벽한 기억 기준 판당 ${per.toFixed(0)}`]);
    }
    {
      const pool = ALL_SPECIES.filter(id => !species(id).forme);
      const dist = Object.fromEntries(STATS.map(s => [s, pool.map(id => statOf(id, s))])) as Record<Stat, number[]>;
      const per = mean(Array.from({ length: 20000 }, () => hlRound(dist)));
      rows.push(['도감 하이로우', `${PLAYS.highlow}판 · ${GAMES.highlow.cap}`, Math.min(GAMES.highlow.cap, per * PLAYS.highlow), PLAYS.highlow * 1, `확률대로 고르면 판당 ${per.toFixed(0)}`]);
    }
    rows.push(['포켓몬 레이스', `${PLAYS.race}판 · ${GAMES.race.cap}`, PLAYS.race * 100 * (0.88 - 1), PLAYS.race * 0.7, '환급률 88% (100 TP씩)']);
    rows.push(['블랙잭', `${PLAYS.blackjack}판 · ${GAMES.blackjack.cap}`, PLAYS.blackjack * 100 * -0.005, PLAYS.blackjack * 0.6, '기본 전략 기준 -0.5% (100 TP씩)']);
    rows.push(['텍사스 홀덤', `${PLAYS.holdem}판 · ${GAMES.holdem.cap}`, NaN, PLAYS.holdem * 6, '실력에 따라 다름']);
    rows.push(['마작', `${PLAYS.mahjong}판 · ${GAMES.mahjong.cap}`, NaN, PLAYS.mahjong * 10, '실력에 따라 다름']);
    rows.push(['슬롯', `${SPINS_PER_DAY}회`, SPINS_PER_DAY * BETS[BETS.length - 1] * (slotReturn() - 1), SPINS_PER_DAY * 0.1, `환급률 ${(slotReturn() * 100).toFixed(0)}%`]);
    rows.push(['퀴즈', `${QUIZ_PER_DAY}문제`, QUIZ_PER_DAY * QUIZ_WON, QUIZ_PER_DAY * 0.3, '']);
    // 발굴: no daily limit, the walls grow back (game/mine.ts): an hour of digging, about two minutes a wall; a wall gives
    // about three finds (the ones with a TP price only).
    {
      const tot = FINDS.reduce((a, f) => a + f.weight, 0);
      const ev = FINDS.reduce((a, f) => a + f.weight * ('sell' in f.reward ? f.reward.sell : 0), 0) / tot;
      rows.push(['발굴 (보물만)', '없음 (벽이 다시 생김)', 30 * 3 * ev, 60, `한 시간에 벽 30개, 보물 1개 평균 ${ev.toFixed(0)} (구슬·광석은 따로)`]);
    }
    // 대장간: the counter (SELL_PER_DAY, +3 per 단골손님 rank) with the best piece made only from ore the smithy sells
    // (iron / copper / coal), plus today's three orders and two repairs.
    {
      const BUY: Record<string, number> = { iron: 25, copper: 30, coal: 10 };
      const buyable = RECIPES.filter(r => !r.held && !r.key && r.price && Object.keys(r.needs).every(o => BUY[o]));
      for (const [lv, g, perks, name] of [[0, 1, 0, '견습 · 좋음'], [2, 2, 0, '일꾼 · 훌륭함'], [4, 3, 2, '명장 · 명품 · 흥정2 단골2']] as const) {
        const cost = (r: (typeof RECIPES)[number]) => Object.entries(r.needs).reduce((a, [o, n]) => a + BUY[o]! * (n ?? 0), 0) * (perks ? 0.8 : 1);
        const best = buyable.filter(r => r.level <= lv).map(r => ({ r, net: salePrice(r, g) * (1 + 0.1 * perks) - cost(r) })).sort((a, b) => b.net - a.net)[0]!;
        const sells = SELL_PER_DAY + 30 * perks;
        const ord = BOARD_TP_CAP;   // a day's worth of board orders
        rows.push([`대장간 (${name})`, `판매 ${sells} + 의뢰 상한`, sells * best.net + ord, (sells + 5) * 1.2, `판매대 ${best.r.name} 개당 순이익 ${best.net.toFixed(0)} (산 광석)`]);
      }
    }
    // 배틀타워: a 21-win run (three sets) and one at 49 wins.
    for (const n of [7, 21, 49]) {
      const tp = Array.from({ length: n }, (_, i) => winBp(FACILITIES.tower, i + 1)).reduce((a, b) => a + b, 0);
      rows.push([`배틀타워 ${n}연승`, '제한 없음', tp, n * 4, `1분당 ${(tp / (n * 4)).toFixed(0)}`]);
    }
    for (const [st, asc] of [[10, 0], [10, 10], [5, 0]] as const) {
      const tp = Math.round((st * 1200 + (st === 10 ? 6000 : 0)) * (1 + asc * 0.1));
      rows.push([`등반 ${st}스테이지${st === 10 ? ' 클리어' : ''}${asc ? ` (승천 ${asc})` : ''}`, '제한 없음', tp, st * 18, `1분당 ${(tp / (st * 18)).toFixed(1)}`]);
    }
    console.log('\n' + rows.map(r => `| ${r[0]} | ${r[1]} | ${Number.isNaN(r[2]) ? '?' : Math.round(r[2])} | ${Math.round(r[3])} | ${Number.isNaN(r[2]) ? '?' : (r[2] / r[3]).toFixed(1)} | ${r[4]} |`).join('\n'));
  }, 600000);
});
