// 우두머리 포켓몬 (game/catch.ts isAlpha): three box Pokemon (Lv.50 healed copies, like a practice battle) against the
// 우두머리 at Lv.ALPHA_LEVEL. A win marks it beaten for the window (beatAlpha) and hands the catch back to the town, which
// opens the catch window at once (takeAlphaCatch). A loss leaves it where it was; it can be tried again in its window.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, go } from '../store';
import { updateSlot } from '../save';
import { music, battleTrack, sfx } from '../audio';
import { BattleController, type ControllerOutcome } from '../../game/battle/controller';
import { BattleView, localFeed } from './BattleView';
import { MonCard } from './Facility';
import { TeamPresets } from '../components/TeamPresets';
import { Sprite } from '../components/Sprite';
import { Kbd } from '../components/Kbd';
import { alphaBattleConfig } from '../../game/alphaBattle';
import { koSpecies } from '../../game/dex';
import { iga } from '../../game/battle/josa';
import { beatAlpha, ALPHA_LEVEL } from '../../game/catch';
import type { CatchTarget } from './useTownLife';
import type { Mon } from '../../game/types';

let pending: CatchTarget | null = null;
let won: CatchTarget | null = null;
/** Opened from the 우두머리's dialogue in town. */
export function startAlpha(t: CatchTarget) { pending = t; go('alpha'); }
/** Set by the town (TownLobby): other players on a map who could join a 우두머리 battle, and how to ask one. */
export const alphaFriends: { list: (map: string) => { id: string; name: string }[]; ask: (v: { id: string; name: string }, t: CatchTarget) => void } = { list: () => [], ask: () => undefined };
/** A 우두머리 beaten with a friend (AlphaRoom): each player's own catch throw back in town. */
export function setAlphaWon(t: CatchTarget) { won = { ...t, alpha: true }; }
/** The 우두머리 just beaten (the town opens its catch window once). */
export function takeAlphaCatch(): CatchTarget | null { const w = won; won = null; return w; }

export function AlphaScreen() {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
  const [foe] = useState(() => pending);
  const [picked, setPicked] = useState<string[]>([]);
  const [fight, setFight] = useState(false);
  const [lost, setLost] = useState(false);
  const box = meta.storage?.mons ?? [];
  useEffect(() => { if (!foe) go('lobby'); }, [foe]);
  if (!foe) return null;
  const name = koSpecies(foe.sp);
  const back = () => { music('town'); go('lobby'); };
  const end = (o: ControllerOutcome) => {
    setFight(false);
    if (o.winner === 'p1') {
      updateSlot(s => beatAlpha(s.meta, foe.id, foe.w));
      won = { ...foe, alpha: true };
      sfx('confirm');
      back();
    } else setLost(true);
  };
  if (fight) return <AlphaFight foe={foe} team={picked.map(u => box.find(m => m.uid === u)!).filter(Boolean)} onEnd={end} />;
  return (
    <div className="col" style={{ gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <div className="spread"><h1>우두머리 포켓몬</h1><button className="btn" onClick={back}><Kbd k="Esc" />돌아가기</button></div>
      <div className="box row" style={{ gap: 10 }}>
        <Sprite species={foe.sp} shiny={foe.shiny} size={88} />
        <div className="col" style={{ gap: 2 }}>
          <b style={{ color: '#e8574a' }}>우두머리 {name} <span className="muted">Lv.{ALPHA_LEVEL}</span></b>
          <span style={{ fontSize: 13 }}>{lost ? `${iga(name)} 아직 버티고 서 있다. 다시 도전해 보자!` : `붉게 빛나는 눈으로 이쪽을 노려보고 있다! 포켓몬 박스의 포켓몬 3마리(Lv.50)로 맞서자. 이기면 바로 포획할 수 있다.`}</span>
        </div>
      </div>
      <div className="box col" style={{ gap: 8 }}>
        <h3>내 포켓몬 {picked.length}/3</h3>
        {!box.length && <p>포켓몬 박스에 포켓몬이 없어요.</p>}
        <TeamPresets picked={picked} size={3} onLoad={setPicked} />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
          {box.map(m => { const on = picked.includes(m.uid); return <MonCard key={m.uid} m={m} on={on} onClick={() => { sfx('select'); setPicked(on ? picked.filter(u => u !== m.uid) : picked.length < 3 ? [...picked, m.uid] : picked); }} />; })}
        </div>
        <button className="btn primary" disabled={!picked.length} onClick={() => { sfx('confirm'); setLost(false); setFight(true); }}>{lost ? '다시 도전' : '배틀 시작'}</button>
      </div>
    </div>
  );
}

function AlphaFight({ foe, team, onEnd }: { foe: CatchTarget; team: Mon[]; onEnd: (o: ControllerOutcome) => void }) {
  const done = useRef(false);
  const feed = useMemo(() => {
    music(battleTrack({ kind: 'wild', region: 'hoenn', stage: 8 }));
    const ctl = new BattleController(alphaBattleConfig(team, foe));
    return localFeed(ctl, 'p1', 'battle', undefined);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <BattleView feed={feed} onEnd={o => { if (done.current) return; done.current = true; music('town'); onEnd(o); }} />;
}
