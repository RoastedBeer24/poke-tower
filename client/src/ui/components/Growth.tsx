import { useEffect, useRef, useState } from 'react';
import type { Mon } from '../../game/types';
import { evolve, learnMove, type GrowthEvent } from '../../game/mon';
import { koSpecies, koMove, Dex, moveTip } from '../../game/dex';
import { eun, eul, ro } from '../../game/battle/josa';
import { Sprite } from './Sprite';
import { TypeBadge } from './bits';
import { sfx, playCry, jingle } from '../audio';

/** Resolves level-up / move / evolution events one at a time. */
export function GrowthQueue({ events, mons, onDone }: { events: GrowthEvent[]; mons: Mon[]; onDone: () => void }) {
  const [queue, setQueue] = useState(() => compact(events));
  const [evolving, setEvolving] = useState<string | null>(null);
  const finished = useRef(false);
  const ev = queue[0];
  const mon = ev ? mons.find(m => m.uid === ev.mon) : undefined;
  const next = (extra: GrowthEvent[] = []) => {
    const rest = [...extra, ...queue.slice(1)];
    setQueue(rest);
    setEvolving(null);
    if (!rest.length && !finished.current) {
      finished.current = true;
      onDone();
    }
  };
  const skip = !ev || !mon || (ev.kind === 'learn' && mon.moves.some(m => m.id === ev.move));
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
    const nmv = Dex.moves.get(ev.move);
    return (
      <div className="box col" style={{ gap: 10 }}>
        <p>{eun(nm)} {eul(koMove(ev.move))} 배우고 싶어 한다. 기술을 하나 잊게 할까?</p>
        <div className="row"><b>새 기술</b><TypeBadge type={nmv.category === 'Status' ? 'Status' : nmv.type} /><span className="tip-u" data-tip={moveTip(ev.move)}>{koMove(ev.move)} {nmv.basePower ? `위력 ${nmv.basePower}` : ''}</span></div>
        <div className="cmds" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {mon.moves.map((m, i) => (
            <button key={m.id} className="btn small" data-tip={moveTip(m.id)} onClick={() => { learnMove(mon, ev.move, i); sfx('level'); next(); }}>
              {koMove(m.id)} 잊기
            </button>
          ))}
        </div>
        <button className="btn small dark" onClick={() => next()}>배우지 않는다</button>
      </div>
    );
  }
  // evolve
  return (
    <div className="box col" style={{ gap: 10, alignItems: 'center', textAlign: 'center' }}>
      {evolving ? (
        <>
          <Sprite species={evolving} size={128} shiny={mon.shiny} />
          <p>축하합니다! {eun(nm)} {ro(koSpecies(evolving))} 진화했다!</p>
          <button className="btn primary" autoFocus onClick={() => next()}>확인</button>
        </>
      ) : (
        <>
          <Sprite species={mon.species} size={128} shiny={mon.shiny} />
          <p>어라...? {nm}의 모습이...!</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            {ev.options.map(o => (
              <button key={o} className="btn primary" onClick={() => {
                const learned = evolve(mon, o);
                jingle('bw/evolution_fanfare', true);
                playCry(o);
                setEvolving(o);
                setQueue(q => [q[0], ...learned, ...q.slice(1)]);
              }}>
                {ro(koSpecies(o))} 진화
              </button>
            ))}
            <button className="btn" onClick={() => next()}>진화를 멈춘다</button>
            <button className="btn dark" onClick={() => { mon.noEvolve = true; next(); }}>이번 등반에서 진화하지 않기</button>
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
