// Farms to try things on (tests/newFarm*.test.ts).
import { emptyMeta } from '../src/ui/save';
import { createMon } from '../src/game/mon';
import { Rng } from '../src/game/rng';
import type { Meta, Mon } from '../src/game/types';
import { CROPS, type CropId } from '../src/game/home';
import { newFarm, setCrew } from '../src/game/farm/farm';
import { FARM_XP } from '../src/game/farm/build';
import { newLine } from '../src/game/farm/engine';
export { CROPS };
export const HOUR_MS = 3600_000;
let id = 0;
export const mon = (sp: string, over: Partial<Mon> = {}): Mon => ({ ...createMon(sp, { level: 50, rng: new Rng(7) } as never), uid: `t${id++}-${sp}`, ...over }) as Mon;
export const START = new Date(2027, 3, 12, 8, 5).getTime();
export function farm(sps: string[], crops: CropId[] = ['leek', 'potato', 'lettuce', 'potato']): Meta {
  const m = emptyMeta(); m.tp = 100_000; m.storage = { ...(m.storage ?? {}), mons: sps.map(s => mon(s)) } as Meta['storage']; const f = (m.farm = newFarm(START, 12345));
  f.cfg.budget = 5000; f.cfg.lines.z0 = crops.map(c => ({ ...newLine(), c: [c] })); setCrew(m, m.storage!.mons.map(x => x.uid)); return m;
}
export function big(): Meta {
  const m = farm(['venusaur', 'blastoise', 'scizor', 'machamp', 'excadrill', 'pelipper', 'vaporeon', 'heracross', 'leafeon', 'lapras', 'snorlax', 'donphan'].slice(0, 6)); const f = m.farm!; f.xp = FARM_XP[29]!; f.zones = 8; for (const b of ['farm', 'ship'] as const) f.build[b]!.lv = 4; f.build.dorm = { lv: 3, x: 30, y: 15 };
  m.storage!.mons.push(...['vaporeon', 'heracross', 'leafeon', 'lapras', 'snorlax', 'donphan'].map(s => mon(s))); f.cfg.budget = 50_000; m.tp = 1e6;
  const C: CropId[] = ['strawberry', 'herb', 'pepper', 'basil', 'oranberry', 'bigmushroom', 'onion', 'wheat']; C.forEach((c, z) => { f.cfg.lines[`z${z}` as 'z0'] = [0, 1, 2, 3].map(() => ({ ...newLine(), c: [c] })); }); setCrew(m, m.storage!.mons.map(x => x.uid)); return m;
}
