import type { Invite } from '../net/api';
import { useSyncExternalStore } from 'react';
import type { SaveSlot, Settings } from '../game/types';

export type Screen =
  | 'title' | 'auth' | 'slots' | 'create' | 'lobby' | 'setup' | 'starter' | 'map' | 'end'
  | 'dex' | 'achievements' | 'history' | 'storage' | 'bpshop' | 'pvp' | 'friends' | 'trade' | 'passives' | 'card' | 'collection' | 'admin' | 'settings' | 'multi' | 'raidroom' | 'shaft' | 'shaftroom' | 'maze' | 'mazeroom' | 'maze2' | 'maze2room' | 'party' | 'partyroom' | 'autoroom' | 'coop' | 'augdex' | 'uniquedex' | 'facility' | 'luckroom' | 'houseroom' | 'pwtroom' | 'records' | 'ranked' | 'ghost' | 'alpha' | 'legend' | 'raid' | 'alpharoom' | 'volleyroom' | 'leagueroom' | 'cardroom' | 'raceroom' | 'golfroom' | 'rhythmroom' | 'tcgroom' | 'hideroom';

export interface Account {
  username: string;
  offline: boolean;
  admin?: boolean;
}

export interface AppState {
  screen: Screen;
  account: Account | null;
  slots: (SaveSlot | null)[];
  slot: number | null; // active save slot index
  settings: Settings;
  toast: string | null;
  modal: string | null; // 'party' | 'bag' | 'settings'
  invites?: Invite[]; // room invites from friends
  notices?: { id: number; title: string; body: string }[]; // announcements from the admin page
  saveConflict?: SaveConflict | null; // cloud save: two copies that could not be merged (ui/save.ts, SaveSync.tsx)
  saveLocked?: number | null; // this slot is open in another tab: this one stopped saving it
}

/** A slot changed both here and on another device in ways that cannot be merged: the player picks one. */
export interface SaveConflict {
  slot: number;
  remote: SaveSlot; // the server's copy
  remoteData: string;
  remoteRev: number;
  remoteDevice: string | null;
  hidden?: boolean; // the dialog was put off (a chip reopens it); nothing of this slot uploads meanwhile
}

export const DEFAULT_SETTINGS: Settings = { master: 0.8, bgm: 0.6, sfx: 0.8, scale: 1, textSpeed: 'normal', battleAnim: true, showEffectiveness: true, damageNumbers: true, battleSpeed: 1 };

function loadSettings(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('pt:settings') ?? '{}') };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let state: AppState = {
  screen: 'title',
  account: null,
  slots: [null],
  slot: null,
  settings: loadSettings(),
  toast: null,
  modal: null,
};
const listeners = new Set<() => void>();

export const battleSpeed = () => state.settings.battleSpeed ?? 1;

export function getState() {
  return state;
}
/** Called after every state change (outside React). */
export function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  if (p.settings) {
    settingsSubs.forEach(cb => cb());
    try {
      localStorage.setItem('pt:settings', JSON.stringify(state.settings));
    } catch {
      /* ignore */
    }
  }
  listeners.forEach(l => l());
}
const settingsSubs = new Set<() => void>();
export function subscribeSettings(cb: () => void) {
  settingsSubs.add(cb);
  return () => settingsSubs.delete(cb);
}

export function useApp<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => sel(state),
  );
}
export const go = (screen: Screen) => setState({ screen, modal: null });

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string) {
  setState({ toast: msg });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => setState({ toast: null }), 2600);
}

/** The active slot. Mutations go through `updateSlot` so React re-renders and the save persists. */
export function currentSlot(): SaveSlot {
  const s = state.slot !== null ? state.slots[state.slot] : null;
  if (!s) throw new Error('no active slot');
  return s;
}
