import { describe, expect, it } from 'vitest';
import { newHome } from '../src/game/home';
import { BUILDINGS, builtOf, lotProblem, lotsOf, moveBuilding, doorFront, lotCells, type BuildingId } from '../src/game/homeLots';

const full = () => ({ ...newHome(), green: 1 as const, store: 1, hives: 3 });

describe('마이 하우스 건물 배치', () => {
  it('every building of a full farm gets its own place, its first place when free', () => {
    const h = full(), lots = lotsOf(h, 2);
    expect(Object.keys(lots).sort()).toEqual(builtOf(h, 2).sort());
    for (const id of ['green', 'shed', 'smithy'] as BuildingId[]) expect(lots[id]).toEqual(BUILDINGS[id].at);
    const seen = new Set<number>();
    for (const [id, at] of Object.entries(lots) as [BuildingId, [number, number]][]) for (const c of lotCells(id, at)) { expect(seen.has(c)).toBe(false); seen.add(c); }
    // the same on another device
    expect(lotsOf(full(), 2)).toEqual(lots);
  });
  it('refuses paths, farmland, overlaps and door fronts; allows open grass', () => {
    const h = full(), lots = lotsOf(h, 2);
    const { shed: _, ...others } = lots;
    expect(lotProblem('shed', [5, 9], others)).toMatch(/길이나 밭/);            // a path
    expect(lotProblem('shed', [18, 3], others)).toMatch(/겹쳐요/);              // the greenhouse
    const f = doorFront('shed', lots.shed)!;
    expect(lotProblem('hive0', f, { ...lots, hive0: undefined })).toMatch(/문 앞/);
    const { smithy: __, ...rest } = lots;
    expect(lotProblem('smithy', [2, 30], rest)).toBe('');
  });
  it('never cuts ground off', () => {
    // a hive in a narrow gap between another building and the wood: any placement that leaves a pocket is refused
    const h = newHome(), lots = lotsOf(h, 0);
    let pockets = 0;
    for (let sy = 0; sy < 40 && !pockets; sy++) for (let sx = 0; sx < 48 && !pockets; sx++) {
      if (lotProblem('smithy', [sx, sy], lots)) continue;
      const at = { ...lots, smithy: [sx, sy] as [number, number] };
      for (let y = sy - 3; y < sy + 6 && !pockets; y++) for (let x = sx - 3; x < sx + 7; x++) if (/갈 수 없는/.test(lotProblem('hive0', [x, y], at))) { pockets++; break; }
    }
    expect(pockets).toBeGreaterThan(0);
  });
  it('moves a building and keeps the others where they were', () => {
    const h = full();
    expect(moveBuilding(h, 2, 'smithy', [2, 30])).toBe(true);
    expect(lotsOf(h, 2).smithy).toEqual([2, 30]);
    expect(moveBuilding(h, 2, 'smithy', [17, 9])).toBe(false);
    expect(lotsOf(h, 2).smithy).toEqual([2, 30]);
    // a saved lot that no longer fits (a cloud merge put two in one place) falls back on its own
    h.lots = { ...h.lots, shed: [2, 30] };
    const l = lotsOf(h, 2);
    expect(l.shed).toEqual([2, 30]);
    expect(l.smithy).not.toEqual([2, 30]);
  });
});
