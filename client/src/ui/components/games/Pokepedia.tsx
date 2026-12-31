// 포케피디아 (the Game Corner's 퍼즐 게임기): open covered hints, guess the Pokemon. Rules: game/games/pokepedia.ts.
// Progress is kept on this device (localStorage, per account): the day's daily and one open 자유 puzzle.
import { useEffect, useMemo, useRef, useState } from 'react';
import './pokepedia.css';
import { useApp } from '../../store';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { today } from '../../../game/tp';
import { startPlay } from '../../../game/games/common';
import { iconUrl, koSpecies, koType, species, TYPES } from '../../../game/dex';
import {
  BALL_NAME, CELLS, chartCells, DEX_HINTS, dexHint, evoHint, exactGuess, genderText, giveUp, guess, HINT_EVO_AFTER, HINT_EVO_BEFORE,
  newPedia, openHint, pediaGrade, pediaPay, pediaScore, poolOf, searchNames, untilTomorrow, type PediaState,
} from '../../../game/games/pokepedia';
import { ItemIcon, TypeBadge } from '../bits';
import { TypeIcon } from '../TypeIcon';
import { Sprite } from '../Sprite';
import { Kbd } from '../Kbd';
import { GameFrame, useSeat, cornerResult, cornerCard, payRound, PRACTICE } from './frame';

type Mode = 'daily' | 'free';
const load = <T,>(k: string): T | null => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : null; } catch { return null; } };
const save = (k: string, v: unknown) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: this tab only */ } };
const GEN_KEY = 'pt:pp:gens';
const genLabel = (g: readonly number[] = []) => (g.length ? `${g.join(' · ')}세대` : '전체 세대');

export function PokepediaGame({ onClose }: { onClose: () => void }) {
  const user = useApp(s => s.account?.username ?? 'local');
  const day = useMemo(() => today(), []); // the daily is the day the window opened
  const dailyKey = `pt:pp:${user}:daily:${day}`, freeKey = `pt:pp:${user}:free`;
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('pt:pp:mode') === 'free' ? 'free' : 'daily'));
  const [daily, setDaily] = useState<PediaState>(() => load<PediaState>(dailyKey) ?? newPedia('daily', day));
  const [free, setFree] = useState<PediaState | null>(() => load<PediaState>(freeKey));
  const [gens, setGens] = useState<number[]>(() => load<number[]>(GEN_KEY) ?? []);
  const [note, setNote] = useState('');
  const [asking, setAsking] = useState(false); // 정답 보기: the confirm
  const st = mode === 'daily' ? daily : free;
  const set = (s: PediaState) => {
    if (s.mode === 'daily') { setDaily(s); save(dailyKey, s); } else { setFree(s); save(freeKey, s.done ? null : s); }
  };
  const playing = !!st && !st.done && !!st.counted;
  // nothing is staked; a puzzle under way keeps the window open (its own 「정답 보기」 ends it)
  useSeat('pokepedia', playing ? 0 : null);
  useEffect(() => { localStorage.setItem('pt:pp:mode', mode); setNote(''); setAsking(false); }, [mode]);

  /** The first hint or guess of a puzzle counts it as a play. */
  const counted = (s: PediaState): PediaState => {
    if (s.counted) return s;
    updateSlot(x => startPlay(x.meta, 'pokepedia'));
    return { ...s, counted: true };
  };
  const finish = (s: PediaState) => {
    if (s.done === 'solved') {
      const pay = pediaPay(s);
      const { paid, free: practice } = payRound('pokepedia', pay, true);
      cornerResult(paid, 0, practice);
      s = { ...s, paid };
      setNote(practice ? PRACTICE.trim() : '');
    } else { cornerResult(0); setNote(''); }
    set(s);
  };
  const open = (i: number) => {
    if (!st || st.done || st.opened.includes(i)) return;
    cornerCard();
    set(openHint(counted(st), i));
  };
  const tryGuess = (id: string) => {
    if (!st || st.done) return;
    const s = guess(counted(st), id);
    if (s.done) { sfx('level'); finish(s); } else { sfx('error'); set(s); setNote(`${koSpecies(id)}: 아니에요.`); }
  };
  const quit = () => { if (st && !st.done) { setAsking(false); finish(giveUp(counted(st))); } };
  const startFree = () => {
    save(GEN_KEY, gens);
    const s = newPedia('free', day, gens);
    setNote(''); setFree(s); save(freeKey, null); sfx('confirm');
  };

  return (
    <GameFrame id="pokepedia" onClose={onClose} wide quit={{ text: '여기서 그만둘까요?\n연 힌트와 점수는 저장돼서, 다음에 이어서 풀 수 있어요.', on: onClose }}>
      <div className="pp-top">
        <div className="pp-modes" role="tablist">
          {(['daily', 'free'] as const).map(m => (
            <button key={m} className={'btn small' + (mode === m ? ' primary' : '')} disabled={playing && mode !== m} onClick={() => setMode(m)}>{m === 'daily' ? '데일리' : '자유'}</button>
          ))}
        </div>
        {st && <span className="pp-score">점수 <b>{pediaScore(st)}</b></span>}
        {st?.mode === 'free' && <span className="chip">{genLabel(st.gens)}</span>}
        {st && !st.done && (asking
          ? <span className="pp-ask">추론을 그만두고 정답을 볼까요? <button className="btn small primary" onClick={quit}>정답 보기</button> <button className="btn small" onClick={() => setAsking(false)}>계속 풀기</button></span>
          : <button className="btn small pp-giveup" onClick={() => setAsking(true)}>{playing ? '정답 보기 (그만두기)' : '정답 보기'}</button>)}
      </div>
      {mode === 'free' && !free
        ? <GenPicker gens={gens} setGens={setGens} onStart={startFree} />
        : st && <Board st={st} note={note} onOpen={open} onGuess={tryGuess}
          after={st.mode === 'daily'
            ? <span className="muted">오늘의 문제 완료! 다음 문제까지 {untilTomorrow()} 남았어요.</span>
            : <div className="col" style={{ gap: 6, alignItems: 'center' }}>
              <GenChips gens={gens} setGens={setGens} />
              <button className="btn primary" data-numkeys onClick={startFree}><Kbd k="1" />다음 문제</button>
            </div>} />}
    </GameFrame>
  );
}

function GenChips({ gens, setGens }: { gens: number[]; setGens: (g: number[]) => void }) {
  const flip = (g: number) => setGens(gens.includes(g) ? gens.filter(x => x !== g) : [...gens, g].sort((a, b) => a - b));
  return (
    <div className="pp-gens">
      <button className={'btn small' + (!gens.length ? ' primary' : '')} onClick={() => setGens([])}>전체</button>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(g => <button key={g} className={'btn small' + (gens.includes(g) ? ' primary' : '')} onClick={() => flip(g)}>{g}세대</button>)}
    </div>
  );
}
function GenPicker({ gens, setGens, onStart }: { gens: number[]; setGens: (g: number[]) => void; onStart: () => void }) {
  return (
    <div className="col pp-start">
      <b>출제 세대</b>
      <span className="muted">여러 개를 고를 수 있어요. 고르지 않으면 모든 세대에서 나와요. 리전폼은 원종과 같은 세대예요.</span>
      <GenChips gens={gens} setGens={setGens} />
      <span className="muted">후보 {poolOf(gens).length.toLocaleString()}마리</span>
      <button className="btn primary" data-numkeys onClick={onStart}><Kbd k="1" />시작</button>
    </div>
  );
}

function Board({ st, note, onOpen, onGuess, after }: { st: PediaState; note: string; onOpen: (i: number) => void; onGuess: (id: string) => void; after: React.ReactNode }) {
  const done = !!st.done;
  const shown = (i: number) => done || st.opened.includes(i);
  const ans = st.answer;
  const sp = species(ans);
  const [faintNote, setFaintNote] = useState('');
  const charts = useMemo(() => TYPES.map((t, i) => ({ t, i, ...chartCells(ans, t) })), [ans]);
  const score = pediaScore(st);
  const grade = pediaGrade(score);
  return (
    <div className="pp-board">
      {st.wrong.length > 0 && <WrongRow wrong={st.wrong} />}
      <div className="pp-main">
        <div className="pp-hero">
          <EvoArrow side="before" value={shown(HINT_EVO_BEFORE) ? evoHint(ans, HINT_EVO_BEFORE) : null} onOpen={() => onOpen(HINT_EVO_BEFORE)} late={done && !st.opened.includes(HINT_EVO_BEFORE)} />
          <div className={'pp-pic' + (done ? ' open' : '')}>
            {done ? <Sprite species={ans} size={112} /> : <span className="pp-q">?</span>}
            {st.done === 'solved' && <span className="pp-badge">정답!</span>}
          </div>
          <EvoArrow side="after" value={shown(HINT_EVO_AFTER) ? evoHint(ans, HINT_EVO_AFTER) : null} onOpen={() => onOpen(HINT_EVO_AFTER)} late={done && !st.opened.includes(HINT_EVO_AFTER)} />
        </div>
        {done && (
          <div className="pp-answer">
            <b className="pp-name">{koSpecies(ans)}</b>
            <span className="row" style={{ gap: 4 }}>{sp.types.map(t => <TypeBadge key={t} type={t} />)}</span>
            {st.done === 'solved'
              ? <span className="pp-result"><ItemIcon id={grade} size={28} /> {score}회 만에 성공! <b>{BALL_NAME[grade]}</b>{st.paid ? ` · ${st.paid.toLocaleString()} TP` : ''}</span>
              : <span className="pp-result">다음엔 맞출 수 있을 거예요!</span>}
            {after}
          </div>
        )}
        <div className="pp-dex">
          {DEX_HINTS.map(h => (
            <button key={h.i} className={'pp-cell' + (shown(h.i) ? ' open' : '') + (done && !st.opened.includes(h.i) ? ' pp-late' : '')} disabled={shown(h.i)} onClick={() => onOpen(h.i)}>
              <span className="pp-lab">{h.label}</span>
              <span className="pp-val">{shown(h.i) ? (h.i === 25 ? <Gender id={ans} /> : dexHint(ans, h.i)) : '?'}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="pp-chart">
        <b>타입 상성표 <span className="muted" style={{ fontWeight: 400, fontSize: 11 }}>(이 타입의 공격을 받을 때)</span></b>
        {CELLS.map(c => (
          <div key={c} className="pp-row">
            <span className="pp-mult">x{c}</span>
            <div className="pp-icons">
              {charts.filter(x => shown(x.i) && x.cells.includes(c)).map(x => (
                <button key={x.t} className={'pp-ti' + (x.varies ? ' faint' : '') + (done && !st.opened.includes(x.i) ? ' pp-late' : '')} onClick={() => x.varies && setFaintNote(koType(x.t))} title={x.varies ? '특성에 따라 달라짐' : undefined}>
                  <TypeIcon type={x.t} scale={1.25} />
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="pp-row unknown">
          <span className="pp-mult">미확인</span>
          <div className="pp-icons">
            {charts.filter(x => !shown(x.i)).map(x => (
              <button key={x.t} className="pp-ti pick" onClick={() => onOpen(x.i)} title="눌러서 열기"><TypeIcon type={x.t} scale={1.25} /></button>
            ))}
            {charts.every(x => shown(x.i)) && <span className="muted">모든 타입을 확인했습니다.</span>}
          </div>
        </div>
        {faintNote && <span className="muted pp-faintnote">{faintNote}: 특성에 따라 달라짐 (정답이 가질 수 있는 특성에 따라 배율이 달라요)</span>}
      </div>
      {!done && <GuessBox st={st} onGuess={onGuess} />}
      {note && <span className="pp-note">{note}</span>}
    </div>
  );
}

function Gender({ id }: { id: string }) {
  const g = genderText(id);
  return (
    <span className="pp-gender">
      {g.male !== null && <i className="pp-gbar"><i style={{ width: `${g.male}%` }} /></i>}
      {g.text}
    </span>
  );
}
function EvoArrow({ side, value, onOpen, late }: { side: 'before' | 'after'; value: string | null; onOpen: () => void; late: boolean }) {
  const none = value === '✕';
  return (
    <button className={'pp-evo ' + side + (value ? ' open' : '') + (none ? ' none' : '') + (late ? ' pp-late' : '')} disabled={!!value} onClick={onOpen}>
      <span className="pp-lab">{side === 'before' ? '진화 전' : '진화 후'}</span>
      <span className="pp-arrow">{none ? '✕' : '→'}</span>
      <span className="pp-val">{value === null ? '?' : none ? '' : value.split(' / ').map((l, i) => <span key={i}>{l}</span>)}</span>
    </button>
  );
}
function WrongRow({ wrong }: { wrong: string[] }) {
  const [all, setAll] = useState(false);
  const list = wrong.slice().reverse();
  const cut = all ? list : list.slice(0, 5);
  return (
    <div className="pp-wrong">
      <span className="pp-lab">오답</span>
      {cut.map((id, i) => <span key={i} className="pp-wchip"><img src={iconUrl(id)} alt="" className="px" />{koSpecies(id)}</span>)}
      {list.length > 5 && <button className="btn small" onClick={() => setAll(!all)}>{all ? '접기' : `모두 보기 (${list.length})`}</button>}
    </div>
  );
}

function GuessBox({ st, onGuess }: { st: PediaState; onGuess: (id: string) => void }) {
  const [text, setText] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const [hi, setHi] = useState(0);
  const [nav, setNav] = useState(false); // moved through the list with the arrow keys = a pick
  const [msg, setMsg] = useState('');
  const pool = useMemo(() => poolOf(st.gens ?? []), [st.gens]);
  const list = useMemo(() => (pick ? [] : searchNames(text, pool, 12)), [text, pool, pick]);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { setHi(0); setNav(false); }, [text]);
  const submit = (id: string | null) => {
    if (!id) { setMsg(text.trim() ? '목록에서 이름을 골라 주세요.' : ''); return; }
    onGuess(id); setText(''); setPick(null); setMsg(''); ref.current?.focus();
  };
  const choose = (id: string) => { setPick(id); setText(koSpecies(id)); ref.current?.focus(); };
  const key = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' && list.length) { e.preventDefault(); setHi(h => (nav ? Math.min(list.length - 1, h + 1) : 0)); setNav(true); }
    else if (e.key === 'ArrowUp' && list.length) { e.preventDefault(); setHi(h => Math.max(0, h - 1)); setNav(true); }
    else if (e.key === 'Enter') { e.preventDefault(); submit(pick ?? (nav ? list[hi] ?? null : exactGuess(text, pool))); }
  };
  return (
    <div className="pp-guess">
      <div className="row" style={{ gap: 6 }}>
        <input ref={ref} className="pp-input" value={text} placeholder="포켓몬 이름 (초성 ㅍㅋㅊ도 돼요)" autoComplete="off"
          onChange={e => { setText(e.target.value); setPick(null); setMsg(''); }} onKeyDown={key} />
        <button className="btn primary" disabled={!text.trim()} onClick={() => submit(pick ?? exactGuess(text, pool))}>추측</button>
      </div>
      {list.length > 0 && (
        <div className="pp-list" role="listbox">
          {list.map((id, i) => (
            <button key={id} className={'pp-opt' + (nav && i === hi ? ' hi' : '')} onClick={() => choose(id)}>
              <img src={iconUrl(id)} alt="" className="px" />{koSpecies(id)}
            </button>
          ))}
        </div>
      )}
      {msg && <span className="muted">{msg}</span>}
      <span className="muted pp-tip">힌트 하나, 추측 한 번마다 1점. 맞히면 점수로 볼 등급을 받아요(7점 이하 마스터볼). ↑↓로 고르고 Enter로 추측.</span>
    </div>
  );
}
