// One tap into a room by its kind and code: friend invites and "back into the room you were in" both land here.
import { go, currentSlot, getState } from '../store';
import { enterRoom } from './lobby';
import { enterPvp } from './pvp';
import { enterTrade } from './trade';
import { enterRaidRoom } from './raidRoom';
import { enterPyramidRoom } from './pyramidRoom';
import { enterLuckRoom } from './luck';
import { enterHouseRoom } from './house';
import type { RoomKind } from '../social';

export const ROOM_KIND_KO: Record<string, string> = { coop: '협동', versus: '대전', pvp: 'PvP', trade: '교환', raid: '테라 레이드', luck: '완전 운빨 대전', house: '배틀하우스', pwt: '월드 토너먼트', pyramid: '피라미드 탐사' };

/** Enter the room and open its screen. False when no save is open or the player is offline. */
export function joinRoomOf(kind: RoomKind | string, code: string): boolean {
  const account = getState().account;
  if (!account || account.offline || getState().slot === null) return false;
  const me = account.username;
  const ch = currentSlot().character;
  if (kind === 'pvp') { enterPvp(code, me, ch.name); go('pvp'); }
  else if (kind === 'trade') { enterTrade(code, me, ch.name); go('trade'); }
  else if (kind === 'pwt') { enterLuckRoom(code, me, ch.name, 'pwt'); go('pwtroom'); }
  else if (kind === 'house') { enterHouseRoom(code, me, ch.name); go('houseroom'); }
  else if (kind === 'luck') { enterLuckRoom(code, me, ch.name); go('luckroom'); }
  else if (kind === 'pyramid') { enterPyramidRoom(code, me, ch.name); go('pyramid'); }
  else if (kind === 'raid') { enterRaidRoom(code, me, ch.name); go('raid'); }
  else { enterRoom(code, me, { name: ch.name, avatar: ch.avatar }, kind === 'versus' ? 'versus' : kind === 'coop' ? 'coop' : undefined); go('multi'); }
  return true;
}
