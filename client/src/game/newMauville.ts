// 뉴보라 발전소 (owner's pick 4, 2026-12): the old power plant below 지하 발굴장 (tools/pixtown/places/newmauville.mjs). Green and blue
// electric beams shut its corridors; a floor button puts out the beams of its colour and lights the other colour's (Emerald's New
// Mauville). The state is this visit's only: you always come in with the blue beams out. The map's build checks that from every
// cell, whichever colour is out, there is a way back to the stairs.
import PLANT from '../data/newmauville.json';
import { spotAt } from './spots';
import { today } from './tp';
import { Rng } from './rng';
import { noteStat } from './stats';
import { dowseOf, dowseTaken, giveDowseLoot, type DowseLoot } from './townLife';
import type { Meta } from './types';

export const NEWMAUVILLE = 'asdal/newmauville';
export type Beam = 'green' | 'blue';
export const BEAM_KO: Record<Beam, string> = { green: '초록색', blue: '파란색' };
/** x and the crossing's first row; the gate stands on that row and the next. */
export const BEAMS = PLANT.beams as Record<Beam, [number, number][]>;
export const BUTTONS = PLANT.buttons as Record<Beam, [number, number][]>;
/** The colour whose beams are out as you come in. */
export const PLANT_START = PLANT.start as Beam;
export const buttonAt = (x: number, y: number): Beam | null => (['green', 'blue'] as Beam[]).find(c => BUTTONS[c].some(([a, b]) => a === x && b === y)) ?? null;
/** The beams still lit while `off` is out. */
export const litBeams = (off: Beam): { c: Beam; x: number; y: number }[] => (['green', 'blue'] as Beam[]).filter(c => c !== off).flatMap(c => BEAMS[c].map(([x, y]) => ({ c, x, y })));

export interface PlantFind { id: 'core' | 'spare'; x: number; y: number; line: string }
const at = (id: PlantFind['id']) => { const [x, y] = spotAt(NEWMAUVILLE, id); return { x, y }; };
export const PLANT_FINDS: PlantFind[] = [
  { id: 'core', ...at('core'), line: '발전기 앞에 정비하다 만 부품 상자가 놓여 있다.' },
  { id: 'spare', ...at('spare'), line: '부품 창고 구석에 아직 쓸 만한 물건이 남아 있다.' },
];
const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
export const plantFindId = (id: PlantFind['id'], day = today()) => `${day}:plant:${id}`;
export const plantFindTaken = (meta: Meta, id: PlantFind['id'], day = today()) => dowseTaken(meta, plantFindId(id, day));
export function plantLoot(id: PlantFind['id'], day = today()): DowseLoot {
  const rng = new Rng(hash(`plant:${day}:${id}`)), r = rng.next();
  if (id === 'core') {
    if (r < 0.35) return { kind: 'tp', n: rng.int(15, 28) * 100 };
    if (r < 0.65) return { kind: 'ore', key: rng.pick(['bar_silver', 'bar_iron']), n: rng.int(2, 3) };
    if (r < 0.85) return { kind: 'held', key: rng.pick(['thunderstone', 'electirizer', 'magnet', 'upgrade', 'dubiousdisc']) };
    return { kind: 'ore', key: 'gold', n: rng.int(3, 4) };
  }
  if (r < 0.45) return { kind: 'ore', key: rng.pick(['copper', 'iron', 'coal']), n: rng.int(6, 12) };
  if (r < 0.75) return { kind: 'ore', key: rng.pick(['bar_copper', 'bar_iron']), n: rng.int(1, 2) };
  return { kind: 'held', key: rng.pick(['cellbattery', 'metalcoat', 'airballoon', 'electricseed']) };
}
export function takePlantFind(meta: Meta, id: PlantFind['id'], day = today()): (DowseLoot & { lvUp?: number }) | null {
  const d = dowseOf(meta, day), key = plantFindId(id, day);
  if (d.got!.includes(key)) return null;
  const got = giveDowseLoot(meta, d, key, plantLoot(id, day));
  noteStat(meta, 'plantfind');
  return got;
}
