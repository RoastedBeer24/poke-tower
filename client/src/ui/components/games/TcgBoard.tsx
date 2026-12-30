// 포켓몬 카드 게임: the match as it is played: the table (3D, or flat where that can't be drawn), my hand, what I may do now. It is given what happened as a film (engine.ts `filmed`) and shows it step by step; what may be pressed always comes from `legal`.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { canAttack, cardOf, extraCost, foretell, hpOf, legal, retreatCost, type Act, type Body, type Ev, type Game, type Side } from '../../../game/games/tcg/engine';
import { ABILITIES, abilityName, cardName, evolvesTo, fxText, isPoke, moveName, poke, trainer, TYPE_KO, type CardType } from '../../../game/games/tcg/cards';
import { ro } from '../../../game/battle/josa';
import { useApp } from '../../store';
import { useFxOverlay } from '../../fxKit';
import { mini, type MiniFx } from '../../miniFx';
import { howtoOpen, ItemIcon } from '../bits';
import { useCardTable } from './cardTable';
import { Table3D } from './table3d';
import { CH, CW, DECK_AT, spotOf, TRASH_AT, Ways, type Lay } from './tcgWays';
import { CardFace, CardWords, Cost, EnDisc } from './TcgParts';

import { tcgView } from './tcgView';

const Stage = lazy(() => import('./Tcg3d'));
export interface Shot { ev: Ev; g: Game }
export const STATE_KO: Record<string, [string, string]> = { slp: ['잠듦', '기술과 후퇴를 할 수 없다. 차례가 끝날 때마다 동전을 던져 앞면이면 깬다.'], par: ['마비', '다음 자기 차례가 끝날 때까지 기술과 후퇴를 할 수 없다.'], conf: ['혼란', '기술을 쓸 때 동전을 던져, 뒷면이면 기술이 실패한다.'], psn: ['독', '차례가 끝날 때마다 10 데미지를 받는다.'], brn: ['화상', '차례가 끝날 때마다 20 데미지를 받고, 동전을 던져 앞면이면 낫는다.'] };
const other = (s: Side): Side => (s ? 0 : 1), SPEED = 'pt:tcg:speed';
const wait = (e: Ev, me: Side): number => { switch (e.e) { case 'coin': return 1000; case 'turn': return 850; case 'atk': return 620; case 'hit': return 640; case 'ko': return 760; case 'play': return e.at !== undefined && e.s === me ? 520 : e.s === me ? 620 : 1250; case 'pt': return 800; case 'ab': return 760; case 'fail': return 700; case 'heal': case 'st': return 480; case 'en': return 330; case 'evo': return 620; case 'put': return 460; case 'sw': return 520; case 'end': return 900; default: return 260; } };

/** What is shown now, and the film still to come. */
export function useFilm(first: Game, me: Side) {
  const [now, setNow] = useState<{ g: Game; ev: Ev | null; n: number }>({ g: first, ev: null, n: 0 }), queue = useRef<Shot[]>([]), last = useRef(first), run = useRef(false), timer = useRef<ReturnType<typeof setTimeout>>(), [busy, setBusy] = useState(false);
  const [fast, setFast] = useState(() => localStorage.getItem(SPEED) === '2'), quick = useRef(fast), still = !!useApp(a => a.settings.reduceMotion); quick.current = fast;
  const step = useCallback(() => { if (howtoOpen()) { timer.current = setTimeout(step, 250); return; } const s = queue.current.shift(); if (!s) { run.current = false; setNow(o => ({ g: last.current, ev: null, n: o.n + 1 })); setBusy(false); return; } setNow(o => ({ g: s.g, ev: s.ev, n: o.n + 1 })); timer.current = setTimeout(step, wait(s.ev, me) * (quick.current ? 0.55 : 1) * (still ? 0.8 : 1)); }, [me, still]);
  const show = useCallback((film: Shot[], end: Game) => { last.current = end; queue.current.push(...film); if (!run.current) { run.current = true; setBusy(true); step(); } }, [step]);
  const cut = useCallback((g: Game) => { clearTimeout(timer.current); queue.current = []; run.current = false; last.current = g; setBusy(false); setNow(o => ({ g, ev: null, n: o.n + 1 })); }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { ...now, busy, show, cut, fast, setFast: (f: boolean) => { setFast(f); localStorage.setItem(SPEED, f ? '2' : '1'); } };
}
export type Film = ReturnType<typeof useFilm>;
export interface Who { name: string; /** a small round picture */ face?: React.ReactNode; shiny: string[] }
type Pick = { k: 'hand'; h: number } | { k: 'en' } | { k: 'ret' } | { k: 'atk'; i: number } | null;

export function TcgBoard({ film, me, who, onAct, quit, waiting }: { film: Film; me: Side; who: [Who, Who]; onAct: (a: Act) => void; quit: () => void; /** words while the other one thinks */ waiting?: string }) {
  const { g, ev, n, busy } = film, foe = other(me), q = g.sd[me], o = g.sd[foe], tb = useCardTable(), fx = useFxOverlay(mini), [pick, setPick] = useState<Pick>(null), [set, setSet] = useState<number[]>([]), [peek, setPeek] = useState<{ id: string; b?: Body; s?: Side } | null>(null), [hover, setHover] = useState<string | null>(null), ways = useRef(new Ways()), told = useRef(-1), flash = useRef(0), [asp, setAsp] = useState(2), [drag, setDrag] = useState<{ x: number; y: number; id: string | null; t?: string } | null>(null), hold = useRef<{ p: Pick; x: number; y: number; on: boolean } | null>(null);
  const can = useMemo(() => (busy ? [] : legal(g, me)), [g, me, busy]), mine = !busy && can.length > 0, view = useMemo(() => tcgView(asp), [asp]);
  useEffect(() => { setPick(null); if (g.ph !== 'setup') setSet([]); }, [g, busy]);
  const at = useCallback((x: number, y: number, z = 0): [number, number] => (tb.on ? Table3D.seen([x, y, z], view, asp) : [0.5 + x / 1.62 / 2 * Math.min(1, 1.95 / asp), 0.5 - y / 0.8 / 2 * 0.96]), [tb.on, view, asp]);
  const box = fx.box; useLayoutEffect(() => { const b = box.current; if (!b) return; const f = () => { const r = b.getBoundingClientRect(); if (r.height) setAsp(r.width / r.height); }; f(); const ro = new ResizeObserver(f); ro.observe(b); return () => ro.disconnect(); }, [box]);
  // ---- where everything lies now
  const lays: Lay[] = []; for (const s of [me, foe] as Side[]) { const m = s === me, sh = who[s].shiny; g.sd[s].f.forEach((b, i) => { if (!b) return; if (g.ph === 'setup' && !m) return; const [x, y, k] = spotOf(m, i); lays.push({ key: `b${s}:${b.u}`, id: b.c, shiny: sh.includes(b.c), x, y, k }); }); const tr = g.sd[s].trash, [tx, ty] = TRASH_AT(m); if (tr.length) lays.push({ key: `t${s}`, id: tr[tr.length - 1]!, x: tx, y: ty, k: 0.8, turn: m ? 4 : -4 }); }
  o.hand.forEach((_, i) => lays.push({ key: `h${i}`, id: null, x: 0.42 + i * 0.13, y: 0.98, k: 0.42, turn: 180, z: 0.01 + i * 0.004 }));
  useLayoutEffect(() => {
    const w = ways.current, T = performance.now() / 1000; w.set(lays, T, l => (l.key.startsWith('b') ? (l.key.startsWith(`b${me}`) ? { x: 0.1, y: -1.15, z: 0.35 } : { x: 0.5, y: 1.05, z: 0.3 }) : l.key.startsWith('h') ? { x: DECK_AT(false)[0], y: DECK_AT(false)[1] } : null), !!tb.still || told.current < 0);
    if (told.current === n) return; told.current = n; if (!ev) return; const f = (s: Side, i: number) => { const b = g.sd[s].f[i]; return b ? `b${s}:${b.u}` : ''; };
    const px = (s: Side, i: number) => { const [x, y] = spotOf(s === me, i), p = at(x, y, 0.05), b = box.current!; return [p[0] * b.clientWidth, p[1] * b.clientHeight, b.clientHeight / 420] as const; }, play = (name: MiniFx, s: Side, i: number, k = 1) => { const p = px(s, i); fx.play(name, p[0], p[1], p[2] * k); };
    switch (ev.e) {
      case 'atk': { const a = f(ev.s, ev.at); if (a) w.bump(a, 'go', T, ev.s === me ? 0.42 : -0.42); mini.sound('card', 0.6); break; }
      case 'hit': { const b = g.sd[other(ev.s)].f[0], t: CardType = b ? poke(b.c).t : 'C'; w.bump(f(ev.s, ev.at), 'shake', T, 0); play(`tcg_${t}` as MiniFx, ev.s, ev.at, ev.at ? 0.8 : 1.1); mini.sound('rock', 0.7); break; }
      case 'heal': play('spa_heart', ev.s, ev.at, 0.9); mini.sound('shine', 0.4); break; case 'evo': play('ach_3', ev.s, ev.at, 1); mini.sound('shine', 0.7); break; case 'ko': play('dig_collapse', ev.s, ev.at, 0.9); mini.sound('collapse', 0.5); break;
      case 'coin': case 'put': case 'play': case 'draw': case 'sw': mini.sound('card', ev.e === 'draw' ? 0.35 : 0.7); break; case 'en': play('tcg_en', ev.s, ev.at, 0.8); mini.sound('coin', 0.3); break; case 'pt': mini.sound('coin', 0.7); break; default:
    }
  });
  if (flash.current !== n) flash.current = n;
  // ---- what I may do
  const go = (a: Act) => { setPick(null); setPeek(null); onAct(a); }, acts = can.filter(a => pick && (pick.k === 'hand' ? 'h' in a && a.h === pick.h : pick.k === 'en' ? a.k === 'en' : pick.k === 'ret' ? a.k === 'ret' : a.k === 'atk' && a.i === pick.i));
  /** where the chosen thing may go: [side, place] */
  const targets = useMemo(() => { const l: { s: Side; i: number; a: Act }[] = []; if (!busy && g.ph === 'pro') { for (const a of can) if (a.k === 'pro') l.push({ s: me, i: a.to, a }); return l; } for (const a of acts) { if (a.k === 'put') { for (const i of [1, 2, 3]) if (!q.f[i]) l.push({ s: me, i, a }); } else if (a.k === 'evo' || a.k === 'en') l.push({ s: me, i: a.at, a }); else if (a.k === 'use' && a.at !== undefined) l.push({ s: trainer(q.hand[a.h]!)!.aim === 'foe' ? foe : me, i: a.at, a }); else if (a.k === 'ret') l.push({ s: me, i: a.to, a }); else if (a.k === 'atk' && a.to !== undefined) l.push({ s: me, i: a.to, a }); } return l; }, [acts.length, pick, g, busy]); // eslint-disable-line react-hooks/exhaustive-deps
  const free = acts.find(a => a.k === 'use' && a.at === undefined), ending = can.find(a => a.k === 'end');
  const press = (s: Side, i: number) => { const t = targets.find(x => x.s === s && x.i === i); if (t) { go(t.a); return; } const b = g.sd[s].f[i]; if (b) { setPick(null); setPeek({ id: b.c, b, s }); } };
  const choose = (p: Pick, card?: string) => { if (g.ph === 'setup') return; if (JSON.stringify(p) === JSON.stringify(pick)) { if (free) go(free); else setPick(null); return; } setPick(p); setPeek(card ? { id: card } : null); };
  const tryAtk = (i: number) => { const l = can.filter(a => a.k === 'atk' && a.i === i); if (!l.length) return; if (l.length === 1 && l[0]!.k === 'atk' && l[0]!.to === undefined) go(l[0]!); else setPick({ k: 'atk', i }); };
  const tryRet = () => { const l = can.filter(a => a.k === 'ret'); if (l.length === 1) go(l[0]!); else if (l.length) setPick({ k: 'ret' }); };
  const basics = (h: number) => isPoke(q.hand[h]!) && poke(q.hand[h]!).s === 0, mark = (h: number) => setSet(l => (l.includes(h) ? l.filter(x => x !== h) : l.length < 4 ? [...l, h] : l));
  // ---- a card dragged out of the hand (or the energy)
  const drop = (cx: number, cy: number, p: Pick) => { const b = box.current!.getBoundingClientRect(); let best: { d: number; a: Act } | null = null; const l = can.filter(a => p && (p.k === 'hand' ? 'h' in a && a.h === p.h : p.k === 'en' && a.k === 'en')); const spots: { s: Side; i: number; a: Act }[] = []; for (const a of l) { if (a.k === 'put') for (const i of [1, 2, 3]) { if (!q.f[i]) spots.push({ s: me, i, a }); } else if (a.k === 'evo' || a.k === 'en') spots.push({ s: me, i: a.at, a }); else if (a.k === 'use') { if (a.at === undefined) { if (cy < b.bottom - b.height * 0.12) return go(a); } else spots.push({ s: trainer(q.hand[a.h]!)!.aim === 'foe' ? foe : me, i: a.at, a }); } } for (const t of spots) { const [x, y] = spotOf(t.s === me, t.i), r = at(x, y), d = Math.hypot(r[0] * b.width + b.left - cx, r[1] * b.height + b.top - cy); if (!best || d < best.d) best = { d, a: t.a }; } if (best && best.d < b.height * 0.26) go(best.a); };
  const down = (e: React.PointerEvent, p: Pick) => { if (!mine || g.ph !== 'play' || (p?.k === 'en' && !q.now)) return; hold.current = { p, x: e.clientX, y: e.clientY, on: false }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent) => { const h = hold.current; if (!h) return; if (!h.on && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 9) { h.on = true; setPick(h.p); setPeek(null); } if (h.on) setDrag({ x: e.clientX, y: e.clientY, id: h.p?.k === 'hand' ? q.hand[h.p.h]! : null, t: h.p?.k === 'en' ? q.now ?? undefined : undefined }); };
  const up = (e: React.PointerEvent, tap: () => void) => { const h = hold.current; hold.current = null; setDrag(null); if (h?.on) { drop(e.clientX, e.clientY, h.p); setPick(null); } else tap(); };
  // ---- keys
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined); keys.current = e => { if (e.repeat || howtoOpen() || (e.target as HTMLElement)?.tagName === 'INPUT') return; const k = e.code; if (k === 'Escape' && (pick || peek)) { e.preventDefault(); e.stopImmediatePropagation(); setPick(null); setPeek(null); return; } if (!mine || g.ph !== 'play') return; if (k === 'KeyQ' || k === 'KeyW') { e.preventDefault(); tryAtk(k === 'KeyQ' ? 0 : 1); } else if (k === 'KeyR') tryRet(); else if (k === 'KeyE' && q.now) choose({ k: 'en' }); else if (k === 'Space') { e.preventDefault(); if (ending) go(ending); } else if (/^Digit[0-9]$/.test(k)) { const h = (Number(k.slice(5)) + 9) % 10; if (q.hand[h]) { e.preventDefault(); choose({ k: 'hand', h }, q.hand[h]); } } };
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);
  const front = q.f[0], card = front ? cardOf(front) : null, side = asp > 1.2;
  const unit = (s: Side, i: number) => {
    const b = g.sd[s].f[i], m = s === me, [x, y, k] = spotOf(m, i), w = CW * k / 2, h = CH * k / 2, a = at(x - w, y + h), z = at(x + w, y - h), hit = targets.some(t => t.s === s && t.i === i); if (!b && !hit) return null; if (b && g.ph === 'setup' && !m) return null; const top = Math.min(a[1], z[1]) * 100, bot = Math.max(a[1], z[1]) * 100, lf = Math.min(a[0], z[0]) * 100, rt = Math.max(a[0], z[0]) * 100, left = b ? hpOf(b) : 0, max = b ? cardOf(b).hp : 1;
    const num = ev && (ev.e === 'hit' || ev.e === 'heal') && ev.s === s && ev.at === i ? ev : null, ab = ev && (ev.e === 'ab' || ev.e === 'st') && ev.s === s && ev.at === i ? ev : null;
    return <button key={`${s}${i}`} className={'tc-unit' + (hit ? ' hit' : '') + (b ? '' : ' empty')} data-spot={`${m ? 'me' : 'foe'}${i}`} style={{ left: `${lf}%`, top: `${top}%`, width: `${rt - lf}%`, height: `${bot - top}%` }} onClick={() => press(s, i)} aria-label={b ? `${m ? '내' : '상대'} ${cardName(b.c)} HP ${left}` : '벤치 빈자리'}>
      {b && <><span className={'tc-hp' + (left / max <= 0.25 ? ' low' : left / max <= 0.5 ? ' mid' : '')}><i style={{ width: `${left / max * 100}%` }} /><b className="num">{left}</b></span>
        <span className="tc-st">{(['st', 'psn', 'brn'] as const).map(c => { const v = c === 'st' ? b.st : b[c] ? c : undefined; return v ? <em key={c} className={'s-' + v}>{STATE_KO[v]![0]}</em> : null; })}</span>
        <span className="tc-ens">{b.e.map((t, j) => <EnDisc key={j} t={t} s={i ? 15 : 19} />)}{b.tool && <ItemIcon id={b.tool.slice(2)} size={i ? 20 : 26} />}</span></>}
      {num && <span key={n} className={'tc-num ' + num.e}>{num.e === 'hit' ? (num.n ? `-${num.n}` : '막았다!') : `+${num.n}`}{num.e === 'hit' && num.w ? <small>약점!</small> : null}</span>}
      {ab && <span key={'a' + n} className="tc-tag">{ab.e === 'ab' ? abilityName(ab.a) : STATE_KO[ab.k]?.[0]}</span>}
    </button>;
  };
  const say = !ev ? null : ev.e === 'turn' ? (ev.s === me ? '내 차례' : '상대 차례') : ev.e === 'atk' ? `${cardName(g.sd[ev.s].f[0]?.c ?? 'pikachu')}의 ${moveName(ev.m)}!` : ev.e === 'fail' ? '기술이 실패했다!' : ev.e === 'pt' ? `${ev.s === me ? '내가' : '상대가'} ${ev.n}점을 얻었다!` : null;
  const need = (b: Body, i: number) => cardOf(b).a[i]!.c.length + extraCost(g, me, cardOf(b).a[i]!) - b.e.length;
  const stat = (s: Side) => { const p = g.sd[s], m = s === me; return <div className={'tc-who' + (m ? ' me' : '') + (g.who === s && g.ph !== 'setup' ? ' on' : '')}>{who[s].face}<b>{who[s].name}</b><span className="tc-pts" aria-label={`${p.pts}점`}>{[0, 1, 2].map(k => <i key={k} className={k < p.pts ? 'on' : ''} />)}</span><span className="muted">덱 {p.deck.length} · 손 {p.hand.length}</span></div>; };
  const word = (s: Side) => { const [x, y] = DECK_AT(s === me), a = at(x, y); return <span key={s} className="tc-left num" style={{ left: `${a[0] * 100}%`, top: `${a[1] * 100}%` }}>{g.sd[s].deck.length}</span>; };
  const shown = peek ?? (pick?.k === 'hand' && q.hand[pick.h] ? { id: q.hand[pick.h]! } : hover && side ? { id: hover } : null) as { id: string; b?: Body; s?: Side } | null;
  const hint = busy ? '' : g.ph === 'setup' ? (q.ready ? '상대가 고르는 중…' : set.length ? '더 고르면 벤치에 놓여요. 다 골랐으면 시작!' : '먼저 싸울 기본 포켓몬을 손에서 고르세요.') : g.ph === 'pro' ? (g.pro[0] === me ? '다음에 싸울 포켓몬을 벤치에서 고르세요.' : '상대가 다음 포켓몬을 고르는 중…') : !mine ? waiting ?? '상대가 생각하는 중…' : pick?.k === 'ret' ? '교대할 벤치 포켓몬을 고르세요.' : pick?.k === 'atk' ? '기술을 쓴 뒤 나올 벤치 포켓몬을 고르세요.' : pick?.k === 'en' ? '에너지를 붙일 포켓몬을 고르세요.' : pick?.k === 'hand' ? (targets.length ? '빛나는 자리를 고르세요.' : free ? '한 번 더 누르면 써요.' : '지금은 쓸 수 없는 카드예요.') : '';
  return (
    <div className={'tc-board' + (side ? '' : ' tall')} data-busy={busy ? 1 : 0}>
      <div className="tc-top">{stat(foe)}<span className="tc-turn">{g.turn ? `${g.turn}번째 차례` : '준비'}</span><span className="row" style={{ gap: 6 }}><button className="btn small" onClick={() => film.setFast(!film.fast)} title="연출 속도">{film.fast ? '빠르게' : '보통 속도'}</button><button className="btn small" onClick={quit}>기권</button></span></div>
      <div className="tc-mid">
        <div className="tc-stage" ref={fx.box}>
          {tb.on ? <Suspense fallback={null}><Stage ways={ways.current} decks={[q.deck.length, o.deck.length]} lit={targets.map(t => spotOf(t.s === me, t.i))} places={[me, foe].flatMap(s => [0, 1, 2, 3].map(i => spotOf(s === me, i)))} n={n * 1000 + targets.length} fail={tb.fail} /></Suspense>
            : <div className="tc-flat">{([me, foe] as Side[]).map(s => { const [x, y] = DECK_AT(s === me), a = at(x, y); return g.sd[s].deck.length ? <span key={'d' + s} className="tc-card" style={{ left: `${a[0] * 100}%`, top: `${a[1] * 100}%` }}><CardFace id={null} w={CW * 0.8 / 3.24 * 100 * Math.min(1, 1.95 / asp) * (box.current?.clientWidth ?? 600) / 100} /></span> : null; })}{lays.filter(l => !l.key.startsWith('h')).map(l => { const a = at(l.x, l.y); return <span key={l.key} className="tc-card" style={{ left: `${a[0] * 100}%`, top: `${a[1] * 100}%` }}><CardFace id={l.id} shiny={l.shiny} w={Math.round(CW * l.k / 3.24 * Math.min(1, 1.95 / asp) * (box.current?.clientWidth ?? 600))} /></span>; })}</div>}
          {([foe, me] as Side[]).map(s => [0, 1, 2, 3].map(i => unit(s, i)))}{word(me)}{word(foe)}{fx.layer}
          {say && <div key={'s' + n} className={'tc-say' + (ev!.e === 'turn' ? ' big' : '')}>{say}</div>}
          {ev?.e === 'coin' && <div key={'c' + n} className={'tc-coin ' + (ev.h ? 'h' : 't')}><i><b>앞</b><b>뒤</b></i><span>{ev.h ? '앞면!' : '뒷면…'}</span></div>}
          {ev?.e === 'play' && <div key={'p' + n} className="tc-played"><CardFace id={ev.c} w={Math.min(190, (box.current?.clientHeight ?? 400) * 0.42)} /></div>}
          {hint && <div className="tc-hint">{hint}</div>}
        </div>
        {shown && side && <aside className="tc-peek"><CardFace id={shown.id} shiny={shown.s !== undefined && who[shown.s].shiny.includes(shown.id)} w={200} />{shown.b ? <BodyWords g={g} b={shown.b} /> : <CardWords id={shown.id} />}</aside>}
      </div>
      <div className="tc-low">
        {stat(me)}
        <div className="tc-hand" data-count={q.hand.length}>{q.hand.map((c, h) => { const ok = g.ph === 'setup' ? basics(h) && !q.ready : can.some(a => 'h' in a && a.h === h), k = set.indexOf(h); return <button key={`${h}:${c}`} className={'tc-held' + (ok ? ' ok' : '') + ((pick?.k === 'hand' && pick.h === h) || k >= 0 ? ' on' : '')} style={{ ['--i' as string]: h - (q.hand.length - 1) / 2 }} onPointerDown={e => down(e, { k: 'hand', h })} onPointerMove={move} onPointerUp={e => up(e, () => { if (g.ph === 'setup') { if (ok && !busy) mark(h); else setPeek({ id: c }); } else if (busy || !ok) { setPick(null); setPeek({ id: c }); } else choose({ k: 'hand', h }, c); })} onPointerCancel={() => { hold.current = null; setDrag(null); }} onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(c); }} onPointerLeave={() => setHover(null)} onClick={e => { if (e.detail === 0) { if (g.ph === 'setup') { if (ok) mark(h); } else choose({ k: 'hand', h }, c); } }} aria-label={cardName(c)}><CardFace id={c} shiny={who[me].shiny.includes(c)} w={96} />{k >= 0 && <b className="tc-ord">{k ? `벤치 ${k}` : '배틀'}</b>}</button>; })}</div>
        <div className="tc-do">
          {g.ph === 'setup' ? <button className="btn primary" disabled={!set.length || !!q.ready || busy} onClick={() => { go({ k: 'set', f: set }); setSet([]); }}>{q.ready ? '기다리는 중…' : '이대로 시작'}</button> : <>
            <button className={'tc-energy' + (pick?.k === 'en' ? ' on' : '') + (q.now && mine ? ' ok' : '')} disabled={!q.now || !mine} title={q.now ? '이번 차례의 에너지 (E)' : '이번 차례의 에너지를 붙였어요'} onPointerDown={e => down(e, { k: 'en' })} onPointerMove={move} onPointerUp={e => up(e, () => choose({ k: 'en' }))} onClick={e => { if (e.detail === 0) choose({ k: 'en' }); }}>{q.now ? <EnDisc t={q.now} s={34} /> : <span className="tc-none" />}<small>다음 <EnDisc t={q.next} s={14} /></small></button>
            {front && card!.a.map((a, i) => { const ok = mine && canAttack(g, me, i), d = a.d ? foretell(g, me, i) : 0, k = need(front, i); return <button key={i} className={'btn tc-atk' + (ok ? ' primary' : '') + (pick?.k === 'atk' && pick.i === i ? ' on' : '')} disabled={!ok} title={fxText(a.x)} onClick={() => tryAtk(i)}><span><kbd>{'QW'[i]}</kbd><b>{moveName(a.m)}</b>{a.d ? <em className="num">{a.x?.hits ? `${a.d}×` : d}</em> : null}</span><small><Cost c={a.c} s={13} />{canAttack(g, me, i) || g.who !== me ? (a.x ? <i>{fxText(a.x)}</i> : null) : <i>{front.st === 'slp' || front.st === 'par' ? `${STATE_KO[front.st]![0]} 상태라 쓸 수 없어요` : front.rest && front.rest >= g.turn ? '이번 차례에는 쉬어요' : k > 0 ? `에너지 ${k}개 부족` : '에너지의 타입이 맞지 않아요'}</i>}</small></button>; })}
            <span className="row" style={{ gap: 6 }}><button className="btn small" disabled={!mine || !can.some(a => a.k === 'ret')} onClick={tryRet} title="배틀 포켓몬을 벤치 포켓몬과 교대"><kbd>R</kbd>후퇴 {front ? <>({retreatCost(g, me)})</> : null}</button><button className="btn small" disabled={!mine || !ending} onClick={() => ending && go(ending)}><kbd>Space</kbd>차례 넘기기</button></span></>}
        </div>
      </div>
      {shown && !side && <div className="tc-sheet" onClick={() => { setPeek(null); }}><CardFace id={shown.id} w={150} />{shown.b ? <BodyWords g={g} b={shown.b} /> : <CardWords id={shown.id} />}</div>}
      {drag && <div className="tc-drag" style={{ left: drag.x, top: drag.y }}>{drag.id ? <CardFace id={drag.id} w={84} /> : <EnDisc t={drag.t as CardType} s={40} />}</div>}
    </div>
  );
}
function BodyWords({ g, b }: { g: Game; b: Body }) {
  const p = cardOf(b), next = evolvesTo(b.c); return <div className="tc-words"><b className="tc-nm">{cardName(b.c)} <span className="num">HP {hpOf(b)} / {p.hp}</span></b>
    {(['st', 'psn', 'brn'] as const).map(c => { const v = c === 'st' ? b.st : b[c] ? c : undefined; return v ? <p key={c}><b className="tc-bad">{STATE_KO[v]![0]}</b> {STATE_KO[v]![1]}</p> : null; })}
    {p.ab && <p><b className="tc-ab">특성 {abilityName(p.ab)}</b> {ABILITIES[p.ab]}</p>}{b.tool && <p><b>{cardName(b.tool)}</b> {trainer(b.tool)!.text}</p>}
    {p.a.map(a => <p key={a.m}><Cost c={a.c} /> <b>{moveName(a.m)}</b>{a.d ? <b className="num"> {a.d}</b> : null}{a.x ? <><br />{fxText(a.x)}</> : null}</p>)}
    {b.up && b.up[1] > g.turn && <p>다음 차례 데미지 +{b.up[0]}</p>}{b.rest && b.rest > g.turn ? <p className="tc-bad">다음 차례에는 기술을 쓸 수 없다.</p> : null}{b.mox ? <p>자기과신: 데미지 +{b.mox}</p> : null}
    <span className="muted">약점 {p.w ? `${TYPE_KO[p.w]} (+20)` : '없음'} · 후퇴 에너지 {p.r2}개{next.length ? ` · ${ro(next.map(e => cardName(e.id)).join(' / '))} 진화` : ''}</span></div>;
}
