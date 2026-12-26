// 스마트로토무: the player's phone (X menu). Its apps: 오늘 (Today), 지도 (RotomMap), 포켓몬 찾기 (MonFinder), 날씨 예보 (Forecast), 포켓 증권 (stocks), the TP 수첩, 파견 원정 and 작업 현황 (WorkBoard).
// (Its old 게임 app moved to the Game Corner's 게임기: TownLobby `machine`.)
import { useState } from 'react';
import { useApp } from '../store';
import { toldWild } from '../../game/worldMap';
import { tpText } from '../../game/tp';
import { monStatic } from '../assets';
import { Modal } from './bits';
import { StockBoard } from './Market';
import { TpBook } from './TpBook';
import { Expedition } from './Expedition';
import { RotomMap } from './RotomMap';
import { Forecast } from './Forecast';
import { MonFinder } from './MonFinder';
import { WorkBoard } from './WorkBoard';
import { Today } from './Today';
import type { TodayGo } from '../../game/today';
import type { WildSeen } from '../screens/useTownLife';

export type RotomApp = 'today' | 'stocks' | 'tpbook' | 'trip' | 'map' | 'weather' | 'find' | 'work';
const APPS: { id: RotomApp; icon: string; label: string; note: string }[] = [
  { id: 'today', icon: '📋', label: '오늘', note: '받을 것 · 열린 것 · 오늘 남은 것' },
  { id: 'map', icon: '🗺️', label: '지도', note: '야외 출몰 · 마이 하우스 · 아머까오 택시' },
  { id: 'find', icon: '🔎', label: '포켓몬 찾기', note: '이름으로 사는 곳 · 때 · 날씨 찾기' },
  { id: 'weather', icon: '🌦️', label: '날씨 예보', note: '7일 예보 · 보름달 · 깊은 균열 시간' },
  { id: 'stocks', icon: '📈', label: '포켓 증권', note: '주식 시세 · 주문' },
  { id: 'tpbook', icon: '📒', label: 'TP 수첩', note: '들어오고 나간 TP · 날마다 수입원별 기록' },
  { id: 'trip', icon: '🎒', label: '파견 원정', note: '박스 포켓몬을 원정 보내 재료 모으기' },
  { id: 'work', icon: '↻', label: '작업 현황', note: '원정 · 가공기 · 제련로 한 번에 받고 다시 돌리기' },
];

export function SmartRotom({ onClose, start, here = 'mauville', wild: allWild = [], onTaxi, onGo, first }: { /** 「오늘」 rows that lead out of the phone */ onGo?: (g: TodayGo) => void; first?: string; onClose: () => void; start?: RotomApp; here?: string; wild?: WildSeen[]; onTaxi?: (to: string) => void }) {
  const tp = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta.tp ?? 0 : 0));
  const wild = toldWild(here, allWild);
  const [app, setApp] = useState<RotomApp | null>(start ?? null);
  // an app opened straight from outside (menus, 빠른 검색) closes the phone with it
  const back = () => (start === app ? onClose() : setApp(null));
  if (app === 'today') return <Today onClose={back} here={here} onGo={g => ('app' in g ? setApp(g.app) : onGo?.(g))} />;
  if (app === 'stocks') return <StockBoard onClose={back} />;
  if (app === 'tpbook') return <TpBook onClose={back} />;
  if (app === 'trip') return <Expedition onClose={back} />;
  if (app === 'work') return <WorkBoard onClose={back} openTrips={() => setApp('trip')} />;
  if (app === 'weather') return <Forecast onClose={back} />;
  if (app === 'find') return <MonFinder onClose={back} first={first} here={here} wild={wild} onTaxi={onTaxi} />;
  if (app === 'map') return <RotomMap onClose={back} here={here} wild={wild} onTaxi={onTaxi} />;
  return (
    <Modal title="스마트로토무" onClose={onClose}>
      <div className="col rotom-phone" style={{ gap: 8, minWidth: 280 }}>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <img src={monStatic('rotom')} alt="" width={56} height={56} style={{ imageRendering: 'pixelated' }} />
          <span className="muted" style={{ fontSize: 12 }}>로토! 무엇을 열까로토?<br />보유 {tpText(tp)}</span>
        </div>
        <div className="pc-grid2" data-numkeys>
        {APPS.map(a => (
          <button key={a.id} className="btn" style={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => setApp(a.id)}>
            <span style={{ fontSize: 20, marginRight: 8 }}>{a.icon}</span>
            <span className="col" style={{ gap: 0 }}><b>{a.label}</b><span className="muted" style={{ fontSize: 11 }}>{a.note}</span></span>
          </button>
        ))}
        </div>
      </div>
    </Modal>
  );
}
