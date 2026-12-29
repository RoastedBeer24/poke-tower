import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { NIGHT, nightOf } from '../src/game/ambient';
import { moonShare } from '../src/ui/scene/nightLife';

const mapOf = (key: string) => JSON.parse(readFileSync(key.includes('/') ? `public/region/${key}.json` : `public/town/${key}.json`, 'utf8')) as { outdoor?: boolean; scene?: string; walk: string[]; water?: string[]; surf?: string[]; shallow?: string[] };
const some = (rows?: string[]) => !!rows?.some(r => r.includes('1'));
describe('the outdoor maps by night', () => {
  it('asks each map only for what it has', () => {
    for (const [key, n] of Object.entries(NIGHT)) {
      const m = mapOf(key);
      expect(m.outdoor ?? key === 'mauville', key).toBe(true); expect(m.scene, key).toBeTruthy();
      if (n.water) expect(some(m.water) || some(m.surf), key + ' water').toBe(true);
      if (n.tide) expect(some(m.shallow), key + ' shallows').toBe(true);
      if (n.spores) { const b = inflateSync(readFileSync(`public/scenes/${key.replace('/', '_')}.bin`)), h = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()) as { lights: number[][] }; expect(h.lights.filter(l => !l[5]).length, key + ' glowing mushrooms').toBeGreaterThan(2); }
      for (const c of [n.spores, n.drift?.[0], n.tide, n.sparkle]) if (c) expect(c).toMatch(/^\d+,\d+,\d+$/);
    }
  });
  it('has frost where the winter lays snow, and no pollen in the air anywhere (small lights everywhere were too much)', () => {
    for (const k of ['asdal/home_farm', 'asdal/flowerhill']) { expect(nightOf(k, 'winter')!.drift).toBeUndefined(); expect(nightOf(k, 'winter')!.sparkle).toBeTruthy(); expect(nightOf(k, 'summer')!.drift).toBeUndefined(); }
    expect(nightOf('towerlobby', 'summer')).toBeUndefined();
  });
  it('has no fireflies (they are animals: owner\'s rule)', () => {
    for (const f of ['src/ui/screens/Town.tsx', 'src/styles.css']) expect(readFileSync(f, 'utf8')).not.toMatch(/firefly/i);
  });
  it('shines most at the full moon', () => {
    const newMoon = Date.UTC(2000, 0, 6, 18, 14), day = 86400_000;
    expect(moonShare(newMoon)).toBeLessThan(0.01); expect(moonShare(newMoon + 14.765 * day)).toBeGreaterThan(0.99);
  });
});
