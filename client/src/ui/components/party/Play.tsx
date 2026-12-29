// One minigame of 포켓몬 파티 on the screen: the stage (stage.ts), its clock, the four players' plates, the count before it and the words after it, the hands (hands.ts) and a phone's stick and buttons. Whose copy of the rules runs is the Drive's matter
// (game/games/party/net.ts): alone and at the host it is the game itself, elsewhere a copy that runs ahead.
import { useEffect, useRef, useState } from 'react';
import { HZ, finished, left, places, type Base, type MiniDef } from '../../../game/games/party/core';
import type { Drive } from '../../../game/games/party/net';
import { howtoOpen } from '../bits';
import { monPic } from '../maze/parts';
import { useHeld } from '../games/Landscape';
import { Hands } from './hands';
import { SEAT } from './look';
import { Stage, type View } from './stage';
import { Stick } from '../maze/Pad';
import './party.css';

export interface PlayProps { d: MiniDef; view: View; drive: Drive; mons: string[]; names: string[]; /** a match with friends never waits */ live?: boolean; /** told once, when it has been shown to its end */ onEnd: (s: Base) => void; /** shown over it (rules, waiting) */ children?: React.ReactNode; /** nothing moves yet */ still?: boolean; /** the bubbles seats show: [seat, id, n] */ emotes?: { seat: number; id: string; n: number }[]; practice?: boolean }
export function MiniPlay(p: PlayProps) {
  const cv = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), now = useRef(p); now.current = p; const hands = useRef<Hands | null>(null), stage = useRef<Stage | null>(null), [bad, setBad] = useState(''), [hud, setHud] = useState({ n: -180, left: p.d.secs, show: [] as string[], out: [] as boolean[], big: '' }), held = useHeld();
  useEffect(() => { const h = hands.current = new Hands(); return () => { h.free(); }; }, []);
  useEffect(() => {
    let st: Stage; try { st = stage.current ??= new Stage(cv.current!, top.current!); st.set(p.view, p.mons, p.names, p.drive.me); st.score = s => now.current.d.score(s); } catch (e) { console.error(e); setBad('이 기기에서는 3D 화면을 그릴 수 없어서 파티를 할 수 없어요.'); return; }
    let raf = 0, was = performance.now(), acc = 0, sign = '', told = false; const size = () => { const b = box.current; if (b) st.fit(b.clientWidth, b.clientHeight); }; size(); const ro = new ResizeObserver(size); ro.observe(box.current!);
    const lost = (e: Event) => { e.preventDefault(); setBad('화면이 끊겼어요. 다시 열어 주세요.'); }; cv.current!.addEventListener('webglcontextlost', lost);
    const loop = (t: number) => { raf = requestAnimationFrame(loop); const q = now.current, D = q.drive, s0 = D.s, dt = Math.min(0.1, (t - was) / 1000); was = t; const wait = q.still || (!q.live && howtoOpen()); /* the moment it is decided goes by slowly */ const pace = s0.end && s0.n < s0.end + 22 ? 0.35 : 1; acc += wait ? 0 : dt * pace; let k = 0; while (acc >= 1 / HZ && k++ < 8) { acc -= 1 / HZ; D.tick(hands.current?.read() ?? { x: 0, y: 0, a: false, b: false }); } if (acc > 0.2) acc = 0;
      const s = D.s; st.off = (D as { off?: Stage['off'] }).off ?? []; try { st.frame(s, dt, wait ? 0 : acc * HZ); } catch (e) { console.error(e); cancelAnimationFrame(raf); setBad('화면을 그리다가 문제가 생겼어요.'); return; }
      const big = s.n < 0 ? String(Math.ceil(-s.n / HZ)) : s.n < 45 ? '시작!' : s.end && s.n < s.end + 75 ? (s.end >= s.lim && s.g.filter(g => !g.out).length > 1 ? '시간 끝!' : '끝!') : '', show = s.g.map((_, i) => q.d.show?.(s, i) ?? ''), l = left(s), sg = [big, l, ...show, ...s.g.map(g => (g.out ? 1 : 0))].join('|'); if (sg !== sign) { sign = sg; setHud({ n: s.n, left: l, show, out: s.g.map(g => !!g.out), big }); }
      if (finished(s) && !told) { told = true; q.onEnd(s); } };
    raf = requestAnimationFrame(loop); (window as unknown as { __ptParty?: unknown }).__ptParty = { drive: () => now.current.drive, stage: st, /* the browser checks: on to a tick, my own seat played by the computer */ run: (n: number) => { const D = now.current.drive, mem = { r: 5 }; while (D.s.n < n && !finished(D.s)) D.tick(D.s.n > 0 && !D.s.end ? D.d.bot(D.s, D.me, 2, mem) : { x: 0, y: 0, a: false, b: false }); return [D.s.n, D.s.end]; } };
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.drive, p.view]);
  useEffect(() => () => { stage.current?.free(); stage.current = null; }, []);
  const last = useRef(0); useEffect(() => { const st = stage.current; if (!st) return; for (const e of p.emotes ?? []) if (e.n > last.current) { last.current = e.n; st.emote[e.seat] = { id: e.id, till: st.t + 2.2 }; } }, [p.emotes]);
  const aim = (e: React.PointerEvent, on: boolean) => { if (!p.d.keys.point || !stage.current) return; const r = box.current!.getBoundingClientRect(), q = stage.current.under(e.clientX - r.left, e.clientY - r.top); hands.current?.tap(q.X, q.Y, on); }, phone = held !== 'no', s = p.drive.s, end = s.end > 0 && s.n > s.end + 40, pl = end ? places(p.d.score(s)) : null;
  return <div className={'pt-play' + (phone ? ' phone ' + held : '')} ref={box} onPointerDown={e => { if (p.d.keys.point) { e.preventDefault(); aim(e, true); } }} onPointerMove={e => aim(e, e.buttons > 0)} onPointerUp={e => aim(e, false)} onContextMenu={e => e.preventDefault()}>
    <canvas ref={cv} className="pt-cv" /><canvas ref={top} className="pt-cv top" />
    <div className="pt-hud"><div className="pt-plates l">{s.g.map((_, k) => (k % 2 ? null : <Plate key={k} k={k} {...plate(k)} />))}</div><div className={'pt-clock' + (hud.left <= 10 && hud.n > 0 ? ' few' : '')}><b>{hud.left}</b></div><div className="pt-plates r">{s.g.map((_, k) => (k % 2 ? <Plate key={k} k={k} {...plate(k)} /> : null))}</div></div>
    {p.practice && <span className="pt-practice">연습 중</span>}{hud.big && <div className="pt-big" key={hud.big}>{hud.big}</div>}
    {phone && !p.d.keys.point && <Pad hands={hands} d={p.d} />}{p.children}{bad && <div className="pt-cover"><b>{bad}</b></div>}
  </div>;
  function plate(k: number) { return { mon: p.mons[k] ?? 'eevee', name: p.names[k] ?? '', show: hud.show[k] ?? '', out: hud.out[k] ?? false, me: k === p.drive.me, side: p.d.kind === '2v2' || p.d.kind === '1v3' ? s.tm[k]! : -1, place: pl?.[k] }; }
}
function Plate({ k, mon, name, show, out, me, side, place }: { k: number; mon: string; name: string; show: string; out: boolean; me: boolean; side: number; place?: number }) {
  const c = SEAT[k % 4]!; return <div className={'pt-plate' + (out ? ' out' : '') + (me ? ' me' : '')} style={{ ['--c' as string]: c.c, ['--d' as string]: c.d }}><i>{c.mark}</i><img src={monPic(mon)} alt="" /><span><b>{me ? '나' : name}</b>{side >= 0 && <em>{side ? '나 팀' : '가 팀'}</em>}</span>{show && <strong>{show}</strong>}{place === 1 && <u>1등</u>}</div>;
}
/** a phone's controls: the stick on the left half, two round buttons on the right */
function Pad({ hands, d }: { hands: React.MutableRefObject<Hands | null>; d: MiniDef }) {
  const S = Math.min(1.15, Math.max(0.8, innerHeight / 400)), lay = { shape: 'land', s: S, pan: 0, strip: 0, w: 0, h: 0, k: 1 } as const, b = (k: 'a' | 'b', word: string, x: number, y: number, r: number) => <button className={'pt-btn ' + k} aria-label={word} style={{ right: x * S, bottom: y * S, width: r * S, height: r * S }} onPointerDown={e => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); hands.current?.press(k, true); }} onPointerUp={() => hands.current?.press(k, false)} onPointerCancel={() => hands.current?.press(k, false)} onContextMenu={e => e.preventDefault()}>{word}</button>;
  return <div className="pt-pad land">{d.keys.move && <Stick lay={lay} left={false} onMove={(x, y) => { const h = hands.current; if (h) { h.stick = { x, y }; h.kind = 'touch'; } }} />}{d.btn.a && b('a', d.btn.a, 26, 30, 92)}{d.btn.b && b('b', d.btn.b, 130, 22, 72)}</div>;
}
