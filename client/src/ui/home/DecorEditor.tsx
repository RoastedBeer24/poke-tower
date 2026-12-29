// 마우스 꾸미기 (owner's pick 13, 2026-12): the farm or a room as the town draws it (ui/home/homeView.ts; a device without it: the flat pictures from above). Furniture is dragged about, brought in from the
// list beside it, turned (left-right only: the games drew one side), put away and undone; three arrangements are kept for each
// place. Every step is saved at once (game/home.ts placeDecor / moveDecor / flipDecor / takeDecor / layOut).
// Mouse: drag a piece, or click a list item and then the tiles. Keys: arrows + Enter, F turn, Del put away, Ctrl+Z undo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '../components/bits';
import { Kbd } from '../components/Kbd';
import { useMeta } from '../components/games/frame';
import { updateSlot } from '../save';
import { toast } from '../store';
import { sfx } from '../audio';
import { eul } from '../../game/battle/josa';
import type { Meta } from '../../game/types';
import {
  DECOR, DECOR_CATS, FARM, LAYOUTS, decorHave, decorPlaces, decorTiles, flipDecor, homeOf, keepLayout, layOut, layoutOf, moveDecor, placeDecor, plotGfx, plotIds, plotSoil,
  plotXY, takeDecor, type DecorCat, type DecorFits, type HomeSave, type Placed,
} from '../../game/home';
import { BUILDINGS, picSpot, type BuildingId, type Lots } from '../../game/homeLots';
import PREFABS from '../../data/prefabs.json';
import { FARM_SHOWN } from './BuildingPlacer';
import { homeFrame, homeViewOk, trace, type HomeFrame, type HomeShow } from './homeView';
import { skinnedBelow, type RoomSkin } from '../screens/Town';
import { askYes } from '../ask';

const BASE = import.meta.env.BASE_URL, T = 16;
const loaded = new Map<string, HTMLImageElement>();
/** A picture (null until it is there; `then` runs when it arrives). */
function pic(src: string, then: () => void): HTMLImageElement | null {
  let i = loaded.get(src);
  if (!i) { i = new Image(); i.src = BASE + src; loaded.set(src, i); }
  if (i.complete) return i.naturalWidth ? i : null;
  i.addEventListener('load', then, { once: true });
  return null;
}
type Cell = [number, number];
/** What the hand holds: a new piece from the list, or one already standing there (`from`; `dx, dy` = where it was gripped). */
interface Held { id: string; f?: boolean; from?: Placed; dx: number; dy: number; mode: 'drag' | 'carry' }

export function DecorEditor({ start, fitter, lots, skin, onClose, extra }: { /** the new farm's buildings and fields (ui/farm) */ extra?: () => HomeShow; start: string; fitter: (map: string) => Promise<DecorFits>; lots: Lots; skin: (map: string) => RoomSkin | null; onClose: () => void }) {
  const meta = useMeta();
  const h = homeOf(structuredClone({ home: meta.home }) as Meta);   // (the save is changed in place: read anew each time)
  const print = JSON.stringify(h.placed);
  const places = decorPlaces(h);
  const [map, setMap] = useState(places.some(([k]) => k === start) ? start : places[0]![0]);
  const [fits, setFits] = useState<{ map: string; f: DecorFits } | null>(null);
  const [size, setSize] = useState<Cell | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const [sel, setSel] = useState<Cell | null>(null);
  const [cell, setCell] = useState<Cell | null>(null);
  const [cat, setCat] = useState<DecorCat | 'all'>('all');
  const [zoom, setZoom] = useState(1);
  const [undo, setUndo] = useState<{ map: string; p: Omit<Placed, 'map'>[] }[]>([]);
  const [, redraw] = useState(0);
  const cv = useRef<HTMLCanvasElement>(null), side = useRef<HTMLDivElement>(null);
  const tilted = useMemo(homeViewOk, []), view = useRef<HomeFrame | null>(null), [dims, setDims] = useState<Cell | null>(null);
  const moved = useRef(false);   // the drag went to another tile (else it was a click)
  const here = h.placed.filter(p => p.map === map);
  const at = (c: Cell | null) => c ? [...here].reverse().filter(p => decorTiles(p).some(([x, y]) => x === c[0] && y === c[1])).sort((a, b) => Number(!!DECOR[a.id]?.flat) - Number(!!DECOR[b.id]?.flat))[0] : undefined;
  const picked = sel ? here.find(p => p.x === sel[0] && p.y === sel[1]) : undefined;

  const fitRef = useRef(fitter); fitRef.current = fitter;
  useEffect(() => {
    let on = true;
    setHeld(null); setSel(null); setCell(null); setSize(null); setZoom(1);
    void fetch(`${BASE}region/${map}.json`).then(r => r.json() as Promise<{ walk: string[] }>).then(m => { if (on) setSize([m.walk[0]!.length, m.walk.length]); });
    return () => { on = false; };
  }, [map]);
  // (checked again after each change: the check looks at the field, the buildings and where you stand)
  useEffect(() => { let on = true; void fitRef.current(map).then(f => { if (on) setFits({ map, f }); }); return () => { on = false; }; }, [map, print]);

  const others = held?.from ? here.filter(p => !(p.x === held.from!.x && p.y === held.from!.y)) : here;
  const why = (id: string, x: number, y: number) => (fits?.map === map ? fits.f(id, x, y, others) : '…');
  const target: Cell | null = held && cell ? [cell[0] - held.dx, cell[1] - held.dy] : null;
  const same = !!(held?.from && target && held.from.x === target[0] && held.from.y === target[1]);
  const no = held && target ? (same ? '' : why(held.id, target[0], target[1])) : '';
  // Tiles the piece in hand can't stand on, shaded.
  const shut = useMemo(() => {
    if (!held || !size || fits?.map !== map) return null;
    const out: Cell[] = [];
    for (let y = 0; y < size[1]; y++) for (let x = 0; x < size[0]; x++) if (fits.f(held.id, x, y, others)) out.push([x, y]);
    return out;
  }, [held?.id, held?.from, size, fits, map, print]); // eslint-disable-line react-hooks/exhaustive-deps

  /** One change to the home, with the place as it was kept for 되돌리기. */
  const change = (f: (hh: HomeSave) => boolean): boolean => {
    const before = layoutOf(h, map);
    let ok = false;
    updateSlot(s => { ok = f(homeOf(s.meta)); });
    if (ok) setUndo(u => [...u.slice(-49), { map, p: before }]);
    return ok;
  };
  const put = (hd: Held, c: Cell): boolean => {
    const x = c[0] - hd.dx, y = c[1] - hd.dy;
    if (hd.from && hd.from.x === x && hd.from.y === y) return true;
    const w = why(hd.id, x, y);
    if (w) { sfx('error'); toast(w); return false; }
    const ok = change(hh => {
      if (hd.from) return moveDecor(hh, map, hd.from.x, hd.from.y, x, y);
      if (!placeDecor(hh, hd.id, map, x, y, true)) return false;
      if (hd.f) flipDecor(hh, map, x, y);
      return true;
    });
    if (!ok) { sfx('error'); return false; }
    sfx('confirm'); setSel([x, y]);
    return true;
  };
  const away = (p: Placed) => { if (change(hh => takeDecor(hh, map, p.x, p.y))) { sfx('select'); setSel(null); } };
  const turn = () => {
    if (held && !held.from) { setHeld({ ...held, f: !held.f }); sfx('select'); return; }
    const p = held?.from ?? picked;
    if (p && change(hh => flipDecor(hh, map, p.x, p.y))) sfx('select');
  };
  const back = () => {
    const u = undo[undo.length - 1];
    if (!u) return;
    updateSlot(s => { layOut(homeOf(s.meta), u.map, u.p); });
    setUndo(undo.slice(0, -1)); setSel(null); setHeld(null);
    if (u.map !== map) setMap(u.map);
    sfx('select');
  };
  /** After putting down a new piece: keep holding it while there are more. */
  const again = (hd: Held, used: number) => { if (hd.from || hd.mode === 'drag' || decorHave(h, hd.id) - used <= 0) setHeld(null); };

  // ── the mouse / a finger ──
  const cellAt = (e: { clientX: number; clientY: number }): Cell | null => {
    const r = cv.current?.getBoundingClientRect();
    if (!r || !size) return null;
    if (tilted) { const f = view.current; return f ? f.cell(((e.clientX - r.left) / r.width) * f.w, ((e.clientY - r.top) / r.height) * f.h) : null; }
    const x = Math.floor(((e.clientX - r.left) / r.width) * size[0]), y = Math.floor(((e.clientY - r.top) / r.height) * size[1]);
    return x < 0 || y < 0 || x >= size[0] || y >= size[1] ? null : [x, y];
  };
  const press = (e: React.PointerEvent) => {
    if (e.button === 2) { setHeld(null); return; }
    if (e.button !== 0) return;
    const c = cellAt(e);
    if (!c) return;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
    setCell(c);
    if (held?.mode === 'carry') { if (put(held, c)) again(held, 1); return; }
    const p = at(c);
    if (!p) { setSel(null); return; }
    moved.current = false;
    setSel([p.x, p.y]);
    setHeld({ id: p.id, f: p.f, from: p, dx: c[0] - p.x, dy: c[1] - p.y, mode: 'drag' });
  };
  const move = (e: PointerEvent) => {
    const c = cellAt(e);
    if (c?.[0] === cell?.[0] && c?.[1] === cell?.[1]) return;
    if (held?.mode === 'drag') moved.current = true;
    if (c && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();   // Enter works the map now, not the last button
    setCell(c);
  };
  const release = (e: PointerEvent) => {
    if (held?.mode !== 'drag') return;
    const c = cellAt(e);
    if (c && moved.current) put(held, c);
    else if (!c && held.from && side.current?.contains(document.elementFromPoint(e.clientX, e.clientY))) away(held.from);   // dropped on the list
    else if (!held.from && !moved.current) { setHeld({ ...held, mode: 'carry' }); return; }   // a click on the list: carry it to the map
    setHeld(null);
  };
  // ── keys ──
  const key = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t?.tagName === 'INPUT' || t?.tagName === 'SELECT') return;
    const k = e.key.toLowerCase(), used = () => { e.preventDefault(); e.stopPropagation(); };
    if ((e.ctrlKey || e.metaKey) && k === 'z') { used(); back(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const d = ({ arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] } as Record<string, Cell>)[k];
    if (d && size) { used(); if (t instanceof HTMLButtonElement) t.blur(); setCell(c => { const [x, y] = c ?? sel ?? [size[0] >> 1, size[1] >> 1]; return [Math.max(0, Math.min(size[0] - 1, x + d[0])), Math.max(0, Math.min(size[1] - 1, y + d[1]))]; }); return; }
    if ((k === 'enter' || k === ' ') && !(t instanceof HTMLButtonElement)) {
      used();
      if (e.repeat || !cell) return;
      if (held) { if (put(held, cell)) again(held, 1); return; }
      const p = at(cell);
      if (p) { setSel([p.x, p.y]); setHeld({ id: p.id, f: p.f, from: p, dx: cell[0] - p.x, dy: cell[1] - p.y, mode: 'carry' }); sfx('select'); }
      return;
    }
    if (k === 'f') { used(); if (!e.repeat) turn(); return; }
    if (k === 'delete' || k === 'backspace') { used(); const p = held?.from ?? picked; if (p) { setHeld(null); away(p); } return; }
    if (k === 'escape' && held) { used(); setHeld(null); }
  };
  const fn = useRef({ move, release, key }); fn.current = { move, release, key };
  useEffect(() => {
    const m = (e: PointerEvent) => fn.current.move(e), r = (e: PointerEvent) => fn.current.release(e), k = (e: KeyboardEvent) => fn.current.key(e), c = () => setHeld(null);   // (a finger scrolling the list)
    addEventListener('pointermove', m); addEventListener('pointerup', r); addEventListener('pointercancel', c); addEventListener('keydown', k, true);
    return () => { removeEventListener('pointermove', m); removeEventListener('pointerup', r); removeEventListener('pointercancel', c); removeEventListener('keydown', k, true); };
  }, []);

  // ── drawing ──
  useEffect(() => {
    const el = cv.current, g = el?.getContext('2d');
    if (!el || !g || !size) return;
    const again2 = () => redraw(n => n + 1), P = (s: string) => pic(s, again2);
    if (tilted) {
      // the place as the town draws it, with everything that stands there; then the marks over it
      const now = Date.now(), show: HomeShow = { skin: skin(map), soil: [], stand: [], built: [], ...(map === FARM ? extra ? structuredClone(extra()) : { box: FARM_SHOWN } : {}) };
      const piece = (id: string, x: number, y: number, f?: boolean) => { const d = DECOR[id]; if (!d) return; if (id in PREFABS) show.built!.push({ key: id, x, y, flip: f }); else show.stand!.push({ gfx: id, w: d.w, x, y, flip: f, flat: d.flat }); };
      if (!extra) for (const i of plotIds(h)) {
        const p = plotXY(i), soil = plotSoil(h, i, now), gfx = plotGfx(h, i, now);
        if (p.map !== map) continue;
        if (soil) show.soil!.push({ x: p.x, y: p.y, wet: soil === 'wet' });
        if (gfx !== 'none') show.stand!.push({ gfx, w: 16, x: p.x, y: p.y, k: /^(crop|berry)_/.test(gfx) ? 0.8 : undefined });
      }
      if (map === FARM) for (const [id, at2] of Object.entries(lots) as [BuildingId, Cell][]) { const [x, y] = picSpot(id, at2); show.built!.push({ key: BUILDINGS[id].gfx, x, y }); }
      for (const p of others) piece(p.id, p.x, p.y, p.f);
      if (held && target) piece(held.id, target[0], target[1], held.from ? picked?.f ?? held.f : held.f);
      const f = view.current = homeFrame(map, show, map === FARM ? 2 : 4, again2);
      if (!f) return;
      if (el.width !== f.w || el.height !== f.h) { el.width = f.w; el.height = f.h; }
      if (dims?.[0] !== f.w || dims?.[1] !== f.h) setDims([f.w, f.h]);
      f.draw(g);
      const fill = (tiles: Cell[], c: string) => { g.fillStyle = c; for (const [x, y] of tiles) { trace(g, f.quad(x, y)); g.fill(); } };
      const frame = (tiles: Cell[], c: string) => { g.strokeStyle = c; g.lineWidth = map === FARM ? 2 : 3; for (const [x, y] of tiles) { trace(g, f.quad(x, y)); g.stroke(); } };
      if (shut) fill(shut, 'rgba(16, 18, 34, 0.42)');
      if (held && target) { const t = decorTiles({ id: held.id, x: target[0], y: target[1] }); fill(t, no ? 'rgba(230, 60, 60, 0.42)' : 'rgba(80, 220, 120, 0.36)'); frame(t, no ? '#ff6b6b' : '#7cf29a'); }
      if (!held && picked) frame(decorTiles(picked), '#ffd84a');
      if (!held && cell) frame(at(cell) ? decorTiles(at(cell)!) : [cell], 'rgba(255, 255, 255, .85)');
      return;
    }
    if (el.width !== size[0] * T || el.height !== size[1] * T) { el.width = size[0] * T; el.height = size[1] * T; }
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, size[0] * T, size[1] * T);
    const below = P(`region/${map}_below.png`), above = P(`region/${map}_above.png`);
    P('region/asdal/home_skins.png');
    if (below) g.drawImage(skinnedBelow(map, below, skin(map)), 0, 0);
    const spr = (gfx: string, w: number, x: number, y: number, flip = false, alpha = 1) => {
      const i = P(`town/chars/${gfx}.png`);
      if (!i) return;
      g.save(); g.globalAlpha = alpha; g.translate(x * T + 8, (y + 1) * T); if (flip) g.scale(-1, 1);
      g.drawImage(i, 0, 0, w, i.naturalHeight, -w / 2, -i.naturalHeight, w, i.naturalHeight); g.restore();
    };
    const now = Date.now(), list: { y: number; flat?: boolean; draw: () => void }[] = [];
    for (const i of plotIds(h)) {
      const p = plotXY(i), soil = plotSoil(h, i, now), gfx = plotGfx(h, i, now);
      if (p.map !== map) continue;
      const im = soil ? P(`town/chars/${soil === 'wet' ? 'soil_wet' : 'soil'}.png`) : null;
      if (im) g.drawImage(im, 16, 16, 16, 16, p.x * T, p.y * T, 16, 16);
      if (gfx !== 'none') list.push({ y: p.y, draw: () => spr(gfx, 16, p.x, p.y) });
    }
    if (map === FARM) for (const [id, [x, y]] of Object.entries(lots) as [BuildingId, Cell][]) {
      const b = BUILDINGS[id];
      list.push({ y: y + b.h - 1, draw: () => { const i = P(`town/chars/${b.gfx}.png`); if (i) g.drawImage(i, (x + Math.floor(b.w / 2)) * T + 8 - i.width / 2, (y + b.h) * T - i.height); } });
    }
    for (const p of others) { const d = DECOR[p.id]; if (d) list.push({ y: p.y, flat: d.flat, draw: () => spr(p.id, d.w, p.x, p.y, p.f) }); }
    list.sort((a, b) => Number(!!b.flat) - Number(!!a.flat) || a.y - b.y).forEach(x => x.draw());
    if (above) g.drawImage(above, 0, 0);
    if (shut) { g.fillStyle = 'rgba(16, 18, 34, 0.42)'; for (const [x, y] of shut) g.fillRect(x * T, y * T, T, T); }
    const frame = (tiles: Cell[], c: string) => { g.strokeStyle = c; g.lineWidth = 1; for (const [x, y] of tiles) g.strokeRect(x * T + 0.5, y * T + 0.5, T - 1, T - 1); };
    if (held && target) {
      const d = DECOR[held.id]!;
      g.fillStyle = no ? 'rgba(230, 60, 60, 0.5)' : 'rgba(80, 220, 120, 0.45)';
      for (const [x, y] of decorTiles({ id: held.id, x: target[0], y: target[1] })) g.fillRect(x * T, y * T, T, T);
      spr(held.id, d.w, target[0], target[1], held.from ? picked?.f ?? held.f : held.f, 0.85);
    } else if (held?.from) spr(held.id, DECOR[held.id]!.w, held.from.x, held.from.y, held.f, 0.4);
    if (!held && picked) frame(decorTiles(picked), '#ffd84a');
    if (!held && cell) frame(at(cell) ? decorTiles(at(cell)!) : [cell], 'rgba(255, 255, 255, .8)');
  });

  const owned = Object.keys(DECOR).filter(id => decorHave(h, id) > 0 && (cat === 'all' || DECOR[id]!.cat === cat));
  const cats = DECOR_CATS.filter(([k]) => Object.keys(DECOR).some(id => DECOR[id]!.cat === k && decorHave(h, id) > 0));
  const name = places.find(([k]) => k === map)?.[1] ?? '';
  const status = held ? (target && no && no !== '…' ? no : `${eul(DECOR[held.id]!.name)} 놓을 곳을 고르세요.`) : picked ? DECOR[picked.id]!.name : '가구를 끌어서 옮기거나, 오른쪽 목록에서 골라 놓으세요.';
  return (
    <Modal title="🖱️ 마우스로 꾸미기" onClose={onClose} className="wide decor-edit">
      <div className="col" style={{ gap: 8 }}>
        <div className="spread" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div className="tabs" role="tablist">{places.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={k === map} className={'tab' + (k === map ? ' on' : '')} onClick={() => setMap(k)}>{l}</button>)}</div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button className="btn small" disabled={!picked && !held} onClick={turn}><Kbd k="F" />뒤집기</button>
            <button className="btn small" disabled={!picked} onClick={() => picked && away(picked)}><Kbd k="Del" />치우기</button>
            <button className="btn small" disabled={!undo.length} onClick={back}><Kbd k="Ctrl+Z" />되돌리기{undo.length ? ` (${undo.length})` : ''}</button>
            {map === FARM && <button className="btn small" aria-pressed={zoom > 1} onClick={() => setZoom(z => (z > 1 ? 1 : 2))}>🔍 {zoom > 1 ? '전체 보기' : '크게 보기'}</button>}
          </div>
        </div>
        <div className="decor-cols">
          <div className="col" style={{ gap: 6, minWidth: 0 }}>
            <div className="decor-view" data-no-back>
              <canvas ref={cv} width={(size?.[0] ?? 11) * T} height={(size?.[1] ?? 9) * T} className={tilted ? 'tilted' : undefined} style={{ width: `${zoom * 100}%`, maxWidth: zoom > 1 ? 'none' : `calc(62vh * ${tilted && dims ? dims[0] / dims[1] : (size?.[0] ?? 11) / (size?.[1] ?? 9)})`, cursor: held ? 'grabbing' : at(cell) ? 'grab' : 'default' }}
                onPointerDown={press} onPointerLeave={() => !held && setCell(null)} data-testid="decor-map" />
            </div>
            <span style={{ fontSize: 13, color: held && target && no ? '#c8352a' : undefined }}>{status}</span>
          </div>
          <div ref={side} className="col decor-side" style={{ gap: 8 }}>
            <div className="row wrap" style={{ gap: 4 }}>
              {[['all', '전체'] as const, ...cats].map(([k, l]) => <button key={k} className={'chip' + (cat === k ? ' on' : '')} aria-pressed={cat === k} onClick={() => setCat(k as DecorCat | 'all')}>{l}</button>)}
            </div>
            <div className="decor-list">
              {owned.map(id => {
                const d = DECOR[id]!, s = Math.min(2, 36 / Math.max(d.w, d.h));
                return (
                  <button key={id} type="button" className={'decor-item' + (held && !held.from && held.id === id ? ' on' : '')} title={d.name}
                    onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.releasePointerCapture?.(e.pointerId); moved.current = false; setSel(null); setCell(null); setHeld({ id, dx: 0, dy: 0, mode: 'drag' }); sfx('select'); }}
                    onClick={e => { if (e.detail === 0) { setSel(null); setHeld({ id, dx: 0, dy: 0, mode: 'carry' }); } }}>
                    <span className="decor-pic"><span style={{ width: d.w * s, height: d.h * s, backgroundImage: `url(${BASE}town/chars/${id}.png)`, backgroundSize: `${d.w * d.frames * s}px ${d.h * s}px` }} /></span>
                    <span className="decor-name">{d.name}</span><small>×{decorHave(h, id)}</small>
                  </button>
                );
              })}
              {!owned.length && <span className="muted" style={{ fontSize: 12 }}>남은 가구가 없어요. 꾸미기 탭이나 가구 노점에서 살 수 있어요. 놓은 가구를 여기로 끌어 오면 치워요.</span>}
            </div>
            <div className="col" style={{ gap: 4 }}>
              <b style={{ fontSize: 13 }}>{name} 배치 저장</b>
              {Array.from({ length: LAYOUTS }, (_, i) => {
                const l = h.layouts?.[`${map}:${i}`];
                return (
                  <div key={i} className="row" style={{ gap: 6, fontSize: 12 }}>
                    <span className="grow">{i + 1}번 · {l ? `가구 ${l.p.length}개` : '비어 있음'}</span>
                    <button className="btn small" onClick={async () => { if (l && !(await askYes(`${i + 1}번에 저장한 배치를 지금 배치로 바꿀까요?`))) return; updateSlot(s => keepLayout(homeOf(s.meta), map, i)); sfx('confirm'); toast(`${name} 배치를 ${i + 1}번에 저장했어요.`); }}>저장</button>
                    <button className="btn small" disabled={!l || fits?.map !== map} onClick={() => {
                      let miss = 0;
                      if (change(hh => { miss = layOut(hh, map, l!.p, fits!.f); return true; })) { setSel(null); setHeld(null); sfx('confirm'); toast(miss ? `배치를 불러왔어요. 가구 ${miss}개는 없거나 자리가 막혀서 놓지 못했어요.` : '배치를 불러왔어요.'); }
                    }}>불러오기</button>
                  </div>
                );
              })}
              <button className="btn small" disabled={!here.length} onClick={async () => { if ((await askYes(`${name}에 놓은 가구 ${here.length}개를 모두 치울까요? (되돌리기로 다시 놓을 수 있어요)`)) && change(hh => { layOut(hh, map, []); return true; })) { setSel(null); setHeld(null); sfx('select'); } }}>모두 치우기</button>
            </div>
          </div>
        </div>
        <span className="muted decor-keys" style={{ fontSize: 12 }}><Kbd k="←→↑↓" />칸 고르기 <Kbd k="Enter" />들기 · 놓기 · 오른쪽 클릭은 들고 있던 가구 내려놓기 · 포스터는 집 안의 벽에만 붙어요.</span>
      </div>
    </Modal>
  );
}
