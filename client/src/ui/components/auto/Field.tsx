// 오토배틀: the field. The board and the fight are shown by the shared battle's own scene (ui/components/front/scene.ts FrontScene:
// the one the tower defense shows its battles with, every move's picture the pixelfx one 시공의 미궁 gives it) over the field's drawn
// picture (public/front/auto/<id>.png, tools/autoplaces). Between two fights the board is a battle that is never stepped (arena.ts
// `still`). What only this game has lies on a thin canvas over the scene: 승급 stars, item pips, the way the foes will come
// and the small bursts of buying / promoting (the minigames' kit). The screen (games/AutoBattle.tsx) only hands over
// a `FieldView` (what stands where, the fight in progress, what is chosen or dragged) and asks which cell a point is on.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import frontMons from '../../../data/frontmons.json';
import mazeMons from '../../../data/mazemons.json';
import { species } from '../../../game/dex';
import { mapH, mapW, routeCells, type Battle, type FEvent } from '../../../game/games/front';
import { canStand, formOf, mapOf, reachOf, still, type Dir, type Live, type Unit } from '../../../game/games/auto';
import { ELEMENT, mmove } from '../../../game/games/maze/moves';
import { getState } from '../../store';
import { fightLook, pacer } from '../../gfx';
import { mini } from '../../miniFx';
import type { Playing } from '../../fxKit';
import { howtoOpen } from '../bits';
import { CELL, FrontScene, type Hint } from '../front/scene';
import { legendSe } from '../legend/se';

const BASE = import.meta.env.BASE_URL;
type Sheet = [number, Record<string, number[]>];
const FRONT = frontMons as unknown as Record<string, Sheet>, MAZE = mazeMons as unknown as Record<string, Sheet>;
/** The sheet of a species (its own, else its base form's). */
export function sheetOf(sp: string): { url: string; a: Record<string, number[]>; shadow: number } | null {
  for (const id of [sp, species(species(sp)?.baseSpecies ?? '')?.id ?? '']) { if (FRONT[id]) return { url: `${BASE}front/mons/${id}.png`, a: FRONT[id]![1], shadow: FRONT[id]![0] }; if (MAZE[id]) return { url: `${BASE}maze/mons/${id}.png`, a: MAZE[id]![1], shadow: MAZE[id]![0] }; }
  return null;
}

/** What the screen shows on the field (changed in place by the screen; read here every frame). */
export interface FieldView {
  map: string; units: Unit[]; live: Live | null; sel: number | null; speed: number;
  /** how far between two steps of the fight the picture is (0-1) */
  frac?: number;
  /** what is being dragged (where it may stand is lit) and the cell it is over */
  drag: { id: string; up: boolean; x: number; y: number; cell: [number, number] | null; d: Dir; /** the Pokemon carried, if it is one of the board's (it is off the board meanwhile) */ u?: number } | null;
  /** the cell the pointer is over */
  hover?: [number, number] | null;
  /** the cell the keyboard is choosing for the chosen Pokemon (「옮기기」) */
  cur?: [number, number] | null;
  /** a kind looked at in the shop: where it could stand is lit */
  peek?: string | null;
  /** the way a kind set down on a cell would face */
  faceAt?: (id: string, up: boolean, x: number, y: number) => Dir;
  /** 협동: is this Pokemon (by its number) the friend's? Marked at the corners of its cell. */
  mate?: (key: number) => boolean;
}
export interface FieldHandle {
  /** The cell under a point of the page (null = off the field). */
  cellFrom(clientX: number, clientY: number): [number, number] | null;
  /** What happened in ONE step of the fight (for the pictures and the sounds). */
  feed(ev: FEvent[]): void;
  /** A burst on a cell (a Pokemon promoted, bought, set down). */
  spark(name: string, x: number, y: number): void;
}
const WAY_SE: Record<string, string> = { arc: 'cut', dash: 'cut', beam: 'beam', cone: 'breath', burst: 'wave', fall: 'fall', bolt: 'shot', self: 'shot' };
const moveSe = (move: string, gap: number) => { const m = mmove(move); if (m) legendSe(`${WAY_SE[m.way] ?? 'shot'}.${ELEMENT[m.type] ?? 'normal'}`, gap); };
const X = (x: number) => (x + 0.5) * CELL, Y = (y: number) => (y + 0.5) * CELL;

export const Field = forwardRef<FieldHandle, { view: React.MutableRefObject<FieldView>; onDown?: (e: React.PointerEvent, cell: [number, number] | null) => void; onHover?: (cell: [number, number] | null) => void; children?: React.ReactNode }>(function Field({ view, onDown, onHover, children }, ref) {
  const cv = useRef<HTMLCanvasElement>(null), ocv = useRef<HTMLCanvasElement>(null);
  const st = useRef({ sc: null as FrontScene | null, shown: null as Battle | null, map: '', fought: false, calm: null as Battle | null, key: '', order: [] as number[], clock: 1, spots: new Map<string, [number, number][]>(), fx: [] as Playing[], ix: {} as Record<string, { layers: Playing['layers'] }> });
  const dims = () => { const m = mapOf(view.current.map); return { m, w: mapW(m) * CELL, h: mapH(m) * CELL }; };
  /** The board between two fights as a battle of its own; whoever is being carried is off it meanwhile. */
  const calmOf = (v: FieldView): Battle => {
    const s = st.current, held = v.drag?.u ?? -1, us = v.units.filter(u => u.f && u.u !== held), key = `${v.map}|${us.map(u => `${u.u}.${u.id}.${u.up ? 1 : 0}.${u.x}.${u.y}.${u.d}`).join(',')}`;
    if (!s.calm || key !== s.key) { s.calm = still(v.map, us); s.calm.t = s.clock; s.key = key; s.order = us.map(u => u.u); }
    return s.calm;
  };
  /** The scene of what is to be seen now. A fight gets a scene of its own (it asks for the pictures of the moves that will be used); the board only changes who stands on it. */
  const sceneNow = (): FrontScene | null => {
    const v = view.current, s = st.current, c = cv.current; if (!c) return null; const want = v.live ? v.live.b : calmOf(v);
    if (s.sc && s.shown === want) return s.sc;
    if (!s.sc || v.live || s.fought || s.map !== v.map) { const set = getState().settings; s.sc = new FrontScene(c, want, `${BASE}front/auto/${mapOf(v.map).id}.png`); Object.assign(s.sc, fightLook(set.lowFx)); s.sc.calm = !!set.reduceMotion; const o = ocv.current; if (o) { o.width = c.width; o.height = c.height; } }
    else s.sc.b = want;
    s.sc.synced(); s.shown = want; s.map = v.map; s.fought = !!v.live; return s.sc;
  };
  const spotsOf = (map: string, id: string) => { const s = st.current, k = `${map}:${id}`; let l = s.spots.get(k); if (!l) { const m = mapOf(map); l = []; for (let y = 0; y < mapH(m); y++) for (let x = 0; x < mapW(m); x++) if (canStand(map, id, x, y)) l.push([x, y]); if (s.spots.size > 60) s.spots.clear(); s.spots.set(k, l); } return l; };
  /** What the hands are doing, in the scene's words. */
  const hintOf = (v: FieldView, calm: Battle): Hint => {
    const d = v.drag, set = (id: string, up: boolean, cell: [number, number] | null | undefined, dir?: Dir): Hint => {
      const spots = spotsOf(v.map, id); if (!cell) return { spots }; const [x, y] = cell, good = canStand(v.map, id, x, y), dd = dir ?? v.faceAt?.(id, up, x, y) ?? 2;
      return { spots, ...(good ? { reach: reachOf(v.map, id, up, x, y, dd) } : {}), ghost: { form: formOf(id, up), x, y, dir: dd, bad: !good } };
    };
    const chosen = v.sel === null ? null : v.units.find(u => u.u === v.sel) ?? null;
    if (!d && chosen && v.cur) return set(chosen.id, chosen.up, v.cur);
    if (!d && chosen && !chosen.f) return set(chosen.id, chosen.up, v.hover && !v.units.some(u => u.f && u.x === v.hover![0] && u.y === v.hover![1]) ? v.hover : null);
    if (!d && !chosen) { const h = v.hover, hu = h ? v.units.find(u => u.f && u.x === h[0] && u.y === h[1]) : null; if (hu) return { reach: reachOf(v.map, hu.id, hu.up, hu.x, hu.y, hu.d) }; if (v.peek) return { spots: spotsOf(v.map, v.peek) }; }
    if (d) { const spots = spotsOf(v.map, d.id); if (!d.cell) return { spots }; const [x, y] = d.cell, good = canStand(v.map, d.id, x, y); return { spots, ...(good ? { reach: reachOf(v.map, d.id, d.up, x, y, d.d) } : {}), ghost: { form: formOf(d.id, d.up), x, y, dir: d.d, bad: !good } }; }
    const i = v.sel === null ? -1 : st.current.order.indexOf(v.sel), bu = i < 0 ? null : calm.units.find(q => q.i === i), su = bu ? v.units.find(u => u.u === v.sel) : null;
    return bu && su ? { sel: bu.id, reach: reachOf(v.map, su.id, su.up, su.x, su.y, su.d) } : {};
  };
  useImperativeHandle(ref, () => ({
    cellFrom(px, py) { const c = cv.current; if (!c) return null; const r = c.getBoundingClientRect(), { m } = dims(), x = Math.floor(((px - r.left) / r.width) * mapW(m)), y = Math.floor(((py - r.top) / r.height) * mapH(m)); return x < 0 || y < 0 || x >= mapW(m) || y >= mapH(m) || px < r.left || py < r.top ? null : [x, y]; },
    spark(name, x, y) { const e = st.current.ix[name]; if (e && st.current.fx.length < 30) st.current.fx.push({ layers: e.layers.slice(0, 1), start: performance.now(), x: X(x), y: Y(y) + 12, k: 0.9 }); },
    feed(ev) {
      const sc = sceneNow(); if (!sc || !view.current.live) return; sc.synced(); sc.tell(ev);
      for (const e of ev) {
        if (e.k === 'skill') { if (e.slot >= 3) moveSe(e.move, 180); }
        else if (e.k === 'atk') { if (e.slot <= 2) moveSe(e.move, 900); }
        else if (e.k === 'kill') { if (e.tier >= 2) mini.sound('collapse', e.tier === 3 ? 0.8 : 0.4); }
        else if (e.k === 'leak') { if (e.n > 0) mini.sound('lose', 0.5); }
        else if (e.k === 'retreat' && e.down) mini.sound('rock', 0.4);
      }
    },
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let raf = 0, alive = true, last = performance.now();
    void mini.preload(); void mini.fxIndex().then(x => { st.current.ix = (x ?? {}) as typeof st.current.ix; });
    const pace = pacer(() => { const q = st.current.sc; if (q) Object.assign(q, fightLook(getState().settings.lowFx)); });
    const loop = (now: number) => {
      if (!alive) return; raf = requestAnimationFrame(loop); if (!pace.beat(now)) return;
      const v = view.current, s = st.current, sc = sceneNow(), o = ocv.current; if (!sc || !o) return;
      const dt = howtoOpen() || document.hidden ? 0 : Math.min(0.1, (now - last) / 1000); last = now;
      if (v.live) { sc.alpha = v.live.done ? 1 : Math.max(0, Math.min(1, v.frac ?? 1)); sc.hint = {}; sc.step(dt * v.speed); }
      else { s.clock += dt; const calm = calmOf(v); calm.t = s.clock; sc.alpha = 1; sc.hint = hintOf(v, calm); sc.step(dt); }
      sc.draw();
      // ---- what only this game has, over the scene
      const g = o.getContext('2d')!, { m } = dims(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, o.width, o.height);
      const mark = (u: { up: boolean; items: unknown[] }, x: number, y: number, key: number) => {
        if (v.mate?.(key)) { const l = x * CELL + 1.5, t = y * CELL + 1.5, s = CELL - 3, c = 8; for (const [w, col] of [[4, '#0c2038'], [2, '#5ec8ff']] as const) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (const [a, b, da, db] of [[l, t, 1, 1], [l + s, t, -1, 1], [l, t + s, 1, -1], [l + s, t + s, -1, -1]] as const) { g.moveTo(a + da * c, b); g.lineTo(a, b); g.lineTo(a, b + db * c); } g.stroke(); } }
        if (u.up) { g.fillStyle = '#ffd13d'; g.strokeStyle = '#4a3200'; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 2.2 : 5; g[k ? 'lineTo' : 'moveTo'](x * CELL + 7 + Math.cos(a) * r, y * CELL + 8 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); }
        u.items.forEach((_, i) => { g.fillStyle = '#140a12'; g.fillRect(x * CELL + CELL - 8 - i * 6, y * CELL + 4, 5, 5); g.fillStyle = '#7ad0ff'; g.fillRect(x * CELL + CELL - 7 - i * 6, y * CELL + 5, 3, 3); });
      };
      if (!v.live) {
        // the way the foes will come
        m.routes.forEach((r, ri) => { const cells = routeCells(r); cells.forEach(([x, y], i) => { const n = cells[i + 1]; if (!n) return; const ph = ((now / 600 + i * 0.5 + ri * 0.25) % 3) / 3, a = 0.14 + 0.34 * Math.max(0, 1 - Math.abs(ph - 0.5) * 3), dx = n[0] - x, dy = n[1] - y, px = X(x) + dx * 10, py = Y(y) + dy * 10; g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(px + dx * 5, py + dy * 5); g.lineTo(px - dx * 3 - dy * 5, py - dy * 3 + dx * 5); g.lineTo(px - dx * 3 + dy * 5, py - dy * 3 - dx * 5); g.closePath(); g.fill(); }); });
        const held = v.drag?.u ?? -1; for (const u of v.units) if (u.f && u.u !== held) mark(u, u.x, u.y, u.u);
      } else {
        const b = v.live.b; for (const u of b.units) { const h = v.live.home[u.i]; if (h) mark(h, u.x, u.y, h.key); }
      }
      s.fx = mini.draw(g, g, s.fx, now);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { w, h } = dims();
  const at = (e: React.PointerEvent): [number, number] | null => { const c = cv.current!.getBoundingClientRect(), m = mapOf(view.current.map), x = Math.floor(((e.clientX - c.left) / c.width) * mapW(m)), y = Math.floor(((e.clientY - c.top) / c.height) * mapH(m)); return x < 0 || y < 0 || x >= mapW(m) || y >= mapH(m) ? null : [x, y]; };
  return (
    <div className="au-field" style={{ aspectRatio: `${w} / ${h}` }}>
      <canvas ref={cv} onPointerMove={e => { if (e.pointerType === 'touch') return; const c = at(e), was = view.current.hover; if ((c?.[0] ?? -1) === (was?.[0] ?? -1) && (c?.[1] ?? -1) === (was?.[1] ?? -1)) return; view.current.hover = c; onHover?.(c); }} onPointerLeave={() => { if (view.current.hover) { view.current.hover = null; onHover?.(null); } }} onPointerDown={e => { const c = cv.current!.getBoundingClientRect(), m = mapOf(view.current.map), x = Math.floor(((e.clientX - c.left) / c.width) * mapW(m)), y = Math.floor(((e.clientY - c.top) / c.height) * mapH(m)); onDown?.(e, x < 0 || y < 0 || x >= mapW(m) || y >= mapH(m) ? null : [x, y]); }} />
      <canvas ref={ocv} className="au-marks" aria-hidden />
      {children}
    </div>
  );
});
