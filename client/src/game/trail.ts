// 발자국 추적 (A9): each day one rare Pokemon leaves a trail of footprints across one of 아스달's wild maps (the same
// for everyone). Follow the prints to its hiding place at the end; met once a day (flag `trail:<day>`).
const MAPS = ['asdal/route1', 'asdal/route2', 'asdal/route3', 'asdal/route5', 'asdal/route6', 'asdal/forest', 'asdal/abydos', 'asdal/ruins'];
const MONS = ['absol', 'zorua', 'riolu', 'larvitar', 'gible', 'deino', 'eevee', 'ralts', 'beldum', 'axew', 'goomy', 'jangmoo', 'frigibax', 'dreepy'];

export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Trail { map: string; species: string; prints: { x: number; y: number; dir: Dir }[]; den: { x: number; y: number } }

const rng = (seed: number) => () => { seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x6d2b79f5) >>> 0; return seed / 4294967296; };
export const today = (now = Date.now()) => Math.floor(now / 86_400_000);

/** Today's trail, laid over the map's grass (wild cells), or null before 1장 is over / once met today. */
export function trailFor(day: number, flags: string[], grass: (map: string) => [number, number][] | undefined): Trail | null {
  if (!flags.includes('ch1') || flags.includes(`trail:${day}`)) return null;
  const r = rng(day * 2654435761);
  const open = MAPS.filter(m => (grass(m)?.length ?? 0) >= 20 && (m !== 'asdal/abydos' || flags.includes('ch4')) && (m !== 'asdal/route6' || flags.includes('ch2')));
  if (!open.length) return null;
  const map = open[Math.floor(r() * open.length)];
  const cells = grass(map)!;
  const ok = new Set(cells.map(([x, y]) => `${x},${y}`));
  let [x, y] = cells[Math.floor(r() * cells.length)];
  const prints: Trail['prints'] = [];
  const seen = new Set([`${x},${y}`]);
  const D: [Dir, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
  for (let i = 0; i < 16; i++) {
    const next = D.filter(([, dx, dy]) => ok.has(`${x + dx},${y + dy}`) && !seen.has(`${x + dx},${y + dy}`));
    if (!next.length) break;
    const [dir, dx, dy] = next[Math.floor(r() * next.length)];
    prints.push({ x, y, dir });
    x += dx; y += dy;
    seen.add(`${x},${y}`);
  }
  return { map, species: MONS[Math.floor(r() * MONS.length)], prints, den: { x, y } };
}
