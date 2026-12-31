// One tap into a room by its kind and code: friend invites and "back into the room you were in" both land here.
import { go, currentSlot, getState } from '../store';
import { enterRoom } from './lobby';
import { enterPvp } from './pvp';
import { enterTrade } from './trade';
import { enterLuckRoom } from './luck';
import { enterHouseRoom } from './house';
import { enterAlphaRoom } from './alphaMulti';
import { enterVolleyRoom } from './volley';
import { enterLeagueRoom } from './pleague';
import { partnerOf } from '../../game/games/pleague';
import { enterCardRoom } from './cards';
import { enterRaceRoom } from './raceRoom';
import { golfRoom } from './golf';
import { hideRoom } from './hide';
import type { RoomKind } from '../social';

export const ROOM_KIND_KO: Record<string, string> = { coop: '협동', shaft: '깊은 갱도', versus: '대전', pvp: 'PvP', trade: '교환', luck: '완전 운빨 대전', house: '배틀하우스', pwt: '월드 토너먼트', alpha: '우두머리 배틀', maze: '시공의 미궁', maze2: '시공의 미궁 2.0', party: '포켓몬 파티', auto: '오토배틀 협동', raid: '레이드', volley: '피카츄 배구', hide: '숨바꼭질', pleague: '퍼즐리그', cards: '카드 테이블', race: '함께 보는 레이스', golf: '찌리리공 골프', tcg: '카드 배틀', rhythm: '리듬 스테이지' };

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
  else if (kind === 'alpha') { enterAlphaRoom(code, me, ch.name); go('alpharoom'); }
  else if (kind === 'volley') { enterVolleyRoom(code, me, ch.name); go('volleyroom'); }
  else if (kind === 'pleague') { enterLeagueRoom(code, me, ch.name, partnerOf(currentSlot().meta)); go('leagueroom'); }
  else if (kind === 'race') { enterRaceRoom(code, me, ch.name); go('raceroom'); }
  else if (kind === 'hide') { hideRoom.enter(code, me, ch.name); go('hideroom'); }
  else if (kind === 'party') void import('./partyRoom').then(m => { m.partyRoom.enter(code, me, ch.name); go('partyroom'); }, () => undefined);
  else if (kind === 'raid') void import('./raid').then(m => { m.enterRaidRoom(code, me, ch.name); go('raidroom'); }, () => undefined);
  else if (kind === 'maze2') void import('./maze').then(m => { m.maze2Room.enter(code, me, ch.name); go('maze2room'); }, () => undefined);
  else if (kind === 'maze') void import('./maze').then(m => { m.mazeRoom.enter(code, me, ch.name); go('mazeroom'); }, () => undefined); // its rules are big (700 KB of source): only when needed
  else if (kind === 'auto') void import('./auto').then(m => { m.autoRoom.enter(code, me, ch.name); go('autoroom'); }, () => undefined); // its rules are big: only when asked for
  else if (kind === 'tcg') { void import('./tcg').then(m => { m.tcgRoom.enter(code, me, ch.name); go('tcgroom'); }); }
  else if (kind === 'rhythm') { void import('./rhythm').then(m => { m.rhythmRoom.enter(code, me, ch.name); go('rhythmroom'); }); }
  else if (kind === 'shaft') { void import('./shaft').then(m => { m.shaftRoom.enter(code, me, ch.name); go('shaftroom'); }); }
  else if (kind === 'golf') { golfRoom.enter(code, me, ch.name); go('golfroom'); }
  else if (kind === 'cards') { enterCardRoom(code, me, ch.name); go('cardroom'); }
  else if (kind === 'luck') { enterLuckRoom(code, me, ch.name); go('luckroom'); }
  else { enterRoom(code, me, { name: ch.name, avatar: ch.avatar }, kind === 'versus' ? 'versus' : kind === 'coop' ? 'coop' : undefined); go('multi'); }
  return true;
}
