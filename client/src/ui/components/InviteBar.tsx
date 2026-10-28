import { useEffect, useRef, useState } from 'react';
import { useApp, toast } from '../store';
import { dismissInvite, rememberedRoom, forgetRoom, currentRoom, type RememberedRoom } from '../social';
import { joinRoomOf, ROOM_KIND_KO } from '../multi/join';
import { onRoomChange } from '../../net/room';
import { sfx } from '../audio';
import type { Invite } from '../../net/api';

const NONE: Invite[] = [];

/** Friend invites (참가 = straight into the room) and, after a reload, the room you were in, on top of any
 *  screen once a save slot is open. */
export function InviteBar() {
  const invites = useApp(s => s.invites) ?? NONE;
  const slot = useApp(s => s.slot);
  const account = useApp(s => s.account);
  const [back, setBack] = useState<RememberedRoom | null>(null);
  // Looked up once a save is open; gone as soon as any room is joined.
  useEffect(() => {
    setBack(slot !== null && !currentRoom() ? rememberedRoom() : null);
    const t = setTimeout(() => setBack(null), 40_000); // not forgotten: offered again next time a save opens
    const off = onRoomChange(r => { if (r) setBack(null); });
    return () => { clearTimeout(t); off(); };
  }, [slot, account?.username]);
  // A new invite: a sound, so it is noticed during a battle too.
  const newest = invites[0]?.id ?? 0;
  const heard = useRef(newest);
  useEffect(() => { if (newest > heard.current) { if (slot !== null) sfx('confirm'); heard.current = newest; } }, [newest, slot]);
  if (slot === null || !account || account.offline) return null;
  if (!invites.length && !back) return null;
  const join = (inv: Invite) => {
    void dismissInvite(inv);
    sfx('confirm');
    if (!joinRoomOf(inv.mode, inv.room)) toast('지금은 방에 들어갈 수 없어요.');
  };
  const rejoin = (r: RememberedRoom) => {
    setBack(null);
    sfx('confirm');
    if (!joinRoomOf(r.kind, r.code)) toast('지금은 방에 들어갈 수 없어요.');
  };
  return (
    <div className="invite-bar">
      {back && (
        <div className="box row" role="status" style={{ flexWrap: 'nowrap', fontSize: 13 }}>
          <span className="grow">하던 {ROOM_KIND_KO[back.kind] ?? back.kind} 방 <b>{back.code}</b>에 다시 들어갈까요?</span>
          <button className="btn small primary" onClick={() => rejoin(back)}>다시 참가</button>
          <button className="btn small dark" onClick={() => { forgetRoom(); setBack(null); }}>무시</button>
        </div>
      )}
      {invites.slice(0, 3).map(inv => (
        <div key={inv.id} className="box row" role="status" style={{ flexWrap: 'nowrap', fontSize: 13 }}>
          <span className="grow"><b>{inv.from}</b>님의 {ROOM_KIND_KO[inv.mode] ?? inv.mode} 초대</span>
          <button className="btn small primary" onClick={() => join(inv)}>참가</button>
          <button className="btn small dark" onClick={() => void dismissInvite(inv)}>무시</button>
        </div>
      ))}
    </div>
  );
}
