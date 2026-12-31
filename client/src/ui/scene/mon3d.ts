// Pokemon as bodies of boxes on the HD maps, in the raids and the legend boss fights (owner's call of 2026-12-30; never in ordinary battles). The files come from tools/pokemodels/ingame.mjs: faces in their bone's own space and motions read off 12 times a
// second. Every body is posed on the processor (a few hundred faces) and all of them go to the graphics card in one lump a frame: hd.ts draws them in the shadow and the picture passes.
import IDS from '../../data/mon3d.json';
import type { Body, Kind } from './monBody';

const KEY = 'pt:mon3d', ASKED = typeof location !== 'undefined' ? /[?&]mon3d=([01])/.exec(location.search)?.[1] : undefined;
let on = ASKED ? ASKED === '1' : (() => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } })();
/** 설정 「포켓몬을 입체로」 (on this device, like 「그래픽」; `?mon3d=0|1` holds it) */
/** has it a body at all? */
export const hasBody = (id: string) => HAS.has(id);
export const mon3dOn = () => on;
export function setMon3d(v: boolean) { on = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* no storage */ } }
/** a species' or a form's name as its file is called */
export const monId = (sp: string | undefined) => (sp ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
interface Anim { len: number; n: number; once?: boolean; tracks: [bone: number, kind: number, v: Float32Array][] }
/** a file's head (tools/pokemodels/ingame.mjs) */
interface Head { w: number; h: number; /** it is always on the wing, raised by so many units */ fly?: number; /** its last faces one sees through (their texels' alpha tells how much): drawn after everything else */ thin?: number; /** the source has no walk for it: it hops along */ hop?: 1; /** motions that would stand in the ground: raised by so many units */ lift?: Record<string, number>; k: number; top: number; low: number; /** its lowest and highest point as it swims */ sw: number[]; wide: number; long: number; bones: number[][]; /** units a second the ground goes by under its walk and its run */ pace: number[]; /** the bone that turns to look (-1 = none) */ head: number; quirks: string[]; fs: number; n: number; vals: number }
export interface Model extends Head { id: string; /** its picture, RGBA, the shiny one below the ordinary */ pic: Uint8Array; order: number[]; /** the bone of every face, and 23 numbers a face */ fb: Int16Array; faces: Float32Array; anims: Record<string, Anim> }
/** what a file holds, made ready (its bytes as they come out of the gzip) */
export function decode(id: string, buf: ArrayBuffer): Model {
  const len = new DataView(buf).getUint32(0, true), { anims: A, ...o } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))) as Head & { anims: Record<string, { len: number; n: number; once?: boolean; tracks: [number, number, number, number][] }> };
  const I = new Int16Array(buf, 4 + len, o.n * 24 + o.vals), faces = new Float32Array(o.n * 23); for (let i = 0; i < faces.length; i++) { const c = i % 23; faces[i] = I[i]! / (c < 12 ? o.fs : c < 20 ? 16 : 32767); }
  let at = o.n * 23; const anims: Record<string, Anim> = {}; for (const [name, a] of Object.entries(A)) anims[name] = { ...a, tracks: a.tracks.map(([b, kind, sc, n]) => { const v = new Float32Array(n), was = [0, 0, 0]; for (let q = 0; q < n; q++) v[q] = (was[q % 3]! += I[at++]!) * sc; return [b, kind, v]; }) };
  const fb = I.slice(at, at + o.n), order: number[] = [], in1 = new Set<number>(), put = (i: number) => { if (in1.has(i)) return; in1.add(i); const p = o.bones[i]![0]!; if (p >= 0) put(p); order.push(i); }; o.bones.forEach((_, i) => put(i));
  return { ...o, id, anims, faces, fb, order, pic: new Uint8Array(buf, 4 + len + I.byteLength, o.w * o.h * 8) };
}
const HAS = new Set(IDS as string[]), got = new Map<string, Model | null>(), asked = new Map<string, number>(), D = Math.PI / 180;
/** a species' body, once it is in; null = none, or still on its way (its sprite is drawn meanwhile) */
export function modelOf(id: string): Model | null {
  if (!on || !HAS.has(id)) return null; const was = got.get(id); if (was !== undefined) { if (was) asked.set(id, performance.now()); return was; } got.set(id, null);
  if (asked.size > 70) { const now = performance.now(); for (const [k, t] of asked) if (now - t > 90e3) { asked.delete(k); got.delete(k); } }   // (whoever has not been seen for a while makes room)
  void fetch(`${import.meta.env.BASE_URL}mon3d/${id}.bin`).then(r => { if (!r.ok || !r.body) throw Error(`${id} ${r.status}`); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then(b => { got.set(id, decode(id, b)); }).catch(e => { console.warn(e); setTimeout(() => got.delete(id), 20000); });
  return null;
}
/** one motion laid into the pose: which, at what moment (s), how much of it */
export type Layer = [name: string, t: number, w: number];
export interface Beast { m: Model; x: number; y: number; z: number; turn: number; layers: Layer[]; /** its head turned aside / up (rad) */ yaw: number; pitch: number; /** the body leaning to a side / forward, pressed together */ roll: number; lean: number; squash: number; k: number; shiny: boolean; wet: boolean; /** how high the face of the water (or the ground) lies */ face: number; up: number; /** turned to light (into its ball, out of it): colour and how far */ light?: [number, number, number, number]; /** only its rim: the body blown up by so many px and seen from inside, behind the body itself (a silhouette's lit edge) */ hull?: number }
/** what its way of going about needs to know of it (monBody.ts), at the size it is drawn */
export function kindOf(m: Model, k: number): Kind { const walk = (m.pace[0] || 17) * k / 16, run = m.anims.run ? (m.pace[1] || 60) * k / 16 : 0; return { walk: Math.max(0.55, Math.min(1.9, walk)), run: run && Math.max(2.4, Math.min(5.5, run)), r: Math.max(0.25, Math.min(0.8, m.wide * k / 32)), quirks: m.quirks, sleeps: !!m.anims.sleep, cries: !!m.anims.cry, blinks: !!m.anims.blink }; }
/** a body's state as the motions that make it up */
export function layersOf(m: Model, b: Body, swim: boolean): Layer[] {
  const A = m.anims, l: Layer[] = [], still = Math.max(0, 1 - b.walk - b.run), nap = A.sleep ? b.nap : 0, go = 1 - nap, step = b.step;
  if (swim) l.push([A.swim ? 'swim' : 'idle', b.t, 1]); else { l.push(['idle', b.t, (A.walk ? still : 1 - (A.run ? b.run : 0)) * go]); if (A.walk) l.push(['walk', step, b.walk * go]); if (b.run > 0.01 && (A.run || A.walk)) l.push([A.run ? 'run' : 'walk', step, b.run * go]); if (nap > 0.01) l.push(['sleep', b.t, nap]); }
  if (b.blink >= 0) l.push(['blink', b.blink, 1]); if (b.deed && A[b.deed.name]) { const { name, t, len } = b.deed; l.push([name, t, Math.min(1, t * 6, (len - t) * 5)]); } return l;
}
/** how high it is held over the ground, px: on the wing, or hopping along for want of a walk */
export const heldUp = (m: Model, b: Body, k: number): number => m.fly ? m.fly * k * (1 - b.nap) : m.hop ? Math.abs(Math.sin(b.step * 7)) * 2.4 * Math.min(1, b.walk + b.run) : 0;
const R = new Float32Array(512 * 9), M = new Float32Array(512 * 12);
/** the bones' turns, moves and sizes of a motion at a moment, `w` of it added onto what is there */
function add(a: Anim | undefined, t: number, w: number) {
  if (!a || w < 0.004) return; const last = a.n - 1, f = a.once ? Math.min(last, Math.max(0, t / a.len) * last) : ((t % a.len) / a.len) * a.n, i = a.once ? Math.min(last, Math.floor(f)) : Math.floor(f) % a.n, j = a.once ? Math.min(last, i + 1) : (i + 1) % a.n, u = f - Math.floor(f);
  for (const [b, kind, v] of a.tracks) { const o = b * 9 + kind * 3, one = v.length === 3; for (let c = 0; c < 3; c++) { let d = one ? 0 : v[j * 3 + c]! - v[i * 3 + c]!; if (kind === 0 && j < i && (d > 180 || d < -180)) d -= 360 * Math.round(d / 360); /* (a wheel that has gone round goes on, not back) */ const p = one ? v[c]! : v[i * 3 + c]! + d * u; R[o + c]! += (kind === 2 ? p - 1 : p) * w; } }
}
export const FLOATS = 44; const LEAN = 12 * D;
/** writes the body's faces (4 corners of 11 numbers each) into `out` from `at` on; returns where the next one goes */
export function pose(b: Beast, out: Float32Array, at: number): number {
  const m = b.m, n = m.bones.length; for (let i = 0; i < n; i++) { const B = m.bones[i]!, o = i * 9; R[o] = B[4]!; R[o + 1] = B[5]!; R[o + 2] = B[6]!; R[o + 3] = R[o + 4] = R[o + 5] = 0; R[o + 6] = R[o + 7] = R[o + 8] = 1; }
  let raise = 0; for (const [name, t, w] of b.layers) { add(m.anims[name], t, w); if (m.lift?.[name]) raise += m.lift[name]! * w; } if (m.head >= 0) { R[m.head * 9 + 1]! += b.yaw / D; R[m.head * 9]! -= b.pitch / D; }
  for (const i of m.order) { const o = i * 9, B = m.bones[i]!, x = -R[o]! * D, y = -R[o + 1]! * D, z = R[o + 2]! * D, cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z), s0 = R[o + 6]!, s1 = R[o + 7]!, s2 = R[o + 8]!, p0 = -B[1]!, p1 = B[2]!, p2 = B[3]!;
    const a0 = cz * cy * s0, a1 = (cz * sy * sx - sz * cx) * s1, a2 = (cz * sy * cx + sz * sx) * s2, a3 = p0 - R[o + 3]! - a0 * p0 - a1 * p1 - a2 * p2, a4 = sz * cy * s0, a5 = (sz * sy * sx + cz * cx) * s1, a6 = (sz * sy * cx - cz * sx) * s2, a7 = p1 + R[o + 4]! - a4 * p0 - a5 * p1 - a6 * p2, a8 = -sy * s0, a9 = cy * sx * s1, aa = cy * cx * s2, ab = p2 + R[o + 5]! - a8 * p0 - a9 * p1 - aa * p2, q = i * 12, P = B[0]!;
    if (P < 0) { M[q] = a0; M[q + 1] = a1; M[q + 2] = a2; M[q + 3] = a3; M[q + 4] = a4; M[q + 5] = a5; M[q + 6] = a6; M[q + 7] = a7; M[q + 8] = a8; M[q + 9] = a9; M[q + 10] = aa; M[q + 11] = ab; }
    else for (let r = 0; r < 3; r++) { const g = P * 12 + r * 4, w0 = M[g]!, w1 = M[g + 1]!, w2 = M[g + 2]!, e = q + r * 4; M[e] = w0 * a0 + w1 * a4 + w2 * a8; M[e + 1] = w0 * a1 + w1 * a5 + w2 * a9; M[e + 2] = w0 * a2 + w1 * a6 + w2 * aa; M[e + 3] = w0 * a3 + w1 * a7 + w2 * ab + M[g + 3]!; } }
  /* (leaning back a little, as the sprites do: from up here one would see the tops of heads instead of faces) */
  const c = Math.cos(b.turn), s = Math.sin(b.turn), k = b.k, kz = k * 0.96 * (1 - b.squash), kw = k * (1 + b.squash * 0.5), roll = b.roll, fwd = b.lean, up = b.z + b.up + raise * b.k * 0.96, lc = Math.cos(LEAN), ls = Math.sin(LEAN), F = m.faces, down = b.shiny ? m.h : 0;
  for (let i = 0; i < m.fb.length; i++) { const q = m.fb[i]! * 12, f = i * 23, nx = F[f + 20]!, ny = F[f + 21]!, nz = F[f + 22]!; let X = -(M[q]! * nx + M[q + 1]! * ny + M[q + 2]! * nz), Z = M[q + 4]! * nx + M[q + 5]! * ny + M[q + 6]! * nz, Y = -(M[q + 8]! * nx + M[q + 9]! * ny + M[q + 10]! * nz); const l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l; const N0 = X * c - Y * s, N1 = X * s + Y * c, n1 = N1 * lc - Z * ls, n2 = N1 * ls + Z * lc;
    for (let v = 0; v < 4; v++) { const x = F[f + v * 3]!, y = F[f + v * 3 + 1]!, z = F[f + v * 3 + 2]!, wz = (M[q + 4]! * x + M[q + 5]! * y + M[q + 6]! * z + M[q + 7]!) * kz, wx = -(M[q]! * x + M[q + 1]! * y + M[q + 2]! * z + M[q + 3]!) * kw + wz * roll, wy = -(M[q + 8]! * x + M[q + 9]! * y + M[q + 10]! * z + M[q + 11]!) * kw + wz * fwd;
      const gy = wx * s + wy * c; out[at] = b.x + wx * c - wy * s; out[at + 1] = b.y + gy - wz * ls; out[at + 2] = up + wz * lc + Math.max(-1.2, Math.min(1.2, gy * ls * 0.3)); out[at + 3] = F[f + 12 + v * 2]!; out[at + 4] = F[f + 13 + v * 2]! + down; out[at + 5] = N0; out[at + 6] = n1; out[at + 7] = n2; out[at + 8] = 0; out[at + 9] = b.x; out[at + 10] = b.face; at += 11; }
    if (b.hull) { const o = at - 44, h = b.hull; for (let c0 = 0; c0 < 3; c0++) { const mid = (out[o + c0]! + out[o + 11 + c0]! + out[o + 22 + c0]! + out[o + 33 + c0]!) / 4; for (let v = 0; v < 4; v++) R[c0 * 4 + v] = out[o + v * 11 + c0]! - mid; } for (let v = 0; v < 4; v++) { const g = (h * 1.3) / (Math.hypot(R[v]!, R[4 + v]!, R[8 + v]!) || 1); out[o + v * 11] += R[v]! * g + N0 * h; out[o + v * 11 + 1] += R[4 + v]! * g + n1 * h; out[o + v * 11 + 2] += R[8 + v]! * g + n2 * h; } } }
  return at;
}
/** what a body is like standing still: how much each face counts (its share of the whole surface) and which face is its mouth (of its head, the foremost one below the middle; without a head, of the whole body) */
export interface Rest { area: Float32Array; mouth: number; /** its fighting stance stands sideways to the way it looks (가이오가, 게을킹...): not for a fight seen from all sides */ askew: boolean }
const rests = new WeakMap<Model, Rest>();
export function restOf(m: Model): Rest {
  const had = rests.get(m); if (had) return had; const n = m.fb.length, v = new Float32Array(n * FLOATS), area = new Float32Array(n);
  pose({ m, x: 0, y: 0, z: 0, turn: 0, layers: m.anims.idle ? [['idle', 0, 1]] : [], yaw: 0, pitch: 0, roll: 0, lean: 0, squash: 0, k: 1, shiny: false, wet: false, face: 0, up: 0 }, v, 0);
  let all = 0; for (let i = 0; i < n; i++) { const o = i * FLOATS, a = [0, 1, 2].map(c => v[o + 11 + c]! - v[o + c]!), b = [0, 1, 2].map(c => v[o + 33 + c]! - v[o + c]!); all += area[i] = Math.hypot(a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!); } for (let i = 0; i < n; i++) area[i]! /= all || 1;
  const under = (b: number) => { for (let i = b; i >= 0; i = m.bones[i]![0]!) if (i === m.head) return true; return false; }, mid = (i: number, c: number) => (v[i * FLOATS + c]! + v[i * FLOATS + 22 + c]!) / 2;
  const every = Array.from({ length: n }, (_, i) => i), foremost = (l: number[], from: number, to: number) => {
    const W = l.reduce((s, i) => s + area[i]!, 0) || 1, cx = l.reduce((s, i) => s + mid(i, 0) * area[i]!, 0) / W, zs = l.map(i => mid(i, 2)).sort((a, b) => a - b), lo = zs[Math.floor(zs.length * 0.04)]!, hi = zs[Math.floor(zs.length * 0.96)]!, xs = l.map(i => Math.abs(mid(i, 0) - cx)).sort((a, b) => a - b), side = Math.max(1, xs[Math.floor(xs.length * 0.8)]! * 0.45);
    const ok = l.filter(i => { const z = (mid(i, 2) - lo) / Math.max(0.1, hi - lo); return Math.abs(mid(i, 0) - cx) <= side && z >= from && z <= to; }); let at = l[0]!, best = -1e9; for (const i of ok.length ? ok : l) { const f = mid(i, 1) - Math.abs(mid(i, 0) - cx) * 0.9; if (f > best) { best = f; at = i; } } return at;
  };
  const head = m.head < 0 ? [] : every.filter(i => under(m.fb[i]!)), back = every.reduce((s, i) => s + mid(i, 1) * area[i]!, 0); let mouth = head.length > 2 ? foremost(head, 0.08, 0.66) : foremost(every, 0.3, 0.8);
  if (mid(mouth, 1) < back) mouth = foremost(every, 0.5, 0.9); if (mid(mouth, 1) < back) mouth = foremost(every, 0, 9); if (mid(mouth, 1) < back) mouth = foremost(every.filter(i => mid(i, 1) >= back), 0, 9);   // (the bone that is called its head holds only its hair, its tongue...)
  const way = () => { let x = 0, y = 0; for (let i = 0; i < n; i++) { x += mid(i, 0) * area[i]!; y += mid(i, 1) * area[i]!; } return [mid(mouth, 0) - x, mid(mouth, 1) - y] as const; }, [ax, ay] = way(); let askew = false;
  if (m.anims.battle) { pose({ m, x: 0, y: 0, z: 0, turn: 0, layers: [['battle', 0, 1]], yaw: 0, pitch: 0, roll: 0, lean: 0, squash: 0, k: 1, shiny: false, wet: false, face: 0, up: 0 }, v, 0); const [bx, by] = way(), d = Math.atan2(bx * ay - by * ax, bx * ax + by * ay); askew = Math.abs(d) > 0.75 && Math.hypot(bx, by) > m.wide * 0.12; }
  const r = { area, mouth, askew }; rests.set(m, r); return r;
}
