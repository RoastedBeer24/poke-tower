// 아스달 도감 (X menu): the region's Pokemon in meeting order; caught ones with sprite, name and where they live.
import { useApp } from '../store';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { koSpecies } from '../../game/dex';
import { useState } from 'react';
import { asdalDex, caughtIn, DEX_REWARDS, habitats } from '../../game/asdalDex';
import { hasCharm } from '../../game/asdalLuck';
import type { RegionIndex } from '../asdal';

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;

export function AsdalDex({ index, onClose, onMap }: { index: RegionIndex | null; onClose: () => void; /** 서식지를 지도에서 보기 */ onMap?: (keys: string[], label: string) => void }) {
  const meta = useMeta();
  const dex = asdalDex(index);
  const caught = caughtIn(dex, meta);
  const next = DEX_REWARDS.find(r => r.n > caught);
  const [pick, setPick] = useState<string | null>(null);
  const known = (id: string) => meta.caught.includes(id) || meta.seen.includes(id);
  const hab = pick ? habitats(index, pick) : [];
  return (
    <Modal title="아스달 도감" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        {pick && (
          <div className="card" style={{ gap: 4, cursor: 'default' }}>
            <div className="row" style={{ gap: 8, alignItems: 'center' }}><Sprite species={pick} size={56} /><b>{koSpecies(pick)}의 서식지</b></div>
            {hab.length ? hab.map((h, i) => (
              <span key={i} style={{ fontSize: 13 }}>· {h.map} — {h.how}{h.time ? ` (${h.time})` : ''} <span className="muted">Lv.{h.min === h.max ? h.min : `${h.min}~${h.max}`}</span></span>
            )) : <span className="muted" style={{ fontSize: 13 }}>야생에서는 만날 수 없다. 진화시키거나 알에서 태어나게 하자.</span>}
            {onMap && hab.some(h => h.key) && <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => onMap([...new Set(hab.flatMap(h => (h.key ? [h.key] : [])))], `${koSpecies(pick)}의 서식지`)}>🧭 지도에서 보기</button>}
          </div>
        )}
        <span><b>{caught}</b> / {dex.length}종 포획{next ? <span className="muted"> · {next.n}종을 잡으면 단목 박사에게 보여 주자</span> : null}</span>
        {(meta.asdal?.chain?.n ?? 0) >= 2 || hasCharm(meta) ? (
          <span className="muted" style={{ fontSize: 12 }}>
            {(meta.asdal?.chain?.n ?? 0) >= 2 && `연속 포획: ${koSpecies(meta.asdal!.chain!.species)} ${meta.asdal!.chain!.n}회`}
            {(meta.asdal?.chain?.n ?? 0) >= 2 && hasCharm(meta) && ' · '}
            {hasCharm(meta) && '✦ 빛나는 부적'}
          </span>
        ) : null}
        {Object.keys(meta.asdal?.fishRec ?? {}).length > 0 && (
          <details style={{ fontSize: 12 }}>
            <summary>최대어 기록 {Object.keys(meta.asdal!.fishRec!).length}종</summary>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 4, marginTop: 4 }}>
              {Object.entries(meta.asdal!.fishRec!).sort((a, b) => b[1].cm - a[1].cm).map(([id, r]) => <span key={id}>{koSpecies(id)} — {r.cm}cm · {r.kg}kg</span>)}
            </div>
          </details>
        )}
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 6 }}>
          {dex.map((e, i) => {
            const got = meta.caught.includes(e.id);
            return (
              <div key={e.id} className="card" style={{ alignItems: 'center', cursor: known(e.id) ? 'pointer' : 'default', gap: 2, padding: 6, outline: pick === e.id ? '2px solid var(--accent, #d8453b)' : undefined }}
                onClick={() => known(e.id) && setPick(pick === e.id ? null : e.id)}>
                <span className="muted" style={{ fontSize: 10, alignSelf: 'flex-start', fontVariantNumeric: 'tabular-nums' }}>No.{String(i + 1).padStart(3, '0')}</span>
                <div style={got ? undefined : { filter: 'brightness(0) invert(0.55)', opacity: 0.45 }}><Sprite species={e.id} size={48} /></div>
                <span style={{ fontSize: 12 }}>{got ? koSpecies(e.id) : '???'}</span>
                {known(e.id) && e.where.length > 0 && <span className="muted" style={{ fontSize: 10, textAlign: 'center' }}>{e.where.join(' · ')}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
