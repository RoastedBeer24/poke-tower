// 통합 도감 (owner's pick 20): the 장소별 page (each outdoor place's kinds, seen / caught, where and when, the step
// rewards of game/townLife.ts PLACE_STEPS) and the 목격 / 낚시 / 출하 도감 in one window as tabs.
import { useState } from 'react';
import { Modal } from './bits';
import { useTab } from '../remember';
import { useMeta } from './games/frame';
import { SightDex, sightHint } from './SightDex';
import { FishDexWindow } from './games/FishDex';
import { ShipDex } from './HomeParts';
import { koSpecies, species } from '../../game/dex';
import { WILD, WILD_PLACES, WILD_PLACE_NAME, PLACE_STEPS, placeKinds, placeProgress, type WildPlace } from '../../game/townLife';
import { monIcon7, monStaticNum } from '../assets';
import { tpText } from '../../game/tp';
import { CharmBox } from './CharmBox';
import { DexExtras } from './DexView';
import { Sprite } from './Sprite';
import { heightCm, sizeKo, kgText } from '../../game/catch';

type Tab = 'place' | 'sight' | 'size' | 'fish' | 'ship';
const TABS: [Tab, string][] = [['place', '장소별'], ['sight', '목격 · 포획'], ['size', '크기 기록'], ['fish', '낚시'], ['ship', '출하']];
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
        {(tab === 'place' || tab === 'sight') && <DexCharm />}
        {tab === 'place' && <PlacePage />}
        {tab === 'sight' && <SightDex bare onClose={onClose} />}
        {tab === 'size' && <SizePage />}
        {tab === 'fish' && <FishDexWindow bare onClose={onClose} />}
        {tab === 'ship' && <ShipDex />}
      </div>
    </Modal>
  );
}

const DexCharm = () => <CharmBox meta={useMeta()} />;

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
              <img src={icon(k)} alt="" loading="lazy" />
              <span className="fdex-name">{d?.n ? koSpecies(k) : '???'}{d?.shiny ? ' ✨' : ''}{d?.c ? ' 🎯' : ''}</span>
              <span className="muted fdex-sub" style={{ whiteSpace: 'pre-line' }}>{sightHint(WILD.filter(w => w.sp === k && w.where.includes(place)).map(w => ({ ...w, where: [] })))}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 포획 크기 기록판 (owner's pick 8): the biggest and smallest of every kind caught (Scarlet / Violet's height scale). */
type SizeSort = 'dex' | 'big' | 'small' | 'heavy' | 'light';
function SizePage() {
  const meta = useMeta();
  const [sort, setSort] = useState<SizeSort>('dex');
  const rows = Object.entries(meta.sightings ?? {}).filter(([, e]) => e.c && e.big !== undefined && e.small !== undefined)
    .map(([sp, e]) => ({ sp, big: e.big!, small: e.small!, heavy: e.heavy, light: e.light, n: e.c! }));
  // weight sorts compare against the kind's Pokedex weight, so a heavy Pikachu can beat a light Snorlax
  const rel = (sp: string, t?: number) => t === undefined ? 1 : t / 10 / Math.max(0.1, species(sp).weightkg ?? 1);
  rows.sort((a, b) => (sort === 'big' ? b.big - a.big : sort === 'small' ? a.small - b.small : sort === 'heavy' ? rel(b.sp, b.heavy) - rel(a.sp, a.heavy) : sort === 'light' ? rel(a.sp, a.light) - rel(b.sp, b.light) : 0) || species(a.sp).num - species(b.sp).num);
  const xxl = rows.filter(r => r.big >= 255).length, xxs = rows.filter(r => r.small <= 0).length;
  const m = (sp: string, sc: number) => `${(heightCm(sp, sc) / 100).toFixed(2)}m`;
  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="box col" style={{ gap: 4 }}>
        <b>📏 포획 크기 · 무게 기록판</b>
        <span style={{ fontSize: 13 }}>기록 {rows.length}종 · XXL {xxl}종 · XXS {xxs}종</span>
        <span className="muted" style={{ fontSize: 12 }}>같은 포켓몬이라도 잡을 때마다 크기가 달라요. 종류마다 가장 큰 것·작은 것, 가장 무거운 것·가벼운 것을 남겨요 (큰 개체일수록 무겁지만, 체격은 개체마다 달라요). 친구 프로필의 「기록 비교」에서 친구 기록과 나란히 볼 수 있어요.</span>
        <div className="row" style={{ gap: 6 }}>
          {([['dex', '도감 순'], ['big', '큰 순'], ['small', '작은 순'], ['heavy', '무거운 순'], ['light', '가벼운 순']] as [SizeSort, string][]).map(([k, l]) => <button key={k} type="button" className={'btn' + (sort === k ? ' primary' : '')} onClick={() => setSort(k)}>{l}</button>)}
        </div>
      </div>
      {rows.length ? (
        <div className="fdex-grid">
          {rows.map(r => (
            <div key={r.sp} className="fdex-card">
              <img src={icon(r.sp)} alt="" loading="lazy" />
              <span className="fdex-name">{koSpecies(r.sp)} <span className="muted">×{r.n}</span></span>
              <span className="fdex-sub">⬆ {sizeKo(r.big)} {m(r.sp, r.big)}</span>
              <span className="fdex-sub muted">⬇ {sizeKo(r.small)} {m(r.sp, r.small)}</span>
              {r.heavy !== undefined && r.light !== undefined && <span className="fdex-sub muted">⚖ {kgText(r.light)} ~ {kgText(r.heavy)}</span>}
            </div>
          ))}
        </div>
      ) : <span className="muted">아직 크기 기록이 없어요. 야외에서 포켓몬을 잡으면 여기에 남아요.</span>}
    </div>
  );
}
