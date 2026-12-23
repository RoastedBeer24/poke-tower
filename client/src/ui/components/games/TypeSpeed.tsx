// 상성 스피드 퀴즈 (the Game Corner's 퍼즐 게임기): 20 defending Pokemon, pick the attacking type that hits hardest in 2.5 s.
// Rules: game/games/typespeed.ts. Progress is kept on this device (localStorage, per account) after every round.
import { useEffect, useMemo, useRef, useState } from 'react';
import './typespeed.css';
import { useApp } from '../../store';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { holdInput } from '../../inputGuard';
import { today } from '../../../game/tp';
import { startPlay } from '../../../game/games/common';
import { iconUrl, koAbility, koSpecies } from '../../../game/dex';
import { iga } from '../../../game/battle/josa';
import { BALL_NAME, untilTomorrow } from '../../../game/games/pokepedia';
import {
  answer, isRight, multText, newRun, resumeRun, scoreText, tsAccuracy, tsGrade, tsPay, tsScore, TS_APPEAR, TS_COUNT,
  TS_LIMIT, TS_REVEAL, TS_ROUNDS, dailySeed, type TsRound, type TsState,
} from '../../../game/games/typespeed';
import { howtoOpen, ItemIcon } from '../bits';
import { TypeIcon } from '../TypeIcon';
import { Sprite } from '../Sprite';
import { Kbd } from '../Kbd';
import { GameFrame, useSeat, cornerResult, payRound, PRACTICE } from './frame';

type Mode = 'daily' | 'free';
type Phase = 'menu' | 'count' | 'play' | 'result';
type Sub = 'appear' | 'run' | 'reveal';
const load = (k: string): TsState | null => { try { const v = localStorage.getItem(k); return v ? resumeRun(JSON.parse(v) as TsState) : null; } catch { return null; } };
const save = (k: string, v: TsState | null) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch { /* this tab only */ } };
/** A multiplier's colour step. */
const tier = (m: number) => (m === 0 ? 'z' : m < 1 ? 'lo' : m === 1 ? 'one' : m < 4 ? 'hi' : 'top');
const pct = (a: number) => `${(Math.floor(a * 1000 + 1e-6) / 10).toFixed(1)}%`;

export function TypeSpeedGame({ onClose }: { onClose: () => void }) {
  const user = useApp(s => s.account?.username ?? 'local');
  const day = useMemo(() => today(), []);
  const keyOf = (m: Mode) => (m === 'daily' ? `pt:ts:${user}:daily:${day}` : `pt:ts:${user}:free`);
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('pt:ts:mode') === 'free' ? 'free' : 'daily'));
  const [run, setRunState] = useState<TsState | null>(() => load(keyOf(mode)));
  const runRef = useRef(run);
  const put = (r: TsState | null) => { runRef.current = r; setRunState(r); if (r) save(keyOf(r.mode), r); };
  const [phase, setPhaseState] = useState<Phase>(() => (run?.done ? 'result' : 'menu'));
  const phaseRef = useRef(phase);
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const [count, setCount] = useState(3);
  const [sub, setSubState] = useState<Sub>('appear');
  const subRef = useRef(sub);
  const setSub = (s: Sub) => { subRef.current = s; setSubState(s); };
  const [frac, setFrac] = useState(1);
  const [note, setNote] = useState('');
  useSeat('typespeed', phase === 'count' || phase === 'play' ? 0 : null);

  // the round clock: stops while the tab is hidden or the explanation is open
  const clock = useRef({ start: 0, paused: 0, pauseAt: null as number | null });
  const elapsed = (t: number) => { const c = clock.current; return t - c.start - c.paused - (c.pauseAt !== null ? Math.max(0, t - c.pauseAt) : 0); };
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => clearTimers(), []);
  useEffect(() => {
    const vis = () => { const c = clock.current; if (document.hidden && c.pauseAt === null) c.pauseAt = performance.now(); };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, []);

  const switchMode = (m: Mode) => {
    if (m === mode) return;
    localStorage.setItem('pt:ts:mode', m);
    const r = load(keyOf(m));
    setMode(m); runRef.current = r; setRunState(r); setPhase(r?.done ? 'result' : 'menu'); setNote('');
  };

  const beginRound = () => {
    const r = runRef.current!;
    put({ ...r, shown: r.picks.length });
    clock.current = { start: performance.now(), paused: 0, pauseAt: null };
    setFrac(1); setSub('appear'); setPhase('play');
  };
  const start = (fresh: boolean) => {
    let r = runRef.current;
    if (fresh || !r || r.done) r = newRun(mode, day, mode === 'daily' ? dailySeed(day) : Math.floor(Math.random() * 2 ** 31));
    if (!r.counted) { updateSlot(s => startPlay(s.meta, 'typespeed')); r = { ...r, counted: true }; }
    put(r); setNote('');
    clearTimers(); setCount(3); setPhase('count'); sfx('confirm');
    later(() => setCount(2), TS_COUNT);
    later(() => setCount(1), TS_COUNT * 2);
    later(() => setCount(0), TS_COUNT * 3);
    later(beginRound, TS_COUNT * 4);
  };
  const finish = () => {
    const r = runRef.current!;
    const pay = tsPay(r);
    const { paid, free } = payRound('typespeed', pay, tsGrade(tsAccuracy(r)) !== 'pokeball');
    cornerResult(paid, 0, free);
    put({ ...r, paid }); setPhase('result');
    if (free) setNote(PRACTICE.trim());
  };
  const advance = () => {
    if (phaseRef.current !== 'play' || subRef.current !== 'reveal') return;
    clearTimers();
    if (runRef.current?.done) finish(); else beginRound();
  };
  const commit = (pick: number | null) => {
    const r = runRef.current;
    if (!r || r.done || phaseRef.current !== 'play' || subRef.current === 'reveal') return;
    const round = r.rounds[r.picks.length]!;
    put(answer(r, pick));
    setSub('reveal'); holdInput(120);
    if (isRight(round, pick)) sfx('confirm'); else sfx('error');
    later(advance, TS_REVEAL);
  };
  /** A press (judged at the moment it happened). */
  const choose = (i: number, at?: number) => {
    if (phaseRef.current !== 'play' || subRef.current === 'reveal') return;
    const t = at && at > 0 ? Math.min(at, performance.now()) : performance.now();
    commit(elapsed(t) < TS_APPEAR + TS_LIMIT ? i : null);
  };
  const quit = () => {
    clearTimers();
    let r = runRef.current!;
    while (!r.done) r = answer(r, null);
    put(r);
    finish();
  };

  // the frame loop: the appearance, the timer bar, the time running out
  useEffect(() => {
    if (phase !== 'play' || sub === 'reveal') return;
    let raf = 0;
    const step = () => {
      const now = performance.now(), c = clock.current;
      const hold = document.hidden || howtoOpen();
      if (hold && c.pauseAt === null) c.pauseAt = now;
      if (!hold && c.pauseAt !== null) { c.paused += now - c.pauseAt; c.pauseAt = null; }
      const el = elapsed(now);
      if (subRef.current === 'appear' && el >= TS_APPEAR) setSub('run');
      setFrac(Math.max(0, Math.min(1, 1 - (el - TS_APPEAR) / TS_LIMIT)));
      if (el >= TS_APPEAR + TS_LIMIT) { commit(null); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, sub]); // eslint-disable-line react-hooks/exhaustive-deps

  // keys 1-4 = the four options (no repeats, no modifier combinations)
  useEffect(() => {
    if (phase !== 'play') return;
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || !/^[1-4]$/.test(e.key)) return;
      e.preventDefault();
      choose(+e.key - 1, e.timeStamp);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const playing = phase === 'count' || phase === 'play';
  const shownIdx = run ? Math.max(0, Math.min(TS_ROUNDS - 1, sub === 'reveal' ? run.picks.length - 1 : run.picks.length)) : 0;
  const cur = run?.rounds[shownIdx];
  const lastPick = run && sub === 'reveal' ? run.picks[run.picks.length - 1] ?? null : undefined;

  return (
    <GameFrame id="typespeed" onClose={onClose}>
      <div className="ts-top">
        <div className="ts-modes">
          {(['daily', 'free'] as const).map(m => (
            <button key={m} className={'btn small' + (mode === m ? ' primary' : '')} disabled={playing && mode !== m} onClick={() => switchMode(m)}>{m === 'daily' ? '데일리' : '자유'}</button>
          ))}
        </div>
        {playing && <button className="btn small ts-quit" onClick={quit}>그만두기</button>}
      </div>

      {phase === 'menu' && (
        <div className="col ts-menu">
          <b className="ts-title">상성 스피드 퀴즈 · {mode === 'daily' ? '데일리' : '자유'}</b>
          <span className="muted">나타난 포켓몬에게 가장 잘 듣는 공격 타입을 2.5초 안에 고르세요. 20라운드, 숫자 키 1~4.</span>
          {mode === 'daily' && <span className="muted">오늘의 20문제는 모두에게 같아요. 하루 한 판, 상금 1.5배.</span>}
          {run && !run.done && run.picks.length > 0 && <span className="muted">{run.picks.length} / {TS_ROUNDS} 라운드까지 했어요.</span>}
          <div className="row" style={{ gap: 6, justifyContent: 'center' }} data-numkeys>
            {run && !run.done && run.counted
              ? <>
                <button className="btn primary" onClick={() => start(false)}><Kbd k="1" />이어하기</button>
                {mode === 'free' && <button className="btn" onClick={() => start(true)}><Kbd k="2" />새 게임</button>}
              </>
              : <button className="btn primary" onClick={() => start(false)}><Kbd k="1" />시작</button>}
          </div>
        </div>
      )}

      {playing && run && (
        <div className="ts-stage">
          <span className="ts-prog">{shownIdx + 1} / {TS_ROUNDS}</span>
          <span className="ts-total">{scoreText(tsScore(run))}</span>
          {phase === 'count' ? (
            <div className="ts-count" key={count}>{count ? count : 'GO!'}</div>
          ) : cur && (
            <>
              <div className="ts-mon" key={shownIdx}>
                <Sprite species={cur.mon} size={120} />
                {cur.ability && <span className="ts-abil">{koAbility(cur.ability)}</span>}
                {lastPick !== undefined && <span className={'ts-float ts-t-' + tier(lastPick === null ? 0 : cur.mults[lastPick]!)}>{lastPick === null ? '시간 초과' : multText(cur.mults[lastPick]!)}</span>}
              </div>
              <span className="ts-line">{iga(koSpecies(cur.mon))} 나타났다!</span>
              <div className={'ts-bar' + (sub === 'appear' ? ' wait' : '')}><i style={{ width: `${frac * 100}%` }} /></div>
              <Options round={cur} reveal={sub === 'reveal'} pick={lastPick} onPick={choose} onSkip={advance} />
            </>
          )}
        </div>
      )}

      {phase === 'result' && run?.done && (
        <Result run={run} note={note}
          after={run.mode === 'daily'
            ? <span className="muted">오늘의 도전 완료! 내일 다시 도전하세요. (다음 문제까지 {untilTomorrow()})</span>
            : <button className="btn primary" data-numkeys onClick={() => { put(newRun('free', day, Math.floor(Math.random() * 2 ** 31))); setPhase('menu'); }}><Kbd k="1" />다시 도전</button>} />
      )}
    </GameFrame>
  );
}

function Options({ round, reveal, pick, onPick, onSkip }: { round: TsRound; reveal: boolean; pick: number | null | undefined; onPick: (i: number, at?: number) => void; onSkip: () => void }) {
  return (
    <div className="ts-opts" onClick={() => reveal && onSkip()}>
      {round.options.map((t, i) => (
        <button key={t} className={'ts-opt' + (reveal ? ' rev ts-t-' + tier(round.mults[i]!) : '') + (reveal && round.mults[i] === round.best ? ' best' : '')}
          onClick={e => { if (!reveal) { e.stopPropagation(); onPick(i, e.timeStamp); } }}>
          {!reveal && <span className="ts-num">{i + 1}</span>}
          <TypeIcon type={t} scale={2} />
          {reveal && <b className="ts-mult">{multText(round.mults[i]!)}</b>}
          {reveal && pick === i && <span className="ts-check">✓</span>}
        </button>
      ))}
    </div>
  );
}

function Result({ run, note, after }: { run: TsState; note: string; after: React.ReactNode }) {
  const acc = tsAccuracy(run), g = tsGrade(acc);
  return (
    <div className="col ts-result">
      <b className="ts-title">결과</b>
      <span className="ts-score">{scoreText(tsScore(run))}</span>
      <span className="ts-grade"><ItemIcon id={g} size={32} /><b>{BALL_NAME[g]}</b> · 정답률 {pct(acc)}{run.paid ? ` · ${run.paid.toLocaleString()} TP` : ''}</span>
      {note && <span className="muted">{note}</span>}
      <div className="ts-cards">
        {run.rounds.map((r, i) => {
          const k = run.picks[i] ?? null;
          const bestI = r.mults.indexOf(r.best);
          const right = isRight(r, k);
          return (
            <div key={i} className={'ts-card' + (right ? ' ok' : k === null ? ' none' : ' bad')} title={koSpecies(r.mon) + (r.ability ? ` (${koAbility(r.ability)})` : '')}>
              <img src={iconUrl(r.mon)} alt="" className="px ts-cardmon" />
              {k === null ? <span className="ts-x">✕</span> : <span className="ts-pick"><TypeIcon type={r.options[k]!} scale={1} /> {multText(r.mults[k]!)}</span>}
              {!right && <span className="ts-best">최선 <TypeIcon type={r.options[bestI]!} scale={1} /> {multText(r.best)}</span>}
            </div>
          );
        })}
      </div>
      {after}
    </div>
  );
}
