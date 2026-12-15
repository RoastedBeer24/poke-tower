// Sends this save's daily summaries (game/dailyStats.ts) to the server for the admin stats: after saves, at most every
// UPLOAD_EVERY, only the days that changed since they were last sent (remembered per account in local storage).
import { ApiError, api } from '../net/api';
import { getState } from './store';
import { summariesToSend, summaryPrint } from '../game/dailyStats';
import { today } from '../game/tp';

const SENT_KEY = (user: string) => `pt5:stats:${user}`;
const UPLOAD_EVERY = 10 * 60_000;
let last = 0;
let busy = false;

function readSent(user: string): Record<string, string> {
  try { return (JSON.parse(localStorage.getItem(SENT_KEY(user)) ?? '{}') as Record<string, string>) ?? {}; } catch { return {}; }
}
function writeSent(user: string, sent: Record<string, string>) {
  const keep = today() - 10;
  for (const k of Object.keys(sent)) if (!(Number(k) > keep)) delete sent[k];
  try { localStorage.setItem(SENT_KEY(user), JSON.stringify(sent)); } catch { /* sent again later */ }
}

/** Upload the changed days if it is time (`force`: now). Never throws; offline / another tab's slot = nothing. */
export async function uploadStats(force = false): Promise<void> {
  const st = getState();
  const acc = st.account;
  const i = st.slot ?? 0;
  const slot = st.slots[i];
  if (!acc || acc.offline || !slot || st.saveLocked === i || busy) return;
  if (!force && Date.now() - last < UPLOAD_EVERY) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  last = Date.now();
  busy = true;
  try {
    const sent = readSent(acc.username);
    for (const s of summariesToSend(slot.meta, sent)) {
      try { await api.statsDay(s); } catch (e) {
        // A day the server refuses for good (bad shape / too big) is marked sent, so it never blocks the later days.
        if (!(e instanceof ApiError && (e.status === 400 || e.status === 413))) break;
      }
      sent[s.day] = summaryPrint(s);
      writeSent(acc.username, sent);
    }
  } catch { /* the next save tries again */ } finally {
    busy = false;
  }
}
