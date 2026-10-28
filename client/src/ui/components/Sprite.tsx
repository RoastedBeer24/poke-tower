import { koSpecies } from '../../game/dex';
import { monAtlas, monStatic, trainerAtlas } from '../assets';
import { AtlasSprite, AtlasBust } from './Atlas';
import { heroAvatar, heroBust } from '../avatars';

/** Animated 2D Pokemon sprite. `size` fits a square box; `scale` keeps native relative size (battles). */
/** `form`: a PokeRogue sprite key to draw instead of the species' own (ui/assets.ts fieldKey: Minior's shell in its colour). */
export function Sprite({ species, form, back, shiny, size = 96, scale, fit, className = '', style }: { species: string; form?: string; back?: boolean; shiny?: boolean; size?: number; scale?: number; fit?: boolean; className?: string; style?: React.CSSProperties }) {
  const img = (
    <AtlasSprite
      urls={monAtlas(species, { back, shiny, key: form })}
      box={scale ? undefined : size}
      scale={scale}
      fit={fit}
      fallback={monStatic(species)}
      alt={koSpecies(species)}
      className={'sprite ' + className}
      style={{ margin: '0 auto', ...style }}
    />
  );
  // Shiny outside battle: a sparkle mark, and cards around it get a prism frame (CSS :has).
  return shiny && !scale ? <span className="shiny-wrap">{img}</span> : img;
}

/** A player's avatar: the protagonists show their full-resolution portrait (head and shoulders), others their
 *  trainer sprite. */
export function AvatarImage({ avatar, size = 64 }: { avatar: string; size?: number }) {
  const h = heroAvatar(avatar);
  if (!h) return <TrainerSprite sprite={avatar} size={size} still />;
  return <img src={heroBust(h)} alt="" draggable={false} style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' }} />;
}

export function TrainerSprite({ sprite, size = 96, still, bust }: { sprite: string; size?: number; still?: boolean; bust?: boolean }) {
  // Bust: the head and shoulders of the full-body sprite, for dialogue portraits.
  if (bust) return <AtlasBust url={trainerAtlas(sprite)} box={size} />;
  return <AtlasSprite urls={[trainerAtlas(sprite)]} box={size} still={still} className="sprite" style={{ margin: '0 auto' }} />;
}
