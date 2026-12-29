// What a worker is seen to do during a piece of work (owner's report, 2026-12: they stood on one cell and hopped). Only for the eye: the engine (engine.ts) knows a job as
// a place, a start and an end; here that time is filled with what such work looks like: strokes from one side of the bed and then the other, a crop carried to the gate and
// back, coal fetched for the oven, a round from gate to gate at night, a word with a friend. No rule, nothing saved; the chance comes from outside, so a test can hold it.
import type { Job, Task } from './types';

export type At = [number, number];
export interface Beat {
  /** walk there first (`near`: beside it, turned to it) */ to?: At; near?: boolean;
  /** then look at this cell */ face?: At;
  /** strokes of the job, 1.1 s each, with its own effect */ work?: number;
  /** a balloon over the head (EMOTIONS index of the town) */ emo?: number;
  /** what is carried from here on: a good's id, or '' = laid down */ load?: string;
  /** and stands still this long, ms */ rest?: number;
}
export interface Stage {
  k: Task; /** where it stands */ at: At; /** energy 0-100 */ e: number;
  may: (x: number, y: number) => boolean; rnd: () => number;
  /** where picked crops are put down */ pile?: At; /** the crop on the cell, or what waits by the gate */ good?: string;
  /** the door the load goes to */ store?: At; /** the gates a patrol goes round */ gates?: At[];
  /** Pokemon of the barn that are out on the grass */ herd?: At[]; /** others with nothing to do */ mates?: At[];
}
const SIDES: At[] = [[1, 0], [-1, 0], [0, 1], [0, -1]], gap = (a: At, b: At) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const pick = <T,>(l: T[], r: () => number): T | undefined => l[Math.floor(r() * l.length)];
/** A free cell beside `c`, another one than where it stands. */
const side = (s: Stage, c: At): At | undefined => pick(SIDES.map(([x, y]): At => [c[0] + x, c[1] + y]).filter(p => s.may(...p) && gap(p, s.at) > 0), s.rnd);
/** A free cell some steps off. */
const off = (s: Stage, c: At, lo: number, hi: number): At | undefined => { const l: At[] = []; for (let y = -hi; y <= hi; y++) for (let x = -hi; x <= hi; x++) { const p: At = [c[0] + x, c[1] + y], d = gap(p, c); if (d >= lo && d <= hi && s.may(...p)) l.push(p); } return pick(l, s.rnd); };
/** A breath: longer and with a drop of sweat when tired. */
const breath = (s: Stage): Beat => (s.e < 25 ? { rest: 3200, emo: 2 } : { rest: 900 + s.rnd() * 1400 });

/** One round of what is seen; asked again when it is over. */
export function round(s: Stage): Beat[] {
  const { k, rnd } = s, c: At = [k.x, k.y], j: Job | 'eat' | 'sleep' | 'idle' = k.j, n = 2 + Math.floor(rnd() * 2);
  const other = (at = c): Beat[] => { const p = side(s, at); return p ? [{ to: p, face: at }] : [{ face: at }]; };
  /** at a door or an oven: work, a step aside, back to it */
  const bench = (fetch?: string): Beat[] => {
    const p = off(s, c, fetch ? 2 : 1, fetch ? 4 : 2), out: Beat[] = [{ to: c, face: [c[0], c[1] - 1], work: n + 1 }, breath(s)];
    if (p) out.push({ to: p, rest: 700 + rnd() * 900, load: fetch ?? '' }, { to: c, face: [c[0], c[1] - 1], work: 1, load: '' }, { rest: 700 }); return out;
  };
  switch (j) {
    case 'sleep': return [{ rest: 5000 }];
    case 'eat': return [{ to: c, near: true, face: c, rest: 900, emo: 0 }, { rest: 2600 }, ...other(), { rest: 2600 }];
    case 'idle': {
      const m = s.mates?.filter(q => gap(q, s.at) <= 8 && gap(q, s.at) > 1), f = m && rnd() < 0.35 ? pick(m, rnd) : undefined;
      if (f) return [{ to: f, near: true, face: f, rest: 1400, emo: pick([0, 9, 1], rnd)! }, { rest: 2600 + rnd() * 2000 }];
      const p = off(s, c, 1, 4); return [...(p ? [{ to: p }] : []), { rest: 2500 + rnd() * 4500, ...(rnd() < 0.25 ? { emo: 9 } : {}) }];
    }
    case 'till': case 'water': return [{ face: c, work: n }, breath(s), ...other(), { face: c, work: n }, breath(s)];
    case 'sow': return [{ face: c, work: 1 }, { rest: 700 }, { face: c, work: 1 }, breath(s), ...other()];
    case 'pick': return [{ to: c, near: true, face: c, work: n }, ...(s.pile && gap(s.pile, c) <= 12 ? [{ load: s.good ?? '', rest: 500 }, { to: s.pile, near: true, face: s.pile, load: '', rest: 900, emo: 0 }, { to: c, near: true, face: c }] : [breath(s)])];
    case 'carry': return s.store && gap(s.store, c) > 0 ? [{ to: c, near: true, face: c, rest: 1100 }, { load: s.good ?? '', rest: 300 }, { to: s.store, face: [s.store[0], s.store[1] - 1], load: '', rest: 1000, work: 1 }] : bench(s.good);
    case 'gather': return [{ face: c, work: n + 1 }, breath(s), ...other(), { face: c, work: n }, breath(s)];
    case 'fire': return bench('coal');
    case 'care': { const h = rnd() < 0.7 ? pick(s.herd ?? [], rnd) : undefined; return h ? [{ to: h, near: true, face: h, work: 1, rest: 1500 }, { rest: 1600 }] : bench('wheat'); }
    case 'craft': case 'mix': case 'cool': case 'power': return bench();
    case 'patrol': {
      const g = (s.gates ?? []).filter(q => gap(q, s.at) > 2), next = pick([...g].sort((a, b) => gap(a, s.at) - gap(b, s.at)).slice(0, 3), rnd) ?? c;
      return [{ to: next }, { face: [next[0] - 1, next[1]], rest: 1300 }, { face: [next[0] + 1, next[1]], rest: 1300, ...(rnd() < 0.3 ? { emo: 8 } : {}) }, { work: 1 }];
    }
  }
}
/** Whether there is time for another round: whoever went off with a load is back at the work's end. */
export const lasts = (k: Task, now: number) => now < k.e - 2500;
