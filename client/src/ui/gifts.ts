// 친구 선물: the network side of game/gifts.ts. `syncGifts` sends gifts that never got an answer again, asks what became of
// mine (taken / cancelled elsewhere) and returns the gifts waiting for me. Online only; offline nothing is sent.
import { api, ApiError } from '../net/api';
import { getState, toast, currentSlot } from './store';
import { updateSlot } from './save';
import { settleOut, packGift, receiveGift, giftName, type GiftIn, type GiftThing } from '../game/gifts';
import { iga, eul } from '../game/battle/josa';

/** This device's token for taking / cancelling (the same token again = the same request, after a lost answer). */
function token(): string {
  try {
    let t = localStorage.getItem('pt:gifttoken');
    if (!t) { t = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''); localStorage.setItem('pt:gifttoken', t); }
    return t;
  } catch { return 'nostorage00'; }
}
export const giftsOnline = () => { const a = getState().account; return !!a && !a.offline; };

/** Refused for good (not a network trouble): the things come back. */
const refused = (e: unknown) => e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 409 && e.status !== 426 && e.status !== 429;

async function push(id: string) {
  const g = currentSlot()?.meta.giftOut?.[id];
  if (!g || g.st !== 'pending') return;
  try {
    const r = await api.sendGift({ id: g.id, to: g.to, kind: g.kind, item: g.item, n: g.n, note: g.note });
    updateSlot(s => { settleOut(s.meta, id, r.status === 'taken' ? 'taken' : r.status === 'cancelled' ? 'cancelled' : 'sent'); });
  } catch (e) {
    if (refused(e)) { updateSlot(s => { settleOut(s.meta, id, 'refused'); }); toast(`${giftName(g)} 선물을 보내지 못해 돌려받았다. (${(e as Error).message})`); }
    throw e;
  }
}

/** Packs and sends a gift. Throws the reason on failure (the things come back if the server refused it). */
export async function sendGift(to: string, g: GiftThing, note: string) {
  let id = '';
  let why = '';
  updateSlot(s => { const r = packGift(s.meta, to, g, note); if ('error' in r) why = r.error; else id = r.id; });
  if (why) throw new Error(why);
  try { await push(id); }
  catch (e) { if (!refused(e)) throw new Error('연결이 끊겨 아직 보내지 못했어요. 다음에 알림함을 열면 다시 보내요.'); throw e; }
}

export async function cancelGift(id: string) {
  await api.giftAct(id, 'cancel', token());
  let back = false;
  updateSlot(s => { back = settleOut(s.meta, id, 'cancelled', true); });
  const g = currentSlot()?.meta.giftOut?.[id];
  if (back && g) toast(`${eul(giftName(g))} 돌려받았다.`);
}

export async function takeGift(g: GiftIn) {
  await api.giftAct(g.id, 'take', token());
  let paid = false;
  updateSlot(s => { paid = receiveGift(s.meta, g); });
  if (paid) toast(`${iga(g.from)} 보낸 ${eul(giftName(g))} 받았다!`);
}

/** Sends again what never got an answer, notes what friends did with mine, returns what waits for me. */
export async function syncGifts(): Promise<GiftIn[]> {
  if (!giftsOnline()) return [];
  const meta = currentSlot()?.meta;
  for (const g of Object.values(meta?.giftOut ?? {}) as import('../game/gifts').GiftOut[]) if (g.st === 'pending') await push(g.id).catch(() => undefined);
  const r = await api.gifts();
  const got = new Set(currentSlot()?.meta.giftGot ?? []);
  updateSlot(s => { for (const o of r.outgoing) if (o.status === 'taken' || o.status === 'cancelled') settleOut(s.meta, o.id, o.status); });
  return r.incoming.filter(g => !got.has(g.id));
}
