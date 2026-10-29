import type { Battle } from '@pkmn/sim';

/**
 * Hooks installed on a battle (roulette rules, field weather...) that act once per battle mark it in the battle itself:
 * plain data on the Battle object, saved with it. A flag kept in a closure is gone after a resume (the hooks are
 * installed afresh), and the effect would happen again at the next switch-in. True the first time for each key.
 */
export function once(b: Battle, key: string): boolean {
  const m = ((b as unknown as { ptOnce?: Record<string, true> }).ptOnce ??= {});
  if (m[key]) return false;
  m[key] = true;
  return true;
}
