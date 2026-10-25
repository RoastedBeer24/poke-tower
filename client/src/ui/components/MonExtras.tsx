import type { Mon } from '../../game/types';
import { koSpecies } from '../../game/dex';
import { FRIEND_EVOLVE } from '../../game/mon';
import { recordLines } from '../../game/records';

/** Friendship hearts, ribbons/badges and (optionally) a nickname field. */
export function MonExtras({ mon, onRename }: { mon: Mon; onRename?: (name: string | undefined) => void }) {
  const f = mon.friendship ?? 70;
  const hearts = Math.round((f / 255) * 5);
  return (
    <div className="col" style={{ gap: 4, fontSize: 12 }}>
      <span data-tip={`친밀도 ${f}/255 · ${FRIEND_EVOLVE} 이상이면 친밀도로 진화하는 포켓몬이 진화할 수 있어요.`} className="tip-u" style={{ alignSelf: 'flex-start' }}>
        친밀도 <span style={{ color: '#ff6f8f' }}>{'♥'.repeat(hearts)}</span><span className="muted">{'♡'.repeat(5 - hearts)}</span>
      </span>
      {recordLines(mon).map(l => <span key={l} className="muted">{l}</span>)}
      {onRename && (
        <label className="row" style={{ flexWrap: 'nowrap' }}>별명
          <input id={`nick-${mon.uid}`} type="text" maxLength={12} defaultValue={mon.nickname ?? ''} placeholder={koSpecies(mon.species)} onBlur={e => onRename(e.target.value.trim() || undefined)} style={{ maxWidth: 160 }} />
        </label>
      )}
      {(mon.ribbons?.length ?? 0) > 0 && (
        <div className="row" style={{ gap: 4 }}>
          {mon.ribbons!.map(r => <span key={r} className="chip ribbon">🎀 {r}</span>)}
        </div>
      )}
    </div>
  );
}
