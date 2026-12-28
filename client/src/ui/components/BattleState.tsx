import type { Mon } from '../../game/types';
import { Dex, toID } from '@pkmn/sim';
import { koMoveDesc, koAbilityDesc } from '../../game/dex';
import { envName } from '../../game/battle/text';
import { MonSheet } from './MonSheet';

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

/** The move (or ability) behind a weather / field / side effect, for its description. */
const SOURCE: Record<string, string> = {
  SunnyDay: 'sunnyday', RainDance: 'raindance', Sandstorm: 'sandstorm', Snow: 'snowscape', Snowscape: 'snowscape', Hail: 'hail',
};
const ABILITY_WEATHER: Record<string, string> = { DesolateLand: 'desolateland', PrimordialSea: 'primordialsea', DeltaStream: 'deltastream' };
/** Icon files in public/fieldfx (tools/fieldicons.py: Masters EX weather / side icons, Showdown textures and hazards). */
const WEATHER_ICON: Record<string, string> = {
  SunnyDay: 'sun', DesolateLand: 'sun', RainDance: 'rain', PrimordialSea: 'rain', Sandstorm: 'sand', Hail: 'hail', Snow: 'hail', Snowscape: 'hail', DeltaStream: 'wind',
};
const FIELD_ICON = new Set(['electricterrain', 'grassyterrain', 'mistyterrain', 'psychicterrain', 'trickroom', 'gravity', 'magicroom', 'wonderroom']);
const SIDE_ICON = new Set(['reflect', 'lightscreen', 'auroraveil', 'tailwind', 'safeguard', 'mist', 'luckychant', 'stealthrock', 'spikes', 'toxicspikes', 'stickyweb', 'gmaxsteelsurge']);
const FX = import.meta.env.BASE_URL + 'fieldfx/';
const iconOf = (effect: string, who?: 'mine' | 'theirs') => {
  if (WEATHER_ICON[effect]) return FX + WEATHER_ICON[effect] + '.png';
  const id = toID(effect);
  const s = who === 'theirs' ? '_R' : '_L'; // ally blue / foe tan, like Masters EX
  if (!who) return FX + (FIELD_ICON.has(id) ? id : 'other' + s) + '.png';
  return FX + (SIDE_ICON.has(id) ? id : 'other') + s + '.png';
};

/** Small round icons over the arena (weather, fields, side effects; turns left as a number). Hover or hold one for its name
 *  and what it does: a row of labelled chips covered the Pokemon once a few effects piled up. */
export function FieldChips({ field, me, lastingWeather }: { field: FieldState; me: string; lastingWeather?: boolean }) {
  const chip = (key: string, effect: string, dur?: number, who?: 'mine' | 'theirs') => {
    const start = field.since[key];
    const left = dur && start !== undefined ? dur - (field.turn - start) : undefined;
    const name = envName(effect);
    const ab = ABILITY_WEATHER[effect];
    const mv = Dex.moves.get(SOURCE[effect] ?? effect);
    const desc = ab ? koAbilityDesc(ab) : mv.exists ? koMoveDesc(mv.id) : '';
    const tip = `${who ? (who === 'mine' ? '자신 진영: ' : '상대 진영: ') : ''}${name}${left !== undefined && left > 0 ? ` (${left}턴 남음)` : ''}${desc ? '\n' + desc : ''}`;
    return (
      <span key={key} className="fchip" data-tip={tip} aria-label={tip}>
        <img src={iconOf(effect, who)} alt="" draggable={false} />
        {left !== undefined && left > 0 && <b>{left}</b>}
      </span>
    );
  };
  const field1: React.ReactNode[] = [];
  // A weather the battle opened with that lasts for good (field weather) has no count; one set later is timed.
  if (field.weather) field1.push(chip('weather', field.weather, lastingWeather && !field.since.weather ? undefined : DURATION.weather));
  for (const f of field.fields) field1.push(chip(f, f, DURATION[f]));
  const side = (sd: string) => (field.sides[sd] ?? []).map(c => chip(`${sd}:${c}`, c, DURATION[c], sd === me ? 'mine' : 'theirs'));
  const foe = Object.keys(field.sides).filter(sd => sd !== me).flatMap(side);
  const mine = side(me);
  if (!field1.length && !foe.length && !mine.length) return null;
  return (
    <>
      {(field1.length > 0 || foe.length > 0) && <div className="field-chips">{field1}{field1.length > 0 && foe.length > 0 && <i className="fsep" />}{foe}</div>}
      {mine.length > 0 && <div className="field-chips mine">{mine}</div>}
    </>
  );
}

const STAT_SHORT: Record<string, string> = { atk: '공', def: '방', spa: '특공', spd: '특방', spe: '스핏', accuracy: '명중', evasion: '회피' };
/** Stat stages as small badges ("공+2"). */
export function BoostBadges({ boosts }: { boosts?: Record<string, number> }) {
  const list = Object.entries(boosts ?? {}).filter(([, v]) => v);
  if (!list.length) return null;
  return <div className="boosts">{list.map(([k, v]) => <span key={k} className={v > 0 ? 'up' : 'down'}>{STAT_SHORT[k] ?? k}{v > 0 ? '+' : ''}{v}</span>)}</div>;
}

const STAT_KO: Record<string, string> = { atk: '공격', def: '방어', spa: '특수공격', spd: '특수방어', spe: '스피드', accuracy: '명중률', evasion: '회피율' };

/** Detail sheet for one Pokemon on the field: the same sheet as outside battle (MonSheet; a foe's shows only what has
 *  shown itself), plus stat stages, effects on it and the field. */
export function MonStatus({ mon, side, index, mine, field, tera, forme, types, ability, seen, hp, randomAbility, noTera, onClose }: { noTera?: boolean;  mon: Mon; side: string; index: number; mine: boolean; field: FieldState; tera: string | null; forme?: string; types?: string[]; ability?: string; seen?: { moves: string[]; item?: string; gone?: boolean }; hp?: [number, number]; randomAbility?: boolean; onClose: () => void }) {
  const key = `${side}:${index}`;
  const boosts = Object.entries(field.boosts[key] ?? {}).filter(([, v]) => v);
  const vols = field.vols[key] ?? [];
  const mySide = field.sides[side] ?? [];
  const extra = (
    <div className="col" style={{ gap: 6, fontSize: 13 }}>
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
        <span>{mine ? '자신의 진영' : '상대 진영'}: {mySide.length ? mySide.map(envName).join(', ') : '없음'}</span>
      </div>
    </div>
  );
  return (
    // Your own: the ability it has now (Skill Swap, Trace, a Mega's...).
    <MonSheet mon={mine && ability && ability !== mon.ability ? { ...mon, ability } : mon} hp={hp} onClose={onClose} types={tera && tera !== 'Stellar' ? [tera] : types} tera={tera} noTera={noTera} forme={forme} extra={extra}
      foe={mine ? undefined : { ability, item: seen?.item, itemGone: seen?.gone, moves: seen?.moves ?? [], randomAbility }} />
  );
}
