// 포켓몬 레이스 (rules: race.ts betting, raceTrack.ts tracks / kinds / abilities, raceSim.ts the run): choose one of three
// races, read the field, buy tickets (마권), watch it run (RaceView.tsx), then the result and the dividends. The 출마표, the slip and
// the result are RaceParts.tsx (shared with 함께 보는 레이스, ui/screens/RaceRoom.tsx).
import { useEffect, useRef, useState } from 'react';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { Rng } from '../../../game/rng';
import { blockedWhy, practiceNow, startPlay } from '../../../game/games/common';
import { makeRace, racePay, startRace, ticketCost, ticketCount, type Race, type Ticket } from '../../../game/games/race';
import type { Card } from '../../../game/games/raceTrack';
import { threeCards as draw } from '../../../game/games/raceRoom';
import type { Run } from '../../../game/games/raceSim';
import { cornerCard, cornerResult, GameFrame, payRound, PRACTICE, useMeta, useSeat } from './frame';
import { RaceView } from './RaceView';
import { RaceBetting, RaceHead, RaceResult } from './RaceParts';

const rnd = () => new Rng();
const threeCards = (): Card[] => draw(rnd());

export function RaceGame({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [cards, setCards] = useState<Card[]>(threeCards);
  const [race, setRace] = useState<Race | null>(null);
  const [run, setRun] = useState<Required<Run> | null>(null);
  const [state, setState] = useState<'pick' | 'bet' | 'run' | 'done'>('pick');
  const [slip, setSlip] = useState<Ticket[]>([]);
  const [msg, setMsg] = useState('');
  const [owed, setOwed] = useState(0); // the payout of a race still running (paid if the window closes first)
  const paidOut = useRef(false);
  useSeat('race', state === 'run' ? owed : null);
  const practice = practiceNow(meta, 'race');
  const cost = ticketCost(slip);
  useEffect(() => { document.querySelector('.modal:has(.rc-wrap)')?.scrollTo?.({ top: 0 }); }, [state]);

  const open = (c: Card) => { const q = makeRace(c); setRace(q); setSlip([]); setRun(null); setState('bet'); setMsg(''); cornerCard(); };
  const go = () => {
    if (!race || state !== 'bet' || !slip.length) return;
    const why = blockedWhy(meta, 'race', cost);
    if (why) return setMsg(why);
    updateSlot(s => startPlay(s.meta, 'race', cost));
    const r = startRace(race, rnd().state);
    paidOut.current = false; setOwed(racePay(race, slip, r.order)); setRun(r); setState('run'); setMsg(''); sfx('confirm');
  };
  const finish = () => {
    if (paidOut.current) return;
    paidOut.current = true;
    const { paid, free } = payRound('race', owed);
    cornerResult(paid, cost, free && owed > 0);
    setMsg(owed ? (free ? `맞혔다!${PRACTICE}` : `${paid.toLocaleString()} TP를 받았다!`) : '맞은 마권이 없다…');
    setState('done');
  };
  return (
    <GameFrame id="race" onClose={onClose} wide>
      <div className="rc-wrap">
        {state === 'pick' && (
          <>
            <b>어느 경주에 걸까요?</b>
            <div className="rc-cards" data-numkeys>
              {cards.map(c => (
                <button key={c.seed} className="rc-card" onClick={() => open(c)}>
                  <RaceHead c={c} />
                  <span className="rc-count">{c.n}마리 출전</span>
                </button>
              ))}
            </div>
            <button className="btn" onClick={() => { cornerCard(); setCards(threeCards()); }}>다른 경주 보기</button>
          </>
        )}
        {race && state !== 'pick' && <RaceHead c={race.card} />}
        {race && state === 'bet' && (
          <RaceBetting key={race.card.seed} race={race} slip={slip} setSlip={setSlip} tpLeft={practice ? Infinity : meta.tp ?? 0} msg={msg} setMsg={setMsg}
            after={<button className="btn small" onClick={() => { cornerCard(); setRace(null); setState('pick'); }}>다른 경주 고르기</button>}>
              <button className="btn primary" disabled={!slip.length} onClick={go}>출발!{slip.length ? (practice ? PRACTICE : ` (마권 ${ticketCount(slip).toLocaleString()}장 · ${cost.toLocaleString()} TP)`) : ''}</button>
          </RaceBetting>
        )}
        {race && run && state === 'run' && <RaceView race={race} run={run} onEnd={finish} />}
        {race && run && state === 'done' && (
          <>
            <b style={{ textAlign: 'center', fontSize: 16 }}>{msg}</b>
            <RaceResult race={race} run={run} slip={slip} all={slip} />
            <button className="btn primary" data-numkeys onClick={() => { setCards(threeCards()); setRace(null); setRun(null); setState('pick'); setMsg(''); }}>다음 경주</button>
          </>
        )}
      </div>
    </GameFrame>
  );
}
