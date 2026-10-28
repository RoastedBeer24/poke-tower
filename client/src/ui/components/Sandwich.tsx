// 샌드위치 파워 (B4): the 등대시티 장터 stall (buy bread and fillings) and making a sandwich from the bag.
// Rules in game/sandwich.ts.
import { useState } from 'react';
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { BREAD, FILLINGS, MAX_BERRIES, MAX_FILLINGS, describe, make, meal } from '../../game/sandwich';
import { BERRIES, addMoney, money, won } from '../../game/asdalBag';

export function Sandwich({ market, onClose }: { market: boolean; onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const bag = meta.asdal?.bag ?? {};
  const [fill, setFill] = useState<string[]>([]);
  const [ber, setBer] = useState<string[]>([]);
  const left = (id: string, used: string[]) => (bag[id] ?? 0) - used.filter(x => x === id).length;
  const buy = (id: string, price: number) => {
    if (money(meta) < price) { sfx('error'); toast('돈이 모자란다.'); return; }
    updateSlot(s => { addMoney(s.meta, -price); const b = ((s.meta.asdal ??= {}).bag ??= {}); b[id] = (b[id] ?? 0) + 1; });
    sfx('buy');
  };
  const now = meal(meta);
  if (market) return (
    <Modal title="등대시티 장터" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <b>가진 돈 {won(money(meta))}</b>
        <span className="muted" style={{ fontSize: 12 }}>빵에 속재료와 열매를 끼워 샌드위치를 만든다. 무엇을 넣느냐에 따라 30분 동안 다른 힘이 난다. 조합은 직접 찾아보자.</span>
        {[BREAD, ...FILLINGS].map(f => (
          <div key={f.id} className="spread">
            <span>{f.name} <span className="muted">(가진 수 {bag[f.id] ?? 0})</span></span>
            <button className="btn" onClick={() => buy(f.id, f.price)}>{won(f.price)}</button>
          </div>
        ))}
      </div>
    </Modal>
  );
  const done = () => {
    let m: ReturnType<typeof make> = null;
    updateSlot(s => { m = make(s.meta, fill, ber); });
    const r = m as ReturnType<typeof make>;
    if (!r) { sfx('error'); return; }
    sfx('level');
    const what = describe(r);
    toast(what.length ? `샌드위치를 먹었다! 30분 동안 ${what.join(', ')}.` : '샌드위치를 먹었다. 맛있었지만 특별한 힘은 나지 않는 것 같다.');
    onClose();
  };
  return (
    <Modal title="샌드위치 만들기" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        {now && <span className="muted" style={{ fontSize: 12 }}>지금 효과: {describe(now).join(', ') || '없음'} (남은 시간 {Math.ceil((now.until - Date.now()) / 60000)}분). 새로 먹으면 바뀐다.</span>}
        <span className="muted" style={{ fontSize: 12 }}>빵 1개에 속재료 {MAX_FILLINGS}개, 열매 {MAX_BERRIES}개까지. 빵 {bag.bread ?? 0}개.</span>
        <b>속재료</b>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {FILLINGS.filter(f => bag[f.id]).map(f => (
            <button key={f.id} className="btn" disabled={left(f.id, fill) <= 0 || fill.length >= MAX_FILLINGS} onClick={() => setFill([...fill, f.id])}>{f.name} ×{left(f.id, fill)}</button>
          ))}
          {!FILLINGS.some(f => bag[f.id]) && <span className="muted">속재료가 없다. 등대시티 장터에서 살 수 있다.</span>}
        </div>
        <b>열매</b>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {BERRIES.filter(b => bag[b.id]).map(b => (
            <button key={b.id} className="btn" disabled={left(b.id, ber) <= 0 || ber.length >= MAX_BERRIES} onClick={() => setBer([...ber, b.id])}>{b.name} ×{left(b.id, ber)}</button>
          ))}
        </div>
        <div className="card" style={{ cursor: 'default' }}>
          빵 + {[...fill.map(f => FILLINGS.find(x => x.id === f)!.name), ...ber.map(b => BERRIES.find(x => x.id === b)!.name)].join(' + ') || '…'}
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn" onClick={() => { setFill([]); setBer([]); }}>다시 고르기</button>
          <button className="btn primary" disabled={!bag.bread || !fill.length} onClick={done}>{bag.bread ? '샌드위치를 만들어 먹는다' : '빵이 없다'}</button>
        </div>
      </div>
    </Modal>
  );
}
