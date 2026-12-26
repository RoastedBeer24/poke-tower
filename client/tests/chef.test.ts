import { describe, it, expect } from 'vitest';
import type { Meta } from '../src/game/types';
import { chefDexIds, chefProgress, chefTune, migrateChef, noteCooked, noteShift, POFFIN_NAMES } from '../src/game/chef';
import { SANDWICHES, cookDish, mealMult, mealNow, mealOn, mealsNow, knowsDish, mealLost } from '../src/game/sandwich';
import { BERRY_FLAVOR, cookPoffin, makePoffin, poffinsOf, POFFIN_BERRIES, berryGood } from '../src/game/poffin';
import { homeOf, giveItem, haveGood, GOOD_NAME, PRICE, type BerryKind } from '../src/game/home';
import { gainXp, learnSkill, levelIn, TREES } from '../src/game/skills';
import { newShift, serve, tick, trayFits, dishOf, addToTray, payFor, MENU } from '../src/game/games/cafe';
import { emptyMeta, migrate } from '../src/ui/save';
import { mergeSaves } from '../src/game/saveSync';

const T = 1_800_000_000_000, MIN = 60_000;
const fresh = (): Meta => ({ ...emptyMeta(), tp: 10_000 });
const stock = (m: Meta, id: string, k = 1) => { for (const [g, n] of Object.entries(SANDWICHES.find(d => d.id === id)!.needs)) giveItem(homeOf(m), `good:${g}` as never, (n ?? 0) * k); };
const learn = (m: Meta, ...ids: string[]) => { m.chef = { ...(m.chef ?? {}), xp: 1e6 }; for (const i of ids) expect(learnSkill(m, 'chef', i), i).toBe(true); };

describe('요리사', () => {
  it('cooking gives experience, more the first time, and fills 요리 도감', () => {
    const m = fresh(); stock(m, 'bento', 2);
    const a = cookDish(m, 'bento', T)!; const xp1 = m.chef!.xp;
    const b = cookDish(m, 'bento', T)!;
    expect(a.first).toBe(true); expect(b.first).toBe(false);
    expect(xp1).toBe(6 + 8 + 10); expect(m.chef!.xp - xp1).toBe(14);
    expect(m.chef!.dex!['cook:bento']).toBe(2);
    expect(cookDish(m, 'bento', T)).toBeNull();
  });
  it('every poffin in the dex can be cooked, and nothing else comes out', () => {
    const got = new Set<string>(), B = POFFIN_BERRIES as readonly BerryKind[], n = B.length, st = { good: 1, spills: 0, burns: 0, secs: 30 };
    for (let i = 0; i < n; i++) for (let j = i; j < n; j++) for (let k = j; k < n; k++) got.add(cookPoffin([...new Set([B[i]!, B[j]!, B[k]!])], st).name);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) for (let l = k + 1; l < n; l++) got.add(cookPoffin([B[i]!, B[j]!, B[k]!, B[l]!], { ...st, good: 0.6 }).name);
    got.delete('맛없는포핀');
    expect([...got].sort()).toEqual([...POFFIN_NAMES].sort());
    expect(Object.keys(BERRY_FLAVOR)).toHaveLength(n);
  });
  it('new dishes need 새 요리법, use named priced goods and last an hour', () => {
    const m = fresh(), d = SANDWICHES.filter(x => x.rank);
    expect(d).toHaveLength(4);
    for (const x of d) { expect(x.min).toBe(60); expect(knowsDish(m, x)).toBe(false); for (const g of Object.keys(x.needs)) { expect(GOOD_NAME[g as never]).toBeTruthy(); expect(PRICE[g as never]).toBeGreaterThan(0); } }
    stock(m, 'jamsand'); expect(cookDish(m, 'jamsand', T)).toBeNull();
    learn(m, 'newdish');
    expect(cookDish(m, 'jamsand', T)!.min).toBe(60);
    expect(knowsDish(m, SANDWICHES.find(x => x.id === 'parfait')!)).toBe(false);
  });
  it('meals: longer, stronger, stacked up to two hours, two at once with 미식의 대가', () => {
    const m = fresh(); stock(m, 'blt', 9); stock(m, 'caprese', 9); stock(m, 'veggie', 9);
    learn(m, 'hearty', 'hearty', 'deeptaste', 'deeptaste');
    expect(cookDish(m, 'blt', T)!.min).toBe(40);
    expect(mealMult(m, 'catch', T)).toBeCloseTo(1.3);
    expect(cookDish(m, 'blt', T)!.min).toBe(40);
    learn(m, 'secondhelping');
    expect(cookDish(m, 'blt', T)!.min).toBe(80);
    cookDish(m, 'blt', T); expect(cookDish(m, 'blt', T)!.min).toBe(120);
    expect(mealLost(m, SANDWICHES.find(d => d.id === 'caprese')!, T)?.p).toBe('catch');
    learn(m, 'gourmet');
    expect(mealLost(m, SANDWICHES.find(d => d.id === 'caprese')!, T)).toBeNull();
    cookDish(m, 'caprese', T);
    expect(mealsNow(m, T).map(x => x.p)).toEqual(['sparkle', 'catch']);
    expect(mealOn(m, 'catch', T)).toBe(true);
    expect(mealNow(m, T + 50 * MIN)?.p).toBe('catch');   // the newer one wore off first
    cookDish(m, 'veggie', T);
    expect(mealsNow(m, T).map(x => x.p)).toEqual(['encounter', 'sparkle']);
  });
  it('재료 아끼기 keeps ingredients, 넉넉한 반죽 bakes two', () => {
    const m = fresh(); stock(m, 'potato'); learn(m, 'thrift', 'bigbatch');
    expect(cookDish(m, 'potato', T, undefined, () => 0)!.saved).toHaveLength(3);
    expect(haveGood(homeOf(m), 'potato')).toBe(2);
    giveItem(homeOf(m), `good:${berryGood('cheri')}` as never, 1);
    makePoffin(m, ['cheri'], { good: 1, spills: 0, burns: 0, secs: 30 }, T, () => 0);
    expect(poffinsOf(m)).toHaveLength(2); expect(new Set(poffinsOf(m).map(p => p.id)).size).toBe(2);
  });
  it('the café: patience, tips, pay, one forgiven order, a third crop; plain stays as it was', () => {
    const m = fresh(); learn(m, 'welcome', 'forgive', 'goodtip', 'regulars', 'special', 'pantry');
    const k = chefTune(m).cafe, run = (tune?: typeof k) => { const s = newShift(7, { leek: 5, bamboo: 4, root: 3 }, tune); while (!s.seats.some(Boolean)) tick(s, 100); return s; };
    const a = run(), b = run(k);
    expect(a.crops).toHaveLength(2); expect(b.crops).toHaveLength(3);
    const sa = a.seats.findIndex(Boolean), sb = b.seats.findIndex(Boolean);
    expect(b.seats[sb]!.patience).toBeGreaterThan(a.seats[sa]!.patience);
    const wrong = MENU.find(d => !d.crop && d.recipe.length === 1 && d.id !== b.seats[sb]!.dish)!;
    b.tray = [...wrong.recipe]; if (trayFits(b.tray, b.seats[sb]!)) b.tray = ['milk', 'milk'];
    expect(serve(b, sb)).toMatchObject({ ok: false, why: 'forgiven' }); expect(b.seats[sb]).toBeTruthy();
    for (const i of dishOf(b.seats[sb]!.dish).recipe) addToTray(b, i);
    const c = b.seats[sb]!; expect(payFor(c, null, 0, k).total).toBeGreaterThanOrEqual(payFor(c, null, 0).total);
    expect(serve(b, sb).ok).toBe(true); expect(b.dishes[c.dish]).toBe(1);
    const r = noteShift(m, b); expect(r.xp).toBeGreaterThan(0); expect(m.chef!.dex![`cafe:${c.dish}`]).toBe(1);
  });
  it('old cooking counts once; rewards once; two devices add up', () => {
    const old = { version: 5, character: { name: 'a', avatar: 'hero_m' }, meta: { ...emptyMeta(), stats: { sandwich: 10, cook: 5, poffin: 4, 'play:cafe': 3 } }, at: 1 } as never;
    const s = migrate(old) as unknown as { meta: Meta };
    expect(s.meta.chef!.xp).toBe(120 + 70 + 32 + 60);
    migrateChef(s.meta); expect(s.meta.chef!.xp).toBe(282); expect(levelIn(s.meta, 'chef')).toBeGreaterThan(5);
    for (const id of chefDexIds(SANDWICHES.map(d => d.id))) noteCooked(s.meta, id, 0);
    expect(chefProgress(s.meta).made).toBe(chefProgress(s.meta).total);
    expect((s.meta.inbox ?? []).filter(i => i.id.startsWith('gift:chefdex:'))).toHaveLength(4);
    const base = structuredClone(s) as never, a = structuredClone(s), b = structuredClone(s);
    gainXp(a.meta, 'chef', 10); noteCooked(a.meta, 'cook:blt', 0); gainXp(b.meta, 'chef', 5); noteCooked(b.meta, 'cook:blt', 0);
    const r = mergeSaves(base, a as never, b as never);
    expect(r.slot.meta.chef!.xp).toBe(s.meta.chef!.xp + 15); expect(r.slot.meta.chef!.dex!['cook:blt']).toBe(3);
    expect(TREES.chef).toHaveLength(4);
  });
});
