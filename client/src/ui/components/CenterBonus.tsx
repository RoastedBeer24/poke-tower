import { eul } from '../../game/battle/josa';
import { useState } from 'react';
import type { Mon } from '../../game/types';
import { centerEggMoves, CENTER_LEVELS, type CenterBonus } from '../../game/center';
import { koSpecies, koMove, moveTip } from '../../game/dex';
import { Sprite } from './Sprite';

/** Pick one Center bonus: +2 levels for a Pokemon, or teach one egg move. */
export function CenterBonusPanel({ mons, used, onLevel, onEgg }: { mons: Mon[]; used?: CenterBonus; onLevel: (uid: string) => void; onEgg: (uid: string, move: string, replace?: number) => void }) {
  const [mode, setMode] = useState<CenterBonus | null>(null);
  const [mon, setMon] = useState<string | null>(null);
  const [move, setMove] = useState<string | null>(null);
  if (used) return <p style={{ fontSize: 13 }}>이번 방문 보너스: {used === 'level' ? `한 마리 레벨 +${CENTER_LEVELS}` : '알기술 가르치기'} (사용함)</p>;
  const m = mons.find(x => x.uid === mon);
  return (
    <div className="frame col" style={{ gap: 8 }}>
      <b style={{ fontSize: 13 }}>방문 보너스 (하나만 고를 수 있어요)</b>
      <div className="row">
        <button className={'btn small' + (mode === 'level' ? ' primary' : '')} onClick={() => { setMode('level'); setMon(null); }}>한 마리 레벨 +{CENTER_LEVELS}</button>
        <button className={'btn small' + (mode === 'egg' ? ' primary' : '')} onClick={() => { setMode('egg'); setMon(null); setMove(null); }}>알기술 하나 가르치기</button>
      </div>
      {mode && (
        <div className="row">
          {mons.filter(x => x.hp > 0 && (mode === 'level' ? x.level < 100 : centerEggMoves(x).length > 0)).map(x => (
            <button key={x.uid} className={'card' + (mon === x.uid ? ' sel' : '')} style={{ width: 96, alignItems: 'center' }} onClick={() => { setMon(x.uid); setMove(null); }}>
              <Sprite species={x.species} size={40} shiny={x.shiny} />
              <span style={{ fontSize: 11 }}>{x.nickname ?? koSpecies(x.species)} Lv.{x.level}</span>
            </button>
          ))}
        </div>
      )}
      {mode === 'level' && m && <button className="btn primary small" onClick={() => onLevel(m.uid)}>{koSpecies(m.species)}의 레벨을 올린다</button>}
      {mode === 'egg' && m && (
        <>
          <div className="row">{centerEggMoves(m).map(id => <button key={id} className={'btn small' + (move === id ? ' primary' : '')} data-tip={moveTip(id)} onClick={() => setMove(id)}>{koMove(id)}</button>)}</div>
          {move && (m.moves.length < 4
            ? <button className="btn primary small" onClick={() => onEgg(m.uid, move)}>{eul(String(koMove(move)))} 가르친다</button>
            : <div className="row"><span style={{ fontSize: 12 }}>잊을 기술:</span>{m.moves.map((x, i) => <button key={x.id} className="btn small" onClick={() => onEgg(m.uid, move, i)}>{koMove(x.id)}</button>)}</div>)}
        </>
      )}
    </div>
  );
}
