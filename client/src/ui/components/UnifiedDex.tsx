// 통합 도감 (owner's pick 20): the 장소별 page (each outdoor place's kinds, seen / caught, where and when, the step
// rewards of game/townLife.ts PLACE_STEPS) and the 목격 / 낚시 / 출하 도감 in one window as tabs.
import { useState } from 'react';
import { Modal } from './bits';
import { useTab } from '../remember';
import { useMeta } from './games/frame';
import { SightDex, sightHint } from './SightDex';
import { FishDexWindow } from './games/FishDex';
import { ShipDex } from './HomeMenu';
import { koSpecies, species } from '../../game/dex';
import { WILD, WILD_PLACES, WILD_PLACE_NAME, PLACE_STEPS, placeKinds, placeProgress, type WildPlace } from '../../game/townLife';
import { monIcon7, monStaticNum } from '../assets';
import { tpText } from '../../game/tp';
import { DexExtras } from './DexView';
import { Sprite } from './Sprite';

type Tab = 'place' | 'sight' | 'fish' | 'ship';
const TABS: [Tab, string][] = [['place', '장소별'], ['sight', '목격 · 포획'], ['fish', '낚시'], ['ship', '출하']];
const icon = (sp: string) => { const n = species(sp).num; return n <= 809 ? monIcon7(n) : monStaticNum(n); };

export function UnifiedDex({ onClose, start }: { onClose: () => void; start?: Tab }) {
  const [saved, setTab] = useTab<Tab>('unidex', 'place', v => TABS.some(([k]) => k === v));
  const [first, setFirst] = useState(start);
  const tab = first ?? saved;
  const pick = (t: Tab) => { setFirst(undefined); setTab(t); };
  return (
    <Modal title="📖 통합 도감" className="wide" help={tab === 'sight' ? 'sightdex' : undefined} onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="tabs" role="tablist">
          {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => pick(k)}>{l}</button>)}
        </div>
        {tab === 'place' && <PlacePage />}
        {tab === 'sight' && <SightDex bare onClose={onClose} />}
        {tab === 'fish' && <FishDexWindow bare onClose={onClose} />}
        {tab === 'ship' && <ShipDex />}
      </div>
    </Modal>
  );
}

function PlacePage() {
  const meta = useMeta();
  const [place, setPlace] = useState<WildPlace>(WILD_PLACES[0]!);
  const seen = meta.sightings ?? {};
  const got = new Set((meta.inbox ?? []).map(i => i.id));
  const kinds = placeKinds(place);
  const pr = placeProgress(meta, place);
  const [pick, setPick] = useState<string | null>(null);
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {WILD_PLACES.map(p => {
          const q = placeProgress(meta, p);
          return <button key={p} className={'btn' + (p === place ? ' primary' : '')} onClick={() => setPlace(p)}>{WILD_PLACE_NAME[p]} {q.total ? Math.floor((q.seen / q.total) * 100) : 0}%</button>;
        })}
      </div>
      <div className="box col" style={{ gap: 4 }}>
        <b>{WILD_PLACE_NAME[place]}</b>
        <span style={{ fontSize: 13 }}>목격 {pr.seen}/{pr.total} · 포획 {pr.caught}종</span>
        <div style={{ height: 8, background: 'rgba(0,0,0,.25)', borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ width: `${pr.total ? (pr.seen / pr.total) * 100 : 0}%`, height: '100%', background: '#6fcf7f' }} />
        </div>
        <span style={{ fontSize: 12 }}>
          보상: {PLACE_STEPS.map(([k, tp]) => {
            const done = got.has(`gift:placedex:${place}:${k * 100}`) || pr.seen >= Math.ceil(pr.total * k);
            return <span key={k} className={done ? '' : 'muted'}>{k * 100}% {tpText(tp)}{done ? ' ✓' : ''} </span>;
          })}
        </span>
        <span className="muted" style={{ fontSize: 12 }}>사진을 찍으면 목격으로 기록돼요. 보상은 알림함으로 와요. 본 포켓몬을 누르면 울음소리 · 크기 · 서식지를 볼 수 있어요.</span>
      </div>
      {pick && seen[pick]?.n ? (
        <div className="fdex-detail">
          <div className="fdex-pic"><Sprite species={pick} size={96} shiny={!!seen[pick]!.shiny} /></div>
          <div className="col" style={{ gap: 3, minWidth: 0 }}>
            <b>{koSpecies(pick)}</b>
            <DexExtras sp={pick} />
          </div>
        </div>
      ) : null}
      <div className="fdex-grid">
        {kinds.map(k => {
          const d = seen[k];
          return (
            <button type="button" key={k} className={'fdex-card' + (d?.n ? '' : ' unseen') + (pick === k ? ' on' : '')} title={sightHint(WILD.filter(w => w.sp === k && w.where.includes(place)))} onClick={() => setPick(pick === k ? null : k)}>
              <img src={icon(k)} alt="" />
              <span className="fdex-name">{d?.n ? koSpecies(k) : '???'}{d?.shiny ? ' ✨' : ''}{d?.c ? ' 🎯' : ''}</span>
              <span className="muted fdex-sub" style={{ whiteSpace: 'pre-line' }}>{sightHint(WILD.filter(w => w.sp === k && w.where.includes(place)).map(w => ({ ...w, where: [] })))}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
