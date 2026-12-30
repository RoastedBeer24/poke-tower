// 깊은 갱도 · 친구와 함께: the room (rules game/shaftRoom.ts, the room itself party.ts). Where everybody walks goes straight between the players ('sh-at').
import { makeParty } from './party';
import { freshShaft, shaftStep, shaftTick, validShaft, type ShaftRoomState } from '../../game/shaftRoom';
import { shaftOf } from '../../game/shaft';
import { currentSlot } from '../store';
import { heroOf } from '../avatars';

export interface At { n: number; x: number; y: number; dir: 'down' | 'up' | 'left' | 'right' }
export const walkers = new Map<string, At>();
const subs = new Set<() => void>();
export const onWalk = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const hello = () => { const m = currentSlot().meta, s = shaftOf(m); return { deep: s.deep ?? 0, boss: s.boss ?? [], look: heroOf(m) }; };
export const shaftRoom = makeParty<ShaftRoomState>({
  kind: 'shaft', tag: 'sh', fresh: freshShaft, step: shaftStep, tick: shaftTick, valid: validShaft, hello,
  onState(st, was) { if (st.match !== was?.match || st.floor !== was?.floor) { walkers.clear(); subs.forEach(f => f()); } },
  onMsg(from, d, st) { if (d.t !== 'sh-at' || d.m !== st.match) return; const n = d.n as number, x = d.x as number, y = d.y as number; if (![n, x, y].every(Number.isInteger) || x < 0 || y < 0 || x > 60 || y > 60 || !['down', 'up', 'left', 'right'].includes(d.dir as string)) return; walkers.set(from, { n, x, y, dir: d.dir as At['dir'] }); subs.forEach(f => f()); },
});
