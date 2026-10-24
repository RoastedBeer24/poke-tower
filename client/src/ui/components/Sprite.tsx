import { useEffect, useState } from 'react';
import { spriteUrls, koSpecies } from '../../game/dex';

/** Pokemon sprite with fallbacks: animated Showdown GIF -> static PNG -> base-species PNG. */
export function Sprite({ species, back, shiny, size = 96, className = '', style }: { species: string; back?: boolean; shiny?: boolean; size?: number; className?: string; style?: React.CSSProperties }) {
  const urls = spriteUrls(species, { back, shiny });
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [species, back, shiny]);
  if (i >= urls.length) return <div style={{ width: size, height: size }} className={className} />;
  return (
    <img
      src={urls[i]}
      alt={koSpecies(species)}
      className={'sprite ' + className}
      style={{ width: size, height: size, ...style }}
      onError={() => setI(i + 1)}
      draggable={false}
    />
  );
}

export function TrainerSprite({ sprite, size = 96 }: { sprite: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div style={{ width: size, height: size, borderRadius: 8, background: 'rgba(0,0,0,.25)' }} />;
  return <img className="sprite" src={`https://play.pokemonshowdown.com/sprites/trainers/${sprite}.png`} alt="" style={{ width: size, height: size }} onError={() => setFailed(true)} />;
}
