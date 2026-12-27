import { describe, expect, it } from 'vitest';
import { minText, parPay, scorePay, timePay } from '../src/game/games/pay';
import { DOKU_PAR, dokuPay } from '../src/game/games/pokedoku';
import { PIPS_LEVELS, pipsPay } from '../src/game/games/pokepips';
import { PIC_SIZES, picrossPay } from '../src/game/games/picross';
import { SHISEN_PAR, shisenPay } from '../src/game/games/shisen';
import { PEDIA_PAY } from '../src/game/games/pokepedia';
import { TS_PAY } from '../src/game/games/typespeed';
import { CHO_TIMES, choAnswerPay } from '../src/game/games/worddict';
import { RIVALS, rivalPay } from '../src/game/games/pleague';
import { SH_LEVELS, makeStage, shuffleLoss, shufflePay } from '../src/game/games/shuffle';
import { PAY as AUTO_PAY, payMult as autoMult, ROUNDS as AUTO_ROUNDS, HIDDEN_STACKS as AUTO_HIDDEN, LEAK_CAP as AUTO_LEAK_CAP, typesInPlay as autoTypes } from '../src/game/games/auto';
import { HOWTO } from '../src/game/games/howto';

describe('what the machines pay follows the time or the score', () => {
  const boards: [string, number, (s: number) => number][] = [
    ...([3, 6, 9] as const).map(n => [`doku${n}`, DOKU_PAR[n], (s: number) => dokuPay(n, s, false)] as [string, number, (s: number) => number]),
    ...(['normal', 'hard'] as const).map(l => [`pips ${l}`, PIPS_LEVELS[l].par, (s: number) => pipsPay(l, s, false)] as [string, number, (s: number) => number]),
    ...(['s', 'm', 'l'] as const).map(z => [`picross ${z}`, PIC_SIZES[z].par, (s: number) => picrossPay(z, PIC_SIZES[z].time - s)] as [string, number, (s: number) => number]),
    ['shisen', SHISEN_PAR, s => shisenPay(s * 1000, false)],
  ];
  it('timed boards: 140 TP a minute at the usual time, a minute worth 56 TP on every board, never under half', () => {
    for (const [name, par, pay] of boards) {
      expect(pay(par), name).toBe(parPay(par)); expect(pay(par) / (par / 60), name).toBeCloseTo(140, 0);
      if (par >= 240) { expect(pay(par - 60) - pay(par), name).toBe(56); expect(pay(par) - pay(par + 60), name).toBe(56); }
      for (let s = 0; s < par * 2.2; s += 5) expect(pay(s), `${name} ${s}`).toBeGreaterThan(pay(s + 5));
      expect(pay(PIC_SIZES.l.time), name).toBeGreaterThanOrEqual(Math.floor(parPay(par) / 2));
    }
    expect(timePay(60, 0)).toBe(196);
  });
  it('score games: every step counts, none jumps', () => {
    for (let x = 1; x < 28; x++) { const d = scorePay(PEDIA_PAY, x) - scorePay(PEDIA_PAY, x + 1); expect(d).toBeGreaterThan(5); expect(d).toBeLessThan(30); }
    for (let i = 0; i < 20; i++) { const d = scorePay(TS_PAY, (i + 1) / 20) - scorePay(TS_PAY, i / 20); expect(d).toBeGreaterThan(5); expect(d).toBeLessThan(35); }
    for (const t of CHO_TIMES) if (t) expect(choAnswerPay(t, 1, false)).toBeGreaterThan(choAnswerPay(t, 2, false));
    const st = makeStage('hard'); expect(shuffleLoss(st, st.hp)).toBe(0); expect(shuffleLoss(st, 1)).toBeLessThan(shufflePay(st, 0)); expect(shuffleLoss(st, st.hp / 2)).toBe(Math.round(SH_LEVELS.hard.pay * 0.2));
  });
  it('the owner\'s numbers: stadium rematches pay less, the later the more; auto battle', () => {
    const by = (id: string) => RIVALS.find(r => r.id === id)!;
    expect([by('blaine').again, by('blue').again, by('mewtwo').again]).toEqual([700, 850, 1100]);
    RIVALS.forEach((r, i) => { expect(r.again).toBeLessThanOrEqual(r.pay); if (i) expect(r.again).toBeGreaterThan(RIVALS[i - 1]!.again); });
    expect(rivalPay(by('mewtwo'), true, 200, 3, true) - rivalPay(by('mewtwo'), true, 200, 3, false)).toBe(1100);
    for (let l = 2; l <= 10; l++) expect(autoMult(l)).toBeGreaterThan(autoMult(l - 1));
    expect(AUTO_PAY.boss12).toBeGreaterThan(AUTO_PAY.boss6); expect(AUTO_PAY.hidden).toBeGreaterThan(AUTO_PAY.boss12); expect(AUTO_ROUNDS).toBe(12);
  });
  it('the explanations say the same numbers', () => {
    const text = (id: keyof typeof HOWTO) => JSON.stringify(HOWTO[id]);
    for (const n of [`마다 ${AUTO_PAY.round} TP`, `+${AUTO_PAY.clean}`, `정예 라운드 +${AUTO_PAY.elite}`, `6라운드 우두머리 +${AUTO_PAY.boss6}`, `12라운드 우두머리 +${AUTO_PAY.boss12}`, `숨은 라운드 +${AUTO_PAY.hidden}`, `HP 하나마다 ${AUTO_PAY.hp} TP`, `TP를 ${Math.round((autoMult(2) - 1) * 100)}% 더`, `합이 ${AUTO_HIDDEN} 이상`, `많아야 ${AUTO_LEAK_CAP}까지`, `타입 ${['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][autoTypes()]} 가지`]) expect(text('auto'), n).toContain(n);
    for (const n of [3, 6, 9] as const) expect(text('pokedoku')).toContain(`${DOKU_PAR[n] / 60}분에 ${parPay(DOKU_PAR[n]).toLocaleString()}`);
    for (const l of ['normal', 'hard'] as const) expect(text('pokepips')).toContain(`${PIPS_LEVELS[l].par / 60}분에 ${parPay(PIPS_LEVELS[l].par).toLocaleString()}`);
    for (const z of ['s', 'm', 'l'] as const) expect(text('picross')).toContain(`${PIC_SIZES[z].par / 60}분에 ${parPay(PIC_SIZES[z].par).toLocaleString()}`);
    expect(text('shisen')).toContain(`${minText(SHISEN_PAR)}에 ${parPay(SHISEN_PAR)}`);
    for (const t of CHO_TIMES) expect(text('worddict')).toContain(t ? `${t}초 ${Math.round(choAnswerPay(t, t, false))}~${Math.round(choAnswerPay(t, 0, false))}` : `문항마다 ${choAnswerPay(0, 0, false)}`);
    for (const [x, y] of PEDIA_PAY.slice(1)) expect(text('pokepedia')).toMatch(new RegExp(`${x}점(부터)? ${y}`));
    for (const [x, y] of TS_PAY.slice(1)) expect(text('typespeed')).toContain(`${Math.round(x * 100)}%면 ${y}`);
  });
});
