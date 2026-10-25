import { it, expect } from 'vitest';
import { parseLog } from '../src/game/battle/text';

const kinds = (lines: string[]) => parseLog(lines, () => '테스트').filter(e => e.t === 'gimmick' || e.t === 'forme').map(e => (e.t === 'gimmick' ? `g:${e.kind}` : 'forme'));

it('gimmick effects come right before the change they show', () => {
  expect(kinds(['|detailschange|p1a: m0|Charizard-Mega-X, L50, M', '|-mega|p1a: m0|Charizard|Charizardite X'])).toEqual(['g:mega', 'forme']);
  expect(kinds(['|-terastallize|p2a: m0|Water'])).toEqual(['g:tera', 'forme']);
  expect(kinds(['|-start|p1a: m0|Dynamax', '|-end|p1a: m0|Dynamax'])).toEqual(['g:dmax', 'forme', 'g:dmaxEnd', 'forme']);
  expect(kinds(['|-zpower|p1a: m0'])).toEqual(['g:zpower']);
  expect(kinds(['|detailschange|p1a: m0|Groudon-Primal, L50'])).toEqual(['g:primal', 'forme']);
});
