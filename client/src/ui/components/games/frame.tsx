// The frame every Game Corner game window shares: title, TP, today's plays and winnings left, rules.
import { useEffect } from 'react';
import { useApp, toast } from '../../store';
import { updateSlot } from '../../save';
import { noteStat } from '../../../game/stats';
import { GAMES, winLeft, setSeat, settleSeat, practiceNow, isPractice, payOut, type GameId } from '../../../game/games/common';
import type { Meta } from '../../../game/types';
import { carryTotal } from '../../../game/tp';
import { Modal } from '../bits';
import { mini, buzz, useFxOverlay } from '../../miniFx';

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

// The open game window's effects layer (one game window at a time): cornerResult / cornerCard play on it.
let overlay: ((name: string) => void) | null = null;
/** A round's result: coins for a win, a burst with confetti for a big one (4x the stake or 300 TP+), a puff for nothing. */import { holdInput } from '../../inputGuard';
import { BEAT } from '../../beat';

export function cornerResult(paid: number, stake = 0, practiceWin = false) {
  holdInput(BEAT.step); // the result stays a moment: the press that ended the round can't start the next one
  if (practiceWin) { overlay?.('win'); mini.sound('coin', 0.5); return; } // a won practice round: the joy, no coins
  if (paid <= 0) { overlay?.('lose'); mini.sound('lose'); return; }
  if (paid >= Math.max(300, stake * 4)) { overlay?.('bigwin'); mini.sound('jackpot'); buzz([30, 40, 60]); return; }
  if (paid > stake) { overlay?.('win'); mini.sound('coin'); buzz(20); return; }
  mini.sound('coin', 0.5); // got the stake back, or part of it
}
/** The note shown while a game only plays practice rounds (today's TP cap reached). */
export const PracticeNote = () => <span className="muted" style={{ fontSize: 11 }}>오늘 이 게임으로 벌 수 있는 TP를 다 벌었어요. 계속 즐길 수 있지만, 지금부터는 TP를 걸지도 받지도 않는 연습 판이에요.</span>;
/** Pay a round's result: what was paid and whether it was a practice round (then nothing is paid). */
export function payRound(id: GameId, n: number, clear = false): { paid: number; free: boolean } {
  const r = { paid: 0, free: false };
  let held = 0;
  updateSlot(s => { r.free = isPractice(s.meta, id); const c0 = carryTotal(s.meta); r.paid = n > 0 ? payOut(s.meta, id, n) : 0; held = carryTotal(s.meta) - c0; if (clear) noteStat(s.meta, `clear:${id}`); });
  if (held > 0) toast(`오늘 상한을 넘은 ${held.toLocaleString()} TP는 내일 자동으로 들어와요.`);
  return r;
}
export const PRACTICE = ' (연습 판)';
/** A card (or tile, or panel) turned over. */
export const cornerCard = () => mini.sound('card');

export function GameFrame({ id, onClose, children, wide }: { id: GameId; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const meta = useMeta();
  const g = GAMES[id];
  // A round in play (its seat is noted) can't be left by the window (owner's call): finish it, or use the game's own
  // way out (cash out, stand up). Between rounds 닫기 is there.
  const playing = meta.games?.seat?.id === id;
  const fx = useFxOverlay(mini);
  useEffect(() => {
    overlay = name => { const b = fx.box.current; if (b) fx.play(name, b.clientWidth / 2, b.clientHeight * 0.45, name === 'bigwin' ? 3 : 2.4); };
    return () => { overlay = null; };
  });
  return (
    <Modal title={`${g.icon} ${g.name}`} onClose={playing ? undefined : onClose} help={id}>
      <div ref={fx.box} className={'col game-win' + (wide ? ' wide' : '')} style={{ gap: 8, alignItems: 'stretch', position: 'relative' }}>
        {fx.layer}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="chip">{(meta.tp ?? 0).toLocaleString()} TP</span>
          <span className="chip">오늘 벌 수 있는 TP {winLeft(meta, id).toLocaleString()}</span>
          {(playing ? isPractice(meta, id) : practiceNow(meta, id)) && <span className="chip warn">연습 판</span>}
        </div>
        {(playing ? isPractice(meta, id) : practiceNow(meta, id)) && <PracticeNote />}
        {children}
        <span className="muted" style={{ fontSize: 11 }}>{g.note}</span>
      </div>
    </Modal>
  );
}
