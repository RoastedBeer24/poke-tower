// 자전거 (owner's pick 4, 2026-12): Emerald's two bikes from 자전거 가게 (Mauville's bike shop, back in the plaza), each bought
// with TP. 마하자전거 (Mach Bike) = the fastest way to get about; 더트자전거 (Acro Bike) = a little slower, but it hops over the
// field obstacles (game/obstacles.ts) instead of going round them. Ridden outdoors only (not on the home maps, not indoors);
// the bike key (keymap 'bike', B) or the X menu gets on / off. Sprites: HGSS's own bike frames dressed like the protagonists
// (tools/town/hero_pl.py bike, hero.py bike_sheet -> chars/hero_<g>_bike.png).
import type { Meta } from './types';
import { payTp } from './tp';

export type BikeId = 'mach' | 'acro';
export const BIKE_IDS: BikeId[] = ['mach', 'acro'];
export const BIKES: Record<BikeId, { name: string; price: number; ms: number; hop: boolean; what: string }> = {
  mach: { name: '마하자전거', price: 6000, ms: 60, hop: false, what: '페달을 밟을수록 쌩쌩 달린다. 가장 빠르게 돌아다닐 수 있다.' },
  acro: { name: '더트자전거', price: 6000, ms: 80, hop: true, what: '마하자전거보다 조금 느리지만, 앞을 막은 바위나 덤불을 깡충 뛰어넘을 수 있다.' },
};
export interface BikeSave { own?: BikeId[]; on?: BikeId | null; last?: BikeId }
export const ownsBike = (meta: Meta, b: BikeId) => (meta.bike?.own ?? []).includes(b);
export const riding = (meta: Meta): BikeId | null => { const b = meta.bike?.on ?? null; return b && ownsBike(meta, b) ? b : null; };
export function buyBike(meta: Meta, b: BikeId): string {
  if (ownsBike(meta, b)) return '이미 가지고 있어요.';
  if (!payTp(meta, BIKES[b].price, 'bike')) return 'TP가 모자라요.';
  const s = (meta.bike ??= {});
  s.own = [...(s.own ?? []), b];
  return '';
}
/** Get on (the given one, else the last ridden / first owned) or off. Returns the bike now ridden. */
export function toggleBike(meta: Meta, b?: BikeId): BikeId | null {
  const s = (meta.bike ??= {});
  if (b ? s.on === b : s.on) { s.last = s.on ?? undefined; s.on = null; return null; }
  const pick = b ?? (s.last && ownsBike(meta, s.last) ? s.last : (s.own ?? [])[0]);
  if (!pick || !ownsBike(meta, pick)) return null;
  s.on = pick;
  return pick;
}
