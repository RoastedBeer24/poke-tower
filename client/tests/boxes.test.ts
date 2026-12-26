// 박스 나눠 담기 (game/storage.ts settleBoxes / moveToBox): 30 a box
import { describe, expect, it } from 'vitest';
import { BOX_SIZE, MAX_BOXES, boxesOf, deposit, fromRanch, inBoxCount, moveToBox, settleBoxes, storageOf, toRanch } from '../src/game/storage';
import { emptyMeta, migrate } from '../src/ui/save';
import { createMon } from '../src/game/mon';
import type { SaveSlot } from '../src/game/types';

const full = (per: number[]) => {
  const m = emptyMeta(), st = storageOf(m); st.capacity = 99;
  st.boxes = per.map((_, i) => ({ name: `내 박스 ${i}`, wall: 'forest' }));
  per.forEach((n, b) => { for (let i = 0; i < n; i++) { const x = createMon('pikachu', { level: 50 }); if (b) x.box = b; st.mons.push(x); } });
  return m;
};
const counts = (m: ReturnType<typeof emptyMeta>) => boxesOf(m).map((_, i) => inBoxCount(storageOf(m), i));
describe('박스 나눠 담기', () => {
  it('the reported save (62 / 8 / 0) spreads to 30 / 30 / 10, nothing lost, names kept', () => {
    const m = full([62, 8, 0]), ids = m.storage!.mons.map(x => x.uid);
    expect(settleBoxes(m)).toBe(true);
    expect(counts(m)).toEqual([30, 30, 10]);
    expect(m.storage!.mons.map(x => x.uid)).toEqual(ids);
    expect(boxesOf(m)[1]!.name).toBe('내 박스 1');
    expect(settleBoxes(m)).toBe(false);
  });
  it('makes a box when there is none left, and takes back Pokemon of a box that is gone', () => {
    const m = full([80]); settleBoxes(m); expect(counts(m)).toEqual([30, 30, 20]);
    const g = full([3]); g.storage!.mons[0]!.box = 7; settleBoxes(g); expect(counts(g)).toEqual([3]);
  });
  it('loading a save does it; newcomers go to the first box with room', () => {
    const s = migrate({ meta: full([62, 8, 0]), version: 0 } as unknown as SaveSlot); expect(counts(s.meta)).toEqual([30, 30, 10]);
    const m = full([30, 5]); deposit(m, [createMon('eevee', { level: 50 })]); expect(counts(m)).toEqual([30, 6]);
    const e = m.storage!.mons.at(-1)!; expect(e.box).toBe(1);
    toRanch(m, e.uid); moveToBox(m, [m.storage!.mons[0]!.uid], 1); expect(fromRanch(m, e.uid)).toBe(true); expect(counts(m)).toEqual([30, 6]);
  });
  it('moving takes only as many as fit', () => {
    const m = full([10, BOX_SIZE - 4]), ids = m.storage!.mons.slice(0, 10).map(x => x.uid);
    expect(moveToBox(m, ids, 1)).toBe(4); expect(counts(m)).toEqual([6, 30]);
    expect(moveToBox(m, ids, 1)).toBe(0);
    expect(MAX_BOXES * BOX_SIZE).toBeGreaterThan(100);
  });
});
