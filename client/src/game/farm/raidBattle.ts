// 서리꾼 무리 막기 by hand: the tower defense's own battle (game/games/front) on a farm road. Whoever of the crew and the box the battle knows comes along; empty places are filled with others that happened by. Lazy: it pulls in the battle.
import type { Meta } from '../types';
import { MONS, MON_LIST, SUBS, type BattleCfg, type Member } from '../games/front';
import { TD_MAPS } from '../games/defense/maps';
import { wavesOf } from '../games/defense/waves';
import { species } from '../dex';
import { dhash } from './engine';
import { farmOf } from './farm';
import { raidSize } from './raid';

const ROADS = ['meadow', 'brook', 'grove'], TEAM = 9;
export interface RaidTeam { team: Member[]; own: number }
/** The team: the workers first, then the box, each kind once; then by turns whatever 포지션 is still missing. */
export function raidTeam(meta: Meta, d: number): RaidTeam {
  const f = farmOf(meta), crew = new Set(f.crew.map(w => w.u)), row = new Map<string, string>(); for (const m of MON_LIST) row.set(m.id, m.id);
  const find = (sp: string): string | undefined => { const s = species(sp); return row.get(s.id) ?? row.get(species(s.baseSpecies).id); };
  const team: Member[] = [], pos = (id: string) => SUBS[MONS[id]!.sub]!.pos, count = new Map<string, number>(), add = (id: string, form?: string) => { if (team.some(m => m.mon === id)) return; const p = pos(id); if ((count.get(p) ?? 0) >= 2) return; count.set(p, (count.get(p) ?? 0) + 1); team.push({ mon: id, e: 1, ...(form ? { form } : {}), auto3: true }); };
  for (const m of [...(meta.storage?.mons ?? [])].sort((a, b) => Number(crew.has(b.uid)) - Number(crew.has(a.uid)) || b.level - a.level)) { if (team.length >= TEAM - 2) break; const id = find(m.species); if (id) add(id, MONS[id]!.id); }
  const own = team.length, need = ['vanguard', 'defender', 'sniper', 'medic', 'guard', 'caster', 'supporter', 'specialist'];
  for (let k = 0; k < 40 && team.length < TEAM; k++) { const p = need.find(q => !count.get(q)) ?? need[k % 8]!, l = MON_LIST.filter(m => pos(m.id) === p && m.rare <= 1 && !team.some(t => t.mon === m.id)); if (l.length) { count.set(p, Math.min(count.get(p) ?? 0, 1)); add(l[Math.floor(dhash(d, 100 + k) * l.length)]!.id); } }
  return { team, own };
}
export function raidCfg(meta: Meta, d: number): BattleCfg {
  const f = farmOf(meta), size = raidSize(f), map = TD_MAPS[ROADS[Math.floor(dhash(d, 21) * ROADS.length)]!]!, seed = Math.floor(dhash(d, 22) * 1e9);
  return { map, seed, team: raidTeam(meta, d).team, waves: wavesOf({ seed, floor: 1, col: size, kind: 'battle', map }), cost0: 20, costRate: 1.15, limit: 6 + size, lives: 5, foe: { hp: 0.8 + 0.4 * size, atk: 0.85 + 0.25 * size } };
}
