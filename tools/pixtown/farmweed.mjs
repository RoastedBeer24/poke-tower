// The weeds on a farm zone not opened yet (chars/farm_weed_<season>.png, stood by ui/farm/useFarm.tsx).   node tools/pixtown/farmweed.mjs
import { writeFileSync } from 'fs'; import { N } from './land.mjs'; import { Pic } from './kit.mjs'; import { png } from '../legendplaces/lib.mjs';
for (const [se, [a, tip]] of Object.entries({ spring: ['leaf', 'lawn'], summer: ['leaf', 'leaf'], autumn: ['olive', 'gold'], winter: ['olive', 'frost'] })) {
  const p = N.tuft(a, 12, 12, 2, { tip }), q = new Pic(16, 16); for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const X = i + Math.round((16 - p.w) / 2), Y = j + 16 - p.h; if (X >= 0 && X < 16 && Y >= 0 && p.d[j * p.w + i]) q.d[Y * 16 + X] = p.d[j * p.w + i]; }
  writeFileSync(new URL(`../../client/public/town/chars/farm_weed_${se}.png`, import.meta.url), png(q));
}
