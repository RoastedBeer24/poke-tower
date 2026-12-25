// Ore pictures shared by the smithy (Forge.tsx) and the ore vein (Vein.tsx): the smithy sheet's iron / copper / coal /
// gold lumps; silver and gems are the Platinum Underground treasures they are dug from (public/dig, tools/dig.py).
import type { Ore } from '../../game/forge';

const SHEET = import.meta.env.BASE_URL + 'region/forge_tiles.png';
export const BOX: Record<string, [number, number, number, number]> = {
  furnace: [128, 0, 192, 89], anvil: [32, 34, 64, 62], trough: [192, 96, 256, 125], iron: [102, 68, 120, 97],
  coal: [3, 72, 29, 97], gold: [35, 72, 61, 97], copper: [67, 72, 93, 97], tongs: [7, 128, 25, 157], grindstone: [32, 118, 64, 155],
};
export function Pic({ k, scale = 2 }: { k: string; scale?: number }) {
  if (k.startsWith('img:')) return <img src={`${import.meta.env.BASE_URL}${k.slice(4)}.png`} alt="" aria-hidden="true" style={{ width: 24 * scale, height: 24 * scale, objectFit: 'contain', imageRendering: 'pixelated', flexShrink: 0 }} />;
  if (k.startsWith('dig:')) return <img src={`${import.meta.env.BASE_URL}dig/objects/${k.slice(4)}.png`} alt="" aria-hidden="true" style={{ width: 24 * scale, height: 24 * scale, objectFit: 'contain', imageRendering: 'pixelated', flexShrink: 0 }} />;
  const [l, t, r, b] = BOX[k];
  return <span aria-hidden="true" style={{ display: 'inline-block', width: (r - l) * scale, height: (b - t) * scale, background: `url(${SHEET}) -${l * scale}px -${t * scale}px / ${256 * scale}px ${392 * scale}px`, imageRendering: 'pixelated', flexShrink: 0 }} />;
}
export const ORE_PIC: Record<Ore, string> = { iron: 'iron', copper: 'copper', coal: 'coal', gold: 'gold', silver: 'dig:small_pale_sphere', gem: 'dig:red_shard', magma: 'img:forge/ores/magma', moon: 'img:forge/ores/moon',
  bar_iron: 'img:forge/ores/bar_iron', bar_copper: 'img:forge/ores/bar_copper', bar_silver: 'img:forge/ores/bar_silver', bar_gold: 'img:forge/ores/bar_gold',
  geode: 'dig:hard_stone' /* 원석: the Underground's Hard Stone picture */ };
