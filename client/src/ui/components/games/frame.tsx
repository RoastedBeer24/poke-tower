// The frame every Game Corner game window shares: title, TP, today's plays and winnings left, rules.
import { useEffect } from 'react';
import { useApp, toast } from '../../store';
import { updateSlot } from '../../save';
import { GAMES, playsLeft, winLeft, setSeat, settleSeat, type GameId } from '../../../game/games/common';
import type { Meta } from '../../../game/types';
import { Modal } from '../bits';

export const useMeta = (): Meta => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;

/** Settle a round left open by an earlier visit (a reload), with a note. Also run when the town opens. */
export function settleLeftover() {
  let r: ReturnType<typeof settleSeat> = null;
  updateSlot(s => { r = settleSeat(s.meta); });
  const x = r as ReturnType<typeof settleSeat>;
  if (x) toast(`${GAMES[x.id].name}: 끝나지 않은 판을 정산했다.${x.paid ? ` ${x.paid.toLocaleString()} TP를 돌려받았다.` : ''}`);
}
/** Keep the save's note of what the open round pays (`back`, null = none) and settle it when the window closes. */
export function useSeat(id: GameId, back: number | null, vf?: number) {
  useEffect(() => { settleLeftover(); return () => settleLeftover(); }, []);
  useEffect(() => { updateSlot(s => setSeat(s.meta, id, back, vf)); }, [id, back, vf]);
}

export function GameFrame({ id, onClose, children, wide }: { id: GameId; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const meta = useMeta();
  const g = GAMES[id];
  // A round in play (its seat is noted) can't be left by the window (owner's call): finish it, or use the game's own
  // way out (cash out, stand up). Between rounds 닫기 is there.
  const playing = meta.games?.seat?.id === id;
  return (
    <Modal title={`${g.icon} ${g.name}`} onClose={playing ? undefined : onClose}>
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
