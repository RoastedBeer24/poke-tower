// Game Corner card tables: 블랙잭 and 텍사스 홀덤 (rules in game/games/blackjack.ts, holdem.ts).
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { blockedWhy, practiceNow, stakeMore, startPlay } from '../../../game/games/common';
import { deck, rankText, SUIT_MARK, type PCard } from '../../../game/games/cards';
import { StakePicker } from './Stake';
import { bjReturn, bjValue, canSplit, dealerPlay, isBlackjack } from '../../../game/games/blackjack';
import { betSize, dealerAct, handScore, cmpScore, HAND_KO, HE_BB, HE_BUYIN, HE_CAP, HE_HOUSE, HE_SB, HE_UNITS, STREET_KO } from '../../../game/games/holdem';
import { bjSpots, bjState, heState } from '../../../game/games/cardMotion';
import { CardStage, useAfter, useCardTable, type TLabel } from './cardTable';
import { GameFrame, useMeta, useSeat, cornerResult, cornerCard, payRound, PRACTICE } from './frame';

export function PlayingCard({ c, down, small }: { c?: PCard; down?: boolean; small?: boolean }) {
  if (!c || down) return <span className={'pcard down' + (small ? ' small' : '')} />;
  const red = c.s === 'h' || c.s === 'd';
  return <span className={'pcard' + (red ? ' red' : '') + (small ? ' small' : '')}><b>{rankText(c.r)}</b><i>{SUIT_MARK[c.s]}</i></span>;
}
const Hand = ({ cards, hide }: { cards: PCard[]; hide?: number | 'all' }) => <span className="pcards">{cards.map((c, i) => <PlayingCard key={i} c={c} down={hide === 'all' || hide === i} />)}</span>;

// ---- 블랙잭 ----
interface BjHand { cards: PCard[]; bet: number; done: boolean; split?: boolean }
export function Blackjack({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const shoe = useRef<PCard[]>(deck(6));
  // the shoe is reshuffled only between hands (60 cards are far more than one hand uses), so the cards a hand will
  // get are fixed when it is dealt
  const draw = () => shoe.current.pop() ?? deck(1)[0]!;
  const [bet, setBet] = useState<number>(100);
  const [hands, setHands] = useState<BjHand[]>([]);
  const [cur, setCur] = useState(0);
  const [dealer, setDealer] = useState<PCard[]>([]);
  const [phase, setPhase] = useState<'bet' | 'play' | 'show' | 'done'>('bet'); // 'show' = decided, the dealer's cards are being turned
  const [round, setRound] = useState(0), owed = useRef<{ back: number; staked: number; text: string } | null>(null), d3 = useCardTable();
  const [msg, setMsg] = useState('걸 TP를 고르고 카드를 받자.');
  // Closing the window (or a reload) mid-hand: every hand stands and is paid as usual. The dealer's cards are the ones
  // the shoe would give next (drawn from a copy), so leaving changes nothing.
  const standBack = useMemo(() => {
    if (phase === 'show') return owed.current?.back ?? null;
    if (phase !== 'play') return null;
    const copy = shoe.current.slice();
    const final = hands.some(h => bjValue(h.cards).total <= 21) ? dealerPlay(dealer, () => copy.pop() ?? deck(1)[0]!) : dealer;
    return hands.reduce((a, h) => a + bjReturn(h.cards, h.bet, final, { natural: !h.split }), 0);
  }, [phase, hands, dealer]);
  useSeat('blackjack', standBack);
  const settle = (hs: BjHand[], dl: PCard[]) => {
    const live = hs.some(h => bjValue(h.cards).total <= 21);
    const final = live ? dealerPlay(dl, draw) : dl;
    setDealer(final);
    let back = 0;
    const lines = hs.map(h => { const r = bjReturn(h.cards, h.bet, final, { natural: !h.split }); back += r; return r > h.bet ? '승' : r === h.bet ? '무' : '패'; });
    owed.current = { back, staked: hs.reduce((a, h) => a + h.bet, 0), text: `딜러 ${bjValue(final).total > 21 ? '버스트' : bjValue(final).total} · ${lines.join(' / ')}` };
    setPhase('show');
  };
  // paid once the cards lie open (until then the seat holds it, so a reload pays the same)
  useEffect(() => {
    const o = owed.current; if (phase !== 'show' || !o || d3.moving.current) return;
    owed.current = null; const { paid, free } = payRound('blackjack', o.back);
    cornerResult(paid, o.staked, free && o.back > o.staked);
    setMsg(`${o.text} · ${free ? '연습 판' : `${paid.toLocaleString()} TP 돌려받음`}`); setPhase('done');
  }, [phase, d3.busy, d3.moving]);
  const advance = (hs: BjHand[], i: number, dl: PCard[]) => {
    let k = i;
    while (k < hs.length && hs[k]!.done) k++;
    setHands(hs); setCur(k);
    if (k >= hs.length) settle(hs, dl);
  };
  const deal = () => {
    const why = blockedWhy(meta, 'blackjack', bet);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'blackjack', bet));
    if (shoe.current.length < 60) shoe.current = deck(6);
    const p = [draw(), draw()], d = [draw(), draw()];
    setDealer(d); setPhase('play'); setRound(r => r + 1); sfx('confirm');
    const h: BjHand[] = [{ cards: p, bet, done: false }];
    if (isBlackjack(p) || isBlackjack(d)) { h[0]!.done = true; setHands(h); setCur(0); setMsg(isBlackjack(p) ? '블랙잭!' : '딜러 블랙잭…'); settle(h, d); return; }
    setHands(h); setCur(0); setMsg('히트? 스탠드?');
  };
  const act = (a: 'hit' | 'stand' | 'double' | 'split') => {
    if (phase !== 'play' || d3.moving.current) return;
    const hs = hands.map(h => ({ ...h, cards: h.cards.slice() }));
    const h = hs[cur]!;
    if (a === 'hit') { h.cards.push(draw()); if (!d3.on) cornerCard(); if (bjValue(h.cards).total >= 21) h.done = true; }
    if (a === 'stand') h.done = true;
    if (a === 'double') {
      let ok = false; updateSlot(s => { ok = stakeMore(s.meta, 'blackjack', h.bet); });
      if (!ok) return setMsg('TP가 모자라요.');
      h.bet *= 2; h.cards.push(draw()); h.done = true;
    }
    if (a === 'split') {
      let ok = false; updateSlot(s => { ok = stakeMore(s.meta, 'blackjack', h.bet); });
      if (!ok) return setMsg('TP가 모자라요.');
      const aces = h.cards[0]!.r === 14;
      const two: BjHand = { cards: [h.cards[1]!, draw()], bet: h.bet, done: aces, split: true };
      h.cards = [h.cards[0]!, draw()]; h.split = true; h.done = aces;
      hs.splice(cur + 1, 0, two);
    }
    advance(hs, cur, dealer);
  };
  const h = hands[cur], over = phase === 'show' || phase === 'done', word = useAfter(msg, d3);
  const labels = useAfter<TLabel[]>(!round ? [] : [
    { id: 'd', x: 0, y: 1, side: 'above', text: [`딜러${phase === 'done' ? ` ${bjValue(dealer).total}${bjValue(dealer).total > 21 ? ' 버스트' : ''}` : ''}`] },
    ...hands.map((x, i): TLabel => { const p = bjSpots(1, hands.length, 0, i), v = bjValue(x.cards).total; return { id: 'h' + i, x: p.x, y: -0.95, side: 'below', text: [`${v}${v > 21 ? ' 버스트' : ''} · ${x.bet.toLocaleString()} TP`], on: phase === 'play' && i === cur }; }),
  ], d3);
  return (
    <GameFrame id="blackjack" onClose={onClose} wide={d3.on}>
      {d3.on ? <Suspense fallback={<div className="cz-table" />}><CardStage w={hands.length > 1 ? 1.4 : 1.15} h={1.22} still={d3.still} fail={d3.fail} onBusy={d3.onBusy} labels={labels}
        state={bjState(round, round ? [{ id: 'me', cur, hands: hands.map(x => ({ cards: x.cards, bet: x.bet, ...(over ? { back: bjReturn(x.cards, x.bet, dealer, { natural: !x.split }) } : {}) })) }] : [], dealer, phase === 'play', over, phase === 'play' ? 0 : -1)} /></Suspense> : <div className="table-felt">
        <div className="col" style={{ gap: 4, alignItems: 'center' }}>
          <span className="muted">딜러 {phase === 'done' ? bjValue(dealer).total : ''}</span>
          <Hand cards={dealer} hide={phase === 'play' ? 1 : undefined} />
        </div>
        <div className="row" style={{ gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
          {hands.map((x, i) => (
            <div key={i} className={'col bj-hand' + (i === cur && phase === 'play' ? ' on' : '')} style={{ gap: 4, alignItems: 'center' }}>
              <Hand cards={x.cards} />
              <span className="muted">{bjValue(x.cards).total}{bjValue(x.cards).total > 21 ? ' 버스트' : ''} · {x.bet} TP</span>
            </div>
          ))}
        </div>
      </div>}
      <b style={{ textAlign: 'center' }}>{word}</b>
      {phase === 'show' && <button className="btn" disabled style={{ alignSelf: 'center' }}>딜러가 카드를 여는 중…</button>}
      {phase === 'play' && h && (
        <div className="row" data-numkeys style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn primary" disabled={d3.busy} onClick={() => act('hit')}>히트</button>
          <button className="btn primary" disabled={d3.busy} onClick={() => act('stand')}>스탠드</button>
          <button className="btn" disabled={d3.busy || h.cards.length !== 2} onClick={() => act('double')}>더블다운</button>
          <button className="btn" disabled={d3.busy || !canSplit(h.cards) || hands.length > 1} onClick={() => act('split')}>스플릿</button>
        </div>
      )}
      {(phase === 'bet' || phase === 'done') && (
        <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
          <StakePicker value={bet} set={setBet} max={practiceNow(meta, 'blackjack') ? Infinity : meta.tp ?? 0} />
          <button className="btn primary" data-numkeys onClick={deal}>{practiceNow(meta, 'blackjack') ? `딜${PRACTICE}` : `${bet.toLocaleString()} TP 걸고 딜`}</button>
        </div>
      )}
    </GameFrame>
  );
}

// ---- 텍사스 홀덤 ----
interface He {
  stack: [number, number]; // player, dealer
  hole: [PCard[], PCard[]]; board: PCard[]; deck: PCard[];
  pot: number; street: number; bets: [number, number]; raises: number; toAct: 0 | 1; acted: [boolean, boolean];
  button: 0 | 1; over: boolean; log: string[]; show?: boolean;
  /** the table's unit (HE_UNITS): blinds, bets, buy-in x this */ u: number;
  /** which hand of this sitting */ no: number; /** what each got from the pot, when it is over */ won?: [number, number]; fold?: 0 | 1;
}
const other = (s: 0 | 1) => (s === 0 ? 1 : 0) as 0 | 1;
export function Holdem({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [t, setT] = useState<He | null>(null);
  const [u, setU] = useState<number>(1);
  const [msg, setMsg] = useState('테이블을 고르고 TP로 칩을 사서 앉자. 리밋 베팅.');
  const busy = useRef(false), d3 = useCardTable(), word = useAfter(msg, d3);
  // Closing the window (or reloading the page) mid-session: the chips in front of you go back as TP (what is already in
  // the pot of an unfinished hand stays there, like a fold).
  useSeat('holdem', t ? t.stack[0] : null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (f: () => void, ms: number) => { timers.current.push(setTimeout(f, ms)); };
  const sit = () => {
    const why = blockedWhy(meta, 'holdem', HE_BUYIN * u);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'holdem', HE_BUYIN * u));
    sfx('confirm');
    newHand({ stack: [HE_BUYIN * u, HE_HOUSE * u], button: 1, u, no: 0 } as unknown as He);
  };
  const newHand = (prev: He) => {
    if (prev.stack[0] < HE_BB * prev.u || prev.stack[1] < HE_BB * prev.u) return finish(prev);
    const d = deck(1);
    const button = other(prev.button);
    const n: He = { stack: [...prev.stack] as [number, number], hole: [[d.pop()!, d.pop()!], [d.pop()!, d.pop()!]], board: [], deck: d, pot: 0, street: 0, bets: [0, 0], raises: 1, toAct: button, acted: [false, false], button, over: false, log: [], u: prev.u, no: prev.no + 1 };
    // heads-up: the button posts the small blind and acts first before the flop
    const sb = button, bb = other(button);
    n.stack[sb] -= HE_SB * n.u; n.bets[sb] = HE_SB * n.u; n.stack[bb] -= HE_BB * n.u; n.bets[bb] = HE_BB * n.u;
    n.log.push(`새 판: ${sb === 0 ? '내가' : '딜러가'} 스몰 블라인드`);
    setT(n); setMsg('');
    if (n.toAct === 1) later(() => dealerMove(n), 600);
  };
  const finish = (x: He) => {
    const chips = x.stack[0];
    const { paid, free } = payRound('holdem', chips);
    setT(null);
    setMsg(free
      ? (x.stack[1] < HE_BB * x.u ? `딜러의 칩을 다 땄다!${PRACTICE}` : chips ? `칩 ${chips.toLocaleString()}개를 들고 일어났다.${PRACTICE}` : `칩을 모두 잃었다…${PRACTICE}`)
      : x.stack[1] < HE_BB * x.u ? `딜러의 칩을 다 땄다! ${paid.toLocaleString()} TP로 바꿨다.` : chips ? `자리에서 일어나 ${paid.toLocaleString()} TP로 바꿨다.` : '칩을 모두 잃었다…');
    cornerResult(paid, HE_BUYIN * x.u, free && chips > HE_BUYIN * x.u);
  };
  const collect = (x: He) => { x.pot += x.bets[0] + x.bets[1]; x.bets = [0, 0]; };
  const showdown = (x: He) => {
    collect(x);
    const a = handScore([...x.hole[0], ...x.board]), b = handScore([...x.hole[1], ...x.board]);
    const d = cmpScore(a, b); x.won = d > 0 ? [x.pot, 0] : d < 0 ? [0, x.pot] : [x.pot / 2, x.pot / 2];
    if (d > 0) x.stack[0] += x.pot; else if (d < 0) x.stack[1] += x.pot; else { x.stack[0] += x.pot / 2; x.stack[1] += x.pot / 2; }
    x.log.push(`쇼다운: 나 ${HAND_KO[a[0]!]} / 딜러 ${HAND_KO[b[0]!]}`);
    setMsg(d > 0 ? `${HAND_KO[a[0]!]}로 ${x.pot}칩을 땄다!` : d < 0 ? `딜러의 ${HAND_KO[b[0]!]}… ${x.pot}칩을 잃었다.` : '무승부, 팟을 나눴다.');
    if (!d3.on) { cornerCard(); sfx(d > 0 ? 'buy' : 'error'); }
    x.pot = 0; x.over = true; x.show = true;
  };
  const nextStreet = (x: He) => {
    collect(x);
    x.street++;
    if (x.street > 3) { showdown(x); return; }
    x.board.push(...Array.from({ length: x.street === 1 ? 3 : 1 }, () => x.deck.pop()!));
    x.raises = 0; x.acted = [false, false];
    x.toAct = other(x.button); // after the flop the big blind acts first
  };
  const apply = (x: He, who: 0 | 1, a: 'fold' | 'check' | 'call' | 'bet' | 'raise') => {
    const toCall = x.bets[other(who)] - x.bets[who];
    const name = who === 0 ? '나' : '딜러';
    if (a === 'fold') {
      collect(x); x.stack[other(who)] += x.pot; x.won = who ? [x.pot, 0] : [0, x.pot]; x.fold = who;
      x.log.push(`${name}: 폴드`); setMsg(who === 0 ? '폴드했다.' : `딜러가 폴드! ${x.pot}칩을 땄다.`);
      x.pot = 0; x.over = true; return;
    }
    const pay = (n: number) => { const p = Math.min(n, x.stack[who]); x.stack[who] -= p; x.bets[who] += p; };
    if (a === 'check' || a === 'call') { pay(toCall); x.log.push(`${name}: ${toCall ? '콜' : '체크'}`); }
    else { pay(toCall + betSize(x.street) * x.u); x.raises++; x.acted = [false, false]; x.log.push(`${name}: ${a === 'bet' ? '벳' : '레이즈'}`); }
    x.acted[who] = true;
    const even = x.bets[0] === x.bets[1] || x.stack[0] === 0 || x.stack[1] === 0;
    if (even && x.acted[0] && x.acted[1]) {
      if (x.stack[0] === 0 || x.stack[1] === 0) {
        const over = x.bets[0] - x.bets[1]; // an all-in for less: the rest goes back
        if (over > 0) { x.bets[0] -= over; x.stack[0] += over; } else if (over < 0) { x.bets[1] += over; x.stack[1] -= over; } while (x.street < 3) { x.street++; x.board.push(...Array.from({ length: x.street === 1 ? 3 : 1 }, () => x.deck.pop()!)); } x.street = 3; nextStreet(x); return; }
      nextStreet(x); return;
    }
    x.toAct = other(who);
  };
  const dealerMove = (x0: He) => {
    const x = structuredClone(x0);
    if (x.over || x.toAct !== 1) return;
    const toCall = x.bets[0] - x.bets[1];
    let a = dealerAct({ hole: x.hole[1], board: x.board, toCall, pot: x.pot + x.bets[0] + x.bets[1], raises: x.raises, street: x.street });
    if (a === 'bet' && toCall) a = 'raise';
    if (a === 'raise' && !toCall) a = 'bet';
    // no raising an all-in player (or with nothing behind); an all-in dealer can't fold either
    if ((a === 'bet' || a === 'raise') && (x.raises >= HE_CAP || x.stack[1] <= toCall || x.stack[0] === 0)) a = toCall ? 'call' : 'check';
    if (a === 'fold' && (!toCall || x.stack[1] === 0)) a = toCall ? 'call' : 'check';
    apply(x, 1, a);
    setT(x);
    busy.current = false;
    if (!x.over && x.toAct === 1) later(() => dealerMove(x), 600);
  };
  const me = (a: 'fold' | 'check' | 'call' | 'bet' | 'raise') => {
    if (!t || t.over || t.toAct !== 0 || busy.current || d3.moving.current) return;
    const x = structuredClone(t);
    apply(x, 0, a);
    sfx('select');
    setT(x);
    if (!x.over && x.toAct === 1) { busy.current = true; later(() => dealerMove(x), 600); }
  };
  // a showdown's sound comes when the cards lie open
  const shown = useRef(0);
  useEffect(() => { if (!t?.over || !t.show || shown.current === t.no || !d3.on || d3.moving.current) return; shown.current = t.no; sfx((t.won?.[0] ?? 0) > (t.won?.[1] ?? 0) ? 'buy' : 'error'); }, [t, d3.busy, d3.on, d3.moving]);
  const labels = useAfter<TLabel[]>(!t ? [] : [
    { id: '1', x: 0, y: 1.16, side: 'above', text: [`딜러 · 칩 ${t.stack[1].toLocaleString()}${t.bets[1] ? ` · 베팅 ${t.bets[1].toLocaleString()}` : ''}${t.show ? ` · ${HAND_KO[handScore([...t.hole[1], ...t.board])[0]!]}` : ''}`], on: !t.over && t.toAct === 1 },
    { id: 'p', x: -1.36, y: -0.27, text: t.over ? [`팟 ${((t.won?.[0] ?? 0) + (t.won?.[1] ?? 0)).toLocaleString()}`] : [STREET_KO[Math.min(3, t.street)]!, `팟 ${(t.pot + t.bets[0] + t.bets[1]).toLocaleString()}`] },
    { id: '0', x: 0, y: -1.16, side: 'below', text: [`나 · 칩 ${t.stack[0].toLocaleString()}${t.bets[0] ? ` · 베팅 ${t.bets[0].toLocaleString()}` : ''}${t.board.length ? ` · ${HAND_KO[handScore([...t.hole[0], ...t.board])[0]!]}` : ''}`], on: !t.over && t.toAct === 0 },
  ], d3), said = useAfter(t?.log.slice(-3).join(' → ') ?? '', d3);
  if (!t) return (
    <GameFrame id="holdem" onClose={onClose}>
      <b style={{ textAlign: 'center' }}>{msg}</b>
      <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="muted" style={{ fontSize: 12 }}>테이블</span>
        <div className="tabs">{HE_UNITS.map(k => <button key={k} className={'tab' + (u === k ? ' on' : '')} onClick={() => setU(k)} title={`블라인드 ${(HE_SB * k).toLocaleString()}/${(HE_BB * k).toLocaleString()}`}>{(HE_BUYIN * k).toLocaleString()}</button>)}</div>
        <span className="muted" style={{ fontSize: 12 }}>블라인드 {(HE_SB * u).toLocaleString()}/{(HE_BB * u).toLocaleString()}</span>
      </div>
      <button className="btn primary" data-numkeys onClick={sit}>{practiceNow(meta, 'holdem') ? `앉기${PRACTICE}` : `${(HE_BUYIN * u).toLocaleString()} TP로 앉기`}</button>
    </GameFrame>
  );
  const toCall = t.bets[1] - t.bets[0];
  const canRaise = t.raises < HE_CAP && t.stack[0] > toCall && t.stack[1] > 0;
  const allIn = t.stack[0] === 0;
  return (
    <GameFrame id="holdem" onClose={onClose} wide={d3.on} quit={{ text: `자리에서 일어날까요?\n${t.over ? '' : '지금 판은 폴드해서 팟에 낸 칩은 잃고, '}앞에 남은 칩 ${t.stack[0].toLocaleString()}개를 TP로 바꿔요.`, on: () => {
      timers.current.forEach(clearTimeout); timers.current = []; busy.current = false;
      const x = structuredClone(t); if (!x.over) apply(x, 0, 'fold'); finish(x);
    } }}>
      {d3.on ? <Suspense fallback={<div className="cz-table" />}><CardStage fresh w={1.62} h={1.36} still={d3.still} fail={d3.fail} onBusy={d3.onBusy} labels={labels}
        state={heState(t.no, [0, 1].map(i => ({ id: String(i), inHand: true, folded: t.fold === i, stack: t.stack[i]!, bet: t.bets[i]!, won: t.won?.[i] ?? 0, ...(i === 0 || t.show ? { hole: t.hole[i]! } : {}) })), t.board, t.pot, t.over, String(t.button), t.over ? undefined : String(t.toAct))} /></Suspense> : <div className="table-felt">
        <div className="col" style={{ gap: 4, alignItems: 'center' }}>
          <span className="muted">딜러 · 칩 {t.stack[1]}{t.bets[1] ? ` · 베팅 ${t.bets[1]}` : ''}{t.button === 1 ? ' · Ⓓ' : ''}</span>
          <Hand cards={t.hole[1]} hide={t.show ? undefined : 'all'} />
        </div>
        <div className="col" style={{ gap: 4, alignItems: 'center' }}>
          <span className="muted">{STREET_KO[Math.min(3, t.street)]} · 팟 {t.pot + t.bets[0] + t.bets[1]}</span>
          <span className="pcards">{[0, 1, 2, 3, 4].map(i => <PlayingCard key={i} c={t.board[i]} down={!t.board[i]} small />)}</span>
        </div>
        <div className="col" style={{ gap: 4, alignItems: 'center' }}>
          <Hand cards={t.hole[0]} />
          <span className="muted">나 · 칩 {t.stack[0]}{t.bets[0] ? ` · 베팅 ${t.bets[0]}` : ''}{t.button === 0 ? ' · Ⓓ' : ''}{t.board.length ? ` · ${HAND_KO[handScore([...t.hole[0], ...t.board])[0]!]}` : ''}</span>
        </div>
      </div>}
      <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>{said}</span>
      {word && <b style={{ textAlign: 'center' }}>{word}</b>}
      {!t.over && t.toAct === 0 && (
        <div className="row" data-numkeys style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => me('fold')} disabled={d3.busy || !toCall || allIn}>폴드</button>
          <button className="btn primary" disabled={d3.busy} onClick={() => me(toCall ? 'call' : 'check')}>{toCall ? `콜 ${toCall}` : '체크'}</button>
          <button className="btn primary" disabled={d3.busy || !canRaise} onClick={() => me(toCall ? 'raise' : 'bet')}>{toCall ? '레이즈' : '벳'} {(betSize(t.street) * t.u).toLocaleString()}</button>
        </div>
      )}
      {!t.over && t.toAct === 1 && <span className="muted" style={{ textAlign: 'center' }}>딜러가 생각 중…</span>}
      {t.over && (
        <div className="row" data-numkeys style={{ gap: 6, justifyContent: 'center' }}>
          <button className="btn primary" disabled={d3.busy} onClick={() => newHand(t)}>다음 판</button>
          <button className="btn" disabled={d3.busy} onClick={() => finish(t)}>일어나서 칩 바꾸기 ({t.stack[0]} TP)</button>
        </div>
      )}
    </GameFrame>
  );
}
