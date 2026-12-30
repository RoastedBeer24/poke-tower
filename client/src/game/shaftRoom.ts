// 깊은 갱도 · 친구와 함께: 2-4 players on the same floors. What stands there is shared (whoever breaks a rock first has it), the lamp, the team and what is found are each player's own, and the 우두머리 is each player's own fight.
// The ladder takes everybody down together: when all are ready, or `WAIT_MS` after the first (an 우두머리's floor waits for all). Pure rules for ui/multi/party.ts.
import { floorOf, FLOORS, isBossFloor, ladderAt, stratumOf } from './shaft';
import type { PartyMsg, PartyState } from '../ui/multi/party';

export interface ShaftRoomState extends PartyState {
  phase: 'lobby' | 'dig'; /** lobby: where to start */ floor: number; match: string; seed: number; /** the trip */ in: string[]; broken: Record<number, string>; wait: string[]; /** everybody goes at this moment (0 = nobody waits) */ until: number;
  ready: string[]; /** the deepest floor and the 우두머리 each has beaten */ deep: Record<string, number>; boss: Record<string, number[]>; look: Record<string, string>;
}
export const SHAFT_PLAYERS = 4, WAIT_MS = 15_000;
export const freshShaft = (me: string, name: string): ShaftRoomState => ({ players: [me], names: { [me]: name }, v: 0, phase: 'lobby', floor: 1, match: '', seed: 0, in: [], broken: {}, wait: [], until: 0, ready: [], deep: {}, boss: {}, look: {} });
/** Lifts all of them have opened. */
export const commonLifts = (s: ShaftRoomState) => { const d = Math.min(FLOORS, ...s.players.map(p => s.deep[p] ?? 0)), l = [1]; for (let f = 5; f <= d; f += 5) l.push(f); return l; };
const passed = (s: ShaftRoomState, p: string) => !isBossFloor(s.floor) || (s.boss[p] ?? []).includes(stratumOf(s.floor));
const down = (s: ShaftRoomState) => { s.floor++; s.broken = {}; s.wait = []; s.until = 0; };
const settle = (s: ShaftRoomState, here: string[]) => { if (s.phase !== 'dig') return; if (!s.in.length) { s.phase = 'lobby'; s.ready = []; s.broken = {}; s.wait = []; s.until = 0; s.floor = commonLifts(s).includes(s.floor) ? s.floor : 1; return; } const on = s.in.filter(p => here.includes(p)); if (s.wait.length && on.length && on.every(p => s.wait.includes(p))) down(s); };
export function shaftStep(st: ShaftRoomState, host: string, from: string, d: PartyMsg, here: string[], now: number, rnd = Math.random): ShaftRoomState | null {
  const s = structuredClone(st), mine = d.m === s.match && s.phase === 'dig' && s.in.includes(from);
  switch (d.t) {
    case 'sh-hello': {
      if (typeof d.name === 'string') s.names[from] = d.name.slice(0, 20); if (typeof d.deep === 'number') s.deep[from] = Math.max(0, Math.min(FLOORS, Math.floor(d.deep))); if (Array.isArray(d.boss)) s.boss[from] = [1, 2, 3, 4].filter(b => (d.boss as unknown[]).includes(b)); if (d.look === 'm' || d.look === 'f') s.look[from] = d.look;
      if (!s.players.includes(from) && s.players.length < SHAFT_PLAYERS) s.players.push(from); if (s.phase === 'lobby' && !commonLifts(s).includes(s.floor)) s.floor = 1; return s;
    }
    case 'sh-floor': if (from !== host || s.phase !== 'lobby' || !commonLifts(s).includes(d.n as number)) return null; s.floor = d.n as number; s.ready = []; return s;
    case 'sh-ready': if (s.phase !== 'lobby' || !s.players.includes(from)) return null; s.ready = s.ready.filter(p => p !== from); if (d.on) s.ready.push(from); return s;
    case 'sh-start': { if (from !== host || s.phase !== 'lobby') return null; s.players = s.players.filter(p => here.includes(p)); if (!s.players.length || !s.players.every(p => s.ready.includes(p)) || !commonLifts(s).includes(s.floor)) return null; s.phase = 'dig'; s.in = [...s.players]; s.match = Math.floor(rnd() * 2 ** 40).toString(36); s.seed = Math.floor(rnd() * 2 ** 32); s.broken = {}; s.wait = []; s.until = 0; return s; }
    case 'sh-break': { const i = d.i as number; if (!mine || d.n !== s.floor || s.broken[i] || !floorOf(s.seed, s.floor).things.some(q => q.i === i)) return null; s.broken[i] = from; return s; }
    case 'sh-down': if (!mine || d.n !== s.floor || s.floor >= FLOORS || s.wait.includes(from) || !passed(s, from) || !ladderAt(floorOf(s.seed, s.floor), Object.keys(s.broken).map(Number))) return null; s.wait.push(from); if (!s.until && !isBossFloor(s.floor)) s.until = now + WAIT_MS; settle(s, here); return s;
    case 'sh-stay': if (!mine || !s.wait.includes(from)) return null; s.wait = s.wait.filter(p => p !== from); if (!s.wait.length) s.until = 0; return s;
    case 'sh-boss': if (typeof d.k !== 'number' || ![1, 2, 3, 4].includes(d.k)) return null; s.boss[from] = [...new Set([...(s.boss[from] ?? []), d.k])]; return s;
    case 'sh-up': if (!mine) return null; s.in = s.in.filter(p => p !== from); s.wait = s.wait.filter(p => p !== from); if (!s.wait.length) s.until = 0; if (typeof d.deep === 'number') s.deep[from] = Math.max(s.deep[from] ?? 0, Math.min(FLOORS, Math.floor(d.deep))); settle(s, here); return s;
    case 'sh-gone': if (from !== host || typeof d.who !== 'string') return null; if (s.phase === 'lobby') { s.players = s.players.filter(p => p !== d.who); s.ready = s.ready.filter(p => p !== d.who); } else settle(s, here); return s;
    case 'sh-bye': if (!s.players.includes(from)) return null; s.players = s.players.filter(p => p !== from); s.in = s.in.filter(p => p !== from); s.ready = s.ready.filter(p => p !== from); s.wait = s.wait.filter(p => p !== from); if (!s.wait.length) s.until = 0; settle(s, here); return s;
    default: return null;
  }
}
export function shaftTick(st: ShaftRoomState, here: string[], now: number): ShaftRoomState | null {
  if (st.phase !== 'dig') return null; const s = structuredClone(st); if (s.until && now >= s.until) { down(s); return s; }
  // everybody still down here has lost the line for good: the trip is over (their own saves go on alone)
  if (s.in.length && !s.in.some(p => here.includes(p))) { s.in = []; settle(s, here); return s; } return null;
}
export const validShaft = (x: unknown): x is ShaftRoomState => { const s = x as ShaftRoomState; return !!s && Array.isArray(s.players) && Array.isArray(s.in) && Array.isArray(s.wait) && Array.isArray(s.ready) && !!s.names && !!s.broken && !!s.deep && !!s.boss && !!s.look && typeof s.seed === 'number' && typeof s.match === 'string' && Number.isInteger(s.floor) && s.floor >= 1 && s.floor <= FLOORS && (s.phase === 'lobby' || s.phase === 'dig') && typeof s.until === 'number'; };
