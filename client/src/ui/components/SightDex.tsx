// 목격 도감 (game/townLife.ts WILD): the wild Pokemon photographed in the plaza, at the beach and in the dig site. Unseen ones show where
// and when they come (a hint), seen ones how many photos and since when.
import { useState } from 'react';
import { MaybeModal } from './bits';
import { Sprite } from './Sprite';
import { koSpecies, species } from '../../game/dex';
import { WILD, sightKinds, WILD_PLACE_NAME, type WildDef } from '../../game/townLife';
import { monIcon7, monStaticNum } from '../assets';
import { useMeta } from './games/frame';
import { dayLabel } from '../../game/diary';
import { DexExtras } from './DexView';

const icon = (sp: string) => { const n = species(sp).num; return n <= 809 ? monIcon7(n) : monStaticNum(n); };
const PLACE: Record<string, string> = WILD_PLACE_NAME;
const SLOT_KO: Record<string, string> = { late: '새벽', dawn: '이른 아침', morning: '아침', day: '낮', evening: '저녁', night: '밤' };
const WX_KO: Record<string, string> = { clear: '맑은 날', rain: '비 오는 날', snow: '눈 오는 날', fog: '안개 낀 날', heat: '쨍쨍한 날', sand: '모래바람 부는 날' };
const MONTHS = (m: number[]) => (m.length >= 3 ? `${m[0]}-${m[m.length - 1]}월` : m.map(x => `${x}월`).join(', '));
export function sightHint(defs: WildDef[]): string {
  return defs.map(d => [
    d.where.map(w => PLACE[w]).join(' · '),
    d.when && d.when.length < 6 ? d.when.map(w => SLOT_KO[w]).join(' · ') : '',
    d.wx ? d.wx.map(w => WX_KO[w]).join(' · ') : '',
    d.months ? MONTHS(d.months) : '',
    d.legend ? '전설 · 아주 드물게' : d.rare ? '드물게' : '',
  ].filter(Boolean).join(' / ')).join('\n');
}

export function SightDex({ onClose, bare }: { onClose: () => void; bare?: boolean }) {
  const meta = useMeta();
  const seen = meta.sightings ?? {};
  const kinds = sightKinds();
  const [pick, setPick] = useState<string | null>(null);
  const n = kinds.filter(k => seen[k]?.n).length, shinies = kinds.filter(k => seen[k]?.shiny).length, legends = new Set(WILD.filter(w => w.legend).map(w => w.sp)), photos = Object.values(seen).reduce((a, e) => a + e.n, 0);
  const e = pick ? seen[pick] : undefined;
  return (
    <MaybeModal bare={bare} title="📷 목격 도감" className="wide" help="sightdex" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="chip">목격 {n}/{kinds.length}</span>
          <span className="chip">사진 {photos.toLocaleString()}장</span>
          <span className="chip">이로치 {shinies}종</span>
          <span className="chip">전설 {kinds.filter(k => legends.has(k) && seen[k]?.n).length}/{legends.size}</span>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>야외 곳곳에 야생 포켓몬이 몇 분마다 하나씩 바뀌어 찾아온다(플레이어마다 다르다). 말을 걸어 사진을 찍으면 기록된다. 시간 · 날씨 · 계절에 따라 오는 포켓몬이 다르고, 아주 드물게 전설의 포켓몬이나 빛나는 이로치도 나타난다.</span>
        {pick && (
          <div className="fdex-detail">
            <div className="fdex-pic">{e?.n ? <Sprite species={pick} size={96} shiny={!!e.shiny} /> : <img className="unseen" src={icon(pick)} alt="" />}</div>
            <div className="col" style={{ gap: 3, minWidth: 0 }}>
              <b>{e?.n ? koSpecies(pick) : '???'}</b>
              <span className="muted" style={{ fontSize: 12, whiteSpace: 'pre-line' }}>{sightHint(WILD.filter(w => w.sp === pick))}</span>
              {e?.n ? <span style={{ fontSize: 12 }}>사진 {e.n}장 · 처음 본 날 {dayLabel(e.d)}{e.shiny ? ' · ✨ 이로치 목격' : ''}{e.c ? ` · 🎯 ${e.c}마리 포획` : ''}</span> : <span className="muted" style={{ fontSize: 12 }}>아직 본 적이 없다.</span>}
              {e?.n ? <DexExtras sp={pick} /> : null}
            </div>
          </div>
        )}
        <div className="fdex-grid">
          {kinds.map((k, i) => {
            const d = seen[k];
            return (
              <button key={k} className={'fdex-card' + (d?.n ? '' : ' unseen') + (pick === k ? ' on' : '')} onClick={() => setPick(pick === k ? null : k)}>
                <span className="fdex-no">{String(i + 1).padStart(2, '0')}</span>
                <img src={icon(k)} alt="" loading="lazy" />
                <span className="fdex-name">{d?.n ? koSpecies(k) : '???'}{d?.shiny ? ' ✨' : ''}{legends.has(k) ? ' ★' : ''}{d?.c ? ' 🎯' : ''}</span>
                <span className="muted fdex-sub">{d?.n ? `사진 ${d.n}장` : WILD.find(w => w.sp === k)!.where.map(w => PLACE[w]).join(' · ')}</span>
              </button>
            );
          })}
        </div>
      </div>
    </MaybeModal>
  );
}
