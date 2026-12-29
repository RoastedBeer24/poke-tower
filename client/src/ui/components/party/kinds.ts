// The kinds of minigames in words.
import type { Kind } from '../../../game/games/party/core';
export interface MiniKindName { name: string; icon: string }
export const KINDS: Record<Kind, MiniKindName> = { ffa: { name: '모두 따로', icon: 'party_ffa' }, '2v2': { name: '2 대 2', icon: 'party_2v2' }, '1v3': { name: '1 대 3', icon: 'party_1v3' }, duel: { name: '결투', icon: 'party_duel' }, coop: { name: '모두 함께', icon: 'party_coop' } };
