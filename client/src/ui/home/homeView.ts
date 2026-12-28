// The tilted town in a window of its own (건물 배치, 마우스로 꾸미기): one frame of a home map drawn by the town's own engine into a
// picture, with what stands on it, and where each tile lies in that picture (rows hardly narrow: the eye stands far off).
// Nothing here knows the home's rules: the windows say what stands where.
import { Scene3, TILT, loadScene, sceneNow, variantName } from '../scene/scene3';
import { seasonAt } from '../../game/home';
import PREFABS from '../../data/prefabs.json';

const BASE = import.meta.env.BASE_URL, T = 16, SIN = Math.sin(TILT), COS = Math.cos(TILT);
/** how far off the eye stands (px; the engine draws up to 4000) and how much is left above the north edge for what stands there */
const FAR = 3400, TOP = 44;
const marks = PREFABS as Record<string, string>;
interface MapFile { walk: string[]; outdoor?: boolean; scene?: string; /** drawn once a season (the farm) */ scenes?: Record<string, string>; variants?: Record<string, string>; floors?: number }
const files = new Map<string, MapFile | null>(), asked = new Set<string>(), pics = new Map<string, HTMLImageElement>();
let S: Scene3 | null = null, none = false;

export type Pt = [number, number];
export interface HomeShow {
  /** the room's chosen wallpaper / floor (numbers of the map file's `variants` / `floors`) */
  skin?: { wall?: number; floor?: number } | null;
  /** tilled tiles */
  soil?: { x: number; y: number; wet?: boolean }[];
  /** buildings and furniture with a drawing of their own (data/prefabs.json): the tile of their spot, as the town has it */
  built?: { key: string; x: number; y: number; flip?: boolean }[];
  /** the tiles to show (x0, y0, x1, y1, the last ones included) instead of the whole map */
  box?: [number, number, number, number];
  /** pictures of `town/chars` standing on a tile (the first `w` px of the sheet): k = drawn smaller (field plants), flat = lying on the ground,
   *  on a wall cell of a room they hang on its face */
  stand?: { gfx: string; w: number; x: number; y: number; flip?: boolean; flat?: boolean; k?: number }[];
}
export interface HomeFrame {
  w: number; h: number;
  /** The picture, into a canvas of w x h. */
  draw(g: CanvasRenderingContext2D): void;
  /** A tile's four corners in the picture (a wall cell of a room: the piece of the wall's face a poster hangs on); w, h = a block of tiles on the ground. */
  quad(x: number, y: number, w?: number, h?: number): Pt[];
  /** The tile under a point of the picture. */
  cell(px: number, py: number): Pt | null;
}

/** Can this device draw it at all? (Else the windows keep their flat pictures, as the town does.) */
export function homeViewOk(): boolean {
  if (S || none) return !!S;
  try { S = new Scene3(document.createElement('canvas')); } catch { none = true; }
  return !!S;
}
function pic(src: string, then: () => void): HTMLImageElement | null {
  let i = pics.get(src);
  if (!i) { i = new Image(); i.src = BASE + src; pics.set(src, i); }
  if (i.complete) return i.naturalWidth ? i : null;
  i.addEventListener('load', then, { once: true });
  return null;
}
const inQuad = (q: Pt[], x: number, y: number) => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i]!, b = q[(i + 1) % 4]!, c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c !== 0) { if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } } return true; };

/** One frame of `map` (a key like `asdal/home`) with `show` on it, `scale` picture px to one of the map's. null = not here yet (`again` is called when it is). */
export function homeFrame(map: string, show: HomeShow, scale: number, again: () => void): HomeFrame | null {
  if (!homeViewOk() || !S || S.lost) return null;
  const m = files.get(map);
  if (m === undefined) { if (!asked.has(map)) { asked.add(map); void fetch(`${BASE}region/${map}.json`).then(r => r.json() as Promise<MapFile>).then(f => { files.set(map, f); again(); }, () => { files.set(map, null); }); } return null; }
  if (!m?.scene) return null;
  const wall = show.skin?.wall, wv = wall !== undefined && m.variants?.['w' + wall] ? 'w' + wall : '', name = wv ? variantName(map, wv) : map, d = sceneNow(name);
  if (!d) { void loadScene(map, wv ? `${wv}:${m.variants![wv]}` : m.scenes ? `${seasonAt()}:${m.scenes[seasonAt()]}` : m.scene, name).then(again, () => undefined); return null; }
  const built = (show.built ?? []).map(b => ({ ...b, d: sceneNow('prefab/' + b.key) }));
  for (const b of built) if (!b.d && marks[b.key]) void loadScene('prefab/' + b.key, marks[b.key]!).then(again, () => undefined);

  const [x0, y0, x1, y1] = show.box ? [show.box[0] * T, show.box[1] * T, (show.box[2] + 1) * T, (show.box[3] + 1) * T] : d.head.view, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rows = m.walk.length, cols = m.walk[0]!.length;
  const near = FAR / (FAR - (y1 - cy) * COS), far = FAR / (FAR + (cy - y0) * COS), W = Math.round((x1 - x0) * scale), zoom = W / ((x1 - x0) * near);
  const up = (cy - y0) * SIN * zoom * far + TOP * zoom, down = (y1 - cy) * SIN * zoom * near, half = Math.ceil(Math.max(up, down)) + 2, H = half * 2, cut = Math.max(0, Math.floor(half - up)), h = Math.min(H - cut, Math.ceil(half + down) - cut);
  S.show(d);
  S.begin(cx, cy, zoom, 1, W, H, true, FAR);
  const floor = show.skin?.floor, fim = floor !== undefined && m.floors && floor < m.floors ? pic(`region/${map.replace(/([^/]+)$/, 'skins/$1')}_f${floor}.png`, again) : null;
  if (fim) S.ground(q => q.drawImage(fim, 0, 0));
  const dry = show.soil?.some(s => !s.wet) ? pic('town/chars/soil.png', again) : null, wet = show.soil?.some(s => s.wet) ? pic('town/chars/soil_wet.png', again) : null;
  if (show.soil?.length) S.ground(q => { for (const s of show.soil!) { const im = s.wet ? wet : dry; if (im) q.drawImage(im, 16, 16, 16, 16, s.x * T, s.y * T, 16, 16); } });
  /** a wall cell of a room that a piece hangs on: the floor row under it */
  const hungOn = (x: number, y: number): number | null => {
    if (m.outdoor || m.walk[y]?.[x] === '1') return null;
    let fy = y + 1; while (fy < rows && m.walk[fy]?.[x] !== '1') fy++;
    return fy < rows && S!.zAt(x * T + 8, y * T + 8) > S!.zAt(x * T + 8, fy * T + 8) + 12 ? fy : null;
  };
  for (const b of built) {
    if (!b.d) continue;
    const lw = b.d.head.lot?.[0] ?? 1, X = (b.x - (b.d.head.anchor ?? Math.floor(lw / 2))) * T, Y = (b.y + 1) * T, flip = !!b.flip;
    if (!S.place(b.d, X, Y, flip)) continue;
    const sh = b.d.head.shade ?? [], wheel = b.d.head.spin;
    if (sh.length) S.ground(q => { for (const [sx, sy, rx, ry, k] of sh) for (const [mm, al] of [[1, 0.5], [0.86, 0.6]] as const) { q.fillStyle = `rgba(14,20,34,${((1 - k!) * al).toFixed(3)})`; q.beginPath(); q.ellipse(X + (flip ? lw * T - sx! : sx!), Y + sy!, rx! * mm, ry! * mm, 0, 0, Math.PI * 2); q.fill(); } });
    const wim = wheel ? pic(`town/chars/${wheel.pic}.png`, again) : null;
    if (wheel && wim) { const bx = X + wheel.x - wheel.w / 2, fy = Y + wheel.y + 3; S.stand([bx, fy - wheel.w, wheel.w, wheel.w], fy, q => q.drawImage(wim, 0, 0, wheel.w, wheel.w, bx, fy - wheel.w, wheel.w, wheel.w), { lift: wheel.z - wheel.w / 2 }); }
  }
  for (const s of show.stand ?? []) {
    const im = pic(`town/chars/${s.gfx}.png`, again);
    if (!im) continue;
    const ih = im.naturalHeight, bx = s.x * T + 8 - s.w / 2, by = (s.y + 1) * T - ih;
    const paint = (q: CanvasRenderingContext2D) => { q.save(); if (s.flip) { q.translate(s.x * T * 2 + 16, 0); q.scale(-1, 1); } q.drawImage(im, 0, 0, s.w, ih, bx, by, s.w, ih); q.restore(); };
    const fy = s.flat ? null : hungOn(s.x, s.y);
    if (s.flat) S.ground(paint);
    else S.stand([bx, by, s.w, ih], (s.y + 1) * T, paint, fy !== null ? { dy: fy * T + 6 - (s.y + 1) * T, lift: (fy - 1 - s.y) * 22 + 10 } : { k: s.k });
  }
  S.end({ ghost: false, water: false });
  // where a point of the world lies in the picture (the engine's own projection, with this frame's eye: the engine goes on to other pictures)
  const camZ = S.zAt(cx, cy) + 6, P = (X: number, Y: number, Z: number): Pt => { const x = X - cx, y = Y - cy, z = (Z - camZ) / COS, k = FAR * zoom / (FAR - y * COS - z * SIN); return [W / 2 + x * k, H / 2 - (-y * SIN + z * COS) * k - cut]; };
  const hung: (number | null)[] = [], zs: number[] = [], qs: Pt[][] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const fy = hungOn(x, y), z = S.zAt(x * T + 8, y * T + 8); hung.push(fy); zs.push(z);
    if (fy !== null) { const z0 = (fy - 1 - y) * 22 + 5, z1 = z0 + 22, Y = fy * T; qs.push([P(x * T, Y, z1), P(x * T + T, Y, z1), P(x * T + T, Y, z0), P(x * T, Y, z0)]); }
    else qs.push([P(x * T, y * T, z), P(x * T + T, y * T, z), P(x * T + T, y * T + T, z), P(x * T, y * T + T, z)]);
  }
  const snap = document.createElement('canvas'); snap.width = W; snap.height = h;
  snap.getContext('2d')!.drawImage(S.canvas, 0, cut, W, h, 0, 0, W, h);
  return {
    w: W, h,
    draw: g => { g.drawImage(snap, 0, 0); },
    quad: (x, y, w = 1, hh = 1) => {
      if (w === 1 && hh === 1) return qs[y * cols + x] ?? [[0, 0], [0, 0], [0, 0], [0, 0]];
      const z = zs[Math.max(0, Math.min(rows - 1, y + hh - 1)) * cols + Math.max(0, Math.min(cols - 1, x))] ?? 0;
      return [P(x * T, y * T, z), P((x + w) * T, y * T, z), P((x + w) * T, (y + hh) * T, z), P(x * T, (y + hh) * T, z)];
    },
    cell: (px, py) => {
      for (const wall of [true, false]) for (let i = 0; i < qs.length; i++) if ((hung[i] !== null) === wall && inQuad(qs[i]!, px, py)) return [i % cols, Math.floor(i / cols)];
      return null;
    },
  };
}
/** A path round a quad of the picture. */
export function trace(g: CanvasRenderingContext2D, q: Pt[]) { g.beginPath(); g.moveTo(q[0]![0], q[0]![1]); for (let i = 1; i < q.length; i++) g.lineTo(q[i]![0], q[i]![1]); g.closePath(); }
