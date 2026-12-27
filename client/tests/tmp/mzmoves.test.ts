import { test } from 'vitest';
import { HEROES } from '../../src/game/games/maze/boons';
import { movePool } from '../../src/game/games/maze/run';
import { mmove } from '../../src/game/games/maze/moves';
import { koMove } from '../../src/game/dex';
import { writeFileSync } from 'node:fs';
test('dump', () => {
  const all = new Map<string, any>(); const lines: string[] = [];
  for (const h of HEROES) { lines.push(h.id + ': ' + JSON.stringify((h as any).sp ?? (h as any).line ?? Object.keys(h))); for (const sp of [...(h as any).st, ...((h as any).id === 'eevee' ? ['vaporeon','jolteon','flareon','espeon','umbreon','leafeon','glaceon','sylveon'] : [])]) for (const id of movePool(sp)) { const m = mmove(id); if (m) all.set(id, m); } }
  const by = new Map<string, string[]>();
  for (const [id, m] of all) { const k = m.way + ' ' + m.look; by.set(k, [...(by.get(k) ?? []), koMove(id)]); }
  const out = [...by.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, v]) => `${v.length}\t${k}\t${v.join(', ')}`);
  writeFileSync('/tmp/claude-0/s/223800034615/scratchpad/mzmoves.txt', lines.join('\n') + '\n\ntotal ' + all.size + ' groups ' + by.size + '\n' + out.join('\n'));
});
