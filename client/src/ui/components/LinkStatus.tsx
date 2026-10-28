// "다시 연결하는 중…": a small chip while a room's socket is coming back (net/room.ts retries by itself):
// the room you are in, or the town presence room while you walk together with someone.
import { useEffect, useState } from 'react';
import { getRoom, watchedPresence, type RoomClient } from '../../net/room';

const down = (r: RoomClient | null) => !!r && (r.state === 'retrying' || (r.state === 'connecting' && r.attempts >= 2));

export function LinkStatus() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setShow(down(getRoom() ?? watchedPresence())), 500);
    return () => clearInterval(t);
  }, []);
  return show ? <div className="link-chip" role="status" aria-live="polite">다시 연결하는 중…</div> : null;
}
