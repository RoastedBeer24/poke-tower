// 날씨 예보 · 일정 앱 (스마트로토무): rules in game/forecast.ts.
import { useMemo } from 'react';
import { Modal } from './bits';
import { NEW_FARM } from '../../game/farm/flag';
import { eventOf } from '../../game/farm/engine';
import { RAID_LEVEL, raidOn } from '../../game/farm/raid';
import { levelOf } from '../../game/farm/farm';
import { useApp } from '../store';
import { forecast, riftsAhead, daysToFullMoon, seasonKo, WX_ICON, WX_KO } from '../../game/forecast';

const FARM_EV = { dry: '🔥 농장 가뭄', storm: '🌪️ 폭풍 뒤 농장', rich: '✨ 농장 풍년' } as const;
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const hm = (t: number) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

export function Forecast({ onClose }: { onClose: () => void }) {
  const now = Date.now(), mine = useApp(s => s.slots[s.slot!]?.meta.farm), raids = NEW_FARM && !!mine && levelOf(mine) >= RAID_LEVEL;
  const days = useMemo(() => forecast(now, 7), [Math.floor(now / 600_000)]);
  const rifts = riftsAhead(now, 24).slice(0, 8);
  const moonIn = daysToFullMoon(now);
  return (
    <Modal title="날씨 예보 · 일정" onClose={onClose} className="wide" help="forecast">
      <div className="col" style={{ gap: 10 }}>
        <span className="muted" style={{ fontSize: 12 }}>로토! 앞으로 7일 날씨를 알려 줄게로토. 비 오는 날은 밭에 물을 주지 않아도 되고, 폭풍우 날에는 해변에서 가이오가를 만날 수 있어로토.</span>
        <div className="forecast-grid">
          {days.map((c, i) => {
            const d = new Date(c.t + 12 * 3600_000);
            return (
              <div key={c.day} className={'forecast-day' + (i === 0 ? ' today' : '')}>
                <b>{i === 0 ? '오늘' : i === 1 ? '내일' : `${d.getMonth() + 1}/${d.getDate()}`} <span className="muted" style={{ fontWeight: 400 }}>({DOW[d.getDay()]})</span></b>
                <span style={{ fontSize: 28 }} title={WX_KO[c.weather]}>{WX_ICON[c.weather]}</span>
                <span>{WX_KO[c.weather]}</span>
                <span className="muted" style={{ fontSize: 11 }}>{seasonKo(c.season)} · {c.moon}{c.fullMoon ? ' 보름달' : ''}</span>
                {NEW_FARM && eventOf(c.day) && <span style={{ fontSize: 11 }}>{FARM_EV[eventOf(c.day)!]}</span>}
                {raids && raidOn(c.day) && <span style={{ fontSize: 11 }}>👣 밤에 서리꾼 무리</span>}
                {c.places.map(p => <span key={p.place} className="muted" style={{ fontSize: 11 }}>{WX_ICON[p.wx]} {p.name} {p.when} {WX_KO[p.wx]}</span>)}
              </div>
            );
          })}
        </div>
        <div className="pc-grid2">
          <div className="col" style={{ gap: 4 }}>
            <b>달</b>
            <span>{moonIn === 0 ? '🌕 오늘은 보름달! 달빛 숲 깊은 곳에 크레세리아가 나타날지도 몰라로토.' : `🌕 다음 보름달까지 ${moonIn}일 남았어로토.`}</span>
            <span className="muted" style={{ fontSize: 12 }}>달빛 숲은 밤에만 들어갈 수 있어로토.</span>
          </div>
          <div className="col" style={{ gap: 4 }}>
            <b>깊은 균열 (지하 발굴장)</b>
            {rifts.length ? rifts.map(r => <span key={r.start}>{r.start <= now ? '⛏️ 지금 열려 있음' : '⏰'} {hm(r.start)} ~ {hm(r.end)}</span>)
              : <span className="muted">하루 안에는 열리지 않아로토.</span>}
          </div>
        </div>
      </div>
    </Modal>
  );
}
