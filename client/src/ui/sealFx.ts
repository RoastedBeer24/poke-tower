// The ball stickers' effects (game/seals.ts). Platinum's eighty play from the game's own particle settings (src/data/ballseals.json, made by
// tools/ballseals.py): a small port of the DS particle library, 30 steps a second, 1 unit = 20-24 pixels of the original screen. This game's own
// stickers are pixelfx sheets (tools/movefx/sealfx.mjs).
import DATA from '../data/ballseals.json';
import { drawFx, makeFxKit, type Playing } from './fxKit';
import { battleSpeed } from './store';
import type { Seal } from '../game/seals';

type V3 = [number, number, number];
interface Emit {
  emit: number; draw: number; circle: number; pos: number[]; n: number; rad: number; len: number; axis: number[]; col: number[]; vp: number; va: number; sc: number; asp: number;
  delay: number; life: number; plife: number; rs: number; rl: number; rv: number; every: number; alpha: number; air: number; tex: number; loop: number; dir: number;
  rot?: number[]; rang?: number; ang?: number; scale?: number[]; color?: (number | number[])[]; fade?: number[]; acts?: (string | number)[][];
}
interface Bit { p: V3; v: V3; base: number; rot: number; spin: number; life: number; age: number; r: Emit; ox: number; oy: number }
const SETS = DATA.seals as unknown as Record<string, Emit[]>;
const TEX = DATA.tex as number[][];
const PX = 20;
/** How far from the Pokemon's middle a sticker on the ball's rim plays, in the same pixels. */
const SPREAD = 40;

const kit = makeFxKit('sealfx', {});
let sheet: HTMLImageElement | null = null;
let ready: Promise<void> | null = null;
function load() {
  return (ready ??= new Promise(res => { const im = new Image(); im.onload = () => { sheet = im; res(); }; im.onerror = () => { ready = null; res(); }; im.src = `${import.meta.env.BASE_URL}balls/sealfx.png`; }));
}
const tints = new Map<string, HTMLCanvasElement>();
/** A texture multiplied by a colour. */
function tinted(t: number, c: number[]): HTMLCanvasElement | null {
  if (!sheet) return null;
  const q = c.map(x => Math.max(0, Math.min(31, Math.round(x * 31)))), key = `${t}:${q.join()}`;
  let cv = tints.get(key);
  if (!cv) {
    const [x, y, w, h] = TEX[t]!;
    cv = document.createElement('canvas'); cv.width = w!; cv.height = h!;
    const g = cv.getContext('2d')!;
    g.drawImage(sheet, x!, y!, w!, h!, 0, 0, w!, h!);
    if (q.some(v => v < 31)) {
      g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${q.map(v => Math.round(v * 255 / 31)).join()})`; g.fillRect(0, 0, w!, h!);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(sheet, x!, y!, w!, h!, 0, 0, w!, h!);
    }
    if (tints.size > 400) tints.clear();
    tints.set(key, cv);
  }
  return cv;
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const d = Math.hypot(...a) || 1; return [a[0] / d, a[1] / d, a[2] / d]; };
const rnd = (n = 1) => (Math.random() * 2 - 1) * n;
const unit3 = (): V3 => norm([rnd(), rnd(), rnd() || 1]);
const unit2 = (): [number, number] => { const a = Math.random() * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; };
/** A number lowered or raised at random by up to `r` / 256 of itself. */
const about = (n: number, r: number) => n * (255 + r - 2 * r * Math.random()) / 256;

function emit(r: Emit, ox: number, oy: number, rest: number[]): Bit[] {
  const ax = norm([r.axis[0]!, r.axis[1]!, r.axis[2]!]);
  const axis: V3 = r.circle === 0 ? [0, 0, 1] : r.circle === 1 ? [0, 1, 0] : r.circle === 2 ? [1, 0, 0] : ax;
  const up: V3 = Math.abs(axis[1]) > 0.9999 ? [1, 0, 0] : [0, 1, 0];
  const c1 = norm(cross(axis, up)), c2 = norm(cross(axis, c1)), c3 = norm(cross(c1, c2));
  const tilt = (x: number, y: number, z: number): V3 => [0, 1, 2].map(i => x * c1[i]! + y * c2[i]! + z * c3[i]!) as V3;
  const many = r.n + rest[0]!, n = Math.floor(many); rest[0] = many - n;
  const out: Bit[] = [];
  for (let i = 0; i < n; i++) {
    let p: V3 = [0, 0, 0], way: V3 | null = null;
    const e = r.emit;
    if (e === 1 || e === 4 || e === 8 || e === 9) {
      const u = unit3();
      if (e >= 8 && u[0] * c3[0] + u[1] * c3[1] + u[2] * c3[2] < 0) { u[0] *= -1; u[1] *= -1; u[2] *= -1; }
      const k = () => (e === 4 ? rnd() : e === 9 ? 0.5 + rnd(0.5) : 1);
      p = [u[0] * r.rad * k(), u[1] * r.rad * k(), u[2] * r.rad * k()];
    } else if (e === 2 || e === 5) { const u = unit2(), k = () => (e === 5 ? rnd() : 1); p = tilt(u[0] * r.rad * k(), u[1] * r.rad * k(), 0); }
    else if (e === 3) { const a = (i / n) * Math.PI * 2; p = tilt(Math.sin(a) * r.rad, Math.cos(a) * r.rad, 0); }
    else if (e === 6 || e === 7) { const u = unit2(), k = () => (e === 7 ? rnd() : 1); p = tilt(u[0] * r.rad * k(), u[1] * r.rad * k(), rnd(r.len)); if (e === 6) way = norm(tilt(u[0], u[1], 0)); }
    const d = way ?? (p[0] || p[1] || p[2] ? norm(p) : unit3()), vp = about(r.vp, r.rv), va = about(r.va, r.rv);
    out.push({
      p, v: [0, 1, 2].map(j => d[j]! * vp + r.axis[j]! * va) as V3, base: about(r.sc, r.rs), rot: r.rang ? Math.random() * 65536 : r.ang ?? 0,
      spin: r.rot ? r.rot[0]! + Math.random() * (r.rot[1]! - r.rot[0]!) : 0, life: Math.floor(r.plife * (255 - r.rl * Math.random()) / 256) + 1, age: 0, r, ox, oy,
    });
  }
  return out;
}
/** Three values joined by two straight stretches: up to `i`, flat to `o`, then to the end (0-255). */
const curve = (t: number, a: number, b: number, c: number, i: number, o: number) => (t < i ? a + ((b - a) * t) / i : t < o ? b : c + ((t - 255) * (c - b)) / Math.max(1, 255 - o));
const rate = (b: Bit, loop: boolean) => (loop ? (b.age * 255 / Math.max(1, b.r.loop)) % 256 : (b.age * 255) / b.life);

function stepBit(b: Bit) {
  const { r } = b, acc: V3 = [0, 0, 0];
  for (const a of r.acts ?? []) {
    const n = a as number[];
    if (a[0] === 'g') { acc[0] += n[1]!; acc[1] += n[2]!; acc[2] += n[3]!; }
    else if (a[0] === 's') {
      const w = (n[1]! / 65536) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), [x, y, z] = b.p;
      b.p = n[2] === 2 ? [x * c - y * s, x * s + y * c, z] : n[2] === 1 ? [x * c + z * s, y, z * c - x * s] : [x, y * c - z * s, y * s + z * c];
    }
  }
  b.rot += b.spin;
  const k = (r.air + 384) / 512;
  for (let i = 0; i < 3; i++) { b.v[i] = b.v[i]! * k + acc[i]!; b.p[i] = b.p[i]! + b.v[i]!; }
  b.age++;
}
function drawBit(g: CanvasRenderingContext2D, b: Bit, x0: number, y0: number, px: number) {
  const { r } = b;
  const a = r.fade ? curve(rate(b, !!r.fade[6]), r.fade[0]!, r.fade[1]!, r.fade[2]!, r.fade[3]!, r.fade[4]!) * (255 - r.fade[5]! * Math.random()) / 255 : 31;
  const alpha = (r.alpha / 31) * ((a + 1) / 32);
  if (alpha < 0.03) return;
  let col = r.col;
  if (r.color) {
    const [s, e, i, p, o, fl] = r.color as [number[], number[], number, number, number, number], t = rate(b, !!(fl & 2)), mix = (A: number[], B: number[], k: number) => A.map((v, j) => v + (B[j]! - v) * k);
    if (!(fl & 1)) col = t < i ? s : t < p ? (fl & 4 ? mix(s, r.col, (t - i) / (p - i)) : r.col) : t < o ? (fl & 4 ? mix(r.col, e, (t - p) / (o - p)) : e) : e;
  }
  const im = tinted(r.tex, col);
  if (!im) return;
  const sc = r.scale ? curve(rate(b, !!r.scale[5]), r.scale[0]!, r.scale[1]!, r.scale[2]!, r.scale[3]!, r.scale[4]!) : 1;
  const w = b.base * r.asp * (r.dir === 2 ? 1 : sc) * 2 * PX * px, h = b.base * (r.dir === 1 ? 1 : sc) * 2 * PX * px;
  g.save();
  g.globalAlpha = Math.min(1, alpha);
  g.translate(x0 + (b.ox + (b.p[0] + r.pos[0]!) * PX) * px, y0 + (b.oy - (b.p[1] + r.pos[1]!) * PX) * px);
  g.rotate(r.draw === 1 ? Math.atan2(b.v[0], b.v[1]) : -(b.rot / 65536) * Math.PI * 2);
  g.drawImage(im, -w / 2, -h / 2, w, h);
  g.restore();
}

/** Lets every sticker's effect out round (x, y) of `box`; `px` = one original pixel in CSS pixels. Resolves when the last one is over. */
export async function playSeals(box: HTMLElement, x: number, y: number, seals: Seal[], px: number, speed = battleSpeed()) {
  const own = seals.filter(s => !SETS[s[0]]);
  const [, ix] = await Promise.all([load(), own.length ? kit.fxIndex() : null]);
  if (own.length && ix) for (const s of own) for (const L of ix[s[0]]?.layers ?? []) kit.fxImage(L.img);
  const layer = (light: boolean) => {
    const c = document.createElement('canvas');
    c.className = 'anim-layer'; c.width = box.clientWidth; c.height = box.clientHeight;
    if (light) c.style.mixBlendMode = CSS.supports('mix-blend-mode', 'plus-lighter') ? 'plus-lighter' : 'screen';
    box.appendChild(c);
    const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
    return { c, g };
  };
  const A = layer(false), B = layer(true);
  const at = (s: Seal) => [(s[1] / 100) * SPREAD, (s[2] / 100) * SPREAD] as const;
  const sources = seals.flatMap(s => (SETS[s[0]] ?? []).map(r => ({ r, o: at(s), rest: [0], age: 0 })));
  let bits: Bit[] = [], fx: Playing[] = own.flatMap(s => (ix?.[s[0]] ? [{ layers: ix[s[0]]!.layers, start: 0, x: x + at(s)[0] * px, y: y + at(s)[1] * px, k: px }] : []));
  const step = () => {
    for (const s of sources) {
      const t = s.age - s.r.delay;
      if (t >= 0 && t < s.r.life && t % Math.max(1, s.r.every) === 0) bits.push(...emit(s.r, s.o[0], s.o[1], s.rest));
      s.age++;
    }
    for (const b of bits) stepBit(b);
    bits = bits.filter(b => b.age <= b.life);
  };
  const live = () => bits.length > 0 || sources.some(s => s.age < s.r.delay + s.r.life);
  try {
    await new Promise<void>(res => {
      const t0 = performance.now(); let done = 0;
      const tick = (now: number) => {
        if (!A.c.isConnected) return res();
        const t = Math.max(0, now - t0) * speed;
        for (; done < (t * 30) / 1000 && done < 300; done++) step();
        A.g.clearRect(0, 0, A.c.width, A.c.height); B.g.clearRect(0, 0, B.c.width, B.c.height);
        for (const b of bits) drawBit(A.g, b, x, y, px);
        fx = drawFx(A.g, B.g, fx, t, kit.fxImage);
        if ((live() || fx.length) && t < 6000) requestAnimationFrame(tick); else res();
      };
      requestAnimationFrame(tick);
    });
  } finally { A.c.remove(); B.c.remove(); }
}
/** Fetch the pictures ahead (a battle with decorated balls, the editor). */
export function preloadSeals(seals: Seal[]) {
  void load();
  const own = seals.filter(s => !SETS[s[0]]);
  if (own.length) void kit.fxIndex().then(ix => { for (const s of own) for (const L of ix?.[s[0]]?.layers ?? []) kit.fxImage(L.img); });
}
