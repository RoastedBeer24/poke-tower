// 전설 보스전 (engine.ts): what a box Pokemon's move does in real time. How long it takes to come out, how it reaches the boss and how long until it can be
// used again all follow from the real move (power, contact, flags, priority...); the damage is the battle's own formula (battle/calc.ts).
import type { Mon } from '../types';
import { Dex } from '../dex';
import { estimateDamage, type CalcOpts, type Side } from '../battle/calc';

/** touch = runs up and strikes, shot = something flies over, beam = a straight ray, burst = goes off round the user (sound, quakes), self = on the user / the trainer. */
export type Way = 'touch' | 'shot' | 'beam' | 'burst' | 'self';
export interface LMove {
  id: string; type: string; way: Way; bp: number;
  wind: number;       // seconds from the order to the blow
  cd: number;         // seconds until it can be ordered again
  hits: number; drain: number;
  heal?: number;      // share of the user's HP
  self?: Partial<Record<'atk' | 'def' | 'spa' | 'spd' | 'spe', number>>;   // the user's stages for BUFF_T seconds
  foe?: Partial<Record<'atk' | 'def' | 'spa' | 'spd' | 'spe', number>>;
  ail?: 'brn' | 'par' | 'psn' | 'slow'; ailChance?: number;
  guard?: number;     // seconds nothing gets through to the user and the trainer
  weather?: string;
  none?: boolean;     // nothing it could do here
}
export const BUFF_T = 25;
const RAY = /beam|cannon|pump|breath|ray|flamethrower|surf$|overheat|blast$|cannonade|thunderbolt|discharge/;
const round = (n: number, d = 0.05) => Math.round(n / d) * d;
const memo = new Map<string, LMove>();

export function lmove(id: string, spe = 100): LMove {
  const key = `${id}:${spe}`, got = memo.get(key);
  if (got) return got;
  const m = Dex.moves.get(id), flags = m.flags as Record<string, number>;
  const quick = Math.max(0.78, Math.min(1.18, 1.18 - spe / 500));   // a fast Pokemon is ready again sooner
  let out: LMove;
  if (m.category === 'Status') {
    const self = (m.target === 'self' || m.target === 'allies' || m.target === 'allySide' ? m.boosts ?? m.self?.boosts : m.self?.boosts) as LMove['self'];
    const foe = m.target !== 'self' && m.target !== 'allies' && m.boosts ? m.boosts as LMove['foe'] : undefined;
    const heal = m.heal ? m.heal[0]! / m.heal[1]! : flags.heal || ['rest', 'wish', 'moonlight', 'synthesis', 'morningsun', 'shoreup', 'strengthsap'].includes(m.id) ? 0.5 : undefined;
    const st = m.status ?? '', ail = st === 'brn' || st === 'par' ? st as 'brn' | 'par' : st === 'psn' || st === 'tox' ? 'psn' as const : st === 'slp' || st === 'frz' || m.volatileStatus === 'confusion' || m.volatileStatus === 'yawn' ? 'slow' as const : undefined;
    const guard = m.stallingMove || flags.protect === undefined && /protect|guard|shield|endure|detect/.test(m.id) ? 1.6 : undefined;
    const weather = m.weather ? Dex.toID(m.weather) : undefined;
    out = { id: m.id, type: m.type, way: foe || ail ? 'shot' : 'self', bp: 0, wind: 0.35, cd: round((heal ? 22 : guard ? 12 : ail ? 16 : 14) * quick, 0.5), hits: 1, drain: 0,
      ...(self ? { self } : {}), ...(foe ? { foe } : {}), ...(heal ? { heal: Math.min(0.5, heal) } : {}), ...(ail ? { ail, ailChance: 1 } : {}), ...(guard ? { guard } : {}), ...(weather ? { weather } : {}),
      ...(!self && !foe && !heal && !ail && !guard && !weather ? { none: true } : {}) };
  } else {
    const mh = Array.isArray(m.multihit) ? 3 : typeof m.multihit === 'number' ? m.multihit : 1;
    const bp = m.basePower || (m.id === 'seismictoss' || m.id === 'nightshade' ? 60 : 70), strength = Math.min(200, bp * mh);
    const acc = m.accuracy === true ? 100 : m.accuracy;
    const way: Way = flags.contact ? 'touch' : flags.sound || ['allAdjacent', 'all'].includes(m.target) && !RAY.test(m.id) ? 'burst' : RAY.test(m.id) || flags.pulse && m.id !== 'aurasphere' ? 'beam' : 'shot';
    const slowUse = flags.charge || flags.recharge || ['focuspunch', 'futuresight', 'doomdesire'].includes(m.id);
    // a move that may miss never misses here: it takes that much longer to line up
    const wind = (0.22 + strength / 520 + (100 - acc) / 110 + (flags.charge ? 0.9 : 0)) * (m.priority > 0 ? 0.4 : 1) * (m.priority < 0 ? 1.6 : 1);
    const cd = (2.2 + strength / 21 + (slowUse ? 4 : 0) + (m.selfdestruct ? 14 : 0)) * (m.priority > 0 ? 0.85 : 1) * quick;
    const sec = m.secondary ?? m.secondaries?.[0], st = sec?.status;
    const ail = st === 'brn' || st === 'par' ? st as 'brn' | 'par' : st === 'psn' || st === 'tox' ? 'psn' as const : st === 'frz' || sec?.volatileStatus === 'confusion' ? 'slow' as const : undefined;
    out = { id: m.id, type: m.type, way, bp: strength, wind: round(wind), cd: round(cd, 0.1), hits: mh, drain: m.drain ? m.drain[0]! / m.drain[1]! : 0,
      ...(m.self?.boosts ? { self: m.self.boosts as LMove['self'] } : {}), ...(sec?.boosts && (sec.chance ?? 0) >= 50 ? { foe: sec.boosts as LMove['foe'] } : {}), ...(ail ? { ail, ailChance: (sec!.chance ?? 100) / 100 } : {}) };
  }
  memo.set(key, out);
  return out;
}
export const WAY_KO: Record<Way, string> = { touch: '달려가 접촉', shot: '날려 보내기', beam: '곧은 광선', burst: '둘레로 퍼짐', self: '자신에게' };

/** One blow's damage as a share of the target's max HP (rolled between the battle's lowest and highest), a crit now and then. */
export function blow(id: string, atk: Side, def: Side, o: CalcOpts, rnd: () => number): { share: number; crit: boolean; eff: number } {
  const e = estimateDamage(id, atk, def, o);
  if (!e || !e.max) return { share: 0, crit: false, eff: 0 };
  const rate = (Dex.moves.get(id).critRatio ?? 1) >= 2 ? 1 / 8 : 1 / 24, crit = Dex.moves.get(id).willCrit === true || rnd() < rate;
  return { share: (e.min + (e.max - e.min) * rnd()) * (crit ? 1.5 : 1), crit, eff: 1 };
}
export const sideOf = (mon: Mon, hpPct: number, boosts: Partial<Record<string, number>>, extra: Partial<Side> = {}): Side => ({ mon, hpPct, boosts, ability: mon.ability, item: mon.item ?? '', ...extra });
