// What keeps a tilted outdoor map moving besides its own wind and water (scene3.ts): the drawing's own emitters (`head.fx`: spray, smoke, steam,
// sparks, glints, bubbles) and gusts of wind. Nothing living is drawn here (owner's call, 2026-12): the Pokemon that live in a place are its wild
// visitors (game/townLife.ts), never scenery, and there are no ordinary animals at all.
import { AMBIENT } from '../../game/ambient';
import type { Scene3 } from './scene3';

type G2 = CanvasRenderingContext2D;
const h = (a: number, b: number, c = 0) => { let x = (a * 374761393 + b * 668265263 + c * 1274126177) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
export interface LifeOpts { key: string; /** a dry, clear sky */ fair: boolean; night: boolean; /** damp air hanging over the floor, 0-1 (마이 하우스's 버섯 재배장) */ haze?: number; /** the room's floor (map px) */ floor?: [number, number, number, number] }

// ---------------- light things in the air, over everyone: pixel discs, dots and streaks on the town's own canvas
const discs = new Map<string, HTMLCanvasElement>();
const disc = (r: number, c: string) => { const k = r + c; let q = discs.get(k); if (!q) { q = document.createElement('canvas'); q.width = q.height = r * 2 + 1; const g = q.getContext('2d')!; g.fillStyle = c; for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt((r + 0.4) ** 2 - y * y)); g.fillRect(r - w, r + y, w * 2 + 1, 1); } discs.set(k, q); } return q; };
const PUFF: Record<string, [string, number, number, number]> = { smoke: ['#5b5560', 0.3, 64, 9], steam: ['#ffffff', 0.34, 44, 8], ash: ['#8d8288', 0.26, 80, 10], fog: ['#dfe9ee', 0.16, 10, 13], magic: ['#9ff3ff', 0.2, 40, 5] };
/** After `S.end`, on the canvas over the scene (its px: `S.project` + the camera's corner). */
export function drawAir(g: G2, S: Scene3, cam: { x: number; y: number }, o: LifeOpts) {
  const now = performance.now() / 1000, v = S.seen, at = (x: number, y: number, z: number) => { const q = S.project(x, y, z); return [q.x + cam.x, q.y + cam.y] as const; };
  for (const [kind, x, y, z, a = 1] of S.fx as [string, number, number, number, number?][]) {
    if (x < v.x - 40 || x > v.x + v.w + 40 || y < v.y - 40 || y > v.y + v.h + 80) continue;
    const [px, py] = at(x, y, z), s = (x * 13 + y * 7) % 97;
    if (PUFF[kind]) {
      const [c, al, rise, R] = PUFF[kind]!, N = kind === 'fog' ? 2 : 6;
      for (let i = 0; i < N; i++) { const u = (now * (kind === 'fog' ? 0.05 : 0.24) + s * 0.13 + i / N) % 1, r = Math.max(1, Math.round((R * 0.35 + u * R * 0.75) * a)), dx = Math.sin(now * 0.7 + i * 2 + s) * 3 * u + u * 13; const A = al * Math.sin(Math.min(1, u * 1.25) * Math.PI), X = Math.round(px + dx + (kind === 'fog' ? (u - 0.5) * 60 : 0)), Y = Math.round(py - u * rise * a);
        // (steam has no edge: three rounds one inside the other)
        if (kind === 'steam') { g.globalAlpha = A * 0.42; for (const q of [1, 0.74, 0.46]) { const R = Math.max(1, Math.round(r * q)); g.drawImage(disc(R, c), X - R, Y - R); } } else { g.globalAlpha = A; g.drawImage(disc(r, c), X - r, Y - r); } }
      g.globalAlpha = 1;
    } else if (kind === 'spray') {
      for (let i = 0; i < 5; i++) { const u = (now * 1.1 + i * 0.21 + s * 0.37) % 1; g.globalAlpha = 0.75 * (1 - u); g.fillStyle = '#fff'; g.fillRect(Math.round(px + Math.sin(i * 2.4 + s) * (3 + u * 9)), Math.round(py - Math.sin(u * 2.6) * 9), u < 0.5 ? 2 : 1, u < 0.5 ? 2 : 1); }
      const u = (now * 0.45 + s * 0.37) % 1, r = 3 + Math.round(u * 4); g.globalAlpha = 0.22 * (1 - u); g.drawImage(disc(r, '#ffffff'), Math.round(px - r), Math.round(py - 4 - u * 8 - r)); g.globalAlpha = 1;
    } else if (kind === 'mist') { // the foot of a waterfall (the HD look): soft clouds that rise and drift apart, a few drops thrown up
      for (let i = 0; i < 3; i++) { const u = (now * 0.22 + i / 3 + s * 0.17) % 1, X = Math.round(px + Math.sin(i * 2.1 + s + now * 0.3) * (4 + u * 9)), Y = Math.round(py + 2 - u * 13), r = 6 + Math.round(u * 8); for (const [q, al] of [[1, 0.05], [0.72, 0.05], [0.44, 0.06]] as const) { const R = Math.max(2, Math.round(r * q)); g.globalAlpha = al * Math.sin(u * Math.PI); g.drawImage(disc(R, '#ffffff'), X - R, Y - Math.round(R * 0.8)); } }
      for (let i = 0; i < 3; i++) { const u = (now * 1.15 + i * 0.33 + s * 0.37) % 1; g.globalAlpha = 0.8 * (1 - u); g.fillStyle = '#f2ffff'; g.fillRect(Math.round(px + Math.sin(i * 2.4 + s * 1.7) * (3 + u * 11)), Math.round(py - Math.sin(u * 2.7) * (7 + i * 3)), 1, 1); }
      g.globalAlpha = 1;
    } else if (kind === 'spark') {
      for (let i = 0; i < 5; i++) { const u = (now * 0.42 + i * 0.2 + s * 0.31) % 1; g.globalAlpha = 1 - u * u; g.fillStyle = u < 0.3 ? '#fff2a8' : u < 0.65 ? '#ffb03a' : '#e2502a'; g.fillRect(Math.round(px + Math.sin(now * 1.5 + i * 2.2 + s) * (2 + u * 8) + u * 6), Math.round(py - u * 38 * a), u < 0.5 ? 2 : 1, u < 0.5 ? 2 : 1); }
      g.globalAlpha = 1;
    } else if (kind === 'flame') {
      for (let i = 0; i < 7; i++) { const u = (now * 1.5 + i / 7 + s * 0.13) % 1, r = Math.max(0, Math.round((1 - u) * 2.6 * a)); g.globalAlpha = 1 - u * 0.5; g.drawImage(disc(r, u < 0.28 ? '#fff4b8' : u < 0.55 ? '#ffc23c' : u < 0.8 ? '#f5782a' : '#c93c22'), Math.round(px + Math.sin(now * 5 + i * 1.9) * 1.8 * a * (0.4 + u)) - r, Math.round(py - u * 13 * a) - r); }
      g.globalAlpha = 1;
    } else if (kind === 'glint') {
      const u = (now * 0.5 + s * 0.37) % 1; if (u < 0.24) { const q = Math.sin(u / 0.24 * Math.PI), n = Math.round(q * 3); g.globalAlpha = q; g.fillStyle = '#fff'; g.fillRect(Math.round(px) - n, Math.round(py), n * 2 + 1, 1); g.fillRect(Math.round(px), Math.round(py) - n, 1, n * 2 + 1); g.globalAlpha = 1; }
    } else if (kind === 'bubble') {
      const u = (now * 0.4 + s * 0.29) % 1, r = u < 0.7 ? Math.round(1 + u * 3) : 0; g.strokeStyle = 'rgba(235,245,215,.8)'; g.fillStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1;
      if (r) { g.beginPath(); g.arc(px, py - r, r, 0, 6.3); g.stroke(); g.fillRect(Math.round(px) - 1, Math.round(py - r - 1), 1, 1); } else { g.beginPath(); g.ellipse(px, py, (u - 0.7) * 26 + 2, (u - 0.7) * 14 + 1, 0, 0, 6.3); g.globalAlpha = (1 - u) * 3; g.stroke(); g.globalAlpha = 1; }
    } else if (kind === 'drip') {
      const u = (now * 0.55 + s * 0.17) % 1; g.fillStyle = 'rgba(210,235,255,.9)'; if (u < 0.35) g.fillRect(Math.round(px), Math.round(py - 60 + (u / 0.35) ** 2 * 60), 1, 3); else if (u < 0.75) { const q = (u - 0.35) / 0.4; g.strokeStyle = `rgba(230,245,255,${0.7 * (1 - q)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(px, py, 1 + q * 7, 0.6 + q * 4, 0, 0, 6.3); g.stroke(); }
    }
  }
  // damp air: flat wisps low over the floor, more and denser as it gets damper; they drift and breathe, never cover whoever walks in them
  if (o.haze && o.floor) for (let [x0, y0, x1, y1] = o.floor, i = 0, n = Math.round(3 + o.haze * 13); i < n; i++) {
    const t = now * (0.012 + h(i, 3) * 0.012) + h(i, 7), u = t % 1, k = Math.floor(t), w = 14 + Math.round(h(i, k, 63) * 18), q = 4 + Math.round(h(i, k, 64) * 3), x = x0 + w + h(i, k, 61) * Math.max(0, x1 - x0 - w * 2 - 30) + u * 30, y = y0 + 8 + h(i, k, 62) * (y1 - y0 - 12), [px, py] = at(x, y, 4 + h(i, 9) * 8);
    g.globalAlpha = (0.05 + 0.08 * o.haze) * Math.sin(u * Math.PI); g.fillStyle = '#e4f1ee';
    for (let l = 0; l < 3; l++) { const W = Math.round(w * (1 - l * 0.24)), Q = q - l * 1.5; for (let j = -Math.floor(Q); j <= Q; j++) { const r = Math.round(W * Math.sqrt(1 - (j / (Q + 0.5)) ** 2)); g.fillRect(Math.round(px - r + l * 3), Math.round(py + j), r * 2, 1); } } g.globalAlpha = 1;
  }
  // a breath of wind running over the ground, in step with the shader's gusts
  if (AMBIENT[o.key]?.gust) for (let i = 0; i < 3; i++) {
    const P = 7 + i * 2.3, n = Math.floor((now + i * 3) / P), u = ((now + i * 3) % P) / 1.7; if (u > 1) continue;
    const x0 = v.x + h(n, i, 51) * v.w * 0.8, y0 = v.y + h(n, i, 52) * v.h, len = 26; g.strokeStyle = '#fff'; g.lineWidth = 1; g.globalAlpha = 0.34 * Math.sin(u * Math.PI); g.beginPath();
    for (let j = 0; j <= 12; j++) { const t = u * 150 + j / 12 * len, X = x0 + t, Y = y0 + Math.sin(t * 0.05 + i) * 5, [a, b] = at(X, Y, S.zAt(X, Y) + 15); if (j) g.lineTo(a, b); else g.moveTo(a, b); } g.stroke(); g.globalAlpha = 1;
  }
}
