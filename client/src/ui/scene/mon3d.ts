// Pokemon as bodies of boxes on the HD maps (a trial, `?mon3d=1`; owner's call of 2026-12-30: not shown to players yet). The files come from tools/pokemodels/ingame.mjs: faces in their bone's own space and motions read off 12 times a
// second. Every body is posed on the processor (a few hundred faces) and all of them go to the graphics card in one lump a frame: hd.ts draws them in the shadow and the picture passes.
import IDS from '../../data/mon3d.json';
import type { Body, Kind } from './monBody';

export const MON3D = typeof location !== 'undefined' && /[?&]mon3d=[12]/.test(location.search);
/** a dark rim round every body, as the people's sprites have one (`?mon3d=2`) */
export const RIM = typeof location !== 'undefined' && /[?&]mon3d=2/.test(location.search);
interface File { /** it goes about on the wing, so high */ fly?: number; w: number; h: number; k: number; top: number; /** its lowest and highest point as it swims */ sw: number[]; wide: number; bones: number[][]; fb: number[]; faces: number[]; /** units a second the ground goes by under its walk and its run */ pace: number[]; /** the bone that turns to look (-1 = none) */ head: number; quirks: string[]; anims: Record<string, { len: number; n: number; once?: boolean; tracks: [number, number, number[]][] }> }
export interface Model extends File { id: string; img: HTMLImageElement; order: number[] }
const HAS = new Set(IDS as string[]), got = new Map<string, Model | null>(), D = Math.PI / 180;
/** a species' body, once it is in; null = none, or still on its way (its sprite is drawn meanwhile) */
export function modelOf(id: string): Model | null {
  if (!MON3D || !HAS.has(id)) return null; const was = got.get(id); if (was !== undefined) return was; got.set(id, null);
  const base = `${import.meta.env.BASE_URL}mon3d/${id}`, img = new Image(); img.src = base + '.png';
  void Promise.all([fetch(base + '.json').then(r => r.json() as Promise<File>), img.decode()]).then(([f]) => { const order: number[] = [], in1 = new Set<number>(), put = (i: number) => { if (in1.has(i)) return; in1.add(i); const p = f.bones[i]![0]!; if (p >= 0) put(p); order.push(i); }; f.bones.forEach((_, i) => put(i)); got.set(id, { ...f, id, img, order }); }, e => { console.warn(e); setTimeout(() => got.delete(id), 20000); });
  return null;
}
/** one motion laid into the pose: which, at what moment (s), how much of it */
export type Layer = [name: string, t: number, w: number];
export interface Beast { m: Model; x: number; y: number; z: number; turn: number; layers: Layer[]; /** its head turned aside / up (rad) */ yaw: number; pitch: number; /** the body leaning to a side / forward, pressed together */ roll: number; lean: number; squash: number; k: number; shiny: boolean; wet: boolean; /** how high the face of the water (or the ground) lies */ face: number; up: number }
/** what its way of going about needs to know of it (monBody.ts), at the size it is drawn */
export function kindOf(m: Model, k: number): Kind { const walk = (m.pace[0] || 17) * k / 16, run = m.anims.run ? (m.pace[1] || 60) * k / 16 : 0; return { walk: Math.max(0.55, Math.min(1.9, walk)), run: run && Math.max(2.4, Math.min(5.5, run)), r: Math.max(0.25, Math.min(0.8, m.wide * k / 32)), quirks: m.quirks, sleeps: !!m.anims.sleep, cries: !!m.anims.cry, blinks: !!m.anims.blink }; }
/** a body's state as the motions that make it up */
export function layersOf(m: Model, b: Body, swim: boolean): Layer[] {
  const A = m.anims, l: Layer[] = [], still = Math.max(0, 1 - b.walk - b.run), nap = A.sleep ? b.nap : 0, go = 1 - nap, step = b.step;
  if (swim) l.push([A.swim ? 'swim' : 'idle', b.t, 1]); else { l.push(['idle', b.t, still * go], ['walk', step, b.walk * go]); if (b.run > 0.01) l.push([A.run ? 'run' : 'walk', step, b.run * go]); if (nap > 0.01) l.push(['sleep', b.t, nap]); }
  if (b.blink >= 0) l.push(['blink', b.blink, 1]); if (b.deed && A[b.deed.name]) { const { name, t, len } = b.deed; l.push([name, t, Math.min(1, t * 6, (len - t) * 5)]); } return l;
}
const R = new Float32Array(200 * 9), M = new Float32Array(200 * 12);
/** the bones' turns, moves and sizes of a motion at a moment, `w` of it added onto what is there */
function add(a: File['anims'][string] | undefined, t: number, w: number) {
  if (!a || w < 0.004) return; const last = a.n - 1, f = a.once ? Math.min(last, Math.max(0, t / a.len) * last) : ((t % a.len) / a.len) * a.n, i = a.once ? Math.min(last, Math.floor(f)) : Math.floor(f) % a.n, j = a.once ? Math.min(last, i + 1) : (i + 1) % a.n, u = f - Math.floor(f);
  for (const [b, kind, v] of a.tracks) { const o = b * 9 + kind * 3, one = v.length === 3; for (let c = 0; c < 3; c++) { const p = one ? v[c]! : v[i * 3 + c]! + (v[j * 3 + c]! - v[i * 3 + c]!) * u; R[o + c]! += (kind === 2 ? p - 1 : p) * w; } }
}
export const FLOATS = 44; const LEAN = 12 * D;
/** writes the body's faces (4 corners of 11 numbers each) into `out` from `at` on; returns where the next one goes */
export function pose(b: Beast, out: Float32Array, at: number): number {
  const m = b.m, n = m.bones.length; for (let i = 0; i < n; i++) { const B = m.bones[i]!, o = i * 9; R[o] = B[4]!; R[o + 1] = B[5]!; R[o + 2] = B[6]!; R[o + 3] = R[o + 4] = R[o + 5] = 0; R[o + 6] = R[o + 7] = R[o + 8] = 1; }
  for (const [name, t, w] of b.layers) add(m.anims[name], t, w); if (m.head >= 0) { R[m.head * 9 + 1]! += b.yaw / D; R[m.head * 9]! -= b.pitch / D; }
  for (const i of m.order) { const o = i * 9, B = m.bones[i]!, x = -R[o]! * D, y = -R[o + 1]! * D, z = R[o + 2]! * D, cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z), s0 = R[o + 6]!, s1 = R[o + 7]!, s2 = R[o + 8]!, p0 = -B[1]!, p1 = B[2]!, p2 = B[3]!;
    const a0 = cz * cy * s0, a1 = (cz * sy * sx - sz * cx) * s1, a2 = (cz * sy * cx + sz * sx) * s2, a3 = p0 - R[o + 3]! - a0 * p0 - a1 * p1 - a2 * p2, a4 = sz * cy * s0, a5 = (sz * sy * sx + cz * cx) * s1, a6 = (sz * sy * cx - cz * sx) * s2, a7 = p1 + R[o + 4]! - a4 * p0 - a5 * p1 - a6 * p2, a8 = -sy * s0, a9 = cy * sx * s1, aa = cy * cx * s2, ab = p2 + R[o + 5]! - a8 * p0 - a9 * p1 - aa * p2, q = i * 12, P = B[0]!;
    if (P < 0) { M[q] = a0; M[q + 1] = a1; M[q + 2] = a2; M[q + 3] = a3; M[q + 4] = a4; M[q + 5] = a5; M[q + 6] = a6; M[q + 7] = a7; M[q + 8] = a8; M[q + 9] = a9; M[q + 10] = aa; M[q + 11] = ab; }
    else for (let r = 0; r < 3; r++) { const g = P * 12 + r * 4, w0 = M[g]!, w1 = M[g + 1]!, w2 = M[g + 2]!, e = q + r * 4; M[e] = w0 * a0 + w1 * a4 + w2 * a8; M[e + 1] = w0 * a1 + w1 * a5 + w2 * a9; M[e + 2] = w0 * a2 + w1 * a6 + w2 * aa; M[e + 3] = w0 * a3 + w1 * a7 + w2 * ab + M[g + 3]!; } }
  /* (leaning back a little, as the sprites do: from up here one would see the tops of heads instead of faces) */
  const c = Math.cos(b.turn), s = Math.sin(b.turn), k = b.k, kz = k * 0.96 * (1 - b.squash), kw = k * (1 + b.squash * 0.5), roll = b.roll, fwd = b.lean, up = b.z + b.up, lc = Math.cos(LEAN), ls = Math.sin(LEAN), F = m.faces, down = b.shiny ? m.h : 0;
  for (let i = 0; i < m.fb.length; i++) { const q = m.fb[i]! * 12, f = i * 23, nx = F[f + 20]!, ny = F[f + 21]!, nz = F[f + 22]!; let X = -(M[q]! * nx + M[q + 1]! * ny + M[q + 2]! * nz), Z = M[q + 4]! * nx + M[q + 5]! * ny + M[q + 6]! * nz, Y = -(M[q + 8]! * nx + M[q + 9]! * ny + M[q + 10]! * nz); const l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l; const N0 = X * c - Y * s, N1 = X * s + Y * c, n1 = N1 * lc - Z * ls, n2 = N1 * ls + Z * lc;
    for (let v = 0; v < 4; v++) { const x = F[f + v * 3]!, y = F[f + v * 3 + 1]!, z = F[f + v * 3 + 2]!, wz = (M[q + 4]! * x + M[q + 5]! * y + M[q + 6]! * z + M[q + 7]!) * kz, wx = -(M[q]! * x + M[q + 1]! * y + M[q + 2]! * z + M[q + 3]!) * kw + wz * roll, wy = -(M[q + 8]! * x + M[q + 9]! * y + M[q + 10]! * z + M[q + 11]!) * kw + wz * fwd;
      const gy = wx * s + wy * c; out[at] = b.x + wx * c - wy * s; out[at + 1] = b.y + gy - wz * ls; out[at + 2] = up + wz * lc + Math.max(-1.2, Math.min(1.2, gy * ls * 0.3)); out[at + 3] = F[f + 12 + v * 2]!; out[at + 4] = F[f + 13 + v * 2]! + down; out[at + 5] = N0; out[at + 6] = n1; out[at + 7] = n2; out[at + 8] = 0; out[at + 9] = b.x; out[at + 10] = b.face; at += 11; } }
  return at;
}
