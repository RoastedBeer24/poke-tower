import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Every person the lobby town places (TownLobby `base`) must stand on a tile you could walk on:
// not on a roof, in a wall or in the trees.
describe('lobby town people', () => {
  it('stand on walkable tiles', () => {
    const src = readFileSync(join(__dirname, '../src/ui/screens/TownLobby.tsx'), 'utf8');
    const i = src.indexOf('const base: Record<string, Spot[]> = {');
    const block = src.slice(i, src.indexOf('\n    };', i));
    const bad: string[] = [];
    let map = '';
    for (const line of block.split('\n')) {
      const m = /^\s{6}(\w+): \(?\[/.exec(line);
      if (m) map = m[1];
      for (const mm of line.matchAll(/npc\('(\w+)', (-?\d+), (-?\d+)|\{ id: '(\w+)', kind: '(mon|npc)', x: (-?\d+), y: (-?\d+)/g)) {
        const id = mm[1] ?? mm[4], x = +(mm[2] ?? mm[6]), y = +(mm[3] ?? mm[7]);
        const d = JSON.parse(readFileSync(join(__dirname, `../public/town/${map}.json`), 'utf8')) as { pad: number; walk: string[] };
        if (d.walk[y + d.pad]?.[x + d.pad] !== '1') bad.push(`${map}:${id} (${x}, ${y})`);
      }
    }
    expect(bad).toEqual([]);
  });
});
