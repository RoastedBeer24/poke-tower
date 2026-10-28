import { it, expect } from 'vitest';
import { estimateDamage, gimmickPower } from '../src/game/battle/calc';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

it('damage preview counts weather, Tera, Z-Moves and Max Moves', () => {
  const r = new Rng(1);
  const a = createMon('charmeleon', { level: 30, rng: r }), d = createMon('krokorok', { level: 30, rng: r });
  const at = { mon: a, hpPct: 1 }, df = { mon: d, hpPct: 1 };
  const plain = estimateDamage('firefang', at, df)!.max;
  // (the preview rounds like the simulator, so multipliers come out a little under or over)
  expect(estimateDamage('firefang', at, df, { weather: 'sunnyday' })!.max / plain).toBeCloseTo(1.5, 1);
  expect(estimateDamage('firefang', { ...at, tera: 'Fire' }, df)!.max).toBeGreaterThan(plain * 1.3); // STAB 1.5 -> 2
  const maxBp = gimmickPower('firefang', 'dynamax')!;
  const zBp = gimmickPower('firefang', 'zmove')!;
  expect(maxBp).toBeGreaterThan(65);
  expect(zBp).toBeGreaterThan(65);
  expect(estimateDamage('maxflare', at, df, { bp: maxBp })!.max).toBeGreaterThan(plain * 1.6);
  expect(estimateDamage('infernooverdrive', at, df, { bp: zBp })!.max).toBeGreaterThan(plain * 1.6);
  expect(gimmickPower('growl', 'dynamax')).toBeUndefined();
});

it('damage preview counts the attacker\'s own ability and passive', () => {
  const r = new Rng(2);
  const a = createMon('charmeleon', { level: 30, rng: r }), d = createMon('krokorok', { level: 30, rng: r });
  a.ability = 'blaze';
  const full = estimateDamage('ember', { mon: a, hpPct: 1 }, { mon: d, hpPct: 1 })!.max;
  const low = estimateDamage('ember', { mon: a, hpPct: 0.3 }, { mon: d, hpPct: 1 })!.max;
  expect(Math.abs(low / full - 1.5)).toBeLessThan(0.1);
  a.ability = 'solarpower'; a.passive = 'technician'; // ember has 40 power -> 1.5x
  expect(Math.abs(estimateDamage('ember', { mon: a, hpPct: 1 }, { mon: d, hpPct: 1 })!.max / full - 1.5)).toBeLessThan(0.1);
  const m = createMon('azumarill', { level: 30, rng: r });
  m.ability = 'thickfat';
  const plain = estimateDamage('aquatail', { mon: m, hpPct: 1 }, { mon: d, hpPct: 1 })!.max;
  m.ability = 'hugepower';
  expect(estimateDamage('aquatail', { mon: m, hpPct: 1 }, { mon: d, hpPct: 1 })!.max / plain).toBeGreaterThan(1.8);
});
