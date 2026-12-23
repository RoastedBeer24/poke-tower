import { keyFor, keyName, type KeyAction } from '../keymap';
// A small key-cap shown before a button label on PC (hidden on touch screens), so it never covers the text.
// U / I / G / L / F are the default keys of actions the player can rebind, so they show the key in use.
const BOUND: Record<string, KeyAction> = { U: 'A', I: 'B', G: 'gimmick', L: 'log', F: 'speed', O: 'X', P: 'Y' };
/** `act` = show the key bound to that action (any action, not only the ones above). */
export function Kbd({ k, act }: { k?: string; act?: KeyAction }) {
  return <kbd className="kbd" aria-hidden="true">{act ? keyName(keyFor(act)) : BOUND[k ?? ''] ? keyName(keyFor(BOUND[k!])) : k}</kbd>;
}
