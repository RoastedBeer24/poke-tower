// 타워 디펜스: who comes in a 작전. Groups of foes every few seconds, more and stronger as the battle and the run go on; who they are is the field's own (its `theme`).
// A 우두머리 walks in a third of the way through with its own kind round it. Everything is drawn from the node's seed: the same node is the same battle.
import { FOES, type Wave } from '../front';
import type { TdMap } from './maps';

const POOL: Record<string, [string[], string[]]> = {
  meadow: [['rattata', 'raticate', 'pidgey', 'pidgeotto', 'spearow', 'mankey', 'ekans', 'paras', 'petilil'], ['tauros', 'pidgeot', 'primeape', 'lilligant']],
  forest: [['paras', 'foongus', 'zubat', 'spearow', 'murkrow', 'ekans', 'shuppet', 'petilil'], ['golbat', 'honchkrow', 'banette', 'nidoking', 'lilligant']],
  brook: [['krabby', 'tentacool', 'wingull', 'rattata', 'pidgey', 'munna', 'ekans'], ['kingler', 'pelipper', 'tentacruel', 'tauros']],
  cave: [['zubat', 'geodude', 'diglett', 'aron', 'sandshrew', 'bronzor', 'voltorb', 'klink'], ['golem', 'lairon', 'dugtrio', 'golbat', 'electrode', 'klang']],
  desert: [['sandshrew', 'trapinch', 'cacnea', 'baltoy', 'numel', 'diglett', 'scraggy', 'yamask'], ['cacturne', 'claydol', 'camerupt', 'dugtrio', 'cofagrigus']],
  shore: [['krabby', 'tentacool', 'wingull', 'murkrow', 'elekid', 'voltorb'], ['kingler', 'pelipper', 'tentacruel', 'electrode']],
  volcano: [['slugma', 'numel', 'houndour', 'koffing', 'geodude', 'mankey'], ['magcargo', 'camerupt', 'golem', 'primeape', 'aggron']],
  snow: [['vanillite', 'cubchoo', 'murkrow', 'zubat', 'aron', 'bronzor'], ['vanillish', 'beartic', 'honchkrow', 'lairon', 'aggron']],
  ruins: [['yamask', 'baltoy', 'bronzor', 'shuppet', 'klink', 'elekid', 'munna', 'voltorb'], ['cofagrigus', 'claydol', 'banette', 'klang', 'electrode']],
};
/** The kind an 우두머리 brings along (a field theme's). */
const WITH: Record<string, string> = { entei: 'volcano', raikou: 'ruins', suicune: 'snow', groudon: 'desert', kyogre: 'shore', rayquaza: 'forest', mewtwo: 'ruins' };
const FLIERS = ['pidgey', 'spearow', 'zubat', 'murkrow', 'wingull'], FLIERS2 = ['pidgeot', 'golbat', 'honchkrow', 'pelipper'];
export const BONUS_FOE = 'sableye';
const rng = (seed: number) => () => { let t = (seed = (seed + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export interface WaveAsk { seed: number; /** 1-4 */ floor: number; /** how far along the floor (0-4): later battles are thicker */ col?: number; kind: 'battle' | 'elite' | 'boss'; map: TdMap; boss?: string; /** +x of the foes */ more?: number; /** fliers mixed in */ fly?: boolean; /** a 난입 포켓몬 runs through at the end */ bonus?: boolean; /** lives each foe let through costs besides its own */ leak?: number; bossHp?: number }
/** How much comes a second (a plain foe = 1, an elite = 3.2), by floor; and how much tougher each foe is. */
export const FLOOR = [{ rate: 0, hp: 1, atk: 1 }, { rate: 0.27, hp: 1, atk: 0.88 }, { rate: 0.38, hp: 1.2, atk: 0.95 }, { rate: 0.52, hp: 1.42, atk: 1.02 }, { rate: 0.62, hp: 1.65, atk: 1.09 }];
/** An 우두머리 hits this much of what its floor's foes do: its 기술 fall on those who stand far off too. */
export const BOSS_ATK = 0.8;
export const LENGTH = { battle: 66, elite: 74, boss: 84 };
export function wavesOf(a: WaveAsk): Wave[] {
  const R = rng(a.seed), F = FLOOR[a.floor]!, theme = a.kind === 'boss' && a.boss ? WITH[a.boss]! : a.map.theme, [plain, elite] = POOL[theme] ?? POOL.meadow!, routes = a.map.routes.length, out: Wave[] = [];
  const T = LENGTH[a.kind] + (a.floor - 1) * 6, rate = F.rate * (0.8 + 0.08 * (a.col ?? 2)) * (a.kind === 'elite' ? 1.28 : a.kind === 'boss' ? 0.8 : 1) * (1 + (a.more ?? 0)), air = a.fly || a.floor > 1 || (a.col ?? 2) > 0, x = { hp: F.hp, atk: F.atk, ...(a.leak ? { leak: 1 + a.leak } : {}) };
  const pick = <V,>(l: V[]) => l[Math.floor(R() * l.length)]!; let bank = 0, t = 3, last = '';
  while (t < T) {
    const gap = 6 + R() * 3.5, u = t / T; bank += rate * gap * (0.62 + 0.86 * u); // a battle starts thin and ends thick
    const eliteOk = (a.kind !== 'battle' || a.floor >= 2) && u > 0.25, route = Math.floor(R() * routes);
    if (eliteOk && bank >= 3.2 && R() < (a.kind === 'battle' ? 0.3 : 0.5)) { let sp = pick(a.fly && R() < 0.4 ? FLIERS2 : elite); if (!air && FOES[sp]!.fly) sp = elite.find(q => !FOES[q]!.fly) ?? sp; out.push({ t, sp, n: 1, gap: 1, route, x: FOES[sp]!.fly ? { ...x, hp: x.hp * 0.7 } : x }); bank -= 3.2; }
    let sp = pick(a.fly && R() < 0.45 ? FLIERS : plain); if (sp === last || (!a.fly && FOES[sp]!.fly && R() < (a.floor === 1 ? 0.7 : 0.5))) sp = pick(plain); if (!air && FOES[sp]!.fly) sp = plain.find(q => !FOES[q]!.fly) ?? sp; last = sp; const swarm = FOES[sp]!.k.swarm ? 1.6 : 1, wing = FOES[sp]!.fly, n = Math.max(1, Math.min(wing ? 3 : 7, Math.floor(bank * swarm)));
    if (bank >= 1) { out.push({ t: t + 0.6, sp, n, gap: 0.9 + R() * 0.5, route: R() < 0.7 ? route : Math.floor(R() * routes), x: swarm > 1 ? { ...x, hp: x.hp * 0.7 } : wing ? { ...x, hp: x.hp * 0.5 } : x }); bank -= n / swarm; } // what flies is frail: nobody can stand in its way
    t += gap;
  }
  if (a.kind === 'boss' && a.boss) out.push({ t: Math.round(T * 0.36), sp: a.boss, n: 1, gap: 1, route: 0, x: { hp: F.hp * (a.bossHp ?? 1), atk: F.atk * BOSS_ATK, ...(a.leak ? { leak: 3 + a.leak } : {}) } });
  if (a.bonus) out.push({ t: T * 0.7, sp: BONUS_FOE, n: 1, gap: 1, route: Math.floor(R() * routes), x: { hp: 0.6 * F.hp, spd: 1.5, bonus: true } });
  return out.sort((p, q) => p.t - q.t);
}
