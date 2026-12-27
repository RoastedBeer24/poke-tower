// 오토배틀: the field, drawn HERE until the shared battle has a scene of its own (ui/components/front, FrontScene). Everything that
// draws a field or a fight is in this one file, so that scene can take its place: the screen (games/AutoBattle.tsx) only hands
// over a `FieldView` (what stands where, the fight in progress, what is chosen or dragged) and asks which cell a point is on.
// The ground is a plain board (cells coloured by kind): the places' pictures are the shared battle's to make.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import frontMons from '../../../data/frontmons.json';
import mazeMons from '../../../data/mazemons.json';
import { species } from '../../../game/dex';
import { cellAt, mapH, mapW, open, routeCells, type FEvent, type FrontMap } from '../../../game/games/front';
import { canStand, formOf, mapOf, reachOf, type Dir, type Live, type Unit } from '../../../game/games/auto';
import { TYPE_COLOR } from '../../battleAnim';
import { TYPE_FX } from '../../home/farmWork';
import { mini } from '../../miniFx';
import type { Playing } from '../../fxKit';
import { koMove, koSpecies } from '../../../game/dex';
import { howtoOpen } from '../bits';

const BASE = import.meta.env.BASE_URL, C = 32;
type Sheet = [number, Record<string, number[]>];
const FRONT = frontMons as unknown as Record<string, Sheet>, MAZE = mazeMons as unknown as Record<string, Sheet>;
/** The sheet of a species (its own, else its base form's). */
export function sheetOf(sp: string): { url: string; a: Record<string, number[]>; shadow: number } | null {
  for (const id of [sp, species(species(sp)?.baseSpecies ?? '')?.id ?? '']) { if (FRONT[id]) return { url: `${BASE}front/mons/${id}.png`, a: FRONT[id]![1], shadow: FRONT[id]![0] }; if (MAZE[id]) return { url: `${BASE}maze/mons/${id}.png`, a: MAZE[id]![1], shadow: MAZE[id]![0] }; }
  return null;
}
const pics = new Map<string, HTMLImageElement>();
const pic = (src: string) => { let i = pics.get(src); if (!i) { i = new Image(); i.src = src; pics.set(src, i); } return i; };
const ok = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0;
/** The row of a sheet for a facing: 0 right, 1 down, 2 left, 3 up. */
const ROW4 = [2, 0, 6, 4];
const row8 = (fx: number, fy: number) => (((Math.round((Math.PI / 2 - Math.atan2(fy, fx)) / (Math.PI / 4)) % 8) + 8) % 8);

/** What the screen shows on the field (changed in place by the screen; read here every frame). */
export interface FieldView {
  map: string; units: Unit[]; live: Live | null; sel: number | null; speed: number;
  /** what is being dragged (where it may stand is lit) and the cell it is over */
  drag: { id: string; up: boolean; x: number; y: number; cell: [number, number] | null; d: Dir } | null;
}
export interface FieldHandle {
  /** The cell under a point of the page (null = off the field). */
  cellFrom(clientX: number, clientY: number): [number, number] | null;
  /** What happened in the fight (for the pictures and the sounds). */
  feed(ev: FEvent[]): void;
  /** A burst on a cell (a Pokemon promoted, bought, set down). */
  spark(name: string, x: number, y: number): void;
}
interface Float { x: number; y: number; t: number; text: string; color: string; big?: boolean }
interface Puff { x: number; y: number; t: number; color: string; r: number }
const cx = (x: number) => (x + 0.5) * C, cy = (y: number) => (y + 0.5) * C;

function drawMon(g: CanvasRenderingContext2D, sp: string, anim: string, t: number, row: number, x: number, y: number, o: { a?: number; loop?: boolean; k?: number } = {}): number {
  const s = sheetOf(sp); if (!s) return 20; const im = pic(s.url), q = s.a[anim] ?? s.a.idle ?? s.a.walk!; if (!ok(im)) return q[1]!;
  const [w, h, ax, ay, rows, top] = q as [number, number, number, number, number, number], d = q.slice(7), sum = d.reduce((a, v) => a + v, 0), k = o.k ?? 1;
  let u = Math.max(0, t * 60), i = 0; if (o.loop === false) u = Math.min(u, sum - 1); else u %= sum; while (i < d.length - 1 && u >= d[i]!) u -= d[i++]!;
  g.globalAlpha = o.a ?? 1; g.drawImage(im, i * w, top + (rows === 1 ? 0 : row) * h, w, h, Math.round(x - ax * k), Math.round(y - ay * k), Math.round(w * k), Math.round(h * k)); g.globalAlpha = 1;
  return h * k;
}
/** How long an animation of a species lasts, in seconds. */
const animSecs = (sp: string, anim: string) => { const q = sheetOf(sp)?.a[anim]; return q ? q.slice(7).reduce((a, v) => a + v, 0) / 60 : 0.4; };

const GROUND: Record<string, string> = { '.': '#c2ab72', ':': '#b39c66', R: '#b39c66', B: '#b39c66', '^': '#5fa052', g: '#4d8f45', '~': '#5d9fd6', l: '#d9793a', i: '#bfe3ef', q: '#8f7a4a', e: '#b39c66', o: '#1a1420' };
/** The board itself, once a field (and a zoom). */
function ground(m: FrontMap, z: number): HTMLCanvasElement {
  const w = mapW(m), h = mapH(m), cv = document.createElement('canvas'); cv.width = w * C * z; cv.height = h * C * z; const g = cv.getContext('2d')!; g.setTransform(z, 0, 0, z, 0, 0);
  g.fillStyle = '#18241d'; g.fillRect(0, 0, w * C, h * C);
  const ch = (x: number, y: number) => m.rows[y]?.[x] ?? '#', walk = (x: number, y: number) => cellAt(m, x, y).walk, rnd = (x: number, y: number, n: number) => (((x * 73856093) ^ (y * 19349663) ^ (n * 83492791)) >>> 0) % 1000 / 1000;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = ch(x, y), px = x * C, py = y * C;
    if (c === '#') { g.fillStyle = '#1d2c22'; g.fillRect(px, py, C, C); for (let n = 0; n < 5; n++) { g.fillStyle = n % 2 ? '#22352a' : '#172219'; g.fillRect(px + Math.floor(rnd(x, y, n) * 28), py + Math.floor(rnd(x, y, n + 9) * 28), 4, 3); } continue; }
    g.fillStyle = GROUND[c] ?? '#c2ab72'; g.fillRect(px, py, C, C);
    for (let n = 0; n < 7; n++) { g.fillStyle = n % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'; g.fillRect(px + Math.floor(rnd(x, y, n) * 29), py + Math.floor(rnd(x, y, n + 5) * 29), 3, 2); }
    if (c === '^') { // 언덕: a raised block
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(px, py, C, 2); g.fillRect(px, py, 2, C);
      if (ch(x, y + 1) !== '^') { g.fillStyle = '#3c6b3a'; g.fillRect(px, py + C - 6, C, 6); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py + C - 2, C, 2); }
      if (ch(x + 1, y) !== '^') { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(px + C - 2, py, 2, C); }
      g.strokeStyle = 'rgba(255,255,255,0.1)'; g.lineWidth = 1; g.strokeRect(px + 3.5, py + 3.5, C - 7, C - 13);
    } else if (walk(x, y)) { // road: an edge where it meets what is not road
      g.fillStyle = 'rgba(70,50,20,0.45)';
      if (!walk(x, y - 1)) g.fillRect(px, py, C, 2); if (!walk(x, y + 1)) g.fillRect(px, py + C - 2, C, 2); if (!walk(x - 1, y)) g.fillRect(px, py, 2, C); if (!walk(x + 1, y)) g.fillRect(px + C - 2, py, 2, C);
      if (cellAt(m, x, y).put === 'ground') { g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 1; g.strokeRect(px + 4.5, py + 4.5, C - 9, C - 9); }
    }
    if (c === 'R' || c === 'B') { g.fillStyle = c === 'R' ? 'rgba(214,64,52,0.55)' : 'rgba(58,128,232,0.55)'; g.fillRect(px + 3, py + 3, C - 6, C - 6); g.strokeStyle = c === 'R' ? '#ffb0a6' : '#b6d6ff'; g.lineWidth = 2; g.strokeRect(px + 4, py + 4, C - 8, C - 8); }
  }
  return cv;
}

export const Field = forwardRef<FieldHandle, { view: React.MutableRefObject<FieldView>; onDown?: (e: React.PointerEvent, cell: [number, number] | null) => void; children?: React.ReactNode }>(function Field({ view, onDown, children }, ref) {
  const cv = useRef<HTMLCanvasElement>(null), lcv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const st = useRef({ floats: [] as Float[], puffs: [] as Puff[], fx: [] as Playing[], ix: {} as Record<string, { layers: Playing['layers'] }>, atk: new Map<number, number>(), fatk: new Map<number, number>(), hurt: new Map<number, number>(), fhit: new Map<number, number>(), gone: [] as { sp: string; x: number; y: number; t: number; row: number }[], t: 0, shake: 0 });
  const dims = () => { const m = mapOf(view.current.map); return { m, w: mapW(m) * C, h: mapH(m) * C }; };
  useImperativeHandle(ref, () => ({
    cellFrom(px, py) { const c = cv.current; if (!c) return null; const r = c.getBoundingClientRect(), { m, w, h } = dims(), x = Math.floor((((px - r.left) / r.width) * w) / C), y = Math.floor((((py - r.top) / r.height) * h) / C); return x < 0 || y < 0 || x >= mapW(m) || y >= mapH(m) || px < r.left || py < r.top ? null : [x, y]; },
    spark(name, x, y) { const e = st.current.ix[name]; if (e && st.current.fx.length < 30) st.current.fx.push({ layers: e.layers.slice(0, 1), start: performance.now(), x: cx(x), y: cy(y) + 6, k: 0.75 }); },
    feed(ev) {
      const s = st.current, b = view.current.live?.b, now = s.t, fl = (x: number, y: number, text: string, color: string, big = false) => { if (s.floats.length < 60) s.floats.push({ x: cx(x) + (Math.random() - 0.5) * 10, y: cy(y) - 16, t: now, text, color, big }); };
      const burst = (type: string, x: number, y: number, k: number) => { const e = s.ix[TYPE_FX[type as keyof typeof TYPE_FX] ?? 'dig_pick']; if (e && s.fx.length < 30) s.fx.push({ layers: e.layers.slice(0, 1), start: performance.now(), x: cx(x), y: cy(y) + 4, k }); };
      for (const e of ev) {
        if (e.k === 'atk') s.atk.set(e.u, now);
        else if (e.k === 'fatk') s.fatk.set(e.f, now);
        else if (e.k === 'hit') { s.fhit.set(e.f, now); if (e.n > 0) fl(e.x, e.y, String(Math.round(e.n)) + (e.crit ? '!' : ''), e.eff > 1 ? '#ffb13d' : e.eff < 1 ? '#b4bfd2' : '#ffffff', e.crit); if (e.crit || Math.random() < 0.3) burst(e.type, e.x, e.y, e.crit ? 0.7 : 0.45); }
        else if (e.k === 'hurt') { s.hurt.set(e.u, now); if (e.n > 0) fl(e.x, e.y, String(Math.round(e.n)), '#ff8d80'); }
        else if (e.k === 'heal') { if (e.n >= 1) fl(e.x, e.y, '+' + Math.round(e.n), '#7df09a'); }
        else if (e.k === 'skill') { const u = b?.units.find(q => q.id === e.u); fl(e.x, e.y - 0.5, koMove(e.move), TYPE_COLOR[u?.sk[e.slot - 1]?.type ?? ''] ?? '#ffe06a', true); burst(u?.sk[e.slot - 1]?.type ?? 'Normal', e.x, e.y, 0.9); if (e.slot >= 3) mini.sound('shine', 0.35); }
        else if (e.k === 'kill') { s.puffs.push({ x: cx(e.x), y: cy(e.y), t: now, color: '#fff', r: e.tier === 3 ? 30 : e.tier === 2 ? 18 : 12 }); if (e.tier >= 2) mini.sound('collapse', e.tier === 3 ? 0.8 : 0.4); }
        else if (e.k === 'leak') { fl(e.x, e.y, `-${e.n}`, '#ff5a4a', true); s.puffs.push({ x: cx(e.x), y: cy(e.y), t: now, color: '#ff5a4a', r: 22 }); s.shake = 0.25; mini.sound('lose', 0.5); }
        else if (e.k === 'retreat' && e.down) { s.gone.push({ sp: e.form, x: e.x, y: e.y, t: now, row: 0 }); s.puffs.push({ x: cx(e.x), y: cy(e.y), t: now, color: '#9fb4ff', r: 16 }); mini.sound('rock', 0.4); }
        else if (e.k === 'place') s.puffs.push({ x: cx(e.x), y: cy(e.y), t: now, color: '#aef0c0', r: 16 });
        else if (e.k === 'boom') { s.puffs.push({ x: cx(e.x), y: cy(e.y), t: now, color: TYPE_COLOR[e.type] ?? '#ffb13d', r: e.r * C }); burst(e.type, e.x, e.y, 1.3); s.shake = 0.2; }
        else if (e.k === 'dodge') fl(e.x, e.y, '회피', '#9fe0ff');
        else if (e.k === 'ail') fl(e.x, e.y - 0.3, ({ par: '마비', psn: '독', brn: '화상', frz: '얼음' } as Record<string, string>)[e.ail] ?? '', '#e0a0ff');
        else if (e.k === 'mend') s.puffs.push({ x: cx(e.x), y: cy(e.y), t: now, color: '#7df09a', r: e.r * C });
      }
    },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let raf = 0, alive = true, last = performance.now(), z = 2, base: HTMLCanvasElement | null = null, baseKey = '';
    void mini.preload(); void mini.fxIndex().then(x => { st.current.ix = (x ?? {}) as typeof st.current.ix; });
    const fit = () => { const { w, h } = dims(), bw = box.current?.clientWidth ?? w * 2; z = Math.max(1, Math.min(4, Math.ceil((bw * Math.min(2, window.devicePixelRatio || 1)) / w - 0.05))); for (const c of [cv.current!, lcv.current!]) { c.width = w * z; c.height = h * z; } };
    fit(); const ro = new ResizeObserver(fit); if (box.current) ro.observe(box.current);
    const loop = (now: number) => {
      if (!alive) return; raf = requestAnimationFrame(loop);
      const v = view.current, s = st.current, { m, w, h } = dims(), g = cv.current!.getContext('2d')!, lg = lcv.current!.getContext('2d')!, live = v.live, fight = !!live;
      const dt = howtoOpen() || document.hidden ? 0 : Math.min(0.1, (now - last) / 1000); last = now; s.t += dt * (fight ? v.speed : 1); const T = s.t;
      if (cv.current!.width !== w * z) fit();
      const key = `${m.id}:${z}`; if (key !== baseKey) { base = ground(m, z); baseKey = key; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, w * z, h * z); const sh = s.shake > 0 ? (s.shake -= dt, (Math.random() - 0.5) * 3 * z) : 0; g.drawImage(base!, sh, 0);
      g.setTransform(z, 0, 0, z, sh, 0); lg.setTransform(z, 0, 0, z, sh, 0); lg.clearRect(0, 0, w, h);
      // the way the foes walk
      m.routes.forEach((r, ri) => { const cells = routeCells(r); cells.forEach(([x, y], i) => { const n = cells[i + 1]; if (!n) return; const ph = ((now / 600 + i * 0.5 + ri * 0.25) % 3) / 3; g.fillStyle = `rgba(255,255,255,${0.1 + 0.16 * Math.max(0, 1 - Math.abs(ph - 0.5) * 3)})`; const dx = n[0] - x, dy = n[1] - y, px = cx(x) + dx * 8, py = cy(y) + dy * 8; g.beginPath(); g.moveTo(px + dx * 4, py + dy * 4); g.lineTo(px - dx * 2 - dy * 4, py - dy * 2 + dx * 4); g.lineTo(px - dx * 2 + dy * 4, py - dy * 2 - dx * 4); g.fill(); }); });
      const lit = (cells: [number, number][], fill: string, line: string) => { g.fillStyle = fill; g.strokeStyle = line; g.lineWidth = 1; for (const [x, y] of cells) { if ((m.rows[y]?.[x] ?? '#') === '#') continue; g.fillRect(x * C + 1, y * C + 1, C - 2, C - 2); g.strokeRect(x * C + 1.5, y * C + 1.5, C - 3, C - 3); } };
      const bar = (x: number, y: number, k: number, color: string, k2 = -1) => { g.fillStyle = '#10141f'; g.fillRect(x - 11, y, 22, k2 >= 0 ? 6 : 4); g.fillStyle = color; g.fillRect(x - 10, y + 1, Math.max(0, Math.min(1, k)) * 20, 2); if (k2 >= 0) { g.fillStyle = '#58b8ff'; g.fillRect(x - 10, y + 4, Math.max(0, Math.min(1, k2)) * 20, 1); } };
      const mark = (u: { up: boolean; items: unknown[] }, x: number, y: number) => { if (u.up) { g.fillStyle = '#ffd13d'; g.strokeStyle = '#6b4a00'; g.lineWidth = 0.6; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 1.6 : 3.6; g[k ? 'lineTo' : 'moveTo'](x - 11 + Math.cos(a) * r, y + 2 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); } u.items.forEach((_, i) => { g.fillStyle = '#fff'; g.strokeStyle = '#333'; g.lineWidth = 0.6; g.beginPath(); g.arc(x + 11, y + 2 - i * 5, 2, 0, 7); g.fill(); g.stroke(); }); };
      const shadow = (x: number, y: number, r: number, color = 'rgba(0,0,0,0.3)') => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, r, r * 0.42, 0, 0, 7); g.fill(); };
      type Draw = { y: number; f: () => void }; const list: Draw[] = [];
      if (!fight) {
        const d = v.drag;
        if (d) { const okCells: [number, number][] = []; for (let y = 0; y < mapH(m); y++) for (let x = 0; x < mapW(m); x++) if (canStand(v.map, d.id, x, y)) okCells.push([x, y]); lit(okCells, 'rgba(120,255,160,0.16)', 'rgba(160,255,190,0.5)'); if (d.cell && canStand(v.map, d.id, d.cell[0], d.cell[1])) lit(reachOf(v.map, d.id, d.up, d.cell[0], d.cell[1], d.d), 'rgba(255,220,90,0.26)', 'rgba(255,230,140,0.7)'); }
        const su = v.units.find(u => u.u === v.sel && u.f); if (su && !d) lit(reachOf(v.map, su.id, su.up, su.x, su.y, su.d), 'rgba(255,220,90,0.26)', 'rgba(255,230,140,0.7)');
        for (const u of v.units) {
          if (!u.f) continue; const x = cx(u.x), y = cy(u.y) + 8, dragged = d && v.sel === u.u;
          list.push({ y, f: () => { shadow(x, y, 10, u.u === v.sel ? 'rgba(255,224,106,0.75)' : 'rgba(0,0,0,0.3)'); drawMon(g, formOf(u.id, u.up), 'idle', T + u.u * 0.37, ROW4[u.d]!, x, y, { a: dragged ? 0.35 : 1 }); mark(u, x, y); } });
        }
        if (d && d.cell === null) { /* off the field: the screen draws what is carried */ }
        else if (d?.cell) { const [x, y] = [cx(d.cell[0]), cy(d.cell[1]) + 8]; list.push({ y: y + 0.1, f: () => drawMon(g, formOf(d.id, d.up), 'idle', T, ROW4[d.d]!, x, y, { a: canStand(v.map, d.id, d.cell![0], d.cell![1]) ? 0.85 : 0.35 }) }); }
      } else {
        const b = live!.b;
        for (const zn of b.zones) { const col = TYPE_COLOR[zn.type] ?? '#ff5a4a'; g.strokeStyle = col; g.fillStyle = col + '33'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx(zn.x), cy(zn.y), Math.max(4, zn.r * C), 0, 7); g.fill(); g.setLineDash(zn.kind === 'trap' ? [] : [4, 3]); g.stroke(); g.setLineDash([]); }
        for (const u of b.units) {
          const home = live!.home[u.i]!, x = cx(u.x), y = cy(u.y) + 8, at = s.atk.get(u.id), far = u.high || u.sub.dmg === 'heal', an = far && sheetOf(u.form)?.a.shoot ? 'shoot' : 'attack', hot = at !== undefined && T - at < animSecs(u.form, an);
          const fx = u.ax - u.x, fy = u.ay - u.y, row = hot && (fx || fy) ? row8(fx, fy) : ROW4[u.dir]!, ht = s.hurt.get(u.id), red = ht !== undefined && T - ht < 0.12;
          list.push({ y, f: () => {
            shadow(x, y, 10, u.stun > 0 ? 'rgba(255,230,90,0.5)' : 'rgba(40,110,230,0.4)'); const hh = drawMon(g, u.form, hot ? an : 'idle', hot ? T - at! : T + u.id * 0.37, row, x, y, { loop: !hot, a: red ? 0.6 : 1 }); mark(home, x, y);
            const slot = [4, 3, 2].find(n => open(u, n)) ?? 2, gg = u.g[slot - 2], need = u.sk[slot - 1]?.sp ?? 1; bar(x, y - Math.max(22, hh - 4), u.hp / u.max, u.hp < u.max * 0.3 ? '#ff7a5a' : '#4fd06a', gg ? (gg.on > 0 ? 1 : gg.sp / need) : 0);
          } });
        }
        for (const f of b.foes) {
          if (f.hp <= 0) continue; const x = cx(f.x), y = cy(f.y) + 8 - (f.fly ? 8 : 0), at = s.fatk.get(f.id), hot = at !== undefined && T - at < animSecs(f.d.sp, 'attack'), ht = s.fhit.get(f.id), red = ht !== undefined && T - ht < 0.1, held = f.by > 0;
          list.push({ y: y + (f.fly ? 8 : 0) + 0.2, f: () => {
            shadow(x, y + (f.fly ? 8 : 0), f.d.tier === 3 ? 16 : f.d.tier === 2 ? 12 : 9, 'rgba(210,50,40,0.4)'); const hh = drawMon(g, f.d.sp, hot ? 'attack' : held ? 'idle' : 'walk', hot ? T - at! : T + f.id * 0.21, row8(f.fx || 1, f.fy), x, y, { loop: !hot, a: f.hid ? 0.45 : red ? 0.6 : 1 });
            bar(x, y - Math.max(20, hh - 4), f.hp / f.max, f.d.tier === 3 ? '#c86bff' : '#e8604c'); if (f.slowT > 0 || f.slowK > 0) { g.fillStyle = '#9fe0ff'; g.fillRect(x - 11, y - Math.max(20, hh - 4) - 2, 22, 1); }
          } });
        }
        for (const q of s.gone) { const a = (T - q.t) / 0.6; if (a < 1) list.push({ y: cy(q.y) + 8, f: () => drawMon(g, q.sp, 'hurt', T - q.t, 0, cx(q.x), cy(q.y) + 8, { a: 1 - a, loop: false }) }); }
        s.gone = s.gone.filter(q => T - q.t < 0.6);
      }
      list.sort((a, b) => a.y - b.y); for (const d of list) d.f();
      const boss = live?.b.foes.find(f => f.d.tier === 3 && f.hp > 0);
      if (boss) { const bw = w - 120, k = Math.max(0, boss.hp / boss.max); g.fillStyle = 'rgba(10,14,28,0.8)'; g.fillRect(58, 5, bw + 4, 13); g.fillStyle = '#c86bff'; g.fillRect(60, 7, bw * k, 9); g.font = '700 7px "Galmuri11", "NeoDunggeunmo", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(`${koSpecies(boss.d.sp)}  ${Math.ceil(k * 100)}%`, w / 2, 14); }
      for (const p of s.puffs) { const a = (T - p.t) / 0.45; if (a >= 1) continue; g.strokeStyle = p.color; g.globalAlpha = 1 - a; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 3 + p.r * (1 - (1 - a) ** 2), 0, 7); g.stroke(); g.globalAlpha = 1; }
      s.puffs = s.puffs.filter(p => T - p.t < 0.45);
      s.fx = mini.draw(g, lg, s.fx, now);
      g.textAlign = 'center'; g.lineJoin = 'round';
      for (const q of s.floats) { const a = (T - q.t) / 0.8; if (a >= 1) continue; g.globalAlpha = 1 - a * a; g.font = `700 ${q.big ? 8 : 6}px "Galmuri11", "NeoDunggeunmo", sans-serif`; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 2; g.strokeText(q.text, q.x, q.y - a * 12); g.fillStyle = q.color; g.fillText(q.text, q.x, q.y - a * 12); }
      g.globalAlpha = 1; s.floats = s.floats.filter(q => T - q.t < 0.8);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { w, h } = dims();
  return (
    <div className="au-field" ref={box} style={{ aspectRatio: `${w} / ${h}` }}>
      <canvas ref={cv} onPointerDown={e => { const c = cv.current!.getBoundingClientRect(), m = mapOf(view.current.map), x = Math.floor(((e.clientX - c.left) / c.width) * mapW(m)), y = Math.floor(((e.clientY - c.top) / c.height) * mapH(m)); onDown?.(e, x < 0 || y < 0 || x >= mapW(m) || y >= mapH(m) ? null : [x, y]); }} />
      <canvas ref={lcv} className="au-light" aria-hidden />
      {children}
    </div>
  );
});
