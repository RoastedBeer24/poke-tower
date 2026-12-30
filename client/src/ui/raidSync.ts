// 레이드 존 already won by somebody (game/raid/cleared.ts): read from the server while one is in town or in a raid's lobby, told to it (and at once to everybody in town) by whoever wins.
import { api } from '../net/api';
import { getPresence } from '../net/room';
import { getState } from './store';
import { noteCleared } from '../game/raid/cleared';

const online = () => { const a = getState().account; return a && !a.offline ? a : null; };
/** Answers whether a den is newly gone. */
export async function syncRaids(): Promise<boolean> { if (!online()) return false; try { return noteCleared((await api.raids()).gone); } catch { return false; } }
export function tellCleared(den: string) {
  noteCleared([den]); const a = online(); if (!a) return;
  const send = (n: number) => { void api.raidClear(den).catch(() => { if (n) setTimeout(() => send(n - 1), 5000); }); }; send(3);
  getPresence(a.username).send({ t: 'raid-gone', den });
}
