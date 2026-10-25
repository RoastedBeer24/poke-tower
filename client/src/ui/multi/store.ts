import { useSyncExternalStore } from 'react';
import type { Mon, RunOptions } from '../../game/types';
import { DEFAULT_OPTIONS } from '../../game/run';
import type { CoopState } from './coop';
import type { VersusState } from './versus';

export interface Profile {
  name: string;
  avatar: string;
}

export interface RoomState {
  mode: 'coop' | 'versus';
  options: RunOptions;
  roster: Record<string, Profile>;
  phase: 'lobby' | 'starter' | 'playing';
  seed: number;
  starters: Record<string, Mon[] | null>;
}

export interface MultiState {
  code: string | null;
  members: string[];
  host: string | null;
  connected: boolean;
  room: RoomState | null;
  coop: CoopState | null;
  versus: VersusState | null;
  vsInbox: { seq: number; msg: Record<string, unknown> & { t: string } }[];
}

let state: MultiState = { code: null, members: [], host: null, connected: false, room: null, coop: null, versus: null, vsInbox: [] };
const subs = new Set<() => void>();
export const getMulti = () => state;
export function setMulti(p: Partial<MultiState>) {
  state = { ...state, ...p };
  subs.forEach(s => s());
}
export function useMulti<T>(sel: (s: MultiState) => T): T {
  return useSyncExternalStore(
    cb => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => sel(state),
  );
}

export const newRoomState = (mode: 'coop' | 'versus'): RoomState => ({
  mode,
  options: structuredClone(DEFAULT_OPTIONS),
  roster: {},
  phase: 'lobby',
  seed: Math.floor(Math.random() * 2 ** 31),
  starters: {},
});
