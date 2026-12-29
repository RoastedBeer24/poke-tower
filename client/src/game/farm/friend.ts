// 친구 농장: what a friend sees of a farm (sent to the server, checked on both ends), the friend's farm made alive again on this device (the same engine runs it), a friend's plan copied, and 일손 보내기 (a Pokemon lent for a day).
import type { Meta, Mon } from '../types';
import { CROPS, DECOR, HOUSE_LEVELS, homeOf, pondFish, type CropId, type GoodId, type HomeSave } from '../home';
import { species } from '../dex';
import { Rng } from '../rng';
import { BUILDS, BUILD_IDS, ZONE_CELLS, ZONE_IDS, linesOf } from './build';
import { cropOf, lineAt, log, newLine } from './engine';
import { farmOf, newFarm, setCrewRaw } from './farm';
import { newId } from './orders';
import { lotKey, put } from './goods';
import { HOUR } from './time';
import type { BuildId, Cell, FarmCfg, FarmSave, Grade, Line, Preset, ZoneId } from './types';
import { skillsOf } from './work';

export interface FriendMon { sp: string; shiny: boolean; name: string; ab: string }
export interface FriendLine { c: string[]; m: 'fixed' | 'turn' | 'season'; f: Line['f'] }
export interface FarmView {
  v: 2; level: number; placed: { id: string; map: string; x: number; y: number; f?: 1 }[]; pond: { species: string; shiny: boolean }[];
  xp: number; zones: number; build: Record<string, [number, number, number]>; /** a zone's 24 cells: '' or `state:crop:stage` */ cells: Record<string, string[]>; lines: Record<string, FriendLine[]>; crew: FriendMon[]; barn: FriendMon[];
}
const monOf = (m: Mon): FriendMon => ({ sp: m.species, shiny: !!m.shiny, name: (m.nickname ?? '').slice(0, 20), ab: m.ability });
export function farmView(meta: Meta): FarmView {
  const h = homeOf(meta), f = farmOf(meta), box = new Map((meta.storage?.mons ?? []).map(m => [m.uid, m])), mons = (l: { u: string }[]) => l.map(w => box.get(w.u)).filter((m): m is Mon => !!m).map(monOf), cells: FarmView['cells'] = {}, lines: FarmView['lines'] = {}, build: FarmView['build'] = {};
  for (const z of ZONE_IDS) { if (f.cells[z]) cells[z] = f.cells[z]!.map(c => (c.s ? `${c.s}:${c.c ?? ''}:${c.st ?? 0}` : '')); if (f.cfg.lines[z]) lines[z] = Array.from({ length: linesOf(f, z) }, (_, l) => { const L = lineAt(f.cfg, z, l); return { c: [...new Set(L.c.map(s => cropOf(f, s)).filter((c): c is CropId => !!c))].slice(0, 8), m: L.m, f: L.f }; }); }
  for (const b of BUILD_IDS) { const s = f.build[b]; if (s) build[b] = [s.lv, s.x, s.y]; }
  return { v: 2, level: h.level, placed: h.placed.slice(0, 300).map(p => ({ id: p.id, map: p.map, x: p.x, y: p.y, ...(p.f ? { f: 1 as const } : {}) })), pond: pondFish(meta), xp: Math.round(f.xp), zones: f.zones, build, cells, lines, crew: mons(f.crew), barn: mons(f.barn) };
}
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v), int = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const mons = (l: unknown, max: number): FriendMon[] => (Array.isArray(l) ? l.slice(0, max).filter((m): m is FriendMon => obj(m) && typeof m.sp === 'string' && species(m.sp).exists && typeof m.ab === 'string').map(m => ({ sp: species(m.sp).id, shiny: m.shiny === true, name: String(m.name ?? '').slice(0, 20), ab: m.ab.slice(0, 30) })) : []);
/** Whatever the server holds, made sane (null = no new farm there). */
export function cleanFarmView(x: unknown): FarmView | null {
  if (!obj(x) || x.v !== 2 || !int(x.level, 0, HOUSE_LEVELS.length - 1) || !int(x.zones, 1, 8)) return null; const build: FarmView['build'] = {}, cells: FarmView['cells'] = {}, lines: FarmView['lines'] = {};
  if (obj(x.build)) for (const b of BUILD_IDS) { const p = x.build[b]; if (Array.isArray(p) && int(p[0], 1, 4) && int(p[1], 0, 68) && int(p[2], 0, 39)) build[b] = [Math.min(p[0], Math.max(BUILDS[b].steps.length, 3)), p[1], p[2]]; }
  for (const z of ZONE_IDS) {
    const c = obj(x.cells) ? x.cells[z] : null; if (Array.isArray(c)) cells[z] = c.slice(0, ZONE_CELLS).map(s => (typeof s === 'string' && /^[1-4]:[a-z]{0,16}:[0-2]$/.test(s) && (s.split(':')[1] === '' || s.split(':')[1]! in CROPS) ? s : ''));
    const l = obj(x.lines) ? x.lines[z] : null; if (Array.isArray(l)) lines[z] = l.slice(0, 4).map(q => ({ c: obj(q) && Array.isArray(q.c) ? q.c.filter((k): k is string => typeof k === 'string' && k in CROPS && !CROPS[k as CropId].mutant).slice(0, 8) : [], m: obj(q) && (q.m === 'turn' || q.m === 'season') ? q.m : 'fixed', f: obj(q) && (q.f === 'basic' || q.f === 'deluxe' || q.f === 'dear') ? q.f : 'none' }));
  }
  const placed = Array.isArray(x.placed) ? x.placed.filter((p): p is FarmView['placed'][number] => obj(p) && typeof p.id === 'string' && p.id in DECOR && typeof p.map === 'string' && int(p.x, 0, 99) && int(p.y, 0, 99)).slice(0, 300) : [];
  const pond = Array.isArray(x.pond) ? x.pond.filter((p): p is { species: string; shiny: boolean } => obj(p) && typeof p.species === 'string' && species(p.species).exists).slice(0, 6).map(p => ({ species: p.species, shiny: p.shiny === true })) : [];
  return { v: 2, level: x.level, placed, pond, xp: int(x.xp, 0, 1e8) ? x.xp : 0, zones: x.zones, build, cells, lines, crew: mons(x.crew, 16), barn: mons(x.barn, 8) };
}
/** The friend's farm as a save of its own, never stored: the town draws and runs it like one's own. */
export function visitMeta(v: FarmView, now = Date.now()): Meta {
  const f = newFarm(now, 77), at = (i: number): FarmSave['t'] => now + (0.3 + ((i * 37) % 100) / 60) * HOUR; f.zones = v.zones; f.xp = v.xp; f.build = {};
  for (const b in v.build) { const [lv, x, y] = v.build[b]!; f.build[b as BuildId] = { lv, x, y }; }
  for (const z in v.cells) f.cells[z as ZoneId] = v.cells[z]!.map((s, i): Cell => { if (!s) return { s: 0 }; const [a, c, st] = s.split(':'), n = Number(a) as Cell['s']; return n >= 2 && c ? { s: n, c: c as CropId, st: Number(st) as 0 | 1 | 2, ...(n === 2 ? { u: at(i) } : {}) } : { s: 1 }; });
  f.cfg.lines = linesOfView(v); for (const c in CROPS) f.seeds[c as CropId] = 500; f.bowl = 12;
  const box: Mon[] = [...v.crew, ...v.barn].map((m, i) => ({ uid: `v${i}`, species: m.sp, shiny: m.shiny, ability: m.ab, nickname: m.name || undefined, moves: [], level: 50 }) as unknown as Mon), meta = { home: { ...homeOf({} as Meta), level: v.level, placed: v.placed } as HomeSave, farm: f, storage: { mons: box, capacity: 99 }, tp: 0, caught: [] } as unknown as Meta;
  setCrewRaw(f, v.crew.map((_, i) => `v${i}`)); f.barn = v.barn.map((_, i) => ({ u: `v${v.crew.length + i}`, d: 0 })); return meta;
}
const linesOfView = (v: FarmView): FarmCfg['lines'] => { const o: FarmCfg['lines'] = {}; for (const z in v.lines) { const l = v.lines[z]!; o[z as ZoneId] = Array.from({ length: 4 }, (_, i) => ({ ...newLine(), ...(l[i] ? { c: l[i]!.c as CropId[], m: l[i]!.m, f: l[i]!.f } : {}) })); } return o; };
/** Their lines as a preset of mine (everything else stays as I have it); nothing changes until it is used. */
export function copyPlan(meta: Meta, owner: string, v: FarmView): '' | string {
  const f = farmOf(meta); if (!Object.values(v.lines).some(l => l.some(x => x.c.length))) return '아직 아무것도 심지 않은 농장이에요.'; if (f.presets.length >= 8) return '프리셋이 가득 찼어요. 규칙 · 일정에서 하나를 지워 주세요.';
  const p: Preset = { id: newId(), name: `${owner}의 밭`.slice(0, 20), at: Date.now(), cfg: { ...structuredClone(f.cfg), lines: { ...structuredClone(f.cfg.lines), ...linesOfView(v) } } }; f.presets.push(p); f.act = Math.max(f.act ?? 0, f.t); return '';
}

// ---------- 일손 보내기 ----------
export const HAND_MS = 24 * HOUR, GUESTS = 3;
export interface Hand { sp: string; shiny: boolean; name: string; ab: string; mv: string[] }
export const handOf = (m: Mon): Hand => ({ ...monOf(m), mv: m.moves.map(x => (typeof x === 'string' ? x : (x as { id: string }).id)).slice(0, 4) });
/** What it may bring back: the crops growing there. */
export const cropsOfView = (v: FarmView): CropId[] => [...new Set([...Object.values(v.lines).flatMap(l => l.flatMap(x => x.c)), ...Object.values(v.cells).flatMap(l => l.map(s => s.split(':')[1] ?? ''))])].filter((c): c is CropId => !!c && c in CROPS);
export const handAway = (f: FarmSave) => (f.lent ? new Set([f.lent.u]) : new Set<string>());
export function lend(meta: Meta, m: Mon, to: string, crops: CropId[], now = Date.now()) { const f = farmOf(meta); f.lent = { u: m.uid, to, t: now, end: now + HAND_MS, c: crops.slice(0, 6) }; f.crew = f.crew.filter(w => w.u !== m.uid); f.barn = f.barn.filter(b => b.u !== m.uid); f.act = Math.max(f.act ?? 0, f.t); log(f, now, 'gift', undefined, `${to}님의 농장에 일손을 보냈다.`); }
/** It comes home with some of what grows there. */
export function handBack(meta: Meta, f: FarmSave, now: number): string | null {
  const l = f.lent; if (!l || now < l.end) return null; f.lent = null; const m = (meta.storage?.mons ?? []).find(x => x.uid === l.u), s = m ? Math.max(...Object.values(skillsOf(m))) : 1, R = new Rng(l.t % 2147483647), pool: GoodId[] = l.c.length ? l.c : ['potato'], got = new Map<GoodId, number>();
  for (let i = 0; i < 8 + 3 * s; i++) { const g = pool[Math.floor(R.next() * pool.length)]!, q: Grade = R.next() < 0.06 ? 2 : R.next() < 0.25 ? 1 : 0; put(f.farm, lotKey(g, q), 1); got.set(g, (got.get(g) ?? 0) + 1); }
  const text = `${l.to}님의 농장에서 일손이 돌아왔다. ${[...got].map(([g, n]) => `${CROPS[g as CropId]?.name ?? g} ${n}개`).join(', ')}를 받아 왔다.`; log(f, now, 'gift', undefined, text); return text;
}
/** Helping hands that came in (the inbox of the home): workers for a day beside one's own. */
export function takeHands(meta: Meta, list: { id: number; from: string; at: number; hand?: unknown }[], now = Date.now()): string[] {
  const f = farmOf(meta), names: string[] = [];
  for (const h of list) { const x = h.hand as Hand | undefined; if (!obj(x) || typeof x.sp !== 'string' || !species(x.sp).exists || h.at < now - 3 * HAND_MS) continue; const id = `g${h.id}`; if (f.guests?.some(g => g.u === id) || (f.guests?.length ?? 0) >= GUESTS) continue;
    (f.guests ??= []).push({ u: id, from: h.from.slice(0, 40), end: now + HAND_MS, sp: species(x.sp).id, shiny: x.shiny === true, name: String(x.name ?? '').slice(0, 20), ab: String(x.ab ?? '').slice(0, 30), mv: Array.isArray(x.mv) ? x.mv.filter(q => typeof q === 'string').slice(0, 4) : [] }); setCrewRaw(f, f.crew.map(w => w.u)); log(f, now, 'gift', undefined, `${h.from}님이 보낸 일손이 도착했다. 하루 동안 함께 일한다.`); names.push(h.from); }
  return names;
}
export const guestMon = (g: NonNullable<FarmSave['guests']>[number]): Mon => ({ uid: g.u, species: g.sp, shiny: g.shiny, nickname: g.name || undefined, ability: g.ab, moves: g.mv, level: 50 }) as unknown as Mon;
