import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, newRun, nextStage, enterNode, runEndRewards } from '../src/game/run';
import { createMon } from '../src/game/mon';
import type { Meta } from '../src/game/types';

const bossNode = (run: ReturnType<typeof newRun>) => Object.values(run.map.nodes).find(n => n.type === 'boss')!.id;

describe('탑의 고대 층', () => {
  it('a plain climb still ends at the champion', () => {
    const run = newRun({ ...DEFAULT_OPTIONS, region: 'kanto' }, createMon('pikachu', { level: 50 }), 'solo', 3);
    run.stage = 10;
    expect(nextStage(run)).toBe(false);
    expect(run.status).toBe('won');
  });
  it('with the ancient floors: stages 11 and 12, the story bosses, then the end', () => {
    const run = newRun({ ...DEFAULT_OPTIONS, region: 'kanto', ancient: true }, createMon('pikachu', { level: 50 }), 'solo', 3);
    run.stage = 10;
    expect(nextStage(run)).toBe(true);
    expect(run.stage).toBe(11);
    const c = enterNode(run, bossNode(run));
    expect(c.type).toBe('battle');
    if (c.type !== 'battle') return;
    expect(c.battle.trainer!.name).toBe('네르갈');
    expect(c.battle.queue!.map(t => t.name)).toEqual(['마르두크']);
    for (const t of [c.battle.trainer!, ...c.battle.queue!]) { expect(t.team.length).toBe(6); expect(t.team.every(m => m.level >= 90 && m.level <= 100)).toBe(true); }
    run.pending = undefined;
    expect(nextStage(run)).toBe(true);
    const d = enterNode(run, bossNode(run));
    if (d.type === 'battle') expect([d.battle.trainer!.name, ...d.battle.queue!.map(t => t.name)]).toEqual(['세크메트', '라']);
    expect(nextStage(run)).toBe(false);
    expect(run.status).toBe('won');
    const meta = { bp: 0, bestStage: 0, clears: 0 } as unknown as Meta;
    runEndRewards(run, meta);
    expect(meta.bestStage).toBe(13);
  });
});
