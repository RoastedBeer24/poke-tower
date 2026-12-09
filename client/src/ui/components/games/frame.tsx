// The frame every Game Corner game window shares: title, TP, today's plays and winnings left, rules.
import { useApp } from '../../store';
import { GAMES, playsLeft, winLeft, type GameId } from '../../../game/games/common';
import type { Meta } from '../../../game/types';
import { Modal } from '../bits';

export const useMeta = (): Meta => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;

export function GameFrame({ id, onClose, children, wide }: { id: GameId; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const meta = useMeta();
  const g = GAMES[id];
  return (
    <Modal title={`${g.icon} ${g.name}`} onClose={onClose}>
      <div className={'col game-win' + (wide ? ' wide' : '')} style={{ gap: 8, alignItems: 'stretch' }}>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="chip">{(meta.tp ?? 0).toLocaleString()} TP</span>
          <span className="chip">오늘 {playsLeft(meta, id)}/{g.plays}판 남음</span>
          <span className="chip">벌 수 있는 TP {winLeft(meta, id).toLocaleString()}</span>
        </div>
        {children}
        <span className="muted" style={{ fontSize: 11 }}>{g.note}</span>
      </div>
    </Modal>
  );
}
