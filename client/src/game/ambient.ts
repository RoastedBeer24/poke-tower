// How the air moves over each outdoor map (`ui/scene/life.ts`, `scene3.ts`): gusts drawn across the ground and how dark the clouds' shadows are.
// No Pokemon and no animals are scenery (owner's call, 2026-12): what lives in a place is its wild visitors (game/townLife.ts).
export interface Ambient { /** light gusts drawn across the ground */ gust?: boolean; /** how dark the clouds' shadows are by day */ cloud?: number }
export const AMBIENT: Record<string, Ambient> = {
  mauville: { cloud: 0.13 },
  'asdal/forest': { gust: true, cloud: 0.14 },
  'asdal/beach': { gust: true, cloud: 0.12 },
  'asdal/island': { gust: true, cloud: 0.12 },
  'asdal/desert': { gust: true, cloud: 0.08 },
  'asdal/volcano': { cloud: 0.12 },
  'asdal/swamp': { cloud: 0.1 },
  'asdal/snowfield': { cloud: 0.09 },
  'asdal/flowerhill': { gust: true, cloud: 0.14 },
  'asdal/moonwood': { cloud: 0.1 },
  'asdal/home_farm': { gust: true, cloud: 0.1 },
  'asdal/skypillar': { gust: true },
  'asdal/crater_top': { gust: true, cloud: 0.12 },
  'asdal/crater_mid': { gust: true },
};

/** What shines and moves only at night, per outdoor map (`ui/scene/nightLife.ts`, on the town's light canvas: nothing of it is worked out by day). Light, spores, pollen,
 *  embers and water only: no fireflies and no other animal (owner's rule). Colours are 'r,g,b'. */
export interface NightAir {
  /** motes rising off the map's own cool lights (its glowing mushrooms) */ spores?: string;
  /** fine grains adrift in the air (embers when they rise fast): colour, how many to a 96 px square, how fast they rise and how fast the wind takes them (px a second) */ drift?: [string, number, number, number];
  /** moonlight falling between the trees on open ground */ beams?: number;
  /** moonlight glancing off the water, 1 = the open sea with the moon's road on it */ water?: number;
  /** the shallows light up where the waves run */ tide?: string;
  /** frost or quartz catching the light on the ground */ sparkle?: string;
  /** a lighthouse: two beams turning about its lamp (the light that hangs highest over the ground) */ beacon?: boolean;
  aurora?: boolean;
}
const SNOWY: NightAir = { water: 0.5, sparkle: '214,232,255' };
export const NIGHT: Record<string, NightAir> = {
  mauville: { water: 0.5 },
  'asdal/home': { water: 0.5, drift: ['226,240,214', 2, 1, 8], beams: 0.5 },
  'asdal/home_farm': { water: 0.5, drift: ['226,240,214', 2, 1, 8], beams: 0.5 },
  'asdal/forest': { spores: '120,240,214', drift: ['206,240,230', 4, 1, 9], beams: 1, water: 0.5 },
  'asdal/moonwood': { spores: '170,190,255', drift: ['214,206,255', 4, 1, 6], beams: 1.3, water: 0.6 },
  'asdal/swamp': { spores: '190,150,255', drift: ['196,226,190', 3, 2, 4], water: 0.4 },
  'asdal/flowerhill': { drift: ['255,232,232', 5, 0.5, 13], beams: 0.6, water: 0.5 },
  'asdal/beach': { water: 1, tide: '70,170,255', beacon: true },
  'asdal/island': { water: 1, tide: '60,220,230' },
  'asdal/desert': { sparkle: '255,232,190', water: 0.5 },
  'asdal/volcano': { drift: ['255,138,60', 3, 16, 3] },
  'asdal/snowfield': { ...SNOWY, aurora: true },
  'asdal/skypillar': { drift: ['214,226,255', 4, 2, 14] },
  'asdal/crater_top': { drift: ['190,236,255', 4, 1, 8], water: 0.5 },
  'asdal/crater_mid': { drift: ['204,196,255', 4, 2, 5], water: 0.5 },
};
/** The night of a map in a season: where the season lays snow, frost glitters in the place of pollen. */
export const nightOf = (key: string, season: string): NightAir | undefined => (season === 'winter' && (key === 'asdal/home' || key === 'asdal/home_farm' || key === 'asdal/flowerhill') ? SNOWY : NIGHT[key]);
