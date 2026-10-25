import type { Mon } from '../../game/types';
import { species, koSpecies, koType, koAbility, abilityTip, koItem } from '../../game/dex';
import { envName } from '../../game/battle/text';
import { calcStats } from '../../game/mon';
import { TypeBadge, Modal } from './bits';
import { Sprite } from './Sprite';

/** What the battle screen remembers about the field (built from log events). */
export interface FieldState {
  weather: string | null;
  fields: string[];
  sides: Record<string, string[]>; // side id -> conditions (Reflect, Stealth Rock...)
  boosts: Record<string, Record<string, number>>; // "p1:3" -> { atk: 2 }
  vols: Record<string, string[]>; // "p1:3" -> ['confusion']
}
export const emptyField = (): FieldState => ({ weather: null, fields: [], sides: {}, boosts: {}, vols: {} });

const STAT_KO: Record<string, string> = { atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드', accuracy: '명중률', evasion: '회피율' };

/** Detail sheet for one Pokemon on the field: types, ability, stat stages, volatile effects, and the field. */
export function MonStatus({ mon, side, index, mine, field, tera, ability, onClose }: { mon: Mon; side: string; index: number; mine: boolean; field: FieldState; tera: string | null; ability?: string; onClose: () => void }) {
  const key = `${side}:${index}`;
  const boosts = Object.entries(field.boosts[key] ?? {}).filter(([, v]) => v);
  const vols = field.vols[key] ?? [];
  const types = tera ? [tera] : species(mon.species).types;
  const stats = calcStats(mon);
  const mySide = field.sides[side] ?? [];
  return (
    <Modal title={mon.nickname ?? koSpecies(mon.species)} onClose={onClose}>
      <div className="col" style={{ gap: 8, fontSize: 13 }}>
        <div className="row" style={{ justifyContent: 'flex-start' }}>
          <Sprite species={mon.species} size={72} shiny={mon.shiny} />
          <div className="col" style={{ gap: 4 }}>
            <div className="row">{types.map(t => <TypeBadge key={t} type={t} />)}{tera && <span className="chip">테라스탈 {koType(tera)}</span>}</div>
            {mon.passive && (mine || ability) && <span>패시브 <span className="tip-u" data-tip={abilityTip(mon.passive)}>{koAbility(mon.passive)}</span></span>}
            <span>Lv.{mon.level}{ability ? <> · 특성 <span className="tip-u" data-tip={abilityTip(ability)}>{koAbility(ability)}</span></> : ' · 특성 ???'}</span>
            {mine && <span className="muted">도구 {mon.item ? koItem(mon.item) : '없음'}</span>}
          </div>
        </div>
        {mine && <span className="num" style={{ fontSize: 12 }}>공격 {stats.atk} · 방어 {stats.def} · 특공 {stats.spa} · 특방 {stats.spd} · 스피드 {stats.spe}</span>}
        <div className="col" style={{ gap: 2 }}>
          <b>능력 변화</b>
          {boosts.length ? <div className="row">{boosts.map(([k, v]) => <span key={k} className="chip" style={{ color: v > 0 ? '#c0392b' : '#2e6fd8' }}>{STAT_KO[k] ?? k} {v > 0 ? `+${v}` : v}</span>)}</div> : <span className="muted">없음</span>}
        </div>
        <div className="col" style={{ gap: 2 }}>
          <b>걸린 효과</b>
          {vols.length ? <div className="row">{vols.map(v => <span key={v} className="chip">{envName(v)}</span>)}</div> : <span className="muted">없음</span>}
        </div>
        <div className="col" style={{ gap: 2 }}>
          <b>필드</b>
          <span>날씨: {field.weather ? envName(field.weather) : '없음'}{field.fields.length ? ` · ${field.fields.map(envName).join(', ')}` : ''}</span>
          <span>이쪽 진영: {mySide.length ? mySide.map(envName).join(', ') : '없음'}</span>
        </div>
      </div>
    </Modal>
  );
}
