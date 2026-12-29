// Bridges with open ground under them (map JSON `spans`, tools/pixtown/land.mjs): the same cell is two places, the deck and the
// ground below. On the deck you come and go by its ends, under it by its sides; which one somebody is on is `low`. Pure rules:
// the town's steps, click paths, other players (ui/screens/Town.tsx) and tests/spans.test.ts read the same ones.
export interface Span { x: number; y: number; w: number; h: number; /** which way the bridge runs */ dir: 'x' | 'y'; /** rows of cells: '1' = the ground below is open there */ low: string[]; /** the ground's height there, px */ z: number }
export type Spans = Span[] | undefined;
/** The bridge a cell belongs to. */
export const spanAt = (spans: Spans, x: number, y: number): Span | undefined => spans?.find(q => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
/** Is there open ground under this cell of the bridge? */
export const openBelow = (q: Span, x: number, y: number): boolean => q.low[y - q.y]?.[x - q.x] === '1';
/** One step from (x, y): null = there is no such step (off the deck's side, against a wall below), else whether one is under a bridge after it. */
export function spanStep(spans: Spans, x: number, y: number, low: boolean, dx: number, dy: number): boolean | null {
  const f = spanAt(spans, x, y), t = spanAt(spans, x + dx, y + dy);
  if (!f && !t) return false;
  const q = (t ?? f)!, along = q.dir === 'x' ? dx !== 0 : dy !== 0;
  if (!f) return along ? false : openBelow(q, x + dx, y + dy) ? true : null;
  if (!t) return along === !low ? false : null;
  return low ? (openBelow(q, x + dx, y + dy) ? true : null) : false;
}
/** Is somebody seen under a bridge? `low` is where the step they are taking ends; `was` where it began: whoever steps out from under it stays under it until the step is done (the drawing asks this only over the bridge's own cells), or they would be lifted on to the deck for that step. */
export const underNow = (a: { low?: boolean; was?: boolean; x: number; y: number; fx: number; fy: number }): boolean => !!a.low || (!!a.was && (a.fx !== a.x || a.fy !== a.y));
const WAYS = [['down', 0, 1], ['up', 0, -1], ['left', -1, 0], ['right', 1, 0]] as const;
export type Way = (typeof WAYS)[number][0];
export interface PathRules {
  /** can't be walked on (whichever level) */
  shut: (x: number, y: number) => boolean;
  /** only ever a path's last cell (a door) */
  last?: (x: number, y: number) => boolean;
  /** the way a ledge on this cell is hopped */
  ledge?: (x: number, y: number) => Way | undefined;
}
/** The shortest way on foot, cell by cell, keeping to a level inside each bridge: a cell of a bridge is two places. `goal.adjacent` = beside it, where one could step on to it (and, with `goal.low`, on to that level of it). `goal.low` undefined = either level. */
export function findPath(spans: Spans, from: { x: number; y: number; low?: boolean }, goal: { x: number; y: number; low?: boolean; adjacent?: boolean }, rules: PathRules): { x: number; y: number }[] | null {
  const key = (x: number, y: number, low: boolean) => `${x},${y}${low ? ',l' : ''}`;
  const there = (x: number, y: number, low: boolean): boolean => {
    if (!goal.adjacent) return x === goal.x && y === goal.y && (goal.low === undefined || !spanAt(spans, x, y) || low === goal.low);
    const dx = goal.x - x, dy = goal.y - y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
    if (!spanAt(spans, x, y) && !spanAt(spans, goal.x, goal.y)) return true;
    const on = spanStep(spans, x, y, low, dx, dy);
    return on !== null && (goal.low === undefined || on === goal.low);
  };
  const start = key(from.x, from.y, !!from.low), prev = new Map<string, { x: number; y: number; from: string } | null>([[start, null]]);
  const q: [number, number, boolean][] = [[from.x, from.y, !!from.low]];
  for (let i = 0; i < q.length; i++) {
    const [x, y, low] = q[i]!;
    if (there(x, y, low)) {
      const out: { x: number; y: number }[] = [];
      for (let p = prev.get(key(x, y, low)); p; p = prev.get(p.from)) out.unshift({ x: p.x, y: p.y });
      return out;
    }
    for (const [way, dx, dy] of WAYS) {
      let nx = x + dx, ny = y + dy;
      if (rules.ledge?.(nx, ny) === way) { nx += dx; ny += dy; }
      const on = nx === x + dx && ny === y + dy ? spanStep(spans, x, y, low, dx, dy) : false;
      if (on === null || rules.shut(nx, ny)) continue;
      const k = key(nx, ny, on);
      if (prev.has(k) || (rules.last?.(nx, ny) && !(nx === goal.x && ny === goal.y && !goal.adjacent))) continue;
      prev.set(k, { x: nx, y: ny, from: key(x, y, low) });
      q.push([nx, ny, on]);
    }
  }
  return null;
}
/** Another player's level when their game doesn't say it (an older page): by how they came on to the bridge. `prev` = where they were seen last (undefined = first seen: by the way they face). */
export function levelOf(spans: Spans, prev: { x: number; y: number; low?: boolean } | undefined, now: { x: number; y: number; dir?: Way }): boolean {
  const q = spanAt(spans, now.x, now.y);
  if (!q || !openBelow(q, now.x, now.y)) return false;
  const across = now.dir && (q.dir === 'x' ? now.dir === 'up' || now.dir === 'down' : now.dir === 'left' || now.dir === 'right');
  if (!prev) return !!across;
  if (prev.x === now.x && prev.y === now.y) return !!prev.low;
  if (spanAt(spans, prev.x, prev.y) === q) return !!prev.low;
  if (Math.abs(prev.x - now.x) + Math.abs(prev.y - now.y) === 1) return !!spanStep(spans, prev.x, prev.y, !!prev.low, now.x - prev.x, now.y - prev.y);
  // some steps were never heard of: they came from the side the bridge is crossed under from, or from one of its ends
  const beside = q.dir === 'x' ? prev.x >= q.x && prev.x < q.x + q.w : prev.y >= q.y && prev.y < q.y + q.h;
  const end = q.dir === 'x' ? prev.y >= q.y && prev.y < q.y + q.h : prev.x >= q.x && prev.x < q.x + q.w;
  return beside ? true : end ? false : !!across;
}
/** What a click points at round a bridge. at(z) = the cell the click's ray crosses at height z; deckZ = the deck's height. The deck lies over the ground: what the ray meets first counts.
 *  null = no bridge there (the ground is asked as usual). */
export function pickSpan(spans: Spans, deckZ: (q: Span) => number, at: (z: number) => { x: number; y: number }): { x: number; y: number; low: boolean } | null {
  for (const q of spans ?? []) {
    const d = at(deckZ(q));
    if (spanAt([q], d.x, d.y)) return { ...d, low: false };
    const g = at(q.z);
    if (spanAt([q], g.x, g.y) && openBelow(q, g.x, g.y)) return { ...g, low: true };
  }
  return null;
}
