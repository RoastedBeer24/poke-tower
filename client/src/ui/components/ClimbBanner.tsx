// Climb presentation: the floor sign that drops in when you move up a floor, and the stage clear band after a boss.
// Both are short, skippable (tap, Space, Enter) and quieter under 가벼운 모드 / 움직임 줄이기.
import { useEffect, useRef } from 'react';
import { getState } from '../store';
import { Sprite, TrainerSprite } from './Sprite';
import { eul } from '../../game/battle/josa';
import type { Mon } from '../../game/types';

const BASE = import.meta.env.BASE_URL + 'town/popup/';

/** Emerald's map name pop-up frame (tools/town/popup.py) that suits a biome. */
function popupTheme(biome: string): string {
  if (['seabed', 'space', 'end', 'abyss'].includes(biome)) return 'stone2';
  if (['lake', 'sea', 'beach', 'island', 'swamp'].includes(biome)) return 'underwater';
  if (['cave', 'ice-cave', 'fairy-cave', 'volcano', 'mountain', 'ruins', 'temple', 'graveyard', 'badlands', 'desert'].includes(biome)) return 'stone';
  if (['town', 'metropolis', 'laboratory', 'factory', 'power-plant', 'construction-site'].includes(biome)) return 'marble';
  if (['dojo', 'slum', 'wasteland'].includes(biome)) return 'brick';
  return 'wood';
}

function quiet() {
  const s = getState().settings;
  return { low: !!s.lowFx, still: !!s.lowFx || !!s.reduceMotion };
}

/** Ends after `ms`, or earlier on a tap / Space / Enter (ignored for the first moment so a held key or a double
 *  tap from the previous screen does not skip it unseen). */
function useSkippable(ms: number, onDone: () => void) {
  const done = useRef(false);
  const born = useRef(performance.now());
  const cb = useRef(onDone);
  cb.current = onDone;
  const finish = (force = false) => {
    if (done.current || (!force && performance.now() - born.current < 220)) return;
    done.current = true;
    cb.current();
  };
  useEffect(() => {
    const t = window.setTimeout(() => finish(true), ms);
    const key = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) finish();
    };
    window.addEventListener('keydown', key, true);
    return () => { window.clearTimeout(t); window.removeEventListener('keydown', key, true); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return finish;
}

/** "N층" on the area pop-up frame, sliding down and back up. */
export function FloorBanner({ floor, stage, place, what, biome, onDone }: { floor: number; stage: number; place: string; what: string; biome: string; onDone: () => void }) {
  const q = quiet();
  const ms = q.low ? 800 : 1300;
  const finish = useSkippable(ms, onDone);
  return (
    <div className="climb-fx floor" onPointerDown={() => finish()} role="status" aria-live="polite" style={{ '--fx-ms': `${ms}ms` } as React.CSSProperties}>
      <div className={'floor-banner' + (q.still ? ' still' : '')} style={{ backgroundImage: `url(${BASE}${popupTheme(biome)}.png)` }}>
        <span className="floor-banner-stage">스테이지 {stage}</span>
        <b className="floor-banner-num">{floor}층</b>
        <span className="floor-banner-sub">{place} · {what}</span>
      </div>
    </div>
  );
}

/** The band after a stage boss: "스테이지 N 클리어!", where, who fell, and the party that did it. */
export function StageClearBanner({ stage, place, boss, bossSprite, party, next, onDone }: {
  stage: number; place: string; boss: string; bossSprite?: string; party: Mon[]; next: number | null; onDone: () => void;
}) {
  const q = quiet();
  const ms = q.low ? 1100 : 1600;
  const finish = useSkippable(ms, onDone);
  return (
    <div className={'climb-fx clear' + (q.still ? ' still' : '')} onPointerDown={() => finish()} role="status" aria-live="polite" style={{ '--fx-ms': `${ms}ms` } as React.CSSProperties}>
      <div className="clear-band">
        {bossSprite && <div className="clear-boss"><TrainerSprite sprite={bossSprite} size={88} still /></div>}
        <div className="clear-text">
          <span className="clear-place">{place}</span>
          <b className="clear-title">스테이지 {stage} 클리어!</b>
          {boss && <span className="clear-sub">{eul(boss)} 쓰러뜨렸다!</span>}
          <div className="clear-party">
            {party.map((m, i) => <span key={m.uid} style={{ '--i': i } as React.CSSProperties}><Sprite species={m.species} shiny={m.shiny} size={44} /></span>)}
          </div>
          <span className="clear-next">{next ? `다음은 스테이지 ${next}` : '탑의 꼭대기까지 올랐다!'}</span>
        </div>
      </div>
      <span className="climb-fx-skip">눌러서 넘기기</span>
    </div>
  );
}
