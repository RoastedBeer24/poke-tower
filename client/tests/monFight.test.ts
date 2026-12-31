import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { RAID_KINDS } from '../src/game/raid/stars';
import { LEGEND_BOSSES } from '../src/game/legend/list';
import { SECOND_KINDS } from '../src/game/raid/second';
import { decode, FLOATS, hasBody, modelOf, monId, type Model } from '../src/ui/scene/mon3d';
import { bossSize, FightMons } from '../src/ui/scene/monFight';

describe('bodies in the fights', () => {
  it('has a file for every body named', () => { for (const id of [...RAID_KINDS, ...LEGEND_BOSSES, ...SECOND_KINDS]) { const m = monId(id); if (hasBody(m)) expect(existsSync(`public/mon3d/${m}.bin`), m).toBe(true); } });
  it('nearly every boss is a body', () => { const all = [...new Set([...RAID_KINDS, ...LEGEND_BOSSES, ...SECOND_KINDS])], no = all.filter(id => !hasBody(monId(id))); if (no.length) console.log('sheets still:', no.join(' ')); expect(no.length / all.length).toBeLessThan(0.05); });
  it('makes bosses about as large as each other', () => {
    for (const [top, wide, long, k] of [[60, 40, 50, 0.5], [20, 20, 30, 0.6], [40, 120, 60, 0.6], [90, 60, 200, 0.5]] as const) { const m = { top, low: 0, wide, long, k } as Model, z = bossSize(m, 80); expect(z).toBeGreaterThanOrEqual(1.4); expect(Math.max(top, wide) * k * z).toBeLessThan(125); expect(Math.max(top, wide) * k * z).toBeGreaterThan(35); }
  });
  it('looks where the fight says it looks (right is right)', async () => {
    const b = gunzipSync(readFileSync('public/mon3d/staraptor.bin')), m = decode('staraptor', b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); vi.stubGlobal('fetch', async () => new Response(readFileSync('public/mon3d/staraptor.bin'))); for (let i = 0; i < 100 && !modelOf('staraptor'); i++) await new Promise(r => setTimeout(r, 10));
    for (const [face, dx, dy] of [[0, 1, 0], [Math.PI, -1, 0], [Math.PI / 2, 0, 1], [-Math.PI / 4, 0.7, -0.7]] as const) {
      let at: number[] = []; const pen = { body: (_m: Model, v: Float32Array, n: number) => { const head = [0, 0, 0], all = [0, 0, 0]; for (let i = 0; i < n; i++) { const h = m.fb[i] === m.head ? head : all; h[0]! += v[i * FLOATS]!; h[1]! += v[i * FLOATS + 1]!; h[2]!++; } at = [head[0]! / head[2]! - all[0]! / all[2]!, head[1]! / head[2]! - all[1]! / all[2]!]; return 1; } };
      new FightMons().draw(pen as never, 'staraptor', 'idle', 0, 0, face, 0, 0, 0, 0, { who: {} }); expect(at[0]! * dx + at[1]! * dy, String(face)).toBeGreaterThan(2);
    }
    vi.unstubAllGlobals();
  });
});
