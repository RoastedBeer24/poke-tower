// 포켓몬 레이스: the pieces of the screen shared by the solo game (Race.tsx) and the room (ui/screens/RaceRoom.tsx): the race's
// head, the 출마표 with the slip being filled, and the result with the dividends. `others` = the other players' tickets, which sit in
// the same pools (empty in the solo game).
import { useMemo, useState, type ReactNode } from 'react';
import { sfx } from '../../audio';
import { koAbility, koMove, koSpecies, koType, species } from '../../../game/dex';
import {
  addTicket, BET_KINDS, BETS, betRule, crowdShare, dividends, hits, margin, MAX_TICKETS, oddsOf, oddsText, pickKey, placesOf,
  TICKET_TP, ticketCount, ticketPay, timeText, type BetKind, type Race, type Ticket,
} from '../../../game/games/race';
import { abilityMods, abilityText, cardName, distKind, GOING_KO, KINDS, STAT_KO, SURFACE_KO, SURFACE_STAT, WEATHER_ICON, WEATHER_KO, type Card, type Mods, type StatId } from '../../../game/games/raceTrack';
import { RACE_SKILLS, skillUse, WHEN_KO } from '../../../game/games/raceSkills';
import { ctxOf, gradeOf, headOf, raceStats, STYLE_KO, STYLE_NOTE, type Run } from '../../../game/games/raceSim';
import { arena } from '../../assets';
import { TypeBadge } from '../bits';
import { QtyInput } from '../QtyInput';
import { Sprite } from '../Sprite';
import { cornerCard } from './frame';
import { NUM_BG, numFg } from './RaceView';

export const Num = ({ i }: { i: number }) => <i className="race-no" style={{ background: NUM_BG[i], color: numFg(i) }}>{i + 1}</i>;
const NONE: Ticket[] = [];
/** Is what the ability does here a drawback on the whole? */
const hurts = (m: Partial<Mods>) => (m.v ?? 0) + ((m.start ?? 0) + (m.mid ?? 0) + (m.last ?? 0) + (m.accum ?? 0)) / 3 + (m.sta ?? 0) * 9 + (m.weak ?? 0) / 4 < 0;
/** What this track asks for besides speed. */
const wants = (c: Card) => (Object.entries(SURFACE_STAT[c.course.surface]) as [StatId, number][]).sort((a, b) => b[1] - a[1]).map(([k]) => STAT_KO[k]).join(' · ');
const STATS: StatId[] = ['spe', 'sta', 'pow', 'gut', 'wit'];
const wildText = (p: number) => (p === 0 ? '폭주 안 함' : p < 0.1 ? '침착함' : p < 0.22 ? '폭주 보통' : '폭주 잦음');
const condOf = (c: Card) => `${WEATHER_ICON[c.weather]} ${WEATHER_KO[c.weather]}${c.weather === 'none' ? '' : ` · 주로 ${GOING_KO[c.going]}`}`;

/** The runners of a bet: numbers and names. */
export const BetNames = ({ race, t }: { race: Race; t: { kind: BetKind; picks: number[] } }) => <>{t.picks.map((i, k) => <span key={i} className="rc-name">{k > 0 && <span className="muted">{BETS[t.kind].ordered ? ' → ' : ' · '}</span>}<Num i={i} />{koSpecies(race.field[i]!.id)}</span>)}</>;
export function RaceHead({ c }: { c: Card }) {
  return (
    <div className="rc-head" style={{ backgroundImage: `linear-gradient(90deg, rgba(10,14,28,.82), rgba(10,14,28,.35)), url(${arena(c.course.arena).bg})` }}>
      <span><b className={`rc-tag ${c.kind}`}>{KINDS[c.kind].tag}</b> <b className="rc-title">{cardName(c, koType)}</b></span>
      <span>{c.course.name} · {SURFACE_KO[c.course.surface]} {c.dist.toLocaleString()}m ({distKind(c.dist)}) · {condOf(c)}</span>
      <span className="rc-note">{c.kind === 'type' ? `${koType(c.type!)}타입 포켓몬만` : KINDS[c.kind].rule} · {c.course.note} · 이 주로는 <b>{wants(c)}</b> 중요</span>
    </div>
  );
}
/** Each runner's place in the crowd's favour (1 = the favourite). */
export const fameOf = (race: Race): number[] => { const o = race.crowd.map((_, i) => i).sort((a, b) => race.crowd[b]! - race.crowd[a]!); return race.crowd.map((_, i) => o.indexOf(i) + 1); };

/** The 출마표 and the slip. `tpLeft` = TP free to spend (Infinity in a practice round). */
export function RaceBetting({ race, slip, setSlip, others = NONE, tpLeft, msg, setMsg, children, after }: {
  race: Race; slip: Ticket[]; setSlip: (t: Ticket[]) => void; others?: Ticket[]; tpLeft: number; msg: string; setMsg: (s: string) => void; children: ReactNode; after?: ReactNode;
}) {
  const [kind, setKind] = useState<BetKind>('win');
  const [picks, setPicks] = useState<number[]>([]);
  const [n, setN] = useState(1);
  const def = BETS[kind], full = picks.length === def.n, left = MAX_TICKETS - ticketCount(slip);
  const room = Math.min(left, Math.floor(tpLeft / TICKET_TP) - ticketCount(slip));
  const all = useMemo(() => [...others, ...slip], [others, slip]);
  const win = useMemo(() => race.field.map((_, i) => oddsOf(race, 'win', [i], all)), [race, all]);
  const fame = useMemo(() => fameOf(race), [race]);
  // the bets the crowd likes most, of the kind being bought
  const liked = useMemo(() => {
    const out: { picks: number[]; s: number }[] = [], k = BETS[kind], f = race.field.length;
    const walk = (p: number[]) => { if (p.length === k.n) { out.push({ picks: p, s: crowdShare(race, kind, p) }); return; } for (let i = 0; i < f; i++) if (!p.includes(i) && (k.ordered || !p.length || i > p[p.length - 1]!)) walk([...p, i]); };
    walk([]);
    return out.sort((a, b) => b.s - a.s).slice(0, 8);
  }, [race, kind]);

  const choose = (k: BetKind) => { setKind(k); setPicks(p => p.slice(0, BETS[k].n)); cornerCard(); };
  const pick = (i: number) => { cornerCard(); setPicks(p => (p.includes(i) ? p.filter(x => x !== i) : p.length < def.n ? [...p, i] : [...p.slice(0, def.n - 1), i])); };
  const put = () => {
    if (!full) return;
    if (room <= 0) return setMsg(left <= 0 ? `마권은 한 경주에 ${MAX_TICKETS.toLocaleString()}장까지예요.` : 'TP가 모자라요.');
    setSlip(addTicket(slip, kind, picks, Math.min(n, room))); setPicks([]); sfx('confirm'); setMsg('');
  };
  const names = (t: { kind: BetKind; picks: number[] }) => <BetNames race={race} t={t} />;
  return (<>
          <div className="rc-cols">
            <div className="rc-field" data-numkeys>
              {race.field.map((x, i) => {
                const st = raceStats(x.id), at = picks.indexOf(i), on = abilityMods(x.ability, ctxOf(race.card)), mind = headOf(race.card, x), key = SURFACE_STAT[race.card.course.surface];
                return (
                  <button key={x.id} className={'rc-row' + (at >= 0 ? ' pick' : '')} onClick={() => pick(i)}>
                    <Num i={i} />
                    <span className="rc-face"><Sprite species={x.id} size={38} /></span>
                    <span className="rc-who"><b>{race.marks[i] && <em className="rc-mark" title="예상지의 표시">{race.marks[i]}</em>}{koSpecies(x.id)}</b><span>{species(x.id).types.map(t => <TypeBadge key={t} type={t} />)}</span></span>
                    <span className="rc-stats">{STATS.map(k => <span key={k} className={key[k] ? 'key' : ''} title={`${STAT_KO[k]} ${st[k]}${key[k] ? ' (이 주로에서 중요)' : ''}`}><i>{STAT_KO[k]}</i><b className={'g' + gradeOf(st[k])}>{gradeOf(st[k])}</b></span>)}</span>
                    <span className="rc-form">
                      <span><span title={STYLE_NOTE[x.style]}>{STYLE_KO[x.style]}</span> · <span title="기술이 나올 확률 (지능)">기술 {Math.round(mind.skill * 100)}%</span> · <span className={mind.wild >= 0.22 ? 'rc-wild' : ''} title="폭주하면 힘을 헛쓴다 (지능이 높을수록 드물다)">{wildText(mind.wild)}</span>{race.card.kind === 'handicap' && ` · 짐 ${x.kg}kg`}</span>
                      <span className={on ? (hurts(on) ? 'rc-ab off' : 'rc-ab on') : 'rc-ab'}>{koAbility(x.ability)}: {on || abilityText(x.ability) === '달리기에는 영향이 없다' ? abilityText(x.ability) : `${abilityText(x.ability)} (이번엔 해당 없음)`}</span>
                      <span className="rc-skills">{x.skills.map(k => <em key={k} title={skillUse(k)}><i>{WHEN_KO[RACE_SKILLS[k]!.on]}</i>{koMove(k)}</em>)}</span>
                    </span>
                    <span className="rc-odds"><b className={fame[i]! <= 3 ? 'hot' : ''}>{oddsText(win[i]!)}</b><span>{fame[i]}번 인기</span></span>
                    {at >= 0 && <b className="rc-at">{def.ordered ? `${at + 1}등으로` : '선택'}</b>}
                  </button>
                );
              })}
            </div>
            <div className="rc-side">
              <div className="tabs" style={{ flexWrap: 'wrap' }}>{BET_KINDS.map(k => <button key={k} className={'tab' + (kind === k ? ' on' : '')} title={betRule(k, race.field.length)} onClick={() => choose(k)}>{BETS[k].name}</button>)}</div>
              <span className="muted" style={{ fontSize: 12 }}>{betRule(kind, race.field.length)}{def.n > 1 ? ` · ${def.n}마리 고르기${def.ordered ? ' (누른 순서가 등수)' : ''}` : ''}</span>
              <span className="race-sel">{picks.length ? names({ kind, picks }) : <span className="muted">출마표에서 포켓몬을 고르세요</span>}</span>
              <div className="row" style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <QtyInput value={n} set={setN} max={Math.max(1, room)} unit="장" />
                {full && <span className="chip">예상 배당 <b>{oddsText(oddsOf(race, kind, picks, [...others, ...addTicket(slip, kind, picks, Math.min(n, Math.max(0, room)))]))}배</b></span>}
              </div>
              <button className="btn" disabled={!full} onClick={put}>마권 담기{full && room > 0 ? ` (${(Math.min(n, room) * TICKET_TP).toLocaleString()} TP)` : ''}</button>
              {msg && <b style={{ fontSize: 13 }}>{msg}</b>}
              {slip.length > 0 && <div className="race-slip">{slip.map((t, i) => { const o = oddsOf(race, t.kind, t.picks, all); return (
                <div key={pickKey(t.kind, t.picks)} className="race-ticket"><b>{BETS[t.kind].name}</b><span className="race-who">{names(t)}</span><span>{t.n.toLocaleString()}장 × {oddsText(o)}배</span><b className="race-sum">맞으면 {Math.round(t.n * TICKET_TP * o).toLocaleString()} TP</b><button className="btn small" onClick={() => setSlip(slip.filter((_, k) => k !== i))}>빼기</button></div>
              ); })}</div>}
              {children}
              <details className="rc-liked" open><summary>{def.name} 인기 순위</summary>{liked.map(l => <button key={l.picks.join('-')} onClick={() => { cornerCard(); setPicks(l.picks); }}><span>{names({ kind, picks: l.picks })}</span><b>{oddsText(oddsOf(race, kind, l.picks, all))}</b></button>)}</details>
              {after}
            </div>
          </div>
          {placesOf(race.field.length) === 2 && <span className="muted" style={{ fontSize: 11 }}>출전이 7마리 이하인 경주라 연승식은 2등까지만 맞은 것으로 쳐요.</span>}
  </>);
}

/** The order of finish, my tickets and the dividends (`all` = every ticket in the pools). */
export function RaceResult({ race, run, slip, all }: { race: Race; run: Required<Run>; slip: Ticket[]; all: Ticket[] }) {
  const fame = useMemo(() => fameOf(race), [race]);
  const names = (t: { kind: BetKind; picks: number[] }) => <BetNames race={race} t={t} />;
  return (
            <div className="rc-cols">
              <div className="rc-result">{run.order.map((i, k) => (
                <div key={i} className={k < 3 ? `rc-res top${k + 1}` : 'rc-res'}><b>{k + 1}등</b><Num i={i} /><span className="rc-face sm"><Sprite species={race.field[i]!.id} size={30} /></span><span className="rc-rn">{koSpecies(race.field[i]!.id)}</span><span className="muted">{fame[i]}번 인기</span><span>{k ? margin(run.time[i]! - run.time[run.order[k - 1]!]!) : timeText(run.time[i]!)}</span></div>
              ))}</div>
              <div className="rc-side">
                <b>산 마권</b>
                <div className="race-slip">{!slip.length && <span className="muted" style={{ fontSize: 12 }}>산 마권이 없어요.</span>}{slip.map(t => { const hit = hits(t.kind, t.picks, run.order); return (
                  <div key={pickKey(t.kind, t.picks)} className={'race-ticket' + (hit ? ' hit' : ' miss')}><b>{BETS[t.kind].name}</b><span className="race-who">{names(t)}</span><span>{t.n.toLocaleString()}장</span><b className="race-sum">{hit ? `+${ticketPay(race, all, t, run.order).toLocaleString()} TP` : '빗나감'}</b></div>
                ); })}</div>
                <b>확정 배당</b>
                <div className="rc-div">{dividends(race, all, run.order).map(d => <div key={pickKey(d.kind, d.picks)}><span>{BETS[d.kind].name}</span><span>{d.picks.map((i, k) => <span key={i}>{k > 0 && (BETS[d.kind].ordered ? ' → ' : ' · ')}<Num i={i} /></span>)}</span><b>{oddsText(d.odds)}배</b></div>)}</div>
              </div>
            </div>
  );
}
