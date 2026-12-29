import { describe, expect, it } from 'vitest';
import { emptyMeta } from '../src/ui/save';
import { STEPS, goOf, guideNext, guideWaits } from '../src/game/guide';
import { taxiBlock } from '../src/game/taxi';
import { farmOf } from '../src/game/farm/farm';

describe('시작 길잡이', () => {
  it('every step has a place the taxi may fly to from the plaza', () => {
    const m = emptyMeta(); m.tp = 9999;
    for (const s of STEPS) {
      expect(s.go, s.id).toBeTruthy();
      const why = goOf(m, s).to === 'mauville' ? null : taxiBlock(m, 'mauville', goOf(m, s).to, false);
      expect(why, s.id).toBeNull();
    }
    expect(goOf(m, STEPS.find(s => s.id === 'vein')!).to).toBe('mauville');   // no pickaxe yet: the stall first
    m.works = { ...(m.works ?? {}), flags: ['tool:pickaxe'] } as never; m.catchBalls = { poke: 1 } as never;
    expect(goOf(m, STEPS.find(s => s.id === 'vein')!).to).toBe('asdal/underground');
    expect(goOf(m, STEPS.find(s => s.id === 'catch')!).to).toBe('asdal/forest');
  });
  it('goes on with the next step while the first crop grows', () => {
    const m = emptyMeta(); m.guide = { got: ['scout', 'farmtools', 'plant'] };
    expect(guideNext(m)?.id).toBe('harvest');
    const f = farmOf(m); f.crew = [{ u: 'a' }] as never; f.cells = { yard: [{ s: 3, c: 'leek' }] } as never;
    expect(guideWaits(m, STEPS.find(s => s.id === 'harvest')!)).toBe(true);
    expect(guideNext(m)?.id).toBe('photo');
  });
});
