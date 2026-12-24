// 2026-12 economy pass: expedition places / lengths, spends in the TP 수첩, the sprinkler cap at the smithy, free stakes.
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { PLACE_IDS, LENGTHS, haulOf, haulText } from '../src/game/expedition';
import { payTp, tpSummary } from '../src/game/tp';
import { homeOf, giveItem, MAX_SPRINKLERS, SPRINKLER_PRICE, CROPS, CROP_IDS, PRICE } from '../src/game/home';
import { findRecipe, placeBlock } from '../src/game/forge';
import { CHIPS, chipText } from '../src/ui/components/games/Stake';

describe('파견 원정', () => {
  it('eleven places, each bringing something, longer trips more per hour', () => {
    expect(PLACE_IDS.length).toBe(11);
    for (let k = 1; k < LENGTHS.length; k++) expect(LENGTHS[k]!.mult / LENGTHS[k]!.h).toBeGreaterThan(LENGTHS[k - 1]!.mult / LENGTHS[k - 1]!.h);
    for (const p of PLACE_IDS) {
      const h = haulOf({ id: `x${p}`, place: p, uids: [], sp: ['pikachu', 'pikachu', 'pikachu'], start: 0, h: 12 }, 5);
      expect(haulText(h)).not.toBe('빈손');
    }
  });
});

describe('TP 수첩 지출', () => {
  it('payTp with a source logs the spend', () => {
    const m = { tp: 5000 } as Meta;
    expect(payTp(m, 1200, 'scout')).toBe(true);
    expect(payTp(m, 9999, 'scout')).toBe(false);
    expect(m.tp).toBe(3800);
    expect(tpSummary(m).scout).toBe(-1200);
  });
});

describe('스프링클러', () => {
  it('2,500 TP, and the smithy stops at the cap too', () => {
    expect(SPRINKLER_PRICE).toBe(2500);
    const m = { tp: 0 } as Meta;
    const r = findRecipe('copperspr')!;
    expect(placeBlock(m, r, 'town')).toBeNull();
    giveItem(homeOf(m), 'spr', MAX_SPRINKLERS);
    expect(placeBlock(m, r, 'town')).toMatch(/개까지/);
  });
});

describe('작물 값', () => {
  it('every crop still pays back its seed', () => {
    for (const c of CROP_IDS) {
      const d = CROPS[c];
      if (d.mutant) continue;
      expect(PRICE[c] * d.yield[0] * (d.regrow ? (d.berry ? 3 : 2) : 1)).toBeGreaterThan(d.seed);
    }
  });
});

describe('자유 판돈', () => {
  it('chips from 10 to 100,000 TP', () => {
    expect([...CHIPS]).toEqual([10, 100, 1000, 10000, 100000]);
    expect(CHIPS.map(chipText)).toEqual(['10', '100', '1천', '1만', '10만']);
  });
});
