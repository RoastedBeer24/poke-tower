// Trainer avatars: the base set is open from the start; special ones unlock with dex rewards.
// The unlock comes from the claimed reward ids already kept in meta.dexClaims, so nothing extra is stored.
import type { Meta } from './types';

export interface SpecialAvatar { sprite: string; claim: string; label: string }
/** Special avatars: none for now (owner's call); the picker hides the section while the list is empty. */
export const SPECIAL_AVATARS: SpecialAvatar[] = [];
export const avatarUnlocked = (meta: Pick<Meta, 'dexClaims'> | undefined, a: SpecialAvatar) => !!meta?.dexClaims?.includes(a.claim);
