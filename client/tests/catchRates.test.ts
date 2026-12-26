import { hasBoss } from '../src/game/legend/list';
import { describe, it, expect } from 'vitest';
import { catchChance, catchClass, captureRate, CATCH_TURNS, FLEE_RATE, type BallId } from '../src/game/catch';
import { WILD, wildPool, wildWeights, wildTier, type WildPlace } from '../src/game/townLife';
import { roamAt, ROAMERS, ROAM_SEG } from '../src/game/roam';

// 2026-12 check (owner's call): rare ones are rare as a class, 600족 rarer still, and each species is caught by its own
// capture rate from the main games, then its tier.
const MIX: Record<string, [string, number][]> = {
  casual: [['miss', .15], ['hit', .4], ['nice', .25], ['great', .15], ['excellent', .05]],
  good: [['miss', .05], ['hit', .2], ['nice', .25], ['great', .35], ['excellent', .15]],
};
/** How often each of them throws a curveball. */
const CURVE = new Map([[MIX.casual, .15], [MIX.good, .6]]);
function perEncounter(sp: string, place: WildPlace, ball: BallId, mix: [string, number][]) {
  const cls = catchClass(sp, place);
  let here = 1, caught = 0;
  for (let t = 0; t < CATCH_TURNS[cls]; t++) {
    let pc = 0, pf = 0;
    for (const [q, w] of mix) { if (q === 'miss') continue; for (const [curve, cw] of [[true, CURVE.get(mix as never) ?? 0], [false, 1 - (CURVE.get(mix as never) ?? 0)]] as const) { const c = catchChance(cls, ball, q as never, curve, 1, undefined, sp); pc += w * cw * c; pf += w * cw * (1 - c) * FLEE_RATE[cls]; } }
    caught += here * pc; here *= 1 - pc - pf;
  }
  return caught;
}

describe('catch rates per encounter', () => {
  it('reads the main games\' capture rates', () => {
    expect(captureRate('dragonite')).toBe(45); expect(captureRate('raikou')).toBe(3); expect(captureRate('spinda')).toBe(255);
  });
  it('tiers: 600족 are elite, legends legend', () => {
    expect(catchClass('dragonite', 'asdal/skypillar')).toBe('elite');
    expect(catchClass('garchomp', 'asdal/desert')).toBe('elite');
    expect(catchClass('raikou', 'mauville')).toBe('legend');
  });
  it('an encounter ends in a catch as often as before the 2026-12 remake', () => {
    // before (몬스터볼, a rate-45 common / a rate-200 common / a rare 45 / a 600족 / a legend): 56 / 88 / 34 / 13 / 9%
    const at = (sp: string, p: WildPlace) => (perEncounter(sp, p, 'poke', MIX.casual) + perEncounter(sp, p, 'poke', MIX.good)) / 2;
    if (process.env.SHOW) for (const [sp, p] of [['gyarados', 'mauville'], ['smeargle', 'mauville'], ['plusle', 'mauville'], ['tauros', 'mauville'], ['dragonite', 'asdal/skypillar'], ['raikou', 'mauville']] as const) console.log(sp, catchClass(sp, p), perEncounter(sp, p, 'poke', MIX.casual).toFixed(3), perEncounter(sp, p, 'poke', MIX.good).toFixed(3));
    expect(at('smeargle', 'mauville')).toBeGreaterThan(0.5); expect(at('smeargle', 'mauville')).toBeLessThan(0.68);
    expect(at('gyarados', 'mauville')).toBeGreaterThan(0.3); expect(at('gyarados', 'mauville')).toBeLessThan(0.45);
    expect(at('dragonite', 'asdal/skypillar')).toBeGreaterThan(0.08); expect(at('dragonite', 'asdal/skypillar')).toBeLessThan(0.18);
    expect(at('raikou', 'mauville')).toBeGreaterThan(0.05); expect(at('raikou', 'mauville')).toBeLessThan(0.14);
  });
  it('each species by its own rate: higher rate = easier, rare < common, elite < rare, legend hardest', () => {
    const casual = (sp: string, p: WildPlace) => perEncounter(sp, p, 'poke', MIX.casual);
    expect(casual('plusle', 'mauville')).toBeGreaterThan(casual('smeargle', 'mauville'));
    expect(casual('smeargle', 'mauville')).toBeGreaterThan(0.45);
    expect(casual('tauros', 'mauville')).toBeLessThan(casual('smeargle', 'mauville'));
    expect(casual('tauros', 'mauville')).toBeLessThan(0.45);
    expect(casual('dragonite', 'asdal/skypillar')).toBeLessThan(0.18);
    expect(casual('raikou', 'mauville')).toBeLessThan(casual('dragonite', 'asdal/skypillar'));
    expect(perEncounter('dragonite', 'asdal/skypillar', 'ultra', MIX.good)).toBeLessThan(0.35);
    expect(perEncounter('raikou', 'mauville', 'ultra', MIX.good)).toBeGreaterThan(0.12);
  });
});

describe('wild spawn shares', () => {
  const places = [...new Set(WILD.flatMap(w => w.where))] as WildPlace[];
  it('each tier keeps its small share everywhere, however many kinds it has', () => {
    for (const p of places) for (const slot of ['late', 'dawn', 'morning', 'day', 'evening', 'night'] as const) for (const m of [1, 4, 7, 10]) for (const wx of ['clear', 'rain'] as const) {
      const pool = wildPool(p, slot, wx, m).filter(x => !x.fullMoon);
      if (!pool.length) continue;
      const ws = wildWeights(pool), tot = ws.reduce((a, b) => a + b, 0);
      const share = (t: string) => pool.reduce((a, d, i) => a + (wildTier(d) === t && !d.share ? ws[i]! : 0), 0) / tot;
      const at = `${p} ${slot} ${m} ${wx}`;
      expect(share('legend'), at).toBeLessThan(0.007);
      expect(share('elite'), at).toBeLessThan(0.02);
      expect(share('rare'), at).toBeLessThan(0.07);
    }
  });
  it('a type sandwich never draws legends or 600족 more often', () => {
    const pool = wildPool('asdal/volcano', 'day', 'clear', 7);
    const a = wildWeights(pool), b = wildWeights(pool, 'Fire');
    pool.forEach((d, i) => { if (wildTier(d) === 'legend' || wildTier(d) === 'elite') expect(b[i]).toBe(a[i]); });
  });
  it('a roamer shows itself at about a third of its stops', () => {
    let shown = 0, n = 0;
    for (const r of ROAMERS) for (let s = 0; s < 2000; s++) {
      n++;
      for (let k = 0; k < 15; k++) if (roamAt(r, s * ROAM_SEG + k * 60_000, 7).showing) { shown++; break; }
    }
    expect(shown / n).toBeGreaterThan(0.22); expect(shown / n).toBeLessThan(0.38);
  });
});

describe('shiny and legendary visitors never run off', async () => {
  const { throwBall, staysPut, alphaSure, beatAlpha, ALPHA_SURE } = await import('../src/game/catch');
  const newMeta = () => ({ tp: 0, works: { forge: { ore: {}, xp: 0, goods: [] }, flags: [] } });
  const throwMany = (sp: string, shiny: boolean, place: WildPlace) => {
    const meta = newMeta() as never as import('../src/game/types').Meta;
    meta.catchBalls = { poke: 50 } as never;
    const kinds: string[] = [];
    if (hasBoss(sp)) { expect(throwBall(meta, { id: `wild:${sp}:${place}:0:1`, sp, shiny, place, w: 1, ball: 'poke', t: 'hit', curve: false }, 0.999, 0, 1, () => 0.5)).toBeNull(); beatAlpha(meta, `wild:${sp}:${place}:0:1`, 1); }   // won its boss fight
    for (let i = 0; i < 12; i++) {
      const r = throwBall(meta, { id: `wild:${sp}:${place}:0:1`, sp, shiny, place, w: 1, ball: 'poke', t: 'hit', curve: false }, 0.999, 0, 1, () => 0.5);
      if (!r) break;
      kinds.push(r.kind);
    }
    return kinds;
  };
  it('a legend and a shiny keep breaking out, never flee or time out', () => {
    expect(staysPut('raikou', 'mauville')).toBe(true);
    expect(staysPut('dragonite', 'asdal/skypillar', true)).toBe(true);
    expect(staysPut('dragonite', 'asdal/skypillar')).toBe(false);
    expect(throwMany('raikou', false, 'mauville')).toEqual(Array(12).fill('broke'));
    expect(throwMany('pidgeot', true, 'mauville')).toEqual(Array(12).fill('broke'));
  });
  it('a beaten shiny or legendary 우두머리 is all but sure', () => {
    expect(alphaSure('raikou', 'mauville', false, true)).toBe(true);
    expect(alphaSure('pidgeot', 'mauville', true, true)).toBe(true);
    expect(alphaSure('pidgeot', 'mauville', false, true)).toBe(false);
    const meta = newMeta() as never as import('../src/game/types').Meta;
    meta.catchBalls = { poke: 5 } as never;
    beatAlpha(meta, 'wild:raikou:mauville:0:1', 1);
    const r = throwBall(meta, { id: 'wild:raikou:mauville:0:1', sp: 'raikou', shiny: false, place: 'mauville', w: 1, ball: 'poke', t: 'hit', curve: false, alpha: true }, 0.9, 0, 1, () => 0.5);
    expect(r?.chance).toBe(ALPHA_SURE);
  });
  it('an ordinary one still runs off', () => {
    expect(throwMany('pidgeot', false, 'mauville').at(-1)).not.toBe('broke');
  });
});
