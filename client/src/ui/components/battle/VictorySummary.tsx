import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Mon } from '../../../game/types';
import type { BattleSummary } from '../../../game/battle/tally';
import { koSpecies, species } from '../../../game/dex';
import { won } from '../../../game/asdalBag';
import { Sprite } from '../Sprite';
import { Kbd } from '../Kbd';
import { getState } from '../../store';
import '../../battleFx.css';

/** What a caller knows the win pays (each optional): shown under the Pokemon. */
export interface BattleRewards { exp?: number; bp?: number; money?: number }

/** Leaves on its own after this long (multiplayer rooms wait for everyone), unless battle text waits for taps. */
const AUTO_MS = 12000;

/** After a won battle: turns, each Pokemon's damage and knockouts with an MVP, and the rewards. One tap continues. */
export function VictorySummary({ summary, team, rewards, onContinue }: { summary: BattleSummary; team: Mon[]; rewards?: BattleRewards; onContinue: () => void }) {
  const auto = !getState().settings.manualText;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    // A moment before a tap counts, so the tap that ended the last message does not skip this too.
    const t = setTimeout(() => setShown(true), 350);
    const a = auto ? setTimeout(onContinue, AUTO_MS) : undefined;
    return () => { clearTimeout(t); clearTimeout(a); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const go = () => { if (shown) onContinue(); };
  const name = (m: Mon) => m.nickname ?? koSpecies(species(m.species).baseSpecies);
  const anyHp = summary.mons.some(m => m.hp !== undefined);
  const pay = [
    rewards?.exp ? `경험치 +${rewards.exp.toLocaleString()}` : '',
    rewards?.money ? `상금 ${won(rewards.money)}` : '',
    rewards?.bp ? `BP +${rewards.bp}` : '',
  ].filter(Boolean);
  return createPortal(
    <div className="vsum-back" onClick={go}>
      <div className="vsum" role="dialog" aria-label="승리 결과">
        <div className="vsum-head"><b>승리!</b><span>{summary.turns > 0 ? `${summary.turns}턴` : ''}</span></div>
        <div className="vsum-rows">
          {summary.mons.map(s => {
            const m = team[s.index];
            if (!m) return null;
            const mvp = summary.mvp === s.index;
            return (
              <div key={s.index} className={'vsum-row' + (mvp ? ' mvp' : '')}>
                <Sprite species={m.species} shiny={m.shiny} size={40} />
                <span className="vsum-name">{name(m)}{mvp && <em>MVP</em>}</span>
                <span className="vsum-stat"><small>준 피해</small>{anyHp ? (s.hp ?? 0).toLocaleString() : `${s.pct}%`}</span>
                <span className="vsum-stat"><small>쓰러뜨림</small>{s.kos}</span>
              </div>
            );
          })}
        </div>
        {pay.length > 0 && <div className="vsum-pay">{pay.map(p => <span key={p}>{p}</span>)}</div>}
        <button className="btn primary vsum-go" onClick={e => { e.stopPropagation(); onContinue(); }}><Kbd k="U" />계속</button>
        {auto && <i className="vsum-timer" style={{ animationDuration: AUTO_MS + 'ms' }} />}
      </div>
    </div>,
    document.body,
  );
}
