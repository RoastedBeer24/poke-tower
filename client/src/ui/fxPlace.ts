// Where an effect of the town (pixelfx sheets played on tiles: `Town.tsx` townFx) belongs among the people, so it never lies
// flat over a face (owner's report, 2026-12: the hot spring's ripples were drawn across the bathers).
//  ground = lies on the floor or the water: under everyone
//  stand  = happens at a spot (a splash, dust, flames): sorted with the people by its foot, so whoever stands further south covers it
//  over   = light and signs meant to be seen (sparkles, hearts, a find): over everyone and over the treetops
export type FxPlace = 'ground' | 'stand' | 'over';
const PLACE: Record<string, FxPlace | FxPlace[]> = {
  spa_ripple: 'ground', spa_heart: 'over',
  wade: ['stand', 'ground'], wade_in: ['stand', 'ground'],
  sea_dive: ['stand', 'ground'],                                    // the spray stands, its ring lies on the water
  win: 'over', bigwin: 'over', sign: 'over', shiny: 'over', special: 'over', dig_find: 'over',
  farm_heart: 'over', farm_fairy: 'over', farm_pollen: 'over', farm_chase: 'over',
};
/** The place of one layer of effect `id`. */
export const fxPlaceOf = (id: string, layer = 0): FxPlace => { const p = PLACE[id] ?? 'stand'; return typeof p === 'string' ? p : p[Math.min(layer, p.length - 1)]!; };
/** The point of a tile (px from its top) an effect's pivot sits on: an effect drawn from its foot up (a splash, dust) starts
 *  at the feet, one drawn round its middle (a flash) at the body; what goes over everyone
 *  sits at the head. */
export const fxFoot = (place: FxPlace, pivotY: number, h: number) => (place === 'ground' ? 12 : pivotY < h * 0.6 ? (place === 'over' ? -8 : 4) : place === 'over' ? 4 : 13);
/** The same for a Pokemon standing on a game's own canvas (tower defense, auto battle): `feet` = its lowest line, `body` = how tall it is. */
export const fxOn = (l: { h: number; pivot: number[] }, feet: number, body: number) => (l.pivot[1]! < l.h * 0.6 ? feet - body / 2 : feet - 1);
