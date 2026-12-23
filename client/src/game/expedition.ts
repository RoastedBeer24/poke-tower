// 포켓몬 파견 원정 (2026-12): send three box Pokemon to a place for 1 / 4 / 8 real hours; they come back with what that
// place has. Pokemon whose types suit the place bring more (`fitOf`). The haul is a pure function of the trip (its id and
// members), so every device works out the same thing; `got` (saveSync 'set') makes sure a trip is collected once.
// Pokemon on a trip can still battle (owner's call: nothing in the box is locked); a Pokemon is on one trip at a time.
import type { Meta, Mon } from './types';
import { Rng } from './rng';
import { species, koSpecies } from './dex';
import { eun } from './battle/josa';
import { forgeOf, ORES, type Ore } from './forge';
import { homeOf, giveItem, CROPS, farmLevel, GOOD_NAME, type CropId, type GoodId } from './home';
import { HELD, itemName } from './items';
import { addPieces } from './tickets';
import { noteDiary } from './diary';
import { noteStat } from './stats';
import { storageOf } from './storage';

export type PlaceId = 'ridge' | 'forest' | 'reef' | 'sky' | 'ruins';
export interface PlaceDef { id: PlaceId; name: string; icon: string; types: string[]; what: string }
export const PLACES: Record<PlaceId, PlaceDef> = {
  ridge: { id: 'ridge', name: '바위 산맥', icon: '⛰️', types: ['Rock', 'Ground', 'Steel', 'Fighting'], what: '철 · 구리 · 석탄, 가끔 은 · 금 · 보석' },
  forest: { id: 'forest', name: '깊은 숲', icon: '🌲', types: ['Grass', 'Bug', 'Poison', 'Normal'], what: '작물 씨앗, 달콤한꿀, 큰뿌리' },
  reef: { id: 'reef', name: '해저 동굴', icon: '🌊', types: ['Water', 'Ice', 'Dragon'], what: '진주, 화산석 · 월장석' },
  sky: { id: 'sky', name: '하늘 섬', icon: '☁️', types: ['Flying', 'Psychic', 'Fairy', 'Electric'], what: '스카우트 티켓 조각' },
  ruins: { id: 'ruins', name: '고대 유적', icon: '🏛️', types: ['Ghost', 'Dark', 'Fire'], what: '금구슬, 가끔 지닌 물건' },
};
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
/** Trip lengths in hours and how much each brings (longer = a little less per hour). */
export const LENGTHS: { h: number; mult: number }[] = [{ h: 1, mult: 1 }, { h: 4, mult: 3.5 }, { h: 8, mult: 6 }];
export const TRIP_SLOTS = 3, TEAM = 3;

export interface Trip { id: string; place: PlaceId; uids: string[]; sp: string[]; start: number; h: number }
export interface ExpeditionSave { trips?: Record<string, Trip>; got?: string[] }
export const expOf = (meta: Meta): ExpeditionSave => (meta.expedition ??= {});

export const tripEnd = (t: Trip) => t.start + t.h * 3600_000;
/** Trips not collected yet (finished or not). */
export function activeTrips(meta: Meta): Trip[] {
  const e = expOf(meta), got = new Set(e.got ?? []);
  return Object.values(e.trips ?? {}).filter(t => !got.has(t.id)).sort((a, b) => a.start - b.start);
}
export const busyUids = (meta: Meta) => new Set(activeTrips(meta).flatMap(t => t.uids));
export const readyTrips = (meta: Meta, now = Date.now()) => activeTrips(meta).filter(t => tripEnd(t) <= now);

/** 0-1 how well a Pokemon suits a place: 1 = one of its types fits. */
export const monFit = (sp: string, place: PlaceId) => (species(sp).types.some(t => PLACES[place].types.includes(t)) ? 1 : 0.35);
/** The team's fit 0-3. */
export const fitOf = (sps: string[], place: PlaceId) => sps.reduce((a, s) => a + monFit(s, place), 0);

export function tripBlock(meta: Meta, place: PlaceId, uids: string[], h: number): string {
  if (!PLACES[place]) return '그런 곳은 없어요.';
  if (!LENGTHS.some(l => l.h === h)) return '원정 시간을 골라 주세요.';
  if (uids.length !== TEAM || new Set(uids).size !== TEAM) return `포켓몬 ${TEAM}마리를 골라 주세요.`;
  if (activeTrips(meta).length >= TRIP_SLOTS) return `원정은 한 번에 ${TRIP_SLOTS}팀까지 보낼 수 있어요.`;
  const box = storageOf(meta).mons, busy = busyUids(meta);
  for (const u of uids) {
    const m = box.find(x => x.uid === u);
    if (!m) return '박스에 없는 포켓몬이 있어요.';
    if (m.trialDay != null) return '체험 중인 포켓몬은 원정을 보낼 수 없어요.';
    if (busy.has(u)) return `${eun(koSpecies(m.species))} 이미 원정 중이에요.`;
  }
  return '';
}

export function startTrip(meta: Meta, place: PlaceId, uids: string[], h: number, now = Date.now()): Trip | null {
  if (tripBlock(meta, place, uids, h)) return null;
  const box = storageOf(meta).mons;
  const t: Trip = { id: `${now.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, place, uids: [...uids], sp: uids.map(u => box.find(m => m.uid === u)!.species), start: now, h };
  (expOf(meta).trips ??= {})[t.id] = t;
  return t;
}

export type Haul = { ore: Partial<Record<Ore, number>>; items: [string, number][]; held: string[]; pieces: number };
const seedOf = (id: string) => { let x = 2166136261; for (const c of id) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
/** What a trip brings back: the same on every device. */
export function haulOf(t: Trip, farmLv = 1): Haul {
  const rng = new Rng(seedOf(t.id));
  const mult = LENGTHS.find(l => l.h === t.h)?.mult ?? 1;
  const u = mult * (0.4 + 0.2 * fitOf(t.sp, t.place)); // 0.47-1.0 per hour-unit
  const n = (x: number) => { const f = Math.floor(x); return f + (rng.chance(x - f) ? 1 : 0); };
  const h: Haul = { ore: {}, items: [], held: [], pieces: 0 };
  const add = (k: string, c: number) => { if (c > 0) { const r = h.items.find(x => x[0] === k); if (r) r[1] += c; else h.items.push([k, c]); } };
  switch (t.place) {
    case 'ridge': {
      h.ore = { iron: n(7 * u), copper: n(7 * u), coal: n(8 * u), silver: n(1.2 * u), gold: n(0.5 * u), gem: n(0.15 * u) };
      break;
    }
    case 'forest': {
      const crops = (Object.values(CROPS)).filter(c => !c.berry && !c.mutant && c.level <= Math.max(3, farmLv));
      for (let i = n(5 * u); i > 0; i--) add(`seed:${rng.pick(crops).id as CropId}`, 1);
      add('good:honey', n(1.5 * u));
      add('good:bigroot', n(0.4 * u));
      break;
    }
    case 'reef': {
      add('good:pearl', n(6 * u));
      h.ore = { magma: n(0.6 * u), moon: n(0.6 * u) };
      break;
    }
    case 'sky': {
      h.pieces = n(1.3 * u);
      add('good:pearl', n(2 * u));
      break;
    }
    case 'ruins': {
      add('good:nugget', n(1.4 * u));
      for (let i = n(0.25 * u); i > 0; i--) h.held.push(rng.pick(HELD));
      break;
    }
  }
  for (const k of Object.keys(h.ore) as Ore[]) if (!h.ore[k]) delete h.ore[k];
  return h;
}

export function haulText(h: Haul): string {
  const parts = [
    ...Object.entries(h.ore).map(([k, v]) => `${ORES[k as Ore].name} ${v}`),
    ...h.items.map(([k, v]) => `${itemNameOf(k)} ${v}`),
    ...h.held.map(itemName),
    ...(h.pieces ? [`티켓 조각 ${h.pieces}`] : []),
  ];
  return parts.length ? parts.join(', ') : '빈손';
}
const itemNameOf = (k: string) => (k.startsWith('seed:') ? `${CROPS[k.slice(5) as CropId]?.name ?? '?'} 씨앗` : k.startsWith('good:') ? GOOD_NAME[k.slice(5) as GoodId] ?? k : k);

/** Take a finished trip's haul (once). Returns the haul, or null when it isn't back or was taken. */
export function collectTrip(meta: Meta, id: string, now = Date.now()): Haul | null {
  const e = expOf(meta), t = e.trips?.[id];
  if (!t || (e.got ?? []).includes(id) || tripEnd(t) > now) return null;
  const home = homeOf(meta);
  const hl = haulOf(t, farmLevel(home.xp ?? 0));
  const ore = forgeOf(meta).ore;
  for (const [k, v] of Object.entries(hl.ore)) ore[k as Ore] = (ore[k as Ore] ?? 0) + v!;
  for (const [k, v] of hl.items) giveItem(home, k as never, v); // a full bag + shed: the rest is lost, like any gift
  const bag = (meta.itemBag ??= {});
  for (const k of hl.held) bag[k] = (bag[k] ?? 0) + 1;
  if (hl.pieces) addPieces(meta, hl.pieces, '원정');
  e.got = [...(e.got ?? []), id];
  delete e.trips![id];
  const box = storageOf(meta).mons;
  for (const u of t.uids) { const m = box.find(x => x.uid === u); if (m) noteDiary(m as Mon, 'trip', t.place); }
  noteStat(meta, 'trip');
  return hl;
}

/** Keep the record bounded: `got` ids of trips that are gone (kept 60, newest last). */
export function tidyExpedition(meta: Meta) {
  const e = meta.expedition;
  if (!e?.got || e.got.length <= 60) return;
  e.got = e.got.slice(-60);
}
