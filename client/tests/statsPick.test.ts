import { describe, expect, it } from 'vitest';
import { nearPlaces, toldWild } from '../src/game/worldMap';
import { CARD_GAMES, GAMES, MACHINE_GAMES, PUZZLE_GAMES, QUIZ_GAMES, inPick, type GameId } from '../src/game/games/common';
import { gameSpot } from '../src/game/quickSpots';
import { emptyMeta } from '../src/ui/save';
import { homeOf, tick } from '../src/game/home';

describe('출몰 알림: near you only (owner\'s call, 2026-12)', () => {
  const w = [{ map: 'asdal/forest', sp: 'a', shiny: true }, { map: 'asdal/volcano', sp: 'b', shiny: true }, { map: 'asdal/volcano', sp: 'c', legend: true }, { map: 'asdal/volcano', sp: 'd', alpha: true }, { map: 'mauville', sp: 'e', legend: true }];
  it('tells shinies and legends of the place you are in and its neighbours', () => {
    expect([...nearPlaces('mart')].sort()).toEqual(['asdal/beach', 'asdal/forest', 'asdal/underground', 'mauville']);
    expect(toldWild('corner', w).map(x => [x.sp, !!x.shiny])).toEqual([['a', true], ['b', false], ['d', false], ['e', false]]);
    expect(toldWild('asdal/forest', w)).toEqual(w);
    expect(w[1]!.shiny).toBe(true);
  });
});
describe('카드 창구 · 퍼즐', () => {
  it('every machine game is still offered exactly once', () => {
    const shown = [...MACHINE_GAMES.filter(i => !inPick(i)), ...QUIZ_GAMES.filter(i => !inPick(i)), ...PUZZLE_GAMES] as GameId[];
    expect([...shown].sort()).toEqual((Object.keys(GAMES) as GameId[]).filter(i => GAMES[i].machine).sort());
    expect(new Set(CARD_GAMES.map(i => gameSpot(i).where)).size).toBe(1);
    expect(new Set(PUZZLE_GAMES.map(i => gameSpot(i).where))).toEqual(new Set(['게임코너 퍼즐 게임기']));
  });
});
it('a finished 가공기 batch is counted once', () => {
  const m = emptyMeta(), h = homeOf(m);
  h.machines = [{ p: 'butter', end: 1, id: 'x' }, { p: 'butter', end: Date.now() + 9e6, id: 'y' }] as typeof h.machines;
  tick(m); tick(m);
  expect(Object.values(m.useLog ?? {}).map(r => r.batch)).toEqual([1]);
});
