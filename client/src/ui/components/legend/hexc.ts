import { hex as parse } from '../../../vendor/pixelfx/index.js';

const seen = new Map<string, number>();
/** pixelfx's hex() with its answers kept. The scenes ask for colours inside per-pixel loops, and reading the string anew each time was a few percent of a frame. */
export function hex(c: string | number): number {
  if (typeof c === 'number') return c;
  let v = seen.get(c); if (v === undefined) { v = parse(c) as number; seen.set(c, v); }
  return v;
}

/** How long (a, b) is. Math.hypot guards against overflow and takes any number of arguments, which makes it several times slower than this: it stood in every pixel loop of the two real-time scenes. */
export const hyp = (a: number, b: number) => Math.sqrt(a * a + b * b);
