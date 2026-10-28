// Luck in the 아스달 field: the 빛나는 부적 (from 단목 박사 once the 아스달 도감 is complete) and the catch chain
// (catching the same species again and again, Let's Go style) raise the odds of shinies and hidden abilities.
import type { Meta } from './types';
import { meal } from './sandwich';

export const BASE_SHINY = 1 / 512;
export const hasCharm = (meta: Meta | null | undefined) => !!meta?.asdal?.flags?.includes('charm');

/** The current chain: how many of one species were caught in a row. */
export function chainOf(meta: Meta | null | undefined): { species: string; n: number } {
  return meta?.asdal?.chain ?? { species: '', n: 0 };
}

/** Shiny odds for a wild one of this species. */
export function shinyOdds(meta: Meta | null | undefined, species: string): number {
  const c = chainOf(meta);
  const chain = c.species === species ? (c.n >= 30 ? 4 : c.n >= 20 ? 3 : c.n >= 10 ? 2 : 1) : 1;
  return BASE_SHINY * (hasCharm(meta) ? 3 : 1) * chain * (meal(meta)?.shiny ? 3 : 1);   // 샌드위치 파워
}

/** Chance that a wild one of this species carries its hidden ability (a long chain of it). */
export function hiddenOdds(meta: Meta | null | undefined, species: string): number {
  const c = chainOf(meta);
  return c.species === species ? (c.n >= 20 ? 0.3 : c.n >= 10 ? 0.15 : 0) : 0;
}

/** A catch: the chain goes on with the same species, or starts again. Returns the new length. */
export function addCatch(meta: Meta, species: string): number {
  const a = (meta.asdal ??= {});
  const c = chainOf(meta);
  a.chain = c.species === species ? { species, n: c.n + 1 } : { species, n: 1 };
  return a.chain.n;
}
