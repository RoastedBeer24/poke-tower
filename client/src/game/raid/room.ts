// 레이드 online: the lobby before a raid and between two of them (pure; ui/multi/raid.ts carries it, ui/screens/RaidRoom.tsx shows it). A room belongs to one opening of one den. Up to four trainers; the free places are bots'.
// The fight itself goes straight between the players (net.ts); here only who sits where, and at the end what each of them did, so that somebody who was reloading then still gets their pay.
import type { PartyMsg, PartyState } from '../../ui/multi/party';
import { cleanTeam } from '../validMon';
import type { Mon } from '../types';
import { denById, denGround } from './dens';
import { isCleared } from './cleared';
import type { Deed } from './score';
import { SEATS } from './fight';

export interface RaidSeat { who: string; name: string; look: 'm' | 'f'; team: Mon[] }
export interface RaidResult { match: string; win: boolean; t: number; shiny: boolean; deeds: Record<string, Deed> }
export interface RaidRoomState extends PartyState {
  den: string; phase: 'lobby' | 'fight'; looks: Record<string, 'm' | 'f'>; teams: Record<string, Mon[]>; ready: Record<string, boolean>; /** what the opening is for each of them as host (owner's rule: the host's odds) */ shiny: Record<string, boolean>;
  match: string; seed: number; crew: RaidSeat[]; /** this raid's boss is shiny */ lucky: boolean; last: RaidResult | null;
}
export const freshRaid = (me: string, name: string, den = ''): RaidRoomState => ({ players: [me], names: { [me]: name }, v: 0, den, phase: 'lobby', looks: {}, teams: {}, ready: {}, shiny: {}, match: '', seed: 1, crew: [], lucky: false, last: null });
export const isOpen = (den: string, now: number) => { const d = denById(den); return !!d && now >= d.from && now < d.to && !isCleared(den); };
/** Why the host can't start yet (null = go). */
export function startBlock(s: RaidRoomState, host: string, here: string[], now: number): string | null {
  if (s.phase !== 'lobby') return '레이드가 진행 중이에요.'; if (!isOpen(s.den, now)) return isCleared(s.den) ? '이미 클리어된 레이드예요.' : '레이드 존이 닫혔어요.'; if (!s.teams[host]?.length) return '함께 갈 포켓몬을 골라 주세요.';
  const wait = s.players.filter(p => p !== host && here.includes(p) && !s.ready[p]); return wait.length ? `${wait.map(p => s.names[p] ?? p).join(', ')}의 준비를 기다리고 있어요.` : null;
}
const num = (v: unknown, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a);
function cleanDeed(x: unknown): Deed | null { const d = x as Deed; if (!d || typeof d !== 'object') return null; return { score: Math.round(num(d.score, 0, 100)), balls: Math.round(num(d.balls, 6, 12)), luck: num(d.luck, 1, 2), dmg: num(d.dmg, 0, 1), shell: num(d.shell, 0, 1), helped: num(d.helped, 0, 9), dodges: num(d.dodges, 0, 999), downs: num(d.downs, 0, 99), stood: num(d.stood, 0, 1), parts: Array.isArray(d.parts) ? d.parts.slice(0, 5).map(p => [String(p[0]).slice(0, 20), num(p[1], 0, 100), num(p[2], 0, 100)] as [string, number, number]) : [] }; }
export function raidRoomStep(st: RaidRoomState, host: string, from: string, d: PartyMsg, here: string[], now: number, rnd = Math.random): RaidRoomState | null {
  const s = structuredClone(st), inn = s.players.includes(from);
  const out = (p: string) => { if (!s.players.includes(p)) return null; s.players = s.players.filter(q => q !== p); delete s.ready[p]; if (s.phase === 'fight' && !s.crew.some(c => s.players.includes(c.who))) s.phase = 'lobby'; return s; };
  switch (d.t) {
    case 'rd-hello': {
      if (typeof d.name === 'string') s.names[from] = d.name.slice(0, 20); s.looks[from] = d.look === 'f' ? 'f' : 'm'; if (typeof d.den === 'string' && d.den === s.den) s.shiny[from] = !!d.shiny;
      if (from === host && !s.den && typeof d.den === 'string' && denById(d.den)) { s.den = d.den; s.shiny[from] = !!d.shiny; }
      if (!inn && s.players.length < SEATS) s.players.push(from); return s;
    }
    case 'rd-luck': if (!inn || d.den !== s.den) return null; s.shiny[from] = !!d.shiny; return s;
    case 'rd-team': { if (!inn) return null; const l = Array.isArray(d.team) && !d.team.length ? [] : cleanTeam(d.team, 3); if (!l) return null; s.teams[from] = l.map(m => ({ ...m, level: 50 })); if (!l.length) s.ready[from] = false; return s; }
    case 'rd-ready': if (!inn || s.phase !== 'lobby') return null; s.ready[from] = !!d.on && !!s.teams[from]?.length; return s;
    case 'rd-start': {
      if (from !== host || startBlock(s, host, here, now)) return null;
      const l = [host, ...s.players.filter(p => p !== host && here.includes(p) && s.teams[p]?.length)].slice(0, SEATS); s.crew = l.map(p => ({ who: p, name: s.names[p] ?? p, look: s.looks[p] ?? 'm', team: s.teams[p]! }));
      s.phase = 'fight'; s.match = Math.floor(rnd() * 2 ** 40).toString(36); s.seed = 1 + Math.floor(rnd() * 2 ** 30); s.lucky = !!s.shiny[host]; s.ready = {}; return s;
    }
    case 'rd-over': {
      if (s.phase !== 'fight' || d.m !== s.match || !s.crew.some(c => c.who === from)) return null; const deeds: Record<string, Deed> = {}; for (const [k, v] of Object.entries((d.deeds ?? {}) as object)) { const q = cleanDeed(v); if (q && s.crew.some(c => c.who === k)) deeds[k] = q; }
      s.phase = 'lobby'; s.last = { match: s.match, win: !!d.win, t: num(d.sec, 0, 600), shiny: s.lucky, deeds }; return s;
    }
    // nobody has the fight any more (all of them reloaded at once)
    case 'rd-lost': if (s.phase !== 'fight' || d.m !== s.match || !inn) return null; s.phase = 'lobby'; return s;
    case 'rd-bye': return out(from);
    case 'rd-gone': return from === host && typeof d.who === 'string' ? out(d.who) : null;
    default: return null;
  }
}
export const validRaid = (x: unknown): x is RaidRoomState => { const s = x as RaidRoomState; return !!s && Array.isArray(s.players) && Array.isArray(s.crew) && s.crew.length <= SEATS && [s.names, s.looks, s.teams, s.ready, s.shiny].every(o => !!o && typeof o === 'object') && ['lobby', 'fight'].includes(s.phase) && typeof s.den === 'string' && typeof s.match === 'string' && typeof s.seed === 'number' && typeof s.v === 'number' && s.crew.every(c => typeof c.who === 'string' && Array.isArray(c.team) && !!cleanTeam(c.team, 3)); };
/** What the fight is made from: the same on every device. */
export const jobOf = (s: RaidRoomState) => { const d = denById(s.den)!; return { den: d, ground: denGround(d.sp, d.zone) }; };
