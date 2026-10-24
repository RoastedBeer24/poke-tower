import biomeData from '../data/gen/biomes.json';

// Wild pools come from PokeRogue's biome tables (tiers COMMON..ULTRA_RARE, BOSS..).
export const BIOME_POOLS = biomeData as Record<string, Record<string, string[]>>;

export interface BiomeDef {
  name: string;
  sky: string; // background gradient top
  ground: string; // background gradient bottom
}

export const BIOMES: Record<string, BiomeDef> = {
  'tall-grass': { name: '풀숲', sky: '#9fd8a8', ground: '#4f9a50' },
  plains: { name: '평원', sky: '#a8d8f0', ground: '#86c06c' },
  grass: { name: '초원', sky: '#b4e0f4', ground: '#6cb85a' },
  meadow: { name: '꽃밭', sky: '#f4d7e6', ground: '#9fcf78' },
  forest: { name: '숲', sky: '#6f9a6a', ground: '#2f5a33' },
  jungle: { name: '정글', sky: '#5d8f4f', ground: '#2b4d24' },
  'snowy-forest': { name: '눈 덮인 숲', sky: '#dbe8f2', ground: '#9fb6c8' },
  lake: { name: '호수', sky: '#9fd0ee', ground: '#4b8fc4' },
  sea: { name: '바다', sky: '#8fcff2', ground: '#2f74b8' },
  beach: { name: '해변', sky: '#a6dcf6', ground: '#e8d39a' },
  seabed: { name: '해저', sky: '#2f6d93', ground: '#173b5c' },
  island: { name: '외딴섬', sky: '#a0e0f0', ground: '#d9c98b' },
  swamp: { name: '습지', sky: '#8c9f86', ground: '#4b5e3c' },
  mountain: { name: '산', sky: '#b9cde0', ground: '#8a7a64' },
  badlands: { name: '황무지', sky: '#e7c9a0', ground: '#b07a4a' },
  desert: { name: '사막', sky: '#f4ddae', ground: '#d6b067' },
  cave: { name: '동굴', sky: '#4c4a4f', ground: '#2a2829' },
  'ice-cave': { name: '얼음 동굴', sky: '#b9dcef', ground: '#6d9cbc' },
  'fairy-cave': { name: '요정의 동굴', sky: '#e8c3e6', ground: '#9b6fa6' },
  volcano: { name: '화산', sky: '#7a3a2a', ground: '#3b1a12' },
  graveyard: { name: '묘지', sky: '#4a4462', ground: '#26223a' },
  ruins: { name: '유적', sky: '#c9b98f', ground: '#857552' },
  temple: { name: '사원', sky: '#d8c2a0', ground: '#8f6e48' },
  dojo: { name: '도장', sky: '#e2c8a4', ground: '#9a6b40' },
  town: { name: '마을', sky: '#bfe2f2', ground: '#a6b48c' },
  metropolis: { name: '대도시', sky: '#9fb3c8', ground: '#5c6773' },
  'construction-site': { name: '공사 현장', sky: '#d6c79e', ground: '#7c6f55' },
  'power-plant': { name: '발전소', sky: '#e8de8c', ground: '#6f6a4a' },
  factory: { name: '공장', sky: '#a7a9ab', ground: '#5b5d60' },
  laboratory: { name: '연구소', sky: '#dfeef2', ground: '#93a9b1' },
  slum: { name: '뒷골목', sky: '#6c6872', ground: '#3a3740' },
  wasteland: { name: '폐허', sky: '#8f7c6c', ground: '#4b3e33' },
  abyss: { name: '심연', sky: '#2a1f3d', ground: '#100b1a' },
  space: { name: '우주', sky: '#161a3a', ground: '#05061a' },
  end: { name: '끝의 땅', sky: '#3a2c4a', ground: '#140c1c' },
};

/** Biomes grouped by how deep in the tower they appear (stage 1-10). */
const EARLY = ['tall-grass', 'plains', 'grass', 'meadow', 'forest', 'lake', 'beach', 'town', 'cave'];
const MID = ['jungle', 'sea', 'swamp', 'mountain', 'desert', 'badlands', 'ruins', 'dojo', 'metropolis', 'power-plant', 'factory', 'graveyard', 'construction-site', 'snowy-forest', 'island', 'fairy-cave'];
const LATE = ['volcano', 'ice-cave', 'seabed', 'temple', 'laboratory', 'slum', 'wasteland', 'abyss', 'space'];

export function biomeChoices(stage: number): [string, number][] {
  const w = (list: string[], weight: number) => list.map(b => [b, weight] as [string, number]);
  if (stage <= 2) return [...w(EARLY, 6), ...w(MID, 1)];
  if (stage <= 5) return [...w(EARLY, 2), ...w(MID, 5), ...w(LATE, 1)];
  if (stage <= 8) return [...w(EARLY, 1), ...w(MID, 4), ...w(LATE, 3)];
  return [...w(MID, 2), ...w(LATE, 5)];
}
