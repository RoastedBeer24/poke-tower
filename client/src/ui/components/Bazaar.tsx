// 노점 거리: one stall's wares (any stall of game/bazaar.ts STALLS). The list is made from the save every render, so a
// new stall needs no change here.
import { useState } from 'react';
import { QtyInput } from './QtyInput';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { toast } from '../store';
import { Modal } from './bits';
import { eul } from '../../game/battle/josa';
import { tpText } from '../../game/tp';
import { buyWare, stallById, type WareIcon } from '../../game/bazaar';
import { useMeta } from './games/frame';
import { Pic, ORE_PIC } from './orePic';
import { askYes } from '../ask';

function Icon({ i }: { i?: WareIcon }) {
  if (!i) return <span style={{ width: 30, flex: 'none' }} />;
  if (i.ore) return <span style={{ width: 30, display: 'grid', placeItems: 'center', flex: 'none' }}><Pic k={ORE_PIC[i.ore]} scale={1} /></span>;
  if (i.frames && i.frames > 1 && i.w && i.h) {
    // the first frame of a sheet, fitted into 30 px
    const k = Math.min(30 / i.w, 30 / i.h);
    return <span aria-hidden="true" style={{ width: 30, height: 30, display: 'grid', placeItems: 'center', flex: 'none' }}>
      <span style={{ width: i.w * k, height: i.h * k, background: `url(${i.src}) 0 0 / ${i.w * i.frames * k}px ${i.h * k}px`, imageRendering: 'pixelated' }} />
    </span>;
  }
  return <img src={i.src} alt="" style={{ objectFit: 'contain' }} />;
}

export function Bazaar({ stall, onClose }: { stall: string; onClose: () => void }) {
  const meta = useMeta(), st = stallById(stall);
  const [qty, setQty] = useState<Record<string, number>>({});
  if (!st) return null;
  const wares = st.wares(meta), tp = meta.tp ?? 0;
  const buy = async (id: string, name: string, price: number, n: number) => {
    const cost = price * n;
    if (!(await askYes(`${tpText(cost)}를 내고 ${n > 1 ? `${name} ${n}개를` : eul(name)} 살까요?`))) return;
    let why = '';
    updateSlot(s => { why = buyWare(s.meta, stall, id, n); });
    if (why) { sfx('error'); toast(why); } else { sfx('buy'); toast(n > 1 ? `${name} ${n}개를 샀다!` : `${eul(name)} 샀다!`); }
  };
  return (
    <Modal title={`🏪 ${st.name}`} onClose={onClose} className="wide">
      <div className="col fshop" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 6, alignItems: 'center' }}>
          <span className="muted grow" style={{ fontSize: 12 }}>{st.greet}</span>
          <span className="chip">{tpText(tp)}</span>
        </div>
        <div className="ware-grid" style={{ maxHeight: '66vh', overflowY: 'auto' }}>
          {wares.length ? wares.map(w => (
            <div key={w.id} className={'fshop-row' + (w.owned ? ' owned' : '')}>
              <Icon i={w.icon} />
              <div className="col" style={{ gap: 1, flex: 1, minWidth: 0 }}>
                <b>{w.name}{w.have !== undefined && <span className="muted"> ×{w.have}</span>}</b>
                {(w.note || w.block) && <span className="muted">{w.block ? `${w.block} · ` : ''}{w.note}</span>}
              </div>
              {w.owned ? <span className="chip">가지고 있음</span>
                : (w.lots ?? [1]).some(n => n > 1) ? (() => {
                  // Any number (owner's call): typed or scrolled, 「최대」 = as many as the TP buys.
                  const most = Math.max(1, Math.min(999, Math.floor(tp / w.price))), n = Math.min(qty[w.id] ?? 1, most);
                  return <span className="qty-go" data-qty>
                    <QtyInput value={n} set={v => setQty(q => ({ ...q, [w.id]: v }))} max={most} width={52} />
                    <button className="btn small primary" disabled={!!w.block || tp < w.price * n} title={w.block || undefined} onClick={() => buy(w.id, w.name, w.price, n)}>{tpText(w.price * n)}</button>
                  </span>;
                })()
                : <button className="btn small primary" disabled={!!w.block || tp < w.price} title={w.block || undefined} onClick={() => buy(w.id, w.name, w.price, 1)}>{tpText(w.price)}</button>}
            </div>
          )) : <span className="muted">지금은 파는 물건이 없어요. 다음에 다시 와 주세요.</span>}
        </div>
      </div>
    </Modal>
  );
}
