// The battle screen's part of a wild battle ended by Roar / Teleport: an event naming who left (for its exit animation),
// ahead of the message. And Hidden Power (Dark here: perfect IVs) gets the Dark TM icon.
import { it, expect } from 'vitest';
import { parseLog } from '../src/game/battle/text';
import { itemSrcs } from '../src/ui/assets';
import type { FeedEvent } from '../src/game/battle/controller';
import { harness, mon } from './switchHarness';

const name = (side: string) => (side === 'p1' ? '잠만보' : '야생 꼬렛');

it('-escape gives the exit animation who left and how, before its line', () => {
  const blown = parseLog(['|-escape|p2a: m0|blown'], name, 'p1');
  expect(blown).toEqual([{ t: 'escape', side: 'p2', slot: 0, index: 0, how: 'blown' }, { t: 'msg', text: '야생 꼬렛은 날려버려졌다!' }]);
  const fled = parseLog(['|-escape|p1a: m0|teleport'], name, 'p1');
  expect(fled[0]).toEqual({ t: 'escape', side: 'p1', slot: 0, index: 0, how: 'teleport' });
});

it('a wild Roar in a real battle reaches the screen as an escape before the end', () => {
  const h = harness({ kind: 'wild', ai: { p2: 1 }, p1: [mon('arcanine', ['roar'])], p2: [mon('rattata', ['tackle'], { level: 20 })] });
  h.ctl.choose('p1', 0, { kind: 'move', slot: 0 });
  const evs = h.evs.p1 as FeedEvent[];
  const esc = evs.findIndex(e => e.t === 'escape');
  expect(evs[esc]).toMatchObject({ t: 'escape', side: 'p2', how: 'blown' });
  expect(esc).toBeLessThan(evs.findIndex(e => e.t === 'end'));
});

it('Hidden Power’s TM is the Dark one', () => {
  expect(itemSrcs('tm:hiddenpower')[0]).toMatch(/tm_dark\.png$/);
  expect(itemSrcs('tm:flamethrower')[0]).toMatch(/tm_fire\.png$/);
});
