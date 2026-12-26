export type Col = number | string;
type CF = Col | ((...a: number[]) => Col); type AF = number | ((...a: number[]) => number);
export interface Frame { w: number; h: number; ox: number; oy: number; color: Uint32Array; light: Uint32Array }
export class Painter {
  fade: number; lightK: number;
  place(x: number, y: number, flip?: boolean, angle?: number): this;
  put(sx: number, sy: number, c: number, a?: number): void; add(sx: number, sy: number, c: number, k?: number): void; blendPx(sx: number, sy: number, c: number, a: number): void;
  px(x: number, y: number, c: number): void; dot(x: number, y: number, c: number, a?: number): void; blend(x: number, y: number, c: number, a: number): void; light(x: number, y: number, c: number, k?: number): void;
  disc(x: number, y: number, r: number, c: CF, a: AF): void; line(x0: number, y0: number, x1: number, y1: number, c: CF, a?: AF): void; polyline(pts: number[][], c: CF, a?: AF): void;
  beam(x0: number, y0: number, x1: number, y1: number, w: number, c: CF, a?: AF): void; circle(x: number, y: number, r: number, c: CF, a?: AF): void; ellipse(x: number, y: number, rx: number, ry: number, c: CF, a?: AF): void;
  ring(x: number, y: number, r: number, w: number, c: CF, a?: AF): void; arc(x: number, y: number, r: number, w: number | ((u: number) => number), a0: number, a1: number, c: CF, a?: AF): void;
  rect(x: number, y: number, w: number, h: number, c: CF, a?: AF): void; poly(pts: number[][], c: CF, a?: AF): void;
  glow(x: number, y: number, r: number, c: number, k?: number): void; glowLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number, k?: number): void; glowRing(x: number, y: number, R: number, r: number, c: number, k?: number): void;
  text(s: string, x: number, y: number, c: number, o?: { font?: 'mini' | 'big'; scale?: number; align?: 'left' | 'center' | 'right'; outline?: number; shadow?: number; a?: number }): void;
}
export class Rng { constructor(seed: number); next(): number; range(a: number, b: number): number; chance(p: number): boolean }
export const P: Record<'SPARK' | 'MOTE' | 'STREAK' | 'FLAKE' | 'VAPOUR' | 'DUST' | 'STAR' | 'EMBER' | 'SMOKE' | 'FIRE' | 'BRAND' | 'GRIT', number>;
export const PF: Record<'SMOKES' | 'BIG' | 'BACK', number>;
export class Particles { constructor(o?: { seed?: number; ground?: (x: number) => number; sparks?: Col[]; haze?: Col }); count: number; spawn(k: number, x: number, y: number, vx: number, vy: number, life: number, col?: Col, size?: number, delay?: number, flag?: number): void; update(dt: number): void; draw(p: Painter, layer?: 'back' | 'front'): void }
export class Lights { add(x: number, y: number, r: number, c: Col, k: number, life: number): void; update(dt: number): void; draw(p: Painter): void }
export interface LiveFx { t: number; update(dt: number): void; draw(f: Frame, layer?: 'back' | 'front'): void; stop(): void; done(): boolean }
export function createFrame(w: number, h: number, ox?: number, oy?: number): Frame;
export function clearFrame(f: Frame): Frame;
export function painterFor(f: Frame): Painter;
export function createFx(mod: unknown, o?: Record<string, unknown>): LiveFx;
export function crystal(p: Painter, x: number, base: number, h: number, w: number, lean: number, ramp: Col[], o?: { a?: number; white?: boolean; glint?: number }): void;
export function sparkle(p: Painter, x: number, y: number, arm: number, c: number, tip?: number, k?: number): void;
export function bolt(r: Rng, x0: number, y0: number, x1: number, y1: number, o?: { jag?: number; depth?: number }): number[][];
export function forks(r: Rng, path: number[][], o?: { count?: number; len?: number; jag?: number; spread?: number }): number[][][];
export function hex(c: Col): number; export function mix(a: number, b: number, t: number): number; export function at(r: number[], t: number): number; export function rgb(r: number, g: number, b: number): number;
export function noise2(x: number, y: number, seed?: number): number; export function tileFbm(x: number, y: number, px?: number, py?: number, seed?: number, oct?: number): number;
export const WHITE: number; export const PAL: Record<string, string[]>; export const RAMP: Record<string, number[]>;
export const FX: Record<'smallExplosion' | 'plasma' | 'implosion' | 'dirt' | 'flamePillar' | 'geyser' | 'splash' | 'strike' | 'manaBurst' | 'crit', unknown>;
