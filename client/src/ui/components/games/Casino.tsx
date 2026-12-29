import { howtoOpen } from '../bits';
// Game Corner chance tables: 몬스터볼 룰렛, 메타몽 주사위 and the 기라티나 하강 machine (rules in game/games/wheel.ts,
// sicbo.ts, crash.ts).
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { gfxLevel } from '../../gfx';
import { useApp } from '../../store';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { blockedWhy, practiceNow, startPlay } from '../../../game/games/common';
import { BALL_KO, ballOf, betLabel, betMult, colourOf, spinWheel, wheelPay, WHEEL_BALLS, WHEEL_DOZENS, WHEEL_ORDER, WHEEL_OUTSIDE } from '../../../game/games/wheel';
import { rollDice, sicLabel, sicMult, sicPay, TOTAL_MULT, type Dice } from '../../../game/games/sicbo';
import { crashBack, crashPay, crashPoint, CRASH_BETS, CRASH_MAX, multAt, refundRate, timeOf } from '../../../game/games/crash';
import { DICE_MS, WHEEL_MS } from '../../../game/games/tableMotion';
import { CHIPS, ChipPicker } from './Stake';
import { itemSrcs } from '../../assets';
import { ItemIcon } from '../bits';
import { Sprite } from '../Sprite';
import { mini } from '../../miniFx';
import { GameFrame, useMeta, useSeat, cornerResult, payRound, PRACTICE } from './frame';

// The tables as solids (Casino3d.tsx), where the device draws them (그래픽 「보통」 and up); else the flat pictures below.
const solid = () => import('./Casino3d');
const WheelStage = lazy(() => solid().then(m => ({ default: m.WheelStage }))), DiceStage = lazy(() => solid().then(m => ({ default: m.DiceStage })));
type Solid = Awaited<ReturnType<typeof solid>>;
function useSolid() {
  const s = useApp(a => a.settings), [on, setOn] = useState(() => gfxLevel() >= 1 && !s.lowFx), [kit, setKit] = useState<Solid | null>(null);
  useEffect(() => { if (!on) return; let k: Solid | null = null, gone = false; void solid().then(m => { if (gone) return; k = m; setKit(m); }, () => setOn(false)); return () => { gone = true; k?.freeChips(); }; }, [on]);
  const fail = useCallback(() => setOn(false), []);
  return { on, still: !!s.reduceMotion, fail, pic: on && kit ? kit.chipPic : null };
}
type Bets = Record<string, number>;
const total = (b: Bets) => Object.values(b).reduce((a, v) => a + v, 0);

/** Chips on a table: the chip picked, the bets, the last spin's bets (같은 베팅 다시). No table limit (free stakes):
 *  only the TP held (practice rounds have none). */
function useChips() {
  const meta = useMeta();
  const [chip, setChip] = useState<number>(CHIPS[1]);
  const [bets, setBets] = useState<Bets>({});
  const [last, setLast] = useState<Bets>({});
  const room = (b: Bets, practice: boolean) => (practice ? Infinity : (meta.tp ?? 0) - total(b));
  const add = (key: string, practice: boolean) => setBets(b => {
    const n = Math.min(chip, room(b, practice));
    if (n <= 0) return b;
    sfx('select');
    return { ...b, [key]: (b[key] ?? 0) + n };
  });
  const again = (practice: boolean) => {
    if (total(last) > room({}, practice)) return false;
    setBets({ ...last });
    return true;
  };
  return { chip, setChip, bets, setBets, add, last, setLast, again };
}
const Stake = ({ n, pic }: { n?: number; pic?: ((n: number) => string) | null }) => (n ? <i className={'cz-stake' + (pic?.(n) ? ' solid' : '')}>{!!pic?.(n) && <img src={pic(n)} alt="" />}{n >= 1000 ? `${(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : n}</i> : null);

// ---- 몬스터볼 룰렛 ----
const SEG = 360 / 37;
function Wheel({ turn, ball }: { turn: number; ball: number | null }) {
  // (ball = the spin's number; the key restarts the ball's run around the rim)
  const R = 120, r = 74, C = 128;
  const pt = (a: number, rad: number) => [C + rad * Math.cos(((a - 90) * Math.PI) / 180), C + rad * Math.sin(((a - 90) * Math.PI) / 180)];
  return (
    <div className="cz-wheel">
      <svg viewBox="0 0 256 256" style={{ transform: `rotate(${turn}deg)` }}>
        <circle cx={C} cy={C} r={R + 6} fill="#5b3a1e" />
        {WHEEL_ORDER.map((n, k) => {
          const a0 = k * SEG - SEG / 2, a1 = a0 + SEG;
          const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [x2, y2] = pt(a1, r), [x3, y3] = pt(a0, r);
          const [tx, ty] = pt(k * SEG, R - 11), [ix, iy] = pt(k * SEG, R - 32);
          const col = colourOf(n);
          return (
            <g key={n}>
              <path d={`M${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1} L${x2},${y2} A${r},${r} 0 0 0 ${x3},${y3} Z`} fill={col === 'red' ? '#c8333b' : col === 'blue' ? '#2f4fa8' : '#2e8b57'} stroke="#e9d39a" strokeWidth={0.8} />
              <text x={tx} y={ty} fill="#fff" fontSize={8} fontWeight={700} textAnchor="middle" dominantBaseline="central" transform={`rotate(${k * SEG} ${tx} ${ty})`}>{n}</text>
              <image href={itemSrcs(ballOf(n))[0]} x={ix - 7} y={iy - 7} width={14} height={14} style={{ imageRendering: 'pixelated' }} transform={`rotate(${k * SEG} ${ix} ${iy})`} />
            </g>
          );
        })}
        <circle cx={C} cy={C} r={r - 2} fill="#7a4e26" stroke="#e9d39a" strokeWidth={2} />
        <circle cx={C} cy={C} r={20} fill="#e9d39a" />
      </svg>
      <div className="cz-pointer" />
      {ball !== null && <img key={ball} className="cz-ball px" src={itemSrcs('pokeball')[0]} alt="" />}
    </div>
  );
}

export function BallRoulette({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const c = useChips();
  const d3 = useSolid();
  const [turn, setTurn] = useState(0);
  const [spin, setSpin] = useState<{ n: number; back: number } | null>(null); // a spin in the air
  const [last, setLastN] = useState<number[]>([]);
  const [spins, setSpins] = useState(0);
  const [msg, setMsg] = useState('칩을 고르고 판에 놓은 뒤 돌리자.');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  useSeat('wheel', spin ? spin.back : null);
  const practice = practiceNow(meta, 'wheel');
  const go = () => {
    const stake = total(c.bets);
    if (!stake) return setMsg('먼저 칩을 놓자.');
    const why = blockedWhy(meta, 'wheel', stake);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'wheel', stake));
    const n = spinWheel();
    const back = wheelPay(c.bets, n);
    setSpin({ n, back }); c.setLast(c.bets); setSpins(k => k + 1);
    const k = WHEEL_ORDER.indexOf(n);
    // land pocket k under the pointer: 4-6 full turns more than now
    setTurn(t => t - (t % 360) + 360 * (4 + Math.floor(Math.random() * 3)) - k * SEG + (Math.random() - 0.5) * SEG * 0.6);
    setMsg('돌아간다…'); sfx('confirm'); mini.sound('spin'); setTimeout(() => mini.sound('spin', 0.6), 2000);
    timer.current = setTimeout(() => {
      const { paid, free } = payRound('wheel', back);
      cornerResult(paid, stake, free && back > stake);
      const won = Object.entries(c.bets).filter(([k2]) => back && betMult(k2) && wheelPay({ [k2]: 1 }, n) > 0).map(([k2]) => betLabel(k2));
      setMsg(`${n === 0 ? '마스터볼 (0)' : `${n}번 ${BALL_KO[ballOf(n)]}`}! ` + (back ? `${won.join(', ')} 적중 · ${free ? '맞혔다!' + PRACTICE : `${paid.toLocaleString()} TP를 받았다.`}` : '빗나갔다…'));
      setLastN(l => [n, ...l].slice(0, 12));
      setSpin(null); c.setBets({});
    }, d3.on ? (d3.still ? 700 : WHEEL_MS) : 4300);
  };
  const cell = (key: string, label: React.ReactNode, cls = '') => (
    <button key={key} className={'cz-cell ' + cls} disabled={!!spin} onClick={() => c.add(key, practice)} title={betLabel(key)}>{label}<Stake n={c.bets[key]} pic={d3.pic} /></button>
  );
  return (
    <GameFrame id="wheel" onClose={onClose} wide>
      <div className="row" style={{ gap: 10, alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', flexShrink: 0 }}>
        {d3.on ? <Suspense fallback={<div className="cz-3d spin" />}><WheelStage round={spins} n={spin?.n ?? last[0] ?? 0} still={d3.still} fail={d3.fail} /></Suspense> : <Wheel turn={turn} ball={spin ? spins : last.length ? spins : null} />}
        <div className="col" style={{ gap: 4, minWidth: 120 }}>
          <b style={{ fontSize: 12 }}>최근 결과</b>
          <div className="row" style={{ gap: 3, flexWrap: 'wrap', maxWidth: 170 }}>
            {last.map((n, i) => <span key={i} className={'cz-hist ' + colourOf(n)}>{n}</span>)}
            {!last.length && <span className="muted" style={{ fontSize: 11 }}>아직 없음</span>}
          </div>
        </div>
      </div>
      <div className="cz-board">
        <div className="cz-nums">
          {cell('n:0', <><ItemIcon id="masterball" size={18} /><b>0</b></>, 'green zero')}
          <div className="cz-grid">
            {[3, 2, 1].map(row => Array.from({ length: 12 }, (_, i) => i * 3 + row).map(n => cell(`n:${n}`, <b>{n}</b>, colourOf(n))))}
          </div>
        </div>
        <div className="cz-row">{WHEEL_DOZENS.map(d => cell(d.key, d.label, 'out'))}</div>
        <div className="cz-row">{WHEEL_OUTSIDE.map(d => cell(d.key, d.label, 'out ' + (d.key === 'red' ? 'red' : d.key === 'blue' ? 'blue' : '')))}</div>
        <div className="cz-balls">{WHEEL_BALLS.map(b => cell(`b:${b}`, <ItemIcon id={b} size={22} />, 'ball'))}</div>
      </div>
      <ChipPicker chip={c.chip} set={c.setChip} sum={total(c.bets)} pic={d3.pic} />
      <b style={{ textAlign: 'center' }}>{msg}</b>
      <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button className="btn small" disabled={!!spin || !total(c.bets)} onClick={() => c.setBets({})}>칩 거두기</button>
        <button className="btn small" disabled={!!spin || !total(c.last)} onClick={() => { if (!c.again(practice)) setMsg('TP가 모자라요.'); }}>같은 베팅</button>
        <button className="btn primary" data-numkeys disabled={!!spin || !total(c.bets)} onClick={go}>돌리기{practice ? PRACTICE : ` (${total(c.bets).toLocaleString()} TP)`}</button>
      </div>
      <span className="muted" style={{ fontSize: 11 }}>볼 아이콘 칸 = 그 볼이 그려진 두 숫자에 거는 베팅 (18배).</span>
    </GameFrame>
  );
}

// ---- 메타몽 주사위 ----
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function Die({ v, rolling }: { v: number; rolling: boolean }) {
  if (rolling) return <span className="cz-die ditto"><Sprite species="ditto" size={44} /></span>;
  return <span className="cz-die">{Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[v]?.includes(i) ? 'on' : ''} />)}</span>;
}
const MiniDice = ({ v, n }: { v: number; n: number }) => <span className="cz-mini">{Array.from({ length: n }, (_, i) => <span key={i} className="cz-die tiny">{Array.from({ length: 9 }, (_, j) => <i key={j} className={PIPS[v]?.includes(j) ? 'on' : ''} />)}</span>)}</span>;

export function DittoDice({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const c = useChips();
  const d3 = useSolid(), [rounds, setRounds] = useState(0);
  const [dice, setDice] = useState<Dice>([1, 2, 3]);
  const [roll, setRoll] = useState<{ d: Dice; back: number } | null>(null);
  const [hits, setHits] = useState<string[]>([]);
  const [msg, setMsg] = useState('칩을 놓고 메타몽에게 주사위를 굴려 달라고 하자.');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  useSeat('sicbo', roll ? roll.back : null);
  const practice = practiceNow(meta, 'sicbo');
  const go = () => {
    const stake = total(c.bets);
    if (!stake) return setMsg('먼저 칩을 놓자.');
    const why = blockedWhy(meta, 'sicbo', stake);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'sicbo', stake));
    const d = rollDice();
    const back = sicPay(c.bets, d);
    setRoll({ d, back }); setRounds(k => k + 1); c.setLast(c.bets); setHits([]);
    setMsg('메타몽이 주사위로 변신했다! 데굴데굴…'); sfx('confirm'); if (d3.on && !d3.still) setTimeout(() => mini.sound('dice'), 1150); else mini.sound('dice');
    timer.current = setTimeout(() => {
      setDice(d);
      const { paid, free } = payRound('sicbo', back);
      cornerResult(paid, stake, free && back > stake);
      const won = Object.keys(c.bets).filter(k => sicMult(k, d) > 0);
      setHits(won);
      const sum = d[0] + d[1] + d[2];
      setMsg(`${d.join(' · ')} (합 ${sum}${d[0] === d[1] && d[1] === d[2] ? ', 트리플!' : ''}) ` + (back ? `${won.map(sicLabel).join(', ')} 적중 · ${free ? '맞혔다!' + PRACTICE : `${paid.toLocaleString()} TP를 받았다.`}` : '빗나갔다…'));
      setRoll(null); c.setBets({});
    }, d3.on ? (d3.still ? 700 : DICE_MS) : 1700);
  };
  const cell = (key: string, label: React.ReactNode, sub: string, cls = '') => (
    <button key={key} className={'cz-cell sb ' + cls + (hits.includes(key) ? ' hit' : '')} disabled={!!roll} onClick={() => c.add(key, practice)} title={sicLabel(key)}>
      {label}<small>{sub}</small><Stake n={c.bets[key]} pic={d3.pic} />
    </button>
  );
  return (
    <GameFrame id="sicbo" onClose={onClose} wide>
      {d3.on ? <Suspense fallback={<div className="cz-3d dice" />}><DiceStage round={rounds} dice={roll?.d ?? dice} still={d3.still} fail={d3.fail} /></Suspense> : <div className="cz-dice">{dice.map((v, i) => <Die key={i} v={v} rolling={!!roll} />)}</div>}
      <div className="cz-board">
        <div className="cz-row">
          {cell('small', <b>소</b>, '4~10 · 2배', 'out blue')}
          {cell('anytri', <b>아무 트리플</b>, '31배', 'out')}
          {cell('big', <b>대</b>, '11~17 · 2배', 'out red')}
        </div>
        <div className="cz-row">{[1, 2, 3, 4, 5, 6].map(k => cell(`dbl:${k}`, <MiniDice v={k} n={2} />, '11배'))}</div>
        <div className="cz-row">{[1, 2, 3, 4, 5, 6].map(k => cell(`tri:${k}`, <MiniDice v={k} n={3} />, '181배'))}</div>
        <div className="cz-row wrap">{Array.from({ length: 14 }, (_, i) => i + 4).map(t => cell(`t:${t}`, <b>{t}</b>, `${TOTAL_MULT[t]}배`, 'sum'))}</div>
        <div className="cz-row">{[1, 2, 3, 4, 5, 6].map(k => cell(`n:${k}`, <MiniDice v={k} n={1} />, '2·3·4배'))}</div>
      </div>
      <ChipPicker chip={c.chip} set={c.setChip} sum={total(c.bets)} pic={d3.pic} />
      {d3.on ? <div className="cz-say"><span><Sprite species="ditto" size={54} /></span><b>{msg}</b></div> : <b style={{ textAlign: 'center' }}>{msg}</b>}
      <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button className="btn small" disabled={!!roll || !total(c.bets)} onClick={() => c.setBets({})}>칩 거두기</button>
        <button className="btn small" disabled={!!roll || !total(c.last)} onClick={() => { if (!c.again(practice)) setMsg('TP가 모자라요.'); }}>같은 베팅</button>
        <button className="btn primary" data-numkeys disabled={!!roll || !total(c.bets)} onClick={go}>굴리기{practice ? PRACTICE : ` (${total(c.bets).toLocaleString()} TP)`}</button>
      </div>
      <span className="muted" style={{ fontSize: 11 }}>숫자 베팅은 그 숫자가 1개면 2배, 2개면 3배, 3개면 4배. 대·소는 트리플이 나오면 진다.</span>
    </GameFrame>
  );
}

// ---- 기라티나 하강 ----
const AUTO = [0, 1.5, 2, 3, 5, 10, CRASH_MAX] as const;
export function GiratinaCrash({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [bet, setBet] = useState<number>(CRASH_BETS[1]);
  const [auto, setAuto] = useState<number>(0);
  const [round, setRound] = useState<{ point: number; stake: number; at: number; auto: number; seen?: number } | null>(null);
  const [mult, setMult] = useState(1);
  const [end, setEnd] = useState<{ point: number; out?: number } | null>(null);
  const [hist, setHist] = useState<number[]>([]);
  const [msg, setMsg] = useState('걸 TP를 고르고 출발! 기라티나가 빨려 들어가기 전에 회수하자.');
  const raf = useRef(0);
  const live = useRef<typeof round>(null);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // A reload mid-round: with an auto cash-out what the round would have paid, without one the stake back.
  useSeat('crash', round ? (!round.auto ? round.stake : round.point >= round.auto ? crashPay(round.stake, round.auto) : crashBack(round.stake, round.point)) : null);
  const practice = practiceNow(meta, 'crash');
  const finish = (r: NonNullable<typeof round>, out: number | null) => {
    cancelAnimationFrame(raf.current);
    live.current = null;
    const back = out ? crashPay(r.stake, out) : crashBack(r.stake, r.point);
    const { paid, free } = payRound('crash', back);
    if (out) cornerResult(paid, r.stake, free && out > 1); else { cornerResult(0); if (paid) mini.sound('coin', 0.4); }
    if (out) setMsg((out >= CRASH_MAX ? `최고 배율 ×${CRASH_MAX}! ` : `×${out.toFixed(2)}에서 회수! `) + (free ? `맞혔다!${PRACTICE}` : `${paid.toLocaleString()} TP를 받았다.`) + (r.point > out ? ` (기라티나는 ×${r.point.toFixed(2)}까지 버텼다)` : ''));
    else { setMsg(`×${r.point.toFixed(2)}에서 기라티나가 깨어진 세계로 빨려 들어갔다…` + (back ? ` 건 TP의 ${Math.round(refundRate(r.point) * 100)}%${free ? PRACTICE : `, ${paid.toLocaleString()} TP`}를 돌려받았다.` : '')); mini.sound('rift'); }
    setEnd({ point: r.point, ...(out ? { out } : {}) });
    setMult(out && r.point > out ? out : r.point);
    setHist(h => [r.point, ...h].slice(0, 10));
    setRound(null);
  };
  const tick = () => {
    const r = live.current;
    if (!r) return;
    const nowT = performance.now();
    if (howtoOpen()) r.at += nowT - (r.seen ?? nowT); // paused while its explanation is open
    r.seen = nowT;
    const m = multAt(nowT - r.at);
    const goal = r.auto || CRASH_MAX; // the top multiplier cashes out by itself
    if (m >= goal && r.point >= goal) return finish(r, goal);
    if (m >= r.point) return finish(r, null);
    setMult(m);
    raf.current = requestAnimationFrame(tick);
  };
  const go = () => {
    const why = blockedWhy(meta, 'crash', bet);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'crash', bet));
    // (a practice round shows what it would have paid; payRound pays nothing)
    const r = { point: crashPoint(), stake: bet, at: performance.now(), auto };
    live.current = r; setRound(r); setEnd(null); setMult(1);
    setMsg('출발!'); sfx('confirm');
    raf.current = requestAnimationFrame(tick);
  };
  const cash = () => { const r = live.current; if (r) finish(r, Math.min(multAt(performance.now() - r.at), r.point)); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.key === ' ' || e.key === 'Enter') && live.current) { e.preventDefault(); cash(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  // Giratina climbs with the multiplier (log scale), and sinks into the rift when it crashes.
  const h = Math.min(1, Math.log(mult) / Math.log(20));
  const crashed = end && !end.out;
  return (
    <GameFrame id="crash" onClose={onClose}>
      <div className={'cz-crash' + (crashed ? ' crashed' : '') + (round ? ' live' : '')}>
        <div className="cz-rift" />
        <svg className="cz-curve" viewBox="0 0 100 60" preserveAspectRatio="none">
          <path d={`M0,60 ${Array.from({ length: 21 }, (_, i) => { const t = (i / 20) * timeOf(Math.max(1.01, mult)); const y = Math.log(multAt(t)) / Math.log(20); return `L${(i / 20) * 86},${60 - Math.min(1, y) * 50}`; }).join(' ')}`} fill="none" stroke="#c9a0ff" strokeWidth={1.4} />
        </svg>
        <div className="cz-gira" style={{ left: `${round || end ? 86 : 4}%`, bottom: `${h * 83}%` }}><Sprite species="giratinaorigin" size={64} /></div>
        <b className="cz-mult">×{mult.toFixed(2)}</b>
      </div>
      <div className="row" style={{ gap: 3, flexWrap: 'wrap', justifyContent: 'center' }}>
        {hist.map((p, i) => <span key={i} className={'cz-hist ' + (p >= 2 ? 'blue' : 'red')}>×{p.toFixed(2)}</span>)}
      </div>
      <b style={{ textAlign: 'center' }}>{msg}</b>
      {round ? (
        <button className="btn primary" data-numkeys onClick={cash}>회수! ×{mult.toFixed(2)} = {crashPay(round.stake, mult).toLocaleString()} TP</button>
      ) : (
        <>
          <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: 12 }}>걸 TP</span>
            <div className="tabs">{CRASH_BETS.map(b => <button key={b} className={'tab' + (bet === b ? ' on' : '')} onClick={() => setBet(b)}>{b}</button>)}</div>
          </div>
          <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: 12 }}>자동 회수</span>
            <div className="tabs">{AUTO.map(a => <button key={a} className={'tab' + (auto === a ? ' on' : '')} onClick={() => setAuto(a)}>{a ? `×${a}` : '끔'}</button>)}</div>
          </div>
          <button className="btn primary" data-numkeys onClick={go}>출발{practice ? PRACTICE : ` (${bet} TP)`}</button>
        </>
      )}
      <span className="muted" style={{ fontSize: 11 }}>Space · Enter = 회수. 최고 ×{CRASH_MAX}에서 자동 회수. ×1.50 전에 추락하면 일부를 돌려받는다 (×1.00이면 50%, ×1.50이면 0%).</span>
    </GameFrame>
  );
}
