// 포케핍스 (the Game Corner's 퍼즐 게임기): dominoes of two Pokemon placed on a board of coloured regions with conditions.
// Rules: game/games/pokepips.ts. Progress (seed, placements, time) is kept per device in localStorage; a daily board can be
// finished once (solved or given up, it stays locked until the next day).
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { iconUrl, koSpecies } from '../../../game/dex';
import { startPlay } from '../../../game/games/common';
import { today } from '../../../game/tp';
import {
  PIPS_LEVELS, ROT_STEP, answerPlaced, condBadge, condItem, condText, coverOf, makePips, pipsDailySeed, pipsPay, pipsSolved, placeProblem, regionStates,
  type PipsCond, type PipsLevel, type PipsPuzzle, type Placed, type RegionState,
} from '../../../game/games/pokepips';
import { howtoOpen, ItemIcon } from '../bits';
import { Kbd } from '../Kbd';
import { GameFrame, useSeat, cornerResult, cornerCard, payRound, PRACTICE } from './frame';
import { TypeChip } from './typeChip';
import './pokepips.css';
import { timePayText } from '../../../game/games/pay';
import { askYes } from '../../ask';

type Status = 'play' | 'won' | 'gave';
interface Save { level: PipsLevel; daily: boolean; day: number; seed: number; placed: Placed[]; secs: number; status: Status; paid?: number }
const key = (daily: boolean, l: PipsLevel) => `pt:pokepips:${daily ? 'd' : 'f'}${l}`;
function load(daily: boolean, l: PipsLevel): Save | null {
  try {
    const s = JSON.parse(localStorage.getItem(key(daily, l)) ?? 'null') as Save | null;
    if (!s || s.level !== l || (daily && s.day !== today())) return null;
    return s;
  } catch { return null; }
}
const store = (s: Save) => { try { localStorage.setItem(key(s.daily, s.level), JSON.stringify(s)); } catch { /* private mode */ } };
const BEST = 'pt:pokepips:best';
const bestOf = (): Partial<Record<PipsLevel, number>> => { try { return JSON.parse(localStorage.getItem(BEST) ?? '{}'); } catch { return {}; } };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const statusText = (s: Save | null) => (!s ? '미완료' : s.status === 'won' ? `완료 ${mmss(s.secs)}` : s.status === 'gave' ? '포기' : `진행중 ${mmss(s.secs)}`);
const untilTomorrow = () => { const d = new Date(); const t = new Date(d); t.setHours(24, 0, 0, 0); const m = Math.ceil((+t - +d) / 60000); return `${Math.floor(m / 60)}시간 ${m % 60}분`; };
const LEVELS: PipsLevel[] = ['normal', 'hard'];
const FILLS = ['#f6c4be', '#c3dcf7', '#d2ecbd', '#f7e3a6', '#dfcaf2', '#bfebe4', '#fbd0a8', '#ddd3c0'];
const LINES = ['#c0473b', '#3a74b8', '#4f9a2a', '#b08a10', '#8250b8', '#22968a', '#cc6c1c', '#7d6c4a'];

/** The badge of a region's condition. */
function Badge({ c, state, onTip }: { c: PipsCond; state: RegionState; onTip: (t: string) => void }) {
  const it = condItem(c);
  const text = condText(c);
  return (
    <span className={'pp-badge ' + state} title={text} aria-label={text} onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); onTip(text); }}>
      {(c.k === 'type' || c.k === 'x4' || c.k === 'x14') && <TypeChip type={c.t} short />}
      {c.k === 'x4' && <b>×4</b>}
      {c.k === 'x14' && <b>×¼</b>}
      {it && <ItemIcon id={it} size={20} />}
      {c.k === 'evio' && <b>{c.yes ? '○' : '×'}</b>}
      {(c.k === 'gen' || c.k === 'baby' || c.k === 'sameType' || c.k === 'sameGen' || c.k === 'diffType' || c.k === 'diffGen') && <b>{condBadge(c)}</b>}
    </span>
  );
}

/** A domino: two Pokemon pictures in a row or a column (rot 0-3). */
function Domino({ p, d, rot, cell, className, style, onDown }: { p: PipsPuzzle; d: number; rot: number; cell: number; className?: string; style?: React.CSSProperties; onDown?: (e: React.PointerEvent, half: 0 | 1) => void }) {
  const [a, b] = p.dominoes[d]!;
  const vertical = rot % 2 === 1, flipped = rot >= 2;
  const half = (id: string, h: 0 | 1) => (
    <span className="pp-half" style={{ width: cell, height: cell }} onPointerDown={onDown ? e => onDown(e, h) : undefined}>
      <img src={iconUrl(id)} alt={koSpecies(id)} className="px" draggable={false} />
    </span>
  );
  const halves = [half(a, 0), half(b, 1)];
  if (flipped) halves.reverse();
  return <span className={'pp-dom' + (vertical ? ' v' : '') + (className ? ' ' + className : '')} style={style}>{halves[0]}{halves[1]}</span>;
}

interface Drag { d: number; half: 0 | 1; x0: number; y0: number; x: number; y: number; moved: boolean; from: 'tray' | 'board' }

export function PokepipsGame({ onClose }: { onClose: () => void }) {
  const [daily, setDaily] = useState(true);
  const [level, setLevel] = useState<PipsLevel>('normal');
  const [save, setSave] = useState<Save | null>(null);
  const [pz, setPz] = useState<PipsPuzzle | null>(null);
  const [sel, setSel] = useState(-1);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [msg, setMsg] = useState('');
  const [tip, setTip] = useState('');
  const [card, setCard] = useState(false);
  const [busy, setBusy] = useState(false);
  const dragRef = useRef<Drag | null>(null); dragRef.current = drag;
  const playing = !!pz && save?.status === 'play';
  useSeat('pokepips', playing ? 0 : null);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible' || howtoOpen()) return;
      setSave(s => { if (!s || s.status !== 'play') return s; const x = { ...s, secs: s.secs + 1 }; store(x); return x; });
    }, 1000);
    return () => clearInterval(t);
  }, [playing]);

  const open = (s: Save | null, dly: boolean, l: PipsLevel) => {
    setBusy(true);
    setTimeout(() => { // the 「만드는 중」 note shows first: a hard board can take a moment
      const seed = s?.seed ?? (dly ? pipsDailySeed(today(), l) : Math.floor(Math.random() * 2 ** 31));
      const p = makePips(l, seed);
      const sv: Save = s ?? { level: l, daily: dly, day: today(), seed, placed: p.dominoes.map(() => ({ at: null, rot: 0 })), secs: 0, status: 'play' };
      setPz(p); setSave(sv); store(sv); setSel(-1); setCard(false); setBusy(false); setTip('');
      if (sv.status === 'play') { updateSlot(x => startPlay(x.meta, 'pokepips')); sfx('confirm'); setMsg(''); }
      else setMsg(sv.status === 'won' ? `완성한 판이에요. (${mmss(sv.secs)})` : '정답을 본 판이에요.');
    }, 30);
  };
  const start = () => open(load(daily, level), daily, level);
  const nextBoard = async () => {
    if (!save || save.daily) return;
    if (save.status === 'play' && save.placed.some(p => p.at !== null) && !(await askYes('지금 판을 버리고 새 판을 받을까요?'))) return;
    open(null, false, save.level);
  };
  const quit = () => { if (save) store(save); setPz(null); setSave(null); setMsg('진행은 저장됐어요. 다시 열면 이어서 해요.'); };
  const back = () => { setPz(null); setSave(null); setMsg(''); };

  const states = useMemo(() => (pz && save ? regionStates(pz, save.placed) : []), [pz, save?.placed]); // eslint-disable-line react-hooks/exhaustive-deps
  const colours = useMemo(() => {
    if (!pz) return [];
    // neighbouring regions get different colours
    const out: number[] = [];
    const nbr = pz.conds.map(() => new Set<number>());
    pz.cells.forEach((g, i) => {
      for (const ng of [g + 1, g + pz.w]) {
        if (ng === g + 1 && g % pz.w === pz.w - 1) continue;
        const j = pz.cells.indexOf(ng);
        if (j >= 0 && pz.region[j] !== pz.region[i]) { nbr[pz.region[i]!]!.add(pz.region[j]!); nbr[pz.region[j]!]!.add(pz.region[i]!); }
      }
    });
    pz.conds.forEach((_, r) => { let c = r % FILLS.length; for (let k = 0; k < FILLS.length; k++) { const t = (r + k) % FILLS.length; if (![...nbr[r]!].some(o => o < r && out[o] === t)) { c = t; break; } } out[r] = c; });
    return out;
  }, [pz]);

  const commit = (s: Save) => { store(s); setSave(s); };
  const afterMove = (s: Save) => {
    if (!pz) return;
    if (pipsSolved(pz, s.placed)) {
      const pay = pipsPay(s.level, s.secs, s.daily);
      const { paid, free } = payRound('pokepips', pay, true);
      commit({ ...s, status: 'won', paid });
      let best = false;
      if (!s.daily) {
        const b = bestOf();
        if (!b[s.level] || s.secs < b[s.level]!) { b[s.level] = s.secs; best = true; try { localStorage.setItem(BEST, JSON.stringify(b)); } catch { /* */ } }
      }
      cornerResult(paid, 0, free); setSel(-1); setCard(true);
      setMsg(`완성! ${mmss(s.secs)}` + (best ? ' · 최고 기록!' : '') + (free ? PRACTICE : ` · ${paid.toLocaleString()} TP`));
      return;
    }
    commit(s);
  };
  const setPlaced = (d: number, pl: Placed) => {
    if (!save) return;
    const placed = save.placed.slice(); placed[d] = pl;
    afterMove({ ...save, placed });
  };
  const flash = (t: string) => { setMsg(t); sfx('error'); setTimeout(() => setMsg(m => (m === t ? '' : m)), 1500); };
  const rotate = (d: number) => {
    if (!save || !pz) return;
    const pl = save.placed[d]!, rot = (pl.rot + 1) % 4;
    if (pl.at === null) return setPlaced(d, { at: null, rot });
    // on the board: turn around the first Pokemon, else around the second
    if (!placeProblem(pz, save.placed, d, pl.at, rot)) return setPlaced(d, { at: pl.at, rot });
    const other = coverOf(pz, pl.at, pl.rot)![1];
    const [dx, dy] = ROT_STEP[rot]!;
    const at = other - dx - dy * pz.w;
    const ok = Math.abs((at % pz.w) - (other % pz.w)) <= 1 && at >= 0 && !placeProblem(pz, save.placed, d, at, rot);
    if (ok) return setPlaced(d, { at, rot });
    flash(placeProblem(pz, save.placed, d, pl.at, rot) === 'overlap' ? '다른 도미노와 겹칩니다' : '보드 밖입니다');
  };

  // dragging: the pointer is followed on the window; the cell under it decides where the grabbed half goes
  const targetOf = (dr: Drag): { at: number; g: number; cover: [number, number] | null; problem: '' | 'out' | 'overlap' } | null => {
    if (!pz || !save) return null;
    const el = document.elementFromPoint(dr.x, dr.y) as HTMLElement | null;
    const g = el?.closest<HTMLElement>('[data-ppc]')?.dataset.ppc;
    if (g === undefined) return null;
    const rot = save.placed[dr.d]!.rot;
    const [dx, dy] = ROT_STEP[rot]!;
    const at = dr.half === 0 ? Number(g) : Number(g) - dx - dy * pz.w;
    const okRow = dr.half === 0 || Math.floor(at / pz.w) === Math.floor(Number(g) / pz.w) - dy;
    const cover = okRow && at >= 0 ? coverOf(pz, at, rot) : null;
    return { at, g: Number(g), cover, problem: cover ? placeProblem(pz, save.placed, dr.d, at, rot) : 'out' };
  };
  const down = (e: React.PointerEvent, d: number, half: 0 | 1, from: 'tray' | 'board') => {
    if (!playing || e.button > 0) return;
    e.preventDefault(); e.stopPropagation();
    setDrag({ d, half, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, from });
  };
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const dr = dragRef.current; if (!dr) return;
      const moved = dr.moved || Math.hypot(e.clientX - dr.x0, e.clientY - dr.y0) > 6;
      setDrag({ ...dr, x: e.clientX, y: e.clientY, moved });
    };
    const up = (e: PointerEvent) => {
      const dr = dragRef.current; if (!dr || !save || !pz) { setDrag(null); return; }
      setDrag(null);
      if (!dr.moved) { // a tap: choose, or turn the chosen one
        if (sel === dr.d) rotate(dr.d); else { setSel(dr.d); cornerCard(); }
        return;
      }
      const t = targetOf({ ...dr, x: e.clientX, y: e.clientY });
      const overTray = !!(document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('.pp-tray');
      if (t && t.cover && !t.problem) { setPlaced(dr.d, { at: t.at, rot: save.placed[dr.d]!.rot }); setSel(dr.d); cornerCard(); return; }
      if (overTray) { if (save.placed[dr.d]!.at !== null) setPlaced(dr.d, { at: null, rot: 0 }); return; }
      if (t && t.problem === 'overlap') return flash('다른 도미노와 겹칩니다');
      if (t || dr.from === 'board') flash('보드 밖입니다');
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [!!drag]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!playing) return;
    const k = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      if ((e.key === 'r' || e.key === 'R') && sel >= 0) rotate(sel);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const reset = async () => {
    if (!save || save.status !== 'play' || !save.placed.some(p => p.at !== null)) return;
    if (!(await askYes('놓은 도미노를 모두 트레이로 돌릴까요? (시간은 이어져요)'))) return;
    commit({ ...save, placed: save.placed.map(() => ({ at: null, rot: 0 })) }); setSel(-1);
  };
  const giveUp = async () => {
    if (!save || !pz || save.status !== 'play') return;
    if (!(await askYes('정답을 볼까요? 판이 끝나고 「포기」로 남아요(TP 없음).'))) return;
    commit({ ...save, placed: answerPlaced(pz), status: 'gave' }); setSel(-1); cornerResult(0); setMsg('정답을 봤어요. 포기로 남아요.');
  };

  // ---------- the menu ----------
  if (!pz || !save) {
    const best = bestOf();
    const allDone = LEVELS.every(l => { const x = load(true, l); return x && x.status !== 'play'; });
    return (
      <GameFrame id="pokepips" onClose={onClose}>
        <div className="pp-menu">
          <span className="muted" style={{ fontSize: 12 }}>포켓몬 두 마리가 실린 도미노로 판을 빈틈없이 채우면서, 영역마다 붙은 조건을 모두 만족시켜요.</span>
          <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
            <button className={'btn' + (daily ? ' primary' : '')} onClick={() => setDaily(true)}>데일리</button>
            <button className={'btn' + (!daily ? ' primary' : '')} onClick={() => setDaily(false)}>자유</button>
          </div>
          <div className="row" style={{ gap: 6, justifyContent: 'center' }} data-numkeys>
            {LEVELS.map(l => {
              const x = load(daily, l);
              return (
                <button key={l} className={'btn pp-lv' + (level === l ? ' primary' : '')} onClick={() => setLevel(l)}>
                  <b>{PIPS_LEVELS[l].label}</b>
                  <small>{daily || x ? statusText(x) : `최고 ${best[l] ? mmss(best[l]!) : '-'}`}</small>
                </button>
              );
            })}
          </div>
          <span className="muted" style={{ fontSize: 11 }}>보통 = 도미노 7장 · 영역 7~10개, 어려움 = 도미노 12장 · 영역 11~16개(판에 구멍이 있을 수 있어요).</span>
          <span className="muted" style={{ fontSize: 11 }}>
            {daily ? (allDone ? `오늘 데일리 모두 완료! 다음 문제까지 ${untilTomorrow()}` : '데일리는 난이도마다 하루 한 판, 같은 날이면 누구나 같은 판이에요.')
              : `최고 기록: ${LEVELS.map(l => `${PIPS_LEVELS[l].label} ${best[l] ? mmss(best[l]!) : '-'}`).join(' · ')}`}
          </span>
          <span className="muted" style={{ fontSize: 11 }}>{timePayText(PIPS_LEVELS[level].par, daily ? 1.25 : 1)}</span>
          {msg && <b>{msg}</b>}
          <button className="btn primary" data-numkeys disabled={busy} onClick={start}>
            {busy ? '판을 만드는 중…' : (() => { const x = load(daily, level); return !x ? '시작' : x.status === 'play' ? '이어하기' : '판 보기'; })()}
          </button>
        </div>
      </GameFrame>
    );
  }

  // ---------- the board ----------
  const done = save.status !== 'play';
  const xs = pz.cells.map(g => g % pz.w), ys = pz.cells.map(g => Math.floor(g / pz.w));
  const x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0 + 1, bh = Math.max(...ys) - y0 + 1;
  const cell = Math.max(40, Math.min(64, Math.floor(((typeof innerWidth === 'number' ? innerWidth : 800) - 60) / Math.max(bw, 6))));
  const regionAt = new Map(pz.cells.map((g, i) => [g, pz.region[i]!]));
  const badgeAt = new Map<number, number>(); // grid position of each region's first cell -> region
  pz.conds.forEach((_, r) => { const i = pz.region.indexOf(r); badgeAt.set(pz.cells[i]!, r); });
  const t = drag?.moved ? targetOf(drag) : null;
  const preview = new Set(t ? (t.cover ?? [t.g]) : []); // the two cells it would take (or the cell under the pointer when it can't go there)
  const dragRot = drag ? save.placed[drag.d]!.rot : 0;
  const edge = (g: number, ng: number | null) => {
    const r = regionAt.get(g)!;
    if (ng !== null && regionAt.get(ng) === r) return 'none';
    return pz.conds[r]!.k === 'free' ? '2px dashed #8a8a8a' : `2px solid ${LINES[colours[r]!]}`;
  };
  return (
    <GameFrame id="pokepips" onClose={onClose} wide>
      <div className="pp-top">
        <span className={'chip' + (save.status === 'won' ? ' pp-wonchip' : '')}>⏱ {save.status === 'gave' ? '99:99' : mmss(save.secs)}</span>
        <span className="chip">{save.daily ? '데일리' : '자유'} {PIPS_LEVELS[save.level].label}</span>
        {!done && <>
          <button className="btn small" onClick={reset} disabled={!save.placed.some(p => p.at !== null)}>초기화</button>
          <button className="btn small" onClick={giveUp}>정답 보기</button>
        </>}
        {!save.daily && <button className="btn small" onClick={nextBoard}>다음 문제</button>}
      </div>
      <span className="muted pp-note">세대는 원종을 따라요: 리전폼은 원래 포켓몬과 같은 세대(다투곰 붉은달만 9세대).</span>
      <div className="pp-wrap" onPointerDown={() => setSel(-1)}>
        <div className="pp-board" style={{ gridTemplateColumns: `repeat(${bw}, ${cell}px)`, gridTemplateRows: `repeat(${bh}, ${cell}px)` }}>
          {Array.from({ length: bw * bh }, (_, k) => {
            const x = x0 + (k % bw), y = y0 + Math.floor(k / bw), g = y * pz.w + x;
            const r = regionAt.get(g);
            const at = { gridColumn: (k % bw) + 1, gridRow: Math.floor(k / bw) + 1 };
            if (r === undefined) return <span key={k} className="pp-hole" style={at} />;
            const c = pz.conds[r]!;
            const right = x < pz.w - 1 ? g + 1 : null, left = x > 0 ? g - 1 : null;
            return (
              <span key={k} data-ppc={g} className={'pp-cell' + (preview.has(g) ? (t?.problem ? ' pv-bad' : ' pv') : '')}
                style={{ ...at, background: c.k === 'free' ? '#ecebe6' : FILLS[colours[r]!], borderTop: edge(g, g - pz.w), borderBottom: edge(g, g + pz.w), borderLeft: edge(g, left), borderRight: edge(g, right) }}>
                {badgeAt.get(g) === r && c.k !== 'free' && <Badge c={c} state={states[r]!} onTip={setTip} />}
                {preview.has(g) && t?.problem && <b className="pp-x">✕</b>}
              </span>
            );
          })}
          {save.placed.map((pl, d) => {
            if (pl.at === null) return null;
            const cov = coverOf(pz, pl.at, pl.rot)!;
            const gx = Math.min(cov[0] % pz.w, cov[1] % pz.w) - x0, gy = Math.min(Math.floor(cov[0] / pz.w), Math.floor(cov[1] / pz.w)) - y0;
            return (
              <Domino key={d} p={pz} d={d} rot={pl.rot} cell={cell - 6} className={'on-board' + (sel === d ? ' sel' : '') + (drag?.d === d && drag.moved ? ' lifted' : '')}
                style={{ gridColumn: `${gx + 1} / span ${pl.rot % 2 ? 1 : 2}`, gridRow: `${gy + 1} / span ${pl.rot % 2 ? 2 : 1}` }}
                onDown={(e, h) => down(e, d, h, 'board')} />
            );
          })}
        </div>
        <div className="pp-tray" style={{ ['--pp' as string]: `${Math.min(cell - 8, 50)}px` }}>
          {save.placed.map((pl, d) => (
            <span key={d} className="pp-slot">
              {pl.at === null && (
                <Domino p={pz} d={d} rot={pl.rot} cell={Math.min(cell - 8, 50)} className={(sel === d ? 'sel' : '') + (drag?.d === d && drag.moved ? ' lifted' : '')}
                  onDown={(e, h) => down(e, d, h, 'tray')} />
              )}
            </span>
          ))}
        </div>
      </div>
      {drag?.moved && (() => {
        const sz = cell - 6, [dx, dy] = ROT_STEP[dragRot]!;
        // the grabbed half under the pointer
        const firstX = drag.half === 0 ? 0 : -dx * sz, firstY = drag.half === 0 ? 0 : -dy * sz;
        const left = Math.min(firstX, firstX + dx * sz), top = Math.min(firstY, firstY + dy * sz);
        return <Domino p={pz} d={drag.d} rot={dragRot} cell={sz} className="pp-ghost" style={{ left: drag.x - sz / 2 + left, top: drag.y - sz / 2 + top }} />;
      })()}
      <div className="pp-tip">{tip || <span className="muted">배지를 누르면 조건 전체 문장이 나와요.</span>}</div>
      {card && save.status === 'won' && (
        <div className="pp-card" onClick={() => setCard(false)}>
          <b className="pp-cardtitle">완성!</b>
          <span>{mmss(save.secs)}{save.paid ? ` · ${save.paid.toLocaleString()} TP` : ''}</span>
          {save.daily && <span className="muted" style={{ fontSize: 11 }}>다음 문제까지 {untilTomorrow()}</span>}
          <button className="btn small" onClick={() => setCard(false)}>확인</button>
        </div>
      )}
      {msg && <b style={{ textAlign: 'center' }}>{msg}</b>}
      {!done && <span className="muted pp-keys">도미노를 눌러 고르고, 한 번 더 누르면(<Kbd k="R" />) 시계 방향으로 돌아요. 끌어서 놓고, 트레이로 끌면 돌아가요.</span>}
      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        {playing ? <button className="btn small" onClick={quit}>그만두기</button> : <button className="btn" onClick={back}>돌아가기</button>}
      </div>
      {playing && <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>「그만두기」를 해도 놓은 도미노와 시간은 저장돼요.</span>}
    </GameFrame>
  );
}
