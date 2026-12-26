// 포켓몬 레이스 (rules in game/games/race.ts): buy tickets (마권) of seven kinds on eight runners, then watch them run.
import { useEffect, useMemo, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { koSpecies } from '../../../game/dex';
import { blockedWhy, practiceNow, startPlay } from '../../../game/games/common';
import {
  addTicket, BET_KINDS, BETS, drawOrder, formWord, hits, makeRace, MAX_TICKETS, oddsOf, oddsText, racePay, RACE_LEN, runRace,
  TICKET_TP, ticketCost, ticketCount, ticketPay, type BetKind, type Runner, type Ticket,
} from '../../../game/games/race';
import { QtyInput } from '../QtyInput';
import { Sprite } from '../Sprite';
import { howtoOpen } from '../bits';
import { cornerCard, cornerResult, GameFrame, payRound, PRACTICE, useMeta, useSeat } from './frame';

const HINT = '마권 종류와 포켓몬을 고르고, 장수를 정해 담자.';
const Num = ({ i }: { i: number }) => <i className={`race-no n${i + 1}`}>{i + 1}</i>;

export function RaceGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [field, setField] = useState<Runner[]>(() => makeRace());
  const [kind, setKind] = useState<BetKind>('win');
  const [picks, setPicks] = useState<number[]>([]);
  const [n, setN] = useState(1);
  const [slip, setSlip] = useState<Ticket[]>([]);
  const [pos, setPos] = useState<number[]>(() => field.map(() => 0));
  const [state, setState] = useState<'bet' | 'run' | 'done'>('bet');
  const [top, setTop] = useState<number[]>([]);
  const [msg, setMsg] = useState(HINT);
  const [owed, setOwed] = useState(0); // the payout of a race still running (paid if the window closes first)
  const timer = useRef<ReturnType<typeof setInterval>>();
  useEffect(() => () => clearInterval(timer.current), []);
  useSeat('race', state === 'run' ? owed : null);
  const practice = practiceNow(meta, 'race');
  const def = BETS[kind], full = picks.length === def.n;
  const win = useMemo(() => field.map((_, i) => [oddsOf(field, 'win', [i]), oddsOf(field, 'place', [i])] as const), [field]);
  const odds = full ? oddsOf(field, kind, picks) : 0;
  const cost = ticketCost(slip), left = MAX_TICKETS - ticketCount(slip);
  const room = Math.min(left, practice ? left : Math.floor((meta.tp ?? 0) / TICKET_TP) - ticketCount(slip));

  const choose = (k: BetKind) => { setKind(k); setPicks(p => p.slice(0, BETS[k].n)); cornerCard(); };
  const pick = (i: number) => {
    cornerCard();
    setPicks(p => (p.includes(i) ? p.filter(x => x !== i) : p.length < def.n ? [...p, i] : [...p.slice(0, def.n - 1), i]));
  };
  const put = () => {
    if (!full) return;
    if (room <= 0) return setMsg(left <= 0 ? `마권은 한 경주에 ${MAX_TICKETS.toLocaleString()}장까지예요.` : 'TP가 모자라요.');
    setSlip(s => addTicket(s, kind, picks, Math.min(n, room))); setPicks([]); sfx('confirm'); setMsg('마권을 담았다. 더 담거나 바로 출발!');
  };
  const go = () => {
    if (state !== 'bet' || !slip.length) return;
    const why = blockedWhy(meta, 'race', cost);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'race', cost));
    const order = drawOrder(field), first = order.slice(0, 3), ticks = runRace(order), pay = racePay(field, slip, first);
    setOwed(pay); setPicks([]); setState('run'); setMsg('출발!'); sfx('confirm');
    let k = 0;
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      if (howtoOpen()) return;
      k++;
      setPos(ticks[Math.min(k, ticks.length - 1)]!);
      if (k < ticks.length - 1) return;
      clearInterval(timer.current);
      const { paid, free } = payRound('race', pay);
      cornerResult(paid, cost, free && pay > 0);
      setMsg(`${first.map((i, r) => `${r + 1}등 ${koSpecies(field[i]!.id)}`).join(' · ')}` + (pay ? (free ? `. 맞혔다!${PRACTICE}` : `. ${paid.toLocaleString()} TP를 받았다!`) : '. 맞은 마권이 없다…'));
      setTop(first); setState('done');
    }, 60);
  };
  const next = () => { const f = makeRace(); setField(f); setSlip([]); setPicks([]); setTop([]); setPos(f.map(() => 0)); setState('bet'); setMsg(HINT); };
  const names = (t: { kind: BetKind; picks: number[] }) => t.picks.map((i, k) => <span key={i}>{k > 0 && <span className="muted">{BETS[t.kind].ordered ? ' → ' : ' · '}</span>}<Num i={i} />{koSpecies(field[i]!.id)}</span>);

  return (
    <GameFrame id="race" onClose={onClose} wide>
      <div className="race-track" data-numkeys={state === 'bet' ? true : undefined}>
        {field.map((r, i) => {
          const at = picks.indexOf(i), place = top.indexOf(i), x = Math.max(0, Math.min(100, (pos[i]! / RACE_LEN) * 100));
          return (
            <button key={r.id} className={'race-lane' + (at >= 0 ? ' pick' : '')} disabled={state !== 'bet'} onClick={() => pick(i)}>
              <Num i={i} />
              <span className="race-info"><b>{koSpecies(r.id)}</b><span>{oddsText(win[i]![0])}배 · {formWord(r.form)}</span></span>
              <span className="race-run">
                <span className="race-mon" style={{ left: `calc(${x}% - ${x * 0.36}px)` }}><Sprite species={r.id} size={36} /></span>
                {(at >= 0 || place >= 0) && <b className={'race-tag' + (place >= 0 ? ' end' : '')}>{place >= 0 ? `${place + 1}등` : def.ordered ? `${at + 1}등으로` : '선택'}</b>}
              </span>
            </button>
          );
        })}
      </div>
      <b style={{ textAlign: 'center' }}>{msg}</b>
      {state === 'bet' && (
        <div className="race-bet">
          <div className="tabs" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>{BET_KINDS.map(k => <button key={k} className={'tab' + (kind === k ? ' on' : '')} title={BETS[k].rule} onClick={() => choose(k)}>{BETS[k].name}</button>)}</div>
          <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>{def.rule} · 포켓몬 {def.n}마리 고르기{def.n > 1 ? (def.ordered ? ' (누른 순서대로 1등부터)' : ' (순서 상관없음)') : ''}</span>
          <div className="row" style={{ gap: 8, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="race-sel">{picks.length ? names({ kind, picks }) : <span className="muted">위에서 포켓몬을 고르세요</span>}</span>
            {full && <span className="chip">배당 <b>{oddsText(odds)}배</b></span>}
            <QtyInput value={n} set={setN} max={Math.max(1, room)} unit="장" />
            <button className="btn" disabled={!full} onClick={put}>담기{full && room > 0 ? ` (${(Math.min(n, room) * TICKET_TP).toLocaleString()} TP)` : ''}</button>
          </div>
        </div>
      )}
      {state === 'bet' && <button className="btn primary" disabled={!slip.length} onClick={go}>출발!{slip.length ? (practice ? PRACTICE : ` (마권 ${ticketCount(slip).toLocaleString()}장 · ${cost.toLocaleString()} TP)`) : ''}</button>}
      {slip.length > 0 && (
        <div className="race-slip">
          {slip.map((t, i) => {
            const o = oddsOf(field, t.kind, t.picks), hit = state === 'done' && hits(t.kind, t.picks, top);
            return (
              <div key={i} className={'race-ticket' + (state === 'done' ? (hit ? ' hit' : ' miss') : '')}>
                <b>{BETS[t.kind].name}</b><span className="race-who">{names(t)}</span>
                <span>{t.n.toLocaleString()}장 × {oddsText(o)}배</span>
                <b className="race-sum">{state === 'done' ? (hit ? `+${ticketPay(field, t, top).toLocaleString()} TP` : '빗나감') : `맞으면 ${Math.round(t.n * TICKET_TP * o).toLocaleString()} TP`}</b>
                {state === 'bet' && <button className="btn small" onClick={() => setSlip(s => s.filter((_, k) => k !== i))}>빼기</button>}
              </div>
            );
          })}
        </div>
      )}
      {state === 'done' && <button className="btn primary" data-numkeys onClick={next}>다음 레이스</button>}
    </GameFrame>
  );
}
