import { describe, expect, it, vi } from 'vitest';
import { createMon } from '../src/game/mon';
import type { Meta } from '../src/game/types';
import type { FeedEvent, SideRequest } from '../src/game/battle/controller';

type Mod = typeof import('../src/ui/multi/together');
type Msg = { from: string; data: { t: string; [k: string]: unknown } };

/** Two players' copies of the module, joined by an in-memory room. */
async function pair(): Promise<[Mod, Mod, { me: string }[]]> {
  vi.resetModules();
  const A = await import('../src/ui/multi/together');
  vi.resetModules();
  const B = await import('../src/ui/multi/together');
  const hs: Record<string, Set<(m: Msg) => void>> = { a: new Set(), b: new Set() };
  const room = (me: string, other: string) => ({
    me,
    on: (h: (m: Msg) => void) => { hs[me].add(h); return () => { hs[me].delete(h); }; },
    send: (data: Msg['data'], to?: string) => { setTimeout(() => hs[to ?? other].forEach(h => h({ from: me, data })), 0); },
  });
  return [A, B, [room('a', 'b'), room('b', 'a')]];
}
const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));

/** Pick for my own slots: the first move at the first foe, or the first Pokemon left to send in. */
function autoPlay(M: Mod, me: string) {
  return (evs: FeedEvent[]) => {
    for (const e of evs) {
      if (e.t !== 'request' || !e.req) continue;
      const req = e.req as SideRequest;
      for (const slot of req.slots) {
        if (req.owners?.[slot] !== me) continue;
        if (req.forceSwitch) {
          const to = req.team.find(t => !t.fainted && !t.active);
          M.tgChoose(slot, to ? { kind: 'switch', to: to.index } : { kind: 'pass' });
        } else M.tgChoose(slot, { kind: 'move', slot: 0, target: 1 });
      }
    }
  };
}

describe('함께 걷기', () => {
  it('two partners beat a trainer together and each save takes its own part', async () => {
    const [A, B, [ra, rb]] = await pair();
    const teamA = [createMon('garchomp', { level: 60, moves: ['earthquake'] }), createMon('lucario', { level: 60, moves: ['aurasphere'] })];
    const teamB = [createMon('metagross', { level: 60, moves: ['meteormash'] })];
    let bStarted = false;
    A.bindTogether(ra as never, { invited: () => undefined, called: () => null, started: () => undefined });
    B.bindTogether(rb as never, { invited: (from, name) => B.accept(from, name, '비'), called: () => teamB.map(m => ({ ...structuredClone(m), owner: 'b' })), started: () => { bStarted = true; } });
    A.invite('b', '에이');
    await tick();
    expect(A.partner()?.id).toBe('b');
    expect(B.partner()?.id).toBe('a');

    const trainer = { id: 'r1_youngster', name: '민수', title: '반바지 꼬마', sprite: 'youngster', team: [['zigzagoon', 10], ['wurmple', 10]] as [string, number][] };
    const ok = await A.callPartner('a', '에이', teamA.map(m => ({ ...structuredClone(m), owner: 'a' })), trainer, undefined, null);
    expect(ok).toBe(true);
    await tick();
    expect(bStarted).toBe(true);
    expect(A.currentBattle()?.team.map(m => m.owner)).toEqual(['a', 'b', 'a']);

    A.tgSubscribe(autoPlay(A, 'a'));
    B.tgSubscribe(autoPlay(B, 'b'));
    for (let i = 0; i < 200 && !(A.currentBattle() && B.currentBattle() && B.currentFinal()); i++) await tick(50);
    const fa = A.currentFinal(), fb = B.currentFinal();
    expect(fa?.won).toBe(true);
    expect(fb).toEqual(fa);

    // B's save: its own Metagross's HP, the trainer marked beaten, a prize.
    const meta = { storage: { mons: teamB.map(m => structuredClone(m)) }, asdal: { money: 0, flags: [] }, caught: [], seen: [] } as unknown as Meta;
    const notes: string[] = [];
    B.tgApply(meta, 'b', B.currentBattle()!, fb!, () => undefined, notes);
    expect(meta.asdal!.flags).toContain('t:r1_youngster');
    expect(meta.asdal!.money).toBeGreaterThan(0);
  }, 30000);

  it('a partner who cannot fight now makes it a solo battle', async () => {
    const [A, B, [ra, rb]] = await pair();
    A.bindTogether(ra as never, { invited: () => undefined, called: () => null, started: () => undefined });
    B.bindTogether(rb as never, { invited: (from, name) => B.accept(from, name, '비'), called: () => null, started: () => undefined });
    A.invite('b', '에이');
    await tick();
    const ok = await A.callPartner('a', '에이', [createMon('garchomp', { level: 60 })], { id: 't', name: 'x', title: 'y', sprite: 'youngster', team: [['zigzagoon', 5]] }, undefined, null);
    expect(ok).toBe(false);
  });
});

