// Open 레이드 lobbies other players in town told of (multi/raid.ts `tellTown`, every few seconds): shown at the den and, once each, as a notice to whoever is in the same place. Small on purpose: the town reads it.
export interface RaidCall { den: string; code: string; name: string; n: number; at: number }
const calls = new Map<string, RaidCall>(), told = new Set<string>();
const KEEP = 14_000;
/** A word of a lobby; answers whether it is a new one. */
export function hearCall(from: string, d: { den?: unknown; code?: unknown; name?: unknown; n?: unknown }, now = Date.now()): RaidCall | null {
  if (typeof d.den !== 'string' || typeof d.code !== 'string' || !/^[A-Z0-9]{4,8}$/.test(d.code) || typeof d.n !== 'number') return null;
  if (d.n < 1 || d.n > 3) { calls.delete(from); return null; }
  const c = { den: d.den.slice(0, 40), code: d.code, name: String(d.name ?? from).slice(0, 20), n: d.n, at: now }; calls.set(from, c); if (told.has(d.code)) return null; told.add(d.code); return c;
}
export const callsAt = (den: string, now = Date.now()) => [...calls.values()].filter(c => c.den === den && now - c.at < KEEP);
export const zoneOfCall = (den: string) => den.slice(0, den.lastIndexOf(':'));
