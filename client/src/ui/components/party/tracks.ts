// What plays: a track a board, one a kind of minigame (PokeRogue's names, ui/audio.ts).
import type { BoardId } from '../../../game/games/party/boards';
import type { Kind } from '../../../game/games/party/core';
export const BOARD_TRACK: Record<BoardId, string> = { plaza: 'town', volcano: 'volcano', plant: 'power_plant', lake: 'snowy_forest', sea: 'seabed', pillar: 'space' };
export const MINI_TRACK: Record<Kind, string> = { ffa: 'jungle', '2v2': 'dojo', '1v3': 'factory', duel: 'battle_rival', coop: 'fairy_cave' };
