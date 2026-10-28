// What one side has seen of a battle that its screen keeps for the rest of it: a foe's ability once it showed itself,
// held items, the foe's moves, abilities taken on for now (Trace, Skill Swap, Transform) and which foes fainted.
// The battle screen learns these from the event stream as it plays; a battle saved mid-way (ControllerSave) starts
// a fresh simulator log, so the controller keeps the same record per side and hands it back on a resume
// (a `known` event right after the field is shown again), so the info boxes and sheets look the same after a reload.
import { Dex } from '@pkmn/sim';
import type { BEvent } from './text';

export interface Seen {
  /** Foe index -> its own ability, once it showed itself (not one taken on for now). */
  abilities: Record<number, string>;
  /** Foe index -> moves it used and the item it showed (gone: knocked off / used up). */
  memo: Record<number, { moves: string[]; item?: string; gone?: boolean }>;
  /** "side:index" -> held item seen in battle, both sides ('' = lost it). */
  held: Record<string, string>;
  /** "side:index" -> ability taken on for now ('' = one not seen yet); gone when it leaves the field. */
  now: Record<string, string>;
  /** Foe indexes that fainted (the ball row over the arena). */
  fainted: number[];
  /** "side:slot" -> index of the Pokemon standing there (internal: Illusion, Transform, switches). */
  slots: Record<string, number>;
  /** Foe slot -> moves first seen since it was sent out (an Illusion that breaks hands them to the real Pokemon). */
  slotMoves: Record<number, string[]>;
}

export const emptySeen = (): Seen => ({ abilities: {}, memo: {}, held: {}, now: {}, fainted: [], slots: {}, slotMoves: {} });

export type KnownEvent = { t: 'known'; known: Seen };

/**
 * Fold one side's events into what it has seen (the same rules as the battle screen). `own` names an ability this side
 * knows without seeing it (its own Pokemon's), for a foe that copies one with Transform.
 */
export function noteSeen(s: Seen, me: string, evs: readonly { t: string }[], own?: (index: number) => string | undefined) {
  const foe = me === 'p1' ? 'p2' : 'p1';
  for (const raw of evs) {
    const ev = raw as unknown as BEvent | KnownEvent;
    switch (ev.t) {
      case 'known': {
        // A resumed battle: what was seen before the save (the switch-ins shown just before it cleared nothing real).
        const k = ev.known;
        Object.assign(s.abilities, k.abilities);
        for (const [i, m] of Object.entries(k.memo)) s.memo[+i] = { ...m, moves: [...m.moves] };
        Object.assign(s.held, k.held);
        Object.assign(s.now, k.now);
        s.fainted = [...new Set([...s.fainted, ...k.fainted])];
        for (const [i, m] of Object.entries(k.slotMoves)) s.slotMoves[+i] = [...m];
        break;
      }
      case 'switch': {
        const at = `${ev.side}:${ev.slot}`;
        const old = s.slots[at];
        if (ev.replace) {
          // An Illusion broke: the moves the copy showed were the real Pokemon's.
          if (old !== undefined && old !== ev.index) {
            delete s.now[`${ev.side}:${old}`];
            delete s.now[`${ev.side}:${ev.index}`];
            if (ev.side === foe) {
              const moved = s.slotMoves[ev.slot] ?? [];
              const was = s.memo[old] ?? { moves: [] };
              s.memo[old] = { ...was, moves: was.moves.filter(x => !moved.includes(x)) };
              const now = s.memo[ev.index] ?? { moves: [] };
              s.memo[ev.index] = { ...now, moves: [...new Set([...now.moves, ...moved])] };
            }
          }
          s.slots[at] = ev.index;
          break;
        }
        if (ev.side === foe) s.slotMoves[ev.slot] = [];
        delete s.now[`${ev.side}:${ev.index}`];
        if (old !== undefined) delete s.now[`${ev.side}:${old}`];
        s.slots[at] = ev.index;
        break;
      }
      case 'swap': {
        const a = `${ev.side}:${ev.slot}`, b = `${ev.side}:${ev.to}`;
        [s.slots[a], s.slots[b]] = [s.slots[b], s.slots[a]];
        if (s.slots[a] === undefined) delete s.slots[a];
        if (s.slots[b] === undefined) delete s.slots[b];
        break;
      }
      case 'forme': {
        // Transform / Imposter: the target's ability for now (Reflect Type copies only the types).
        if (!ev.copy || ev.copy.types) break;
        const src = s.slots[`${ev.copy.side}:${ev.copy.slot}`];
        if (src === undefined) break;
        const srcKey = `${ev.copy.side}:${src}`;
        const ab = srcKey in s.now ? s.now[srcKey] : ev.copy.side === me ? own?.(src) : s.abilities[src];
        s.now[`${ev.side}:${ev.index}`] = ab ?? '';
        break;
      }
      case 'ability': {
        const key = `${ev.side}:${ev.index}`;
        if (ev.temp || key in s.now) s.now[key] = ev.ability;
        else if (ev.side === foe) s.abilities[ev.index] = ev.ability;
        break;
      }
      case 'item':
        s.held[`${ev.side}:${ev.index}`] = ev.gone ? '' : ev.item;
        if (ev.side === foe) s.memo[ev.index] = { moves: s.memo[ev.index]?.moves ?? [], item: ev.item, gone: ev.gone };
        break;
      case 'move': {
        if (ev.side !== foe) break;
        const id = Dex.moves.get(ev.move).id;
        const sm = (s.slotMoves[ev.slot] ??= []);
        if (!sm.includes(id)) sm.push(id);
        const cur = s.memo[ev.index] ?? { moves: [] };
        if (!cur.moves.includes(id)) s.memo[ev.index] = { ...cur, moves: [...cur.moves, id] };
        break;
      }
      case 'faint':
        if (ev.side === foe && !s.fainted.includes(ev.index)) s.fainted.push(ev.index);
        break;
      case 'hp':
        // Revival Blessing: a fainted foe on the bench is back.
        if (ev.slot < 0 && ev.side === foe && ev.hp > 0) s.fainted = s.fainted.filter(i => i !== ev.index);
        break;
    }
  }
}
