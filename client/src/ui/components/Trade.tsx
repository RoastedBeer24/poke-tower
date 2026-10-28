// 사막 대상단 (N5): buy goods from the caravan where it stands today, sell them where they are wanted (the caravan
// itself, or any town's Pokemon Mart). Rules and prices in game/caravan.ts.
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { GOODS, CAPACITY, TOWNS, buyPrice, sellPrice, cargo, load, caravanTown } from '../../game/caravan';
import { addMoney, money, won } from '../../game/asdalBag';
import { eul } from '../../game/battle/josa';

export function Trade({ town, caravan, onClose }: { town: string; caravan: boolean; onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const have = cargo(meta), carried = load(meta);
  const wants = TOWNS.find(t => t.key === town)?.wants ?? [];
  const deal = (id: string, n: number) => {
    const price = n > 0 ? buyPrice(id) : sellPrice(town, id);
    if (n > 0 && (money(meta) < price || carried >= CAPACITY)) { sfx('error'); toast(carried >= CAPACITY ? `짐은 ${CAPACITY}개까지만 실을 수 있다.` : '돈이 모자란다.'); return; }
    updateSlot(s => {
      const c = ((s.meta.asdal ??= {}).cargo ??= {});
      c[id] = (c[id] ?? 0) + n;
      if (!c[id]) delete c[id];
      addMoney(s.meta, -n * price);
    });
    sfx('buy');
  };
  return (
    <Modal title={caravan ? '사막 대상단' : '교역품 팔기'} onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <div className="spread"><b>가진 돈 {won(money(meta))}</b><span className="muted">짐 {carried}/{CAPACITY}</span></div>
        <span className="muted" style={{ fontSize: 12 }}>
          {caravan
            ? `대상단은 하루에 한 마을씩 옮겨 다닌다. 그 마을에서 나는 물건은 싸게 판다. 다른 마을의 프렌들리숍에 가져가 팔면 값이 다르다.${wants.length ? ` 이 마을은 ${eul(wants.map(w => GOODS.find(g => g.id === w)!.name).join(', '))} 비싸게 산다.` : ''}`
            : `이 마을이 원하는 물건은 비싸게 사 준다.${wants.length ? ` 지금 찾는 것: ${wants.map(w => GOODS.find(g => g.id === w)!.name).join(', ')}.` : ''} 길에서는 짐을 노리는 사막 도적을 조심하자.`}
        </span>
        {GOODS.filter(g => caravan || have[g.id]).map(g => (
          <div key={g.id} className="card" style={{ gap: 4, cursor: 'default' }}>
            <div className="spread"><b>{g.name}{wants.includes(g.id) ? ' ★' : ''}</b><span className="muted" style={{ fontSize: 12 }}>가진 수 {have[g.id] ?? 0}</span></div>
            <span className="muted" style={{ fontSize: 12 }}>{g.note}</span>
            <div className="row" style={{ gap: 6 }}>
              {caravan && <button className="btn" onClick={() => deal(g.id, 1)}>사기 {won(buyPrice(g.id))}</button>}
              <button className="btn" disabled={!have[g.id]} onClick={() => deal(g.id, -1)}>팔기 {won(sellPrice(town, g.id))}</button>
            </div>
          </div>
        ))}
        {!caravan && !carried && <span className="muted">팔 교역품이 없다. 대상단은 오늘 {caravanTown().name}에 머물고 있다.</span>}
      </div>
    </Modal>
  );
}
