// 포켓몬 카페 (game/games/cafe.ts): recipes, the nature → flavour table, pay, the ramp, a competent shift's pay and the seat.
// CAFEBAL=1 prints a table of shifts by player skill (docs/tp-economy.md's row).
import { describe, expect, it } from 'vitest';
import { Dex } from '@pkmn/sim';
import {
  addToTray, arrivalGap, bestSeatFor, BERRIES, BERRY_FLAVOR, CAFE_FARM_BONUS, CAFE_INGREDIENTS, CAFE_NATURES, closeShift, CUSTOMERS, dishOf,
  FARM_CROPS, FLAVOR_BERRY, MENU, natureTaste, newShift, patienceFor, payFor, priceOf, serve, SHIFT_MS, sizeWeights, tick, trayFits,
  type CafeState, type Customer, type Berry,
} from '../src/game/games/cafe';
import { GAMES, payOut, setSeat, settleSeat, startPlay } from '../src/game/games/common';
import { TP_SOURCES } from '../src/game/tp';
import { Rng } from '../src/game/rng';
import type { Meta } from '../src/game/types';

const cust = (dish: string, nature = 'adamant', waited = 0): Customer => ({ uid: 1, species: 'pikachu', nature, dish, patience: 20000, waited });

describe('cafe rules', () => {
  it('menu: valid recipes, 1-3 ingredients, no two dishes alike, premium ones need their crop', () => {
    const seen = new Set<string>();
    for (const d of MENU) {
      expect(d.recipe.length).toBeGreaterThanOrEqual(1);
      expect(d.recipe.length).toBeLessThanOrEqual(3);
      for (const i of d.recipe) expect(CAFE_INGREDIENTS).toContain(i);
      expect(d.recipe.some(i => (BERRIES as readonly string[]).includes(i))).toBe(false);
      const k = d.recipe.slice().sort().join('+');
      expect(seen.has(k), d.id).toBe(false);
      seen.add(k);
      if (d.crop) expect(d.recipe).toContain(d.crop);
      else expect(d.recipe.some(i => (FARM_CROPS as readonly string[]).includes(i))).toBe(false);
    }
    for (const c of FARM_CROPS) expect(dishOf(CAFE_FARM_BONUS.dish[c]).crop).toBe(c);
    for (const n of [1, 2, 3]) expect(MENU.filter(d => !d.crop && d.recipe.length === n).length).toBeGreaterThan(0);
  });

  it('customers are real species', () => {
    for (const s of CUSTOMERS) expect(Dex.species.get(s).exists, s).toBe(true);
  });

  it('nature → flavour table matches the main games (raised stat liked, lowered stat disliked)', () => {
    const fl: Record<string, string> = { atk: 'spicy', def: 'sour', spa: 'dry', spd: 'bitter', spe: 'sweet' };
    expect(CAFE_NATURES.length).toBe(25);
    for (const n of Dex.natures.all()) {
      const t = natureTaste(n.id);
      if (!n.plus) expect(t, n.id).toBeNull();
      else expect(t, n.id).toEqual({ likes: fl[n.plus], dislikes: fl[n.minus!] });
    }
    expect(natureTaste('adamant')).toEqual({ likes: 'spicy', dislikes: 'dry' });
    expect(natureTaste('timid')).toEqual({ likes: 'sweet', dislikes: 'spicy' });
    expect(natureTaste('calm')).toEqual({ likes: 'bitter', dislikes: 'spicy' });
    expect(natureTaste('relaxed')).toEqual({ likes: 'sour', dislikes: 'sweet' });
    expect(BERRY_FLAVOR.cheri).toBe('spicy');
    expect(BERRY_FLAVOR.chesto).toBe('dry');
    expect(BERRY_FLAVOR.pecha).toBe('sweet');
    expect(BERRY_FLAVOR.rawst).toBe('bitter');
    expect(BERRY_FLAVOR.aspear).toBe('sour');
  });

  it('tips: faster pays more, a liked berry adds, a disliked one cuts, combos multiply', () => {
    const fast = payFor(cust('hotdog'), null, 0), slow = payFor(cust('hotdog', 'adamant', 18000), null, 0);
    expect(fast.total).toBeGreaterThan(slow.total);
    expect(slow.total).toBeGreaterThanOrEqual(priceOf(dishOf('hotdog')));
    const liked = payFor(cust('hotdog'), 'cheri', 0), disliked = payFor(cust('hotdog'), 'chesto', 0), other = payFor(cust('hotdog'), 'pecha', 0);
    expect(liked.total).toBeGreaterThan(fast.total);
    expect(liked.mood).toBe('liked');
    expect(disliked.total).toBeLessThan(fast.total);
    expect(disliked.mood).toBe('disliked');
    expect(other.total).toBe(fast.total);
    expect(payFor(cust('hotdog', 'hardy'), 'chesto', 0).total).toBeGreaterThan(fast.total); // neutral natures like any topping a little
    expect(payFor(cust('hotdog'), null, 5).total).toBeGreaterThan(fast.total);
    expect(payFor(cust('hotdog'), null, 30).total).toBe(payFor(cust('hotdog'), null, 10).total);
  });

  it('tray: order-free recipe, at most one berry, wrong dish sends the customer away', () => {
    const s = newShift(1);
    s.seats[0] = cust('cake');
    for (const i of ['honey', 'cream', 'bread', 'pecha', 'cheri'] as const) addToTray(s, i);
    expect(s.tray).toEqual(['honey', 'cream', 'bread', 'pecha']);
    expect(trayFits(s.tray, s.seats[0]!)).toBe(true);
    const r = serve(s, 0);
    expect(r.ok).toBe(true);
    expect(s.combo).toBe(1);
    s.seats[1] = cust('hotdog');
    addToTray(s, 'bread');
    expect(serve(s, 1)).toMatchObject({ ok: false, why: 'wrong' });
    expect(s.seats[1]).toBeNull();
    expect(s.combo).toBe(0);
    expect(s.lost).toBe(1);
    expect(serve(s, 2)).toMatchObject({ ok: false, why: 'nobody' });
    s.seats[2] = cust('milk');
    expect(serve(s, 2)).toMatchObject({ ok: false, why: 'empty' });
    expect(s.seats[2]).not.toBeNull();
  });

  it('auto-pick: the tray goes to the fitting customer', () => {
    const s = newShift(1);
    s.seats[0] = cust('hotdog'); s.seats[1] = cust('milk'); s.seats[2] = cust('milk', 'bold', 15000);
    addToTray(s, 'milk');
    expect(bestSeatFor(s, 0)).toBe(2); // least patience left
    expect(bestSeatFor(s, 1)).toBe(1);
    clearTrayAnd(s);
    expect(bestSeatFor(s, 0)).toBe(-1);
  });

  it('ramp: arrivals speed up, patience shrinks, recipes grow', () => {
    expect(arrivalGap(1)).toBeLessThan(arrivalGap(0));
    expect(patienceFor(1, 2)).toBeLessThan(patienceFor(0, 2));
    expect(sizeWeights(1)[2]).toBeGreaterThan(sizeWeights(0)[2]);
    expect(sizeWeights(1)[0]).toBeLessThan(sizeWeights(0)[0]);
    // over a real shift: long orders come later
    const s = newShift(7);
    const sizes: [number, number][] = [];
    while (!s.over) for (const e of tick(s, 100)) if (e.kind === 'arrive') { sizes.push([s.t, dishOf(e.c.dish).recipe.length]); s.seats[e.seat] = null; }
    const early = sizes.filter(([t]) => t < SHIFT_MS / 3), late = sizes.filter(([t]) => t > (2 * SHIFT_MS) / 3);
    const avg = (a: [number, number][]) => a.reduce((x, [, n]) => x + n, 0) / a.length;
    expect(avg(late)).toBeGreaterThan(avg(early));
    expect(late.length).toBeGreaterThan(early.length);
  });

  it('an idle shift: customers leave, nothing earned; the same seed plays the same', () => {
    const a = newShift(42), b = newShift(42);
    while (!a.over) tick(a, 250);
    while (!b.over) tick(b, 250);
    expect(a.earned).toBe(0);
    expect(a.lost).toBeGreaterThan(5);
    expect(a.lost).toBe(b.lost);
    expect(a.uid).toBe(b.uid);
  });

  it('pantry: premium dishes come only with crops, use them up, never more than brought', () => {
    const s = newShift(3, { tomato: 2, corn: 1, potato: 0, rock: 9 } as Record<string, number>);
    expect(s.crops.sort()).toEqual(['corn', 'tomato']);
    let premium = 0;
    while (!s.over) {
      for (const e of tick(s, 100)) if (e.kind === 'arrive') {
        const d = dishOf(e.c.dish);
        if (d.crop) premium++;
        for (const i of d.recipe) addToTray(s, i);
        serve(s, e.seat);
      }
    }
    expect(premium).toBe(3);
    expect(s.used).toEqual({ tomato: 2, corn: 1 });
    expect(s.pantry).toEqual({ tomato: 0, corn: 0 });
    expect(priceOf(dishOf('tomatosand'))).toBeGreaterThan(priceOf(dishOf('hotdog')));
    const none = newShift(3);
    expect(addToTray(none, 'tomato')).toBe(false);
  });
});

function clearTrayAnd(s: CafeState) { s.tray = []; }

/** A player at the counter: takes `pace` ms per ingredient (+ `serveMs` to serve), serves the customer with the least
 *  patience left, adds the liked berry with probability `berry`, and gets an order wrong with probability `slip`. */
export function playShift(seed: number, { pace = 650, serveMs = 600, berry = 0.7, slip = 0.02 } = {}): CafeState {
  const s = newShift(seed);
  const r = new Rng(seed ^ 0x5bd1e995);
  let busy = 0;
  while (!s.over) {
    tick(s, 50);
    if ((busy -= 50) > 0) continue;
    const seats = s.seats.map((c, i) => (c ? i : -1)).filter(i => i >= 0);
    if (!seats.length) continue;
    seats.sort((a, b) => (s.seats[a]!.patience - s.seats[a]!.waited) - (s.seats[b]!.patience - s.seats[b]!.waited));
    // skip someone who will leave before the dish is ready
    const target = seats.find(i => s.seats[i]!.patience - s.seats[i]!.waited > dishOf(s.seats[i]!.dish).recipe.length * pace + serveMs) ?? seats[0]!;
    const c = s.seats[target]!;
    const d = dishOf(c.dish);
    const t = natureTaste(c.nature);
    const topping = t && r.chance(berry) ? FLAVOR_BERRY[t.likes] : null;
    const steps = d.recipe.length + (topping ? 1 : 0);
    // play the time it takes
    for (let k = 0; k < (steps * pace + serveMs) / 50 && !s.over; k++) tick(s, 50);
    if (s.over || s.seats[target]?.uid !== c.uid) continue;
    const recipe = r.chance(slip) ? ['honey'] : d.recipe;
    for (const i of recipe) addToTray(s, i as never);
    if (topping) addToTray(s, topping as Berry);
    serve(s, target);
  }
  return s;
}

describe('cafe balance', () => {
  it('a competent shift pays about 1,500-2,500 TP', () => {
    const pays = Array.from({ length: 40 }, (_, i) => playShift(1000 + i).earned);
    const avg = pays.reduce((a, b) => a + b, 0) / pays.length;
    expect(avg).toBeGreaterThan(1500);
    expect(avg).toBeLessThan(2500);
    const sloppy = Array.from({ length: 20 }, (_, i) => playShift(2000 + i, { pace: 1300, berry: 0.2, slip: 0.1 }).earned);
    expect(sloppy.reduce((a, b) => a + b, 0) / sloppy.length).toBeLessThan(avg);
  });

  (process.env.CAFEBAL ? it : it.skip)('CAFEBAL: shifts by skill', () => {
    const rows: [string, object][] = [
      ['서툰 (재료 1.3초, 열매 20%, 실수 10%)', { pace: 1300, berry: 0.2, slip: 0.1 }],
      ['보통 (재료 0.9초, 열매 50%, 실수 5%)', { pace: 900, berry: 0.5, slip: 0.05 }],
      ['능숙 (재료 0.65초, 열매 70%, 실수 2%)', {}],
      ['달인 (재료 0.45초, 열매 100%, 실수 0%)', { pace: 450, serveMs: 400, berry: 1, slip: 0 }],
    ];
    for (const [name, o] of rows) {
      const ss = Array.from({ length: 100 }, (_, i) => playShift(5000 + i, o));
      const m = (f: (s: CafeState) => number) => Math.round(ss.reduce((a, s) => a + f(s), 0) / ss.length);
      console.log(`${name}: ${m(s => s.earned)} TP / 영업, 손님 ${m(s => s.served)}명, 놓침 ${m(s => s.lost)}, 최고 콤보 ${m(s => s.bestCombo)}`);
    }
  });
});

describe('cafe and the Game Corner', () => {
  const meta = () => ({ tp: 0 }) as unknown as Meta;
  it('is a game with its own TP source and cap', () => {
    expect(GAMES.cafe.cap).toBe(15000);
    expect(TP_SOURCES.cafe).toBe('포켓몬 카페');
  });
  it('a reload mid-shift settles what was earned so far', () => {
    const m = meta();
    startPlay(m, 'cafe');
    setSeat(m, 'cafe', 640);
    expect(settleSeat(m)).toEqual({ id: 'cafe', paid: 640 });
    expect(m.tp).toBe(640);
    expect(m.games!.seat).toBeUndefined();
  });
  it('closing early pays what was earned; past the cap it is a practice shift', () => {
    const s = newShift(9);
    s.seats[0] = cust('milk');
    addToTray(s, 'milk');
    serve(s, 0);
    closeShift(s);
    expect(s.over).toBe(true);
    const m = meta();
    startPlay(m, 'cafe');
    expect(payOut(m, 'cafe', s.earned)).toBe(s.earned);
    m.games!.net.cafe = GAMES.cafe.cap;
    startPlay(m, 'cafe');
    expect(payOut(m, 'cafe', 500)).toBe(0);
  });
});
