import { describe, it, expect } from 'vitest';
import { teamProblem, facilityLegends, legendProblem, legendOk } from '../src/game/facility/rules';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import { RANKED_LEGENDS } from '../src/game/rank';

const mon = (sp: string, item?: string) => { const m = createMon(sp, { level: 50, rng: new Rng(1) }); m.item = item; return m; };

describe('restricted legendaries by mode', () => {
  it('the original facilities keep them out; Adversity Black allows one', () => {
    expect(facilityLegends('tower')).toBe('none');
    expect(facilityLegends('house')).toBe('none');
    expect(facilityLegends('pwt')).toBe('none');
    expect(facilityLegends('adversity', 'white')).toBe('none');
    expect(facilityLegends('adversity', 'black')).toBe('one');
    const one = [mon('kyogre'), mon('pikachu'), mon('eevee')];
    expect(teamProblem(one, 3, facilityLegends('tower'))).toMatch(/초전설·환상/);
    expect(teamProblem(one, 3, facilityLegends('adversity', 'black'))).toBeNull();
    expect(teamProblem([mon('kyogre'), mon('mew'), mon('eevee')], 3, 'one')).toMatch(/한 마리만/);
    expect(legendOk('kyogre', 'none')).toBe(false);
    expect(legendOk('kyogre', 'one')).toBe(true);
  });
  it('PvP rules and ranked', () => {
    const two = [mon('kyogre'), mon('groudon')];
    expect(legendProblem(two, 'free')).toBeNull();
    expect(legendProblem(two, 'one')).not.toBeNull();
    expect(legendProblem([mon('ursalunabloodmoon')], 'none')).toBeNull(); // a special form is no legendary
    expect(RANKED_LEGENDS).toBe('one');
  });
});
