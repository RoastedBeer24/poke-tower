// 포켓몬 피크로스 (Smart Rotom 게임 app). Rules: game/games/picross.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpeciesNum } from '../../../game/dex';
import { blockedWhy, payOut, startPlay } from '../../../game/games/common';
import { clues, isDone, lineDone, pickPuzzle, picrossPay, PIC_SIZES, solutionOf, type Cell, type PicrossSize, type Puzzle } from '../../../game/games/picross';
import { monIcon7, monStaticNum } from '../../assets';
import { GameFrame, useMeta, useSeat, cornerResult, cornerCard } from './frame';

const recent: number[] = [];
/** '피카츄였어요' / '이상해씨였어요' / '리자몽이었어요' */
const ieyoPast = (w: string) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '이었어요' : '였어요'); };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function PicrossGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [size, setSize] = useState<PicrossSize>(10);
  const [pz, setPz] = useState<Puzzle | null>(null);
  const [cells, setCells] = useState<Cell[]>([]);
  const [left, setLeft] = useState(0);
  const [state, setState] = useState<'idle' | 'play' | 'won' | 'lost'>('idle');
  const [tool, setTool] = useState<1 | 2>(1);
  const [msg, setMsg] = useState('숫자는 그 줄에 이어서 칠할 칸의 길이예요. 모두 칠하면 숨은 포켓몬이 나타나요.');
  const [paid, setPaid] = useState(0);
  const sol = useMemo(() => (pz ? solutionOf(pz) : []), [pz]);
  const n = pz?.s ?? size;
  const cl = useMemo(() => (pz ? clues(sol, pz.s) : null), [pz, sol]);
  // nothing is staked: leaving mid-puzzle pays nothing (그만두기), and the window keeps no 닫기 while one is open
  useSeat('picross', state === 'play' ? 0 : null);

  useEffect(() => {
    if (state !== 'play') return;
    const t = setInterval(() => setLeft(l => l - 1), 1000);
    return () => clearInterval(t);
  }, [state]);
  useEffect(() => {
    if (state === 'play' && left <= 0) { setState('lost'); cornerResult(0); setMsg('시간이 다 됐어요…'); }
  }, [left, state]);

  const start = () => {
    const why = blockedWhy(meta, 'picross');
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'picross'));
    const p = pickPuzzle(size, recent);
    recent.push(p.n); if (recent.length > 30) recent.shift();
    setPz(p); setCells(Array(p.s * p.s).fill(0)); setLeft(PIC_SIZES[size].time); setState('play'); setPaid(0);
    setMsg('어떤 포켓몬일까?'); sfx('confirm');
  };
  const quit = () => { setState('lost'); setMsg('그만뒀어요.'); };

  // painting: a press picks what to do (fill / X / clear) from the first cell; dragging repeats it along the line
  const paint = useRef<{ to: Cell; kind: Cell } | null>(null);
  const cellsRef = useRef(cells); cellsRef.current = cells;
  const leftRef = useRef(left); leftRef.current = left;
  const apply = (i: number) => {
    const p = paint.current;
    if (!p || state !== 'play') return;
    const cur = cellsRef.current;
    const c = cur[i]!;
    if (c !== 0) return; // only empty cells are painted over
    const next = cur.slice();
    if (p.to === 1 && !sol[i]) {
      next[i] = 3; // Picross DS assist: a wrong fill turns into an X and costs time
      const pen = PIC_SIZES[pz!.s as PicrossSize].penalty;
      setLeft(l => l - pen); sfx('error'); setMsg(`틀렸어요! −${pen}초`);
      paint.current = null;
    } else {
      next[i] = p.to;
      cornerCard();
    }
    cellsRef.current = next;
    setCells(next);
    if (p.to === 1 && isDone(sol, next)) {
      const pay = picrossPay(pz!.s as PicrossSize, leftRef.current);
      let got = 0;
      updateSlot(s => { got = payOut(s.meta, 'picross', pay); });
      setPaid(got); setState('won'); cornerResult(got);
      setMsg(`완성! ${ieyoPast(koSpeciesNum(pz!.n))}. ${got.toLocaleString()} TP`);
      paint.current = null;
    }
  };
  const clearAt = (k: number, kind: Cell) => {
    const cur = cellsRef.current;
    if (cur[k] !== kind) return;
    const next = cur.slice(); next[k] = 0; cellsRef.current = next; setCells(next);
  };
  const down = (i: number, e: React.PointerEvent) => {
    if (state !== 'play') return;
    e.preventDefault();
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId); // let the drag reach other cells on touch
    const c = cells[i]!;
    const want: Cell = e.button === 2 ? 2 : tool;
    if (c === 3) return;
    if (c === want) { paint.current = { to: 0, kind: want }; clearAt(i, want); return; }
    if (c !== 0) return;
    paint.current = { to: want, kind: want };
    apply(i);
  };
  const move = (e: React.PointerEvent) => {
    if (!paint.current) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const i = el?.dataset.pc;
    if (i === undefined) return;
    if (paint.current.to === 0) clearAt(Number(i), paint.current.kind);
    else apply(Number(i));
  };
  useEffect(() => {
    const up = () => { paint.current = null; };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  const cellPx = n === 15 ? 'var(--pc-s15)' : 'var(--pc-s10)';
  return (
    <GameFrame id="picross" onClose={onClose}>
      {pz && cl ? (
        <div className="pc-wrap" style={{ ['--pc' as string]: cellPx }}>
          <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            <span className={'chip' + (left < 30 && state === 'play' ? ' warn' : '')}>⏱ {mmss(Math.max(0, left))}</span>
            {state === 'play' && <>
              <button className={'btn small' + (tool === 1 ? ' primary' : '')} onClick={() => setTool(1)}>■ 칠하기</button>
              <button className={'btn small' + (tool === 2 ? ' primary' : '')} onClick={() => setTool(2)}>✕ 표시</button>
            </>}
          </div>
          <div className="pc-board" style={{ gridTemplateColumns: `auto repeat(${n}, var(--pc))` }} onPointerMove={move} onContextMenu={e => e.preventDefault()}>
            <div className="pc-corner">
              {state === 'won' && <img src={monIcon7(pz.n)} alt="" style={{ imageRendering: 'pixelated', width: '100%' }} />}
            </div>
            {cl.cols.map((c, x) => (
              <div key={x} className={'pc-clue col-clue' + (lineDone(sol, cells, Array.from({ length: n }, (_, y) => y * n + x)) ? ' done' : '') + (x % 5 === 4 && x < n - 1 ? ' b5' : '')}>
                {c.map((v, k) => <span key={k}>{v}</span>)}
              </div>
            ))}
            {Array.from({ length: n }, (_, y) => [
              <div key={'r' + y} className={'pc-clue row-clue' + (lineDone(sol, cells, Array.from({ length: n }, (_, x) => y * n + x)) ? ' done' : '') + (y % 5 === 4 && y < n - 1 ? ' b5y' : '')}>
                {cl.rows[y]!.map((v, k) => <span key={k}>{v}</span>)}
              </div>,
              ...Array.from({ length: n }, (_, x) => {
                const i = y * n + x, c = state === 'won' ? (sol[i] ? 1 : 0) : cells[i]!;
                return (
                  <div key={i} data-pc={i} onPointerDown={e => down(i, e)}
                    className={'pc-cell c' + c + (x % 5 === 4 && x < n - 1 ? ' b5' : '') + (y % 5 === 4 && y < n - 1 ? ' b5y' : '') + (state === 'lost' && sol[i] && c !== 1 ? ' miss' : '')} />
                );
              }),
            ])}
          </div>
          {state === 'won' && <img className="pc-reveal" src={monStaticNum(pz.n)} alt="" />}
        </div>
      ) : (
        <div className="col" style={{ gap: 6, alignItems: 'center', padding: 10 }}>
          <span className="muted" style={{ fontSize: 12 }}>판 크기</span>
          <div className="row" style={{ gap: 6 }} data-numkeys>
            {([10, 15] as PicrossSize[]).map(s => (
              <button key={s} className={'btn' + (size === s ? ' primary' : '')} onClick={() => setSize(s)}>{PIC_SIZES[s].label} <span className="muted">(최대 {PIC_SIZES[s].pay} TP · {PIC_SIZES[s].time / 60}분)</span></button>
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
      {state === 'won' && paid === 0 && <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>오늘 이 게임으로 벌 수 있는 TP는 다 벌었어요.</span>}
    </GameFrame>
  );
}
