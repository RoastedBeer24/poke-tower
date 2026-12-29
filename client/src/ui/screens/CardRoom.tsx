// 친구와 카드 테이블 (ui/multi/cards.ts): 블랙잭 with up to four friends against one dealer, or a limit hold'em table for
// 2-4 friends (the dealer AI sits in while only one friend does). Each player's TP moves on their own save; the round in
// play is kept in the save's seat, so 나가기 or a reload settles it (blackjack: every hand stands; hold'em: the hand is
// folded and the chips behind are cashed).
import { Suspense, useEffect, useState } from 'react';
import { useApp, go } from '../store';
import { music, sfx } from '../audio';
import { Kbd } from '../components/Kbd';
import { HowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { PlayingCard } from '../components/games/Cards';
import { StakePicker } from '../components/games/Stake';
import { settleLeftover } from '../components/games/frame';
import { bjReturn, bjValue } from '../../game/games/blackjack';
import { bjSpots, bjState, heSpots, heState } from '../../game/games/cardMotion';
import { CardStage, useAfter, useCardTable, type TLabel } from '../components/games/cardTable';
import { BT_MAX, BT_MIN_BET, btLegal, type BtTable } from '../../game/games/blackjackTable';
import { HAND_KO, HE_BB, HE_SB, HE_UNITS, handScore, STREET_KO } from '../../game/games/holdem';
import { HT_AI, HT_MAX, htBuyin, htLegal, htPot, type HtTable } from '../../game/games/holdemTable';
import type { PCard } from '../../game/games/cards';
import { useCardRoom, leaveCardRoom, cardSend, isCardHost, placeBet, takeBackBet, sitDown, mySit, myBet, type CardView } from '../multi/cards';

const Hand = ({ cards, hide, small }: { cards: PCard[]; hide?: number | 'all'; small?: boolean }) => <span className="pcards">{cards.map((c, i) => <PlayingCard key={i} c={c} small={small} down={hide === 'all' || hide === i} />)}</span>;

export function CardRoomScreen() {
  const account = useApp(s => s.account);
  const code = useCardRoom(s => s.code);
  const view = useCardRoom(s => s.view);
  const at = useCardRoom(s => s.at);
  const members = useCardRoom(s => s.members);
  const connected = useCardRoom(s => s.connected);
  const me = account?.username ?? '';
  const [how, setHow] = useState(false);
  const [, setNow] = useState(0);
  // a round left open by an earlier visit is settled when the table opens, the open one when the screen closes
  useEffect(() => { settleLeftover(); const t = setInterval(() => setNow(Date.now()), 1000); return () => { clearInterval(t); settleLeftover(); }; }, []);
  useEffect(() => { if (!code) go('lobby'); }, [code]);
  if (!code) return null;
  const leave = () => { leaveCardRoom(); settleLeftover(); music('town'); go('lobby'); };
  const left = view?.left !== undefined ? Math.max(0, Math.ceil(view.left - (Date.now() - at) / 1000)) : undefined;
  const title = view?.game === 'holdem' ? '♠ 텍사스 홀덤 · 친구와 함께' : view?.game === 'blackjack' ? '🂡 블랙잭 · 친구와 함께' : '카드 테이블 · 친구와 함께';
  return (
    <div className="col" style={{ gap: 10, maxWidth: 980, width: '100%', alignSelf: 'center' }}>
      <div className="spread">
        <h1>{title}</h1>
        <div className="row">
          <span className="chip">방 코드 {code}</span>
          <InviteFriends code={code} kind="cards" />
          <button className="btn small" onClick={() => setHow(true)}>❓ 설명</button>
          <button className="btn" onClick={leave}><Kbd k="Esc" />나가기</button>
        </div>
      </div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      {view && !members.includes(view.host) && view.host !== me && members.length > 0 && <div className="box"><p>방장의 연결이 끊겼어요. 돌아오기를 기다리는 중… (곧 다른 사람이 테이블을 이어받아요)</p></div>}
      {!view && <div className="box"><p>테이블에 앉는 중…</p></div>}
      {view?.bj && <BjTable v={view} t={view.bj} me={me} left={left} members={members} />}
      {view?.he && <HeTable v={view} t={view.he} me={me} left={left} members={members} />}
      <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>판돈과 칩은 각자의 TP로 오가요. 나가거나 새로고침하면 진행 중인 판은 그 자리에서 정산돼요.</span>
      {how && <HowTo id="cardtable" title="친구와 카드 테이블" onClose={() => setHow(false)} />}
    </div>
  );
}

function BjTable({ v, t, me, left, members }: { v: CardView; t: BtTable; me: string; left?: number; members: string[] }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [bet, setBet] = useState(100), d3 = useCardTable();
  const mine = t.seats.find(s => s.id === me);
  const L = btLegal(t, me);
  const h = L && mine ? mine.hands[mine.cur] : undefined;
  const tp = meta.tp ?? 0;
  const turn = t.phase === 'play' ? t.seats[t.turn] : undefined;
  // Each press names the hand and its card count: the host drops a second press of the same moment (a double click).
  const stamp = h && mine ? `${t.round ?? 0}:${mine.cur}:${h.cards.length}` : '';
  const [sent, setSent] = useState('');
  const act = (a: 'hit' | 'stand' | 'double' | 'split') => {
    if (!h || !mine || sent === stamp) return;
    setSent(stamp); sfx('select'); cardSend({ t: 'ct-act', a, h: mine.cur, k: h.cards.length });
  };
  const waiting = sent === stamp || d3.busy;
  const resultOf = (id: string) => {
    const s = t.seats.find(x => x.id === id);
    const r = t.result[id];
    if (r === undefined || !s) return '';
    const staked = s.hands.reduce((a, x) => a + x.bet, 0);
    return r > staked ? `+${(r - staked).toLocaleString()}` : r === staked ? '무승부' : `-${(staked - r).toLocaleString()}`;
  };
  // the solid table: everybody with a seat has a place; the words wait for the cards
  const over = t.phase === 'done', who = (id: string, name: string) => `${v.names[id] ?? name}${id === me ? ' (나)' : ''}`, N = Math.max(1, t.seats.length);
  const labels = useAfter<TLabel[]>([
    { id: 'd', x: 0, y: 1, side: 'above', text: [`딜러${over ? ` ${bjValue(t.dealer).total}${bjValue(t.dealer).total > 21 ? ' 버스트' : ''}` : ''}`] },
    ...t.seats.map((s, i): TLabel => { const p = bjSpots(N, 1, i, 0); return { id: s.id, x: p.x, y: N === 1 ? -0.95 : -0.88, side: 'below', on: turn === s, text: [who(s.id, s.name), ...(!members.includes(s.id) && s.id !== me ? ['연결 끊김'] : []), ...(s.in && s.hands.length ? [s.hands.map(x => `${bjValue(x.cards).total}${bjValue(x.cards).total > 21 ? ' 버스트' : ''}`).join(' / '), over ? resultOf(s.id) : `${s.hands.reduce((a, x) => a + x.bet, 0).toLocaleString()} TP`] : s.bet ? ['걸었음', `${s.bet.toLocaleString()} TP`] : [t.phase === 'play' ? '쉬는 중' : '베팅 중'])] }; }),
  ], d3);
  const state = bjState(t.round ?? 0, (t.seats.length ? t.seats : [{ id: '-', hands: [], cur: 0, in: null }]).map(s => ({ id: s.id, cur: s.cur, hands: s.in ? s.hands.map(x => ({ cards: x.cards, bet: x.bet, ...(over ? { back: bjReturn(x.cards, x.bet, t.dealer, { natural: !x.split }) } : {}) })) : [] })), t.dealer, t.phase === 'play', over, t.phase === 'play' ? t.turn : -1);
  return (<>
    {d3.on ? <Suspense fallback={<div className="cz-table" />}><CardStage w={N === 1 ? 1.4 : N === 2 ? 1.45 : 1.8} h={1.3} state={state} labels={labels} still={d3.still} fail={d3.fail} onBusy={d3.onBusy} /></Suspense> : <div className="table-felt">
      <div className="col" style={{ gap: 4, alignItems: 'center' }}>
        <span className="muted">딜러{t.phase === 'done' ? ` ${bjValue(t.dealer).total > 21 ? '버스트' : bjValue(t.dealer).total}` : ''}</span>
        <span className="pcards">{t.dealer.map((c, i) => <PlayingCard key={i} c={c} />)}{t.phase === 'play' && <PlayingCard down />}</span>
      </div>
      <div className="pc-grid2" style={{ gap: 10 }}>
        {t.seats.map(s => (
          <div key={s.id} className={'col bj-hand' + (turn === s ? ' on' : '')} style={{ gap: 4, alignItems: 'center' }}>
            <b>{v.names[s.id] ?? s.name}{s.id === me ? ' (나)' : ''}{s.id === v.host ? ' · 방장' : ''}{!members.includes(s.id) && s.id !== me ? ' · 연결 끊김' : ''}</b>
            {s.in && s.hands.length ? (
              <div className="row" style={{ gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                {s.hands.map((x, i) => (
                  <div key={i} className="col" style={{ gap: 2, alignItems: 'center', opacity: turn === s && s.cur !== i && !x.done ? 0.7 : 1 }}>
                    <Hand cards={x.cards} small />
                    <span className="muted" style={{ fontSize: 12 }}>{bjValue(x.cards).total}{bjValue(x.cards).total > 21 ? ' 버스트' : ''} · {x.bet.toLocaleString()} TP</span>
                  </div>
                ))}
              </div>
            ) : <span className="muted" style={{ fontSize: 12 }}>{s.bet ? `다음 판 ${s.bet.toLocaleString()} TP 걸었음` : t.phase === 'play' ? '이번 판은 쉬는 중' : '베팅 고르는 중'}</span>}
            {t.phase === 'done' && s.in && <span style={{ fontSize: 13 }}>{resultOf(s.id)}</span>}
            {turn === s && left !== undefined && <span className="muted" style={{ fontSize: 12 }}>⏱ {left}초</span>}
          </div>
        ))}
        {!t.seats.length && <span className="muted">아직 아무도 앉지 않았어요.</span>}
      </div>
    </div>}
    {d3.on && turn && left !== undefined && <span className="muted" style={{ textAlign: 'center', fontSize: 12 }}>⏱ {v.names[turn.id] ?? turn.name} · {left}초</span>}
    {L && h && (
      <div className="row" data-numkeys style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button className="btn primary" disabled={waiting} onClick={() => act('hit')}>히트</button>
        <button className="btn primary" disabled={waiting} onClick={() => act('stand')}>스탠드</button>
        <button className="btn" disabled={waiting || !L.double || tp < h.bet} onClick={() => act('double')}>더블다운 (+{h.bet.toLocaleString()})</button>
        <button className="btn" disabled={waiting || !L.split || tp < h.bet} onClick={() => act('split')}>스플릿 (+{h.bet.toLocaleString()})</button>
      </div>
    )}
    {t.phase === 'play' && !L && <span className="muted" style={{ textAlign: 'center' }}>{turn ? `${v.names[turn.id] ?? turn.name}의 차례` : ''}</span>}
    {t.phase !== 'play' && (mine ? (
      <div className="col" style={{ gap: 6, alignItems: 'center' }}>
        {mine.bet && myBet(mine.rq) ? (
          <div className="row" style={{ gap: 6 }}>
            <b>다음 판에 {mine.bet.toLocaleString()} TP를 걸었다.</b>
            <button className="btn small" onClick={takeBackBet}>베팅 취소</button>
          </div>
        ) : (
          <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            <StakePicker value={bet} set={setBet} max={tp} min={BT_MIN_BET} />
            <button className="btn primary" data-numkeys disabled={tp < bet} onClick={() => { sfx('confirm'); placeBet(bet); }}>{bet.toLocaleString()} TP 걸기</button>
          </div>
        )}
        <span className="muted" style={{ fontSize: 12 }}>앉은 사람이 모두 걸면 바로 카드를 나눠요. TP는 카드를 받을 때 나가요.</span>
        {isCardHost() && t.seats.some(s => s.bet) && <button className="btn" onClick={() => cardSend({ t: 'ct-deal' })}>건 사람끼리 지금 딜</button>}
      </div>
    ) : <p className="muted" style={{ textAlign: 'center' }}>{t.seats.length >= BT_MAX ? `자리가 다 찼어요 (${BT_MAX}명). 관전할 수 있어요.` : '자리에 앉는 중…'}</p>)}
  </>);
}

function HeTable({ v, t, me, left, members }: { v: CardView; t: HtTable; me: string; left?: number; members: string[] }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const h = t.hand;
  const mine = t.seats.find(s => s.id === me && mySit(s.sit));
  const L = htLegal(t, me);
  const buyin = htBuyin(t.u);
  const tp = meta.tp ?? 0;
  const people = t.seats.filter(s => !s.ai).length;
  const act = (a: 'fold' | 'check' | 'call' | 'raise') => { sfx('select'); cardSend({ t: 'ct-act', a, no: h?.no }); };
  const toCall = h && L ? h.cur - (h.bets[me] ?? 0) : 0;
  // the solid table: I sit at the near side, the others go round from my left
  const d3 = useCardTable(), at = Math.max(0, t.seats.findIndex(s => s.id === me)), round = [...t.seats.slice(at), ...t.seats.slice(0, at)], N = Math.max(2, round.length), pot = h ? Math.max(0, htPot(h) - Object.values(h.bets).reduce((a, b) => a + b, 0)) : 0;
  const labels = useAfter<TLabel[]>([
    ...(h ? [{ id: 'p', x: -1.36, y: -0.27, text: [...(h.over ? [] : [STREET_KO[Math.min(3, h.street)]!]), `팟 ${htPot(h).toLocaleString()}`] }] : []),
    ...round.map((s, i): TLabel => { const p = heSpots(N, i), hole = h?.hole[s.id], folded = !!h?.folded.includes(s.id), inHand = !!h?.ids.includes(s.id), won = h?.over ? h.result?.won[s.id] ?? 0 : 0;
      return { id: s.id, x: p.x, y: p.side > 0 ? 1.14 : -1.16, side: p.side > 0 ? 'above' : 'below', on: !!h && !h.over && h.toAct === s.id, text: ((l: string[]) => (i ? l : [l.join(' · ')]))([`${s.ai ? '🤖 딜러 AI' : v.names[s.id] ?? s.name}${s.id === me ? ' (나)' : ''}${!s.ai && s.id !== me && !members.includes(s.id) ? ' · 연결 끊김' : ''} · 칩 ${s.stack.toLocaleString()}`, ...(!inHand ? ['다음 판부터'] : folded ? ['폴드'] : [[hole && h!.board.length >= 3 && (s.id === me || h!.show) ? HAND_KO[handScore([...hole, ...h!.board])[0]!] : '', won ? `+${won.toLocaleString()}` : '', s.stack === 0 && !h!.over ? '올인' : ''].filter(Boolean).join(' · ')].filter(Boolean))]) }; }),
  ], d3), said = useAfter(h?.over ? h.result?.text ?? '' : '', d3), log = useAfter(h?.log.slice(-3).join(' → ') ?? '', d3);
  const state = heState(h?.no ?? 0, round.length ? round.map(s => ({ id: s.id, inHand: !!h?.ids.includes(s.id), folded: !!h?.folded.includes(s.id), stack: s.stack, bet: h && !h.over ? h.bets[s.id] ?? 0 : 0, won: h?.over ? h.result?.won[s.id] ?? 0 : 0, ...(h?.hole[s.id] ? { hole: h.hole[s.id]! } : {}) })) : [], h?.board ?? [], h?.over ? 0 : pot, !!h?.over, h?.button, h && !h.over ? h.toAct ?? undefined : undefined, N);
  return (<>
    {isCardHost() && (
      <div className="box row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="muted" style={{ fontSize: 12 }}>테이블 (방장이 정해요, 아무도 앉지 않았을 때만)</span>
        <div className="tabs">{HE_UNITS.map(k => <button key={k} className={'tab' + (t.u === k ? ' on' : '')} disabled={people > 0} onClick={() => cardSend({ t: 'ct-unit', u: k })}>{htBuyin(k).toLocaleString()}</button>)}</div>
        <label className="chip"><input type="checkbox" checked={t.ai} onChange={e => cardSend({ t: 'ct-ai', on: e.target.checked })} />혼자일 때 딜러 AI가 앉기</label>
      </div>
    )}
    {d3.on ? <>
      <span className="muted" style={{ textAlign: 'center', fontSize: 12 }}>바이인 {buyin.toLocaleString()} · 블라인드 {(HE_SB * t.u).toLocaleString()}/{(HE_BB * t.u).toLocaleString()}{h && !h.over && h.toAct && h.toAct !== HT_AI && left !== undefined ? ` · ⏱ ${left}초` : ''}</span>
      <Suspense fallback={<div className="cz-table" />}><CardStage w={N > 2 ? 1.8 : 1.62} h={1.38} state={state} labels={labels} still={d3.still} fail={d3.fail} onBusy={d3.onBusy} /></Suspense>
      {said && <b style={{ textAlign: 'center' }}>{said}</b>}
      <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>{log}</span>
    </> : <div className="table-felt">
      <div className="col" style={{ gap: 4, alignItems: 'center' }}>
        <span className="muted">바이인 {buyin.toLocaleString()} · 블라인드 {(HE_SB * t.u).toLocaleString()}/{(HE_BB * t.u).toLocaleString()}{h ? ` · ${STREET_KO[Math.min(3, h.street)]} · 팟 ${htPot(h).toLocaleString()}` : ''}</span>
        <span className="pcards">{[0, 1, 2, 3, 4].map(i => <PlayingCard key={i} c={h?.board[i]} down={!h?.board[i]} small />)}</span>
        {h?.over && h.result && <b>{h.result.text}</b>}
      </div>
      <div className="pc-grid2" style={{ gap: 10 }}>
        {t.seats.map(s => {
          const inHand = !!h && h.ids.includes(s.id);
          const folded = !!h && h.folded.includes(s.id);
          const hole = h?.hole[s.id];
          return (
            <div key={s.id} className={'col bj-hand' + (h && !h.over && h.toAct === s.id ? ' on' : '')} style={{ gap: 4, alignItems: 'center', opacity: folded ? 0.55 : 1 }}>
              <b>{s.ai ? '🤖 딜러 AI' : v.names[s.id] ?? s.name}{s.id === me ? ' (나)' : ''}{h?.button === s.id ? ' · Ⓓ' : ''}{!s.ai && s.id !== me && !members.includes(s.id) ? ' · 연결 끊김' : ''}</b>
              {inHand ? <Hand cards={hole ?? [{ r: 2, s: 's' }, { r: 2, s: 's' }]} hide={hole ? undefined : 'all'} small /> : <span className="muted" style={{ fontSize: 12 }}>다음 판부터</span>}
              <span className="muted" style={{ fontSize: 12 }}>칩 {s.stack.toLocaleString()}{h && h.bets[s.id] ? ` · 베팅 ${h.bets[s.id]!.toLocaleString()}` : ''}{folded ? ' · 폴드' : ''}{inHand && !folded && s.stack === 0 ? ' · 올인' : ''}</span>
              {h?.show && hole && !folded && h.board.length >= 3 && <span style={{ fontSize: 12 }}>{HAND_KO[handScore([...hole, ...h.board])[0]!]}{h.result?.won[s.id] ? ` · +${h.result.won[s.id]!.toLocaleString()}` : ''}</span>}
              {s.id === me && h && !h.show && hole && h.board.length >= 3 && <span style={{ fontSize: 12 }}>{HAND_KO[handScore([...hole, ...h.board])[0]!]}</span>}
              {h && !h.over && h.toAct === s.id && s.id !== HT_AI && left !== undefined && <span className="muted" style={{ fontSize: 12 }}>⏱ {left}초</span>}
            </div>
          );
        })}
        {!t.seats.length && <span className="muted">아직 아무도 앉지 않았어요.</span>}
      </div>
      <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>{h?.log.slice(-3).join(' → ')}</span>
    </div>}
    {L && (
      <div className="row" data-numkeys style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button className="btn" disabled={d3.busy || !toCall} onClick={() => act('fold')}>폴드</button>
        <button className="btn primary" disabled={d3.busy} onClick={() => act(toCall ? 'call' : 'check')}>{toCall ? `콜 ${L.call.toLocaleString()}` : '체크'}</button>
        <button className="btn primary" disabled={d3.busy || !L.raise} onClick={() => act('raise')}>{(h && h.cur > (h.bets[me] ?? 0)) || h?.street === 0 ? '레이즈' : '벳'} {L.size.toLocaleString()}</button>
      </div>
    )}
    {h && !h.over && !L && h.toAct && <span className="muted" style={{ textAlign: 'center' }}>{h.toAct === HT_AI ? '딜러 AI가 생각 중…' : `${v.names[h.toAct] ?? h.toAct}의 차례`}</span>}
    <div className="row" style={{ gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
      {mine
        ? <button className="btn" onClick={() => { sfx('confirm'); cardSend({ t: 'ct-stand' }); }}>일어나서 칩 바꾸기 ({mine.stack.toLocaleString()} TP){h && !h.over && h.ids.includes(me) && !h.folded.includes(me) ? ' · 이번 판은 폴드' : ''}</button>
        : people >= HT_MAX ? <span className="muted">자리가 다 찼어요 ({HT_MAX}명). 관전할 수 있어요.</span>
          : <button className="btn primary" data-numkeys disabled={tp < buyin} onClick={() => { sfx('confirm'); sitDown(); }}>{tp < buyin ? 'TP가 모자라요' : `${buyin.toLocaleString()} TP로 앉기`}</button>}
    </div>
    {!h && <span className="muted" style={{ textAlign: 'center', fontSize: 12 }}>두 명 이상 앉으면 바로 시작해요{t.ai ? ' (혼자면 딜러 AI가 상대해요)' : ''}.</span>}
  </>);
}
