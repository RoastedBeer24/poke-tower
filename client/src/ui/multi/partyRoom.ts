// 포켓몬 파티 (docs/party.md): the match's state for the screens, alike with friends (a room, party.ts: the host works everything) and alone (the same rules right here, kept on this device). What goes many times a second (a minigame's
// states and inputs, bubbles) goes straight between the players and is told to `ears`.
import { useSyncExternalStore } from 'react';
import { getRoom } from '../../net/room';
import { makeParty, type PartyMsg } from './party';
import { cleanPick, cleanSet, freshRoom, PICK0, roomStep, roomTick, validRoom, type PartyRoom, type Pick } from '../../game/games/party/room';
import type { Match, MatchSet } from '../../game/games/party/match';
import type { InMsg, SnapMsg } from '../../game/games/party/net';
import type { Level } from '../../game/games/party/core';
import { currentSlot, getState } from '../store';
import { updateSlot } from '../save';
import { music } from '../audio';
import { EMOTES } from '../components/party/look';

export const ears = { snap: null as ((m: SnapMsg) => void) | null, input: null as ((from: string, m: InMsg) => void) | null, emote: null as ((from: string, id: number) => void) | null };
export interface Hub { online: boolean; me: string; use: () => PartyRoom | null; get: () => PartyRoom | null; /** this device works the rules */ host: () => boolean; now: () => number; send: (d: PartyMsg) => void; snap: (m: SnapMsg) => void; input: (m: InMsg) => void; emote: (id: number) => void; members: () => string[]; leave: () => void }

export const myPick = (): Pick => cleanPick(currentSlot().meta.party?.pick, PICK0);
export function keepPick(p: Pick) { updateSlot(s => { (s.meta.party ??= {}).pick = p; }); }

// ---- with friends
export const partyRoom = makeParty<PartyRoom>({
  kind: 'party', tag: 'pt', fresh: (me, name) => ({ ...freshRoom(me, name), pick: { [me]: myPick() } }), step: roomStep, tick: roomTick, valid: validRoom, hello: () => ({ ...myPick() }),
  onMsg(from, d) { if (d.t === 'pt-s' && from === getRoom()?.host) ears.snap?.(d.m as SnapMsg); else if (d.t === 'pt-i') ears.input?.(from, d.m as InMsg); else if (d.t === 'pt-e' && Number.isInteger(d.id) && (d.id as number) >= 0 && (d.id as number) < EMOTES.length) ears.emote?.(from, d.id as number); },
});
export const onlineHub = (me: string): Hub => ({ online: true, me, use: () => partyRoom.use(s => s.state), get: () => partyRoom.get().state, host: () => partyRoom.get().host, now: partyRoom.now, send: partyRoom.send, snap: m => partyRoom.shout({ t: 'pt-s', m }), input: m => getRoom()?.send({ t: 'pt-i', m }, getRoom()?.host ?? undefined), emote: id => partyRoom.shout({ t: 'pt-e', id }), members: () => partyRoom.get().members, leave: () => partyRoom.leave() });

// ---- alone: one state here; a match goes on where it was after a reload (`pt:party:<account>:<slot>`)
const ME = 'me'; let st: PartyRoom | null = null, timer: ReturnType<typeof setInterval> | null = null, shift = 0; const subs = new Set<() => void>();
const key = () => `pt:party:${getState().account?.username ?? 'offline'}:${getState().slot ?? 0}`;
const keep = () => { try { if (st?.m && st.m.phase !== 'end') localStorage.setItem(key(), JSON.stringify({ st, at: soloNow() })); else localStorage.removeItem(key()); } catch { /* full or blocked: just not kept */ } };
const soloNow = () => Date.now() - shift;
const put = (n: PartyRoom | null) => { if (!n) return; n.v++; st = n; keep(); subs.forEach(f => f()); };
const kept = (): { st: PartyRoom; at: number } | null => { try { return JSON.parse(localStorage.getItem(key()) ?? 'null') as { st: PartyRoom; at: number } | null; } catch { return null; } };
/** the game's clock stands still (a window over it, the tab away) */ let held = 0;
export const soloHold = (on: boolean) => { if (on && !held) held = Date.now(); if (!on && held) { shift += Date.now() - held; held = 0; } };
/** the browser checks: time runs on */ export const soloSkip = (ms: number) => { shift -= ms; };
export function soloHub(name: string): Hub {
  const send = (d: PartyMsg) => { if (st) put(roomStep(st, ME, ME, d, [ME], soloNow())); };
  if (!st) { const was = kept();
    if (was && validRoom(was.st) && was.st.m && was.st.m.phase !== 'end' && typeof was.at === 'number') { const S = was.st; st = S; shift = Date.now() - was.at; if (S.m!.phase === 'play') { S.m!.phase = 'intro'; S.m!.mini!.ready = []; } } else { shift = 0; const set = currentSlot().meta.party?.set; st = { ...freshRoom(ME, name), pick: { [ME]: myPick() }, set: cleanSet(set), lv: (currentSlot().meta.party?.lv ?? 1) as Level }; } }
  if (location.search.includes('e2e')) (window as unknown as { __ptHub?: unknown }).__ptHub = { m: () => st?.m, now: soloNow, change: (f: (m: Match) => void) => { const n = structuredClone(st!); f(n.m!); put(n); } };
  timer ??= setInterval(() => { if (!st || held || document.hidden) { if (document.hidden) soloHold(true); return; } put(roomTick(st, [ME], soloNow())); }, 120);
  return { online: false, me: ME, use: () => useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => st), get: () => st, host: () => true, now: soloNow, send, snap: () => undefined, input: () => undefined, emote: () => undefined, members: () => [ME], leave: () => { if (timer) clearInterval(timer); timer = null; keep(); st = null; held = 0; music('town'); } };
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && timer) soloHold(false); });
export const keepSet = (set: MatchSet, lv: Level) => updateSlot(s => { const p = (s.meta.party ??= {}); p.set = set; p.lv = lv; });
