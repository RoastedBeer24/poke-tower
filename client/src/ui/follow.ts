// Follower Pokemon walking sprites for the lobby town (made by tools/town/followers.py from
// pokeemerald-expansion). Each strip: 6 frames of w x h, row 0 normal, row 1 shiny.
import { Dex } from '../game/dex';

export type FollowDir = 'down' | 'up' | 'left' | 'right';
export interface FollowerSprite {
  url: string;
  w: number; // frame size
  h: number;
  /** Source rectangle of a frame: step 0 or 1 of the walk cycle. Draw it mirrored when `flip`. */
  frame: (dir: FollowDir, step: number, shiny?: boolean) => { sx: number; sy: number; flip: boolean };
}

const BASE = import.meta.env.BASE_URL + 'town/follow/';
const FIRST: Record<FollowDir, number> = { down: 0, up: 2, left: 4, right: 4 };

let index: Record<string, [number, number]> | null = null;
let loading: Promise<void> | null = null;
/** Load the sprite list once (call early; followerSprite returns null until it is in). */
export function loadFollowers(): Promise<void> {
  loading ??= fetch(BASE + 'index.json').then(r => r.json()).then(j => { index = j; }, () => { loading = null; });
  return loading;
}

/** The walking sprite for a species, falling back to its base form; null if there is none. */
export function followerSprite(speciesId: string): FollowerSprite | null {
  if (!index) return null;
  const sp = Dex.species.get(speciesId);
  const id = [sp.id, Dex.species.get(sp.baseSpecies).id].find(k => index![k]);
  if (!id) return null;
  const [w, h] = index[id];
  return {
    url: BASE + id + '.png',
    w,
    h,
    frame: (dir, step, shiny) => ({ sx: (FIRST[dir] + (step % 2)) * w, sy: shiny ? h : 0, flip: dir === 'right' }),
  };
}
