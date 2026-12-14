import { describe, expect, it } from 'vitest';
import { shanten, waits, scoreHand, mjNew, mjDraw, aiDiscard, mjDiscard, canTsumo, canRon, nextTurn, endDraw, riichiDiscards, seeDiscard } from '../src/game/games/mahjong';
import { handScore, cmpScore, equity, dealerAct } from '../src/game/games/holdem';
import { bjValue, bjReturn, dealerPlay, canSplit } from '../src/game/games/blackjack';
import { vfBoard, vfHints, vfCoins, vfCleared, vfNextLevel } from '../src/game/games/voltorb';
import { makeRace, runRace } from '../src/game/games/race';
import { judge, hlPot, statOf } from '../src/game/games/highlow';
import { memDeck } from '../src/game/games/memory';
import { blockedWhy, payOut, startPlay, GAMES, winLeft, stakeMore } from '../src/game/games/common';
import type { PCard } from '../src/game/games/cards';
import type { Meta } from '../src/game/types';

// m = 만 (0-8), p = 통 (9-17), s = 삭 (18-26), z = 동남서북백발중 (27-33)
const T = (str: string) => { const out: number[] = []; for (const g of str.match(/\d+[mpsz]/g)!) { const base = { m: 0, p: 9, s: 18, z: 27 }[g.at(-1) as 'm']; for (const d of g.slice(0, -1)) out.push(base + Number(d) - 1); } return out; };
const C = (s: string): PCard[] => s.split(' ').map(x => ({ r: 'TJQKA'.includes(x[0]!) ? 10 + 'TJQKA'.indexOf(x[0]!) : Number(x[0]), s: x[1] as PCard['s'] }));

describe('마작', () => {
  it('shanten and waits', () => {
    expect(shanten(T('123m456p789s11z555z'))).toBe(-1);
    expect(shanten(T('123m456p789s1z555z'))).toBe(0);
    expect(waits(T('123m456p789s1z555z'))).toEqual([27]);
    expect(waits(T('23m456p789s11z555z'))).toEqual([0, 3]);
    expect(shanten(T('1122m3344p5566s7z'))).toBe(0); // 치또이쯔 텐파이
    expect(shanten(T('19m19p19s1234567z'))).toBe(0); // 국사 13면
    expect(shanten(T('147m258p369s1234z'))).toBeGreaterThanOrEqual(5);
  });
  it('yaku', () => {
    const ctx = { tsumo: false, riichi: false, seat: 1, dora: [33] };
    // 탕야오 + 핑후 (ryanmen 4-7m)
    const tp = scoreHand(T('234567m234p67899s'), { ...ctx, win: 23 });
    expect(tp?.yaku.map(y => y.name)).toEqual(expect.arrayContaining(['핑후']));
    // no yaku: ron without riichi on a plain hand
    expect(scoreHand(T('123m456p789s11z555p'), { ...ctx, win: 13 })).toBeNull();
    expect(scoreHand(T('123m456p789s11z555p'), { ...ctx, win: 13, riichi: true })?.han).toBeGreaterThanOrEqual(1);
    // 청일색
    expect(scoreHand(T('11123456788899m'), { ...ctx, win: 4 })?.yaku.some(y => y.name === '청일색')).toBe(true);
    // 치또이쯔
    expect(scoreHand(T('1122m3344p5566s77z'), { ...ctx, win: 33 })?.yaku.some(y => y.name === '치또이쯔')).toBe(true);
    // 국사무쌍
    expect(scoreHand(T('19m19p19s12345677z'), { ...ctx, win: 33 })?.yakuman).toBe(true);
    // 역패 중
    expect(scoreHand(T('123m456p789s11z777z'), { ...ctx, win: 33 })?.yaku.some(y => y.name === '역패 중')).toBe(true);
  });
  it('yakuman and double riichi', () => {
    const ctx = { tsumo: false, riichi: false, seat: 1, dora: [33] };
    const names = (h: string, win: number, extra = {}) => scoreHand(T(h), { ...ctx, win, ...extra });
    expect(names('11122233344455z', 28)?.yaku.map(y => y.name)).toContain('자일색');
    expect(names('111999m111999p11s', 18)?.yaku.map(y => y.name)).toContain('청노두');
    expect(names('22334466888s666z', 32)?.yaku.map(y => y.name)).toContain('녹일색');
    expect(names('11123455678999m', 4)?.yaku.map(y => y.name)).toContain('구련보등');
    const ankou = names('111m222p333s444s55z', 31, { tsumo: true });
    expect(ankou?.yakuman && ankou.yaku.some(y => y.name === '스안커')).toBe(true);
    expect(names('555666777z123m11p', 9)?.yaku.map(y => y.name)).toContain('대삼원');
    expect(names('111222333444z11m', 0)?.yaku.map(y => y.name)).toContain('대사희');
    expect(names('11122233344z123m', 30)?.yaku.map(y => y.name)).toContain('소사희');
    expect(names('222m222p222s789m11z', 27, { riichi: true })?.yaku.map(y => y.name)).toContain('삼색동각');
    const dbl = names('234567m234p67899s', 23, { riichi: true, doubleRiichi: true });
    expect(dbl?.yaku.find(y => y.name === '더블 리치')?.han).toBe(2);
    const ten = names('123m456p789s11z555z', 27, { tsumo: true, first: true, seat: 0 });
    expect(ten?.yakuman && ten.yaku.some(y => y.name === '천화')).toBe(true);
    // a yakuman reading always beats a non-yakuman one
    expect(names('11223344556677z', 33)?.yakuman).toBe(true);
  });
  it('a seat that lets its winning tile pass is in furiten', () => {
    const s = mjNew(() => 0.4);
    s.hands[2] = T('123m456p789s1z555z');
    seeDiscard(s, 2, 29);
    expect(s.passed?.[2]).toBeFalsy();
    seeDiscard(s, 2, 27);
    expect(canRon(s, 2, 27)).toBeNull();
  });
  it('a whole hand of AIs ends (win or draw)', () => {
    for (let g = 0; g < 8; g++) {
      const s = mjNew();
      s.turn = 0;
      let guard = 0;
      while (!s.over && guard++ < 200) {
        if (!mjDraw(s)) { endDraw(s); break; }
        const seat = s.turn;
        if (canTsumo(s, seat)) { s.over = { winner: seat, tsumo: true }; break; }
        const d = aiDiscard(s, seat);
        if (d.riichi) expect(riichiDiscards(s, seat)).toContain(d.tile);
        const tile = mjDiscard(s, d.tile, d.riichi);
        for (let k = 1; k < 4 && !s.over; k++) if (canRon(s, (seat + k) % 4, tile)) s.over = { winner: (seat + k) % 4, from: seat };
        nextTurn(s);
      }
      expect(s.over).toBeTruthy();
      expect(s.hands.every(h => h.length === 13)).toBe(true);
    }
  });
});

describe('텍사스 홀덤', () => {
  it('ranks hands', () => {
    expect(handScore(C('As Ks Qs Js Ts 2d 3c'))[0]).toBe(8);
    expect(handScore(C('As 2s 3d 4h 5c 9d 9c'))[0]).toBe(4); // wheel
    expect(cmpScore(handScore(C('Ah Ad Kc Kd 2s 3s 4c')), handScore(C('Qh Qd Jc Jd As 3s 4c')))).toBeGreaterThan(0);
    expect(handScore(C('2h 2d 2c 9d 9s 3s 4c'))[0]).toBe(6);
    expect(handScore(C('2h 5h 8h Th Kh 3s 4c'))[0]).toBe(5);
  });
  it('equity and the dealer', () => {
    expect(equity(C('As Ad'), [], 400)).toBeGreaterThan(0.75);
    expect(equity(C('7c 2d'), [], 400)).toBeLessThan(0.45);
    expect(['fold', 'check', 'call', 'bet', 'raise']).toContain(dealerAct({ hole: C('As Ad'), board: [], toCall: 5, pot: 15, raises: 1, street: 0 }));
  });
});

describe('블랙잭', () => {
  it('values and returns', () => {
    expect(bjValue(C('As 6d'))).toEqual({ total: 17, soft: true });
    expect(bjValue(C('As 6d 9c')).total).toBe(16);
    expect(bjReturn(C('As Kd'), 10, C('9s 8d'), { natural: true })).toBe(25);
    expect(bjReturn(C('Ts 8d'), 10, C('9s 8d'))).toBe(20);
    expect(bjReturn(C('Ts 7d'), 10, C('9s 8d'))).toBe(10);
    expect(bjReturn(C('Ts 7d 9h'), 10, C('9s 8d'))).toBe(0);
    expect(bjValue(dealerPlay(C('As 6d'), () => C('Kc')[0]!)).total).toBe(17);
    expect(canSplit(C('Ks Qd'))).toBe(true);
  });
});

describe('볼토리 뒤집기 / 레이스 / 하이로우 / 짝 맞추기', () => {
  it('voltorb boards follow the level table', () => {
    const b = vfBoard(1);
    expect(b.length).toBe(25);
    expect(b.filter(c => c === 0).length).toBe(6);
    const h = vfHints(b);
    expect(h.rows.reduce((a, x) => a + x.sum, 0)).toBe(b.reduce<number>((a, c) => a + c, 0));
    const open = b.map(c => c >= 2);
    expect(vfCleared(b, open)).toBe(true);
    expect(vfCoins(b, open)).toBeGreaterThan(1);
    expect(vfNextLevel(3, false, 1)).toBe(1);
    expect(vfNextLevel(3, true, 9)).toBe(4);
  });
  it('race odds keep a house edge', () => {
    const rs = makeRace();
    expect(rs).toHaveLength(5);
    const ret = rs.reduce((a, x) => a + 1 / x.odds, 0);
    expect(ret).toBeGreaterThan(1); // the book adds up to more than 100%
    expect(runRace(rs).winner).toBeGreaterThanOrEqual(0);
  });
  it('high-low and memory', () => {
    expect(judge(50, 80, 'high')).toBe('right');
    expect(judge(50, 50, 'low')).toBe('tie');
    expect(hlPot(3)).toBeGreaterThan(hlPot(2));
    expect(statOf('pikachu', 'spe')).toBe(90);
    const d = memDeck();
    expect(d).toHaveLength(20);
    expect(new Set(d).size).toBe(10);
  });
  it('daily caps', () => {
    const meta = { tp: 1000 } as Meta;
    expect(blockedWhy(meta, 'blackjack', 50)).toBe('');
    startPlay(meta, 'blackjack', 50);
    expect(meta.tp).toBe(950);
    expect(payOut(meta, 'blackjack', 99999)).toBe(GAMES.blackjack.cap + 50);
    expect(winLeft(meta, 'blackjack')).toBe(0);
    // Past the cap the game goes on as practice: nothing staked, nothing paid, even with no TP.
    meta.tp = 0;
    expect(blockedWhy(meta, 'blackjack', 50)).toBe('');
    startPlay(meta, 'blackjack', 50);
    expect(meta.tp).toBe(0);
    expect(stakeMore(meta, 'blackjack', 50)).toBe(true);
    expect(meta.tp).toBe(0);
    expect(payOut(meta, 'blackjack', 500)).toBe(0);
    // A new round of a game still under its cap is a paid one again.
    expect(blockedWhy(meta, 'race', 50)).toBe('TP가 모자라요.');
    meta.tp = 100;
    startPlay(meta, 'race', 50);
    expect(meta.tp).toBe(50);
    expect(payOut(meta, 'race', 200)).toBe(200);
  });
});

describe('open rounds (seat) and furiten after a pass', () => {
  it('a round left open is paid once, within the cap', async () => {
    const { setSeat, settleSeat, startPlay, payOut } = await import('../src/game/games/common');
    const m = { tp: 1000 } as unknown as import('../src/game/types').Meta;
    startPlay(m, 'blackjack', 100);
    setSeat(m, 'blackjack', 250);
    expect(settleSeat(m)).toEqual({ id: 'blackjack', paid: 250 });
    expect(settleSeat(m)).toBeNull();
    expect(m.tp).toBe(1150);
    setSeat(m, 'race', 50);
    payOut(m, 'race', 50); // a normal payout clears the note
    expect(m.games!.seat).toBeUndefined();
  });
  it('passing a ron makes the seat furiten until its own discard (for good in riichi)', async () => {
    const mj = await import('../src/game/games/mahjong');
    const s = mj.mjNew(() => 0.3);
    expect(s.passed?.[0]).toBeFalsy();
    mj.passRonFuriten(s, 0);
    expect(mj.furiten(s, 0)).toBe(true);
    s.turn = 0; s.drawn = null;
    mj.mjDiscard(s, s.hands[0]![0]!);
    expect(s.passed![0]).toBe(false);
    s.riichi[0] = 0;
    mj.passRonFuriten(s, 0);
    mj.mjDiscard(s, s.hands[0]![0]!);
    expect(mj.furiten(s, 0)).toBe(true);
  });
});

describe('cap carry-over', () => {
  it('pays the part a cap cut off at the next reset', async () => {
    const { payOut, GAMES } = await import('../src/game/games/common');
    const { settleCarry, carryTotal, today } = await import('../src/game/tp');
    const meta = { tp: 0 } as unknown as import('../src/game/types').Meta;
    const cap = GAMES.memory.cap;
    expect(payOut(meta, 'memory', cap + 500)).toBe(cap);
    expect(carryTotal(meta)).toBe(500);
    expect(settleCarry(meta)).toBe(0); // not before the reset
    expect(settleCarry(meta, today() + 1)).toBe(500);
    expect(meta.tp).toBe(cap + 500);
    expect(meta.tpCarry).toBeUndefined();
  });
});
