// Pokemon sent by another player's device (PvP teams, house partners, rival races, 운빨 rooms, trades): the host only
// takes ones the simulator can run and that keep the game's limits, so a broken or edited client can't send a
// level 999 Pokemon, made-up moves or 252 EVs in every stat.
import { Dex, NATURES, TYPES, toID } from './dex';
import type { Mon, Stats } from './types';
import { cleanSeals } from './seals';

const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const int = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : dflt);

/** A clean copy of one sent Pokemon, or null when it can't be battled with. */
export function cleanMon(raw: unknown): Mon | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<Mon>;
  const sp = Dex.species.get(str(m.species));
  if (!sp.exists || sp.isNonstandard === 'Custom' || sp.isNonstandard === 'CAP' || !str(m.uid)) return null;
  const moves = (Array.isArray(m.moves) ? m.moves : [])
    .map(x => (x && typeof x === 'object' ? toID(str((x as { id?: unknown }).id)) : ''))
    .filter((id, i, a) => id && Dex.moves.get(id).exists && a.indexOf(id) === i)
    .slice(0, 4);
  if (!moves.length) return null;
  const evs = {} as Stats;
  let left = 516; // the most 66 stat points can give (32 + 32 + 2: 252 + 252 + 12)
  for (const k of STATS) { const v = Math.min(left, int(m.evs?.[k], 0, 252, 0)); evs[k] = v; left -= v; }
  const level = int(m.level, 1, 100, 50);
  const ability = Dex.abilities.get(str(m.ability)).exists ? toID(str(m.ability)) : toID(sp.abilities[0]);
  const item = m.item && Dex.items.get(str(m.item)).exists ? toID(str(m.item)) : undefined;
  const nature = (NATURES as string[]).includes(toID(str(m.nature))) ? toID(str(m.nature)) : 'serious';
  const tera = [...TYPES, 'Stellar'].find(t => toID(t) === toID(str(m.teraType))) ?? sp.types[0]!;
  return {
    ...m,
    uid: str(m.uid).slice(0, 40),
    species: sp.id,
    nickname: m.nickname ? str(m.nickname).slice(0, 12) : undefined,
    level,
    exp: int(m.exp, 0, 1e9, 0),
    nature,
    ability,
    item,
    moves: moves.map(id => ({ id, pp: int((m.moves as { id: string; pp?: unknown }[]).find(x => toID(str(x?.id)) === id)?.pp, 0, 64, Dex.moves.get(id).pp) })),
    evs,
    hp: int(m.hp, 0, 9999, 9999),
    teraType: tera,
    gender: m.gender === 'M' || m.gender === 'F' ? m.gender : 'N',
    shiny: !!m.shiny,
    gmax: m.gmax && sp.canGigantamax ? true : undefined,
    seals: cleanSeals(m.seals),
    status: ['brn', 'par', 'slp', 'frz', 'psn', 'tox'].includes(str(m.status)) ? m.status : undefined,
  } as Mon;
}

/** A clean team of at most `max` Pokemon, or null when any member is broken (the whole message is ignored then). */
export function cleanTeam(raw: unknown, max: number): Mon[] | null {
  if (!Array.isArray(raw) || !raw.length) return null;
  const out: Mon[] = [];
  for (const r of raw.slice(0, max)) { const m = cleanMon(r); if (!m) return null; out.push(m); }
  return out;
}
