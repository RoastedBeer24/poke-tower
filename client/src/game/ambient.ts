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
  'asdal/skypillar': { gust: true },
  'asdal/crater_top': { gust: true, cloud: 0.12 },
  'asdal/crater_mid': { gust: true },
};
