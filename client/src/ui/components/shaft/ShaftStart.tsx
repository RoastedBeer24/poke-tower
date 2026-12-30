// 깊은 갱도: the window at the lift in the mine's hall: which floor, who comes along, how much oil. A trip left open (a reload) is gone on with from here.
import { useState } from 'react';
import { go } from '../../store';
import { updateSlot } from '../../save';
import { sfx } from '../../audio';
import { Modal } from '../bits';
import { useMeta } from '../games/frame';
import { Kbd } from '../Kbd';
import { BOTTLE, FLOORS, goDown, goUp, isBossFloor, LAMP, lifts, shaftOf, STRATA, stratumOf, type Stratum } from '../../../game/shaft';
import { koSpecies } from '../../../game/dex';
import { hasTool } from '../../../game/bazaar';
import { CrewPick, FindList, OilPick } from './parts';

export function FloorPick({ list, floor, set, deep }: { list: number[]; floor: number; set?: (n: number) => void; deep: number }) {
  return <div className="sh-floors" data-numkeys>{list.map(f => <button key={f} className={'btn small' + (f === floor ? ' primary' : '')} aria-pressed={f === floor} disabled={!set} onClick={() => { sfx('select'); set!(f); }}>{f}층</button>)}<small className="muted">{STRATA[stratumOf(floor)].name} · 가장 깊이 간 곳 {deep ? `${deep}층` : '없음'}{deep < FLOORS ? ' · 5층마다 승강기가 있어 다음부터 그곳에서 시작해요' : ''}</small></div>;
}
export function Strata({ boss }: { boss: number[] }) { return <div className="sh-strata">{([1, 2, 3, 4] as Stratum[]).map(t => <span key={t} className={boss.includes(t) ? 'done' : ''} data-t={t}><b>{STRATA[t].name}</b><small>{(t - 1) * 10 + 1}~{t * 10}층 · 우두머리 {koSpecies(STRATA[t].boss)}{boss.includes(t) ? ' ✓' : ''}</small></span>)}</div>; }
export function ShaftStart({ onClose, onFriends }: { onClose: () => void; onFriends?: () => void }) {
  const meta = useMeta(), s = shaftOf(meta), list = lifts(s), [floor, setFloor] = useState(list[list.length - 1]!), [team, setTeam] = useState<string[]>(s.team ?? []), [oil, setOil] = useState(Math.min(LAMP, s.oil ?? 0) / BOTTLE | 0), run = s.run, tool = hasTool(meta, 'pickaxe');
  const start = () => { let why: string | null = 'x'; updateSlot(q => { why = goDown(q.meta, { floor, team, oil: Math.max(1, oil) * BOTTLE, seed: Math.floor(Math.random() * 2 ** 32), id: Math.random().toString(36).slice(2, 10) }); }); if (why) { sfx('error'); return; } sfx('confirm'); go('shaft'); };
  return <Modal title="깊은 갱도" className="wide" help="shaft" onClose={onClose}>
    <div className="col" style={{ gap: 12 }}>
      <Strata boss={s.boss ?? []} />
      {run ? <div className="box col" style={{ gap: 8 }}><b>{run.floor}층에서 멈춰 둔 탐험이 있어요.</b><FindList got={run.got} /><div className="row" style={{ gap: 8 }}><button className="btn primary" onClick={() => { updateSlot(q => { const r = shaftOf(q.meta).run; if (r) delete r.shared; }); sfx('confirm'); go('shaft'); }}>이어서 내려가기</button><button className="btn" onClick={() => { updateSlot(q => { goUp(q.meta); }); sfx('confirm'); }}>탐험 마치기</button></div></div> : <>
        <div className="box col" style={{ gap: 8 }}><b>시작할 층</b><FloorPick list={list} floor={floor} set={setFloor} deep={s.deep ?? 0} />{isBossFloor(floor) && !(s.boss ?? []).includes(stratumOf(floor)) && <small className="sh-warn">이 층에는 우두머리 {koSpecies(STRATA[stratumOf(floor)].boss)}{' '}(Lv.{STRATA[stratumOf(floor)].level})이 기다리고 있어요.</small>}</div>
        <div className="box"><CrewPick meta={meta} team={team} set={l => { setTeam(l); updateSlot(q => { shaftOf(q.meta).team = l; }); }} /></div>
        <div className="box"><OilPick meta={meta} n={oil} set={setOil} /></div>
        {!tool && <p className="sh-warn">곡괭이가 있어야 해요. 광장의 도구 노점에서 살 수 있어요.</p>}
        <div className="row" style={{ gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}><button className="btn primary" disabled={!tool || (s.oil ?? 0) < BOTTLE || oil < 1} onClick={start}><Kbd k="Enter" />{(s.oil ?? 0) < BOTTLE ? '등불 기름이 필요해요' : `${floor}층으로 내려가기`}</button>{onFriends && <button className="btn" onClick={onFriends}>친구와 함께 (2~4인)</button>}</div>
      </>}
      <small className="muted" style={{ textAlign: 'center' }}>지금까지 {(s.trips ?? 0).toLocaleString()}번 내려가 바위 {(s.rocks ?? 0).toLocaleString()}개를 깼어요. 기름이 떨어져도 찾은 것은 모두 가지고 올라와요.</small>
    </div>
  </Modal>;
}
