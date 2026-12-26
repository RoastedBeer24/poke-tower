// A remote player's copy of a battle the room's host runs. Every batch the host sends says where it starts in that
// player's log (`at`), so a batch that never arrived (a socket that died quietly, a moment offline, a screen opened late)
// is noticed and asked for again, and one that comes twice is dropped. While the battle goes on the client also asks now
// and then for whatever is after what it has: a lost last batch can never leave a player in a battle that is over.
import type { FeedEvent } from '../../game/battle/controller';
import type { RoomClient } from '../../net/room';

export const ASK_MS = 6000;

/** The host's side: what to send for a new batch (call it before the batch goes into the log). */
export const batch = (log: FeedEvent[], evs: FeedEvent[]) => { const at = log.length; log.push(...evs); return { at, evs }; };
/** The host's answer to a client that has `n` events: the rest, or null when there is nothing newer. */
export const rest = (log: FeedEvent[] | undefined, n: unknown) => {
  const at = typeof n === 'number' && n > 0 ? Math.floor(n) : 0;
  return log && log.length > at ? { at, evs: log.slice(at) } : null;
};

/** Listen to one battle: `type` = the message its batches come in, `ask(n)` = ask the host for everything after `n`. */
export function battleStream(room: RoomClient, type: string, id: string, ask: (n: number) => void, cb: (evs: FeedEvent[]) => void): () => void {
  let n = 0, over = false, asked = 0;
  const again = () => { if (over) return; asked = Date.now(); ask(n); };
  const off = room.on(m => {
    const d = m.data;
    if (over || d.t !== type || d.id !== id || typeof d.at !== 'number' || !Array.isArray(d.evs)) return;
    if (room.host && m.from !== room.host) return; // (not a former host back from a drop)
    if (d.at > n) { if (Date.now() - asked > 1000) again(); return; } // something in between is missing
    const fresh = (d.evs as FeedEvent[]).slice(n - d.at);
    if (!fresh.length) return;
    n += fresh.length;
    if (fresh.some(e => e.t === 'end')) { over = true; clearInterval(timer); }
    cb(fresh);
  });
  const timer = setInterval(again, ASK_MS);
  const offStatus = room.onStatus(c => { if (c) again(); });
  again();
  return () => { over = true; clearInterval(timer); off(); offStatus(); };
}
