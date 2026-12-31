// A ball as a body (the catch screen, owner's call 2026-12-31): the game's own picture of it (public/balls/<item>.png, 16 px) wrapped round a sphere cut into two halves, the upper one on a hinge at the back. Nothing is drawn anew: every colour is the picture's.
import type { Beast, Model } from './mon3d';

const LON = 20, LAT = 6, TW = 16, TH = 20;   // (rows 16-19 of its picture: the inside)
const pics = new Map<string, Promise<Uint8Array>>();
export function picOf(item: string): Promise<Uint8Array> {
  const src = `${import.meta.env.BASE_URL}balls/${item}.png`; let p = pics.get(src); if (p) return p;
  p = new Promise<Uint8Array>((ok, no) => { const im = new Image(); im.onload = () => {
    const c = document.createElement('canvas'); c.width = 16; c.height = 16; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0, 16, 16, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let x0 = 16, x1 = 0, y0 = 16, y1 = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (d[(y * 16 + x) * 4 + 3]! > 99) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    // the round of the ball, read out to the edge of what is sampled; the dark outline is left out (a body has its own edge)
    const out = new Uint8Array(TW * TH * 8), cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, r = Math.min(x1 - x0 + 1, y1 - y0 + 1) / 2 - 1.1;
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { let q = [232, 236, 242]; if (y < 16) { let a = (x + 0.5) / 8 - 1, b = (y + 0.5) / 8 - 1; const l = Math.hypot(a, b); if (l > 0.97) { a *= 0.97 / l; b *= 0.97 / l; } const i = (Math.floor(cy + b * r) * 16 + Math.floor(cx + a * r)) * 4; q = [d[i]!, d[i + 1]!, d[i + 2]!]; } else if (y >= 18) q = [92, 98, 112]; for (const s of [0, TH]) { const o = ((y + s) * TW + x) * 4; out[o] = q[0]!; out[o + 1] = q[1]!; out[o + 2] = q[2]!; out[o + 3] = 255; } }
    ok(out); }; im.onerror = () => no(new Error(src)); im.src = src; });
  p.catch(() => pics.delete(src)); pics.set(src, p); return p;
}
let shape: { faces: Float32Array; fb: Int16Array } | null = null;
/** a sphere of radius 1 (front = -z, as every model): faces of 12 places, 8 numbers of the picture, 3 of its direction */
function sphere() {
  if (shape) return shape; const F: number[] = [], B: number[] = [], at = (i: number, j: number) => { const a = (i / LON) * Math.PI * 2, b = (j / LAT) * Math.PI / 2; return [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)] as [number, number, number]; };
  const uv = ([x, y, z]: [number, number, number]) => { const w = Math.sqrt(Math.max(0, 1 - y * y)), X = z <= 0 ? x : (x < 0 ? -1 : 1) * w; return [8 - X * 7.7, 8 - y * 7.7]; };
  for (const up of [1, -1]) for (let j = 0; j < LAT; j++) for (let i = 0; i < LON; i++) { const P = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)].map(p => [p[0], p[1] * up, p[2]] as [number, number, number]); if (up < 0) P.reverse(); const n = [0, 1, 2].map(c => P.reduce((s, p) => s + p[c]!, 0)), l = Math.hypot(...n); F.push(...P.flat(), ...P.flatMap(uv), n[0]! / l, n[1]! / l, n[2]! / l); B.push(up > 0 ? 1 : 0); }
  // the inside: a flat face each, pale in the middle and dark at the rim, seen only while it is open
  for (const up of [1, -1]) for (const [r, v] of [[0.96, 18.5], [0.72, 16.5]] as const) for (let i = 0; i < LON; i += 2) { const q = (k: number) => { const p = at(k, 0); return [p[0] * r, (r < 0.9 ? 0.03 : 0.01) * up * -1, p[2] * r]; }, P = [q(i), q(i + 1), q(i + 2), [0, (r < 0.9 ? 0.03 : 0.01) * -up, 0]]; if (up > 0) P.reverse(); F.push(...P.flat(), 8, v, 9, v, 9, v, 8, v, 0, -up, 0); B.push(up > 0 ? 1 : 0); }
  return shape = { faces: new Float32Array(F), fb: new Int16Array(B) };
}
export class Ball3d {
  private m: Model | null = null; item = '';
  constructor(item: string) { this.wear(item); }
  /** which ball it is */
  wear(item: string) { if (item === this.item) return; this.item = item; void picOf(item).then(pic => { if (this.item !== item) return; const { faces, fb } = sphere(); this.m = { id: 'ball', w: TW, h: TH, k: 1, top: 1, low: -1, sw: [], wide: 2, long: 2, bones: [[-1, 0, 0, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0, 0]], pace: [0, 0], head: -1, quirks: [], fs: 1, n: fb.length, vals: 0, pic, order: [0, 1], fb, faces, anims: {} }; }, () => undefined); }
  get ready() { return !!this.m; }
  /** as it lies there: its middle (px of the world), its radius, turned (rad: over its own forward roll, about the upright, about the way one looks), how far open 0-1 */
  beast(x: number, y: number, z: number, r: number, rot: readonly [number, number, number], open = 0, light?: [number, number, number, number]): Beast | null {
    const m = this.m; if (!m) return null; const D = 180 / Math.PI, a = m.bones[0]!, b = m.bones[1]!; a[4] = rot[0] * D; a[5] = rot[1] * D; a[6] = rot[2] * D; b[4] = -open * 105; return { m, x, y, z, turn: 0, layers: [], yaw: 0, pitch: 0, roll: 0, lean: 0, squash: 0, k: r, shiny: false, wet: false, face: z - 40, up: 0, light };
  }
}
