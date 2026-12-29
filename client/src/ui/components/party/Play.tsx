// One minigame of 포켓몬 파티 on the screen: the stage (stage.ts), its clock, the four players' plates, the count before it and the words after it, the hands (hands.ts) and a phone's stick and buttons. Whose copy of the rules runs is the Drive's matter
// (game/games/party/net.ts): alone and at the host it is the game itself, elsewhere a copy that runs ahead.
import { useEffect, useMemo, useRef, useState } from 'react';
import { handsOf, HZ, NONE, finished, left, places, type Base, type MiniDef } from '../../../game/games/party/core';
import type { Drive } from '../../../game/games/party/net';
import { howtoOpen } from '../bits';
import { monPic } from '../maze/parts';
import { useHeld } from '../games/Landscape';
import { Hands } from './hands';
import { SEAT } from './look';
import type { Stage, View } from './stage';
import { usePartyScene, type Scene } from './Canvas';
import { Stick } from '../maze/Pad';
import { useBubbles } from './bubbles';
import './party.css';

const NOTHING: { seat: number; id: string; n: number }[] = [];
export interface PlayProps { d: MiniDef; view: View; drive: Drive; mons: string[]; names: string[]; /** a match with friends never waits */ live?: boolean; /** told once, when it has been shown to its end */ onEnd: (s: Base) => void; /** shown over it (rules, waiting) */ children?: React.ReactNode; /** nothing moves yet */ still?: boolean; /** the bubbles seats show: [seat, id, n] */ emotes?: { seat: number; id: string; n: number }[]; practice?: boolean; /** how much faster it goes (computers among themselves) */ speed?: number }
export function MiniPlay(p: PlayProps) {
  const now = useRef(p); now.current = p; const hands = useRef<Hands | null>(null), [hud, setHud] = useState({ n: -180, left: p.d.secs, show: [] as string[], out: [] as boolean[], big: '' }), held = useHeld();
  useEffect(() => { const h = hands.current = new Hands(); return () => { h.free(); }; }, []);
  const scene = useMemo((): Scene => { let acc = 0, sign = '', told = false; return { view: p.view, mons: p.mons, names: p.names, me: p.drive.me, score: s => p.d.score(s), live: p.live,
    tick: (dt, st) => { const q = now.current, D = p.drive, s0 = D.s, wait = q.still || (!q.live && howtoOpen()); /* the moment it is decided goes by slowly */ const pace = s0.end && s0.n < s0.end + 22 ? 0.35 : 1; acc += wait ? 0 : dt * pace * (q.speed ?? 1); let k = 0; while (acc >= 1 / HZ && k++ < 8) { acc -= 1 / HZ; D.tick(hands.current?.read() ?? NONE); } if (acc > 0.2) acc = 0; st.off = (D as { off?: Stage['off'] }).off ?? [];
      const s = D.s, big = s.n < 0 ? String(Math.ceil(-s.n / HZ)) : s.n < 45 ? '시작!' : s.end && s.n < s.end + 75 ? (s.end >= s.lim && s.g.filter(g => !g.out).length > 1 ? '시간 끝!' : '끝!') : '', show = s.g.map((_, i) => p.d.show?.(s, i) ?? ''), l = left(s), sg = [big, l, ...show, ...s.g.map(g => (g.out ? 1 : 0))].join('|'); if (sg !== sign) { sign = sg; setHud({ n: s.n, left: l, show, out: s.g.map(g => !!g.out), big }); }
      return { s, frac: wait ? 0 : acc * HZ }; },
    after: (st, s) => { if (finished(s) && !told) { told = true; now.current.onEnd(s); } (window as unknown as { __ptParty?: unknown }).__ptParty = { drive: () => p.drive, stage: st, /* the browser checks: on to a tick, my own seat played by the computer */ run: (n: number) => { const D = p.drive, mem = { r: 5 }; while (D.s.n < n && !finished(D.s)) D.tick(D.s.n > 0 && !D.s.end ? D.d.bot(D.s, D.me, 2, mem) : NONE); return [D.s.n, D.s.end]; } }; } }; 
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.drive, p.view]);
  const { stage, box } = usePartyScene(scene);
  useBubbles(p.emotes ?? NOTHING, stage);
  const aim = (e: React.PointerEvent, on: boolean) => { const st = stage(), b = box(); if (!p.d.keys.point || !st || !b) return; const r = b.getBoundingClientRect(), q = st.under(e.clientX - r.left, e.clientY - r.top); hands.current?.tap(q.X, q.Y, on); }, phone = held !== 'no', s = p.drive.s, end = s.end > 0 && s.n > s.end + 40, pl = end ? places(p.d.score(s)) : null;
  return <div className={'pt-play' + (phone ? ' phone ' + held : '')} onPointerDown={e => { if (p.d.keys.point) { e.preventDefault(); aim(e, true); } }} onPointerMove={e => aim(e, e.buttons > 0)} onPointerUp={e => aim(e, false)} onContextMenu={e => e.preventDefault()}>
    <div className="pt-hud"><div className="pt-plates l">{s.g.map((_, k) => (k % 2 ? null : <Plate key={k} k={k} {...plate(k)} />))}</div><div className={'pt-clock' + (hud.left <= 10 && hud.n > 0 ? ' few' : '')}><b>{hud.left}</b></div><div className="pt-plates r">{s.g.map((_, k) => (k % 2 ? <Plate key={k} k={k} {...plate(k)} /> : null))}</div></div>
    {p.practice && <span className="pt-practice">연습 중</span>}{hud.big && <div className="pt-big" key={hud.big}>{hud.big}</div>}
    {phone && !p.d.keys.point && <Pad hands={hands} d={p.d.btnOf && p.drive.me >= 0 ? { keys: p.d.keys, btn: p.d.btnOf(p.drive.s, p.drive.me) } : handsOf(p.d, p.drive.s.tm, p.drive.me)} />}{p.children}
  </div>;
  function plate(k: number) { return { mon: p.mons[k] ?? 'eevee', name: p.names[k] ?? '', show: hud.show[k] ?? '', out: hud.out[k] ?? false, me: k === p.drive.me, side: p.d.kind === '2v2' || p.d.kind === '1v3' ? s.tm[k]! : -1, solo: p.d.kind === '1v3', place: pl?.[k] }; }
}
function Plate({ k, mon, name, show, out, me, side, solo, place }: { solo: boolean; k: number; mon: string; name: string; show: string; out: boolean; me: boolean; side: number; place?: number }) {
  const c = SEAT[k % 4]!; return <div className={'pt-plate' + (out ? ' out' : '') + (me ? ' me' : '')} style={{ ['--c' as string]: c.c, ['--d' as string]: c.d }}><i>{c.mark}</i><img src={monPic(mon)} alt="" /><span><b>{me ? '나' : name}</b>{side >= 0 && <em className={'s' + side}>{solo ? (side ? '셋' : '혼자') : side ? '청록 팀' : '주황 팀'}</em>}</span>{show && <strong>{show}</strong>}{place === 1 && <u>1등</u>}</div>;
}
/** a phone's controls: the stick on the left half, two round buttons on the right */
function Pad({ hands, d }: { hands: React.MutableRefObject<Hands | null>; d: Pick<MiniDef, 'keys' | 'btn'> }) {
  const S = Math.min(1.15, Math.max(0.8, innerHeight / 400)), lay = { shape: 'land', s: S, pan: 0, strip: 0, w: 0, h: 0, k: 1 } as const, b = (k: 'a' | 'b', word: string, x: number, y: number, r: number) => <button className={'pt-btn ' + k} aria-label={word} style={{ right: x * S, bottom: y * S, width: r * S, height: r * S }} onPointerDown={e => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); hands.current?.press(k, true); }} onPointerUp={() => hands.current?.press(k, false)} onPointerCancel={() => hands.current?.press(k, false)} onContextMenu={e => e.preventDefault()}>{word}</button>;
  return <div className="pt-pad land">{d.keys.move && <Stick lay={lay} left={false} onMove={(x, y) => { const h = hands.current; if (h) { h.stick = { x, y }; h.kind = 'touch'; } }} />}{d.btn.a && b('a', d.btn.a, 26, 30, 92)}{d.btn.b && b('b', d.btn.b, 130, 22, 72)}</div>;
}
