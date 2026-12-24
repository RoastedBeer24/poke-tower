// 요리 확장: curries / picnic dishes, the new meal powers and where they act.
import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { SANDWICHES, makeSandwich, mealNow, mealType, mealMult, dishKind } from '../src/game/sandwich';
import { homeOf, giveItem, haveGood, GOOD_NAME, PRICE } from '../src/game/home';
import { veinSkills } from '../src/game/mine';
import { wildNow } from '../src/game/townLife';
import { species } from '../src/game/dex';
import { filletDrop } from '../src/game/games/fishing';
import { stallById } from '../src/game/bazaar';

const fresh = (): Meta => ({ tp: 10_000, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] } } as unknown as Meta);
const stock = (m: Meta, d: (typeof SANDWICHES)[number]) => { for (const [g, n] of Object.entries(d.needs)) giveItem(homeOf(m), `good:${g}` as never, n ?? 0); };

describe('요리 확장', () => {
  it('every kind has dishes and every ingredient is a named, priced good', () => {
    for (const k of ['sandwich', 'curry', 'picnic'] as const) expect(SANDWICHES.filter(d => dishKind(d) === k).length).toBeGreaterThanOrEqual(4);
    for (const d of SANDWICHES) for (const g of Object.keys(d.needs)) { expect(GOOD_NAME[g as never]).toBeTruthy(); expect(PRICE[g as never]).toBeGreaterThan(0); }
  });
  it('a picnic dish lasts 45 minutes and uses its goods', () => {
    const m = fresh(), d = SANDWICHES.find(x => x.id === 'bento')!, t = 1_800_000_000_000;
    stock(m, d);
    expect(makeSandwich(m, 'bento', t)).toBe(true);
    expect(mealNow(m, t + 44 * 60_000)?.p).toBe('encounter');
    expect(mealNow(m, t + 46 * 60_000)).toBeNull();
    expect(haveGood(homeOf(m), 'fillet')).toBe(0);
  });
  it('열매 카레 needs a type and boosts it', () => {
    const m = fresh(), d = SANDWICHES.find(x => x.id === 'berrycurry')!, t = Date.now();
    stock(m, d);
    expect(makeSandwich(m, 'berrycurry', t)).toBe(false);
    expect(makeSandwich(m, 'berrycurry', t, 'Water')).toBe(true);
    expect(mealType(m, t)).toBe('Water');
    // the boost makes water kinds commoner on the beach over many windows
    const tiles: [number, number][] = Array.from({ length: 40 }, (_, i) => [i, 0]);
    let plain = 0, boosted = 0;
    for (let w = 0; w < 300; w++) {
      const at = w * 20 * 60_000 + 1_800_000_000_000;
      plain += wildNow('asdal/forest', at, 'clear', tiles).filter(s => species(s.sp).types.includes('Water')).length;
      boosted += wildNow('asdal/forest', at, 'clear', tiles, 1, 0, 'Water').filter(s => species(s.sp).types.includes('Water')).length;
    }
    expect(boosted).toBeGreaterThan(plain);
  });
  it('광맥 파워 raises the gold rank, 탐색 파워 doubles, fillets drop', () => {
    const m = fresh(), before = veinSkills(m).gold ?? 0;
    m.meal = { p: 'ore', until: Date.now() + 60_000 };
    expect(veinSkills(m).gold).toBe(before + 1);
    m.meal = { p: 'dowse', until: Date.now() + 60_000 };
    expect(mealMult(m, 'dowse')).toBe(2);
    expect(filletDrop(true, 0.9)).toBe(2);
    expect(filletDrop(false, 0.1)).toBe(1);
    expect(filletDrop(false, 0.9)).toBe(0);
  });
  it('the garden stall sells rice and curry powder', () => {
    const m = fresh(), w = stallById('garden')!.wares(m).find(x => x.id === 'good:rice')!;
    expect(w.buy(m, 3)).toBe('');
    expect(haveGood(homeOf(m), 'rice')).toBe(3);
  });
});
