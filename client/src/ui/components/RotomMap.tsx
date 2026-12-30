// 스마트로토무 지도 앱 (owner's pick 19): the outdoor places as a schematic (game/worldMap.ts WORLD), where you are, each
// place's weather and the wild Pokemon out there right now, with alerts for legends and shinies near you (worldMap.ts toldWild) and 우두머리.
import { useEffect, useState } from 'react';
import { modeOf, raidName } from '../../game/raid/second';
import { clockText, denNext, densNow, leftText, ZONES, type Den } from '../../game/raid/dens';
import { Modal, usePinned } from './bits';
import { koSpecies, species } from '../../game/dex';
import { HOME_NODE, WORLD, placeOfMap, type MapNode } from '../../game/worldMap';
import { placeWeather, slotNow, type WildPlace } from '../../game/townLife';
import { monIcon7, monStaticNum } from '../assets';
import type { WildSeen } from '../screens/useTownLife';
import { ROAMERS, roamLine, roamOpen, roamOf, ROAM_FROM } from '../../game/roam';
import { useMeta } from './games/frame';
import { fareText, taxiFare, taxiBlock } from '../../game/taxi';
import { isNight } from '../../game/daylight';
import { askYes } from '../ask';

const icon = (sp: string) => { const n = species(sp).num; return n <= 809 ? monIcon7(n) : monStaticNum(n); };
const WX: Record<string, string> = { rain: '🌧️ 비', snow: '❄️ 눈', sand: '🌪️ 모래바람', fog: '🌫️ 안개', heat: '☀️ 쨍쨍', aurora: '🌌 오로라' };
const SLOT: Record<string, string> = { late: '새벽', dawn: '이른 아침', morning: '아침', day: '낮', evening: '저녁', night: '밤' };
const tag = (w: WildSeen) => `${w.legend ? '★' : ''}${w.alpha ? '🔴' : ''}${w.shiny ? '✨' : ''}`;

const Stars = ({ n }: { n: number }) => <span style={{ color: '#c89010', letterSpacing: -1 }}>{'★'.repeat(n)}</span>;
/** An open den in one line: who, how hard, how long yet. */
function DenLine({ d, now, place }: { d: Den; now: number; place?: boolean }) {
  return <span className="row" style={{ gap: 6, fontSize: 12, textAlign: 'left' }}><img src={icon(d.sp)} alt="" width={32} height={32} /><span><b>{raidName(d.sp)}</b> <Stars n={d.stars} />{d.hard && <b style={{ color: '#d8432e' }}> 강적</b>}<br /><span className="muted">{place ? `${WORLD.find(n => n.key === d.zone)?.name} · ` : '레이드 존 · '}{leftText(d.to - now)} 남음</span></span></span>;
}
export function RotomMap({ onClose, here, wild, onTaxi }: { onClose: () => void; here: string; wild: WildSeen[]; onTaxi?: (to: string) => void }) {
  const pinned = usePinned(), CELL = pinned ? 78 : 112, ROW = pinned ? 84 : 112;   // beside the town the map is smaller
  const me = placeOfMap(here);
  const meta = useMeta();
  const [pick, setPick] = useState<MapNode | undefined>(me && me !== HOME_NODE ? me : WORLD[0]);
  const cols = Math.max(...WORLD.map(n => n.col)) + 1, rows = Math.max(...WORLD.map(n => n.row)) + 1;
  const at = (n: MapNode) => wild.filter(w => w.map === n.key);
  const alerts = wild.filter(w => w.legend || w.alpha || w.shiny);
  const [now, setNow] = useState(Date.now()); useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  const dens = densNow(now).sort((a, b) => b.stars - a.stars || a.to - b.to), denAt = (k: string) => dens.find(d => d.zone === k), mine = pick ? denAt(pick.key) : undefined, soon = pick && (ZONES as readonly string[]).includes(pick.key) && !mine ? denNext(pick.key as WildPlace, now) : null;
  const center = (n: MapNode) => [n.col * CELL + CELL / 2, n.row * ROW + ROW / 2] as const;
  const pw = pick ? at(pick) : [];
  const wx = pick ? placeWeather(pick.key) : null;
  return (
    <Modal title="🗺️ 지도" className="wide" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        {alerts.length > 0 && (
          <div className="box" style={{ fontSize: 13, borderColor: '#e8574a' }}>
            <b>로토! 출몰 알림</b> <span className="muted">이로치와 전설은 지금 있는 곳과 이웃한 지역만</span>
            {alerts.map((w, i) => <div key={i}>{tag(w)} {w.alpha ? '우두머리 ' : w.legend ? '전설의 포켓몬 ' : '빛나는 '}{koSpecies(w.sp)} — {WORLD.find(n => n.key === w.map)?.name}</div>)}
          </div>
        )}
        {(() => {   // 마이 하우스 (owner's call): apart from the wild places, one press and the free taxi takes you home
          const at = me?.key === HOME_NODE.key, why = at && here === HOME_NODE.key ? '이미 여기 있어요.' : taxiBlock(meta, here, HOME_NODE.key, isNight());
          return (
            <div className={'map-home' + (at ? ' here' : '')}>
              <span style={{ fontSize: 28 }}>{HOME_NODE.icon}</span>
              <span className="grow"><b>{HOME_NODE.name}{at ? ' · 📍 지금 여기' : ''}</b><small>{at ? '여기서 아래 어디로든 택시를 탈 수 있어요.' : why ?? HOME_NODE.note}</small></span>
              {!at && onTaxi && <button type="button" className="btn primary" data-numkeys disabled={!!why} onClick={() => onTaxi(HOME_NODE.key)}>🚕 집으로 (무료)</button>}
              {at && onTaxi && <button type="button" className="btn" data-numkeys onClick={() => onTaxi('mauville')}>🚕 타워 광장으로 (무료)</button>}
            </div>
          );
        })()}
        <div className="map-cols">
        <div style={{ overflowX: 'auto' }}>
          <div style={{ position: 'relative', width: cols * CELL, height: rows * ROW, margin: '0 auto' }}>
            <svg width={cols * CELL} height={rows * ROW} style={{ position: 'absolute', inset: 0 }}>
              {WORLD.flatMap(n => n.links.filter(l => l > n.key).map(l => {
                const m = WORLD.find(x => x.key === l);
                if (!m) return null;
                const [x1, y1] = center(n), [x2, y2] = center(m);
                return <line key={n.key + l} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(120,96,60,.45)" strokeWidth={6} strokeLinecap="round" />;
              }))}
            </svg>
            {WORLD.map(n => {
              const [x, y] = center(n), k = at(n), hot = k.some(w => w.legend || w.alpha || w.shiny);
              return (
                <button key={n.key} className={'btn' + (pick?.key === n.key ? ' primary' : '')} onClick={() => setPick(n)}
                  style={{ position: 'absolute', left: x - (CELL - 12) / 2, top: y - 36, width: CELL - 12, height: 72, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, padding: 2, fontSize: pinned ? 10 : 11, letterSpacing: pinned ? '-.5px' : undefined, lineHeight: 1.2, outline: hot ? '2px solid #e8574a' : undefined }}>
                  <span style={{ fontSize: 20 }}>{n.icon}</span>
                  <span style={{ whiteSpace: 'nowrap' }}>{n.name}</span>
                  {denAt(n.key) && <span className={'map-den' + (modeOf(denAt(n.key)!.sp) ? ' ' + modeOf(denAt(n.key)!.sp) : '')} title="레이드 존이 열려 있어요"><img src={icon(denAt(n.key)!.sp)} alt="" width={26} height={26} />{modeOf(denAt(n.key)!.sp) === 'mega' ? '메가' : modeOf(denAt(n.key)!.sp) === 'gmax' ? '거다이' : `${denAt(n.key)!.stars}성`}</span>}
                  <span className="muted">{me?.key === n.key ? '📍 여기' : n.wild ? `야생 ${k.length}` : ''}</span>
                </button>
              );
            })}
          </div>
        </div>
          <div className="col" style={{ gap: 10, minWidth: 0 }}>
        {pick && (
          <div className="box col" style={{ gap: 6 }}>
            <b>{pick.icon} {pick.name}{me?.key === pick.key ? ' · 📍 지금 여기' : ''}</b>
            <span className="muted" style={{ fontSize: 12 }}>{SLOT[slotNow()]} · {wx ? WX[wx] : '맑음'}{pick.note ? ` · ${pick.note}` : ''}</span>
            {onTaxi && !(me?.key === pick.key && here === pick.key) && (() => {
              const fare = taxiFare(here, pick.key), why = taxiBlock(meta, here, pick.key, isNight());
              return (
                <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button className="btn primary" disabled={!!why} title={why ?? undefined} onClick={async () => {
                    if (fare && !(await askYes(`아머까오 택시를 불러 ${pick.name}까지 날아갈까요?\n요금 ${fareText(fare)}`))) return;
                    onTaxi(pick.key);
                  }}>🚕 아머까오 택시 ({fareText(fare)})</button>
                  {why && <span className="muted" style={{ fontSize: 12 }}>{why}</span>}
                </div>
              );
            })()}
            <span style={{ fontSize: 12 }}>이어지는 곳: {pick.links.map(l => WORLD.find(x => x.key === l)?.name).filter(Boolean).join(' · ')}</span>
            {mine && <DenLine d={mine} now={now} />}
            {soon && <span style={{ fontSize: 12 }}>🔮 다음 레이드 <b>{clockText(soon.from)}</b> · {raidName(soon.sp)} <Stars n={soon.stars} />{soon.hard ? ' 강적' : ''}</span>}
            {pick.wild && (pw.length
              ? <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{pw.map((w, i) => <span key={i} className="chip row" style={{ gap: 4 }}><img src={icon(w.sp)} alt="" width={32} height={32} />{koSpecies(w.sp)} {tag(w)}</span>)}</div>
              : <span className="muted" style={{ fontSize: 12 }}>지금은 야생 포켓몬이 보이지 않는다. 잠시 뒤 새로 찾아온다.</span>)}
          </div>
        )}
        <div className="box col" style={{ gap: 4, fontSize: 12 }}>
          <b style={{ fontSize: 13 }}>지금 열린 레이드 존 {dens.length}곳</b>
          <div className="pc-grid2" style={{ gap: 4 }}>{dens.map(d => <button key={d.id} type="button" className={'btn map-raid' + (pick?.key === d.zone ? ' primary' : '')} onClick={() => setPick(WORLD.find(n => n.key === d.zone))}><DenLine d={d} now={now} place /></button>)}</div>
        </div>
        <div className="box col" style={{ gap: 4, fontSize: 12 }}>
          <b style={{ fontSize: 13 }}>배회 전설 추적</b>
          {!roamOpen(meta) ? <span className="muted">야생 포켓몬을 {ROAM_FROM}마리 잡으면 떠도는 전설의 포켓몬이 모습을 드러내기 시작한다.</span>
            : <div className="pc-grid2" style={{ gap: 4 }}>{ROAMERS.map(r => (
              <span key={r} className="row" style={{ gap: 6, opacity: roamOf(meta, r).seen || roamOf(meta, r).c ? 1 : 0.55 }}>
                <img src={icon(r)} alt="" width={32} height={32} style={{ filter: roamOf(meta, r).seen || roamOf(meta, r).c ? undefined : 'brightness(0)' }} />
                <span><b>{roamOf(meta, r).seen || roamOf(meta, r).c ? koSpecies(r) : '???'}</b> <span className="muted">{roamLine(meta, r)}</span></span>
              </span>))}</div>}
        </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
