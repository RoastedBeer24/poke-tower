import { it, expect } from 'vitest';
import { estimateDamage, gimmickPower } from '../src/game/battle/calc';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';

it('damage preview counts weather, Tera, Z-Moves and Max Moves', () => {
  const r = new Rng(1);
  const a = createMon('charmeleon', { level: 30, rng: r }), d = createMon('krokorok', { level: 30, rng: r });
  const at = { mon: a, hpPct: 1 }, df = { mon: d, hpPct: 1 };
  const plain = estimateDamage('firefang', at, df)!.max;
  expect(estimateDamage('firefang', at, df, { weather: 'sunnyday' })!.max).toBeCloseTo(plain * 1.5, 5);
  expect(estimateDamage('firefang', { ...at, tera: 'Fire' }, df)!.max).toBeGreaterThan(plain * 1.3); // STAB 1.5 -> 2
  const maxBp = gimmickPower('firefang', 'dynamax')!;
  const zBp = gimmickPower('firefang', 'zmove')!;
  expect(maxBp).toBeGreaterThan(65);
  expect(zBp).toBeGreaterThan(65);
  expect(estimateDamage('maxflare', at, df, { bp: maxBp })!.max).toBeGreaterThan(plain * 1.6);
  expect(estimateDamage('infernooverdrive', at, df, { bp: zBp })!.max).toBeGreaterThan(plain * 1.6);
  expect(gimmickPower('growl', 'dynamax')).toBeUndefined();
});
