// 아스달 도감 (X menu): the region's Pokemon in meeting order; caught ones with sprite, name and where they live.
import { useApp } from '../store';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { koSpecies } from '../../game/dex';
import { asdalDex, caughtIn, DEX_REWARDS } from '../../game/asdalDex';
import type { RegionIndex } from '../asdal';

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;

export function AsdalDex({ index, onClose }: { index: RegionIndex | null; onClose: () => void }) {
  const meta = useMeta();
  const dex = asdalDex(index);
  const caught = caughtIn(dex, meta);
  const next = DEX_REWARDS.find(r => r.n > caught);
  return (
    <Modal title="아스달 도감" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <span><b>{caught}</b> / {dex.length}종 포획{next ? <span className="muted"> · {next.n}종을 잡으면 단목 박사에게 보여 주자</span> : null}</span>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 6 }}>
          {dex.map((e, i) => {
            const got = meta.caught.includes(e.id);
            return (
              <div key={e.id} className="card" style={{ alignItems: 'center', cursor: 'default', gap: 2, padding: 6 }}>
                <span className="muted" style={{ fontSize: 10, alignSelf: 'flex-start', fontVariantNumeric: 'tabular-nums' }}>No.{String(i + 1).padStart(3, '0')}</span>
                <div style={got ? undefined : { filter: 'brightness(0) invert(0.55)', opacity: 0.45 }}><Sprite species={e.id} size={48} /></div>
                <span style={{ fontSize: 12 }}>{got ? koSpecies(e.id) : '???'}</span>
                {got && e.where.length > 0 && <span className="muted" style={{ fontSize: 10, textAlign: 'center' }}>{e.where.join(' · ')}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
