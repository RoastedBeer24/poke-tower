// 스카우트 (Pokémon Champions style recruiting): the scout desk in the tower lobby shows a few candidates a day. Each can
// be tried for free for the rest of the day (a loan in the box, gone the next day) or signed for good for SCOUT_TP.
// Candidates are the same on every device (seeded by the day and the save's own salt).
import type { Meta, Mon } from './types';
import { Rng } from './rng';
import { makeSet, poolFor } from './facility/sets';
import { limited } from './facility/rules';
import { storageOf, deposit, boxFull } from './storage';
import { today, payTp } from './tp';

export const SCOUT_TP = 2500;
export const SCOUT_COUNT = 6;
/** Strength tiers of the day's candidates (`sets.ts` TIERS): mostly mid, one strong. */
const SLOTS = [1, 1, 2, 2, 2, 3];

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

export interface ScoutState { day: number; signed: string[]; tried: string[] }
export function scoutOf(meta: Meta, day = today()): ScoutState {
  if (!meta.scout || meta.scout.day !== day) meta.scout = { day, signed: [], tried: [] };
  return meta.scout;
}

/** Today's candidates (fresh Mon objects; uids are stable for the day). */
export function candidates(meta: Meta, day = today()): Mon[] {
  const rng = new Rng(hash(`${day}:${meta.scoutSalt ?? 0}`)); // the salt is set once by the scout desk (Scout.tsx)
  const out: Mon[] = [];
  let rare = false;
  for (let i = 0; i < SCOUT_COUNT; i++) {
    const pool = poolFor(SLOTS[i]).filter(id => !out.some(m => m.species === id) && (!rare || !limited(id)));
    const id = rng.pick(pool);
    if (limited(id)) rare = true;
    const m = makeSet(rng, id, 50);
    m.uid = `scout-${day}-${i}-${id}`;
    m.item = undefined;
    m.rec = { ...m.rec, from: '스카우트' };
    out.push(m);
  }
  return out;
}

export type ScoutResult = { ok: true } | { ok: false; why: string };

/** Borrow a candidate for today (free, once per candidate). */
export function tryOut(meta: Meta, m: Mon): ScoutResult {
  const s = scoutOf(meta);
  if (s.tried.includes(m.species) || s.signed.includes(m.species)) return { ok: false, why: '이미 데려온 포켓몬이에요.' };
  if (boxFull(storageOf(meta))) return { ok: false, why: '박스가 가득 찼어요.' };
  const c = { ...structuredClone(m), uid: `${m.uid}-t`, trialDay: s.day };
  deposit(meta, [c]);
  s.tried.push(m.species);
  return { ok: true };
}

/** Sign a candidate for good. A trial copy in the box becomes the signed one (keeping what was done with it). */
export function sign(meta: Meta, m: Mon): ScoutResult {
  const s = scoutOf(meta);
  if (s.signed.includes(m.species)) return { ok: false, why: '이미 영입한 포켓몬이에요.' };
  const st = storageOf(meta);
  const trial = st.mons.find(x => x.trialDay !== undefined && x.uid === `${m.uid}-t`);
  if (!trial && boxFull(st)) return { ok: false, why: '박스가 가득 찼어요.' };
  if (!payTp(meta, SCOUT_TP)) return { ok: false, why: 'TP가 모자라요.' };
  if (trial) delete trial.trialDay;
  else deposit(meta, [structuredClone(m)]);
  s.signed.push(m.species);
  return { ok: true };
}

/** Sign the trial Pokemon `uid` from the box (as it is now). */
export function signTrial(meta: Meta, uid: string): ScoutResult {
  const s = scoutOf(meta);
  const trial = storageOf(meta).mons.find(x => x.uid === uid && x.trialDay !== undefined);
  if (!trial) return { ok: false, why: '체험 기간이 끝났어요.' };
  if (!payTp(meta, SCOUT_TP)) return { ok: false, why: 'TP가 모자라요.' };
  delete trial.trialDay;
  if (!s.signed.includes(trial.species)) s.signed.push(trial.species);
  return { ok: true };
}
