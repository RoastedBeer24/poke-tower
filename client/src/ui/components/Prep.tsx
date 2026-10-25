import type { Run } from '../../game/types';
import type { GrowthEvent } from '../../game/mon';
import { itemDef, itemName, itemDesc } from '../../game/items';
import { PartyPanel } from './Party';
import { ItemIcon } from './bits';

/** Between stages: party / box order, held items and moves on one screen before climbing on. */
export function PrepScreen({ run, commit, onGrowth, onDone }: { run: Run; commit: () => void; onGrowth?: (g: GrowthEvent[]) => void; onDone: () => void }) {
  const held = Object.keys(run.bag).filter(k => run.bag[k] > 0 && ['held', 'mega', 'z'].includes(itemDef(k).kind));
  return (
    <div className="box col" style={{ gap: 10 }}>
      <div className="spread">
        <h2>다음 스테이지 준비</h2>
        <button className="btn primary" onClick={onDone}>준비 완료</button>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>순서를 바꾸고, 박스와 파티를 정리하고, 도구를 지니게 하고, 기술을 떠올릴 수 있어요. 포켓몬을 고른 뒤 "도구" 탭에서 지니게 할 수 있어요.</p>
      {held.length > 0 && (
        <div className="row" style={{ gap: 6 }}>
          <span style={{ fontSize: 12 }}>가방의 지닐 도구:</span>
          {held.map(k => <span key={k} className="chip tip" data-tip={`${itemName(k)}: ${itemDesc(k)}`}><ItemIcon id={k} size={18} />{itemName(k)} ×{run.bag[k]}</span>)}
        </div>
      )}
      <PartyPanel run={run} onChange={commit} allowRelearn onGrowth={onGrowth} />
      <button className="btn primary" onClick={onDone}>준비 완료</button>
    </div>
  );
}
