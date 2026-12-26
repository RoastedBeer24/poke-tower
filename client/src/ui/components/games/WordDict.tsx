// 포켓몬 사전 (the 퍼즐 게임기; CrossWord Rush's rules): RUSH, CRUSH and 초성퀴즈 with the 포켓몬 or 기술 dictionary.
// Rules: game/games/worddict.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { blockedWhy, startPlay } from '../../../game/games/common';
import {
  dictOf, lookup, newRush, rushTry, placeable, rushHint, bounds, cellsOf, rushPay, RUSH_TIME,
  newCrush, crushTry, crushFind, crushCleared, readPath, adjacent, crushPay, crushBonus, POINT_TP, CLEAR_TP, CLEAR_SEC, CRUSH_TIME, CRUSH_IDLE,
  choQuestions, choAnswer, choAnswers, choBoxes, choPay, choAnswerPay, CHO_TIMES, CHO_COUNTS, CHO_PER,
  type DictId, type RushState, type CrushState, type ChoTime, type ChoQ,
} from '../../../game/games/worddict';
import { eul, eun, ieyo } from '../../../game/battle/josa';
import { howtoOpen } from '../bits';
import { Kbd } from '../Kbd';
import { useBeat, BEAT } from '../../beat';
import { GameFrame, useMeta, useSeat, cornerResult, cornerCard, payRound, PRACTICE } from './frame';
import './worddict.css';

type Mode = 'rush' | 'crush' | 'cho';
interface Opts { dict: DictId; mode: Mode; time: ChoTime; count: number; hint: boolean }
interface Result { score: number; pay: number; clear?: boolean; title: string; lines: string[]; words?: { w: string; gold: boolean }[] }
const MODES: Record<Mode, { name: string; sub: string }> = {
  rush: { name: 'RUSH', sub: '마지막 단어와 교차하는 단어를 이어 놓기' },
  crush: { name: 'CRUSH', sub: '가득 찬 판에서 단어를 이어 지우기' },
  cho: { name: '초성퀴즈', sub: '초성만 보고 단어 맞히기' },
};
const OPTS_KEY = 'pt:wd:opts';
const loadOpts = (): Opts => {
  const d: Opts = { dict: 'mon', mode: 'rush', time: 10, count: 10, hint: true };
  try { const o = JSON.parse(localStorage.getItem(OPTS_KEY) ?? '{}') as Partial<Opts>; return { ...d, ...o }; } catch { return d; }
};
/** 「word」 with its particle: qw('피카츄', eul) = 「피카츄」를 */
const qw = (w: string, f: (x: string) => string) => `「${w}」${f(w).slice(w.length)}`;
const secs = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.ceil(s)}초`);

/** A timer step every 100 ms while `on` (held while the explanation is open). */
function useTick(on: boolean, fn: (dt: number) => void) {
  const f = useRef(fn); f.current = fn;
  useEffect(() => {
    if (!on) return;
    let t = performance.now();
    const id = setInterval(() => { const n = performance.now(), dt = (n - t) / 1000; t = n; if (!howtoOpen()) f.current(dt); }, 100);
    return () => clearInterval(id);
  }, [on]);
}

/** The word box. Enter while the IME is still composing a syllable is ignored (the commit's own Enter follows). */
function WordInput({ onSubmit, disabled, placeholder }: { onSubmit: (t: string) => void; disabled?: boolean; placeholder: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [v, setV] = useState('');
  useEffect(() => { if (!disabled) ref.current?.focus(); }, [disabled]);
  const go = () => {
    const t = (ref.current?.value ?? v).trim();
    setV('');
    if (t) onSubmit(t);
    ref.current?.focus();
  };
  return (
    <div className="wd-input">
      <input ref={ref} type="text" value={v} disabled={disabled} placeholder={placeholder} autoComplete="off" autoCorrect="off" spellCheck={false} lang="ko"
        onChange={e => setV(e.target.value)}
        onKeyDown={e => { if (e.key !== 'Enter' || e.nativeEvent.isComposing) return; e.preventDefault(); go(); }} />
      <button className="btn primary" disabled={disabled} onClick={go}><Kbd k="Enter" /> 입력</button>
    </div>
  );
}
const TimeBar = ({ left, full }: { left: number; full: number }) => (
  <div className={'wd-time' + (left < Math.min(5, full * 0.3) ? ' low' : '')}><i style={{ width: `${Math.max(0, Math.min(1, left / full)) * 100}%` }} /><b>{secs(Math.max(0, left))}</b></div>
);

export function WordDictGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [opts, setOpts] = useState<Opts>(loadOpts);
  const [phase, setPhase] = useState<'menu' | 'play' | 'over'>('menu');
  const [round, setRound] = useState(0); // a new key per round
  const [seat, setSeatPay] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [msg, setMsg] = useState('');
  useSeat('worddict', seat);
  // the save's meta is changed in place, so the frame (닫기, TP) only sees the new seat on our next render: make one
  const [, bump] = useState(0);
  useEffect(() => { bump(n => n + 1); }, [seat]);
  const set = (o: Partial<Opts>) => setOpts(p => { const n = { ...p, ...o }; try { localStorage.setItem(OPTS_KEY, JSON.stringify(n)); } catch { /* private mode */ } return n; });
  const counts = useMemo(() => (['mon', 'move'] as DictId[]).map(id => { const d = dictOf(id); return { id, n: d.words.length, gold: d.words.filter(w => w.gold).length }; }), []);

  const play = () => {
    const why = blockedWhy(meta, 'worddict');
    if (why) return setMsg(why);
    setMsg(''); setResult(null); setRound(r => r + 1); setPhase('play'); sfx('confirm');
  };
  /** The round really begins (RUSH: once the start word is typed): a play is counted and the seat opened. */
  const begin = () => { updateSlot(s => startPlay(s.meta, 'worddict')); setSeatPay(0); };
  const end = (r: Result) => {
    const { paid, free } = payRound('worddict', r.pay, !!r.clear);
    setSeatPay(null);
    cornerResult(paid, 0, free && r.score > 0);
    setResult({ ...r, lines: [...r.lines, free ? PRACTICE.trim() : `${paid.toLocaleString()} TP를 받았어요.`] });
    setPhase('over');
  };
  const back = () => { setSeatPay(null); setPhase('menu'); };
  const d = counts.find(c => c.id === opts.dict)!;

  return (
    <GameFrame id="worddict" onClose={onClose} wide>
      {phase === 'menu' && (
        <div className="wd-menu">
          <div className="wd-sec">사전</div>
          <div className="wd-dicts">
            {counts.map(c => (
              <button key={c.id} className={'wd-dict' + (opts.dict === c.id ? ' on' : '')} onClick={() => set({ dict: c.id })}>
                <b>{c.id === 'mon' ? '포켓몬 사전' : '기술 사전'}</b>
                <span>{c.id === 'mon' ? '포켓몬 이름' : '포켓몬 기술명'} · 단어 {c.n.toLocaleString()}개</span>
                <span className="wd-goldtxt">황금 {c.gold}개 · {c.id === 'mon' ? '전설 · 준전설 · 환상' : 'Z기술'}</span>
              </button>
            ))}
          </div>
          <div className="wd-sec">모드</div>
          <div className="wd-modes">
            {(Object.keys(MODES) as Mode[]).map(m => (
              <button key={m} className={'wd-mode' + (opts.mode === m ? ' on' : '')} onClick={() => set({ mode: m })}>
                <b>{MODES[m].name}</b><span>{MODES[m].sub}</span>
              </button>
            ))}
          </div>
          {opts.mode === 'cho' && (
            <div className="wd-cho-opts">
              <div className="row"><span className="wd-lbl">문항당 시간</span>
                {CHO_TIMES.map(t => <button key={t} className={'btn small' + (opts.time === t ? ' primary' : '')} onClick={() => set({ time: t })}>{t ? `${t}초` : '무제한'}</button>)}
              </div>
              <div className="row"><span className="wd-lbl">문항 수</span>
                {CHO_COUNTS.map(n => <button key={n} className={'btn small' + (opts.count === n ? ' primary' : '')} onClick={() => set({ count: n })}>{n}문항</button>)}
              </div>
              <div className="row"><span className="wd-lbl">시간연동 힌트</span>
                <button className={'btn small' + (opts.hint ? ' primary' : '')} onClick={() => set({ hint: true })}>켜기</button>
                <button className={'btn small' + (!opts.hint ? ' primary' : '')} onClick={() => set({ hint: false })}>끄기</button>
                <span className="muted" style={{ fontSize: 11 }}>{opts.time ? '시간이 절반 지나면 글자 하나가 열려요.' : '무제한에서는 힌트가 나오지 않아요.'}</span>
              </div>
            </div>
          )}
          <span className="muted wd-paynote">
            {opts.mode === 'rush' && `한 글자 1점(황금 단어 2배) · 1점에 ${POINT_TP} TP · 타이머 ${RUSH_TIME}초, 단어를 놓을 때마다 다시 가득 차요.`}
            {opts.mode === 'crush' && `밟은 글자 + 지나간 빈칸 1점씩(황금 단어 2배) · 1점에 ${POINT_TP} TP · 다 비우면 +${CLEAR_TP} TP와 남은 1초마다 +${CLEAR_SEC} TP · 제한 ${CRUSH_TIME / 60}분`}
            {opts.mode === 'cho' && (opts.time ? `맞힌 문항마다 ${Math.round(choAnswerPay(opts.time, opts.time, opts.hint))}~${Math.round(choAnswerPay(opts.time, 0, opts.hint))} TP · 빨리 맞힐수록 더 많이` : `맞힌 문항마다 ${CHO_PER[0]} TP`)}
          </span>
          {msg && <b className="wd-msg bad">{msg}</b>}
          <button className="btn primary wd-go" onClick={play} data-numkeys>{d.id === 'mon' ? '포켓몬' : '기술'} 사전으로 {MODES[opts.mode].name} 시작</button>
        </div>
      )}
      {phase === 'play' && opts.mode === 'rush' && <RushPlay key={round} dict={opts.dict} onBegin={begin} onSeat={setSeatPay} onEnd={end} onBack={back} />}
      {phase === 'play' && opts.mode === 'crush' && <CrushPlay key={round} dict={opts.dict} onBegin={begin} onSeat={setSeatPay} onEnd={end} />}
      {phase === 'play' && opts.mode === 'cho' && <ChoPlay key={round} dict={opts.dict} time={opts.time} count={opts.count} hint={opts.hint} onBegin={begin} onSeat={setSeatPay} onEnd={end} />}
      {phase === 'over' && result && (
        <div className="wd-over">
          <div className="wd-over-title">{result.title}</div>
          <div className="wd-score-big">{result.score.toLocaleString()}<small>점</small></div>
          {result.lines.map((l, i) => <div key={i} className="wd-over-line">{l}</div>)}
          {result.words && result.words.length > 0 && (
            <div className="wd-wordlist">{result.words.map((w, i) => <span key={i} className={'wd-chip' + (w.gold ? ' gold' : '')}>{w.w}</span>)}</div>
          )}
          <div className="row" style={{ gap: 6, justifyContent: 'center' }} data-numkeys>
            <button className="btn" onClick={back}>모드 선택</button>
            <button className="btn primary" onClick={play}>한 판 더</button>
          </div>
        </div>
      )}
    </GameFrame>
  );
}

interface PlayProps { dict: DictId; onBegin: () => void; onSeat: (n: number) => void; onEnd: (r: Result) => void }

// ---------------------------------------------------------------- RUSH
function RushPlay({ dict, onBegin, onSeat, onEnd, onBack }: PlayProps & { onBack: () => void }) {
  const d = dictOf(dict);
  const [st, setSt] = useState<RushState>(() => newRush(dict));
  const [started, setStarted] = useState(false);
  const [left, setLeft] = useState(RUSH_TIME);
  const [since, setSince] = useState(0); // seconds since the last word (the hint opens letters by it)
  const [hintWord, setHintWord] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ t: string; k: 'ok' | 'bad' | 'gold' | '' }>({ t: '', k: '' });
  const ended = useRef(false);
  const start = st.words[0]!;
  const last = st.words[st.words.length - 1]!;
  const pickHint = (s: RushState) => { const o = placeable(s, d, 40); setHintWord(o.length ? o[Math.floor(Math.random() * o.length)]!.w : null); return o.length; };

  const stRef = useRef(st); stRef.current = st;
  const leftRef = useRef(RUSH_TIME);
  const finish = (why: 'time' | 'stuck' | 'quit', s = stRef.current) => {
    if (ended.current) return;
    ended.current = true;
    const placed = s.words.slice(1);
    onEnd({
      score: s.score, pay: rushPay(s.score),
      title: why === 'time' ? '시간 종료!' : why === 'stuck' ? '더 이을 수 있는 단어가 없어요!' : '그만뒀어요',
      lines: [`단어 ${placed.length}개 · 글자 ${placed.reduce((a, p) => a + p.w.length, 0)}개${placed.some(p => p.gold) ? ` · 황금 단어 ${placed.filter(p => p.gold).length}개` : ''}`],
      words: placed.map(p => ({ w: p.w, gold: p.gold })),
    });
  };
  useTick(started && !ended.current, dt => {
    setSince(s => s + dt);
    leftRef.current -= dt; setLeft(leftRef.current);
    if (leftRef.current <= 0) finish('time');
  });

  const submit = (text: string) => {
    if (ended.current) return;
    if (!started) {
      if (lookup(d, text)?.w !== start.w) { setMsg({ t: `시작 단어 ${qw(start.w, eul)} 그대로 입력하면 시작해요.`, k: 'bad' }); sfx('error'); return; }
      setStarted(true); onBegin(); leftRef.current = RUSH_TIME; setLeft(RUSH_TIME); setSince(0); pickHint(st);
      setMsg({ t: `시작! 「${start.w}」의 글자와 교차하는 단어를 입력하세요.`, k: 'ok' }); sfx('confirm');
      return;
    }
    const r = rushTry(st, text);
    if (!r.ok) {
      sfx('error');
      const w = lookup(d, text)?.w ?? text.replace(/\s+/g, '');
      setMsg({
        k: 'bad',
        t: r.why === 'unknown' ? `${qw(w, eun)} 사전에 없어요.`
          : r.why === 'used' ? `${qw(w, eun)} 이미 쓴 단어예요.`
          : `${qw(w, eun)} 놓을 수 없어요. 「${last.w}」의 글자와 교차하고, 다른 단어에 닿지 않아야 해요.`,
      });
      return;
    }
    setSt(r.st); stRef.current = r.st; leftRef.current = RUSH_TIME; setLeft(RUSH_TIME); setSince(0); onSeat(rushPay(r.st.score)); cornerCard();
    setMsg({ t: r.word.gold ? `황금 단어! 「${r.word.w}」 +${r.word.pts}점` : `「${r.word.w}」 +${r.word.pts}점`, k: r.word.gold ? 'gold' : 'ok' });
    if (!pickHint(r.st)) setTimeout(() => finish('stuck', r.st), 400);
  };

  // the grid: the letters' extent plus a margin, scrolled to keep the last word in sight
  const b = bounds(st);
  const cs = typeof innerWidth === 'number' && innerWidth < 520 ? 26 : 32;
  const W = b.x1 - b.x0 + 3, H = b.y1 - b.y0 + 3;
  const lastCells = useMemo(() => new Set(cellsOf(last)), [last]);
  const goldCells = useMemo(() => new Set(st.words.filter(p => p.gold).flatMap(cellsOf)), [st]);
  const startCells = useMemo(() => new Set(cellsOf(start)), [start]);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const cx = (last.x - b.x0 + 1 + (last.dir === 'h' ? last.w.length / 2 : 0.5)) * cs, cy = (last.y - b.y0 + 1 + (last.dir === 'v' ? last.w.length / 2 : 0.5)) * cs;
    el.scrollTo({ left: cx - el.clientWidth / 2, top: cy - el.clientHeight / 2, behavior: 'smooth' });
  }, [st.words.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const hint = started && hintWord ? rushHint(st.score, hintWord, since) : null;

  return (
    <div className="wd-play">
      <div className="wd-hud">
        <span className="chip">점수 <b>{st.score}</b></span>
        <span className="chip">단어 {st.words.length - 1}</span>
        <TimeBar left={started ? left : RUSH_TIME} full={RUSH_TIME} />
      </div>
      <div className="wd-hint">
        {!started ? <span>시작 단어 <b>{qw(start.w, eul)}</b> 입력하면 시작해요.</span>
          : hint ? <><span className="wd-lbl">힌트</span>{hint.map((c, i) => <span key={i} className="wd-box">{c}</span>)}<span className="muted" style={{ fontSize: 11 }}>{st.score < 50 ? '(0~50점: 시간이 지나면 한 글자씩 열려요)' : '(50~100점: 초성만)'}</span></>
          : <span className="muted">{st.score >= 100 ? '100점부터는 힌트가 없어요.' : ''}</span>}
      </div>
      <div className="wd-gridwrap" ref={wrap}>
        <div className="wd-grid" style={{ width: W * cs, height: H * cs, ['--cs' as string]: `${cs}px` }}>
          {Object.entries(st.cells).map(([k, c]) => {
            const [x, y] = k.split(',').map(Number) as [number, number];
            return (
              <span key={k + (lastCells.has(k) ? `:${st.words.length}` : '')}
                className={'wd-cell' + (lastCells.has(k) ? ' last' : '') + (goldCells.has(k) ? ' gold' : '') + (startCells.has(k) ? ' start' : '')}
                style={{ left: (x - b.x0 + 1) * cs, top: (y - b.y0 + 1) * cs }}>{c}</span>
            );
          })}
        </div>
      </div>
      <div className={'wd-msg ' + msg.k}>{msg.t || (started ? `「${last.w}」의 글자 하나와 교차하는 단어를 입력하세요.` : '')}</div>
      <WordInput onSubmit={submit} placeholder={started ? `${d.name} 이름을 입력` : `「${start.w}」 입력`} />
      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        {started ? <button className="btn small" onClick={() => finish('quit')}>그만두기</button> : <>
          <button className="btn small" onClick={onBack}>돌아가기</button>
          <button className="btn small" onClick={() => submit(start.w)}>바로 시작</button>
        </>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- CRUSH
function CrushPlay({ dict, onBegin, onSeat, onEnd }: PlayProps) {
  const [st, setSt] = useState<CrushState>(() => newCrush(dict));
  const [left, setLeft] = useState(CRUSH_TIME);
  const [path, setPath] = useState<number[]>([]);
  const [fade, setFade] = useState<{ k: number; cells: { i: number; c: string }[] } | null>(null);
  const [hint, setHint] = useState<number[] | null>(null);
  const [msg, setMsg] = useState<{ t: string; k: 'ok' | 'bad' | 'gold' | '' }>({ t: '글자 칸을 드래그해 단어를 만들어요. 빈칸을 지나 멀리 이을 수도 있어요.', k: '' });
  const ended = useRef(false);
  const stRef = useRef(st); stRef.current = st;
  const pathRef = useRef<number[] | null>(null);
  useEffect(() => { onBegin(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = (why: 'time' | 'clear' | 'stuck' | 'quit', s = stRef.current) => {
    if (ended.current) return;
    ended.current = true;
    const cleared = why === 'clear';
    onEnd({
      score: s.score, pay: crushPay(s.score, cleared, leftRef.current), clear: cleared,
      title: why === 'time' ? '시간 종료!' : cleared ? '판을 모두 비웠어요!' : why === 'stuck' ? '더 만들 단어가 없어요!' : '그만뒀어요',
      lines: [`단어 ${s.found.length}개 · 남은 칸 ${s.cells.filter(c => c !== null).length}개${cleared ? ' · 클리어 보너스 ' + crushBonus(leftRef.current) + ' TP' : ''}`],
      words: s.found.map(w => ({ w, gold: !!dictOf(dict).set.get(w)?.gold })),
    });
  };
  const leftRef = useRef(CRUSH_TIME), idleRef = useRef(0);
  useTick(!ended.current, dt => {
    leftRef.current -= dt; setLeft(leftRef.current);
    if (leftRef.current <= 0) { finish('time'); return; }
    const was = idleRef.current;
    idleRef.current += dt;
    if (was < CRUSH_IDLE && idleRef.current >= CRUSH_IDLE) setHint(crushFind(stRef.current)?.path ?? null);
  });

  const cellAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const v = el?.closest<HTMLElement>('[data-wd]')?.dataset.wd;
    return v === undefined ? -1 : Number(v);
  };
  const extend = (i: number) => {
    const p = pathRef.current;
    if (!p || i < 0) return;
    const lastI = p[p.length - 1]!;
    if (i === lastI) return;
    if (p.length >= 2 && i === p[p.length - 2]) { p.pop(); setPath([...p]); return; } // dragging back takes a step off
    const W = st.w;
    let add: number[] = [];
    if (adjacent(lastI, i, W)) add = [i];
    else {
      // a fast drag skipped cells along a row or column: fill them in
      const ax = lastI % W, ay = Math.floor(lastI / W), bx = i % W, by = Math.floor(i / W);
      if (ax === bx || ay === by) {
        const n = Math.abs(bx - ax) + Math.abs(by - ay), sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
        add = Array.from({ length: n }, (_, k) => (ay + sy * (k + 1)) * W + ax + sx * (k + 1));
      }
    }
    if (!add.length || add.some(c => p.includes(c))) return;
    p.push(...add); setPath([...p]); cornerCard();
  };
  const down = (e: React.PointerEvent) => {
    if (ended.current) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i < 0 || st.cells[i] === null) return;
    e.preventDefault();
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    pathRef.current = [i]; setPath([i]); cornerCard();
  };
  useEffect(() => {
    const move = (e: PointerEvent) => { if (pathRef.current) extend(cellAt(e.clientX, e.clientY)); };
    const up = () => {
      const p = pathRef.current;
      pathRef.current = null;
      if (!p) return;
      setPath([]);
      if (ended.current) return;
      const s = stRef.current, r = crushTry(s, p);
      if (!r.ok) {
        if (r.text.length >= 2) { setMsg({ t: `${qw(r.text, eun)} 사전에 없어요.`, k: 'bad' }); sfx('error'); }
        return;
      }
      const k = Date.now();
      setFade({ k, cells: readPath(s, p).path.filter(i => s.cells[i] !== null).map(i => ({ i, c: s.cells[i]! })) });
      setTimeout(() => setFade(f => (f?.k === k ? null : f)), 500);
      setSt(r.st); stRef.current = r.st; idleRef.current = 0; setHint(null); onSeat(crushPay(r.st.score, false)); sfx('confirm');
      setMsg({ t: `${r.word.gold ? '황금 단어! ' : ''}「${r.word.w}」 +${r.pts}점` + (r.empties ? ` (글자 ${r.letters} + 빈칸 ${r.empties}${r.word.gold ? ', ×2' : ''})` : r.word.gold ? ' (×2)' : ''), k: r.word.gold ? 'gold' : 'ok' });
      if (crushCleared(r.st)) setTimeout(() => finish('clear', r.st), 500);
      else if (!crushFind(r.st)) setTimeout(() => finish('stuck', r.st), 500);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  });

  const reading = path.length ? readPath(st, path) : null;
  const avail = Math.min(typeof innerWidth === 'number' ? innerWidth - 60 : 420, 460);
  const cs = Math.max(34, Math.min(56, Math.floor(avail / st.w)));
  const inPath = new Set(path), hinted = new Set(hint ?? []);
  const fading = new Map((fade?.cells ?? []).map(f => [f.i, f.c]));
  return (
    <div className="wd-play">
      <div className="wd-hud">
        <span className="chip">점수 <b>{st.score}</b></span>
        <span className="chip">단어 {st.found.length}</span>
        <TimeBar left={left} full={CRUSH_TIME} />
      </div>
      <div className="wd-reading">
        {reading ? <><b>{reading.text || '…'}</b>{reading.empties > 0 && <span className="muted"> 빈칸 {reading.empties}</span>}</> : <span className="muted">드래그해서 단어를 이어요</span>}
      </div>
      <div className="wd-crush" style={{ gridTemplateColumns: `repeat(${st.w}, ${cs}px)`, gridAutoRows: `${cs}px`, ['--cs' as string]: `${cs}px` }}
        onPointerDown={down} onContextMenu={e => e.preventDefault()} data-no-back>
        {st.cells.map((c, i) => (
          <div key={i} data-wd={i}
            className={'wd-ccell' + (c === null ? ' empty' : '') + (inPath.has(i) ? ' on' : '') + (hinted.has(i) && c !== null ? ' hint' : '') + (path[0] === i ? ' first' : '')}>
            {c ?? (fading.has(i) ? <span key={fade!.k} className="wd-fade">{fading.get(i)}</span> : inPath.has(i) ? <i className="wd-dot" /> : null)}
          </div>
        ))}
      </div>
      <div className={'wd-msg ' + msg.k}>{msg.t}</div>
      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        <button className="btn small" onClick={() => finish('quit')}>그만두기</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 초성퀴즈
function ChoPlay({ dict, time, count, hint, onBegin, onSeat, onEnd }: PlayProps & { time: ChoTime; count: number; hint: boolean }) {
  const [qs] = useState<ChoQ[]>(() => choQuestions(dict, count));
  const [idx, setIdx] = useState(0);
  const [right, setRight] = useState(0);
  const [el, setEl] = useState(0);
  const [shown, setShown] = useState<{ ok: boolean; text: string } | null>(null); // the answer being shown between questions
  const [msg, setMsg] = useState<{ t: string; k: 'ok' | 'bad' | '' }>({ t: '', k: '' });
  const beat = useBeat();
  const ended = useRef(false);
  const rightRef = useRef(0), sumRef = useRef(0);
  useEffect(() => { onBegin(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = qs[idx];

  const finish = (quit: boolean) => {
    if (ended.current) return;
    ended.current = true;
    const n = rightRef.current;
    onEnd({
      score: n, pay: choPay(sumRef.current), clear: !quit && n === qs.length,
      title: quit ? '그만뒀어요' : n === qs.length ? '전부 맞혔어요!' : '퀴즈 끝!',
      lines: [`${qs.length}문항 중 ${n}개 정답 · ${time ? `문항당 ${time}초` : '시간 무제한'}${hint && time ? ' · 힌트 켬' : ''}`],
    });
  };
  const doneQ = useRef(-1); // the question already answered / timed out (no second result)
  const next = (ok: boolean, text: string) => {
    doneQ.current = idx;
    setShown({ ok, text });
    const ms = ok ? BEAT.short : BEAT.step + 300;
    beat.start(ms, '');
    setTimeout(() => {
      if (ended.current) return;
      setShown(null); setMsg({ t: '', k: '' }); elRef.current = 0; setEl(0);
      if (idx + 1 >= qs.length) finish(false); else setIdx(idx + 1);
    }, ms + 30);
  };
  const elRef = useRef(0);
  useTick(!!cur && !shown && !ended.current, dt => {
    elRef.current += dt; setEl(elRef.current);
    if (time && elRef.current >= time) timeUp();
  });
  const others = (qq: ChoQ, except: string) => choAnswers(dict, qq).filter(w => w !== except).slice(0, 3);
  const timeUp = () => { const q = cur; if (!q || shown || doneQ.current === idx || ended.current) return; doneQ.current = idx; sfx('error'); const o = others(q, q.w); next(false, `시간 초과! 정답: ${q.w}${o.length ? ` (${o.join(', ')}도 정답)` : ''}`); };
  const submit = (text: string) => {
    const q = cur;
    if (!q || shown || doneQ.current === idx || beat.busy() || ended.current) return;
    const w = choAnswer(dict, q, text);
    if (!w) {
      sfx('error');
      const typed = text.replace(/\s+/g, '');
      const inDict = lookup(dictOf(dict), text);
      setMsg({ t: inDict ? `땡! ${qw(inDict.w, eun)} 초성이 달라요.` : `땡! ${qw(typed, eun)} 사전에 없어요.`, k: 'bad' });
      return;
    }
    rightRef.current += 1; setRight(rightRef.current); sumRef.current += choAnswerPay(time, elRef.current, hint); onSeat(choPay(sumRef.current)); cornerCard();
    next(true, `정답! ${ieyo(`「${w.w}」`)}${w.w !== q.w ? ` (출제 단어: ${q.w})` : ''}`);
  };
  const pass = () => { const q = cur; if (!q || shown || doneQ.current === idx || ended.current) return; const o = others(q, q.w); next(false, `넘겼어요. 정답: ${q.w}${o.length ? ` (${o.join(', ')}도 정답)` : ''}`); };
  const q = cur;
  if (!q) return null;
  const boxes = shown ? [...q.w] : choBoxes(q, hint, time, el);
  return (
    <div className="wd-play">
      <div className="wd-hud">
        <span className="chip">{idx + 1} / {qs.length}</span>
        <span className="chip">정답 <b>{right}</b></span>
        {time ? <TimeBar left={shown ? 0 : time - el} full={time} /> : <span className="chip">시간 무제한</span>}
      </div>
      <div className="wd-cho">
        {boxes.map((c, i) => <span key={`${idx}:${i}`} className={'wd-chobox' + (shown ? (shown.ok ? ' ok' : ' miss') : '') + (c !== q.cho[i] && !shown ? ' open' : '')}>{c}</span>)}
      </div>
      <div className={'wd-msg ' + (shown ? (shown.ok ? 'ok' : 'bad') : msg.k)}>{shown ? shown.text : msg.t || `${q.w.length}글자 ${DICT_WORD[dict]}`}</div>
      <WordInput onSubmit={submit} disabled={!!shown} placeholder="정답을 입력" />
      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        <button className="btn small" disabled={!!shown} onClick={pass}>넘기기</button>
        <button className="btn small" onClick={() => finish(true)}>그만두기</button>
      </div>
    </div>
  );
}
const DICT_WORD: Record<DictId, string> = { mon: '포켓몬 이름', move: '기술 이름' };
