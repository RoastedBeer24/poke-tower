import { AVATARS } from '../avatars';
import { SPECIAL_AVATARS, avatarUnlocked } from '../../game/avatars';
import type { Meta } from '../../game/types';
import { AvatarImage } from './Sprite';
import { sfx } from '../audio';

/** Base avatars plus special ones from dex rewards; locked ones show how to unlock them. */
export function AvatarPicker({ meta, current, onPick }: { meta: Meta; current: string; onPick: (sprite: string) => void }) {
  const card = (sprite: string, locked?: string) => (
    <button key={sprite} className={'card' + (sprite === current ? ' sel' : '') + (locked ? ' off' : '')} disabled={!!locked} data-tip={locked} aria-pressed={sprite === current}
      onClick={() => { sfx('select'); onPick(sprite); }} style={{ alignItems: 'center', width: 96 }}>
      <span style={{ filter: locked ? 'brightness(0)' : undefined }}><AvatarImage avatar={sprite} size={72} /></span>
      {locked && <span className="muted" style={{ fontSize: 10, textAlign: 'center' }}>{locked}</span>}
    </button>
  );
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 6 }}>{AVATARS.map(a => card(a))}</div>
      {SPECIAL_AVATARS.length > 0 && <>
        <b style={{ fontSize: 13 }}>특별 아바타</b>
        <div className="row" style={{ gap: 6 }}>{SPECIAL_AVATARS.map(a => card(a.sprite, avatarUnlocked(meta, a) ? undefined : a.label))}</div>
      </>}
    </div>
  );
}
