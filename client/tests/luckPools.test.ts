import { describe, it, expect } from 'vitest';
import { luckPools } from '../src/game/facility/sets';
import { species } from '../src/game/dex';

describe('운빨 대전 pools', () => {
  it('never draws Eviolite (every 운빨 Pokemon is fully evolved)', () => {
    expect(luckPools(false).items).not.toContain('eviolite');
    expect(luckPools(true).items).not.toContain('eviolite');
  });
  it('draws partner-only moves and abilities in doubles only', () => {
    for (const id of ['healpulse', 'floralhealing', 'growl', 'leer', 'tailwhip', 'playnice', 'confide']) {
      expect(luckPools(false).moves).not.toContain(id);
      expect(luckPools(true).moves).toContain(id);
    }
    for (const id of ['hospitality', 'curiousmedicine', 'stall']) {
      expect(luckPools(false).abilities).not.toContain(id);
      expect(luckPools(true).abilities).toContain(id);
    }
    // 운빨 versions that work alone now: singles too.
    for (const id of ['propellertail', 'stalwart']) expect(luckPools(false).abilities).toContain(id);
  });
  it('leaves out the owner\'s 밸런스 약체 목록 removals', () => {
    for (const d of [false, true]) {
      const p = luckPools(d);
      for (const id of ['tackle', 'splash', 'sketch', 'attract', 'withdraw', 'watergun']) expect(p.moves).not.toContain(id);
      for (const id of ['ballfetch', 'wimpout', 'steadfast', 'icebody']) expect(p.abilities).not.toContain(id);
      for (const id of ['oranberry', 'ironball', 'destinyknot', 'roomservice', 'boosterenergy']) expect(p.items).not.toContain(id);
      for (const name of ['Ditto', 'Smeargle', 'Delibird', 'Squawkabilly', 'Plusle']) expect(p.mons.some(id => species(id).baseSpecies === name), name).toBe(false);
      // kept ones (no memo)
      for (const id of ['normalize']) expect(p.abilities).toContain(id);
      for (const id of ['abilityshield', 'metronome']) expect(p.items).toContain(id);
      for (const id of ['aquaring', 'defensecurl', 'focusenergy', 'lockon']) expect(p.moves).toContain(id);
    }
  });
});
