// Who dances on the stage of 포켓몬 리듬 스테이지 (no effect on the game).
import { storageOf } from '../storage';
import type { Meta } from '../types';
import { TEAM } from './rhythmRecords';
export interface Dancing { key: string; sp: string; shiny?: boolean }
/** The chosen ones still in the box, filled up with the first of it (피카츄 for an empty box). */
export function teamOf(meta: Meta): Dancing[] {
  const box = storageOf(meta).mons, l = (meta.rhythm?.team ?? []).map(u => box.find(m => m.uid === u)).filter(m => m !== undefined); for (const m of box) if (l.length < TEAM && !l.includes(m)) l.push(m);
  const out = l.slice(0, TEAM).map(m => ({ key: m.uid, sp: m.species, ...(m.shiny ? { shiny: true } : {}) })); return out.length ? out : [{ key: 'p', sp: 'pikachu' }];
}
