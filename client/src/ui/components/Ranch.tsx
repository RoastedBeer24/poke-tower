// 포켓몬 목장 (B5): choose which box Pokemon (not the adventure party) stay at the ranch. Rules in game/ranch.ts.
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { Sprite } from './Sprite';
import { RANCH_MAX, atRanch, leavable, toggle } from '../../game/ranch';
import { koSpecies } from '../../game/dex';

export function Ranch({ onClose }: { onClose: () => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const here = new Set(atRanch(meta).map(m => m.uid));
  const flip = (uid: string) => {
    let ok = false;
    updateSlot(s => { ok = toggle(s.meta, uid); });
    if (!ok) { sfx('error'); toast(`목장에는 ${RANCH_MAX}마리까지 맡길 수 있다.`); return; }
    sfx('select');
  };
  const mons = leavable(meta);
  return (
    <Modal title="포켓몬 목장" onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <span className="muted" style={{ fontSize: 12 }}>모험 파티(박스 앞 6마리)가 아닌 포켓몬을 {RANCH_MAX}마리까지 풀어놓을 수 있다. 목장에서 지낸 시간만큼 친밀도가 오르고, 가끔 주운 물건을 가져다준다. 지금 {here.size}마리.</span>
        {!mons.length && <span className="muted">맡길 포켓몬이 없다. 모험 파티 말고도 박스에 포켓몬이 있어야 한다.</span>}
        <div className="ranch-grid">
          {mons.map(m => (
            <button key={m.uid} className={`ranch-cell${here.has(m.uid) ? ' on' : ''}`} onClick={() => flip(m.uid)} title={m.nickname ?? koSpecies(m.species)}>
              <Sprite species={m.species} shiny={m.shiny} size={40} />
              <span>{m.nickname ?? koSpecies(m.species)}</span>
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
