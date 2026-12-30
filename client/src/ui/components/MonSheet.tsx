// Read-only details of one Pokemon (rentals, the battle party list), written for new players:
// what its types are weak to, what its ability / item / nature do, its stats and moves with a line each.
import type { Mon, StatId } from '../../game/types';
import { sizeKo, heightCm, weightTenths, kgText } from '../../game/catch';
import { MARKS, titledName } from '../../game/marks';
import { STAT_IDS } from '../../game/types';
import { koSpecies, koAbility, koNature, koType, species, Dex, koAbilityDesc, koMoveDesc, TYPES } from '../../game/dex';
import { calcStats } from '../../game/mon';
import { itemName, itemDesc } from '../../game/items';
import { Sprite } from './Sprite';
import { fieldKey } from '../assets';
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

/** What the player has seen of an opponent's Pokemon: only that is shown (ability, item, moves); nature and EVs stay hidden. */
export interface FoeKnown { ability?: string; item?: string; itemGone?: boolean; moves: string[]; randomAbility?: boolean }

/** The one Pokemon sheet: rentals, the party, and in battle (yours or the foe's, with `extra` battle sections and the
 *  Terastallized type). A foe sheet (`foe`) hides what has not shown itself. */
export function MonSheet({ mon, hp, onClose, noPassive, noTera, foe, types, tera, forme, extra }: { mon: Mon; hp?: [number, number]; onClose: () => void; noPassive?: boolean; /** Where nobody can Terastallize (배틀팩토리): its Tera type isn't told. */ noTera?: boolean; foe?: FoeKnown;
  /** In battle: its types now (Tera, Soak...), the type it Terastallized into, and the forme it is in (Mega, Zen Mode...). */
  types?: string[]; tera?: string | null; forme?: string; extra?: React.ReactNode }) {
  const sp = species(forme ?? mon.species);
  const stats = calcStats(forme ? { ...mon, species: forme } : mon);
  const cands = [...new Set(Object.values(sp.abilities ?? {}) as string[])];
  const nat = Dex.natures.get(mon.nature);
  const mu = matchups(types ?? sp.types);
  const evTotal = STAT_IDS.reduce((a, s) => a + mon.evs[s], 0);
  const row = (label: string, list: string[], color: string) => list.length > 0 && (
    <div className="row" style={{ gap: 4, fontSize: 12 }}><b style={{ width: 64, color }}>{label}</b>{list.map(t => <TypeBadge key={t} type={t} />)}</div>
  );
  return (
    <Modal title={foe ? mon.nickname ?? koSpecies(mon.species) : titledName(mon, mon.nickname ?? koSpecies(mon.species))} onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <Sprite species={forme ?? mon.species} form={fieldKey(forme ?? mon.species, mon.species)} size={96} shiny={mon.shiny} />
          <div className="col" style={{ gap: 4, fontSize: 13, minWidth: 0 }}>
            <div className="row">{(types ?? sp.types).map(t => <TypeBadge key={t} type={t} />)}{tera ? <span className="chip" style={{ fontSize: 11 }}>테라스탈 {koType(tera)}</span> : !foe && !noTera && <span className="muted" style={{ fontSize: 11 }}>테라 {koType(mon.teraType)}</span>}</div>
            <span className="num">Lv.{mon.level}{hp ? ` · HP ${hp[0]}/${hp[1]}` : ''}</span>
            {!foe || foe.ability
              ? <div><b>특성</b> {koAbility(foe?.ability ?? mon.ability)}<div className="muted" style={{ fontSize: 11 }}>{koAbilityDesc(foe?.ability ?? mon.ability)}</div></div>
              : <div><b>특성</b> <span className="muted">{foe.randomAbility ? '??? (아직 드러나지 않았다)' : `후보 ${cands.map(a => koAbility(a)).join(' / ')}`}</span></div>}
            {!foe && mon.gmax && <span className="chip" style={{ fontSize: 11, color: '#d2386c', alignSelf: 'flex-start' }} title="거다이맥스를 쓸 수 있는 배틀에서 거다이맥스의 모습이 돼요. 이 개체는 진화하지 않아요.">거다이맥스</span>}
            {!foe && mon.alpha && <span className="chip" style={{ fontSize: 11, color: '#e8574a', alignSelf: 'flex-start' }}>우두머리</span>}
            {!foe && (mon.scale !== undefined || mon.wmark) && <span className="muted" style={{ fontSize: 11 }}>{mon.scale !== undefined ? `크기 ${sizeKo(mon.scale)} · ${(heightCm(mon.species, mon.scale) / 100).toFixed(2)}m · ${kgText(weightTenths(mon.species, mon.scale, mon.uid))}` : ''}{mon.wmark && MARKS[mon.wmark] ? `${mon.scale !== undefined ? ' · ' : ''}🎖 ${MARKS[mon.wmark]!.name} (${MARKS[mon.wmark]!.note}) · 칭호 「${MARKS[mon.wmark]!.title}」${mon.titleOff ? ' 숨김' : ''}` : ''}</span>}
            {!foe && !noPassive && mon.passive && <div><b style={{ color: 'var(--gold)' }}>패시브</b> {koAbility(mon.passive)}<div className="muted" style={{ fontSize: 11 }}>{koAbilityDesc(mon.passive)}</div></div>}
          </div>
        </div>
        <div className="box col" style={{ gap: 4, padding: 8 }}>
          {foe ? (
            <div className="row" style={{ gap: 6, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              {foe.item ? <ItemIcon id={foe.item} /> : null}
              <div style={{ fontSize: 12 }}><b>도구</b> {foe.item ? `${itemName(foe.item)}${foe.itemGone ? ' (사라짐)' : ''}` : <span className="muted">??? (아직 드러나지 않았다)</span>}{foe.item && <div className="muted" style={{ fontSize: 11 }}>{itemDesc(foe.item)}</div>}</div>
            </div>
          ) : (
            <div className="row" style={{ gap: 6, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              {mon.item ? <ItemIcon id={mon.item} /> : null}
              <div style={{ fontSize: 12 }}><b>도구</b> {mon.item ? itemName(mon.item) : '없음'}{mon.item && <div className="muted" style={{ fontSize: 11 }}>{itemDesc(mon.item)}</div>}</div>
            </div>
          )}
          {foe ? <div style={{ fontSize: 12 }}><b>성격</b> <span className="muted">???</span></div>
            : <div style={{ fontSize: 12 }}><b>성격</b> {koNature(mon.nature)} {nat.plus && nat.minus ? <span className="muted">({STAT_KO[nat.plus as StatId]} ↑ · {STAT_KO[nat.minus as StatId]} ↓)</span> : <span className="muted">(능력 변화 없음)</span>}</div>}
        </div>
        {extra}
        <div className="col" style={{ gap: 3 }}>
          <b style={{ fontSize: 13 }}>상성 <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>이 포켓몬이 받는 피해 (타입 기준)</span></b>
          {row('4배', mu['4'], '#ff5a5a')}
          {row('2배', mu['2'], '#ff9a5a')}
          {row('1/2', mu['0.5'], '#7ab8ff')}
          {row('1/4', mu['0.25'], '#5a9aff')}
          {row('무효', mu['0'], '#aaa')}
        </div>
        <div className="col" style={{ gap: 3 }}>
          <b style={{ fontSize: 13 }}>능력치 <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}>{foe ? '종족값 (실제 능력치는 알 수 없다)' : `빨강 = 성격으로 오름, 파랑 = 내림 · 노력치 ${evTotal}/508`}</span></b>
          {foe ? STAT_IDS.map(st => (
            <div key={st} className="row" style={{ flexWrap: 'nowrap', fontSize: 12 }} title={STAT_HELP[st]}>
              <span style={{ width: 58 }}>{STAT_KO[st]}</span>
              <span className="num" style={{ width: 32, textAlign: 'right' }}>{sp.baseStats[st]}</span>
              <div className="grow hp" style={{ height: 6 }}><i style={{ width: `${Math.min(100, (sp.baseStats[st] / 200) * 100)}%`, background: '#e0786a' }} /></div>
            </div>
          )) : STAT_IDS.map(st => (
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
          <b style={{ fontSize: 13 }}>기술{foe ? <span className="muted" style={{ fontSize: 11, fontWeight: 400 }}> 확인된 기술 {foe.moves.length}/{mon.moves.length}</span> : null}</b>
          {(foe ? foe.moves.map(id => ({ id, pp: undefined as number | undefined })) : mon.moves).map(m => (
            <div key={m.id} className="col" style={{ gap: 1 }}>
              <MoveInfo id={m.id} pp={m.pp} />
              <span className="muted" style={{ fontSize: 11, paddingLeft: 4 }}>{koMoveDesc(m.id)}</span>
            </div>
          ))}
          {foe && foe.moves.length < mon.moves.length && <span className="muted" style={{ fontSize: 12 }}>{'??? · '.repeat(mon.moves.length - foe.moves.length).slice(0, -3)}</span>}
        </div>
      </div>
    </Modal>
  );
}
