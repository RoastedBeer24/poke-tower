import { getRoom } from '../../net/room';
import type { VersusHost } from './versus';
import { getMulti, setMulti } from './store';
import type { FeedEvent, Action } from '../../game/battle/controller';

let host: VersusHost | null = null;
let seq = 0;
let wired = false;
export const setVersusHost = (h: VersusHost | null) => {
  host = h;
  if (h) h.localMsg = msg => push(msg);
};
export const versusHost = () => host;

function push(msg: Record<string, unknown> & { t: string }) {
  setMulti({ vsInbox: [...getMulti().vsInbox.slice(-30), { seq: ++seq, msg }] });
}

/** Listen for versus messages addressed to this player. */
export function wireVersus() {
  const room = getRoom();
  if (!room || wired) return;
  wired = true;
  room.on(m => {
    const t = m.data.t;
    if (t === 'vs-state') setMulti({ versus: m.data.state as never });
    if (t === 'vs-match' || t === 'vs-result' || t === 'vs-bye' || t === 'vs-champion') push(m.data);
    if (t === 'vs-ev') {
      const id = m.data.id as string;
      const sub = battleSubs.get(id);
      if (sub) sub(m.data.evs as FeedEvent[]);
      else (battleBuf[id] ??= []).push(...(m.data.evs as FeedEvent[]));
    }
  });
}
export const unwireVersus = () => {
  wired = false;
};

/** Send a versus message to the room host (or handle it directly when we are the host). */
export function vsSend(data: Record<string, unknown> & { t: string }) {
  const room = getRoom();
  if (!room) return;
  if (host) host.handle(room.me, data);
  else room.send(data, room.host ?? undefined);
}

const battleSubs = new Map<string, (evs: FeedEvent[]) => void>();
const battleBuf: Record<string, FeedEvent[]> = {};
export function vsSubscribeBattle(id: string, cb: (evs: FeedEvent[]) => void) {
  if (host) return host.subscribeLocal(id, cb);
  wireVersus();
  battleSubs.set(id, cb);
  if (battleBuf[id]?.length) {
    const buf = battleBuf[id];
    delete battleBuf[id];
    cb(buf);
  }
  return () => battleSubs.delete(id);
}
export function vsChoose(id: string, slot: number, action: Action) {
  if (host) host.chooseLocal(id, slot, action);
  else vsSend({ t: 'vs-choose', id, slot, action });
}
