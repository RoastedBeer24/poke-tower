// 시공의 미궁 on a phone (owner's call, 2026-12): the stick under whichever place the thumb lands on, round buttons for the moves (a tap aims by itself, pulling a button aims by hand) and the roll beside the basic attack.
// How big, for which hand and whether the basic attack goes on by itself is kept per device (pt:maze:pad). Where things lie on the screen (upright: the room above, the controls below; sideways: both at the edges) is `layOut`.
import { useRef, type CSSProperties, type PointerEvent as PE } from 'react';
import { TYPE_COLOR } from '../../battleAnim';
import { koMove } from '../../../game/dex';
import { BASIC_ARC, BASIC_DASH, mmove, type MMove } from '../../../game/games/maze/moves';

export interface PadPrefs { size: 0 | 1 | 2; left: boolean; auto: boolean }
const KEY = 'pt:maze:pad', SIZE = [0.88, 1, 1.14];
export function readPad(): PadPrefs { try { const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<PadPrefs>; return { size: p.size === 0 || p.size === 2 ? p.size : 1, left: p.left === true, auto: p.auto === true }; } catch { return { size: 1, left: false, auto: false }; } }
export function keepPad(p: PadPrefs) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ } }

export interface Lay { shape: 'pc' | 'tall' | 'land'; /** how big the controls are */ s: number; /** the controls' own panel under the room (upright) */ pan: number; /** the picture: its own pixels, and how many of the screen's each takes */ w: number; h: number; k: number }
/** The whole window's size → the room's picture and the controls'. Upright the room fills everything above the panel. */
export function layOut(W: number, H: number, touch: boolean, size: 0 | 1 | 2): Lay {
  const tall = touch && H > W, s = touch ? Math.min(SIZE[size]!, (W * (tall ? 0.6 : 0.36)) / 206) : 1, pan = tall ? Math.round(Math.min(Math.max(212 * s, H * 0.33), 290 * s)) : 0, h0 = H - pan;
  const r = tall ? Math.min(W / 330, h0 / 300) : Math.min(W / 460, H / 330), k = Math.max(r >= 2 ? Math.floor(r * 2) / 2 : Math.max(0.7, r), touch ? Math.max(W / 800, h0 / 480) : 0);
  return { shape: tall ? 'tall' : touch ? 'land' : 'pc', s, pan, w: Math.min(800, Math.ceil(W / k)), h: Math.min(480, Math.ceil(h0 / k)), k };
}
/** Whether a move thrown at something `d` away (to its middle, its body `body` wide) gets there. */
export const gets = (m: MMove, d: number, body: number) => (m.way === 'arc' ? d - body < BASIC_ARC - 5 : m.way === 'dash' ? d - body < BASIC_DASH + 4 : m.way === 'burst' ? d < m.r * 0.9 : d < m.len * 0.9);

/** A move being aimed: `a` = the way the button is pulled (null = not pulled: by itself), `f` = how far, 0-1. */
export interface Pull { k: number; a: number | null; f: number }
export function Stick({ onMove, lay, left }: { onMove: (x: number, y: number) => void; lay: Lay; left: boolean }) {
  const zone = useRef<HTMLDivElement>(null), base = useRef<HTMLDivElement>(null), at = useRef<{ id: number; x: number; y: number } | null>(null), R = 48 * lay.s;
  const put = (x: number, y: number, dx: number, dy: number, on: boolean) => { const b = base.current!, r = zone.current!.getBoundingClientRect(); b.style.left = on ? `${x - r.left}px` : ''; b.style.top = on ? `${y - r.top}px` : ''; b.classList.toggle('on', on); (b.firstElementChild as HTMLElement).style.transform = `translate(${dx}px, ${dy}px)`; };
  const end = (e: PE) => { if (at.current?.id !== e.pointerId) return; at.current = null; put(0, 0, 0, 0, false); onMove(0, 0); };
  return <div className="mz-stickzone" ref={zone} style={{ [left ? 'right' : 'left']: 0 }}
    onPointerDown={e => { e.preventDefault(); if (at.current) return; e.currentTarget.setPointerCapture(e.pointerId); at.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; put(e.clientX, e.clientY, 0, 0, true); }}
    onPointerMove={e => { const a = at.current; if (a?.id !== e.pointerId) return; let dx = e.clientX - a.x, dy = e.clientY - a.y; const d = Math.hypot(dx, dy); if (d > R) { const q = 1 - R / d; a.x += dx * q; a.y += dy * q; dx *= R / d; dy *= R / d; } /* the stick comes along with a thumb that goes too far, so turning back answers at once */
      const l = Math.min(d, R) / R, v = l < 0.16 ? 0 : Math.min(1, (l - 0.1) / 0.55); put(a.x, a.y, dx, dy, true); onMove(v ? (dx / (l * R)) * v : 0, v ? (dy / (l * R)) * v : 0); }}
    onPointerUp={end} onPointerCancel={end}><div className="mz-base" ref={base}><i /></div></div>;
}

/** Where each round button's middle lies from the corner, before `s`: the basic attack in the corner, the roll beside it, the others round it. */
const AT: [number, number][] = [[72, 66], ...[216, 252, 288].map(d => [72 - 100 * Math.cos((d * Math.PI) / 180), 66 - 100 * Math.sin((d * Math.PI) / 180)] as [number, number])], ROLL_AT: [number, number] = [172, 62];
export function Rounds({ moves, ups, lay, left, onFire, onPull, onCast, onRoll }: { moves: (string | null | undefined)[]; ups: number[]; lay: Lay; left: boolean; /** the basic attack held or let go */ onFire: (on: boolean) => void; onPull: (p: Pull | null) => void; onCast: (k: number, a: number | null, f: number) => void; onRoll: () => void }) {
  const from = useRef(new Map<number, { k: number; x: number; y: number; far: boolean; p: Pull }>()), s = lay.s, up = lay.shape === 'tall' ? Math.max(0, (lay.pan - 206 * s) / 2) : 0, FAR = 16 * s;
  const spot = ([x, y]: [number, number], d: number): CSSProperties => ({ [left ? 'left' : 'right']: `calc(${(x - d / 2) * s}px + env(safe-area-inset-${left ? 'left' : 'right'}))`, bottom: `calc(${(y - d / 2) * s + up}px + env(safe-area-inset-bottom))`, width: d * s, height: d * s });
  const down = (k: number, m: MMove) => (e: PE<HTMLButtonElement>) => { e.preventDefault(); e.stopPropagation(); if (k && m.way === 'self') { onCast(k, null, 0); return; } e.currentTarget.setPointerCapture(e.pointerId); const p: Pull = { k, a: null, f: 0 }; from.current.set(e.pointerId, { k, x: e.clientX, y: e.clientY, far: false, p }); if (k) onPull(p); else onFire(true); };
  const move = (e: PE) => { const q = from.current.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y, d = Math.hypot(dx, dy); if (d > FAR) { q.far = true; q.p = { k: q.k, a: Math.atan2(dy, dx), f: Math.min(1, (d - FAR) / (52 * s)) }; } else q.p = { k: q.k, a: null, f: 0 }; e.currentTarget.classList.toggle('stop', q.k > 0 && q.far && d <= FAR); onPull(q.k > 0 && q.far && d <= FAR ? null : q.p); };
  const end = (go: boolean) => (e: PE) => { const q = from.current.get(e.pointerId); if (!q) return; from.current.delete(e.pointerId); e.currentTarget.classList.remove('stop'); onPull(null); if (!q.k) onFire(false); else if (go && !(q.far && q.p.a === null)) onCast(q.k, q.p.a, q.p.f); }; // pulled out and brought back to the middle: called off
  return <>{moves.map((id, k) => { const m = id ? mmove(id) : null; if (!m) return null; const n = koMove(id!); return <button key={k} data-slot={k} className={'mz-rb' + (k ? '' : ' basic')} style={{ ...spot(AT[k]!, k ? 58 : 88), ['--c' as string]: TYPE_COLOR[m.type] ?? '#777' }} aria-label={n} onPointerDown={down(k, m)} onPointerMove={move} onPointerUp={end(true)} onPointerCancel={end(false)}>
    <u style={{ backgroundPosition: `${(TYPES.indexOf(m.type) / 17) * 100}% 0` }} /><i /><b style={n.length > 5 ? { fontSize: 9.5 * s } : { fontSize: (k ? 10.5 : 12) * s }}>{n}{ups[k] ? ` +${ups[k]}` : ''}</b><em style={{ fontSize: 19 * s }} /></button>; })}
    <button className="mz-rb roll" style={spot(ROLL_AT, 58)} aria-label="구르기" onPointerDown={e => { e.preventDefault(); e.stopPropagation(); onRoll(); }}><svg viewBox="0 0 24 24" aria-hidden><path d="M19 12a7 7 0 1 1-2.6-5.4M17 2.6v4.6h-4.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg><i /><b style={{ fontSize: 10.5 * s }}>구르기</b></button></>;
}
/** In the order of public/maze/types.png (tools/typesymbols.py). */
const TYPES = ['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark', 'Fairy'];

export function PadSettings({ p, set }: { p: PadPrefs; set: (p: PadPrefs) => void }) {
  const row = <T,>(name: string, now: T, l: [T, string][], put: (v: T) => PadPrefs) => <div className="mz-set"><span>{name}</span><div>{l.map(([v, t]) => <button key={t} className={'btn small' + (v === now ? ' primary' : '')} aria-pressed={v === now} onClick={() => set(put(v))}>{t}</button>)}</div></div>;
  return <div className="col mz-sets"><h4>조작 설정 (이 기기)</h4>{row<PadPrefs['size']>('버튼 크기', p.size, [[0, '작게'], [1, '보통'], [2, '크게']], size => ({ ...p, size }))}{row('공격 버튼', p.left, [[false, '오른쪽'], [true, '왼쪽']], left => ({ ...p, left }))}{row('기본 공격', p.auto, [[false, '누를 때만'], [true, '적이 닿으면 저절로']], auto => ({ ...p, auto }))}</div>;
}
