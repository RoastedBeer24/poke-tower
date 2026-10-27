import type { Mon } from '../../game/types';
import { species, koSpecies, koType, koAbility, abilityTip, koItem } from '../../game/dex';
import { envName } from '../../game/battle/text';
import { calcStats } from '../../game/mon';
import { TypeBadge, Modal } from './bits';
import { Sprite } from './Sprite';
import { MoveInfo } from './MoveInfo';
import { matchups } from './MonSheet';

/** What the battle screen remembers about the field (built from log events). */
export interface FieldState {
  weather: string | null;
  fields: string[];
  sides: Record<string, string[]>; // side id -> conditions (Reflect, Stealth Rock...)
  boosts: Record<string, Record<string, number>>; // "p1:3" -> { atk: 2 }
  vols: Record<string, string[]>; // "p1:3" -> ['confusion']
  turn: number;
  since: Record<string, number>; // "weather" / field name / "p1:Reflect" -> turn it started
}
export const emptyField = (): FieldState => ({ weather: null, fields: [], sides: {}, boosts: {}, vols: {}, turn: 0, since: {} });

/** Usual length of timed field effects (items like Damp Rock or augments can change it). */
const DURATION: Record<string, number> = {
  weather: 5, 'Electric Terrain': 5, 'Grassy Terrain': 5, 'Misty Terrain': 5, 'Psychic Terrain': 5, 'Trick Room': 5, Gravity: 5, 'Wonder Room': 5, 'Magic Room': 5,
  Reflect: 5, 'Light Screen': 5, 'Aurora Veil': 5, Tailwind: 4, Safeguard: 5, Mist: 5, 'Lucky Chant': 5,
};

/** Small chips over the arena: weather, fields and side effects with turns left. */
export function FieldChips({ field, me, lastingWeather }: { field: FieldState; me: string; lastingWeather?: boolean }) {
  const chip = (key: string, label: string, dur?: number, cls = '') => {
    const start = field.since[key];
    const left = dur && start !== undefined ? dur - (field.turn - start) : undefined;
    return <span key={key} className={'fchip ' + cls}>{label}{left !== undefined && left > 0 ? ` ${left}턴` : ''}</span>;
  };
  const out: React.ReactNode[] = [];
  // A weather the battle opened with that lasts for good (field weather) has no count; one set later is timed.
  if (field.weather) out.push(chip('weather', envName(field.weather), lastingWeather && !field.since.weather ? undefined : DURATION.weather));
  for (const f of field.fields) out.push(chip(f, envName(f), DURATION[f]));
  for (const [sd, list] of Object.entries(field.sides)) for (const c of list) out.push(chip(`${sd}:${c}`, `${sd === me ? '자신' : '상대'} ${envName(c)}`, DURATION[c], sd === me ? 'mine' : 'theirs'));
  if (!out.length) return null;
  return <div className="field-chips">{out}</div>;
}

const STAT_SHORT: Record<string, string> = { atk: '공', def: '방', spa: '특공', spd: '특방', spe: '스핏', accuracy: '명중', evasion: '회피' };
/** Stat stages as small badges ("공+2"). */
export function BoostBadges({ boosts }: { boosts?: Record<string, number> }) {
  const list = Object.entries(boosts ?? {}).filter(([, v]) => v);
  if (!list.length) return null;
  return <div className="boosts">{list.map(([k, v]) => <span key={k} className={v > 0 ? 'up' : 'down'}>{STAT_SHORT[k] ?? k}{v > 0 ? '+' : ''}{v}</span>)}</div>;
}

const STAT_KO: Record<string, string> = { atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드', accuracy: '명중률', evasion: '회피율' };

/** Detail sheet for one Pokemon on the field: types, ability, stat stages, volatile effects, and the field. */
export function MonStatus({ mon, side, index, mine, field, tera, ability, seen, onClose }: { mon: Mon; side: string; index: number; mine: boolean; field: FieldState; tera: string | null; ability?: string; seen?: { moves: string[]; item?: string; gone?: boolean }; onClose: () => void }) {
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
            <span>Lv.{mon.level}{ability ? <> · 특성 <span className="tip-u" data-tip={abilityTip(ability)}>{koAbility(ability)}</span></> : <> · 특성 후보 {[...new Set(Object.values(species(mon.species).abilities ?? {}) as string[])].map((a, i) => <span key={a}>{i ? ' / ' : ''}<span className="tip-u" data-tip={abilityTip(a)}>{koAbility(a)}</span></span>)}</>}</span>
            {mine ? <span className="muted">도구 {mon.item ? koItem(mon.item) : '없음'}</span>
              : <span className="muted">도구 {seen?.item ? `${koItem(seen.item)}${seen.gone ? ' (사라짐)' : ''}` : '???'}</span>}
          </div>
        </div>
        {mine && <span className="num" style={{ fontSize: 12 }}>공격 {stats.atk} · 방어 {stats.def} · 특공 {stats.spa} · 특방 {stats.spd} · 스피드 {stats.spe}</span>}
        {!mine && (() => {
          const mu = matchups(types);
          const row = (label: string, ts: string[]) => !!ts.length && <div className="row" style={{ gap: 4, justifyContent: 'flex-start' }}><span className="muted" style={{ minWidth: 40 }}>{label}</span>{ts.map(t => <TypeBadge key={t} type={t} />)}</div>;
          return <div className="col" style={{ gap: 3 }}><b>타입 상성 (받는 피해)</b>{row('×4', mu['4'])}{row('×2', mu['2'])}{row('×½', [...mu['0.5'], ...mu['0.25']])}{row('×0', mu['0'])}</div>;
        })()}
        {!mine && (
          <div className="col" style={{ gap: 3 }}>
            <b>확인된 기술 {seen?.moves.length ?? 0}/4</b>
            {seen?.moves.length ? seen.moves.map(id => <MoveInfo key={id} id={id} />) : <span className="muted">아직 쓴 기술이 없다.</span>}
          </div>
        )}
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
