import { createPortal } from 'react-dom';
import type { TrainerInfo } from '../../../game/battle/controller';
import { TrainerSprite, AvatarImage } from '../Sprite';
import { getState } from '../../store';
import { Kbd } from '../Kbd';
import '../../battleFx.css';

/** A face for the VS screen: a bust when there is one ('npc:<name>' or a player's avatar), else the trainer sprite. */
function Face({ pic, sprite, size }: { pic?: string | null; sprite?: string; size: number }) {
  if (pic?.startsWith('npc:')) return <img src={`${import.meta.env.BASE_URL}portraits/npc/${pic.slice(4)}.png`} alt="" draggable={false} style={{ width: size, height: size, objectFit: 'contain' }} />;
  if (pic) return <AvatarImage avatar={pic} size={size} />;
  return sprite ? <TrainerSprite sprite={sprite} size={size} still /> : null;
}

/**
 * Boss VS splash before the battle: you on the left, the boss on the right, their names, and a big VS.
 * Shown over the whole screen (like the field battle transition); a tap, Space or Enter skips it.
 */
export function VsIntro({ foe, foePic, myPic, myName, onSkip }: { foe: TrainerInfo; foePic?: string | null; myPic?: string; myName: string; onSkip: () => void }) {
  const still = !!getState().settings.reduceMotion;
  const size = Math.round(Math.max(96, Math.min(200, window.innerWidth * 0.3, window.innerHeight * 0.22)));
  return createPortal(
    <div className={'vs-intro' + (still ? ' still' : '')} role="button" aria-label="건너뛰기" onClick={onSkip}>
      <div className="vsi-band me" />
      <div className="vsi-band foe" />
      <div className="vsi-side me">
        <div className="vsi-art"><Face pic={myPic} size={size} /></div>
        <div className="vsi-name"><b>{myName}</b></div>
      </div>
      <div className="vsi-side foe">
        <div className="vsi-art"><Face pic={foePic} sprite={foe.sprite} size={size} /></div>
        <div className="vsi-name"><span>{foe.title}</span><b>{foe.name}</b></div>
      </div>
      <div className="vsi-mark">VS</div>
      <div className="vsi-skip"><Kbd k="Space" />건너뛰기</div>
    </div>,
    document.body,
  );
}
