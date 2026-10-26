// Pokemon Center move tutor: pick a Pokemon, find a move (search / type), pay, and pick what to forget.
import { useMemo, useState } from 'react';
import type { Run } from '../../game/types';
import { Dex, koMove, koSpecies, koType, TYPES } from '../../game/dex';
import { TUTOR_MOVES, learnableBy, tutorPrice, tutorTeach } from '../../game/tutor';
import { eul, eun } from '../../game/battle/josa';
import { Sprite } from './Sprite';
import { MoveInfo } from './MoveInfo';
import { Kbd } from './Kbd';
import { toast } from '../store';
import { sfx } from '../audio';

export function TutorPanel({ run, commit }: { run: Run; commit: () => void }) {
  const [uid, setUid] = useState(run.party[0]?.uid ?? '');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [onlyLearnable, setOnlyLearnable] = useState(true);
  const [pending, setPending] = useState<string | null>(null);
  const mon = run.party.find(m => m.uid === uid);
  const can = useMemo(() => (mon ? learnableBy(mon.species) : new Set<string>()), [mon?.species]);
  if (!mon) return null;
  const list = TUTOR_MOVES
    .filter(id => !mon.moves.some(m => m.id === id))
    .filter(id => !onlyLearnable || can.has(id))
    .filter(id => !type || Dex.moves.get(id).type === type)
    .filter(id => !q || koMove(id).includes(q.trim()))
    .sort((a, b) => Number(can.has(b)) - Number(can.has(a)) || Dex.moves.get(b).basePower - Dex.moves.get(a).basePower)
    .slice(0, 40);
  const teach = (id: string, replace?: number) => {
    if (!tutorTeach(run, mon, id, replace)) { sfx('error'); toast('돈이 모자라요.'); return; }
    sfx('level');
    toast(`${eun(mon.nickname ?? koSpecies(mon.species))} ${eul(koMove(id))} 배웠다!`);
    setPending(null);
    commit();
  };
  return (
    <div className="frame col" style={{ gap: 8 }}>
      <div className="spread"><b style={{ fontSize: 13 }}>기술 가르치기</b><span className="chip">{run.money.toLocaleString()}원</span></div>
      <p className="muted" style={{ fontSize: 12 }}>원래 배울 수 없는 기술도 가르칠 수 있어요. 값은 포켓몬의 종족값과 코스트에 비례하고, 배울 수 없는 기술은 두 배예요.</p>
      <div className="row">
        {run.party.map(m => (
          <button key={m.uid} className={'card' + (m.uid === uid ? ' sel' : '')} style={{ width: 84, alignItems: 'center' }} onClick={() => { setUid(m.uid); setPending(null); }}>
            <Sprite species={m.species} size={36} shiny={m.shiny} />
            <span style={{ fontSize: 11 }}>{m.nickname ?? koSpecies(m.species)}</span>
          </button>
        ))}
      </div>
      {pending ? (
        <div className="col" style={{ gap: 4 }}>
          <span style={{ fontSize: 12 }}><b>{koMove(pending)}</b>({tutorPrice(mon, pending).toLocaleString()}원) 대신 잊을 기술을 고르세요.</span>
          <div className="move-pick" data-numkeys>
            {mon.moves.map((m, i) => <button key={m.id} className="btn small" onClick={() => teach(pending, i)}><MoveInfo id={m.id} pp={m.pp} /></button>)}
          </div>
          <button className="btn small dark" data-esc onClick={() => setPending(null)}><Kbd k="Esc" />다른 기술 고르기</button>
        </div>
      ) : (
        <>
          <div className="row">
            <input id="tutor-search" type="text" placeholder="기술 이름 검색" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 160 }} />
            <select id="tutor-type" value={type} onChange={e => setType(e.target.value)}>
              <option value="">모든 타입</option>
              {TYPES.map(t => <option key={t} value={t}>{koType(t)}</option>)}
            </select>
            <label className="row" style={{ fontSize: 12 }}><input type="checkbox" checked={onlyLearnable} onChange={e => setOnlyLearnable(e.target.checked)} /> 배울 수 있는 기술만</label>
          </div>
          <div className="col" style={{ gap: 4, maxHeight: 320, overflowY: 'auto' }}>
            {list.map(id => {
              const price = tutorPrice(mon, id, can.has(id));
              return (
                <button key={id} className="btn small" style={{ display: 'flex', gap: 8, justifyContent: 'space-between', textAlign: 'left' }} disabled={run.money < price}
                  onClick={() => (mon.moves.length >= 4 ? setPending(id) : teach(id))}>
                  <MoveInfo id={id} />
                  <span className="num" style={{ whiteSpace: 'nowrap' }}>{can.has(id) ? '' : '★ '}{price.toLocaleString()}원</span>
                </button>
              );
            })}
            {!list.length && <span className="muted" style={{ fontSize: 12 }}>맞는 기술이 없어요.</span>}
          </div>
        </>
      )}
    </div>
  );
}
