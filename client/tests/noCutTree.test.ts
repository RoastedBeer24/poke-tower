import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// Owner's call (2026-12): Emerald's Cut tree reads as half a tree on the map. It is used nowhere.
const walk = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

describe('no Cut tree anywhere', () => {
  it('no code names it and no picture of it is shipped', () => {
    const src = walk(join(__dirname, '..', 'src')).filter(p => /\.(ts|tsx)$/.test(p));
    for (const p of src) expect(readFileSync(p, 'utf8').includes('cut_tree'), p).toBe(false);
    expect(existsSync(join(__dirname, '..', 'public', 'town', 'chars', 'cut_tree.png'))).toBe(false);
    expect(existsSync(join(__dirname, '..', 'public', 'athlon', 'tree.png'))).toBe(false);
  });
});
