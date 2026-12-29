// 서리꾼 (docs/home-remake.md): a lone wild Pokemon may sneak into the fields on any night; now and then a whole pack comes (known since that morning). Whoever patrols sees to both; a pack may also be driven off by hand (raidBattle.ts, the
// tower defense's battle) on the day before it comes at three at night. Losing costs a few ripe crops, winning brings wood and stone.
import { CROPS, type CropId, type GoodId } from '../home';
import { openZones } from './build';
import { cellsOf, clockOf, dhash, gainXp, log, rnd, type Env } from './engine';
import type { FarmSave } from './types';

/** Final forms that raid fields. */
export const THIEVES = ['raticate', 'linoone', 'greedent', 'fearow', 'quagsire', 'thievul', 'liepard', 'sableye'];
/** Abilities that watch or protect: nothing dares come near a farm where one of them works. */
export const WATCHERS: Record<string, string> = { intimidate: '위협', keeneye: '날카로운눈', frisk: '통찰', pressure: '프레셔', flowerveil: '플라워베일', leafguard: '리프가드', friendguard: '프렌드가드' };
export const RAID_AT = 3, RAID_LEVEL = 6;
/** Does a pack come in the night after day `d`? The same for everybody, never two nights running. */
const raw = (d: number) => dhash(d, 11) < 0.17;
export const raidOn = (d: number) => raw(d) && !raw(d - 1);
/** How big it is (1-3), by how large the farm has grown. */
export const raidSize = (f: Pick<FarmSave, 'zones'>) => (f.zones >= 6 ? 3 : f.zones >= 3 ? 2 : 1);
export const raidNeed = (f: Pick<FarmSave, 'zones'>) => 1.5 + raidSize(f);
const watcher = (f: FarmSave, env: Env) => f.crew.find(w => WATCHERS[env.who.get(w.u)?.ab ?? '']);
/** Take up to `n` ripe crops; how many went. */
function steal(f: FarmSave, n: number): { n: number; g?: CropId } {
  const ripe: [ReturnType<typeof cellsOf>, number][] = []; for (const z of openZones(f)) if (z !== 'green' && z !== 'mush') cellsOf(f, z).forEach((c, i, l) => { if (c.s === 4 && c.c) ripe.push([l, i]); });
  let k = 0, g: CropId | undefined; while (k < n && ripe.length) { const [l, i] = ripe.splice(Math.floor(rnd(f) * ripe.length), 1)[0]!, c = l[i]!; g = c.c; l[i] = CROPS[c.c!].regrow ? { ...c, s: 3, st: 2, r: 1 } : { s: 0 }; k++; } return { n: k, g };
}
export const LOOT = (size: number) => ({ wood: 8 * size, stone: 6 * size });
/** The pack is dealt with, by hand or by the patrol. */
export function raidOver(f: FarmSave, d: number, won: boolean, t: number, how: 'hand' | 'watch') {
  const size = raidSize(f); f.raid = { d, won };
  if (won) { const l = LOOT(size), k = how === 'hand' ? 1.5 : 1; f.wood += Math.round(l.wood * k); f.stone += Math.round(l.stone * k); gainXp(f, 30 * size * k, t); log(f, t, 'event', 'raid', how, Math.round(l.wood * k)); return; }
  const got = steal(f, 2 + 2 * size); log(f, t, 'event', 'raidlost', undefined, got.n);
}
/** Called every hour of the farm: the pack at three, a lone one at four. */
export function nightly(f: FarmSave, t: number, env: Env, dayOf: (t: number) => number) {
  const h = clockOf(t), d = dayOf(t) - 1; if (!f.crew.length) return;
  if (h === RAID_AT && raidOn(d) && f.zones >= 1 && env.level >= RAID_LEVEL && f.raid?.d !== d) { const w = watcher(f, env) ? 1.5 : 0; raidOver(f, d, rnd(f) < Math.min(0.95, (f.guard + w + 0.5 * (env.sk.guard ?? 0)) / raidNeed(f)), t, 'watch'); return; }
  if (h !== RAID_AT + 1 || (f.raid?.d === d)) return;
  if (rnd(f) >= Math.max(0.05, 0.3 - 0.05 * (env.sk.guard ?? 0))) return; const sp = THIEVES[Math.floor(rnd(f) * THIEVES.length)]!, w = watcher(f, env), a = w && WATCHERS[env.who.get(w.u)!.ab];
  if (a) { log(f, t, 'thief', sp, `${a} 특성의 일꾼`); return; } if (env.scare) { log(f, t, 'thief', sp, '허수아비'); return; } if (f.guard > 0.5) { log(f, t, 'thief', sp, '순찰하던 일꾼'); return; }
  const got = steal(f, 1); if (got.n) log(f, t, 'thief', sp, got.g as GoodId, 1);
}
