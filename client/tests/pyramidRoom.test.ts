import { describe, expect, it, vi } from 'vitest';
import { PyramidHost } from '../src/ui/multi/pyramidRoom';
import type { RoomClient } from '../src/net/room';

/** A host with an in-memory room: messages from others are handed straight to it. */
function hosted() {
  const sent: { t: string; state?: unknown }[] = [];
  let handler: ((m: { from: string; data: unknown }) => void) | null = null;
  const room = { on: (h: typeof handler) => { handler = h; return () => undefined; }, send: (d: { t: string }) => sent.push(d) } as unknown as RoomClient;
  const host = new PyramidHost(room, 'a', '가람');
  const from = (who: string, data: Record<string, unknown>) => handler!({ from: who, data });
  return { host, from, sent };
}

describe('피라미드 탐사 with friends', () => {
  it('two trainers rent, vote, fight together, and one takes the beaten Pokemon', () => {
    vi.useFakeTimers();
    const { host, from } = hosted();
    const st = () => host.state;
    expect(st().phase).toBe('lobby');
    from('b', { t: 'pyr-hello', name: '보라' });
    expect(st().players).toEqual(['a', 'b']);
    from('b', { t: 'pyr-start' });                       // only the host starts
    expect(st().phase).toBe('lobby');
    from('a', { t: 'pyr-start' });
    expect(st().phase).toBe('rent');
    expect(st().offers.a).toHaveLength(3);
    expect(st().offers.b![0]!.uid).not.toBe(st().offers.a![0]!.uid);
    from('a', { t: 'pyr-rent', i: 1 });
    expect(st().phase).toBe('rent');                      // waits for b
    from('b', { t: 'pyr-rent', i: 2 });
    expect(st().phase).toBe('fork');
    expect(st().rentals.b!.species).toBe(st().offers.b![2]!.species);
    // A tie goes the host's way.
    from('a', { t: 'pyr-vote', i: 1 });
    from('b', { t: 'pyr-vote', i: 0 });
    expect(st().phase).toBe('battle');
    expect(st().chamber).toBe(st().adv!.forks[0]![1]!.species);
    const seats = st().view!.members;
    expect(seats.map(m => [m.id, m.bot])).toEqual([['a', false], ['b', false], ['bot0', true], ['bot1', true]]);
    // The chamber is won: b asks first and gets it; a carries on.
    (host as unknown as { ended(won: boolean): void }).ended(true);
    expect(st().phase).toBe('won');
    const won = st().won!;
    from('b', { t: 'pyr-take' });
    from('a', { t: 'pyr-take' });                         // too late
    expect(st().taken).toBe('b');
    expect(st().rentals.b!.species).toBe(won.species);
    expect(st().phase).toBe('won');
    from('a', { t: 'pyr-next' });
    expect(st().phase).toBe('fork');
    expect(st().adv!.depth).toBe(1);
    // b leaves: the vote no longer waits for them.
    from('a', { t: 'pyr-vote', i: 0 });
    expect(st().phase).toBe('fork');
    host.members(['a']);
    expect(st().players).toEqual(['a']);
    expect(st().phase).toBe('battle');
    host.stop();
    vi.useRealTimers();
  });

  it('a lost chamber ends the adventure for everyone', () => {
    vi.useFakeTimers();
    const { host, from } = hosted();
    from('a', { t: 'pyr-start' });
    from('a', { t: 'pyr-rent', i: 0 });
    from('a', { t: 'pyr-vote', i: 0 });
    (host as unknown as { ended(won: boolean): void }).ended(false);
    expect(host.state.phase).toBe('end');
    expect(host.state.adv!.over).toBe('lost');
    host.stop();
    vi.useRealTimers();
  });
});
