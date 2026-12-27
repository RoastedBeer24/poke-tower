// 포케도쿠 (the Game Corner's 퍼즐 게임기): a type sudoku filled with dual-type Pokemon. Rules: game/games/pokedoku.ts.
// Progress (the board's seed, placed Pokemon, notes, time) is kept per device in localStorage, so a board can be left and
// picked up again; a daily board can be finished once (a solved or given-up one stays locked until the next day).
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { TYPES, iconUrl } from '../../../game/dex';
import { startPlay } from '../../../game/games/common';
import { today } from '../../../game/tp';
import {
  DOKU_PAR, clearMarksFor, conflicts, dokuDailySeed, dokuMon, dokuPay, isSolved, makeDoku, nextMark, pairHints, pairTypes, searchMons, typeDone,
  type DokuBoard, type DokuMon, type DokuSize, type Marks,
} from '../../../game/games/pokedoku';
import { howtoOpen } from '../bits';
import { Kbd } from '../Kbd';
import { GameFrame, useSeat, cornerResult, cornerCard, payRound, PRACTICE } from './frame';
import { TypeChip } from './typeChip';
import './pokedoku.css';
import { timePayText } from '../../../game/games/pay';
import { askYes } from '../../ask';

type Status = 'play' | 'won' | 'gave';
interface Save { n: DokuSize; daily: boolean; day: number; seed: number; cells: (string | null)[]; flip: boolean[]; marks: Marks[]; secs: number; status: Status; paid?: number }
const key = (daily: boolean, n: DokuSize) => `pt:pokedoku:${daily ? 'd' : 'f'}${n}`;
function load(daily: boolean, n: DokuSize): Save | null {
  try {
    const s = JSON.parse(localStorage.getItem(key(daily, n)) ?? 'null') as Save | null;
    if (!s || s.n !== n || (daily && s.day !== today())) return null;
    return s;
  } catch { return null; }
}
const store = (s: Save) => { try { localStorage.setItem(key(s.daily, s.n), JSON.stringify(s)); } catch { /* private mode */ } };
const BEST = 'pt:pokedoku:best';
const bestOf = (): Partial<Record<DokuSize, number>> => { try { return JSON.parse(localStorage.getItem(BEST) ?? '{}'); } catch { return {}; } };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const coarse = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
function statusText(s: Save | null): string {
  if (!s) return '미완료';
  return s.status === 'won' ? `완료 ${mmss(s.secs)}` : s.status === 'gave' ? '포기' : `진행중 ${mmss(s.secs)}`;
}
const untilTomorrow = () => { const d = new Date(); const t = new Date(d); t.setHours(24, 0, 0, 0); const m = Math.ceil((+t - +d) / 60000); return `${Math.floor(m / 60)}시간 ${m % 60}분`; };

/** An undo step: one cell set (with the notes it cleared) or the whole board cleared. */
type Step = { k: 'set'; i: number; prev: string | null; next: string | null; cleared: [number, number, number][] } | { k: 'all'; cells: (string | null)[]; marks: Marks[] };

export function PokedokuGame({ onClose }: { onClose: () => void }) {
  const [daily, setDaily] = useState(true);
  const [n, setN] = useState<DokuSize>(3);
  const [save, setSave] = useState<Save | null>(null);
  const [board, setBoard] = useState<DokuBoard | null>(null);
  const [sel, setSel] = useState(-1);
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const [filter, setFilter] = useState(-1); // a board type (index into TYPES) or -1
  const [quick, setQuick] = useState(false);
  const [msg, setMsg] = useState('');
  const [card, setCard] = useState(false);
  const [busy, setBusy] = useState(false);
  const undo = useRef<Step[]>([]), redo = useRef<Step[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const playing = !!board && save?.status === 'play';
  useSeat('pokedoku', playing ? 0 : null);

  // the clock runs while the board is on screen and the page is visible
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible' || howtoOpen()) return;
      setSave(s => { if (!s || s.status !== 'play') return s; const x = { ...s, secs: s.secs + 1 }; store(x); return x; });
    }, 1000);
    return () => clearInterval(t);
  }, [playing]);

  const open = (s: Save) => {
    setBusy(true);
    setTimeout(() => { // let the 「만드는 중」 note show before the board is made
      const b = makeDoku(s.n, s.seed);
      undo.current = []; redo.current = [];
      setBoard(b); setSave(s); setSel(-1); setQ(''); setFilter(-1); setQuick(false); setCard(false); setBusy(false);
      if (s.status === 'play') { updateSlot(x => startPlay(x.meta, 'pokedoku')); sfx('confirm'); setMsg(''); }
      else setMsg(s.status === 'won' ? `완성한 판이에요. (${mmss(s.secs)})` : '정답을 본 판이에요.');
      store(s);
    }, 30);
  };
  const fresh = (dly: boolean, size: DokuSize): Save => {
    const seed = dly ? dokuDailySeed(today(), size) : Math.floor(Math.random() * 2 ** 31);
    const b = makeDoku(size, seed);
    return { n: size, daily: dly, day: today(), seed, cells: b.clue.map((c, i) => (c ? b.answer[i]! : null)), flip: Array(size * size).fill(false), marks: Array.from({ length: size * size }, () => Array(b.types.length).fill(0)), secs: 0, status: 'play' };
  };
  const start = () => {
    const s = load(daily, n);
    if (s) return open(s);
    setBusy(true);
    setTimeout(() => open(fresh(daily, n)), 30);
  };
  const nextBoard = async () => {
    if (!save || save.daily) return;
    if (save.status === 'play' && save.cells.some((c, i) => c && !board!.clue[i]) && !(await askYes('지금 판을 버리고 새 판을 열까요?'))) return;
    setBusy(true);
    setTimeout(() => open(fresh(false, save.n)), 30);
  };
  const quit = () => { if (save) store(save); setBoard(null); setSave(null); setMsg('진행은 저장됐어요. 다시 열면 이어서 해요.'); };
  const back = () => { setBoard(null); setSave(null); setMsg(''); };

  const bad = useMemo(() => (board && save ? conflicts(board, save.cells) : new Set<number>()), [board, save?.cells]); // eslint-disable-line react-hooks/exhaustive-deps
  const hints = useMemo(() => (board ? pairHints(board) : null), [board]);
  const results = useMemo(() => (board && q ? searchMons(board, q) : []), [board, q]);
  const usedIds = useMemo(() => new Set((save?.cells ?? []).filter(Boolean) as string[]), [save?.cells]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (next: Save) => { store(next); setSave(next); };
  const win = (s: Save) => {
    const pay = dokuPay(s.n, s.secs, s.daily);
    const { paid, free } = payRound('pokedoku', pay, true);
    const done: Save = { ...s, status: 'won', paid };
    commit(done);
    let best = false;
    if (!s.daily) {
      const b = bestOf();
      if (!b[s.n] || s.secs < b[s.n]!) { b[s.n] = s.secs; best = true; try { localStorage.setItem(BEST, JSON.stringify(b)); } catch { /* */ } }
    }
    cornerResult(paid, 0, free);
    setSel(-1); setCard(true);
    setMsg(`완성! ${mmss(s.secs)}` + (best ? ' · 최고 기록!' : '') + (free ? PRACTICE : ` · ${paid.toLocaleString()} TP`));
  };
  const setCell = (i: number, id: string | null, record = true) => {
    if (!save || !board || board.clue[i] || save.status !== 'play') return;
    const cells = save.cells.slice(), marks = save.marks.map(m => m.slice()), flip = save.flip.slice();
    const prev = cells[i]!;
    const cleared = id ? clearMarksFor(board, cells, marks, i, id) : [];
    cells[i] = id; flip[i] = false;
    if (record) { undo.current.push({ k: 'set', i, prev, next: id, cleared }); redo.current = []; }
    const next = { ...save, cells, marks, flip };
    if (id) cornerCard();
    if (isSolved(board, cells)) return win(next);
    commit(next);
  };
  const place = (m: DokuMon) => {
    if (usedIds.has(m.id) && save!.cells[sel] !== m.id) return;
    setCell(sel, m.id); setQ(''); setHi(0);
  };
  const doUndo = () => {
    const st = undo.current.pop();
    if (!st || !save || save.status !== 'play') return;
    const cells = save.cells.slice(), marks = save.marks.map(m => m.slice());
    if (st.k === 'set') { cells[st.i] = st.prev; for (const [c, k, v] of st.cleared) marks[c]![k] = v; }
    else { st.cells.forEach((c, i) => (cells[i] = c)); st.marks.forEach((m, i) => (marks[i] = m.slice())); }
    redo.current.push(st); sfx('select');
    commit({ ...save, cells, marks });
  };
  const doRedo = () => {
    const st = redo.current.pop();
    if (!st || !save || !board || save.status !== 'play') return;
    const cells = save.cells.slice(), marks = save.marks.map(m => m.slice());
    if (st.k === 'set') { st.cleared = st.next ? clearMarksFor(board, cells, marks, st.i, st.next) : []; cells[st.i] = st.next; }
    else { cells.forEach((_, i) => { if (!board.clue[i]) cells[i] = null; }); marks.forEach(m => m.fill(0)); }
    undo.current.push(st); sfx('select');
    const next = { ...save, cells, marks };
    if (isSolved(board, cells)) return win(next);
    commit(next);
  };
  const clearAll = async () => {
    if (!save || !board || save.status !== 'play') return;
    if (!(await askYes('판 비우기: 시작 단서만 남기고 놓은 포켓몬과 메모를 모두 지울까요? (되돌리기로 되살릴 수 있어요)'))) return;
    undo.current.push({ k: 'all', cells: save.cells.slice(), marks: save.marks.map(m => m.slice()) }); redo.current = [];
    commit({ ...save, cells: save.cells.map((c, i) => (board.clue[i] ? c : null)), marks: save.marks.map(m => m.map(() => 0)) });
  };
  const giveUp = async () => {
    if (!save || !board || save.status !== 'play') return;
    if (!(await askYes('정답을 볼까요? 판이 끝나고 「포기」로 남아요(TP 없음).'))) return;
    commit({ ...save, cells: board.answer.slice(), status: 'gave', secs: save.secs });
    setSel(-1); cornerResult(0); setMsg('정답을 봤어요. 포기로 남아요.');
  };
  const mark = (i: number, k: number) => {
    if (!save || save.status !== 'play') return;
    const marks = save.marks.map(m => m.slice());
    marks[i]![k] = nextMark(marks[i]![k]!);
    commit({ ...save, marks });
  };
  const flipAt = (i: number) => {
    if (!save || !board || board.clue[i] || save.status !== 'play' || !save.cells[i]) return;
    const flip = save.flip.slice(); flip[i] = !flip[i]; commit({ ...save, flip });
  };
  const clickCell = (i: number) => {
    if (!board || !save) return;
    if (save.status !== 'play') return;
    if (quick && !save.cells[i] && !board.clue[i]) {
      const t = filter >= 0 ? filter : board.types[0]!;
      if (filter < 0) setFilter(t);
      mark(i, board.types.indexOf(t));
      return;
    }
    setSel(i); setQ(''); setHi(0);
    if (!coarse() && !board.clue[i]) setTimeout(() => inputRef.current?.focus(), 0);
  };

  // keys: arrows move the chosen cell, Z / Y undo and redo, Delete empties the cell
  useEffect(() => {
    if (!playing || !board) return;
    const k = (e: KeyboardEvent) => {
      if (e.repeat && !e.key.startsWith('Arrow')) return;
      const inInput = e.target instanceof HTMLInputElement;
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); doRedo(); return; }
      if (inInput) return;
      const nn = board.n;
      const mv: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -nn, ArrowDown: nn };
      if (mv[e.key] !== undefined) {
        e.preventDefault();
        const cur = sel < 0 ? 0 : sel, d = mv[e.key]!;
        const nx = Math.abs(d) === 1 && Math.floor((cur + d) / nn) !== Math.floor(cur / nn) ? cur : cur + d;
        if (nx >= 0 && nx < nn * nn) { setSel(nx); setQ(''); }
      } else if (e.key === 'z' || e.key === 'Z') doUndo();
      else if (e.key === 'y' || e.key === 'Y') doRedo();
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel >= 0) setCell(sel, null);
      else if (e.key === 'Enter' && sel >= 0 && !board.clue[sel]) inputRef.current?.focus();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  // ---------- the menu ----------
  if (!board || !save) {
    const best = bestOf();
    const allDone = ([3, 6, 9] as DokuSize[]).every(s => { const x = load(true, s); return x && x.status !== 'play'; });
    return (
      <GameFrame id="pokedoku" onClose={onClose}>
        <div className="pd-menu">
          <span className="muted" style={{ fontSize: 12 }}>이중 타입 포켓몬으로 칸을 채워 가로줄 · 세로줄(6×6 · 9×9는 박스까지)에 타입이 겹치지 않게 만들어요.</span>
          <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
            <button className={'btn' + (daily ? ' primary' : '')} onClick={() => setDaily(true)}>데일리</button>
            <button className={'btn' + (!daily ? ' primary' : '')} onClick={() => setDaily(false)}>자유</button>
          </div>
          <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }} data-numkeys>
            {([3, 6, 9] as DokuSize[]).map(s => {
              const x = load(daily, s);
              return (
                <button key={s} className={'btn pd-size' + (n === s ? ' primary' : '')} onClick={() => setN(s)}>
                  <b>{s}×{s}</b>
                  <small>{daily || x ? statusText(x) : `최고 ${best[s] ? mmss(best[s]!) : '-'}`}</small>
                </button>
              );
            })}
          </div>
          <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>
            {daily ? (allDone ? `오늘 데일리 모두 완료! 다음 문제까지 ${untilTomorrow()}` : '데일리는 크기마다 하루 한 판, 같은 날이면 누구나 같은 판이에요.')
              : `최고 기록: ${([3, 6, 9] as DokuSize[]).map(s => `${s}×${s} ${best[s] ? mmss(best[s]!) : '-'}`).join(' · ')}`}
          </span>
          <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>
            {timePayText(DOKU_PAR[n], daily ? 1.25 : 1)}
          </span>
          {msg && <b style={{ textAlign: 'center' }}>{msg}</b>}
          <button className="btn primary" data-numkeys disabled={busy} onClick={start}>
            {busy ? '판을 만드는 중…' : (() => { const x = load(daily, n); return !x ? '시작' : x.status === 'play' ? '이어하기' : '판 보기'; })()}
          </button>
        </div>
      </GameFrame>
    );
  }

  // ---------- the board ----------
  const nn = board.n;
  const cellPx = Math.max(coarse() ? 34 : 30, Math.min(nn === 3 ? 76 : nn === 6 ? 58 : 48, Math.floor(((typeof innerWidth === 'number' ? innerWidth : 800) - 48) / nn)));
  const boxH = nn === 6 ? 2 : 3, boxW = 3;
  const done = save.status !== 'play';
  const selMon = sel >= 0 && save.cells[sel] ? dokuMon(save.cells[sel]!) : undefined;
  const typesOf = (i: number): number[] => {
    const m = save.cells[i] ? dokuMon(save.cells[i]!) : undefined;
    if (!m) return [];
    return save.flip[i] ? [m.types[1], m.types[0]] : [...m.types];
  };
  const shownMarks = (i: number) => {
    const ms = save.marks[i]!.map((v, k) => [board.types[k]!, v] as const).filter(([, v]) => v);
    ms.sort((a, b) => b[1] - a[1]);
    if (ms.length <= 6) return { list: ms, more: 0 };
    const keep = ms.slice(0, 5);
    const f = ms.find(([t]) => t === filter);
    if (f && !keep.includes(f)) keep[4] = f;
    return { list: keep, more: ms.length - 5 };
  };
  return (
    <GameFrame id="pokedoku" onClose={onClose} wide>
      <div className="pd-top">
        <span className={'chip' + (save.status === 'won' ? ' pd-wonchip' : '')}>⏱ {save.status === 'gave' ? '99:99' : mmss(save.secs)}</span>
        <span className="chip">{save.daily ? '데일리' : '자유'} {nn}×{nn}</span>
        {!done && <>
          <button className="btn small" onClick={doUndo} disabled={!undo.current.length} title="되돌리기 (Z)">↶ 되돌리기</button>
          <button className="btn small" onClick={doRedo} disabled={!redo.current.length} title="다시 실행 (Y)">↷ 다시 실행</button>
          <button className="btn small" onClick={clearAll}>비우기</button>
          <button className="btn small" onClick={giveUp}>정답 보기</button>
        </>}
        {!save.daily && <button className="btn small" onClick={nextBoard}>다음 문제</button>}
      </div>
      <div className="pd-filter">
        <span className="muted">타입 필터</span>
        {board.types.map(t => (
          <button key={t} className={'pd-fbtn' + (filter === t ? ' on' : '')} onClick={() => setFilter(f => (f === t ? -1 : t))} title={typeDone(board, save.cells, t) ? '모든 줄에 한 번씩 놓였어요' : undefined}>
            <TypeChip type={TYPES[t]!} />{typeDone(board, save.cells, t) && <i className="pd-done">✓</i>}
          </button>
        ))}
        <button className="btn small" onClick={() => setFilter(-1)} disabled={filter < 0}>초기화</button>
        {!done && <label className="pd-quick"><input type="checkbox" checked={quick} onChange={e => { setQuick(e.target.checked); if (e.target.checked && filter < 0) setFilter(board.types[0]!); }} /> 빠른 메모</label>}
      </div>
      <div className="pd-main">
        <div className="pd-board" style={{ gridTemplateColumns: `repeat(${nn}, ${cellPx}px)`, gridTemplateRows: `repeat(${nn}, ${cellPx}px)`, ['--pd' as string]: `${cellPx}px` }}>
          {save.cells.map((id, i) => {
            const r = Math.floor(i / nn), c = i % nn;
            const ts = typesOf(i);
            const dim = filter >= 0 && (id ? !ts.includes(filter) : !save.marks[i]![board.types.indexOf(filter)]);
            const sm = !id ? shownMarks(i) : null;
            return (
              <div key={i} className={'pd-cell' + (board.clue[i] ? ' clue' : '') + (bad.has(i) ? ' bad' : '') + (sel === i ? ' sel' : '') + (dim ? ' dim' : '')
                + (nn > 3 && c % boxW === boxW - 1 && c < nn - 1 ? ' bR' : '') + (nn > 3 && r % boxH === boxH - 1 && r < nn - 1 ? ' bB' : '')}
                onClick={() => clickCell(i)}>
                {id ? <>
                  <img src={iconUrl(id)} alt={dokuMon(id)?.name ?? ''} className="px" draggable={false} />
                  <span className="pd-ct">{ts.map(t => <TypeChip key={t} type={TYPES[t]!} short />)}</span>
                </> : sm && (
                  <span className="pd-marks">
                    {sm.list.map(([t, v]) => <TypeChip key={t} type={TYPES[t]!} short className={(v === 2 ? 'pd-conf' : 'pd-cand') + (filter >= 0 && t !== filter ? ' pd-mdim' : '')} />)}
                    {sm.more > 0 && <i className="pd-more">+{sm.more}</i>}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {sel >= 0 && !done && (
          <div className="pd-panel">
            <div className="spread">
              <b>{board.clue[sel] ? '시작 단서' : save.cells[sel] ? '포켓몬 수정' : '포켓몬 입력'}</b>
              <button className="btn small" data-esc onClick={() => setSel(-1)}>×</button>
            </div>
            {board.clue[sel] ? (
              <div className="pd-clueinfo">
                <img src={iconUrl(save.cells[sel]!)} alt="" className="px" />
                <span>{selMon?.name}</span>
                <span className="row" style={{ gap: 3 }}>{typesOf(sel).map(t => <TypeChip key={t} type={TYPES[t]!} />)}</span>
                <span className="muted" style={{ fontSize: 11 }}>시작 단서는 바꿀 수 없어요.</span>
              </div>
            ) : <>
              {selMon && (
                <div className="pd-clueinfo">
                  <img src={iconUrl(selMon.id)} alt="" className="px" />
                  <span>{selMon.name}</span>
                  <span className="row" style={{ gap: 3 }}>{typesOf(sel).map(t => <TypeChip key={t} type={TYPES[t]!} onClick={() => flipAt(sel)} title="눌러서 좌우 바꾸기" />)}</span>
                </div>
              )}
              <input ref={inputRef} className="pd-input" value={q} placeholder="이름 일부 또는 초성 (예: ㄹㅇㅊ)" autoComplete="off"
                onChange={e => { setQ(e.target.value); setHi(0); }}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(results.length - 1, h + 1)); }
                  else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
                  else if (e.key === 'Enter') { e.preventDefault(); const m = results[hi]; if (m) place(m); }
                  else if (e.key === 'Backspace' && !q && save.cells[sel]) setCell(sel, null);
                }} />
              <div className="pd-results">
                {!q && <span className="muted" style={{ fontSize: 11 }}>이름을 입력하면 후보가 나와요(한국어 · 영어 · 초성).</span>}
                {q && !results.length && <span className="muted" style={{ fontSize: 11 }}>이 판의 타입으로 맞는 포켓몬이 없어요.</span>}
                {results.map((m, k) => {
                  const taken = usedIds.has(m.id) && save.cells[sel] !== m.id;
                  return (
                    <button key={m.id} className={'pd-res' + (k === hi ? ' hi' : '')} disabled={taken} onClick={() => place(m)} onMouseEnter={() => setHi(k)}>
                      <img src={iconUrl(m.id)} alt="" className="px" />
                      <span className="pd-rname">{m.name}</span>
                      <span className="row" style={{ gap: 2 }}>{m.types.map(t => <TypeChip key={t} type={TYPES[t]!} short />)}</span>
                      {taken && <small className="muted">배치됨</small>}
                    </button>
                  );
                })}
              </div>
              <div className="pd-pencil">
                <span className="muted">연필 메모</span>
                {board.types.map((t, k) => {
                  const v = save.marks[sel]![k]!;
                  return <button key={t} className={'pd-pbtn v' + v} onClick={() => mark(sel, k)} title={v === 0 ? '없음' : v === 1 ? '후보' : '확정'}><TypeChip type={TYPES[t]!} short /></button>;
                })}
              </div>
              {save.cells[sel] && <button className="btn small" onClick={() => setCell(sel, null)}>이 칸 비우기</button>}
              <span className="muted pd-keys"><Kbd k="↑↓" /> 고르기 <Kbd k="Enter" /> 놓기 <Kbd k="Esc" /> 닫기</span>
            </>}
          </div>
        )}
      </div>
      {card && save.status === 'won' && (
        <div className="pd-card" onClick={() => setCard(false)}>
          <b className="pd-cardtitle">완성!</b>
          <span>{mmss(save.secs)}{save.paid ? ` · ${save.paid.toLocaleString()} TP` : ''}</span>
          <div className="pd-picks">
            {save.cells.map((id, i) => (!board.clue[i] && id ? <span key={i} className="pd-pick"><img src={iconUrl(id)} alt="" className="px" />{dokuMon(id)?.name}</span> : null))}
          </div>
          {save.daily && <span className="muted" style={{ fontSize: 11 }}>다음 문제까지 {untilTomorrow()}</span>}
          <button className="btn small" onClick={() => setCard(false)}>확인</button>
        </div>
      )}
      {!done && hints && (
        <details className="pd-hints" open>
          <summary>타입 조합 힌트</summary>
          <div><b>존재하지 않는 타입 조합</b> {hints.none.length ? hints.none.map(c => <span key={c} className="pd-pair">{pairTypes(c).map(t => <TypeChip key={t} type={TYPES[t]!} />)}</span>) : <span className="muted">없음</span>}</div>
          <div><b>포켓몬이 한 마리뿐인 타입 조합</b> {hints.one.length ? hints.one.map(([c, ms]) => <span key={c} className="pd-pair">{pairTypes(c).map(t => <TypeChip key={t} type={TYPES[t]!} />)}<small>{ms[0]!.name}</small></span>) : <span className="muted">없음</span>}</div>
          {nn > 3 && <div><b>포켓몬이 두 마리뿐인 타입 조합</b> {hints.two.length ? hints.two.map(([c, ms]) => <span key={c} className="pd-pair">{pairTypes(c).map(t => <TypeChip key={t} type={TYPES[t]!} />)}<small>{ms.map(m => m.name).join(', ')}</small></span>) : <span className="muted">없음</span>}</div>}
        </details>
      )}
      {msg && <b style={{ textAlign: 'center' }}>{msg}</b>}
      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        {playing ? <button className="btn small" onClick={quit}>그만두기</button> : <button className="btn" onClick={back}>돌아가기</button>}
      </div>
      {playing && <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>「그만두기」를 해도 놓은 포켓몬 · 메모 · 시간은 저장돼요.</span>}
    </GameFrame>
  );
}
