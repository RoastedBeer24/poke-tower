import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// The browser's own confirm() / prompt() / alert() are never used (ui/ask.tsx): in the PC app a closed native dialog can leave
// the page without the keyboard until the window is switched away and back, and prompt() does not exist there.
describe('확인 창', () => {
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== 'vendor') walk(p); } else if (/\.tsx?$/.test(f)) files.push(p); } };
  walk(join(__dirname, '../src'));
  it('no native dialogs anywhere but the fallback in ui/ask.tsx', () => {
    const bad: string[] = [];
    for (const p of files) {
      if (p.endsWith(join('ui', 'ask.tsx'))) continue;
      readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (/(^|[^A-Za-z0-9_.$])(window\.)?(confirm|prompt|alert)\(/.test(l)) bad.push(`${p}:${i + 1}`); });
    }
    expect(bad).toEqual([]);
  });
  it('every answer of the game\'s own window is awaited', () => {
    const bad: string[] = [];
    for (const p of files) {
      if (p.endsWith(join('ui', 'ask.tsx'))) continue;
      readFileSync(p, 'utf8').split('\n').forEach((l, i) => { for (const m of l.matchAll(/(.{0,6})\b(askYes|askLine)\(/g)) if (m[1] !== 'await ') bad.push(`${p}:${i + 1} ${m[0]}`); });
    }
    expect(bad).toEqual([]);
  });
});
