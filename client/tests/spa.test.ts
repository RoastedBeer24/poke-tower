// 화산 온천 (game/spa.ts)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { emptyMeta } from '../src/ui/save';
import { createMon } from '../src/game/mon';
import { homeOf } from '../src/game/home';
import { SPA_DAY, SPA_EDGE, SPA_KEEPER, SPA_MAP, SPA_RIM, SPA_STEP, SPA_WATER, bathers, moodOf, spaBlock, spaFull, spaGain, spaIn, spaLine, spaOut } from '../src/game/spa';
import { compactSave } from '../src/game/saveSize';
import type { SaveSlot, Meta } from '../src/game/types';

const fresh = () => { const m = emptyMeta(); homeOf(m); return m; };
const slot = (meta: Meta) => ({ meta, updatedAt: 1 }) as unknown as SaveSlot;
describe('화산 온천', () => {
  const withMons = () => { const m = fresh(); m.storage = { mons: ['charizard', 'squirtle', 'gengar', 'lapras'].map(s => createMon(s, { level: 50 })), capacity: 0 } as never; for (const x of (m as Meta).storage!.mons) x.friendship = 70; return m; };
  it('soaks three at most, one friendship every four minutes, fifteen a day', () => {
    const m = withMons(), [a, b, c, d] = m.storage!.mons, t = 1e12;
    for (const x of [a!, b!, c!]) expect(spaIn(m, x.uid, t)).toBe(true);
    expect(spaBlock(m, d!.uid)).toMatch(/3마리/);
    expect(bathers(m).length).toBe(3);
    expect(spaGain(m, a!.uid, t + SPA_STEP * 5, 9)).toBe(5);
    expect(spaOut(m, a!.uid, t + SPA_STEP * 5, 9)).toMatchObject({ gain: 5 });
    expect(a!.friendship).toBe(75);
    expect(a!.diary?.some(e => e.k === 'spa')).toBe(true);
    spaIn(m, a!.uid, t);
    expect(spaOut(m, a!.uid, t + SPA_STEP * 500, 9)?.gain).toBe(SPA_DAY - 5);
    expect(spaFull(m, b!.uid, t + SPA_STEP * 500, 9)).toBe(true);
    m.storage!.mons = m.storage!.mons.filter(x => x !== b);
    expect(bathers(m).length).toBe(1);
    const s = slot(m); compactSave(s, t, 10); expect(s.meta.spa?.got).toBeUndefined();
  });
  it('each takes to the water its own way', () => {
    expect([moodOf('squirtle'), moodOf('charizard'), moodOf('gengar'), moodOf('glaceon')]).toEqual(['swim', 'feet', 'soak', 'dizzy']);
    for (const sp of ['bulbasaur', 'pikachu', 'eevee', 'gengar', 'onix']) expect(spaLine(sp)).toBeTruthy();
  });
  it('the map: bathers in the water, feet on the rim, the keeper on open ground', () => {
    const j = JSON.parse(readFileSync(`public/region/${SPA_MAP}.json`, 'utf8')) as { walk: string[]; surf: string[]; pad: number };
    for (const [x, y] of SPA_WATER) expect(j.surf[y]![x]).toBe('1');
    for (const [x, y] of [...SPA_EDGE, ...SPA_RIM]) expect(j.walk[y]![x]).toBe('0');
    expect(j.walk[SPA_KEEPER[1]]![SPA_KEEPER[0]]).toBe('1');
    for (const [x] of SPA_RIM.slice(0, 6)) expect(j.walk[19]![x!]).toBe('1');
  });
});
