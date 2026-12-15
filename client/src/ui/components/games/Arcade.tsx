// Game Corner arcade games: 볼토리 뒤집기, 짝 맞추기, 포켓몬 레이스, 도감 하이로우 (rules in game/games/).
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpecies } from '../../../game/dex';
import { noteStat } from '../../../game/stats';
import { blockedWhy, gamesToday, isPractice, payOut, practiceNow, startPlay } from '../../../game/games/common';
import { vfBoard, vfCleared, vfCoins, vfHints, vfNextLevel, vfTp, type Card } from '../../../game/games/voltorb';
import { memDeck, memPrize, MEM_STAKE, MEM_PAIRS } from '../../../game/games/memory';
import { formWord, makeRace, RACE_BETS, RACE_LEN, runRace, type Runner } from '../../../game/games/race';
import { hlPot, HL_MAX, HL_STAKE, judge, randomMon, randomStat, statOf, STAT_KO, type Stat } from '../../../game/games/highlow';
import { Sprite } from '../Sprite';
import { GameFrame, useMeta, useSeat, cornerResult, cornerCard, payRound, PRACTICE } from './frame';

// ---- 볼토리 뒤집기 ----
export function VoltorbFlip({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const level = gamesToday(meta).vf ?? 1;
  const [board, setBoard] = useState<Card[] | null>(null);
  const [open, setOpen] = useState<boolean[]>([]);
  const [memo, setMemo] = useState<number[][]>([]); // per cell: marks 0 (voltorb), 1, 2, 3
  const [memoOn, setMemoOn] = useState(false);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);
  const hints = useMemo(() => (board ? vfHints(board) : null), [board]);
  // the moment between the last flip and the result: no more flips, no new board yet
  const [ending, setEnding] = useState<'won' | 'lost' | null>(null);
  const endTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(endTimer.current), []);
  const coins = board ? vfCoins(board, open) : 0;
  // Closing the window mid-board = 그만두기 (the coins so far). A voltorb already flipped pays nothing.
  // As in HGSS, quitting drops the level like a lost board: to the number of cards flipped, if that is lower.
  const flippedNow = board ? open.filter((x, i) => x && board[i]! > 0).length : 0;
  useSeat('voltorb', board && !done ? (ending === 'lost' ? 0 : vfTp(coins)) : null, board && !done ? (flippedNow ? vfNextLevel(level, false, flippedNow) : level) : undefined);
  const start = () => {
    const why = blockedWhy(meta, 'voltorb');
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'voltorb'));
    const b = vfBoard(level);
    setBoard(b); setOpen(b.map(() => false)); setMemo(b.map(() => [])); setDone(false); setEnding(null);
    setMsg(`레벨 ${level}. 1·2·3 카드를 뒤집자! (찌리리공 조심)`);
    sfx('confirm');
  };
  const end = (won: boolean, quit = false, o: boolean[] = open) => {
    if (!board) return;
    const flipped = o.filter((x, i) => x && board[i]! > 0).length;
    const pay = won || quit ? vfTp(vfCoins(board, o)) : 0;
    let paid = 0, free = false;
    updateSlot(s => {
      free = isPractice(s.meta, 'voltorb');
      if (pay) paid = payOut(s.meta, 'voltorb', pay);
      if (won) noteStat(s.meta, 'clear:voltorb');
      const g = gamesToday(s.meta); s.meta.games = g;
      g.vf = quit && !flipped ? level : vfNextLevel(level, won, flipped); // a quit drops like a lost board (HGSS); nothing flipped = nothing lost
    });
    setOpen(board.map(() => true)); setDone(true); setEnding(null);
    if (won) { cornerResult(paid, 0, free); setMsg(`클리어!${free ? PRACTICE : ` ${paid.toLocaleString()} TP를 얻었다.`} 다음은 레벨 ${Math.min(8, level + 1)}!`); }
    else if (quit) { cornerResult(paid, 0, free && pay > 0); setMsg((free ? `그만뒀다.${PRACTICE}` : `그만두고 ${paid.toLocaleString()} TP를 받았다.`) + (vfNextLevel(level, false, flipped) < level ? ` (레벨 ${vfNextLevel(level, false, flipped)})` : '')); }
    else { cornerResult(0); setMsg(`찌리리공이 터졌다! 이번 판은 0 TP… (레벨 ${vfNextLevel(level, false, flipped)})`); }
  };
  const flip = (i: number) => {
    if (!board || done || ending || open[i]) return;
    if (memoOn) return;
    const next = open.slice(); next[i] = true; setOpen(next);
    const c = board[i]!;
    // the level moves at once, so closing the window during the reveal changes nothing
    const lvl = (n: number) => updateSlot(s => { const g = gamesToday(s.meta); s.meta.games = g; g.vf = n; });
    if (c === 0) { lvl(vfNextLevel(level, false, next.filter((x, k) => x && board[k]! > 0).length)); setEnding('lost'); endTimer.current = setTimeout(() => end(false, false, next), 350); return; }
    cornerCard(); if (c > 1) sfx('statup');
    if (vfCleared(board, next)) { lvl(vfNextLevel(level, true, next.filter((x, k) => x && board[k]! > 0).length)); setEnding('won'); endTimer.current = setTimeout(() => end(true, false, next), 300); }
  };
  const mark = (i: number, n: number) => setMemo(m => m.map((x, k) => (k === i ? (x.includes(n) ? x.filter(y => y !== n) : [...x, n]) : x)));
  const [memoCell, setMemoCell] = useState<number | null>(null);
  return (
    <GameFrame id="voltorb" onClose={onClose}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className="chip">레벨 {level}</span>
        {board && !done && <span className="chip">이번 판 {coins.toLocaleString()} 코인</span>}
      </div>
      {board && hints ? (
        <div className="vf-board">
          {[0, 1, 2, 3, 4].map(y => (
            <div key={y} className="vf-row">
              {[0, 1, 2, 3, 4].map(x => {
                const i = y * 5 + x, c = board[i]!;
                return (
                  <button key={x} className={'vf-cell' + (open[i] ? ' open' : '') + (open[i] && c === 0 ? ' boom' : '') + (memoCell === i ? ' sel' : '')}
                    onClick={() => (memoOn ? setMemoCell(i) : flip(i))}>
                    {open[i] ? (c === 0 ? <Sprite species="voltorb" size={30} /> : <b>{c}</b>) : <span className="vf-memo">{memo[i]?.sort().map(n => <i key={n}>{n === 0 ? '●' : n}</i>)}</span>}
                  </button>
                );
              })}
              <div className="vf-hint"><b>{hints.rows[y]!.sum}</b><span>● {hints.rows[y]!.volt}</span></div>
            </div>
          ))}
          <div className="vf-row">
            {hints.cols.map((h, x) => <div key={x} className="vf-hint"><b>{h.sum}</b><span>● {h.volt}</span></div>)}
            <div className="vf-hint blank" />
          </div>
        </div>
      ) : <div className="muted" style={{ textAlign: 'center', padding: 20 }}>카드 25장 중 2와 3을 모두 뒤집으면 클리어. 줄마다 합계와 찌리리공(●) 수가 적혀 있다.</div>}
      <b style={{ textAlign: 'center' }}>{msg}</b>
      {board && !done && (
        <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className={'btn small' + (memoOn ? ' primary' : '')} onClick={() => { setMemoOn(v => !v); setMemoCell(null); }}>메모 {memoOn ? '켜짐' : '꺼짐'}</button>
          {memoOn && memoCell !== null && [0, 1, 2, 3].map(n => <button key={n} className="btn small" onClick={() => mark(memoCell, n)}>{n === 0 ? '● 찌리리공' : n}</button>)}
          <button className="btn small" disabled={!!ending} onClick={() => { if (coins || confirm('아무것도 받지 못하고 그만둘까요? 레벨이 내려갈 수 있어요.')) end(false, true); }}>{coins ? `그만두고 ${coins.toLocaleString()} TP 받기` : '그만두기'}</button>
        </div>
      )}
      {(!board || done) && <button className="btn primary" data-numkeys onClick={start}>{board ? '한 판 더' : '시작'}</button>}
    </GameFrame>
  );
}

// ---- 짝 맞추기 ----
export function MemoryGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [deck, setDeck] = useState<string[] | null>(null);
  const [got, setGot] = useState<boolean[]>([]);
  const [up, setUp] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [msg, setMsg] = useState(`${MEM_STAKE} TP를 내고 ${MEM_PAIRS}쌍을 모두 맞히자.`);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const done = !!deck && got.every(Boolean);
  // Closing mid-game: the prize so far, in proportion to the pairs found.
  const found = got.filter(Boolean).length / 2;
  useSeat('memory', deck && !done ? Math.floor(memPrize(misses) * found / MEM_PAIRS) : null);
  const start = () => {
    const why = blockedWhy(meta, 'memory', MEM_STAKE);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'memory', MEM_STAKE));
    const d = memDeck();
    setDeck(d); setGot(d.map(() => false)); setUp([]); setMisses(0); setMsg('카드를 두 장씩 뒤집자.');
    sfx('confirm');
  };
  const tap = (i: number) => {
    if (!deck || busy.current || got[i] || up.includes(i) || done) return;
    const u = [...up, i];
    setUp(u);
    cornerCard();
    if (u.length < 2) return;
    busy.current = true;
    const [a, b] = u as [number, number];
    setTimeout(() => {
      if (!alive.current) return;
      busy.current = false;
      setUp([]);
      if (deck[a] === deck[b]) {
        const g = got.slice(); g[a] = g[b] = true; setGot(g);
        sfx('buy');
        if (g.every(Boolean)) {
          const { paid, free } = payRound('memory', memPrize(misses));
          cornerResult(paid, MEM_STAKE, free);
          setMsg(`다 맞혔다! 틀린 횟수 ${misses}번` + (free ? PRACTICE : ` → ${paid.toLocaleString()} TP`));
        } else setMsg(`${koSpecies(deck[a]!)} 짝 성공!`);
      } else { setMisses(m => m + 1); setMsg('짝이 아니다…'); }
    }, deck[a] === deck[b] ? 300 : 800);
  };
  return (
    <GameFrame id="memory" onClose={onClose}>
      {deck ? (
        <div className="mem-grid">
          {deck.map((id, i) => (
            <button key={i} className={'mem-card' + (got[i] || up.includes(i) ? ' up' : '') + (got[i] ? ' got' : '')} onClick={() => tap(i)}>
              {got[i] || up.includes(i) ? <Sprite species={id} size={44} /> : <span>?</span>}
            </button>
          ))}
        </div>
      ) : null}
      <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
        {deck && <span className="chip">틀린 횟수 {misses} · 지금 상금 {memPrize(misses)} TP</span>}
      </div>
      <b style={{ textAlign: 'center' }}>{msg}</b>
      {(!deck || done) && <button className="btn primary" data-numkeys onClick={start}>{(deck ? '한 판 더' : '시작') + (practiceNow(meta, 'memory') ? PRACTICE : ` (${MEM_STAKE} TP)`)}</button>}
    </GameFrame>
  );
}

// ---- 포켓몬 레이스 ----
export function RaceGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [field, setField] = useState<Runner[]>(() => makeRace());
  const [pick, setPick] = useState<number | null>(null);
  const [bet, setBet] = useState<number>(RACE_BETS[0]);
  const [pos, setPos] = useState<number[]>([0, 0, 0, 0, 0]);
  const [state, setState] = useState<'bet' | 'run' | 'done'>('bet');
  const [msg, setMsg] = useState('1등을 맞힐 포켓몬을 고르자.');
  const timer = useRef<ReturnType<typeof setInterval>>();
  const [owed, setOwed] = useState(0); // the payout of a race still running (paid if the window closes first)
  useEffect(() => () => clearInterval(timer.current), []);
  useSeat('race', state === 'run' ? owed : null);
  const go = () => {
    if (pick === null) return setMsg('먼저 포켓몬을 고르자.');
    const why = blockedWhy(meta, 'race', bet);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'race', bet));
    const { ticks, winner } = runRace(field);
    setOwed(winner === pick ? bet * field[winner]!.odds : 0);
    setState('run'); setMsg('출발!'); sfx('confirm');
    let k = 0;
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      k++;
      if (k >= ticks.length) {
        clearInterval(timer.current);
        setPos(ticks[ticks.length - 1]!);
        const r = field[winner]!;
        if (winner === pick) {
          const { paid, free } = payRound('race', bet * r.odds);
          cornerResult(paid, bet, free); setMsg(`${koSpecies(r.id)}, 1등!` + (free ? ` 맞혔다!${PRACTICE}` : ` ${paid.toLocaleString()} TP를 받았다!`));
        } else { cornerResult(0); setMsg(`1등은 ${koSpecies(r.id)}… 다음엔 맞히자.`); }
        setState('done');
        return;
      }
      setPos(ticks[k]!);
    }, 60);
  };
  const next = () => { setField(makeRace()); setPick(null); setPos([0, 0, 0, 0, 0]); setState('bet'); setMsg('1등을 맞힐 포켓몬을 고르자.'); };
  return (
    <GameFrame id="race" onClose={onClose}>
      <div className="race-track">
        {field.map((r, i) => (
          <button key={r.id} className={'race-lane' + (pick === i ? ' pick' : '')} disabled={state !== 'bet'} onClick={() => setPick(i)}>
            <span className="race-info"><b>{koSpecies(r.id)}</b><span>×{r.odds.toFixed(1)} · {formWord(r.form)}</span></span>
            <span className="race-run">
              <span className="race-mon" style={{ left: `calc(${Math.min(100, (pos[i]! / RACE_LEN) * 100)}% - ${Math.min(100, (pos[i]! / RACE_LEN) * 100) * 0.36}px)` }}><Sprite species={r.id} size={36} /></span>
            </span>
          </button>
        ))}
      </div>
      <b style={{ textAlign: 'center' }}>{msg}</b>
      {state === 'bet' && (
        <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
          <div className="tabs">{RACE_BETS.map(b => <button key={b} className={'tab' + (bet === b ? ' on' : '')} onClick={() => setBet(b)}>{b}</button>)}</div>
          <button className="btn primary" data-numkeys onClick={go} disabled={pick === null}>{pick === null ? '포켓몬 고르기' : `${koSpecies(field[pick]!.id)}에 ` + (practiceNow(meta, 'race') ? '걸기' + PRACTICE : `${bet} TP`)}</button>
        </div>
      )}
      {state === 'done' && <button className="btn primary" data-numkeys onClick={next}>다음 레이스</button>}
    </GameFrame>
  );
}

// ---- 도감 하이로우 ----
export function HighLow({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [cur, setCur] = useState<{ mon: string; stat: Stat } | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [streak, setStreak] = useState(0);
  const [msg, setMsg] = useState(`${HL_STAKE} TP를 내고 시작. 맞힐수록 상금이 불어난다.`);
  const [over, setOver] = useState(true);
  // Closing the window pays the pot only while the answer is on screen (the same moment the cash-out button shows);
  // once the next question is up, leaving counts as a wrong guess.
  useSeat('highlow', !over ? (shown && streak ? hlPot(streak) : 0) : null);
  const start = () => {
    const why = blockedWhy(meta, 'highlow', HL_STAKE);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'highlow', HL_STAKE));
    const mon = randomMon();
    setCur({ mon, stat: randomStat() }); setNext(randomMon(Math.random, mon)); setShown(false); setStreak(0); setOver(false);
    setMsg('다음 포켓몬은 더 높을까, 낮을까?'); sfx('confirm');
  };
  const guess = (g: 'high' | 'low') => {
    if (!cur || !next || shown || over) return;
    setShown(true);
    const res = judge(statOf(cur.mon, cur.stat), statOf(next, cur.stat), g);
    if (res === 'wrong') { cornerResult(0); setMsg(`틀렸다! 상금이 사라졌다…`); setOver(true); return; }
    const s = res === 'right' ? streak + 1 : streak;
    setStreak(s);
    sfx(res === 'right' ? 'statup' : 'select');
    if (s >= HL_MAX) { cash(s); return; }
    setMsg(res === 'tie' ? '같다! 이번은 넘어간다.' : `정답! 지금 상금 ${hlPot(s)} TP`);
  };
  const advance = () => {
    if (!next || !cur) return;
    const stat = randomStat();
    setCur({ mon: next, stat }); setNext(randomMon(Math.random, next)); setShown(false);
    setMsg('다음 포켓몬은 더 높을까, 낮을까?');
  };
  const cash = (s = streak) => {
    const { paid, free } = payRound('highlow', hlPot(s));
    cornerResult(paid, HL_STAKE, free && s > 0); setMsg(`${s}연속 정답!` + (free ? PRACTICE : ` ${paid.toLocaleString()} TP를 받았다.`)); setOver(true);
  };
  return (
    <GameFrame id="highlow" onClose={onClose}>
      {cur && next ? (
        <div className="hl-board">
          <div className="hl-card"><Sprite species={cur.mon} size={80} /><b>{koSpecies(cur.mon)}</b><span>{STAT_KO[cur.stat]} <b className="num">{statOf(cur.mon, cur.stat)}</b></span></div>
          <div className="hl-vs">VS</div>
          <div className={'hl-card' + (shown ? '' : ' hidden')}>{shown ? <><Sprite species={next} size={80} /><b>{koSpecies(next)}</b><span>{STAT_KO[cur.stat]} <b className="num">{statOf(next, cur.stat)}</b></span></> : <><span style={{ fontSize: 40 }}>?</span><span>{STAT_KO[cur.stat]}</span></>}</div>
        </div>
      ) : null}
      {cur && <div className="row" style={{ justifyContent: 'center' }}><span className="chip">{streak}연속 · 상금 {streak ? hlPot(streak) : 0} TP</span></div>}
      <b style={{ textAlign: 'center' }}>{msg}</b>
      {!over && !shown && <div className="row" data-numkeys style={{ gap: 8, justifyContent: 'center' }}><button className="btn primary" onClick={() => guess('high')}>▲ 높다</button><button className="btn primary" onClick={() => guess('low')}>▼ 낮다</button></div>}
      {!over && shown && <div className="row" data-numkeys style={{ gap: 8, justifyContent: 'center' }}><button className="btn primary" onClick={advance}>계속</button>{streak > 0 && <button className="btn" onClick={() => cash()}>{hlPot(streak)} TP 받고 그만두기</button>}</div>}
      {over && <button className="btn primary" data-numkeys onClick={start}>{(cur ? '새로 시작' : '시작') + (practiceNow(meta, 'highlow') ? PRACTICE : ` (${HL_STAKE} TP)`)}</button>}
    </GameFrame>
  );
}
