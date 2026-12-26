import { expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { useName } from '../src/game/useNames';
import { GAMES } from '../src/game/games/common';
import { OBSTACLE_NAME } from '../src/game/obstacles';

it('names every usage counter in Korean for the admin statistics', () => {
  const keys = new Set<string>(['sandwich', 'cook', ...Object.keys(GAMES).flatMap(g => [`play:${g}`, `clear:${g}`]), ...Object.keys(OBSTACLE_NAME).map(k => `obstacle:${k}`)]);
  for (const f of readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(f => /\.tsx?$/.test(f))) for (const m of readFileSync(`src/${f}`, 'utf8').matchAll(/note(?:Stat|Use)\([\w.!]*meta, '([\w:]+)'/g)) keys.add(m[1]!);
  expect(keys.size).toBeGreaterThan(70); expect([...keys].filter(k => !/[가-힣]/.test(useName(k)))).toEqual([]);
});
