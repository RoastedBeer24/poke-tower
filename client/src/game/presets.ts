// 팀 프리셋: one list of named teams (Pokemon uids in the external box) on the save, `meta.teamPresets`.
// Every team picker (facilities, World Tournament / Battle House rooms, PvP, practice, the 아스달 adventure
// party) reads and writes this same list; each picker trims a loaded team to its own size and rules.
import type { Meta, Mon } from './types';

export interface TeamPreset { name: string; uids: string[] }

export const PRESET_MAX = 30; // teams kept
export const PRESET_NAME_MAX = 16;
export const PRESET_SIZE_MAX = 6; // the biggest picker (the adventure party)

export const presetsOf = (meta: Meta): TeamPreset[] => meta.teamPresets ?? [];

export interface Trimmed {
  uids: string[];
  /** In the team but no longer in the box (released, traded). */
  missing: number;
  /** In the box but not allowed by this picker's rules. */
  barred: number;
  /** Allowed, but past this picker's size. */
  extra: number;
}

/** A saved team as one picker can use it: Pokemon still in the box, allowed here, at most `size`, in order. */
export function trimPreset(p: TeamPreset | string[], box: Mon[], opts: { size: number; allow?: (m: Mon) => boolean }): Trimmed {
  const out: string[] = [];
  let missing = 0, barred = 0, extra = 0;
  for (const uid of new Set(Array.isArray(p) ? p : p.uids)) {
    const m = box.find(x => x.uid === uid);
    if (!m) missing++;
    else if (opts.allow && !opts.allow(m)) barred++;
    else if (out.length >= opts.size) extra++;
    else out.push(uid);
  }
  return { uids: out, missing, barred, extra };
}

/** Save a team. A team with the same name is replaced (keeping its place); returns which happened. */
export function savePreset(meta: Meta, name: string, uids: string[]): 'new' | 'replaced' | 'full' {
  const list = (meta.teamPresets ??= []);
  const p: TeamPreset = { name: name.trim().slice(0, PRESET_NAME_MAX), uids: [...new Set(uids)].slice(0, PRESET_SIZE_MAX) };
  const at = list.findIndex(x => x.name === p.name);
  if (at >= 0) { list[at] = p; return 'replaced'; }
  if (list.length >= PRESET_MAX) return 'full';
  list.push(p);
  return 'new';
}

export function deletePreset(meta: Meta, index: number) {
  meta.teamPresets = presetsOf(meta).filter((_, i) => i !== index);
}

/** Whatever a save holds in a preset list, as clean presets: string uids without repeats, a name for each,
 *  no team saved twice. Nothing with a Pokemon in it is dropped. */
export function normalizePresets(...lists: unknown[]): TeamPreset[] {
  const out: TeamPreset[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as { name?: unknown; uids?: unknown };
      const uids = Array.isArray(r.uids) ? [...new Set(r.uids.filter((u): u is string => typeof u === 'string' && !!u))] : [];
      if (!uids.length) continue;
      const base = (typeof r.name === 'string' ? r.name.trim() : '').slice(0, PRESET_NAME_MAX) || `팀 ${out.length + 1}`;
      const key = `${base}\u0000${uids.join(',')}`;
      if (seen.has(key)) continue; // the very same team twice
      seen.add(key);
      // Two different teams with one name: number the later one so saving by name never overwrites the wrong one.
      let name = base, n = 2;
      while (out.some(x => x.name === name)) name = `${base.slice(0, PRESET_NAME_MAX - 4)} (${n++})`;
      out.push({ name, uids });
    }
  }
  return out;
}

/** Save migration: the one list cleaned up (saves from before every picker shared it can hold repeats,
 *  unnamed or empty teams). Teams are only merged or renamed, never lost. */
export function migratePresets(meta: Meta) {
  if (meta.teamPresets !== undefined) meta.teamPresets = normalizePresets(meta.teamPresets);
}
