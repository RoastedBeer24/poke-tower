import { koSpecies } from '../../game/dex';
import { monAtlas, monStatic, trainerAtlas } from '../assets';
import { AtlasSprite } from './Atlas';

/** Animated 2D Pokemon sprite. `size` fits a square box; `scale` keeps native relative size (battles). */
export function Sprite({ species, back, shiny, size = 96, scale, className = '', style }: { species: string; back?: boolean; shiny?: boolean; size?: number; scale?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <AtlasSprite
      urls={monAtlas(species, { back, shiny })}
      box={scale ? undefined : size}
      scale={scale}
      fallback={monStatic(species)}
      alt={koSpecies(species)}
      className={'sprite ' + className}
      style={{ margin: '0 auto', ...style }}
    />
  );
}

export function TrainerSprite({ sprite, size = 96, still }: { sprite: string; size?: number; still?: boolean }) {
  return <AtlasSprite urls={[trainerAtlas(sprite)]} box={size} still={still} className="sprite" style={{ margin: '0 auto' }} />;
}
