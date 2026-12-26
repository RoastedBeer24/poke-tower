// 진화 사천성 (the 퍼즐 게임기): drag an evolution line from its first stage to its final form, through its item /
// 통신교환 blocks, over empty cells with at most 2 turns a segment. Rules: game/games/shisen.ts.
// Progress (the cleared lines and the time) is kept per device in localStorage, like the site; the daily is one board a
// local day, played once; 자유 makes new boards without end and keeps the best time.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { useApp } from '../../store';
import { howtoOpen } from '../bits';
import { startPlay } from '../../../game/games/common';
import { today } from '../../../game/tp';
import { timePayText } from '../../../game/games/pay';
import { spriteUrls } from '../../../game/dex';
import { itemSrcs } from '../../assets';
import {
  makeBoard, boardAfter, joinPaths, segPaths, lineFor, lineSeq, lineText, blockName, dailySeed, freeSeed, shisenPay, SHISEN_PAR, mmss,
  xy, at, N, TRADE, type Board, type BlockKey, type TraceRule, type Line,
} from '../../../game/games/shisen';
import { GameFrame, useSeat, cornerResult, payRound, PRACTICE } from './frame';
import './shisen.css';

type Mode = 'daily' | 'free';
interface Saved { seed: number; day?: number; cleared: string[]; ms: number; done?: boolean; paid?: number }
const KEY: Record<Mode, string> = { daily: 'pt:shisen:daily', free: 'pt:shisen:free' };
const BEST = 'pt:shisen:best', LOOSE = 'pt:shisen:loose';
function load(m: Mode): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY[m]) ?? 'null') as Saved | null;
    if (!s || typeof s.seed !== 'number' || !Array.isArray(s.cleared)) return null;
    if (m === 'daily' && s.day !== today()) return null; // yesterday's daily is gone
    return s;
  } catch { return null; }
}
function store(m: Mode, s: Saved | null) {
  try { if (s) localStorage.setItem(KEY[m], JSON.stringify(s)); else localStorage.removeItem(KEY[m]); } catch { /* private mode */ }
}
const bestTime = () => { try { return Number(localStorage.getItem(BEST) || 0); } catch { return 0; } };
/** ms until the next local midnight (the next daily) */
const untilNext = () => (today() + 1) * 86400000 + new Date().getTimezoneOffset() * 60000 - Date.now();
const hms = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const RULE = '진화 순서대로, 첫 진화형부터 최종형까지 필요한 도구·통신교환 블록을 모두 지나 한 번에 이어야 해요.';

/** A block's picture: the Pokemon's sprite or the item's bag icon (통신교환 = 연결의끈); its name when none loads. */
function BlockArt({ k }: { k: BlockKey }) {
  const srcs = useMemo(() => {
    if (k.startsWith('p:')) { const u = spriteUrls(k.slice(2)); return [u[1]!, u[2]!]; }
    const w = k.slice(2);
    return itemSrcs(w === TRADE ? 'linkingcord' : w);
  }, [k]);
  const [i, setI] = useState(0);
  if (i >= srcs.length) return <span className="ss-name">{blockName(k)}</span>;
  return <img key={srcs[i]} src={srcs[i]} alt="" draggable={false} className={k.startsWith('p:') ? 'ss-mon' : 'ss-item'} onError={() => setI(i + 1)} />;
}

/** The drag in progress: the blocks picked, each segment's trace, the trace since the last block, the paths chosen. */
interface Drag { id: number; chain: number[]; traces: number[][]; cur: number[]; last: number; px: number; py: number; paths: number[][]; finger: number }

export function ShisenGame({ onClose }: { onClose: () => void }) {
  const still = useApp(s => !!s.settings.reduceMotion || !!s.settings.lowFx);
  const [phase, setPhase] = useState<'menu' | 'play' | 'done'>('menu');
  const [mode, setMode] = useState<Mode>('daily');
  const [save, setSave] = useState<Saved | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [ms, setMs] = useState(0);
  const [loose, setLoose] = useState(() => { try { return localStorage.getItem(LOOSE) === '1'; } catch { return false; } });
  const [msg, setMsg] = useState('');
  const [flash, setFlash] = useState<number[]>([]);
  const [shake, setShake] = useState(false);
  const [hover, setHover] = useState(-1);
  const [askNew, setAskNew] = useState(false);
  const [best, setBest] = useState(false);
  const [, redraw] = useState(0);
  const [, tick] = useState(0);
  useSeat('shisen', phase === 'play' ? 0 : null); // free: leaving mid-board pays nothing (the board is kept to go on with)

  const rule: TraceRule = loose ? 'loose' : 'strict';
  const { cells, remaining } = useMemo(() => (board && save ? boardAfter(board, save.cleared) : { cells: [] as string[], remaining: [] as Line[] }), [board, save]);

  // the clock: runs only while the board is shown and the tab is visible (and not under the explanation)
  const msRef = useRef(0), saveRef = useRef<Saved | null>(null), modeRef = useRef<Mode>('daily'), live = useRef(false);
  saveRef.current = save; modeRef.current = mode;
  const saveNow = () => { const s = saveRef.current; if (live.current && s && !s.done) store(modeRef.current, { ...s, ms: Math.round(msRef.current) }); };
  useEffect(() => {
    if (phase !== 'play') return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now(), dt = now - last;
      last = now;
      if (document.visibilityState !== 'visible' || howtoOpen()) return;
      msRef.current += Math.min(dt, 1000);
      setMs(msRef.current);
    }, 200);
    const keep = setInterval(saveNow, 2000);
    const hide = () => saveNow();
    document.addEventListener('visibilitychange', hide);
    return () => { clearInterval(t); clearInterval(keep); document.removeEventListener('visibilitychange', hide); saveNow(); };
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  // the menu / result screen's countdown to the next daily
  useEffect(() => { if (phase === 'play') return; const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, [phase]);

  const begin = (m: Mode, fresh = false) => {
    let s = fresh ? null : load(m);
    if (m === 'daily' && s?.done) return showDone('daily', s);
    if (!s) {
      s = { seed: m === 'daily' ? dailySeed(today()) : freeSeed(), ...(m === 'daily' ? { day: today() } : {}), cleared: [], ms: 0 };
      updateSlot(x => startPlay(x.meta, 'shisen'));
    }
    store(m, s);
    live.current = true; msRef.current = s.ms;
    setMode(m); setSave(s); setBoard(makeBoard(s.seed)); setMs(s.ms); setBest(false); setAskNew(false);
    setPhase('play'); setMsg(s.cleared.length ? '이어서 해요. 시간도 이어서 흘러요.' : '첫 진화형 블록에서 눌러 진화 순서대로 끌어 이어요.');
    sfx('confirm');
  };
  const showDone = (m: Mode, s: Saved) => {
    live.current = false;
    setMode(m); setSave(s); setBoard(makeBoard(s.seed)); setMs(s.ms); setPhase('done'); setMsg('');
  };
  const quit = () => { saveNow(); live.current = false; drag.current = null; setPhase('menu'); setMsg(''); };

  // ---------- the drag ----------
  const boardEl = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const cellAt = (cx: number, cy: number) => {
    const r = boardEl.current!.getBoundingClientRect(), s = r.width / N;
    // off the board = the nearest corridor cell
    const x = Math.max(0, Math.min(N - 1, Math.floor((cx - r.left) / s))), y = Math.max(0, Math.min(N - 1, Math.floor((cy - r.top) / s)));
    return at(x, y);
  };
  const enter = (d: Drag, c: number) => {
    d.finger = c;
    if (!cells[c]) { d.cur.push(c); return; }
    const k = d.chain.indexOf(c);
    if (k >= 0) {
      // back on a block already picked: everything after it is taken back
      if (k < d.chain.length - 1) {
        d.chain = d.chain.slice(0, k + 1); d.traces = d.traces.slice(0, k);
        d.paths = d.chain.length > 1 ? joinPaths(cells, d.chain, d.traces, rule) ?? [] : [];
      }
      d.cur = [];
      return;
    }
    // a block joins the order only if every segment still has paths that share no cell and follow the finger
    const traces = [...d.traces, d.cur];
    const paths = joinPaths(cells, [...d.chain, c], traces, rule);
    if (!paths) return;
    d.chain = [...d.chain, c]; d.traces = traces; d.cur = []; d.paths = paths;
  };
  const down = (e: React.PointerEvent) => {
    if (phase !== 'play' || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0) || drag.current) return;
    const c = cellAt(e.clientX, e.clientY);
    if (!cells[c]) return; // a drag starts on a block
    e.preventDefault();
    boardEl.current?.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, chain: [c], traces: [], cur: [], last: c, px: e.clientX, py: e.clientY, paths: [], finger: c };
    redraw(n => n + 1);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) { if (phase === 'play' && e.pointerType === 'mouse') setHover(cellAt(e.clientX, e.clientY)); return; }
    if (e.pointerId !== d.id) return;
    // every cell between the last point and this one, so a quick stroke misses none
    const r = boardEl.current!.getBoundingClientRect(), step = r.width / N / 4;
    const dist = Math.hypot(e.clientX - d.px, e.clientY - d.py), n = Math.max(1, Math.ceil(dist / step));
    for (let i = 1; i <= n; i++) {
      const c = cellAt(d.px + ((e.clientX - d.px) * i) / n, d.py + ((e.clientY - d.py) * i) / n);
      if (c !== d.last) { d.last = c; enter(d, c); }
    }
    d.px = e.clientX; d.py = e.clientY;
    redraw(n2 => n2 + 1);
  };
  const cancel = () => { if (drag.current) { drag.current = null; redraw(n => n + 1); } };
  const up = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (d.chain.length < 2) { redraw(n => n + 1); return; } // one block pressed and let go: nothing happens
    const line = lineFor(cells, d.chain, remaining);
    if (!line || !joinPaths(cells, d.chain, d.traces, rule)) {
      sfx('error'); setMsg(RULE);
      if (!still) { setShake(true); setTimeout(() => setShake(false), 420); }
      return;
    }
    clearIt(line);
  };
  const clearIt = (line: Line) => {
    if (!save) return;
    const ns: Saved = { ...save, cleared: [...save.cleared, line.id], ms: Math.round(msRef.current) };
    if (!still) { setFlash(lineSeq(line).map(k => cells.indexOf(k))); setTimeout(() => setFlash([]), 520); }
    setMsg(`${lineText(line)} — 지웠어요!`);
    if (remaining.length > 1) { sfx('confirm'); setSave(ns); store(mode, ns); return; }
    // the board is empty: the time is the record
    live.current = false;
    const time = Math.round(msRef.current);
    const { paid, free } = payRound('shisen', shisenPay(time, mode === 'daily'), true);
    const done: Saved = { ...ns, ms: time, done: true, paid };
    if (mode === 'free') {
      const b = bestTime();
      const nb = !b || time < b;
      if (nb) try { localStorage.setItem(BEST, String(time)); } catch { /* private mode */ }
      setBest(nb);
      store('free', null);
    } else store('daily', done);
    setSave(done); setMs(time); setPhase('done');
    cornerResult(paid, 0, free);
    setMsg(`완성! ${mmss(time)}` + (free ? PRACTICE : paid ? ` · ${paid.toLocaleString()} TP` : ''));
  };

  // ---------- drawing ----------
  const avail = Math.min(typeof innerWidth === 'number' ? innerWidth - 70 : 560, typeof innerHeight === 'number' ? innerHeight - 290 : 560);
  const cs = Math.max(30, Math.min(58, Math.floor(avail / N)));
  const d = drag.current;
  const center = (c: number) => { const [x, y] = xy(c); return `${x * cs + cs / 2},${y * cs + cs / 2}`; };
  const pipes: string[] = [];
  let preview: string | null = null;
  if (d) {
    d.paths.forEach((p, i) => pipes.push([d.chain[i]!, ...p, d.chain[i + 1]!].map(center).join(' ')));
    // from the last block to the finger: the path closest to the trace so far
    const lastB = d.chain[d.chain.length - 1]!;
    if (d.finger !== lastB && !cells[d.finger]) {
      const used = new Set(d.paths.flat());
      const tr = new Set(d.cur);
      const ps = segPaths(cells, lastB, d.finger, used);
      if (ps.length) {
        const p = ps.reduce((a, b) => (b.filter(c => tr.has(c)).length - b.length * 0.01 > a.filter(c => tr.has(c)).length - a.length * 0.01 ? b : a));
        preview = [lastB, ...p, d.finger].map(center).join(' ');
      }
    }
  }
  const picked = new Set(d?.chain ?? []);
  const lit = new Set(flash);
  const info = d && d.chain.length ? d.chain.map(c => blockName(cells[c]!)).join(' → ') : hover >= 0 && cells[hover] ? blockName(cells[hover]!) : '';

  const dailySave = phase === 'menu' ? load('daily') : null, freeSave = phase === 'menu' ? load('free') : null;
  const bt = bestTime();
  const clearedLines = board && save ? save.cleared.map(id => board.lines.find(l => l.id === id)).filter((l): l is Line => !!l) : [];

  return (
    <GameFrame id="shisen" onClose={onClose} wide>
      {phase === 'menu' && (
        <div className="ss-menu">
          <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>진화 계통 하나를 첫 진화형부터 최종형까지, 필요한 진화도구·통신교환 블록을 지나 진화 순서대로 한 번에 끌어 이어요. 판을 다 비우는 시간이 기록이에요.</span>
          <div className="ss-cards pc-grid2">
            <div className="ss-card">
              <b>📅 데일리 {dailySave?.done && <span className="ss-check">✓</span>}</b>
              <span className="muted">날짜마다 모두가 같은 판 · 하루 한 번<br />{timePayText(SHISEN_PAR, 1.5)}</span>
              {dailySave?.done ? <span>오늘 기록 <b>{mmss(dailySave.ms)}</b> · 다음 문제까지 {hms(untilNext())}</span>
                : dailySave ? <span>진행 중 · {mmss(dailySave.ms)} · 지운 계통 {dailySave.cleared.length}</span> : <span className="muted">아직 안 풀었어요.</span>}
              <button className="btn primary" data-numkeys onClick={() => begin('daily')}>{dailySave?.done ? '결과 보기' : dailySave ? '이어하기' : '시작'}</button>
            </div>
            <div className="ss-card">
              <b>♾ 자유</b>
              <span className="muted">새 판이 끝없이 나와요<br />{timePayText(SHISEN_PAR)}</span>
              <span>최고 기록 <b>{bt ? mmss(bt) : '미기록'}</b>{freeSave && <> · 진행 중 {mmss(freeSave.ms)}</>}</span>
              <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
                <button className="btn primary" data-numkeys onClick={() => begin('free')}>{freeSave ? '이어하기' : '시작'}</button>
                {freeSave && (askNew
                  ? <button className="btn" onClick={() => begin('free', true)}>저장된 판 버리고 새 게임</button>
                  : <button className="btn" onClick={() => setAskNew(true)}>새 게임</button>)}
              </div>
            </div>
          </div>
          <label className="ss-opt">
            <input type="checkbox" checked={loose} onChange={e => { setLoose(e.target.checked); try { localStorage.setItem(LOOSE, e.target.checked ? '1' : '0'); } catch { /* */ } }} />
            경로 보정: 손가락(마우스)이 길을 조금만 따라가도 이어 줘요. 블록만 찍는 건 여전히 안 돼요.
          </label>
        </div>
      )}

      {phase !== 'menu' && board && save && (
        <div className="ss-wrap">
          <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            <span className="chip">{mode === 'daily' ? `📅 데일리` : '♾ 자유'}</span>
            <span className="chip">⏱ {mmss(phase === 'play' ? ms : save.ms)}</span>
            <span className="chip">남은 계통 {remaining.length}</span>
            {phase === 'play' && loose && <span className="chip">경로 보정</span>}
          </div>
          {phase === 'play' ? (
            <>
              <div ref={boardEl} className={'ss-board' + (shake ? ' ss-shake' : '')} style={{ width: cs * N, height: cs * N, ['--ss' as string]: `${cs}px` }}
                onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel}
                onPointerLeave={() => setHover(-1)} onContextMenu={e => e.preventDefault()}>
                {Array.from({ length: N * N }, (_, i) => {
                  const k = cells[i]!, [x, y] = xy(i);
                  const ring = x === 0 || y === 0 || x === N - 1 || y === N - 1;
                  return (
                    <div key={i} title={k ? blockName(k) : undefined} style={{ left: x * cs, top: y * cs }}
                      className={'ss-cell' + (ring ? ' ss-ring' : '') + (k ? (k.startsWith('w:') ? ' ss-way' : ' ss-blk') : '') + (picked.has(i) ? ' ss-on' : '') + (lit.has(i) ? ' ss-lit' : '')}>
                      {k && <BlockArt k={k} />}
                      {k === 'w:' + TRADE && <small className="ss-tag">통신교환</small>}
                    </div>
                  );
                })}
                <svg className="ss-pipes" width={cs * N} height={cs * N} aria-hidden="true">
                  {pipes.map((p, i) => <polyline key={i} points={p} className="ss-pipe" style={{ strokeWidth: cs * 0.22 }} />)}
                  {preview && <polyline points={preview} className="ss-pipe ss-pre" style={{ strokeWidth: cs * 0.14 }} />}
                </svg>
              </div>
              <div className="ss-info">{info || <span className="muted">블록에 마우스를 올리면 이름이 나와요.</span>}</div>
            </>
          ) : (
            <div className="ss-result">
              <b className="ss-time">{mmss(save.ms)}</b>
              {best && <b className="ss-best">최고 기록!</b>}
              {mode === 'free' && !best && bt > 0 && <span className="muted">최고 기록 {mmss(bt)}</span>}
              {save.paid ? <span>{save.paid.toLocaleString()} TP</span> : null}
              {mode === 'daily' && <span className="muted">다음 문제까지 {hms(untilNext())}</span>}
              <div className="ss-lines">
                <span className="muted">이은 진화 계통 (지운 순서)</span>
                {clearedLines.map((l, i) => (
                  <div key={l.id} className="ss-line"><span className="muted">{i + 1}.</span>
                    {lineSeq(l).map((k, j) => <span key={j} className="ss-mini" title={blockName(k)}><BlockArt k={k} /></span>)}
                    <span className="ss-lt">{lineText(l)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <b className="ss-msg" role="status" aria-live="polite">{msg}</b>
      {phase === 'play' && <button className="btn small" onClick={quit}>그만두기 (이어서 할 수 있어요)</button>}
      {phase === 'done' && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
          <button className="btn" onClick={() => { setPhase('menu'); setMsg(''); }}>처음으로</button>
          {mode === 'free' && <button className="btn primary" data-numkeys onClick={() => begin('free', true)}>다음 문제</button>}
        </div>
      )}
    </GameFrame>
  );
}
