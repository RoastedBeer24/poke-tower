// 자전거 가게 (the plaza's bike shop, Mauville's own building): 마하자전거 / 더트자전거 for TP, and getting on either.
// Rules: game/bike.ts.
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { toast } from '../store';
import { Modal } from './bits';
import { eul } from '../../game/battle/josa';
import { tpText } from '../../game/tp';
import { BIKES, BIKE_IDS, buyBike, ownsBike, riding, toggleBike, type BikeId } from '../../game/bike';
import { useMeta } from './games/frame';
import { askYes } from '../ask';

export function BikeShop({ onClose }: { onClose: () => void }) {
  const meta = useMeta(), on = riding(meta);
  const buy = async (b: BikeId) => {
    const d = BIKES[b];
    if (!(await askYes(`${tpText(d.price)}를 내고 ${eul(d.name)} 살까요?`))) return;
    let why = '';
    updateSlot(s => { why = buyBike(s.meta, b); });
    if (why) { sfx('error'); toast(why); return; }
    sfx('buy');
    toast(`${d.name}를 샀다! 야외에서 B 키나 X 메뉴로 타고 내릴 수 있어요.`);
  };
  const ride = (b: BikeId) => {
    const box: { now: BikeId | null } = { now: null };
    updateSlot(s => { box.now = toggleBike(s.meta, b); });
    sfx('select');
    toast(box.now ? `${BIKES[box.now].name}를 탈 준비를 했다. 밖에 나가면 바로 달릴 수 있어요.` : '자전거에서 내렸다.');
  };
  return (
    <Modal title="자전거 가게" onClose={onClose} help="bike">
      <p className="muted">「자전거는 바람을 가르는 맛이지! 마하자전거는 쌩쌩 빠르고, 더트자전거는 바위도 덤불도 폴짝 넘는다네.」</p>
      <div className="pc-grid2">
        {BIKE_IDS.map(b => {
          const d = BIKES[b], own = ownsBike(meta, b);
          return (
            <div key={b} className="card" style={{ padding: 12 }}>
              <b>{d.name}</b> {on === b && <span className="badge">타는 중</span>}
              <p className="muted" style={{ margin: '6px 0' }}>{d.what}</p>
              <p className="muted" style={{ margin: '6px 0' }}>빠르기: 달리기의 {(110 / d.ms).toFixed(1)}배{d.hop ? ' · 장애물 넘기' : ''}</p>
              {own
                ? <button onClick={() => ride(b)}>{on === b ? '내리기' : '이걸로 타기'}</button>
                : <button onClick={() => buy(b)} disabled={(meta.tp ?? 0) < d.price}>{tpText(d.price)}에 사기</button>}
            </div>
          );
        })}
      </div>
      <p className="muted">자전거는 야외 맵에서만 탈 수 있어요. 마이 하우스와 건물 안, 얼음 위에서는 걸어요.</p>
    </Modal>
  );
}
