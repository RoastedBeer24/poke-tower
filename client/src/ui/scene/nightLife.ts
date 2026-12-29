// The outdoor maps by night (owner's pick, 2026-12): a few spores off the glowing mushrooms, moonlight between the trees, glints on the water, glowing shallows, embers, frost and the aurora.
// Drawn on the town's light canvas (`.town-lights`, screen blend), so it only ever adds light; Town calls it only while the night lights are on (never by day, never in 가벼운 모드).
// Everything is a function of the clock and of the place: nothing is kept from frame to frame. Nothing living is drawn (no fireflies), and no pollen in the air: small lights everywhere were too much (owner's report, 2026-12-29).
import { nightOf } from '../../game/ambient';
import { moonAge } from '../../game/daylight';
import type { Scene3 } from './scene3';

type G2 = CanvasRenderingContext2D;
const T = 16, CH = 96, BEAM = 208, TAU = Math.PI * 2;
const h = (a: number, b: number, c = 0) => { let x = (a * 374761393 + b * 668265263 + c * 1274126177) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
/** 0 at the new moon, 1 at the full one */
export const moonShare = (t = Date.now()) => 0.5 - 0.5 * Math.cos(moonAge(t) / 29.530588853 * TAU);
export interface NightOpts { key: string; season: string; /** how far the night is on, 0-1 */ k: number; /** no rain, snow or sand in the air */ clear: boolean; /** the weather already paints an aurora of its own */ lit?: boolean; /** 움직임 줄이기: only what stands still */ still: boolean; /** the HD look: it has its own moonlight between the trees */ hd?: boolean; map: { walk: string[]; water?: string[]; surf?: string[]; shallow?: string[]; /** how far open water is from anything that stands in it, a digit a cell */ room?: string[] } }

const made = new Map<string, HTMLCanvasElement>();
const picture = (id: string, w: number, hh: number, f: (g: G2) => void) => { let c = made.get(id); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = hh; f(c.getContext('2d')!); made.set(id, c); } return c; };
/** a mote: a bright pixel or two in a soft ring of its colour */
const mote = (rgb: string, big: boolean) => picture(`m${rgb}${big}`, 24, 24, g => { const r = big ? 11 : 7, q = g.createRadialGradient(12, 12, 0, 12, 12, r); q.addColorStop(0, `rgba(${rgb},.62)`); q.addColorStop(0.35, `rgba(${rgb},.2)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 24, 24); g.fillStyle = `rgb(${rgb})`; g.fillRect(11, 11, big ? 2 : 1, big ? 2 : 1); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(11, 11, 1, 1); });
const pool = (rgb: string) => picture('p' + rgb, 48, 30, g => { g.save(); g.scale(1, 30 / 48); const q = g.createRadialGradient(24, 24, 0, 24, 24, 24); q.addColorStop(0, `rgba(${rgb},.7)`); q.addColorStop(0.5, `rgba(${rgb},.3)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 48, 48); g.restore(); });
/** a shaft of moonlight 96 wide and 150 high: it leans to the upper right and ends in a pool on the ground */
const shaft = () => picture('shaft', 110, 160, g => {
  for (const [x0, w, a] of [[8, 34, 0.5], [22, 12, 0.5], [2, 9, 0.35]] as const) for (let j = 0; j < 150; j++) { const u = j / 150, x = x0 + (1 - u) * 46, soft = 5; const al = a * (u < 0.35 ? u / 0.35 : 1) * (u > 0.9 ? (1 - u) / 0.1 * 0.6 + 0.4 : 1); const q = g.createLinearGradient(x - soft, 0, x + w + soft, 0); q.addColorStop(0, 'rgba(190,214,255,0)'); q.addColorStop(0.3, `rgba(190,214,255,${al * 0.5})`); q.addColorStop(0.7, `rgba(190,214,255,${al * 0.5})`); q.addColorStop(1, 'rgba(190,214,255,0)'); g.fillStyle = q; g.fillRect(x - soft, j, w + soft * 2, 1); }
  g.drawImage(pool('190,214,255'), -4, 134, 62, 26); });
/** one thread of the aurora: green at its foot, violet above */
const curtain = () => picture('aurora', 4, 200, g => { const q = g.createLinearGradient(0, 0, 0, 200); q.addColorStop(0, 'rgba(150,90,255,0)'); q.addColorStop(0.45, 'rgba(140,110,255,.5)'); q.addColorStop(0.8, 'rgba(80,255,180,.85)'); q.addColorStop(0.93, 'rgba(150,255,210,.7)'); q.addColorStop(1, 'rgba(120,255,200,0)'); g.fillStyle = q; g.fillRect(0, 0, 4, 200); });

/** A lighthouse's light, turning slowly about its lamp (the light that hangs highest over the ground): on the light canvas, and in the HD look on the top canvas (Town).
 *  It shines out over the water only, as real ones do (south of the lamp; the land side is screened): over the beach it lay on people and huts like a sheet of glass. Many thin cones one in the other = a soft edge;
 *  it sinks to the water and ends in a pool of light there. What would come too near the camera is cut off before it (`scaleAt`): behind the camera a point has no place on the screen. */
export function drawBeacon(g: G2, S: Scene3, at: (x: number, y: number, z: number) => readonly [number, number], now: number, k: number) {
  const v = S.seen, L = 340, STEPS = 10;
  for (const [lx, ly, lz] of S.lights) {
    if (lz! - S.zAt(lx!, ly!) < 60 || Math.abs(lx! - v.x - v.w / 2) > 620 || Math.abs(ly! - v.y - v.h / 2) > 560) continue;
    const [ax, ay] = at(lx!, ly!, lz!), near = (y: number, z: number) => { const s = S.scaleAt(y, z); return s > 1.9 || s <= 0; };
    for (const half of [0, Math.PI]) {
      const a = now * 0.36 + half, c = Math.cos(a), s = Math.sin(a), u = Math.max(0, Math.min(1, (s - 0.26) / 0.4)), on = u * u * (3 - 2 * u); if (on <= 0) continue;
      let t = 1; while (t > 0.1 && near(ly! + s * L * t, lz! * (1 - t))) t -= 0.05; if (near(ly! + s * L * t, lz! * (1 - t))) continue;
      const ex = lx! + c * L * t, ey = ly! + s * L * t, ez = lz! * (1 - t), [mx, my] = at(ex, ey, ez), q = g.createLinearGradient(ax, ay, ax + (mx - ax) / t, ay + (my - ay) / t);
      q.addColorStop(0, 'rgba(255,242,208,1)'); q.addColorStop(0.12, 'rgba(255,240,202,.72)'); q.addColorStop(0.5, 'rgba(255,238,198,.4)'); q.addColorStop(1, 'rgba(255,236,194,.12)');
      g.globalAlpha = k * on * 0.075; g.fillStyle = q;
      for (let i = 1; i <= STEPS; i++) { const e = (i / STEPS) ** 1.2, w = (4 + 28 * t) * e, [x0, y0] = at(lx! - s * 4 * e, ly! + c * 4 * e, lz!), [x3, y3] = at(lx! + s * 4 * e, ly! - c * 4 * e, lz!), [x1, y1] = at(ex - s * w, ey + c * w, ez), [x2, y2] = at(ex + s * w, ey - c * w, ez); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.fill(); }
      if (t === 1) { const im = pool('255,238,200'), z = S.scaleAt(ey, 0), w = 92 * z, h2 = 34 * z; g.globalAlpha = k * on * 0.5; g.drawImage(im, mx - w / 2, my - h2 / 2, w, h2); }
      /* it comes round towards us: the lamp itself flares */
      const f = Math.max(0, s) ** 6 * on, r = 16 + 16 * f, o = g.createRadialGradient(ax, ay, 0, ax, ay, r); o.addColorStop(0, 'rgba(255,248,224,.9)'); o.addColorStop(0.3, 'rgba(255,240,200,.3)'); o.addColorStop(1, 'rgba(255,236,190,0)'); g.globalAlpha = k * (0.2 + 0.6 * f); g.fillStyle = o; g.fillRect(ax - r, ay - r, r * 2, r * 2);
    }
  }
  g.globalAlpha = 1;
}

/** On the light canvas, in the world's px (as the lamps are: `S.project` + the camera's corner). */
export function drawNight(g: G2, S: Scene3, cam: { x: number; y: number }, view: { w: number; h: number }, o: NightOpts) {
  const N = nightOf(o.key, o.season); if (!N) return;
  const now = performance.now() / 1000, v = S.seen, at = (x: number, y: number, z: number) => { const q = S.project(x, y, z); return [q.x + cam.x, q.y + cam.y] as const; }, moon = 0.45 + 0.55 * moonShare();
  const put = (im: HTMLCanvasElement, x: number, y: number, a: number) => { if (a > 0.02) { g.globalAlpha = Math.min(1, a * o.k); g.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height / 2)); } };
  const cell = (rows: string[] | undefined, x: number, y: number) => rows?.[y]?.[x] === '1', wetAt = (x: number, y: number) => cell(o.map.surf, x, y) || cell(o.map.water, x, y),
    /** is it in sight: no wood, rock or house stands in the rows before it (their tops cover about four) */
    seen = (x: number, y: number) => { for (let j = 1; j <= 4; j++) if (o.map.walk[y + j] && !cell(o.map.walk, x, y + j) && !wetAt(x, y + j)) return false; return true; }, x0 = Math.floor(v.x / T), x1 = Math.ceil((v.x + v.w) / T), y0 = Math.floor(v.y / T), y1 = Math.ceil((v.y + v.h) / T);
  g.save();
  if (N.beams && o.clear && !o.hd) for (let b = Math.floor((v.y - 40) / BEAM); b <= Math.floor((v.y + v.h + 160) / BEAM); b++) for (let a = Math.floor((v.x - 60) / BEAM); a <= Math.floor((v.x + v.w + 60) / BEAM); a++) {
    if (h(a, b, 61) > 0.62) continue;
    const x = (a + 0.15 + h(a, b, 62) * 0.7) * BEAM, y = (b + 0.15 + h(a, b, 63) * 0.7) * BEAM; if (!cell(o.map.walk, Math.floor(x / T), Math.floor(y / T))) continue;
    const [px, py] = at(x, y, S.zAt(x, y)), s = o.still ? 0.8 : 0.72 + 0.28 * Math.sin(now * 0.35 + a * 2.1 + b * 3.7); put(shaft(), px + 28, py - 66, 0.62 * N.beams * moon * s);
  }
  if (o.still) { g.restore(); return; }
  if (N.beacon) drawBeacon(g, S, at, now, o.k);
  if (N.aurora && !o.lit) { const im = curtain(), n = Math.ceil(view.w / 4); for (let r = 0; r < 2; r++) for (let i = 0; i <= n; i++) { const x = i * 4 + cam.x * 0.85, w = Math.sin(x * 0.011 + now * 0.11 + r * 2) * 26 + Math.sin(x * 0.027 - now * 0.17 + r) * 12, al = 0.5 + 0.5 * Math.sin(x * 0.019 + now * 0.23 + r * 3.1); g.globalAlpha = Math.min(1, (0.1 + 0.2 * al * (0.7 + 0.3 * Math.sin(x * 0.21 + now * 0.9))) * o.k); g.drawImage(im, cam.x + i * 4, Math.round(cam.y + view.h * (r ? 0.02 : 0.12) - 90 + w)); } }
  if (N.water || N.tide || N.sparkle) {
    const road = v.x + v.w * 0.56, tide = N.tide && pool(N.tide), n = N.water ?? 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const wet = wetAt(x, y);
      if (wet) {
        if (tide && cell(o.map.shallow, x, y) && h(x, y, 71) < 0.55) { const w = Math.sin(now * 0.9 - (x * 0.35 + y * 0.8) + Math.sin(x * 0.7) * 1.2); if (w > 0.2 && seen(x, y)) { const [px, py] = at(x * T + 8, y * T + 8, S.zAt(x * T + 8, y * T + 8)); put(tide, px + w * 3, py, (w - 0.2) * 0.5); } }
        if (n) { const P = 1.7 + h(x, y, 72) * 1.6, u = (now + h(x, y, 73) * 9) / P, k = Math.floor(u), q = u - k, near = n >= 1 ? Math.exp(-(((x * T - road) / 62) ** 2)) : 0; if (h(x, y, k + 100) < (0.09 * (0.6 + n * 0.4) + near * 0.75) * (o.hd ? 0.55 : 1) && !(Number(o.map.room?.[y]?.[x]) < 2) /* not over a rock, a buoy or a boat */ && seen(x, y)) {
          const X = (x + h(k, x, y)) * T, Y = (y + h(k, y, x + 7)) * T, [px, py] = at(X, Y, S.zAt(x * T + 8, y * T + 8)), w = 2 + Math.floor(h(x, k, y) * 5 + near * 3); g.globalAlpha = Math.sin(q * Math.PI) * (0.55 + near * 0.4) * moon * o.k; g.fillStyle = '#e6f0ff'; g.fillRect(Math.round(px) - w, Math.round(py), w * 2 + 1, 1); if (w > 3) g.fillRect(Math.round(px) - w + 3, Math.round(py) + 2, w, 1); } }
      } else if (N.sparkle && cell(o.map.walk, x, y) && h(x, y, 74) < 0.3) { const P = 2.6 + h(x, y, 75) * 3, u = (now + h(x, y, 76) * 11) / P, k = Math.floor(u), q = (u - k) * 3; if (q < 1 && h(x, y, k + 300) < 0.5 && seen(x, y)) {
        const X = (x + h(k, x, y)) * T, Y = (y + h(k, y, x)) * T, [px, py] = at(X, Y, S.zAt(X, Y)), a = Math.sin(q * Math.PI), r = Math.round(a * 2); g.globalAlpha = a * 0.9 * moon * o.k; g.fillStyle = `rgb(${N.sparkle})`; g.fillRect(Math.round(px) - r, Math.round(py), r * 2 + 1, 1); g.fillRect(Math.round(px), Math.round(py) - r, 1, r * 2 + 1); } }
    }
  }
  if (N.drift && o.clear) { const [rgb, n, up, wind] = N.drift; for (let b = Math.floor(v.y / CH) - 1; b <= Math.floor((v.y + v.h + 40) / CH); b++) for (let a = Math.floor(v.x / CH) - 1; a <= Math.floor((v.x + v.w) / CH); a++) for (let i = 0; i < n; i++) {
    const P = 6 + h(a, b, i + 82) * 6, u = now / P + h(a, b, i + 90), k = Math.floor(u), q = u - k, X = (a + h(a, k, b + i * 5)) * CH + q * P * wind * (0.7 + h(i, a, b) * 0.6), Y = (b + h(b, k, a + i * 7)) * CH + Math.sin(X * 0.03 + i) * 4, [px, py] = at(X, Y, S.zAt(X, Y) + 5 + h(k, i, a) * 16 + q * P * up);
    put(mote(rgb, h(a, i, k) > 0.7), px, py + Math.sin(now * 1.1 + i + X * 0.05) * 2, Math.min(1, Math.sin(q * Math.PI) * 1.6) * 0.85);
  } }
  if (N.spores) for (const [lx, ly, lz, , , warm] of S.lights) {
    if (warm || lx! < v.x - 20 || lx! > v.x + v.w + 20 || ly! < v.y - 20 || ly! > v.y + v.h + 50) continue;
    const [px, py] = at(lx!, ly!, lz!), s = (lx! * 13 + ly! * 7) % 97; for (let i = 0; i < 2; i++) { const u = (now * 0.13 + i / 2 + s * 0.13) % 1; put(mote(N.spores, i === 0), px + Math.sin(now * 0.7 + i * 2.3 + s) * (3 + u * 11), py - u * 34, Math.sin(Math.min(1, u * 1.3) * Math.PI) * 0.45); }
  }
  g.restore();
}
