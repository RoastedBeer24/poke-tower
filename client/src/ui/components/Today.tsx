// 오늘 화면 (game/today.ts): what is ready, what is open now and what is left of the day; a row leads where it is done.
import { useEffect, useMemo, useState } from 'react';
import { Modal } from './bits';
import { useMeta } from './games/frame';
import { TODAY_GROUPS, todayRows, type TodayGo, type TodayRow } from '../../game/today';
import { forecast, WX_ICON, WX_KO } from '../../game/forecast';
import { SEASON_KO } from '../../game/home';
import { nodeOf, placeOfMap } from '../../game/worldMap';
import { fareText, taxiBlock, taxiFare } from '../../game/taxi';
import { isNight } from '../../game/daylight';
import { ro } from '../../game/battle/josa';
import { askYes } from '../ask';

const EMPTY: Record<string, string> = { take: '지금 받을 것이 없어요. 제련로나 원정을 돌려 두면 여기에 모여요.', now: '지금 특별히 열린 것은 없어요.', left: '오늘 할 일을 모두 마쳤어요!' };
export function Today({ onClose, here, onGo }: { onClose: () => void; here: string; onGo: (g: TodayGo) => void }) {
  const meta = useMeta();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(t); }, []);
  const rows = useMemo(() => todayRows(meta, now), [meta, now]);
  const f = useMemo(() => forecast(now, 1)[0], [now]);
  const d = new Date(now);
  const cell = (r: TodayRow) => {
    const place = r.go && 'place' in r.go ? r.go.place : null, near = !!place && placeOfMap(here)?.key === place;
    const fare = place && !near ? taxiFare(here, place) : 0, why = place && !near ? taxiBlock(meta, here, place, isNight()) : null;
    const to = !r.go ? '' : place ? (near ? '📍 지금 여기' : why ? '' : `🚕 ${fareText(fare)}`) : '열기 ›';
    return (
      <button key={r.id} type="button" className={'today-row' + (r.done ? ' done' : '')} disabled={!r.go || near || !!why} title={why ?? undefined}
        onClick={async () => { if (place && fare && !(await askYes(`아머까오 택시를 불러 ${ro(nodeOf(place)?.name ?? '그곳')} 갈까요?\n요금 ${fareText(fare)}`))) return; onGo(r.go!); }}>
        <span className="ico">{r.done ? '✅' : r.icon}</span>
        <span className="grow"><b>{r.name}</b><small>{r.text}</small></span>
        {!r.done && <span className="to">{to}</span>}
      </button>
    );
  };
  return (
    <Modal title="📋 오늘" className="wide" onClose={onClose}>
      <div className="col" style={{ gap: 12 }}>
        <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
          <b>{d.getMonth() + 1}월 {d.getDate()}일 {'일월화수목금토'[d.getDay()]}요일</b>
          {f && <><span className="chip">{WX_ICON[f.weather]} {WX_KO[f.weather]}</span><span className="chip">{SEASON_KO[f.season]}</span><span className="chip">{f.moon} {f.fullMoon ? '보름달' : '달'}</span>
            {f.places.map(p => <span key={p.place} className="chip" style={{ fontSize: 11 }}>{p.name} {WX_ICON[p.wx]}</span>)}</>}
          <button type="button" className="btn small" onClick={() => onGo({ app: 'weather' })}>7일 예보</button>
        </div>
        {TODAY_GROUPS.map(([g, name]) => {
          const l = rows.filter(r => r.group === g).sort((a, b) => +!!a.done - +!!b.done), open = l.filter(r => !r.done).length;
          return (
            <section key={g} className="col" style={{ gap: 6 }}>
              <div className="spread"><b>{name} <span className="muted" style={{ fontSize: 12 }}>{open}</span></b>{g === 'take' && l.some(r => r.go && 'app' in r.go && r.go.app === 'work') && <button type="button" className="btn small" onClick={() => onGo({ app: 'work' })}>작업 현황에서 한 번에 받기</button>}</div>
              {l.length ? <div className="today-grid">{l.map(cell)}</div> : <span className="muted" style={{ fontSize: 13 }}>{EMPTY[g]}</span>}
            </section>
          );
        })}
      </div>
    </Modal>
  );
}
