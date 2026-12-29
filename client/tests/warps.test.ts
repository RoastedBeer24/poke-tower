import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

// Every way out of a map lands on a way that leads back (a warp's `id` is its target's place in the TARGET map's list:
// ui/screens/Town.tsx arrives on `m.warps[w.id] ?? m.warps[0]`). A wrong id drops you at another door of that map.
interface Warp { x: number; y: number; to: string; id: number; dir?: string }
interface MapFile { walk: string[]; warps: Warp[]; pad?: number }
const DIRS = ['public/town', 'public/region/asdal'] as const;
const maps = new Map<string, MapFile>();
for (const d of DIRS) for (const f of readdirSync(d)) if (f.endsWith('.json')) {
  const j = JSON.parse(readFileSync(`${d}/${f}`, 'utf8')) as MapFile;
  if (Array.isArray(j.warps) && Array.isArray(j.walk)) maps.set((d.endsWith('asdal') ? 'asdal/' : '') + f.slice(0, -5), j);
}
/** The house door and the rooms behind it stand for whichever house the player owns (Town's `alias`), and the plaza keeps inert placeholder warps. */
const loose = (from: string, to: string) => from.startsWith('asdal/home') || to.startsWith('asdal/home');

describe('map warps', () => {
  it('reads the maps', () => { expect(maps.size).toBeGreaterThan(25); expect(maps.has('mauville')).toBe(true); });
  it('every warp lands on a warp that leads back', () => {
    const bad: string[] = [];
    for (const [key, m] of maps) m.warps.forEach((w, i) => {
      const t = maps.get(w.to);
      if (!t || loose(key, w.to)) return;   // region keys and unbuilt targets are checked where they are resolved
      const land = t.warps[w.id];
      if (!land) { bad.push(`${key}[${i}] -> ${w.to} id ${w.id}: no such warp`); return; }
      if (land.to !== key) bad.push(`${key}[${i}] (${w.x},${w.y}) -> ${w.to} id ${w.id}: lands on the way to ${land.to}`);
    });
    expect(bad, bad.join('\n')).toEqual([]);
  });
  // The game builds its sign and people spots from the region index, the collision from the map itself: a place redrawn
  // without its index entry had signs you could read where none stood (tools/pixtown/land.mjs writes both now).
  it('the region index names each map\'s own signs and people', () => {
    const index = JSON.parse(readFileSync('public/region/asdal/index.json', 'utf8')) as Record<string, { signs: { x: number; y: number; door?: number }[]; npcs: { id: string; x: number; y: number }[] }>;
    for (const [key, m] of maps) {
      const e = index[key]; if (!e) continue;
      const own = m as MapFile & { signs?: { x: number; y: number }[]; npcs?: { id: string; x: number; y: number }[] };
      // (a sign with `door` = the words of a door that is only scenery: the game's own, not on the map)
      expect(e.signs.filter(g => !g.door).map(g => `${g.x},${g.y}`), key).toEqual((own.signs ?? []).map(g => `${g.x},${g.y}`));
      expect(e.npcs.map(n => `${n.id}@${n.x},${n.y}`), key).toEqual((own.npcs ?? []).map(n => `${n.id}@${n.x},${n.y}`));
    }
  });
});
