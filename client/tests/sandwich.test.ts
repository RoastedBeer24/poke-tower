import { describe, expect, it } from 'vitest';
import { make, meal, powers } from '../src/game/sandwich';
import { shinyOdds, BASE_SHINY } from '../src/game/asdalLuck';
import type { Meta } from '../src/game/types';

describe('샌드위치 파워', () => {
  it('finds the powers from what went in', () => {
    expect(powers(['tomato', 'tomato', 'cheese'], [])).toEqual({ type: 'Fire' });
    expect(powers(['tomato', 'cheese'], [])).toEqual({});
    expect(powers(['ham', 'cheese'], ['aspearberry', 'wepearberry'])).toEqual({ exp: true, catch: true });
    expect(powers(['honey', 'lettuce'], ['razzberry', 'oranberry', 'pechaberry']).shiny).toBe(true);
    expect(powers(['honey'], ['oranberry', 'pechaberry', 'cheriberry']).shiny).toBeUndefined();
  });
  it('making one uses the bag, lasts 30 minutes and raises shiny odds', () => {
    const meta = { asdal: { bag: { bread: 1, honey: 1, razzberry: 1, oranberry: 1, pechaberry: 1 } } } as unknown as Meta;
    expect(make(meta, ['honey'], ['razzberry', 'oranberry', 'pechaberry'], 1000)).toBeTruthy();
    expect(meta.asdal!.bag).toEqual({});
    expect(meal(meta, 1000 + 29 * 60_000)?.shiny).toBe(true);
    expect(meal(meta, 1000 + 31 * 60_000)).toBeNull();
    expect(make(meta, ['honey'], [], 2000)).toBeNull();
    meta.asdal!.meal!.until = Date.now() + 60_000;
    expect(shinyOdds(meta, 'pikachu')).toBeCloseTo(BASE_SHINY * 3);
  });
});
