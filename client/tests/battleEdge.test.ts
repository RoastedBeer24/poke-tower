import { describe, expect, it } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { createMon } from '../src/game/mon';
import { augSides } from '../src/game/facility/luck';

describe('battle edge cases', () => {
  it('Revival Blessing asks which fainted Pokemon to bring back', () => {
    const p1 = [createMon('pawmot', { level: 50, moves: ['revivalblessing'] }), { ...createMon('magikarp', { level: 50 }), hp: 0 }];
    const p2 = [createMon('snorlax', { level: 50, moves: ['splash'] })];
    const ctl = new BattleController({ p1, p2, kind: 'trainer', gimmicks: {}, ai: { p2: 1 } } as never);
    let req: SideRequest | null = null;
    ctl.on((s, evs: FeedEvent[]) => { if (s === 'p1') for (const e of evs) if (e.t === 'request') req = (e as { req: SideRequest }).req; });
    ctl.start();
    ctl.choose('p1', 0, { kind: 'move', slot: 0 });
    const r = req as SideRequest | null;
    expect(r?.revive).toBe(true);
    const to = r!.team.findIndex(t => t.fainted);
    expect(ctl.choose('p1', r!.slots[0], { kind: 'switch', to })).toBeNull();
    const sim = (ctl as unknown as { s: { side(s: string): { pokemon: { species: { id: string }; hp: number; fainted: boolean }[] } } }).s;
    expect(sim.side('p1').pokemon.find(p => p.species.id === 'magikarp')).toMatchObject({ fainted: false });
  });
  it('a Tailwind opener (augment e12) with Wind Power on the field does not crash', () => {
    const p1 = [createMon('kilowattrel', { level: 50, ability: 'windpower', moves: ['thunderbolt'] })];
    const p2 = [createMon('kilowattrel', { level: 50, ability: 'windpower', moves: ['thunderbolt'] })];
    const ctl = new BattleController({ p1, p2, kind: 'trainer', gimmicks: {}, ai: { p1: 1, p2: 1 }, augments: augSides(p1, ['e12:2'], p2, ['e12:1']) } as never);
    expect(() => ctl.start()).not.toThrow();
    expect(ctl.done).toBe(true);
  });
  it('opening: the foe is sent out first, but switch-in augments (투지) come after both send-outs', () => {
    const p1 = [createMon('duraludon', { level: 50, moves: ['flashcannon'] })];
    const p2 = [createMon('cryogonal', { level: 50, moves: ['icebeam'] })];
    const ctl = new BattleController({ p1, p2, kind: 'trainer', gimmicks: {}, ai: { p2: 1 }, augments: augSides(p1, ['s47:3'], p2, ['s47:3']), trainers: { p2: { name: '칠리', title: '사천왕', sprite: 'rika' } } } as never);
    const evs: FeedEvent[] = [];
    ctl.on((s, e) => { if (s === 'p1') evs.push(...e); });
    ctl.start();
    const at = (f: (e: FeedEvent) => boolean) => evs.findIndex(f);
    const sw = (sd: string) => at(e => e.t === 'switch' && (e as { side: string }).side === sd);
    const boost = (sd: string) => at(e => e.t === 'boost' && (e as { side: string }).side === sd);
    expect(sw('p2')).toBeLessThan(sw('p1'));
    expect(sw('p1')).toBeLessThan(boost('p1'));
    expect(sw('p1')).toBeLessThan(boost('p2'));
  });
});
