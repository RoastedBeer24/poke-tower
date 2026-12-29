// Small hand-offs between the town / lobby code and the screens App.tsx loads lazily (co-op, facilities, setup,
// the 우두머리 battle). They live here, not in the screens' own files: a static import of a screen file pulled that screen,
// and through it the whole battle UI, into the first download (the lazy() in App.tsx then did nothing).
import { go, getState } from './store';
import { updateSlot } from './save';
import { checkAchievements, pendingAchievements } from '../game/meta';
import type { CoopHost } from './multi/coop';
import type { GrowthEvent } from '../game/mon';
import type { FacilityId } from '../game/facility/facility';
import type { CatchTarget } from './screens/useTownLife';

// ---- co-op: the host of this page's co-op climb, and where its growth prompts go while the co-op screen is open
export const coop: { host: CoopHost | null; sink: ((events: GrowthEvent[]) => void) | null } = { host: null, sink: null };
export const setCoopHost = (h: CoopHost | null) => { if (h) h.onGrowth = evs => coop.sink?.(evs); return (coop.host = h); };
export const getCoopHost = () => coop.host;

// ---- 빠른 검색: the item to show in the TP shop (Storage.tsx BpShop takes it once)
export const shopFind: { key: string | null } = { key: null };

// ---- battle facilities: the desk the player chose
export const facilityEntry: { id: FacilityId } = { id: 'tower' };
export const openFacility = (id: FacilityId) => { facilityEntry.id = id; go('facility'); };

// ---- the climb's setup screen: an augment climb or a plain one
export const setup = { aug: false };
export const setSetupAug = (on: boolean) => void (setup.aug = on);

// ---- 우두머리: the one to battle, the one just beaten (the town opens its catch window once), the friends' doubles hook
export const alpha: { pending: CatchTarget | null; won: CatchTarget | null } = { pending: null, won: null };
export function startAlpha(t: CatchTarget) { alpha.pending = t; go('alpha'); }
export const alphaFriends: { list: (map: string) => { id: string; name: string }[]; ask: (v: { id: string; name: string }, t: CatchTarget) => void } = { list: () => [], ask: () => undefined };
/** A 우두머리 beaten with a friend (AlphaRoom): each player's own catch throw back in town. */
export function setAlphaWon(t: CatchTarget) { alpha.won = { ...t, alpha: true }; }
export function takeAlphaCatch(): CatchTarget | null { const w = alpha.won; alpha.won = null; return w; }

// ---- 전설 보스전: the wild one to fight (null = a practice fight at the tower's desk), and which boss
export const legend: { pending: { sp: string; foe: CatchTarget | null } | null } = { pending: null };
export function startLegend(sp: string, foe: CatchTarget | null = null) { legend.pending = { sp, foe }; go('legend'); }

// ---- 레이드: which den to fight at (null = practice at the tower's desk against the computer's three)
export interface RaidJob { /** the opening (game/raid/dens.ts) */ den: string; sp: string; ground: string; hard: boolean; shiny: boolean }
export const raid: { job: RaidJob | null } = { job: null };
export function openRaid(job: RaidJob | null = null) { raid.job = job; go('raid'); }

/** Check every achievement now (cheap: writes only when something is newly earned). New ones are shown by the unlock
 *  effect (components/AchieveFx.tsx, which hears checkAchievements) and noted in the 알림함. */
export function checkAchievementsNow(_delay = 0) {
  const st = getState();
  const slot = st.slot !== null ? st.slots[st.slot] : null;
  if (!slot || !pendingAchievements(slot.meta).length) return;
  updateSlot(s => { checkAchievements(s.meta); });
}
