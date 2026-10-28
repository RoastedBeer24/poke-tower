import { useApp, go, currentSlot } from '../store';
import { dismissInvite } from '../social';
import { enterRoom } from '../multi/lobby';
import { enterPvp } from '../multi/pvp';
import { enterTrade } from '../multi/trade';
import { enterRaidRoom } from '../multi/raidRoom';
import { enterPyramidRoom } from '../multi/pyramidRoom';
import { enterLuckRoom } from '../multi/luck';
import { enterHouseRoom } from '../multi/house';
import { sfx } from '../audio';
import type { Invite } from '../../net/api';

const NONE: Invite[] = [];
const KIND_KO: Record<string, string> = { coop: '협동', versus: '대전', pvp: 'PvP', trade: '교환', raid: '테라 레이드', luck: '완전 운빨 대전', house: '배틀하우스', pwt: '월드 토너먼트', pyramid: '피라미드 탐사' };

/** Friend invites shown on top of any screen once a save slot is open. */
export function InviteBar() {
  const invites = useApp(s => s.invites) ?? NONE;
  const slot = useApp(s => s.slot);
  const account = useApp(s => s.account);
  if (slot === null || !account || account.offline || !invites.length) return null;
  const join = (inv: Invite) => {
    void dismissInvite(inv);
    sfx('confirm');
    const me = account.username;
    const ch = currentSlot().character;
    if (inv.mode === 'pvp') { enterPvp(inv.room, me, ch.name); go('pvp'); }
    else if (inv.mode === 'trade') { enterTrade(inv.room, me, ch.name); go('trade'); }
    else if (inv.mode === 'pwt') { enterLuckRoom(inv.room, me, ch.name, 'pwt'); go('pwtroom'); }
    else if (inv.mode === 'house') { enterHouseRoom(inv.room, me, ch.name); go('houseroom'); }
    else if (inv.mode === 'luck') { enterLuckRoom(inv.room, me, ch.name); go('luckroom'); }
    else if (inv.mode === 'pyramid') { enterPyramidRoom(inv.room, me, ch.name); go('pyramid'); }
    else if (inv.mode === 'raid') { enterRaidRoom(inv.room, me, ch.name); go('raid'); }
    else { enterRoom(inv.room, me, { name: ch.name, avatar: ch.avatar }); go('multi'); }
  };
  return (
    <div className="invite-bar">
      {invites.slice(0, 3).map(inv => (
        <div key={inv.id} className="box row" style={{ flexWrap: 'nowrap', fontSize: 13 }}>
          <span className="grow"><b>{inv.from}</b>님의 {KIND_KO[inv.mode] ?? inv.mode} 초대</span>
          <button className="btn small primary" onClick={() => join(inv)}>참가</button>
          <button className="btn small dark" onClick={() => void dismissInvite(inv)}>무시</button>
        </div>
      ))}
    </div>
  );
}
