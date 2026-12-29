// 작업 현황 (스마트로토무 app, game/rerun.ts): 파견 원정, the farm's 가공기 and the 제련로 on one page; one button takes all that is
// done and starts the same again.
import { useEffect, useState } from 'react';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { toast, useApp } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { holdInput } from '../inputGuard';
import { homeOf, goodIcon, machineSlots, farmSkills, GOOD_NAME, RECIPES } from '../../game/home';
import { forgeOf, smeltSlots, ORES, BAR_OF } from '../../game/forge';
import { ORE_PIC, Pic } from './orePic';
import { PLACES, TRIP_SLOTS, activeTrips, tripEnd } from '../../game/expedition';
import { redoBatches, redoSmelts, rerunAll, rerunPart, takeDone, waiting, waitingPart, type RerunPart } from '../../game/rerun';
import { NEW_FARM } from '../../game/farm/flag';
import { craftMax } from '../../game/farm/farm';
import type { Meta } from '../../game/types';

const left = (ms: number) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분 남음` : `${m}분 남음`; };
function Row({ pic, name, note, done, again }: { pic: React.ReactNode; name: string; note?: string; done?: boolean; again?: boolean }) {
  return (
    <div className="box" style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 10px', opacity: again ? 0.75 : 1 }}>
      <span style={{ width: 36, textAlign: 'center', flex: 'none', fontSize: 22 }}>{pic}</span>
      <b className="grow" style={{ minWidth: 0 }}>{name}</b>
      <span className={done || again ? '' : 'muted'} style={{ fontSize: 12 }}>{done ? '✅ 다 됐어요' : again ? '↻ 다시 돌릴 수 있어요' : note}</span>
    </div>
  );
}

export function WorkBoard({ onClose, openTrips }: { onClose: () => void; openTrips: () => void }) {
  const live = useApp(s => s.slots[s.slot!]!.meta);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  const meta = structuredClone({ home: live.home, works: live.works, expedition: live.expedition, skills: live.skills, storage: live.storage }) as Meta;
  const h = homeOf(meta), f = forgeOf(meta), trips = activeTrips(meta);
  const redoB = redoBatches(meta, now), redoS = redoSmelts(meta, now), n = waiting(meta, now), slots = smeltSlots(meta);
  const run = (part?: RerunPart) => {
    let r: ReturnType<typeof rerunAll> = { got: [], started: [], failed: [] };
    updateSlot(s => { r = part ? rerunPart(s.meta, part) : rerunAll(s.meta); });
    setNow(Date.now());
    holdInput(300);
    sfx(r.started.length || r.got.length ? 'confirm' : 'error');
    if (r.got.length) toast(`받은 것: ${r.got.join(' / ')}`);
    if (r.started.length) toast(`다시 시작: ${r.started.join(', ')}`);
    if (r.failed.length) toast(`시작하지 못한 것: ${r.failed.join(' / ')}`);
  };
  const take = () => {
    let got: string[] = [];
    updateSlot(s => { got = takeDone(s.meta); });
    setNow(Date.now());
    if (got.length) { sfx('confirm'); toast(`받은 것: ${got.join(', ')}`); }
  };
  const again = (part: RerunPart) => { const k = waitingPart(meta, part, now); return <button className="btn small" disabled={!k} onClick={() => run(part)}>↻ 다시{k ? ` (${k})` : ''}</button>; };
  const batchDone = (h.machines ?? []).some(b => b.end <= now) || (f.smelt ?? []).some(b => b.end <= now);
  return (
    <Modal title="작업 현황" className="wide" onClose={onClose}>
      <div className="col" style={{ gap: 12 }}>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
          <button className="btn primary" data-numkeys disabled={!n} onClick={() => run()}>{n ? `모두 받고 같은 설정으로 다시 돌리기 (${n})` : '지금 받거나 다시 돌릴 것이 없어요'}</button>
          {batchDone && <button className="btn" onClick={take}>가공 · 제련만 받기</button>}
          <span className="muted" style={{ fontSize: 12 }}>끝난 원정은 같은 팀을 같은 곳에, 가공기와 제련로는 지난번과 같은 재료를 넣어요. 재료가 모자라면 그 자리는 비워 둬요.</span>
        </div>
        <div className="pc-grid2">
          <section className="col" style={{ gap: 6 }}>
            <div className="spread"><b>파견 원정 <span className="muted" style={{ fontSize: 12 }}>{trips.length}/{TRIP_SLOTS}</span></b><span className="row" style={{ gap: 6 }}>{again('trips')}<button className="btn small" onClick={openTrips}>원정 보내기</button></span></div>
            {!trips.length && <span className="muted">나가 있는 원정대가 없어요.</span>}
            {trips.map(t => <Row key={t.id} pic={PLACES[t.place].icon} name={`${PLACES[t.place].name} · ${t.h}시간`} done={tripEnd(t) <= now} note={left(tripEnd(t) - now)} />)}
            {trips.length > 0 && <div className="row" style={{ gap: 2 }}>{trips.flatMap(t => t.sp.map((sp, i) => <Sprite key={t.id + i} species={sp} size={30} />))}</div>}
          </section>
          <section className="col" style={{ gap: 6 }}>
            {NEW_FARM && live.farm && <><div className="spread"><b>농장 가공 라인 <span className="muted" style={{ fontSize: 12 }}>{live.farm.cfg.craft.filter(c => c.on).length}/{craftMax(live)}</span></b></div>{live.farm.cfg.craft.slice(0, craftMax(live)).map((c, i) => <Row key={'c' + i} pic={<img src={goodIcon(c.p)} alt="" width={28} height={28} style={{ imageRendering: 'pixelated' }} />} name={GOOD_NAME[c.p]} note={c.on ? '일꾼이 만드는 중' : '쉬는 중'} />)}{!craftMax(live) && <span className="muted">가공장을 지으면 일꾼이 작물을 가공해요.</span>}</>}
            {!NEW_FARM && <><div className="spread"><b>가공기 <span className="muted" style={{ fontSize: 12 }}>{(h.machines ?? []).length}/{machineSlots(h.level, farmSkills(meta))}</span></b>{again('batches')}</div>
            {(h.machines ?? []).map(b => <Row key={b.id ?? b.end} pic={<img src={goodIcon(b.p)} alt="" width={28} height={28} style={{ imageRendering: 'pixelated' }} />} name={GOOD_NAME[b.p]} done={b.end <= now} note={left(b.end - now)} />)}
            {redoB.map((x, i) => <Row key={'r' + i} pic={<img src={goodIcon(x.p)} alt="" width={28} height={28} style={{ imageRendering: 'pixelated' }} />} name={`${RECIPES[x.p].name} (${GOOD_NAME[x.g]}${x.f ? ' · 석탄' : ''})`} again />)}
            {!(h.machines ?? []).length && !redoB.length && <span className="muted">돌고 있는 가공기가 없어요. 마이 하우스의 「가공」 탭에서 넣어요.</span>}</>}
            <div className="spread" style={{ marginTop: 6 }}><b>제련로 <span className="muted" style={{ fontSize: 12 }}>{(f.smelt ?? []).length}/{slots}</span></b>{again('smelts')}</div>
            {(f.smelt ?? []).map(b => <Row key={b.id} pic={<Pic k={ORE_PIC[BAR_OF[b.metal]]} scale={1} />} name={`${ORES[BAR_OF[b.metal]].name} ${b.n}개`} done={b.end <= now} note={left(b.end - now)} />)}
            {redoS.map((x, i) => <Row key={'s' + i} pic={<Pic k={ORE_PIC[BAR_OF[x.metal]]} scale={1} />} name={`${ORES[BAR_OF[x.metal]].name} ${x.n}개`} again />)}
            {!slots ? <span className="muted">제련로는 사설 대장간의 「대장간 시설」에서 들여요.</span> : !(f.smelt ?? []).length && !redoS.length && <span className="muted">비어 있어요.</span>}
          </section>
        </div>
      </div>
    </Modal>
  );
}
