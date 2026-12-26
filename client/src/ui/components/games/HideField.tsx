// 메타몽 숨바꼭질 on the screen: the real map seen through a camera, the things standing about, the one you play. Rules game/games/hide.ts;
// alone = Hide.tsx, with friends = screens/HideRoom.tsx. Everything drawn here is the town's own pictures.
import { useEffect, useRef, useState } from 'react';
import { followerSprite, loadFollowers } from '../../follow';
import { layerUrl } from '../../screens/Town';
import { mini } from '../../miniFx';
import { playCry, sfx } from '../../audio';
import type { Playing } from '../../fxKit';
import { fxOn } from '../../fxPlace';
import { howtoOpen } from '../bits';
import { newWalker, place, stepTo, type Walker } from './hideWalk';
import { hideMap, kindsOf, layThings, openGround, PACE, quiver, STEP, thingAt, type Dir, type Ground } from '../../../game/games/hide';

const BASE = import.meta.env.BASE_URL, K = 2, C = 16 * K, VW = 24, VH = 15, W = VW * C, H = VH * C;
const pics = new Map<string, HTMLImageElement>();
const pic = (src: string) => { let i = pics.get(src); if (!i) { i = new Image(); i.src = src; pics.set(src, i); } return i; };
const grounds = new Map<string, Promise<Ground>>();
const loadGround = (id: string) => { let p = grounds.get(id); if (!p) { p = fetch(`${BASE}region/asdal/${id}.json`).then(r => r.json() as Promise<Ground>); p.catch(() => grounds.delete(id)); grounds.set(id, p); } return p; };
const ROW: Record<Dir, number> = { down: 0, left: 1, up: 2, right: 3 };
const objSrc = (kind: string) => `${BASE}town/chars/${kind.slice(2)}.png`;

export type HideRole = 'seek' | 'hide' | 'watch';
export interface Other { id: string; walker: Walker; seeker?: boolean; look?: string; name: string }
export interface HideFieldProps {
  map: string; seed: number; bots: number; role: HideRole; look: string; meId: string;
  /** Seconds of the search (under 0 = still hiding). */
  clock: () => number;
  /** The seeker may walk and check; hiders may walk from the start. */
  open: boolean;
  others: () => Other[];
  found: Record<string, number>;
  taunts?: Record<string, { at: number }>;
  /** Everybody shown as they are (the round is over). */
  reveal?: boolean;
  onCheck?: (id: string | null) => void;
  onMove?: (w: Walker) => void;
}
export function HideField(props: HideFieldProps) {
  const { map, seed, bots, role } = props, def = hideMap(map), kinds = kindsOf(def);
  const cv = useRef<HTMLCanvasElement>(null), lcv = useRef<HTMLCanvasElement>(null), cb = useRef(props); cb.current = props;
  const [kind, setKind] = useState(kinds[0]!), [ready, setReady] = useState(false), [bad, setBad] = useState(false);
  const me = useRef<Walker>(newWalker(0, 0, kinds[0]!)), keys = useRef<string[]>([]), aim = useRef<{ x: number; y: number; on: boolean; tap: boolean }>({ x: 0, y: 0, on: false, tap: false }), press = useRef(false);
  const dress = useRef<(k: string) => void>(() => undefined);
  useEffect(() => { void loadFollowers(); void mini.preload(); }, []);
  useEffect(() => {
    let alive = true, raf = 0, fx: Playing[] = [], busy = 0, sent = 0, ix: Record<string, { layers: Playing['layers'] }> = {}, g0: Ground | null = null, open = new Set<number>(), things: ReturnType<typeof layThings> = [], cam = { x: 0, y: 0 };
    const known = new Set(Object.keys(cb.current.found)), heard = new Map<string, number>();
    void mini.fxIndex().then(x => { ix = x ?? {}; });
    setReady(false); setBad(false); keys.current = []; aim.current.on = aim.current.tap = false;
    const play = (n: string, x: number, y: number, k = 1) => { const e = ix[n]; if (e && fx.length < 16) fx.push({ layers: e.layers.slice(0, 1), start: performance.now(), x: (x - cam.x + 0.5) * C, y: fxOn(e.layers[0]!, (y - cam.y + 1) * C, 24), k }); };
    void loadGround(map).then(gr => {
      if (!alive) return;
      g0 = gr; open = openGround(gr); things = layThings(def, gr, seed, bots);
      me.current = newWalker(gr.spawn.x, gr.spawn.y, role === 'seek' ? 'seek' : kinds[0]!); setKind(kinds[0]!); cb.current.onMove?.(me.current); setReady(true);
    }).catch(() => { if (alive) setBad(true); });
    dress.current = k => { const w = me.current; if (w.kind === k || role !== 'hide' || cb.current.meId in cb.current.found) return; w.kind = k; setKind(k); play('catch_land', w.x, w.y, 0.8); mini.sound('card'); cb.current.onMove?.(w); };
    const at = (x: number, y: number) => y * g0!.w + x;
    /** What stands on (or steps onto) a tile. */
    const onTile = (x: number, y: number, t: number, now: number): string | null => {
      for (const o of things) { const p = thingAt(o, t), l = o.legs[p.n]!; if ((l.x === x && l.y === y) || (Math.round(p.x) === x && Math.round(p.y) === y)) return o.id; }
      for (const o of cb.current.others()) { if (o.seeker) continue; const p = place(o.walker, now); if ((o.walker.x === x && o.walker.y === y) || (Math.round(p.x) === x && Math.round(p.y) === y)) return o.id; }
      return null;
    };
    const blocked = (d: Dir, t: number, now: number) => { const x = me.current.x + STEP[d][0], y = me.current.y + STEP[d][1]; if (!open.has(at(x, y)) || x < 0 || x >= g0!.w) return true; if (role !== 'seek') return things.some(o => o.kind[0] === 'o' && !o.bot && o.legs[0]!.x === x && o.legs[0]!.y === y); const id = onTile(x, y, t, now); return !!id && !(id in cb.current.found); };
    const time = () => cb.current.clock(), freeze = (id: string) => { const f = cb.current.found[id]; return f === undefined ? time() : Math.min(f, time()); };
    const check = (now: number) => {
      const w = me.current, [dx, dy] = STEP[w.dir], id = onTile(w.x + dx, w.y + dy, time(), now);
      if (!id || id in cb.current.found) return;
      busy = now + 450;
      const isDitto = !/^d\d+$/.test(id) || !things.some(o => o.id === id);
      if (isDitto) { cb.current.onCheck?.(id); return; }
      play('catch_out', w.x + dx, w.y + dy); sfx('error'); const o = things.find(q => q.id === id)!; if (o.kind[0] === 'm') playCry(o.kind.slice(2)); cb.current.onCheck?.(null);
    };
    const drawKind = (g: CanvasRenderingContext2D, k: string, sx: number, sy: number, dir: Dir, step: number, q: number, alpha = 1) => {
      const wob = q ? Math.sin(q * 34) * 1.6 * q : 0;
      g.save(); g.globalAlpha = alpha; g.translate(Math.round(sx + C / 2 + wob * K), Math.round(sy + C)); if (q) g.scale(1 + 0.12 * Math.sin(q * 26) * q, 1 - 0.14 * Math.sin(q * 26) * q);
      if (k === 'ditto' || k[0] === 'm') {
        const s = followerSprite(k === 'ditto' ? 'ditto' : k.slice(2)); if (s) { const f = s.frame(dir, step, false), im = pic(s.url); g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(0, -3, 11, 4, 0, 0, 7); g.fill(); if (im.complete && im.naturalWidth) { if (f.flip) g.scale(-1, 1); g.drawImage(im, f.sx, f.sy, s.w, s.h, -s.w * K / 2, -s.h * K + 2, s.w * K, s.h * K); } }
      } else { const im = pic(objSrc(k)); if (im.complete && im.naturalWidth) g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, -im.naturalWidth * K / 2, -im.naturalHeight * K, im.naturalWidth * K, im.naturalHeight * K); }
      g.restore();
    };
    const hero = (g: CanvasRenderingContext2D, look: string, sx: number, sy: number, w: Walker, now: number) => { const im = pic(`${BASE}town/chars/hero_${look === 'f' ? 'f' : 'm'}.png`); if (!im.complete || !im.naturalWidth) return; const mv = now - w.at < w.pace * 1000 + 60, col = mv ? [3, 4, 5, 4][w.n % 4]! : 0, fs = im.naturalWidth / 6; g.drawImage(im, col * fs, ROW[w.dir] * fs, fs, fs, sx - 8 * K, sy - 16 * K, 32 * K, 32 * K); };
    const tag = (g: CanvasRenderingContext2D, text: string, sx: number, sy: number) => { g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(text, sx + C / 2, sy); g.fillStyle = '#fff'; g.fillText(text, sx + C / 2, sy); };
    const loop = (now: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      const g = cv.current?.getContext('2d'), lg = lcv.current?.getContext('2d');
      if (!g || !lg || !g0) return;
      const p = cb.current, t = time(), w = me.current, caught = p.meId in p.found, walks = (role === 'seek' ? p.open : role === 'hide' && !caught && !p.reveal) && !howtoOpen(), here = place(w, now);
      // walking: a held key, or the pointer held on the ground
      if (walks && !here.moving && now >= busy) {
        let dir: Dir | null = (keys.current[keys.current.length - 1] as Dir | undefined) ?? null;
        const a = aim.current;
        if (!dir && (a.on || a.tap)) {
          const tx = a.x + cam.x - (w.x + 0.5), ty = a.y + cam.y - (w.y + 0.5), hz: Dir = tx > 0 ? 'right' : 'left', vt: Dir = ty > 0 ? 'down' : 'up', d: Dir = Math.abs(tx) > Math.abs(ty) ? hz : vt, e: Dir = d === hz ? vt : hz;
          if (Math.max(Math.abs(tx), Math.abs(ty)) > 0.6) { const [dx, dy] = STEP[d]; if (a.tap && role === 'seek' && Math.floor(a.x + cam.x) === w.x + dx && Math.floor(a.y + cam.y) === w.y + dy && onTile(w.x + dx, w.y + dy, t, now)) { w.dir = d; press.current = true; } else dir = blocked(d, t, now) && Math.abs(d === hz ? ty : tx) > 0.6 && !blocked(e, t, now) ? e : d; }
        }
        a.tap = false;
        if (press.current) { press.current = false; if (role === 'seek') check(now); }
        else if (dir) {
          const [dx, dy] = STEP[dir], x = w.x + dx, y = w.y + dy; w.dir = dir;
          if (!blocked(dir, t, now)) { stepTo(w, x, y, dir, role === 'seek' ? PACE.seek : PACE.hide, now); sent = now; p.onMove?.(w); }
          else if (now - sent > 400) { sent = now; p.onMove?.(w); }
        }
      } else if (!walks) press.current = false;
      if (now - sent > 1500 && role !== 'watch' && !caught) { sent = now; p.onMove?.(w); }
      // news: found ones turn back into Ditto, taunts sound
      for (const id in p.found) if (!known.has(id)) { known.add(id); const o = things.find(q => q.id === id), q = p.others().find(q => q.id === id), c = o ? thingAt(o, p.found[id]!) : id === p.meId ? here : q ? place(q.walker, now) : null; if (c) { play('catch_star', c.x, c.y, 1.4); } mini.sound('find'); playCry('ditto'); }
      for (const [id, v] of Object.entries(p.taunts ?? {})) if (heard.get(id) !== v.at) { heard.set(id, v.at); playCry('ditto'); }
      // the camera: on me; watching or caught = on the seeker
      const seeker = p.others().find(o => o.seeker), eye = role === 'watch' || (caught && !p.reveal) ? (seeker ? place(seeker.walker, now) : here) : here, goal = { x: Math.max(0, Math.min(g0.w - VW, eye.x + 0.5 - VW / 2)), y: Math.max(0, Math.min(g0.h - VH, eye.y + 0.5 - VH / 2)) };
      const ease = role === 'watch' || caught ? 0.12 : 1; cam = Math.abs(goal.x - cam.x) + Math.abs(goal.y - cam.y) > 12 ? goal : { x: cam.x + (goal.x - cam.x) * ease, y: cam.y + (goal.y - cam.y) * ease };
      const X = (x: number) => Math.round((x - cam.x) * C), Y = (y: number) => Math.round((y - cam.y) * C);
      g.imageSmoothingEnabled = false; g.fillStyle = '#141828'; g.fillRect(0, 0, W, H);
      const layer = (part: 'below' | 'above') => { const im = pic(layerUrl(`asdal/${map}`, part)); if (im.complete && im.naturalWidth) g.drawImage(im, X(0), Y(0), im.naturalWidth * K, im.naturalHeight * K); };
      layer('below');
      const list: { y: number; f: () => void }[] = [];
      for (const o of things) {
        const f = o.bot && (o.id in p.found || p.reveal), c = thingAt(o, o.bot ? freeze(o.id) : t); if (c.x < cam.x - 2 || c.x > cam.x + VW + 1 || c.y < cam.y - 2 || c.y > cam.y + VH + 2) continue;
        const q = o.bot && !f ? quiver(o.id, seed, t) : 0;
        list.push({ y: c.y, f: () => drawKind(g, f ? 'ditto' : o.kind, X(c.x), Y(c.y), f ? 'down' : c.dir, c.moving ? c.n : f ? Math.floor(now / 400) : 0, q) });
      }
      for (const o of p.others()) {
        const c = place(o.walker, now), show = o.id in p.found || p.reveal;
        if (o.seeker) { if (p.open || p.reveal) list.push({ y: c.y + 0.01, f: () => { hero(g, o.look ?? 'm', X(c.x), Y(c.y), o.walker, now); tag(g, o.name, X(c.x), Y(c.y) - 20 * K); } }); continue; }
        const q = show ? 0 : quiver(o.id, seed, t);
        list.push({ y: c.y, f: () => { drawKind(g, show ? 'ditto' : o.walker.kind, X(c.x), Y(c.y), show ? 'down' : o.walker.dir, c.moving ? o.walker.n : show ? Math.floor(now / 400) : 0, q); if (show || role !== 'seek') tag(g, o.name, X(c.x), Y(c.y) - 18 * K); } });
      }
      if (role === 'seek') list.push({ y: here.y + 0.01, f: () => hero(g, p.look, X(here.x), Y(here.y), w, now) });
      if (role === 'hide') { const show = caught || p.reveal, q = show ? 0 : quiver(p.meId, seed, t); list.push({ y: here.y + 0.01, f: () => { drawKind(g, show ? 'ditto' : w.kind, X(here.x), Y(here.y), show ? 'down' : w.dir, here.moving ? w.n : show ? Math.floor(now / 400) : 0, q); tag(g, '나', X(here.x), Y(here.y) - 18 * K); } }); }
      list.sort((a, b) => a.y - b.y).forEach(o => o.f());
      layer('above');
      for (const [id, v] of Object.entries(p.taunts ?? {})) { const age = (p.clock() - v.at); if (age > 2.2 || age < 0) continue; const c = id === p.meId ? here : (o => (o ? place(o.walker, now) : null))(p.others().find(o => o.id === id)); if (c) { g.strokeStyle = `rgba(255,120,220,${1 - age / 2.2})`; g.lineWidth = 4; for (const r of [age * 40, age * 40 - 18]) if (r > 0) { g.beginPath(); g.arc(X(c.x) + C / 2, Y(c.y) + C / 2, r, 0, 7); g.stroke(); } } }
      if (role === 'seek' && p.open) { const [dx, dy] = STEP[w.dir], x = w.x + dx, y = w.y + dy, id = here.moving ? null : onTile(x, y, t, now); if (id && !(id in p.found)) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(X(x) + 1, Y(y) + 1, C - 2, C - 2); } }
      lg.clearRect(0, 0, W, H); fx = mini.draw(g, lg, fx, now);
      if (role === 'seek' && !p.open && !p.reveal) { g.fillStyle = 'rgba(8,10,20,0.94)'; g.fillRect(0, 0, W, H); }
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [map, seed, bots, role]);
  useEffect(() => {
    const D: Record<string, Dir> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
    const kd = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || howtoOpen()) return;
      const d = D[e.code];
      if (d) { if (!keys.current.includes(d)) keys.current.push(d); } else if (e.code === 'KeyU' || e.code === 'Space') { if (cb.current.role !== 'seek') return; if (!e.repeat) press.current = true; } else return;
      e.preventDefault(); e.stopPropagation();
    };
    const ku = (e: KeyboardEvent) => { const d = D[e.code]; if (d) keys.current = keys.current.filter(x => x !== d); }, blur = () => { keys.current = []; aim.current.on = false; };
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('blur', blur); };
  }, []);
  const where = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); aim.current.x = ((e.clientX - r.left) / r.width) * VW; aim.current.y = ((e.clientY - r.top) / r.height) * VH; };
  return (
    <div className="col" style={{ gap: 6 }}>
      <div className="td-field hide-field">
        <canvas ref={cv} width={W} height={H} onContextMenu={e => e.preventDefault()}
          onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); where(e); aim.current.on = aim.current.tap = true; }}
          onPointerMove={where} onPointerUp={() => { aim.current.on = false; }} onPointerCancel={() => { aim.current.on = aim.current.tap = false; }} />
        <canvas ref={lcv} width={W} height={H} className="td-light" aria-hidden />
        {!ready && <span className="golf-say" style={{ fontSize: 20 }}>{bad ? '지도를 불러오지 못했어요.' : '지도를 펴는 중…'}</span>}
      </div>
      {role === 'hide' && !(props.meId in props.found) && !props.reveal && <div className="row hide-kinds" data-numkeys>{kinds.map(k => <button key={k} type="button" className={'btn small' + (kind === k ? ' primary' : '')} aria-label="이 모습으로 변신" onClick={() => dress.current(k)}><KindPic kind={k} /></button>)}</div>}
    </div>
  );
}
function KindPic({ kind }: { kind: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let on = true;
    const paint = (n = 0) => {
      const g = ref.current?.getContext('2d'); if (!on || !g) return;
      const s = kind[0] === 'm' ? followerSprite(kind.slice(2)) : null, im = kind[0] === 'm' ? (s ? pic(s.url) : null) : pic(objSrc(kind));
      if (!im?.complete || !im.naturalWidth) { if (n < 40) setTimeout(() => paint(n + 1), 150); return; }
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, 32, 32); const w = s?.w ?? im.naturalWidth, h = s?.h ?? im.naturalHeight; g.drawImage(im, 0, 0, w, h, (32 - w) / 2, 32 - h, w, h);
    };
    void loadFollowers().then(() => paint());
    return () => { on = false; };
  }, [kind]);
  return <canvas ref={ref} width={32} height={32} style={{ width: 32, height: 32, imageRendering: 'pixelated' }} />;
}
