import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Meta } from '../src/game/types';
import { candidates, roll, tryOut, sign, signTrial, reroll, rerollPrice, candPrice, specials, featuredGen, scoutOf, SCOUT_TP, SCOUT_COUNT, SCOUT_FREE, REROLL_TP, TYPE_TP } from '../src/game/scout';
import { storageOf } from '../src/game/storage';
import { limited } from '../src/game/facility/rules';
import { species } from '../src/game/dex';
import { today } from '../src/game/tp';

/** A save past its free signings. */
const meta = (tp = 100000, free = SCOUT_FREE) => ({ tp, scoutSalt: 7, scoutFree: free } as unknown as Meta);
const sp = (cs: { mon: { species: string } }[]) => cs.map(c => c.mon.species);
afterEach(() => vi.useRealTimers());

describe('scout', () => {
  it('six distinct candidates a day, the same on every device, at most one limited', () => {
    const a = candidates(meta(), 100), b = candidates(meta(), 100), c = candidates(meta(), 101);
    expect(a.length).toBe(SCOUT_COUNT);
    expect(sp(a)).toEqual(sp(b));
    expect(a.map(x => x.mon.uid)).toEqual(b.map(x => x.mon.uid));
    expect(sp(a)).not.toEqual(sp(c));
    expect(new Set(sp(a)).size).toBe(SCOUT_COUNT);
    for (let d = 0; d < 30; d++) expect(sp(candidates(meta(), d)).filter(limited).length).toBeLessThanOrEqual(1);
  });
  it('a free trial lasts the day; signing keeps it', () => {
    const mt = meta();
    const [c] = candidates(mt);
    expect(tryOut(mt, c).ok).toBe(true);
    expect(tryOut(mt, c).ok).toBe(false); // once
    const box = storageOf(mt).mons;
    expect(box.length).toBe(1);
    expect(box[0].trialDay).toBe(today());
    expect(box[0].spBought).toBe(0);
    expect(mt.tp).toBe(100000);
    expect(signTrial(mt, box[0].uid).ok).toBe(true);
    expect(mt.tp).toBe(100000 - candPrice(c));
    expect(storageOf(mt).mons[0].trialDay).toBeUndefined();
  });
  it('trials go back the next day, signed ones stay', () => {
    const mt = meta();
    const [a, b] = candidates(mt);
    tryOut(mt, a);
    expect(sign(mt, b).ok).toBe(true);
    expect(storageOf(mt).mons.length).toBe(2);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 86400000 * 1.5);
    expect(storageOf(mt).mons.map(m => m.species)).toEqual([b.mon.species]);
  });
  it('the first signings are free, then they cost TP', () => {
    const mt = meta(SCOUT_TP, 0);
    const next = () => {
      const open = () => scoutOf(mt).list.find(x => !scoutOf(mt).signed.includes(x.mon.uid));
      if (!open()) { scoutOf(mt).signed = []; scoutOf(mt).rolls++; } // a fresh list without paying
      return open() ?? (reroll(mt), open())!;
    };
    for (let i = 0; i < SCOUT_FREE; i++) {
      const c = next();
      mt.storage = { capacity: 99, mons: storageOf(mt).mons };
      const t = mt.tp;
      expect(sign(mt, c).ok).toBe(true);
      expect(mt.tp).toBe(t);
      if (!scoutOf(mt).list.some(x => !scoutOf(mt).signed.includes(x.mon.uid))) { mt.tp! += 300; reroll(mt, [], undefined); }
    }
    expect(mt.scoutFree).toBe(SCOUT_FREE);
    const c = scoutOf(mt).list.find(x => !scoutOf(mt).signed.includes(x.mon.uid))!;
    mt.tp = 100;
    expect(sign(mt, c).ok).toBe(false);
  });
  it('rerolls climb in price to a ceiling, keep pins, signed and tried ones', () => {
    const mt = meta();
    const s = scoutOf(mt);
    const old = s.list.map(x => x.mon.uid);
    const [a, b, c] = s.list;
    sign(mt, a); tryOut(mt, b);
    const tp0 = mt.tp!;
    expect(reroll(mt, [c.mon.uid]).ok).toBe(true);
    expect(mt.tp).toBe(tp0 - REROLL_TP[0]);
    expect(scoutOf(mt).list.slice(0, 3).map(x => x.mon.uid)).toEqual([a, b, c].map(x => x.mon.uid));
    for (const x of scoutOf(mt).list.slice(3)) expect(old).not.toContain(x.mon.uid);
    for (let i = 0; i < 12; i++) reroll(mt);
    expect(rerollPrice(scoutOf(mt).rolls)).toBe(REROLL_TP[REROLL_TP.length - 1]);
    expect(new Set(sp(scoutOf(mt).list)).size).toBe(SCOUT_COUNT);
  });
  it('a designated type brings only that type', () => {
    const mt = meta();
    const tp0 = mt.tp!;
    expect(reroll(mt, [], 'Dragon').ok).toBe(true);
    expect(mt.tp).toBe(tp0 - REROLL_TP[0] - TYPE_TP);
    for (const c of scoutOf(mt).list) expect(species(c.mon.species).types).toContain('Dragon');
  });
  it('special candidates and shinies show up rarely, with dearer prices; a featured generation every week', () => {
    let special = 0, shiny = 0, hidden = 0, n = 0, featured = 0;
    for (let d = 0; d < 400; d++) for (const c of roll(meta(), d, 0)) {
      n++;
      if (c.special) { special++; expect(specials()).toContain(c.mon.species); expect(candPrice(c)).toBeGreaterThanOrEqual(10000); }
      if (c.shiny) { shiny++; expect(c.mon.shiny).toBe(true); }
      if (c.hidden) { hidden++; expect(c.mon.ability).toBe(species(c.mon.species).abilities.H); }
      if (species(c.mon.species).gen === featuredGen(d)) featured++;
    }
    expect(special).toBeGreaterThan(0);
    expect(special / n).toBeLessThan(0.03);
    expect(shiny / n).toBeLessThan(0.02);
    expect(hidden / n).toBeGreaterThan(0.04);
    expect(featured / n).toBeGreaterThan(0.3);
    expect(specials()).toContain('ursalunabloodmoon');
  });
});
