// 깊은 갱도 with friends (game/shaftRoom.ts, ui/multi/shaft.ts): the same floors for 2-4, everybody with a lamp, a team and finds of their own.
import { useEffect, useRef, useState } from 'react';
import { go, useApp } from '../store';
import { updateSlot } from '../save';
import { music, sfx } from '../audio';
import { HowTo } from '../components/bits';
import { InviteFriends } from '../components/InviteFriends';
import { Kbd } from '../components/Kbd';
import { askYes } from '../ask';
import { Over, ShaftPlay, type TripEnd } from '../components/shaft/ShaftPlay';
import { CrewPick, OilPick } from '../components/shaft/parts';
import { FloorPick, Strata } from '../components/shaft/ShaftStart';
import { onWalk, shaftRoom, walkers } from '../multi/shaft';
import { commonLifts, SHAFT_PLAYERS } from '../../game/shaftRoom';
import { BOTTLE, floorOf, goDown, goUp, LAMP, shaftOf } from '../../game/shaft';
import { hasTool } from '../../game/bazaar';
import { noteStat } from '../../game/stats';
import { backToLift } from './Shaft';
import type { TownPos, Visitor } from './Town';

export function ShaftRoomScreen() {
  useApp(s => s.slots); const me = useApp(s => s.account)?.username ?? '', meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null)), code = shaftRoom.use(s => s.code), st = shaftRoom.use(s => s.state), members = shaftRoom.use(s => s.members), connected = shaftRoom.use(s => s.connected), host = shaftRoom.use(s => s.host);
  const [ended, setEnded] = useState<TripEnd | null>(null), [how, setHow] = useState(false), [oil, setOil] = useState(LAMP / BOTTLE), [, move] = useState(0), last = useRef<TownPos | null>(null), begun = useRef('');
  useEffect(() => { if (!code) go('lobby'); }, [code]); useEffect(() => onWalk(() => move(n => n + 1)), []);
  const save = meta ? shaftOf(meta) : null, inTrip = !!st && st.phase === 'dig' && st.in.includes(me), ready = !!st?.ready.includes(me), mineRun = save?.run;
  // the trip begins on every device: the lamp is filled from one's own store
  useEffect(() => {
    if (!st || !inTrip || begun.current === st.match) return; begun.current = st.match; if (mineRun?.id === st.match) return; let bad = false;
    updateSlot(s => { if (shaftOf(s.meta).run) goUp(s.meta); const o = shaftOf(s.meta); if (!goodStart(st.floor, o.deep ?? 0)) o.deep = Math.max(o.deep ?? 0, 1); bad = !!goDown(s.meta, { floor: st.floor, team: o.team ?? [], oil: Math.max(1, oil) * BOTTLE, seed: st.seed, id: st.match, shared: true }); if (!bad) noteStat(s.meta, 'shaft:online'); }); if (bad) shaftRoom.send({ t: 'sh-up', m: st.match });
  }, [inTrip, st?.match]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!code || !meta) return null;
  const name = (p: string) => st?.names[p] ?? p, leave = async () => { if (inTrip && !(await askYes('갱도 안이에요. 찾은 것을 가지고 올라가 방에서 나갈까요?'))) return; updateSlot(s => { if (shaftOf(s.meta).run?.shared) goUp(s.meta); }); shaftRoom.leave(); backToLift(); };
  if (st && inTrip && mineRun?.id === st.match) {
    const map = floorOf(st.seed, st.floor).map, others = (): Visitor[] => st.in.filter(p => p !== me && members.includes(p)).flatMap(p => { const w = walkers.get(p); return w && w.n === st.floor ? [{ id: p, name: name(p), map, x: w.x, y: w.y, dir: w.dir, look: `hero_${st.look[p] ?? 'm'}` }] : []; });
    return <ShaftPlay net={{ st, me, over: setEnded, send: d => shaftRoom.send(d), now: shaftRoom.now, others, walk: p => { last.current = p; if (p.map === map) shaftRoom.shout({ t: 'sh-at', m: st.match, n: st.floor, x: p.x, y: p.y, dir: p.dir }); } }} onOver={() => { music('town'); go('shaftroom'); }} />;
  }
  if (mineRun?.shared && !inTrip) return <Ended onClose={() => { updateSlot(s => { goUp(s.meta); }); }} />;
  const tool = hasTool(meta, 'pickaxe'), can = tool && (save!.oil ?? 0) >= BOTTLE, all = !!st && st.players.every(p => st.ready.includes(p));
  return <div className="col" style={{ gap: 10, maxWidth: 1000, width: '100%', alignSelf: 'center' }}>
    <div className="spread"><h1>⛏️ 깊은 갱도 · 친구와 함께</h1><div className="row"><span className="chip">방 코드 {code}</span><InviteFriends code={code} kind="shaft" /><button className="btn small" onClick={() => setHow(true)}>❓ 설명</button><button className="btn" onClick={() => void leave()}><Kbd k="Esc" />나가기</button></div></div>
    {!connected && <div className="box"><p>서버에 연결하는 중…</p></div>}
    {st && <>
      <div className="box col" style={{ gap: 8 }}><b>참가자 {st.players.length} / {SHAFT_PLAYERS}</b><div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{st.players.map(p => <span key={p} className="chip">{name(p)}{p === me ? ' (나)' : ''} · 가장 깊이 {st.deep[p] ?? 0}층 · {st.phase === 'dig' ? (st.in.includes(p) ? '갱도 안' : '대기실') : st.ready.includes(p) ? <b style={{ color: 'var(--good)' }}>준비 완료</b> : '준비 중'}{members.includes(p) || p === me ? '' : ' · 연결 끊김'}</span>)}</div></div>
      {st.phase === 'dig' ? <div className="box"><p>친구들이 {st.floor}층을 탐험하는 중이에요. 모두 올라오면 다음 탐험에 함께할 수 있어요.</p></div> : <>
        <Strata boss={save!.boss ?? []} />
        <div className="box col" style={{ gap: 8 }}><b>시작할 층 <small className="muted">(모두가 승강기를 찾은 층까지, 방장이 골라요)</small></b><FloorPick list={commonLifts(st)} floor={st.floor} deep={save!.deep ?? 0} set={host ? n => shaftRoom.send({ t: 'sh-floor', n }) : undefined} /></div>
        <div className="box"><CrewPick meta={meta} team={save!.team ?? []} set={l => updateSlot(s => { shaftOf(s.meta).team = l; })} /></div>
        <div className="box"><OilPick meta={meta} n={oil} set={setOil} /></div>
        {!tool && <p className="sh-warn">곡괭이가 있어야 해요. 광장의 도구 노점에서 살 수 있어요.</p>}
        <div className="row" style={{ gap: 8, justifyContent: 'center' }}><button className={'btn' + (ready ? '' : ' primary')} disabled={!can} onClick={() => { sfx('confirm'); shaftRoom.send({ t: 'sh-ready', on: !ready }); }}>{!can ? (tool ? '등불 기름이 필요해요' : '곡괭이가 필요해요') : ready ? '준비 취소' : '준비 완료'}</button>{host && <button className="btn primary" disabled={!all || st.players.length < 2} onClick={() => shaftRoom.send({ t: 'sh-start' })}>{st.players.length < 2 ? '친구가 들어오면 시작할 수 있어요' : all ? `${st.floor}층으로 내려가기` : '모두 준비하면 시작할 수 있어요'}</button>}</div>
      </>}
    </>}
    {ended && <Over e={ended} onClose={() => setEnded(null)} />}
    {how && <HowTo id="shaft" title="깊은 갱도" onClose={() => setHow(false)} />}
  </div>;
}
const goodStart = (floor: number, deep: number) => floor === 1 || floor <= deep;
/** The room's trip is over for this player (left behind while away): what was found is kept. */
function Ended({ onClose }: { onClose: () => void }) { useEffect(() => { onClose(); }, []); return null; } // eslint-disable-line react-hooks/exhaustive-deps
