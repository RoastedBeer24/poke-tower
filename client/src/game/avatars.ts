// Trainer avatars: the base set is open from the start; special ones unlock with dex rewards.
// The unlock comes from the claimed reward ids already kept in meta.dexClaims, so nothing extra is stored.
import type { Meta, RegionId } from './types';
import { REGIONS } from './regions';

export interface SpecialAvatar { sprite: string; claim: string; label: string }
const REGION_AVATAR: Record<RegionId, string> = {
  kanto: 'giovanni', johto: 'lance', hoenn: 'steven', sinnoh: 'cynthia', unova: 'alder',
  kalos: 'diantha', alola: 'kukui', galar: 'leon', paldea: 'geeta',
};
export const SPECIAL_AVATARS: SpecialAvatar[] = [
  ...(Object.keys(REGION_AVATAR) as RegionId[]).map(r => ({ sprite: REGION_AVATAR[r], claim: `${r}:100`, label: `${REGIONS[r].name} 도감 완성 보상을 받으면 해금` })),
  { sprite: 'victor', claim: 'shiny:30', label: '이로치 30종 보상을 받으면 해금' },
];
export const avatarUnlocked = (meta: Pick<Meta, 'dexClaims'> | undefined, a: SpecialAvatar) => !!meta?.dexClaims?.includes(a.claim);
