// Read-only details of one Pokemon (rentals, the battle party list), written for new players:
// what its types are weak to, what its ability / item / nature do, its stats and moves with a line each.
import type { Mon, StatId } from '../../game/types';
import { STAT_IDS } from '../../game/types';
import { koSpecies, koAbility, koNature, koType, species, Dex, koAbilityDesc, koMoveDesc, TYPES } from '../../game/dex';
import { calcStats } from '../../game/mon';
import { itemName, itemDesc } from '../../game/items';
import { Sprite } from './Sprite';
import { MoveInfo } from './MoveInfo';
import { Modal, TypeBadge, ItemIcon } from './bits';

const STAT_KO: Record<StatId, string> = { hp: 'HP', atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드' };
const STAT_HELP: Record<StatId, string> = {
  hp: '버틸 수 있는 체력', atk: '물리 기술의 위력', def: '물리 기술을 받을 때', spa: '특수 기술의 위력', spd: '특수 기술을 받을 때', spe: '높을수록 먼저 움직인다',
};

/** How much each attacking type hurts this Pokemon (types only; abilities aside). */
export function matchups(types: string[]) {
  const out: Record<string, string[]> = { '4': [], '2': [], '0.5': [], '0.25': [], '0': [] };
  for (const atk of TYPES) {
    let m = 1;
    for (const def of types) {
      if (!Dex.getImmunity(atk, def)) { m = 0; break; }
      m *= 2 ** Dex.getEffectiveness(atk, def);
    }
    const k = String(m);
    if (out[k]) out[k].push(atk);
  }
  return out;
}

export function MonSheet({ mon, hp, onClose, noPassive }: { mon: Mon; hp?: [number, number]; onClose: () => void; noPassive?: boolean }) {
  const sp = species(mon.species);
  const stats = calcStats(mon);
  const nat = Dex.natures.get(mon.nature);
  const mu = matchups(sp.types);
  const evTotal = STAT_IDS.reduce((a, s) => a + mon.evs[s], 0);
  const row = (label: string, list: string[], color: string) => list.length > 0 && (
    <div className="row" style={{ gap: 4, fontSize: 12 }}><b style={{ width: 64, color }}>{label}</b>{list.map(t => <TypeBadge key={t} type={t} />)}</div>
  );
  return (
    <Modal title={mon.nickname ?? koSpecies(mon.species)} onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <Sprite species={mon.species} size={96} shiny={mon.shiny} />
          <div className="col" style={{ gap: 4, fontSize: 13, minWidth: 0 }}>
            <div className="row">{sp.types.map(t => <TypeBadge key={t} type={t} />)}<span className="muted" style={{ fontSize: 11 }}>테라 {koType(mon.teraType)}</span></div>
            <span className="num">Lv.{mon.level}{hp ? ` · HP ${hp[0]}/${hp[1]}` : ''}</span>
            <div><b>특성</b> {koAbility(mon.ability)}<div className="muted" style={{ fontSize: 11 }}>{koAbilityDesc(mon.ability)}</div></div>
            {!noPassive && mon.passive && <div><b style={{ color: 'var(--gold)' }}>패시브</b> {koAbility(mon.passive)}<div className="muted" style={{ fontSize: 11 }}>{koAbilityDesc(mon.passive)}</div></div>}
          </div>
        </div>
        <div className="box col" style={{ gap: 4, padding: 8 }}>
          <div className="row" style={{ gap: 6, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
            {mon.item ? <ItemIcon id={mon.item} /> : null}
            <div style={{ fontSize: 12 }}><b>도구</b> {mon.item ? itemName(mon.item) : '없음'}{mon.item && <div className="muted" style={{ fontSize: 11 }}>{itemDesc(mon.item)}</div>}</div>
          </div>
          <div style={{ fontSize: 12 }}><b>성격</b> {koNature(mon.nature)} {nat.plus && nat.minus ? <span className="muted">({STAT_KO[nat.plus as StatId]} ↑ · {STAT_KO[nat.minus as StatId]} ↓)</span> : <span className="muted">(능력 변화 없음)</span>}</div>
        </div>
        <div className="col" style={{ gap: 3 }}>
          <b style={{ fontSize: 13 }}>상성 <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>이 포켓몬이 받는 피해 (타입 기준)</span></b>
          {row('4배', mu['4'], '#ff5a5a')}
          {row('2배', mu['2'], '#ff9a5a')}
          {row('1/2', mu['0.5'], '#7ab8ff')}
          {row('1/4', mu['0.25'], '#5a9aff')}
          {row('무효', mu['0'], '#aaa')}
        </div>
        <div className="col" style={{ gap: 3 }}>
          <b style={{ fontSize: 13 }}>능력치 <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>빨강 = 성격으로 오름, 파랑 = 내림 · 노력치 {evTotal}/508</span></b>
          {STAT_IDS.map(st => (
            <div key={st} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }} title={STAT_HELP[st]}>
              <span style={{ width: 58, color: nat.plus === st ? '#ff8a7a' : nat.minus === st ? '#7ab8ff' : undefined }}>{STAT_KO[st]}</span>
              <span className="num" style={{ width: 32, textAlign: 'right' }}>{stats[st]}</span>
              <div className="grow hp" style={{ height: 6 }}><i style={{ width: `${Math.min(100, (stats[st] / 400) * 100)}%`, background: '#5aa9ff' }} /></div>
              <span className="muted num" style={{ width: 50, fontSize: 10, whiteSpace: 'nowrap', textAlign: 'right' }}>종족 {sp.baseStats[st]}</span>
              <span className="num" style={{ width: 50, fontSize: 10, whiteSpace: 'nowrap', textAlign: 'right', color: mon.evs[st] ? 'var(--gold)' : 'var(--muted)' }}>노력 {mon.evs[st]}</span>
            </div>
          ))}
        </div>
        <div className="col" style={{ gap: 6 }}>
          <b style={{ fontSize: 13 }}>기술</b>
          {mon.moves.map(m => (
            <div key={m.id} className="col" style={{ gap: 1 }}>
              <MoveInfo id={m.id} pp={m.pp} />
              <span className="muted" style={{ fontSize: 11, paddingLeft: 4 }}>{koMoveDesc(m.id)}</span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
