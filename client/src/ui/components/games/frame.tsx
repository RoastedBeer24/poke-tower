// The frame every Game Corner game window shares: title, TP, today's plays and winnings left, rules.
import { addGp, roundGp } from '../../../game/games/gp';
import { useEffect } from 'react';
import { useApp, toast } from '../../store';
import { updateSlot } from '../../save';
import { noteStat } from '../../../game/stats';
import { GAMES, setSeat, settleSeat, practiceNow, isPractice, payOut, type GameId } from '../../../game/games/common';
import type { Meta } from '../../../game/types';
import { Modal, type Quit } from '../bits';
import { TurnCover, useHeld, useSideways, useWhole } from './Landscape';
import { mini, buzz, useFxOverlay } from '../../miniFx';

export const useMeta = (): Meta => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;

/** Games kept on the device: a reload goes on with them, nothing was settled. */
const GOES_ON = new Set<GameId>(['defense', 'auto', 'tcg']);
/** Settle a round left open by an earlier visit (a reload), with a note. Also run when the town opens. */
export function settleLeftover() {
  let r: ReturnType<typeof settleSeat> = null;
  updateSlot(s => { r = settleSeat(s.meta); });
  const x = r as ReturnType<typeof settleSeat>;
  if (x && !(GOES_ON.has(x.id) && !x.paid)) toast(`${GAMES[x.id]?.name ?? '끝난 게임'}: 끝나지 않은 판을 정산했다.${x.paid ? ` ${x.paid.toLocaleString()} TP를 돌려받았다.` : ''}`);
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
export const PracticeNote = () => <span className="muted" style={{ fontSize: 11 }}>이 판은 예전 하루 상한 때 시작된 연습 판이라 TP를 걸지도 받지도 않아요. 다음 판부터는 TP가 걸려요.</span>;
/** Pay a round's result: what was paid and whether it was a practice round (then nothing is paid). */
export function payRound(id: GameId, n: number, clear = false): { paid: number; free: boolean } {
  const r = { paid: 0, free: false };
  updateSlot(s => { r.free = isPractice(s.meta, id); r.paid = n > 0 ? payOut(s.meta, id, n) : 0; if (n <= 0 && !r.free) addGp(s.meta, roundGp(id, 0, 0)); if (clear) noteStat(s.meta, `clear:${id}`); });
  return r;
}
export const PRACTICE = ' (연습 판)';
/** A card (or tile, or panel) turned over. */
export const cornerCard = () => mini.sound('card');

export function GameFrame({ id, onClose, children, wide, big, land = false, quit }: { /** the way out of a round in play (what it keeps and loses) */ quit?: Quit; /** the wide PC window */ big?: boolean; id: GameId; onClose: () => void; children: React.ReactNode; wide?: boolean; land?: boolean | 'any' /* on a phone: the whole screen, held sideways; 'any' = held either way */ }) {
  const meta = useMeta();
  const g = GAMES[id];
  // A round in play (its seat is noted) has no 닫기: 「그만두기」 (`quit`, asked first) stands in its place, or the game's own
  // way out (cash out, stand up). Between rounds 닫기 is there.
  const playing = meta.games?.seat?.id === id;
  const fx = useFxOverlay(mini), turned = useSideways(land === true), either = useHeld(), held = land === 'any' ? either : turned; useWhole(land === 'any');
  useEffect(() => {
    overlay = name => { const b = fx.box.current; if (b) fx.play(name, b.clientWidth / 2, b.clientHeight * 0.45, name === 'bigwin' ? 3 : 2.4); };
    return () => { overlay = null; };
  });
  return (
    <Modal title={`${g.icon} ${g.name}`} onClose={playing ? undefined : onClose} quit={playing ? quit : undefined} help={id} className={held === 'tall' && land === 'any' ? 'tall-win' : held !== 'no' ? 'land-win' : big ? 'wide' : undefined}>
      {held === 'tall' && land !== 'any' && <TurnCover name={g.name} onClose={playing ? undefined : onClose} />}
      <div ref={fx.box} className={'col game-win' + (wide ? ' wide' : '')} style={{ gap: 8, alignItems: 'stretch', position: 'relative' }}>
        {fx.layer}
        <div className="row gf-tp" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="chip">{(meta.tp ?? 0).toLocaleString()} TP</span>
          {(playing ? isPractice(meta, id) : practiceNow(meta, id)) && <span className="chip warn">연습 판</span>}
        </div>
        {(playing ? isPractice(meta, id) : practiceNow(meta, id)) && <PracticeNote />}
        {children}
        <span className="muted gf-note" style={{ fontSize: 11 }}>{g.note}</span>
      </div>
    </Modal>
  );
}
