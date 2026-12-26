// Short ways to write a boss down (bosses/*.ts): who it is, how it walks between attacks, its attacks one by one. Nothing here is an attack: every boss has its own.
import type { Act, BossDef, Fight, Script } from './engine';
import { species } from '../dex';

export const PI = Math.PI, TAU = PI * 2;
export const { sin, cos, atan2, hypot, min, max, floor } = Math;
export type Run = (g: Fight, c: Script) => number;
/** id, move, phases ('012'), weight (0 = the great attack), rest after it, what it does, when it may be used. */
export type A = [string, string, string, number, number, Run, ((g: Fight) => boolean)?];
/** How it moves while it does nothing. */
export const DRIFT = {
  /** Round the trainer, at a distance. */
  circle: (g: Fight) => { const b = g.boss, h = g.hero; if (b.goal) return; g.mem.dir ??= 1; const a = atan2(b.y - h.y, b.x - h.x) + g.mem.dir * 0.7, x = h.x + cos(a) * 118, y = h.y + sin(a) * 100, [p, q] = g.clip(x, y, g.def.body); if (hypot(p - x, q - y) > 26) g.mem.dir = -g.mem.dir; g.go(p, q, g.def.walk); },
  /** Backs away from whoever comes close, else sideways. */
  keep: (g: Fight) => { const b = g.boss, d = g.dist(); if (b.goal) return; const a = g.aim(); if (d < 96) { const q = a + PI + g.rnd(-0.8, 0.8); g.go(b.x + cos(q) * 80, b.y + sin(q) * 70, g.def.walk * 1.7); } else g.go(b.x + cos(a + PI / 2) * 40, b.y + sin(a + PI / 2) * 36, g.def.walk); },
  /** Walks up to the trainer. */
  chase: (g: Fight) => { if (g.dist() > 104 && !g.boss.goal) g.go(g.hero.x, g.hero.y, g.def.walk); else if (g.dist() < 86) g.boss.goal = null; },
  /** Here and there, never long in one place. */
  flit: (g: Fight) => { if (!g.boss.goal) { const [x, y] = g.spot(40, 80); g.go(x, y, g.def.walk); } },
  /** Goes back to the middle and stays there. */
  still: (g: Fight) => { if (!g.boss.goal && hypot(g.boss.x, g.boss.y) > 30) g.go(0, -20, g.def.walk); },
};
export interface Who {
  look: string; intro: string; two: string; three: string;      // its element, the lines at the start and at each new phase
  forms?: string[]; walk?: number; body?: number; float?: boolean; drift?: keyof typeof DRIFT | ((g: Fight) => void); weather?: string | (string | undefined)[]; shrink?: [number, number, number];
  bgm?: string; onPhase?: (g: Fight, n: number) => void;
}
export function boss(sp: string, title: string, place: string, w: Who, acts: A[]): BossDef {
  const f = w.forms ?? [sp], size = species(sp).heightm;
  return {
    sp, title, place, look: w.look, rx: 250, ry: 168, intro: w.intro, lines: ['', w.two, w.three], forms: [f[0]!, f[1] ?? f[0]!, f[2] ?? f[1] ?? f[0]!], walk: w.walk ?? 46, float: w.float, body: w.body ?? (size < 0.9 ? 11 : size < 1.9 ? 15 : size < 3.4 ? 20 : 25), shrink: w.shrink, bgm: w.bgm, onPhase: w.onPhase,
    weather: w.weather ? (typeof w.weather === 'string' ? [w.weather, w.weather, w.weather] : w.weather) : undefined, drift: typeof w.drift === 'function' ? w.drift : DRIFT[w.drift ?? 'circle'],
    acts: acts.map(([id, move, ph, wt, rest, run, when]): Act => ({ id, move, phases: [...ph].map(Number), w: wt, big: wt === 0 || undefined, rest, run, when })),
  };
}

/** `n` times, `d` seconds apart from `t`; answers when it is over. */
export const rep = (c: Script, t: number, n: number, d: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) c.at(t + i * d, () => f(i)); return t + n * d; };
/** 1 more thing from the second phase on, 2 in the third. */
export const more = (g: Fight, a = 1, b = a * 2) => [0, a, b][g.boss.phase]!;
