// 오토배틀 · 협동: the room (rules game/games/auto/coop.ts, the room itself party.ts) and this player's own game in it (`hand`): made when a run
// starts, brought up to the room's state on every message, sent as a board after each change, and kept on this device (`pt:auto2:<account>`)
// so that a reload goes on with it. What it has earned is paid when the run ends or is left; `paid` keeps it from being paid twice.
import { makeParty } from './party';
import { currentSlot } from '../store';
import { updateSlot } from '../save';
import { payOut, startPlay } from '../../game/games/common';
import { addGp, roundGp } from '../../game/games/gp';
import { noteStat } from '../../game/stats';
import { duoAgain, duoGame, duoStep, duoTick, freshDuo, playing, syncDuo, validDuo, boardOf, type DuoState } from '../../game/games/auto/coop';
import { fieldOf, formOf, giveUp, levelsOpen, noteAuto, type Auto } from '../../game/games/auto';
import { eul } from '../../game/battle/josa';
import { koSpecies } from '../../game/dex';

export interface Kept { m: string; g: Auto; /** TP of it paid already */ paid: number; /** counted as a game played */ noted?: true }
/** This player's game of the run `m`; `n` = the last board sent, `say` = something the player should be told. */
export const hand: { current: Auto | null; m: string; paid: number; noted: boolean; n: number; me: string; say: string } = { current: null, m: '', paid: 0, noted: false, n: 0, me: '', say: '' };
const key = (me: string) => `pt:auto2:${me}`;
const read = (me: string): Kept | null => { try { const k = JSON.parse(localStorage.getItem(key(me)) ?? 'null') as Kept | null; return k && typeof k.m === 'string' && k.g?.v === 3 && !!k.g.duo && typeof k.paid === 'number' ? k : null; } catch { return null; } };
export function keepHand() { try { if (hand.current && hand.m) localStorage.setItem(key(hand.me), JSON.stringify({ m: hand.m, g: hand.current, paid: hand.paid, ...(hand.noted ? { noted: true } : {}) } satisfies Kept)); } catch { /* full or blocked: a reload makes the game again from the room */ } }

/** A run's TP into this save (first = the run is counted too). */
const pay = (g: Auto, tp: number, first: boolean) => updateSlot(s => { const m = s.meta; if (first) { startPlay(m, 'auto'); noteAuto(m, g); if (g.won) noteStat(m, 'auto:duo'); } if (tp > 0) payOut(m, 'auto', tp); else addGp(m, roundGp('auto', 0, 0)); });
/** Pay what this player's game has earned and has not been paid yet. Returns the TP. */
export function payHand(): number { const g = hand.current; if (!g || !hand.m) return 0; const tp = Math.max(0, g.tp - hand.paid), first = !hand.noted; hand.paid = g.tp; hand.noted = true; keepHand(); if (tp || first) pay(g, tp, first); return tp; }
/** A run this device never saw the end of (closed, the room gone): paid what it had earned when the next one starts or the menu opens. */
export function settleOldDuo(me: string, but = '') { const k = read(me); if (!k || k.m === but || k.m === hand.m) return 0; const tp = Math.max(0, k.g.tp - k.paid); if (k.noted && !tp) return 0;
  try { localStorage.setItem(key(me), JSON.stringify({ ...k, paid: Math.max(k.paid, k.g.tp), noted: true } satisfies Kept)); } catch { return 0; } if (!k.g.over) giveUp(k.g); pay(k.g, tp, !k.noted); return tp; }

export function onDuoState(st: DuoState, me: string) {
  if (!st.match || !st.order.includes(me)) return;
  if (hand.m !== st.match || hand.me !== me) {
    if (!playing(st) && st.phase !== 'end') return; const k = read(me), ours = k?.m === st.match ? k : null; if (!ours && st.phase === 'end') return; // over, and never this device's
    if (k && !ours) settleOldDuo(me); Object.assign(hand, { m: st.match, me, n: st.boards[me]?.n ?? 0, say: '', current: ours?.g ?? (st.team ? duoAgain(st, me) : duoGame(st, me)), paid: ours?.paid ?? 0, noted: !!ours?.noted });
  }
  const g = hand.current!, r = g.round, moved = syncDuo(g, st, me, hand.n);
  if (moved.length) hand.say = `친구가 먼저 선 칸이라 ${eul(moved.map(u => koSpecies(formOf(u.id, u.up))).join(', '))} 벤치로 돌려놓았다.`;
  keepHand();
  if (st.phase === 'prep' && g.round === st.team!.round && !st.gone.includes(me)) { const b = st.boards[me]; if (g.round !== r || b?.r !== g.round || (b.n >= hand.n && (moved.length > 0 || b.units.length !== fieldOf(g).length))) sendBoard(); }
}
let timer: ReturnType<typeof setTimeout> | null = null;
/** Tell the room what stands on my side (a moment later: several changes in a row are one message). */
export function sendBoard() { if (timer) return; timer = setTimeout(() => { timer = null; const st = autoRoom.get().state, g = hand.current; if (st?.phase === 'prep' && g && hand.m === st.match && g.round === st.team!.round) autoRoom.send({ t: 'ad-board', m: hand.m, board: boardOf(g, ++hand.n) }); }, 120); }
export function sendReady(on: boolean) { const g = hand.current; if (g) autoRoom.send({ t: 'ad-ready', m: hand.m, on, ...(on ? { board: boardOf(g, ++hand.n) } : {}) }); }

export const autoRoom = makeParty<DuoState>({
  kind: 'auto', tag: 'ad', fresh: freshDuo, step: duoStep, tick: duoTick, valid: validDuo,
  hello: () => ({ top: levelsOpen(currentSlot().meta) }),
  onState: (st, _was, me) => onDuoState(st, me),
});
/** Leave for good: a run in progress is given up (paid what it earned); the friend goes on alone. */
export function leaveAuto() { payHand(); Object.assign(hand, { current: null, m: '', say: '' }); autoRoom.leave(); }
