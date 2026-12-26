import { howtoOpen } from '../bits';
// 포켓몬 피크로스 (the Game Corner's 게임기): colour nonograms drawn from the Pokemon's own icon. Rules: game/games/picross.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpeciesNum } from '../../../game/dex';
import { blockedWhy, startPlay } from '../../../game/games/common';
import { clues, inkOn, isDone, lineDone, pickPuzzle, picrossPay, PIC_SIZES, PUZZLES, sizeOf, solutionOf, X_MARK, X_WRONG, type Cell, type PicrossSize, type Puzzle } from '../../../game/games/picross';
import { monStaticNum } from '../../assets';
import { GameFrame, useMeta, useSeat, cornerResult, cornerCard, payRound, PRACTICE } from './frame';
import { parPay } from '../../../game/games/pay';

const recent: number[] = [];
/** '피카츄였어요' / '이상해씨였어요' / '리자몽이었어요' */
const ieyoPast = (w: string) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '이었어요' : '였어요'); };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const coarse = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/** px a clue box takes along a line, for a cell size: clues grow with the board so they stay readable */
const clueOf = (cell: number) => Math.max(13, Math.min(19, Math.round(cell * 0.72)));
/** Tool: a colour (1..), or the X mark, or moving the board (touch screens, when it is bigger than the window). */
type Tool = number | 'x' | 'pan';

export function PicrossGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [size, setSize] = useState<PicrossSize>('s');
  const [pz, setPz] = useState<Puzzle | null>(null);
  const [cells, setCells] = useState<Cell[]>([]);
  const [left, setLeft] = useState(0);
  const [state, setState] = useState<'idle' | 'play' | 'won' | 'lost'>('idle');
  const [tool, setTool] = useState<Tool>(1);
  const [flash, setFlash] = useState(-1);
  const [zoom, setZoom] = useState(0);
  const [focus, setFocus] = useState<number>(-1); // the cell under the pointer: its row and column are lit, their clues shown above
  const [msg, setMsg] = useState('숫자는 그 줄에 이어진 같은 색 칸의 수예요. 같은 색 묶음 사이에는 빈칸이 있고, 다른 색끼리는 붙어 있을 수 있어요.');
  const sol = useMemo(() => (pz ? solutionOf(pz) : []), [pz]);
  const w = pz?.w ?? 0, h = pz?.h ?? 0;
  const cl = useMemo(() => (pz ? clues(sol, pz.w, pz.h) : null), [pz, sol]);
  // nothing is staked: leaving mid-puzzle pays nothing (그만두기), and the window keeps no 닫기 while one is open
  useSeat('picross', state === 'play' ? 0 : null);

  useEffect(() => {
    if (state !== 'play') return;
    const t = setInterval(() => setLeft(l => (howtoOpen() ? l : l - 1)), 1000); // paused while its explanation is open
    return () => clearInterval(t);
  }, [state]);
  useEffect(() => {
    if (state === 'play' && left <= 0) { setState('lost'); cornerResult(0); setMsg('시간이 다 됐어요…'); }
  }, [left, state]);

  // cell size: the board fits the window when it can; on a phone cells never get too small to tap (then it scrolls)
  // the window keeps about 250 px for its title, the tool bar, the message and the buttons; the board gets the rest
  const avail = Math.min(typeof innerWidth === 'number' ? innerWidth - 56 : 600, 900);
  const availH = Math.max(260, Math.min(typeof innerHeight === 'number' ? innerHeight - 250 : 520, 820));
  const maxRow = cl ? Math.max(...cl.rows.map(r => r.length), 1) : 1, maxCol = cl ? Math.max(...cl.cols.map(c => c.length), 1) : 1;
  const sizeFor = (c: number) => { const k = clueOf(c); return { k, rw: maxRow * k + 8, ch: maxCol * k + 6 }; };
  let fit = 30;
  while (w && fit > 10) { const { rw, ch } = sizeFor(fit); if (fit * w + rw <= avail && fit * h + ch <= availH) break; fit--; }
  const cell = Math.max(coarse() ? 15 : 10, Math.min(30, fit)) + zoom * 3;
  const { k: clue, rw: rowClueW, ch: colClueH } = sizeFor(cell);
  const overflow = w * cell + rowClueW > avail;
  // row clues stay beside the board while it scrolls sideways, unless they would cover most of it (then the bar above shows them)
  const stickRows = rowClueW <= avail * 0.4;

  const start = () => {
    const why = blockedWhy(meta, 'picross');
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'picross'));
    const p = pickPuzzle(size, recent);
    recent.push(p.n); if (recent.length > 60) recent.shift();
    history.current = []; setPz(p); setFocus(-1); setCells(Array(p.w * p.h).fill(0)); setLeft(PIC_SIZES[size].time); setState('play'); setTool(1); setZoom(0);
    setMsg('어떤 포켓몬일까?'); sfx('confirm');
  };
  const quit = () => { setState('lost'); setMsg('그만뒀어요.'); };
  // 되돌리기: each stroke (a press and its drag) is one step back; wrong-fill marks and the time they cost stay
  const history = useRef<Cell[][]>([]);
  const undo = () => {
    const prev = history.current.pop();
    if (!prev || state !== 'play') return;
    const cur = cellsRef.current, next = prev.map((c, i) => (cur[i] === X_WRONG ? X_WRONG : c));
    cellsRef.current = next; setCells(next); sfx('select');
  };

  // painting: a press picks what to do (fill / X / clear) from the first cell; dragging repeats it along the way
  const paint = useRef<{ to: Cell; kind: Cell } | null>(null);
  const cellsRef = useRef(cells); cellsRef.current = cells;
  const leftRef = useRef(left); leftRef.current = left;
  const apply = (i: number) => {
    const p = paint.current;
    if (!p || state !== 'play' || !pz) return;
    const cur = cellsRef.current;
    if (cur[i] !== 0) return; // only empty cells are painted over
    const next = cur.slice();
    if (p.to > 0 && sol[i] !== p.to) {
      // Picross DS assist: a wrong fill costs time; on a cell that is really empty it turns into an X
      const pen = PIC_SIZES[sizeOf(pz)].penalty;
      if (!sol[i]) next[i] = X_WRONG;
      else { setFlash(i); setTimeout(() => setFlash(f => (f === i ? -1 : f)), 450); }
      setLeft(l => l - pen); sfx('error'); setMsg(sol[i] ? `색이 달라요! −${pen}초` : `틀렸어요! −${pen}초`);
      paint.current = null;
    } else {
      next[i] = p.to;
      cornerCard();
    }
    cellsRef.current = next;
    setCells(next);
    if (p.to > 0 && isDone(sol, next)) {
      const pay = picrossPay(sizeOf(pz), leftRef.current);
      const { paid: got, free } = payRound('picross', pay, true);
      setState('won'); cornerResult(got, 0, free);
      setMsg(`완성! ${ieyoPast(koSpeciesNum(pz.n))}.` + (free ? PRACTICE : ` ${got.toLocaleString()} TP`));
      paint.current = null;
    }
  };
  const clearAt = (k: number, kind: Cell) => {
    const cur = cellsRef.current;
    if (cur[k] !== kind) return;
    const next = cur.slice(); next[k] = 0; cellsRef.current = next; setCells(next);
  };
  const down = (i: number, e: React.PointerEvent) => {
    setFocus(i);
    if (state !== 'play' || tool === 'pan') return;
    e.preventDefault();
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId); // let the drag reach other cells on touch
    const c = cells[i]!;
    const want: Cell = e.button === 2 || tool === 'x' ? X_MARK : tool;
    if (c === X_WRONG) return;
    if (c === 0 || (c === want && want === X_MARK)) { history.current.push(cells.slice()); if (history.current.length > 200) history.current.shift(); }
    if (c === want && want === X_MARK) { paint.current = { to: 0, kind: X_MARK }; clearAt(i, X_MARK); return; }
    if (c !== 0) return; // a filled cell is always right (assist): it stays
    paint.current = { to: want, kind: want };
    apply(i);
  };
  const move = (e: React.PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const i = el?.dataset.pc;
    if (i !== undefined && Number(i) !== focus) setFocus(Number(i));
    if (!paint.current || i === undefined) return;
    if (paint.current.to === 0) clearAt(Number(i), paint.current.kind);
    else apply(Number(i));
  };
  useEffect(() => {
    const up = () => { paint.current = null; };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  useEffect(() => {
    if (state !== 'play') return;
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); undo(); }
      else if (e.key === 'x' || e.key === 'X') setTool('x');
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const pal = pz?.p ?? [];
  const lineX = (x: number) => Array.from({ length: h }, (_, y) => y * w + x);
  const lineY = (y: number) => Array.from({ length: w }, (_, x) => y * w + x);
  // finished lines: their clues fade and their empty cells show a faint ✕ (nothing more can go there)
  const doneRows = useMemo(() => Array.from({ length: h }, (_, y) => lineDone(sol, cells, lineY(y))), [sol, cells, w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  const doneCols = useMemo(() => Array.from({ length: w }, (_, x) => lineDone(sol, cells, lineX(x))), [sol, cells, w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = (i: number): Cell => (state === 'won' ? sol[i]! : cells[i]!);
  const counts = useMemo(() => {
    const out: Record<PicrossSize, number> = { s: 0, m: 0, l: 0 };
    for (const p of PUZZLES) out[sizeOf(p)]++;
    return out;
  }, []);
  return (
    <GameFrame id="picross" onClose={onClose} wide>
      {pz && cl ? (
        <div className="pc-wrap">
          <div className="row" style={{ gap: 5, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className={'chip' + (left < 60 && state === 'play' ? ' warn' : '')}>⏱ {mmss(Math.max(0, left))}</span>
            {state === 'play' && (
              <div className="row pc-tools" style={{ gap: 4 }} data-numkeys>
                {pal.map((c, k) => (
                  <button key={k} className={'pc-swatch' + (tool === k + 1 ? ' on' : '')} style={{ background: '#' + c, color: inkOn(c) }} onClick={() => setTool(k + 1)} aria-label={`색 ${k + 1}`} />
                ))}
                <button className={'pc-swatch x' + (tool === 'x' ? ' on' : '')} onClick={() => setTool('x')} aria-label="✕ 표시"><span>✕</span></button>
                {(overflow || zoom > 0) && coarse() && <button className={'pc-swatch pan' + (tool === 'pan' ? ' on' : '')} onClick={() => setTool('pan')} aria-label="판 움직이기">✋</button>}
              </div>
            )}
            <span className="row" style={{ gap: 2 }}>
              {state === 'play' && <button className="btn small" onClick={undo} disabled={!history.current.length} title="되돌리기 (Z)">↶ 되돌리기</button>}
              <button className="btn small" onClick={() => setZoom(z => Math.max(-2, z - 1))} aria-label="축소">−</button>
              <button className="btn small" onClick={() => setZoom(z => Math.min(4, z + 1))} aria-label="확대">＋</button>
            </span>
          </div>
          {state === 'play' && cl && (
            <div className="pc-focus">
              {focus >= 0 ? <>
                <span className="pc-clue"><small>가로 {Math.floor(focus / w) + 1}</small>{cl.rows[Math.floor(focus / w)]!.map((r, k) => <span key={k} style={{ background: '#' + pal[r.c - 1], color: inkOn(pal[r.c - 1]!) }}>{r.n}</span>)}</span>
                <span className="pc-clue"><small>세로 {(focus % w) + 1}</small>{cl.cols[focus % w]!.map((r, k) => <span key={k} style={{ background: '#' + pal[r.c - 1], color: inkOn(pal[r.c - 1]!) }}>{r.n}</span>)}</span>
              </> : <span className="muted">칸을 누르면 그 칸의 가로·세로 단서가 여기에 나와요.</span>}
            </div>
          )}
          <div className={'pc-scroll' + (tool === 'pan' ? ' pan' : '')}>
            <div className={'pc-board' + (state === 'won' ? ' won' : '')} onPointerMove={move} onContextMenu={e => e.preventDefault()}
              style={{ gridTemplateColumns: `${rowClueW}px repeat(${w}, ${cell}px)`, gridTemplateRows: `${colClueH}px repeat(${h}, ${cell}px)`, ['--pc' as string]: `${cell}px`, ['--pck' as string]: `${clue}px` }}>
              <div className={'pc-corner' + (stickRows ? ' pc-stick' : '')} />
              {cl.cols.map((c, x) => (
                <div key={x} className={'pc-clue col-clue' + (focus >= 0 && focus % w === x ? ' hl' : '') + (doneCols[x] ? ' done' : '')}>
                  {c.map((r, k) => <span key={k} style={{ background: '#' + pal[r.c - 1], color: inkOn(pal[r.c - 1]!) }}>{r.n}</span>)}
                </div>
              ))}
              {Array.from({ length: h }, (_, y) => [
                <div key={'r' + y} className={'pc-clue row-clue' + (stickRows ? ' pc-stick' : '') + (focus >= 0 && Math.floor(focus / w) === y ? ' hl' : '') + (doneRows[y] ? ' done' : '')}>
                  {cl.rows[y]!.map((r, k) => <span key={k} style={{ background: '#' + pal[r.c - 1], color: inkOn(pal[r.c - 1]!) }}>{r.n}</span>)}
                </div>,
                ...Array.from({ length: w }, (_, x) => {
                  const i = y * w + x, c = shown(i), auto = state === 'play' && c === 0 && (doneRows[y] || doneCols[x]);
                  const miss = state === 'lost' && sol[i] && c !== sol[i];
                  return (
                    <div key={i} data-pc={i} onPointerDown={e => down(i, e)}
                      style={c > 0 ? { background: '#' + pal[c - 1] } : miss ? { background: '#' + pal[sol[i]! - 1], opacity: 0.35 } : undefined}
                      className={'pc-cell' + (c === X_MARK ? ' xm' : c === X_WRONG ? ' xw' : auto ? ' auto' : '') + (x % 5 === 4 && x < w - 1 ? ' b5' : '') + (y % 5 === 4 && y < h - 1 ? ' b5y' : '') + (flash === i ? ' flash' : '') + (state === 'play' && focus >= 0 && (focus % w === x || Math.floor(focus / w) === y) ? ' hl' : '')} />
                  );
                }),
              ])}
            </div>
          </div>
          {state === 'won' && <img className="pc-reveal" src={monStaticNum(pz.n)} alt="" />}
        </div>
      ) : (
        <div className="col" style={{ gap: 6, alignItems: 'center', padding: 10 }}>
          <span className="muted" style={{ fontSize: 12 }}>포켓몬 아이콘을 그대로 옮긴 컬러 퍼즐이에요. 판 크기를 골라요.</span>
          <div className="col" style={{ gap: 6 }} data-numkeys>
            {(['s', 'm', 'l'] as PicrossSize[]).map(s => (
              <button key={s} className={'btn' + (size === s ? ' primary' : '')} onClick={() => setSize(s)}>
                {PIC_SIZES[s].label} <span className="muted">({s === 's' ? '' : `${PIC_SIZES[s === 'm' ? 's' : 'm'].max + 1}~`}{PIC_SIZES[s].max}칸 · {counts[s]}종 · 기준 {PIC_SIZES[s].par / 60}분에 {parPay(PIC_SIZES[s].par).toLocaleString()} TP · 제한 {PIC_SIZES[s].time / 60}분)</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <b style={{ textAlign: 'center' }}>{msg}</b>
      {state === 'play' && <button className="btn small" onClick={quit}>그만두기</button>}
      {state !== 'play' && (
        <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
          {pz && <button className="btn" onClick={() => { setPz(null); setState('idle'); }}>크기 바꾸기</button>}
          <button className="btn primary" data-numkeys onClick={start}>{pz ? '다음 퍼즐' : '시작'}</button>
        </div>
      )}
    </GameFrame>
  );
}
