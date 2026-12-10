import { describe, it, expect, vi } from 'vitest';
import { HouseHost } from '../src/ui/multi/house';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { FeedEvent, SideRequest } from '../src/game/battle/controller';

describe('배틀하우스 with a friend', () => {
  for (let n = 0; n < 6; n++) it('two players, two Pokemon each, each picks for their own slots ' + n, async () => {
    vi.useFakeTimers();
    const room = { me: 'a', code: 'HOUSE', on: () => () => undefined, send: () => undefined } as never;
    const h = new HouseHost(room, 'A');
    h.handle('b', { t: 'hs-hello', name: 'B' });
    const rng = new Rng(3);
    h.handle('a', { t: 'hs-team', team: ['garchomp', 'pikachu'].map(s => createMon(s, { level: 50, rng })) });
    h.handle('b', { t: 'hs-team', team: ['snorlax', 'starmie'].map(s => createMon(s, { level: 50, rng })) });
    expect(h.ready()).toBe(true);
    h.handle('a', { t: 'hs-start' });
    expect(h.state.phase).toBe('hub');
    expect(h.state.opponent!.team.length).toBe(4);
    let req: SideRequest | null = null;
    h.subscribeLocal((evs: FeedEvent[]) => { for (const e of evs) if (e.t === 'request') req = e.req; });
    h.handle('a', { t: 'hs-fight' });
    vi.advanceTimersByTime(2000);
    const who = new Set<string>();
    for (let i = 0; i < 2000 && h.state.phase === 'battle'; i++) {
      vi.advanceTimersByTime(200); // AI turns and the battle start run on timers
      const r = req as SideRequest | null;
      if (!r || !r.slots.length) continue;
      req = null;
      const taken = new Set<number>();
      for (const slot of r.slots) {
        const owner = r.owners![slot];
        who.add(owner);
        const to = r.team.findIndex((x, i) => !x.fainted && !x.active && !taken.has(i));
        taken.add(to);
        const action = r.forceSwitch ? { kind: 'switch', to } : { kind: 'move', slot: 0, target: 1 };
        h.handle(owner, { t: 'hs-choose', id: h.state.battleId, slot, action });
      }
    }
    if (!['hub', 'done'].includes(h.state.phase)) console.log('STUCK', JSON.stringify(req), (h as any).ctl?.s.battle.log.slice(-8).join('\n'), (h as any).ctl?.s.battle.sides.map((x: any) => x.choice.error));
    expect(['hub', 'done']).toContain(h.state.phase);
    expect(who.has('a') && who.has('b')).toBe(true);
    vi.useRealTimers();
  }, 60_000); // a whole battle on fake timers: slow when the full suite runs in parallel
});
