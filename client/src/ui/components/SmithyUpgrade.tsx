// The private smithy at 마이 하우스 (game/forge.ts SMITHIES): build it / enlarge it. Shown in the private smithy's 시설 tab
// and in 마이 하우스's 집 tab.
import { toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { eul } from '../../game/battle/josa';
import { SMITHIES, homeSmithy, smithyBlock, buySmithy, smithyCost } from '../../game/forge';
import type { Meta } from '../../game/types';
import { askYes } from '../ask';

/** The private smithy's next step (SMITHIES): bigger work and one more step of each upgrade. */
export function SmithyUpgrade({ meta, onBuilt }: { meta: Meta; onBuilt?: () => void }) {
  const k = homeSmithy(meta), d = SMITHIES[k], block = smithyBlock(meta);
  return (
    <div className="card col" style={{ gap: 4, padding: 10 }}>
      <span><b>{k ? SMITHIES[k - 1]!.name : '사설 대장간 없음'}</b> <span className="muted" style={{ fontSize: 12 }}>{k}/{SMITHIES.length}단계 · 시설은 단계마다 한 칸씩 더 고칠 수 있어요</span></span>
      {d ? <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <span className="grow muted" style={{ fontSize: 12 }}>→ {d.name}: {d.desc}{block === '광석이 모자라요.' || block === 'TP가 모자라요.' ? ` (${block})` : ''}</span>
        <button className="btn small primary" disabled={!!block} onClick={async () => {
          if (!(await askYes(`${eul(smithyCost(d))} 써서 ${eul(d.name)} 지을까요?`))) return;
          let ok = false;
          updateSlot(s => { ok = buySmithy(s.meta); });
          if (ok) { sfx('level'); toast(k ? `${d.name} 완성! 더 좋은 물건을 만들 수 있다.` : `${d.name} 완성! 지을 자리를 골라 주세요.`); if (!k) onBuilt?.(); }
        }}>{block && block !== 'TP가 모자라요.' && block !== '광석이 모자라요.' ? block : smithyCost(d)}</button>
      </div> : <span className="muted" style={{ fontSize: 12 }}>가장 큰 대장간이에요.</span>}
    </div>
  );
}
