// 청동 박물관의 전시 (N1): the halls and their cases; finds you have dug up can be lent in one go.
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { HALLS, donated, donateAll, foundOnce, hallDone } from '../../game/museum';
import { find } from '../../game/dig';
import { itemName } from '../../game/items';

const IMG = import.meta.env.BASE_URL + 'dig/objects/';

export function Museum({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const have = donated(meta);
  const ready = HALLS.flatMap(h => h.finds).filter(f => foundOnce(meta, f) && !have.includes(f)).length;
  const lend = () => {
    let res: ReturnType<typeof donateAll> | null = null;
    updateSlot(s => { res = donateAll(s.meta); });
    const r = res as ReturnType<typeof donateAll> | null;
    if (!r) return;
    sfx(r.halls.length ? 'level' : 'confirm');
    toast(`유물 ${r.lent.length}점을 전시했다.`);
    for (const h of r.halls) toast(`${h.name}이 완성되었다! 사례금 ${h.won.toLocaleString()}원${h.items?.length ? ' · ' + h.items.map(([id, n]) => `${itemName(id)} ${n}개`).join(', ') : ''}`);
  };
  return (
    <Modal title="청동 박물관 전시실" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <span className="muted" style={{ fontSize: 12 }}>지하대동굴에서 한 번이라도 캐낸 유물은 박물관에 맡겨 전시할 수 있다. 전시실 하나를 채우면 관장이 사례를 한다.</span>
        <button className="btn primary" disabled={!ready} onClick={lend}>{ready ? `캐낸 유물 ${ready}점 맡기기` : '새로 맡길 유물이 없다'}</button>
        {HALLS.map(h => (
          <div key={h.id} className="card" style={{ gap: 6, cursor: 'default' }}>
            <div className="spread"><b>{h.name}{hallDone(meta, h) ? ' ✦' : ''}</b><span className="muted" style={{ fontSize: 12 }}>{h.finds.filter(f => have.includes(f)).length}/{h.finds.length}</span></div>
            <span className="muted" style={{ fontSize: 12 }}>{h.note}</span>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {h.finds.map(f => (
                <div key={f} title={find(f).name} className="museum-case">
                  {have.includes(f) ? <img src={IMG + find(f).imgs[0] + '.png'} alt={find(f).name} /> : <span>?</span>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
