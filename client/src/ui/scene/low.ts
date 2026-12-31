// The place one stands at, seen from close by with an eye that looks along the ground (the catch screen, owner's call 2026-12-31): the same drawing as the town's (hd.ts), another camera.
// The town's own drawing goes on behind the window with its own tilt, so the tilt is set for the length of one picture only (`shot`).
import { SceneHd, type HdData } from './hd';
import { TILT, setTilt } from './scene3';

export interface Eye { /** the point looked at, px of the map, and its height over the ground there */ x: number; y: number; up: number; /** degrees down */ tilt: number; /** px from the eye to that point */ far: number; /** px of the world the picture is high there */ tall: number }
const D = Math.PI / 180;
export class SceneLow extends SceneHd {
  private floor = 0; private at = '';
  constructor(cv: HTMLCanvasElement) { super(cv, 16); }
  /** one picture: `put` stands things into it */
  shot(e: Eye, w: number, h: number, dpr: number, put: () => void) {
    const was = TILT / D; setTilt(e.tilt);
    try { this.begin(e.x, e.y, h / e.tall, dpr, w, h, true, e.far); const k = `${e.x},${e.y}`; if (this.at !== k) { this.at = k; this.floor = this.zAt(e.x, e.y); }
      this.cam.x = e.x; this.cam.y = e.y; this.cam.z = this.camZ = this.floor + e.up; const wide = 330, T = 64; this.gbox = { x: Math.floor((e.x - wide) / T) * T, y: Math.floor((e.y - 520) / T) * T, w: Math.ceil(wide * 2 / T + 1) * T, h: Math.ceil((520 + e.far) / T + 1) * T };
      put(); this.end({ water: true }); } finally { setTilt(was); }
  }
  heightAt(x: number, y: number) { return this.zAt(x, y); }
}
/** the box of every face of a drawing, its models at their places too (what drifts, falls and shines is left out) */
export function eachFace(d: HdData, f: (x0: number, y0: number, x1: number, y1: number, top: number) => void) {
  const v = d.buf, box = (q: number, X: number, Y: number, Z: number) => { const o = q * 44; if (v[o + 8]! > 4.5 && v[o + 8]! < 9) return; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, t = -1e9; for (let i = 0; i < 4; i++) { const x = v[o + i * 11]!, y = v[o + i * 11 + 1]!, z = v[o + i * 11 + 2]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z > t) t = z; } f(x0 + X, y0 + Y, x1 + X, y1 + Y, t + Z); };
  for (const g of d.hd.groups) for (let q = g.from; q < g.from + g.n; q++) box(q, 0, 0, 0); for (const m of d.hd.models) for (const p of m.at) for (let q = m.from; q < m.from + m.n; q++) box(q, p[0], p[1], p[2] ?? 0);
}
export type { HdData };
