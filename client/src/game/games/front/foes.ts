// 전선: the foes. Each walks its route as that Pokemon would: birds fly over whoever blocks, 디그다 goes under the ground, 어둠대신 slips through its first blocker, 켄타로스 charges,
// 찌리리공 blows up, 치릴리 mends those round it. Numbers come from the Pokemon's own base stats; `K` names what it does besides (engine.ts reads them by name).
import { species } from '../../dex';
import type { K } from './subs';
import type { Ail } from './skills';

export interface FoeDef {
  sp: string; hp: number; atk: number; def: number; res: number; /** cells a second */ spd: number; int: number; /** 0-7: how hard it is to push */ w: number; dmg: 'phys' | 'spec'; type: string; /** cells it shoots over (0 = only whoever blocks it) */ range: number;
  fly: boolean; /** lives it costs when it gets through */ leak: number; /** 저지 it takes up */ bw: number; /** 1 ordinary, 2 elite, 3 우두머리 */ tier: 1 | 2 | 3; ail?: [Ail, number]; k: K; ko?: string;
}
const WEIGHT = [10, 30, 70, 150, 300, 500, 900];
function foe(sp: string, tier: 1 | 2 | 3, k: K = {}, o: Partial<FoeDef> = {}): FoeDef {
  const s = species(sp), b = s.baseStats, g = tier === 1 ? 1 : tier === 2 ? 2.4 : 11, spec = b.spa > b.atk + 10, w = Math.min(7, WEIGHT.findIndex(x => s.weightkg < x) < 0 ? 7 : WEIGHT.findIndex(x => s.weightkg < x)) + (tier === 3 ? 1 : 0);
  return { sp: s.id, hp: Math.round((650 + b.hp * 13) * g), atk: Math.round((110 + Math.max(b.atk, b.spa) * 2.1) * (tier === 3 ? 1.5 : tier === 2 ? 1.2 : 1)), def: Math.round(Math.max(0, b.def * 2.4 - 50) * (tier > 1 ? 1.15 : 1)), res: Math.round(Math.max(0, Math.min(60, (b.spd - 45) * 0.4))),
    spd: Math.round((0.36 + b.spe / 300) * (tier === 3 ? 0.62 : tier === 2 ? 0.85 : 1) * 100) / 100, int: Math.round(Math.max(1.3, Math.min(2.6, 2.5 - b.spe / 160)) * 10) / 10, w: Math.min(7, w), dmg: spec ? 'spec' : 'phys', type: s.types[0]!, range: k.range ?? (spec ? 2.2 : 0), fly: !!k.fly, leak: tier === 3 ? 3 : 1, bw: tier === 3 ? 2 : 1, tier, k, ...o };
}
/** Every foe there is. A new one = a row (and its sprite: tools/front.py reads this list through tools/frontspecies.ts). */
export const FOE_LIST: FoeDef[] = [
  // ordinary
  foe('rattata', 1, { swarm: 1 }), foe('raticate', 1), foe('pidgey', 1, { fly: 1 }), foe('pidgeotto', 1, { fly: 1 }), foe('zubat', 1, { fly: 1 }, { ail: ['psn', 120] }), foe('wingull', 1, { fly: 1, range: 2 }), foe('geodude', 1), foe('sandshrew', 1), foe('diglett', 1, { burrow: 1 }),
  foe('shuppet', 1, { phase: 1 }, { range: 0 }), foe('voltorb', 1, { boom: 1 }, { range: 0 }), foe('scraggy', 1), foe('aron', 1), foe('mankey', 1, { enrage: 1 }), foe('houndour', 1, {}, { range: 0, ail: ['brn', 110] }), foe('slugma', 1, {}, { range: 0, ail: ['brn', 150] }), foe('koffing', 1, { fly: 1, range: 1.8 }, { ail: ['psn', 160] }),
  foe('klink', 1, { range: 2.4 }, { ail: ['par', 120] }), foe('cacnea', 1, { range: 2.6 }), foe('krabby', 1), foe('vanillite', 1, {}, { range: 0, ail: ['frz', 130] }), foe('cubchoo', 1), foe('murkrow', 1, { fly: 1 }), foe('elekid', 1, {}, { ail: ['par', 110] }), foe('foongus', 1, {}, { range: 0, ail: ['psn', 110] }),
  foe('spearow', 1, { fly: 1 }), foe('ekans', 1, {}, { ail: ['psn', 130] }), foe('paras', 1, {}, { ail: ['par', 90] }), foe('baltoy', 1, { range: 2.4 }), foe('bronzor', 1, { fly: 1 }), foe('yamask', 1, { phase: 1 }, { range: 0 }), foe('numel', 1, {}, { range: 0 }), foe('trapinch', 1), foe('tentacool', 1, { range: 2 }, { ail: ['psn', 120] }),
  foe('petilil', 1, { mend: 1 }, { range: 0 }), foe('munna', 1, { mend: 1 }, { range: 0 }),
  // elite
  foe('tauros', 2, { charge: 1 }), foe('lairon', 2), foe('golem', 2), foe('primeape', 2, { enrage: 1 }), foe('nidoking', 2, { rally: 1 }, { ail: ['psn', 160] }), foe('pidgeot', 2, { fly: 1 }), foe('golbat', 2, { fly: 1 }, { ail: ['psn', 160] }), foe('electrode', 2, { boom: 1 }, { range: 0 }), foe('dugtrio', 2, { burrow: 1 }),
  foe('banette', 2, { phase: 1 }, { range: 0 }), foe('magcargo', 2, { range: 2.4 }, { ail: ['brn', 170] }), foe('beartic', 2, {}, { ail: ['frz', 150] }), foe('cacturne', 2, { range: 2.8 }), foe('kingler', 2), foe('claydol', 2, { range: 2.6 }), foe('camerupt', 2, { range: 2.2 }, { ail: ['brn', 170] }), foe('vanillish', 2, { range: 2.4 }, { ail: ['frz', 170] }),
  foe('klang', 2, { range: 2.6 }, { ail: ['par', 160] }), foe('pelipper', 2, { fly: 1, range: 2.4 }), foe('aggron', 2), foe('honchkrow', 2, { fly: 1, rally: 1 }), foe('cofagrigus', 2, { phase: 1 }, { range: 2.2 }), foe('tentacruel', 2, { range: 2.4 }, { ail: ['psn', 170] }), foe('lilligant', 2, { mend: 1 }, { range: 0 }),
  // a passer-by: it only runs (a wave's `bonus`)
  foe('sableye', 2, {}, { range: 0 }),
  // 우두머리
  foe('entei', 3, { quake: 9, roar: 1 }, { range: 0, ail: ['brn', 220] }), foe('raikou', 3, { beam: 7, roar: 1 }, { range: 2.6, ail: ['par', 200] }), foe('suicune', 3, { beam: 8, mendSelf: 1 }, { range: 2.6, ail: ['frz', 200] }),
  foe('groudon', 3, { quake: 7, roar: 1, big: 1 }, { range: 0 }), foe('kyogre', 3, { beam: 6, call: 14, big: 1 }, { range: 3 }), foe('mewtwo', 3, { beam: 5, quake: 11, big: 1 }, { range: 3 }), foe('rayquaza', 3, { beam: 5, quake: 9, roar: 1, big: 1 }, { range: 3.2 }),
];
export const FOES: Record<string, FoeDef> = Object.fromEntries(FOE_LIST.map(f => [f.sp, f]));
