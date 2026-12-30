import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { RAID_KINDS } from '../src/game/raid/stars';
import { LEGEND_BOSSES } from '../src/game/legend/list';
import { SECOND_KINDS } from '../src/game/raid/second';
import { hasBody, monId, type Model } from '../src/ui/scene/mon3d';
import { bossSize } from '../src/ui/scene/monFight';

describe('bodies in the fights', () => {
  it('has a file for every body named', () => { for (const id of [...RAID_KINDS, ...LEGEND_BOSSES, ...SECOND_KINDS]) { const m = monId(id); if (hasBody(m)) expect(existsSync(`public/mon3d/${m}.bin`), m).toBe(true); } });
  it('nearly every boss is a body', () => { const all = [...new Set([...RAID_KINDS, ...LEGEND_BOSSES, ...SECOND_KINDS])], no = all.filter(id => !hasBody(monId(id))); if (no.length) console.log('sheets still:', no.join(' ')); expect(no.length / all.length).toBeLessThan(0.05); });
  it('makes bosses about as large as each other', () => {
    for (const [top, wide, long, k] of [[60, 40, 50, 0.5], [20, 20, 30, 0.6], [40, 120, 60, 0.6], [90, 60, 200, 0.5]] as const) { const m = { top, low: 0, wide, long, k } as Model, z = bossSize(m, 80); expect(z).toBeGreaterThanOrEqual(1.4); expect(Math.max(top, wide) * k * z).toBeLessThan(125); expect(Math.max(top, wide) * k * z).toBeGreaterThan(35); }
  });
});
