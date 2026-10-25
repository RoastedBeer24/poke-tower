import type { Mon } from '../../game/types';
import { maxHp, isFainted } from '../../game/mon';
import { koSpecies } from '../../game/dex';
import { Sprite } from './Sprite';
import { HpBar, ExpBar } from './bits';

/** Compact row of party members with HP and EXP bars (run header). */
export function PartyStrip({ mons, label }: { mons: Mon[]; label?: string }) {
  return (
    <div className="party-strip">
      {label && <span className="muted" style={{ fontSize: 11, alignSelf: 'center' }}>{label}</span>}
      {mons.map(m => (
        <div key={m.uid} className="party-mini" title={`${koSpecies(m.species)} Lv.${m.level} · HP ${m.hp}/${maxHp(m)}`}>
          <Sprite species={m.species} size={34} shiny={m.shiny} style={{ opacity: isFainted(m) ? 0.35 : 1 }} />
          <span className="num lv">{m.level}</span>
          <HpBar hp={m.hp} max={maxHp(m)} />
          <ExpBar mon={m} />
        </div>
      ))}
    </div>
  );
}
