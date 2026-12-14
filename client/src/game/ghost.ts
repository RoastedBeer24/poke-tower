// 고스트 배틀: asynchronous full-party singles against other players' saved teams (their 고스트 팀, played by the AI).
// Rules (no UI): the team rules (PvP's default: Lv.50, one restricted legendary at most, one 600족 / 준전설 / 희귀, no
// duplicate species or items), the battle config (built again from the saved state after a reload, like
// facility/battle.ts), the NPC stand-in when no ghost can be fetched (offline / none on the server), and the daily TP.
// The screen is ui/screens/Ghost.tsx; the server keeps the ghosts (server/src/index.ts /ghost*, migration 0008).
import type { Meta, Mon } from './types';
import type { ControllerConfig, ControllerOutcome, ControllerSave } from './battle/controller';
import { teamProblem, legendProblem, atLevel } from './facility/rules';
import { makeTeam } from './facility/sets';
import { CLASSES, NAMES, STYLES } from './facility/facility';
import { cleanTeam } from './validMon';
import { applyPassives } from './passives';
import { calcStats, maxPP } from './mon';
import { addTp, carryTp, today } from './tp';
import { Rng } from './rng';

export const GHOST_LEVEL = 50;
export const GHOST_MAX = 6;
/** TP a day from ghost wins; the rest is carried to the next day (`carryTp`, owner's rule for every cap). */
export const GHOST_TP_CAP = 5000;
/** The AI playing a ghost: the strongest facility skill. */
export const GHOST_SKILL = 5;

/** A ghost to fight: another player's (`id` = their account on the server) or an NPC stand-in (`npc`). */
export interface GhostOpp {
  id?: number;
  name: string;
  avatar: string;
  team: Mon[];
  wins?: number;
  losses?: number;
  /** NPC stand-in: its trainer class and sprite. */
  npc?: { title: string; sprite: string; style: (typeof STYLES)[number] };
}
/** A ghost battle in progress (`slot.ghostBattle`): saved at every request, its end saved the moment it ends. */
export interface GhostBattle {
  opp: GhostOpp;
  team: Mon[];
  save?: ControllerSave;
  ended?: { o: ControllerOutcome; after: Mon[] };
}
/** `meta.ghost`: my registered team (box uids), what was last uploaded, my record against ghosts, today's TP. */
export interface GhostMeta {
  uids?: string[];
  sent?: string; // fingerprint of the team last uploaded (re-sent when the box Pokemon change)
  wins?: number;
  losses?: number;
  streak?: number;
  daily?: { day: number; tp: number };
}

/** Why a team can't be a ghost team (or fight one), or null. */
export function ghostProblem(mons: Mon[]): string | null {
  if (!mons.length) return '포켓몬을 한 마리 이상 골라 주세요.';
  if (mons.length > GHOST_MAX) return `포켓몬은 ${GHOST_MAX}마리까지 등록할 수 있어요.`;
  return legendProblem(mons, 'one') ?? teamProblem(mons, mons.length, 'one');
}

/** The battle copy of a team: Lv.50, fully healed, no owner tag. */
export const ghostCopy = (mons: Mon[]): Mon[] => mons.map(m => { const c = atLevel(m, GHOST_LEVEL); delete c.owner; return c; });

/** My registered team as it fights (box Pokemon at Lv.50 with my unlocked passives). Missing / trial ones are left out. */
export function myGhostTeam(meta: Meta): Mon[] {
  const box = meta.storage?.mons ?? [];
  const mons = (meta.ghost?.uids ?? []).map(u => box.find(m => m.uid === u)).filter((m): m is Mon => !!m && m.trialDay === undefined);
  const out = ghostCopy(mons);
  applyPassives(meta, out);
  return out;
}
/** A short fingerprint of a team (to see whether the uploaded copy is out of date). */
export function teamPrint(team: Mon[]): string {
  const s = JSON.stringify(team.map(m => [m.species, m.ability, m.item, m.nature, m.teraType, m.moves.map(x => x.id), m.evs, m.passive, m.shiny, m.nickname]));
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return `${team.length}:${(h >>> 0).toString(36)}`;
}

/** A ghost fetched from the server: cleaned like any team from another device, at Lv.50; null if it breaks the rules. */
export function ghostFromServer(g: { id: number; name: string; avatar: string; team: unknown; wins?: number; losses?: number }): GhostOpp | null {
  const team = cleanTeam(g.team, GHOST_MAX);
  if (!team) return null;
  const copy = ghostCopy(team);
  if (ghostProblem(copy)) return null;
  const name = String(g.name ?? '').slice(0, 12) || '트레이너';
  return { id: g.id, name, avatar: /^[a-z0-9_]{1,24}$/.test(g.avatar ?? '') ? g.avatar : '', team: copy, wins: g.wins, losses: g.losses };
}

/** The NPC stand-in (offline, or no ghost on the server): a strong facility team of six and a generated trainer. */
export function npcGhost(seed: number): GhostOpp {
  const rng = new Rng(seed * 7919 + 4111);
  const [title, sprite] = rng.pick(CLASSES);
  return { name: rng.pick(NAMES), avatar: '', team: makeTeam(rng, GHOST_MAX, 3, GHOST_LEVEL), npc: { title, sprite, style: rng.pick(STYLES) } };
}

/** The trainer sprite of a ghost: the protagonist the player chose, else a stand-in. */
export const ghostSprite = (o: GhostOpp) => o.npc?.sprite ?? (/^hero_[mf]/.test(o.avatar) ? o.avatar.replace(/_ms$/, '') : 'ace_trainer_m');

/** Start a battle against `opp` with `team` (my battle copies; the first one leads). */
export const startGhost = (opp: GhostOpp, team: Mon[]): GhostBattle => ({ opp: structuredClone(opp), team: structuredClone(team) });

/** Both teams and the controller config, from the saved state alone (the same after a reload). */
export function ghostBattle(st: GhostBattle): { p1: Mon[]; p2: Mon[]; cfg: ControllerConfig } {
  const p1 = st.team.map(m => ({ ...m, owner: 'me' as string | undefined }));
  const p2 = st.opp.team.map(m => ({ ...m, hp: calcStats(m).hp, status: undefined, moves: m.moves.map(x => ({ id: x.id, pp: maxPP(x.id) })) }));
  const o = st.opp;
  const cfg: ControllerConfig = {
    canForfeit: true,
    p1,
    p2,
    kind: 'trainer',
    gimmicks: { mega: true, z: true, dmax: true, tera: true },
    enemyGimmicks: true,
    ai: { p2: GHOST_SKILL },
    aiStyle: { p2: o.npc?.style ?? 'balanced' },
    trainers: { p2: { name: o.name, title: o.npc ? `${o.npc.title} (NPC)` : '고스트', sprite: ghostSprite(o), avatar: o.npc ? undefined : o.avatar } },
    resume: st.save,
  };
  return { p1, p2, cfg };
}

/** TP for beating a ghost: 100 for each of its Pokemon. */
export const ghostWinTp = (opp: GhostOpp) => 100 * opp.team.length;
/** TP still payable today. */
export function ghostTpLeft(meta: Meta, day = today()): number {
  const d = meta.ghost?.daily;
  return Math.max(0, GHOST_TP_CAP - (d && d.day === day ? d.tp : 0));
}
/** Note a finished battle in `meta.ghost` and pay a win (cut at the daily cap, the rest carried). Returns TP paid now. */
export function settleGhost(meta: Meta, opp: GhostOpp, won: boolean, day = today()): { paid: number; carried: number } {
  const g = (meta.ghost ??= {});
  if (won) { g.wins = (g.wins ?? 0) + 1; g.streak = (g.streak ?? 0) + 1; } else { g.losses = (g.losses ?? 0) + 1; g.streak = 0; }
  if (!won) return { paid: 0, carried: 0 };
  const want = ghostWinTp(opp);
  const paid = Math.min(want, ghostTpLeft(meta, day));
  if (!g.daily || g.daily.day !== day) g.daily = { day, tp: 0 };
  g.daily.tp += paid;
  if (paid) addTp(meta, paid, 'ghost');
  if (want > paid) carryTp(meta, 'ghost', want - paid);
  return { paid, carried: want - paid };
}
