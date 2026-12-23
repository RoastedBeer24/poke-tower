// Small type chips for the 퍼즐 게임기 boards (포케도쿠, 포케핍스): a coloured box with the type's first letter (all 18 differ),
// or its full name. Kept apart from TypeIcon (a sprite sheet) so a tiny board cell can hold several.
import { koType } from '../../../game/dex';
import './typeChip.css';

export const TYPE_HEX: Record<string, string> = {
  Normal: '#a8a77a', Fire: '#ee8130', Water: '#6390f0', Electric: '#f7d02c', Grass: '#7ac74c', Ice: '#96d9d6',
  Fighting: '#c22e28', Poison: '#a33ea1', Ground: '#e2bf65', Flying: '#a98ff3', Psychic: '#f95587', Bug: '#a6b91a',
  Rock: '#b6a136', Ghost: '#735797', Dragon: '#6f35fc', Dark: '#705746', Steel: '#b7b7ce', Fairy: '#d685ad',
};
const LIGHT = new Set(['Electric', 'Ice', 'Ground', 'Steel', 'Normal', 'Grass', 'Bug', 'Rock']);
export const typeInk = (t: string) => (LIGHT.has(t) ? '#222' : '#fff');

/** A type chip: `short` = the first letter only. */
export function TypeChip({ type, short, className, onClick, title }: { type: string; short?: boolean; className?: string; onClick?: (e: React.MouseEvent) => void; title?: string }) {
  const name = koType(type);
  return (
    <span className={'tchip' + (short ? ' short' : '') + (className ? ' ' + className : '') + (onClick ? ' click' : '')}
      style={{ background: TYPE_HEX[type], color: typeInk(type) }} title={title ?? name} aria-label={name} onClick={onClick}>
      {short ? name[0] : name}
    </span>
  );
}
