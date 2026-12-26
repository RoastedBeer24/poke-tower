// 함께 보는 레이스 (ui/multi/raceRoom.ts): the host opens a race, everybody has a minute to buy tickets into the same pools, then
// all watch the same run with cheers over the track, and each is paid on their own save. Pieces shared with the solo game: RaceParts.tsx.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go } from '../store';
import { music, sfx } from '../audio';
import { koSpecies } from '../../game/dex';
import { Kbd } from '../components/Kbd';
import { HowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { settleLeftover } from '../components/games/frame';
import { BetNames, Num, RaceBetting, RaceHead, RaceResult } from '../components/games/RaceParts';
import { RaceView } from '../components/games/RaceView';
import { BETS, pickKey, TICKET_TP, ticketCost, ticketCount, type Race, type Ticket } from '../../game/games/race';
import { allSlips, CHEERS, raceOf, seatPay, type RaceDay } from '../../game/games/raceRoom';
import { cheer, isRaceHost, leaveRaceRoom, raceSend, sawFinish, sendSlip, useRaceRoom, type RaceRoomView } from '../multi/raceRoom';

const NO_TICKETS: Ticket[] = [];

export function RaceRoomScreen() {
  const account = useApp(s => s.account), me = account?.username ?? '';
  const tp = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta.tp : 0)) ?? 0;
  const code = useRaceRoom(s => s.code), view = useRaceRoom(s => s.view), at = useRaceRoom(s => s.at), members = useRaceRoom(s => s.members);
  const connected = useRaceRoom(s => s.connected), won = useRaceRoom(s => s.won);
  const [how, setHow] = useState(false);
  const [, setNow] = useState(0);
  useEffect(() => { settleLeftover(); const t = setInterval(() => setNow(Date.now()), 500); return () => { clearInterval(t); settleLeftover(); }; }, []);
  useEffect(() => { if (!code) go('lobby'); }, [code]);
  const no = view?.day.no ?? 0, phase = view?.day.phase;
  const [seen, setSeen] = useState(0); // the race whose finish was shown here
  useEffect(() => { if (phase === 'pick' || phase === 'bet') window.scrollTo?.({ top: 0 }); }, [phase]);
  if (!code) return null;
  const leave = () => { leaveRaceRoom(); settleLeftover(); music('town'); go('lobby'); };
  const day = view?.day, race = day?.card ? raceOf(day.card) : null;
  const left = view?.left !== undefined ? Math.max(0, Math.ceil(view.left - (performance.now() - at) / 1000)) : 0;
  const running = !!day?.run && !!race && phase === 'run' && seen !== no;
  const host = isRaceHost();
  return (
    <div className="col rr-room" style={{ gap: 8 }}>
      <div className="spread">
        <h1>🏇 함께 보는 레이스</h1>
        <div className="row">
          <span className="chip">{tp.toLocaleString()} TP</span>
          <span className="chip">방 코드 {code}</span>
          <InviteFriends code={code} kind="race" />
          <button className="btn small" onClick={() => setHow(true)}>❓ 설명</button>
          <button className="btn" onClick={leave}><Kbd k="Esc" />나가기</button>
        </div>
      </div>
      {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
      {view && !members.includes(view.host) && view.host !== me && members.length > 0 && <div className="box"><p>방장의 연결이 끊겼어요. 돌아오지 않으면 다른 사람이 방을 이어받아요.</p></div>}
      {!view && <div className="box"><p>경주장에 들어가는 중…</p></div>}
      {view && day && (
        <div className="box col rc-wrap rr-main">
          <People view={view} me={me} members={members} race={race} />
          {day.phase === 'pick' && <Pick day={day} host={host} boss={day.seats.find(s => s.id === view.host)?.name ?? view.host} />}
          {race && day.phase !== 'pick' && <RaceHead c={race.card} />}
          {race && day.phase === 'bet' && <Bet key={day.no} day={day} race={race} me={me} tp={tp} left={left} />}
          {race && day.run && running && <div className="rr-stage"><RaceView race={race} run={day.run} live={(view.gone ?? 0) + (performance.now() - at) / 1000} onEnd={() => { setSeen(day.no); sawFinish(day.no); }} /></div>}
          {race && day.run && !running && <Result day={day} race={race} me={me} host={host} won={won?.no === day.no ? won : null} />}
          {day.phase !== 'pick' && <Slips day={day} race={race} me={me} />}
          <Cheers race={race} names={Object.fromEntries(day.seats.map(s => [s.id, s.name]))} live={day.phase !== 'pick'} />
        </div>
      )}
      <span className="muted" style={{ fontSize: 11, textAlign: 'center' }}>마권 값은 출발할 때 각자의 TP로 내고, 맞으면 각자 받아요. 달리는 중에 나가거나 새로고침해도 산 마권은 그대로 정산돼요.</span>
      {how && <HowTo id="raceroom" title="함께 보는 레이스" onClose={() => setHow(false)} />}
    </div>
  );
}

function People({ view, me, members, race }: { view: RaceRoomView; me: string; members: string[]; race: Race | null }) {
  const { day } = view;
  return (
    <div className="row rr-people">
      {day.seats.filter(s => s.nonce).map(s => (
        <span key={s.id} className={'chip' + (s.ready ? ' rr-ready' : '')}>
          {s.id === view.host ? '👑 ' : ''}{s.name}{s.id === me ? ' (나)' : ''}{!members.includes(s.id) && s.id !== me ? ' · 연결 끊김' : ''}
          {race && s.slip.length > 0 && ` · ${ticketCount(s.slip).toLocaleString()}장`}{day.phase === 'bet' && s.ready ? ' · 준비' : ''}
        </span>
      ))}
    </div>
  );
}

function Pick({ day, host, boss }: { day: RaceDay; host: boolean; boss: string }) {
  return (<>
    <b>{host ? '함께 볼 경주를 고르세요. 고르면 1분 동안 마권을 살 수 있어요.' : `방장 ${boss} 님이 경주를 고르고 있어요.`}</b>
    <div className="rc-cards" data-numkeys={host ? '' : undefined}>
      {day.cards.map((c, k) => (
        <button key={c.seed} className="rc-card" disabled={!host} onClick={() => { sfx('confirm'); raceSend({ t: 'rr-open', k }); }}>
          <RaceHead c={c} /><span className="rc-count">{c.n}마리 출전</span>
        </button>
      ))}
    </div>
    {host && <button className="btn" onClick={() => raceSend({ t: 'rr-draw' })}>다른 경주 보기</button>}
  </>);
}

function Bet({ day, race, me, tp, left }: { day: RaceDay; race: Race; me: string; tp: number; left: number }) {
  const seat = day.seats.find(s => s.id === me);
  const [slip, setSlip] = useState<Ticket[]>(seat?.slip ?? []);
  const [msg, setMsg] = useState('');
  const others = useMemo(() => allSlips(day, me), [day, me]);
  // The slip is mine; the host's copy follows it (sent again when a view shows it lost, e.g. after a reconnect).
  const sent = useRef(0), want = JSON.stringify(slip), has = JSON.stringify(seat?.slip ?? []);
  useEffect(() => { if (want !== has) { sent.current = Date.now(); sendSlip(day.no, slip); } }, [want]);
  useEffect(() => {
    if (want === has || !seat) return;
    const t = setTimeout(() => sendSlip(day.no, slip), 1500);
    return () => clearTimeout(t);
  }, [day, want, has]);
  const cost = ticketCost(slip), ready = !!seat?.ready;
  return (
    <RaceBetting race={race} slip={slip} setSlip={setSlip} others={others} tpLeft={tp} msg={msg} setMsg={setMsg}>
      <div className={'rr-clock' + (left <= 10 ? ' hot' : '')}><b>⏱ {left}초</b><span>뒤에 마감하고 출발해요</span></div>
      {slip.length > 0 && <span className="chip">마권 {ticketCount(slip).toLocaleString()}장 · 출발할 때 {cost.toLocaleString()} TP</span>}
      <button className={'btn' + (ready ? '' : ' primary')} disabled={!seat || want !== has} onClick={() => { sfx('confirm'); raceSend({ t: 'rr-ready', on: !ready }); }}>{ready ? '준비 취소' : slip.length ? '준비 완료' : '이번엔 구경만 하기'}</button>
      <span className="muted" style={{ fontSize: 11 }}>모두 준비하면 바로 출발해요. 다른 사람이 산 마권도 같은 배당에 들어가요.</span>
    </RaceBetting>
  );
}

function Result({ day, race, me, host, won }: { day: RaceDay; race: Race; me: string; host: boolean; won: { paid: number; cost: number; void?: boolean } | null }) {
  const slip = day.seats.find(s => s.id === me)?.slip ?? NO_TICKETS, all = useMemo(() => allSlips(day), [day]);
  return (<>
    <b style={{ textAlign: 'center', fontSize: 16 }}>{won?.void ? 'TP가 모자라 이번 마권은 없던 일이 되었다.' : won ? (won.paid ? `${won.paid.toLocaleString()} TP를 받았다!` : '맞은 마권이 없다…') : `${koSpecies(race.field[day.run!.order[0]!]!.id)}의 승리!`}</b>
    <RaceResult race={race} run={day.run!} slip={slip} all={all} />
    {host ? <button className="btn primary" data-numkeys disabled={day.phase !== 'done'} onClick={() => raceSend({ t: 'rr-next' })}>{day.phase === 'done' ? '다음 경주 고르기' : '모두 들어올 때까지 잠시만…'}</button>
      : <span className="muted" style={{ textAlign: 'center' }}>방장이 다음 경주를 고르면 이어져요.</span>}
  </>);
}

/** Who bought what (and, after the finish, what it paid). */
function Slips({ day, race, me }: { day: RaceDay; race: Race | null; me: string }) {
  const seats = day.seats.filter(s => s.slip.length);
  if (!race || !seats.length) return null;
  const over = day.phase === 'done' && day.run;
  return (
    <div className="col" style={{ gap: 4 }}>
      <b>모두의 마권</b>
      <div className="rr-slips">
        {seats.map(s => {
          const pay = over ? seatPay(race, day, s, day.run!.order) : 0, net = pay - ticketCost(s.slip);
          return (
            <div key={s.id} className="rr-slip">
              <span className="spread"><b>{s.name}{s.id === me ? ' (나)' : ''}</b>{over ? <b className={net > 0 ? 'rr-up' : 'muted'}>{net > 0 ? '+' : ''}{net.toLocaleString()} TP</b> : <span className="muted">{(ticketCount(s.slip) * TICKET_TP).toLocaleString()} TP</span>}</span>
              {s.slip.map(t => <span key={pickKey(t.kind, t.picks)} className="rr-line"><i>{BETS[t.kind].name}</i><BetNames race={race} t={t} /><span className="muted">{t.n.toLocaleString()}장</span></span>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Cheers({ race, names, live }: { race: Race | null; names: Record<string, string>; live: boolean }) {
  const list = useRaceRoom(s => s.cheers), [on, setOn] = useState<number | null>(null);
  useEffect(() => setOn(null), [race]);
  return (<>
    <div className="rr-cheers" aria-live="polite">{list.map(c => <span key={c.id} style={{ left: `${6 + ((c.id * 37) % 70)}%` }}><i>{names[c.from] ?? c.from}</i>{c.i !== undefined && race?.field[c.i] ? <><Num i={c.i} />{koSpecies(race.field[c.i]!.id)} </> : ''}{CHEERS[c.k]}</span>)}</div>
    <div className="row rr-cheerbar">
      {live && race && <select value={on ?? ''} onChange={e => setOn(e.target.value === '' ? null : +e.target.value)} aria-label="응원할 포켓몬"><option value="">모두에게</option>{race.field.map((x, i) => <option key={x.id} value={i}>{i + 1}번 {koSpecies(x.id)}</option>)}</select>}
      {CHEERS.map((t, k) => <button key={t} type="button" className="btn small" onClick={() => cheer(k, on ?? undefined)}>{t}</button>)}
    </div>
  </>);
}
