// Read-only details of one Pokemon (rentals, the battle party list): types, ability, item, stats, moves.
import type { Mon, StatId } from '../../game/types';
import { STAT_IDS } from '../../game/types';
import { koSpecies, koAbility, koNature, koItem, koType, species, Dex, abilityTip, koAbilityDesc } from '../../game/dex';
import { calcStats } from '../../game/mon';
import { Sprite } from './Sprite';
import { MoveInfo } from './MoveInfo';
import { Modal, TypeBadge } from './bits';

const STAT_KO: Record<StatId, string> = { hp: 'HP', atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드' };

export function MonSheet({ mon, hp, onClose, noPassive }: { mon: Mon; hp?: [number, number]; onClose: () => void; noPassive?: boolean }) {
  const sp = species(mon.species);
  const stats = calcStats(mon);
  const nat = Dex.natures.get(mon.nature);
  return (
    <Modal title={mon.nickname ?? koSpecies(mon.species)} onClose={onClose}>
      <div className="col" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <Sprite species={mon.species} size={96} shiny={mon.shiny} />
          <div className="col" style={{ gap: 4, fontSize: 13 }}>
            <div className="row">{sp.types.map(t => <TypeBadge key={t} type={t} />)}</div>
            <span className="num">Lv.{mon.level}{hp ? ` · HP ${hp[0]}/${hp[1]}` : ''} · 테라 {koType(mon.teraType)}</span>
            <span>특성 <span className="tip-u" data-tip={abilityTip(mon.ability)}>{koAbility(mon.ability)}</span></span>
            <span className="muted" style={{ fontSize: 11 }}>{koAbilityDesc(mon.ability)}</span>
            {!noPassive && mon.passive && <span>패시브 <span className="tip-u" data-tip={abilityTip(mon.passive)} style={{ color: 'var(--gold)' }}>{koAbility(mon.passive)}</span></span>}
            <span>도구 {mon.item ? koItem(mon.item) : '없음'} · 성격 {koNature(mon.nature)}</span>
          </div>
        </div>
        <div className="col" style={{ gap: 3 }}>
          {STAT_IDS.map(st => (
            <div key={st} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }}>
              <span style={{ width: 64, color: nat.plus === st ? '#ff8a7a' : nat.minus === st ? '#7ab8ff' : undefined }}>{STAT_KO[st]}</span>
              <span className="num" style={{ width: 34, textAlign: 'right' }}>{stats[st]}</span>
              <div className="grow hp" style={{ height: 6 }}><i style={{ width: `${Math.min(100, (stats[st] / 400) * 100)}%`, background: '#5aa9ff' }} /></div>
              <span className="muted num" style={{ width: 52, fontSize: 11 }}>종족 {sp.baseStats[st]}</span>
              <span className="num" style={{ width: 52, fontSize: 11, color: mon.evs[st] ? 'var(--gold)' : 'var(--muted)' }}>노력 {mon.evs[st]}</span>
            </div>
          ))}
        </div>
        <div className="col" style={{ gap: 4 }}>{mon.moves.map(m => <MoveInfo key={m.id} id={m.id} pp={m.pp} />)}</div>
      </div>
    </Modal>
  );
}
