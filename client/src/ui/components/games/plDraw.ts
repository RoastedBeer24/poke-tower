// 포켓몬 퍼즐리그: drawing a board (a PlView: your own, the computer's or the other player's) on a canvas, its sounds, and the
// keys / mouse that move the cursor. Panels = the games' own type icons (tools/pleague.py), blocks carry the sender's Pokemon.
import { useEffect, useRef } from 'react';

import { HOLD, Look, PL_H, PL_W, VIEW_H, type PlBoard, type PlInput, type PlView } from '../../../game/games/pleague';


const BASE = import.meta.env.BASE_URL;
let panels: HTMLImageElement | null = null;
const panelImg = () => { if (!panels) { panels = new Image(); panels.src = `${BASE}pleague/panels.png`; } return panels; };
const mons = new Map<string, HTMLImageElement>();
const monImg = (src: string) => { let i = mons.get(src); if (!i) { i = new Image(); i.src = src; mons.set(src, i); } return i; };


const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
/** Draw a view `cell` pixels a panel (the canvas is PL_W x PL_H cells). `mon` = the picture on the blocks. */
export function drawPl(g: CanvasRenderingContext2D, v: PlView, cell: number, o: { mon?: string; cursor?: boolean; frame: number; dim?: boolean }) {
  const W = PL_W * cell, H = PL_H * cell, im = panelImg(), ok = im.complete && im.naturalWidth > 0, shake = v.high && !v.stop && o.frame % 6 < 3 ? 1 : 0;
  g.clearRect(0, 0, W, H);
  g.fillStyle = v.high ? '#3a1a2a' : '#161d33'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < PL_H; y++) for (let x = (y & 1); x < PL_W; x += 2) g.fillRect(x * cell, y * cell, cell, cell);
  g.imageSmoothingEnabled = true;
  const Y = (y: number) => H - (y + 1 + v.rise) * cell;
  const tile = (c: number, x: number, y: number, a = 1, squash = 0) => {
    if (!ok) return;
    g.globalAlpha = a;
    g.drawImage(im, (c - 1) * 48, 0, 48, 48, x + 1, y + 1 + squash, cell - 2, cell - 2 - squash);
    g.globalAlpha = 1;
  };
  for (const [, x, y, w, h] of v.blocks as [number, number, number, number, number][]) {
    const px = x * cell + 1, py = Y(y + h - 1) + 1, pw = w * cell - 2, ph = h * cell - 2;
    const gr = g.createLinearGradient(0, py, 0, py + ph); gr.addColorStop(0, '#8d97ad'); gr.addColorStop(1, '#5c667e');
    g.fillStyle = gr; rr(g, px, py, pw, ph, 6); g.fill();
    g.strokeStyle = '#c8d0e2'; g.lineWidth = 2; rr(g, px + 2, py + 2, pw - 4, ph - 4, 5); g.stroke();
    if (o.mon) { const m = monImg(o.mon); if (m.complete && m.naturalWidth) { const z = Math.min(ph * 1.5, pw * 0.8, cell * 3); g.save(); rr(g, px, py, pw, ph, 6); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(m, px + pw / 2 - z / 2, py + ph / 2 - z / 2, z, z); g.restore(); g.imageSmoothingEnabled = true; } }
  }
  for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < PL_W; x++) {
    const k = v.cells[y * PL_W + x]!;
    if (!k) continue;
    const c = k & 7, look = (k >> 3) as Look, px = x * cell + (v.high && !v.stop && look === Look.Rest ? shake : 0), py = Y(y);
    if (c === 7) {
      if (look === Look.Flash || look === Look.Lit) { g.fillStyle = `rgba(255,255,255,${o.frame % 8 < 4 ? 0.35 : 0.1})`; g.fillRect(px + 1, py + 1, cell - 2, cell - 2); }
      continue;
    }
    if (look === Look.Gone) continue;
    if (look === Look.SwapL) tile(c, px + cell * 0.45, py);
    else if (look === Look.SwapR) tile(c, px - cell * 0.45, py);
    else if (look === Look.Land) tile(c, px, py, 1, cell * 0.12);
    else tile(c, px, py);
    if (look === Look.Flash && o.frame % 6 < 3) { g.fillStyle = 'rgba(255,255,255,0.75)'; rr(g, px + 1, py + 1, cell - 2, cell - 2, 5); g.fill(); }
    if (look === Look.Lit) { g.strokeStyle = '#fff'; g.lineWidth = 3; rr(g, px + 3, py + 3, cell - 6, cell - 6, 5); g.stroke(); }
  }
  v.next.forEach((c, x) => { if (c) { tile(c, x * cell, Y(-1)); g.fillStyle = 'rgba(8,10,24,0.55)'; g.fillRect(x * cell, Y(-1), cell, cell); } });
  if (o.cursor !== false && !v.over) {
    const px = v.cx * cell, py = Y(v.cy), z = o.frame % 40 < 20 ? 0 : 2;
    g.lineWidth = Math.max(3, cell / 11); g.strokeStyle = '#101426'; const box = (d: number) => { rr(g, px + d, py + d, cell * 2 - d * 2, cell - d * 2, 6); g.stroke(); };
    box(-1 + z); g.lineWidth = Math.max(2, cell / 16); g.strokeStyle = '#fff'; box(-1 + z);
    g.beginPath(); g.moveTo(px + cell, py + z); g.lineTo(px + cell, py + cell - z); g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1;
  }
  if (v.hold < HOLD && !v.over) { g.fillStyle = `rgba(232,60,60,${0.12 + 0.3 * (1 - v.hold / HOLD)})`; g.fillRect(0, 0, W, H); }
  if (v.over || o.dim) { g.fillStyle = 'rgba(8,10,20,0.6)'; g.fillRect(0, 0, W, H); }
}

interface Held { left: number; right: number; up: number; down: number; raise: boolean }
/** Keys, mouse and touch → this frame's input. Holding a way repeats it; dragging a panel sideways swaps it along. */
export function usePlInput(on: boolean, canvas: React.RefObject<HTMLCanvasElement>, board: () => PlBoard | null) {
  const held = useRef<Held>({ left: 0, right: 0, up: 0, down: 0, raise: false });
  const queue = useRef<PlInput[]>([]);
  useEffect(() => {
    if (!on) return;
    const h = held.current;
    const map: Record<string, keyof Held | 'swap'> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Enter: 'swap', Space: 'swap', KeyU: 'swap', KeyZ: 'swap', ShiftLeft: 'raise', ShiftRight: 'raise', KeyX: 'raise', KeyQ: 'raise' };
    const key = (down: boolean) => (e: KeyboardEvent) => {
      const k = map[e.code];
      if (!k) return;
      e.preventDefault(); e.stopPropagation();
      if (down && e.repeat) return;
      if (k === 'swap') { if (down) queue.current.push({ swap: true }); }
      else if (k === 'raise') h.raise = down;
      else if (down) { h[k] = 1; queue.current.push({ dx: k === 'left' ? -1 : k === 'right' ? 1 : 0, dy: k === 'up' ? 1 : k === 'down' ? -1 : 0 }); } else h[k] = 0;
    };
    const kd = key(true), ku = key(false), blur = () => Object.assign(h, { left: 0, right: 0, up: 0, down: 0, raise: false });
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('blur', blur);
    // pointer: press a panel, drag it sideways
    const el = canvas.current;
    let grab: { x: number; y: number; rows: number; id: number } | null = null;
    const spot = (e: PointerEvent) => { const b = board(), r = el!.getBoundingClientRect(); if (!b || !r.width) return null; const cell = r.width / PL_W; return { x: Math.max(0, Math.min(PL_W - 1, Math.floor((e.clientX - r.left) / cell))), y: Math.max(0, Math.min(PL_H - 1, Math.floor((r.bottom - e.clientY) / cell - b.rise))) }; };
    const pd = (e: PointerEvent) => { const s = spot(e), b = board(); if (!s || !b) return; e.preventDefault(); el!.setPointerCapture(e.pointerId); grab = { ...s, rows: b.rows, id: e.pointerId }; queue.current.push({ to: [Math.min(s.x, PL_W - 2), s.y] }); };
    const pm = (e: PointerEvent) => {
      const s = spot(e), b = board();
      if (!grab || !s || !b || e.pointerId !== grab.id || queue.current.length > 2) return;
      if (s.x === grab.x) return;
      const y = grab.y + b.rows - grab.rows, d = s.x > grab.x ? 1 : -1;
      queue.current.push({ to: [d > 0 ? grab.x : grab.x - 1, y], swap: true });
      grab.x += d;
    };
    const pu = () => { grab = null; };
    el?.addEventListener('pointerdown', pd); el?.addEventListener('pointermove', pm); el?.addEventListener('pointerup', pu); el?.addEventListener('pointercancel', pu);
    return () => {
      window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('blur', blur);
      el?.removeEventListener('pointerdown', pd); el?.removeEventListener('pointermove', pm); el?.removeEventListener('pointerup', pu); el?.removeEventListener('pointercancel', pu);
      blur(); queue.current = [];
    };
  }, [on, canvas]); // eslint-disable-line react-hooks/exhaustive-deps
  /** One frame's input (called once a step). */
  const read = (): PlInput => {
    const q = queue.current.shift(), h = held.current, i: PlInput = { ...(q ?? {}), raise: h.raise };
    for (const k of ['left', 'right', 'up', 'down'] as const) if (h[k] && ++h[k] > 13 && !q && h[k] % 3 === 0) { if (k === 'left') i.dx = -1; else if (k === 'right') i.dx = 1; else if (k === 'up') i.dy = 1; else i.dy = -1; }
    return i;
  };
  const setRaise = (v: boolean) => { held.current.raise = v; };
  return { read, setRaise };
}
/** The size of a panel that fits the window (two boards side by side when `two`). */
export function plCell(two: boolean): number {
  const wide = window.innerWidth > 700, h = (window.innerHeight - 270) / PL_H;
  const w = wide ? (Math.min(1060, window.innerWidth) - (two ? 400 : 60)) / (two ? PL_W * 2 : PL_W) : (window.innerWidth - 158) / PL_W;
  return Math.max(20, Math.min(42, Math.floor(Math.min(h, w))));
}
/** The other board's panels: as big on a wide screen, a small picture under the middle column on a phone. */
export const foeCell = (cell: number) => (window.innerWidth > 700 ? cell : 13);
