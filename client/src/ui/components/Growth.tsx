import { useEffect, useRef, useState } from 'react';
import type { Mon } from '../../game/types';
import { evolve, learnMove, type GrowthEvent, type GrowthPaid } from '../../game/mon';
import { koSpecies, koMove } from '../../game/dex';
import { MoveInfo } from './MoveInfo';
import { Kbd } from './Kbd';
import { eun, eul, ro } from '../../game/battle/josa';
import { Sprite } from './Sprite';
import { sfx, playCry, jingle } from '../audio';

/** Resolves level-up / move / evolution events one at a time. */
/** onDecline: the player turned down a prompt a bag item paid for (a TM, a stone): the caller gives it back. */
export function GrowthQueue({ events, mons, onDone, onDecline }: { events: GrowthEvent[]; mons: Mon[]; onDone: () => void; onDecline?: (paid: GrowthPaid, mon: Mon) => void }) {
  const [queue, setQueue] = useState(() => compact(events));
  const [evolving, setEvolving] = useState<string | null>(null);
  const [anim, setAnim] = useState<string | null>(null); // the evolution cut-scene is playing
  const animTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (animTimer.current) clearTimeout(animTimer.current); }, []);
  const finished = useRef(false);
  const ev = queue[0];
  const mon = ev ? mons.find(m => m.uid === ev.mon) : undefined;
  const next = (extra: GrowthEvent[] = []) => {
    const rest = [...extra, ...queue.slice(1)];
    setQueue(rest);
    setEvolving(null);
    setAnim(null);
    if (!rest.length && !finished.current) {
      finished.current = true;
      onDone();
    }
  };
  // Done already (the same events shown again after a reload): a known move, an evolution that happened.
  const skip = !ev || !mon || (ev.kind === 'learn' && mon.moves.some(m => m.id === ev.move)) || (ev.kind === 'evolve' && ev.options.includes(mon.species));
  useEffect(() => {
    if (skip && !finished.current) {
      if (queue.length) next();
      else {
        finished.current = true;
        onDone();
      }
    }
  }, [skip, queue]);
  if (skip || !ev || !mon) return null;
  const nm = mon.nickname ?? koSpecies(mon.species);
  const decline = () => { if ((ev.kind === 'learn' || ev.kind === 'evolve') && ev.paid) onDecline?.(ev.paid, mon); };

  if (ev.kind === 'level') {
    return (
      <div className="box col" style={{ gap: 10 }}>
        <div className="row"><Sprite species={mon.species} size={64} shiny={mon.shiny} /><p>{nm}의 레벨이 올랐다! (Lv.{ev.level})</p></div>
        <button className="btn primary" autoFocus onClick={() => { sfx('level'); next(); }}>확인</button>
      </div>
    );
  }
  if (ev.kind === 'learn') {
    if (mon.moves.length < 4) {
      return (
        <div className="box col" style={{ gap: 10 }}>
          <p>{eun(nm)} {eul(koMove(ev.move))} 배웠다!</p>
          <button className="btn primary" autoFocus onClick={() => { learnMove(mon, ev.move); sfx('level'); next(); }}>확인</button>
        </div>
      );
    }
    return (
      <div className="box col" style={{ gap: 10 }}>
        <p>{eun(nm)} {eul(koMove(ev.move))} 배우고 싶어 한다. 대신 잊을 기술을 고르세요.</p>
        <div className="frame" style={{ padding: '6px 10px' }}><b style={{ fontSize: 12 }}>새 기술 </b><MoveInfo id={ev.move} highlight /></div>
        <div className="move-pick" data-numkeys>
          {mon.moves.map((m, i) => (
            <button key={m.id} className="btn small" onClick={() => { learnMove(mon, ev.move, i); sfx('level'); next(); }}>
              <MoveInfo id={m.id} pp={m.pp} />
            </button>
          ))}
        </div>
        <button className="btn small dark" data-esc onClick={() => { decline(); next(); }}><Kbd k="Esc" />배우지 않는다</button>
      </div>
    );
  }
  // evolve: like the games, the silhouettes of the old and new forms swap faster and faster in a glow,
  // and B (or the button) stops it.
  const finish = (o: string) => {
    const learned = evolve(mon, o);
    jingle('bw/evolution_fanfare', true);
    playCry(o);
    setAnim(null);
    setEvolving(o);
    setQueue(q => [q[0], ...learned, ...q.slice(1)]);
  };
  const start = (o: string) => {
    sfx('confirm');
    playCry(mon.species);
    setAnim(o);
    animTimer.current = setTimeout(() => finish(o), 4200);
  };
  const stop = () => {
    if (animTimer.current) clearTimeout(animTimer.current);
    animTimer.current = null;
    setAnim(null);
    sfx('select');
    decline();
    next();
  };
  if (anim) {
    return (
      <div className="evo-scene" data-esc>
        <div className="evo-rays" />
        <div className="evo-pair">
          <span className="evo-from"><Sprite species={mon.species} size={140} shiny={mon.shiny} /></span>
          <span className="evo-to"><Sprite species={anim} size={140} shiny={mon.shiny} /></span>
        </div>
        <p className="evo-msg">{nm}의 모습이...!</p>
        <button className="btn dark" data-esc onClick={stop}><Kbd k="Esc" />진화를 멈춘다 (B)</button>
      </div>
    );
  }
  return (
    <div className="box col" style={{ gap: 10, alignItems: 'center', textAlign: 'center' }}>
      {evolving ? (
        <>
          <span className="evo-done"><Sprite species={evolving} size={128} shiny={mon.shiny} /></span>
          <p>축하합니다! {eun(nm)} {ro(koSpecies(evolving))} 진화했다!</p>
          <button className="btn primary" autoFocus onClick={() => next()}>확인</button>
        </>
      ) : (
        <>
          <Sprite species={mon.species} size={128} shiny={mon.shiny} />
          <p>어라...? {nm}의 모습이...!</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            {ev.options.map(o => (
              <button key={o} className="btn primary" onClick={() => start(o)}>
                {ro(koSpecies(o))} 진화
              </button>
            ))}
            <button className="btn" onClick={() => { decline(); next(); }}>진화를 멈춘다</button>
            <button className="btn dark" onClick={() => { mon.noEvolve = true; decline(); next(); }}>이번 등반에서 진화하지 않기</button>
          </div>
        </>
      )}
    </div>
  );
}

/** Collapse many consecutive level-ups of one mon into the last one. */
function compact(events: GrowthEvent[]): GrowthEvent[] {
  const out: GrowthEvent[] = [];
  for (const e of events) {
    const last = out[out.length - 1];
    if (e.kind === 'level' && last?.kind === 'level' && last.mon === e.mon) out[out.length - 1] = e;
    else out.push(e);
  }
  // Only the last evolve prompt per mon matters.
  const lastEvolve = new Map<string, number>();
  out.forEach((e, i) => e.kind === 'evolve' && lastEvolve.set(e.mon, i));
  return out.filter((e, i) => e.kind !== 'evolve' || lastEvolve.get(e.mon) === i);
}
