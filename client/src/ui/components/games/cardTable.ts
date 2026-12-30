// The 3D card table's hand-hold for the screens that use it (Cards.tsx, CardRoom.tsx): whether this device draws it, and waiting until the cards lie still, so that no result is told before the last card is turned.
import { lazy, useCallback, useEffect, useRef, useState } from 'react';
import { gfxLevel } from '../../gfx';
import { useApp } from '../../store';

export const CardStage = lazy(() => import('./Cards3d').then(m => ({ default: m.CardStage })));
/** Words lying on the table: at a place, `on` = it is this one's turn. */
export interface TLabel { id: string; x: number; y: number; text: string[]; on?: boolean; /** above or below its place (else round it) */ side?: 'above' | 'below' }
export function useCardTable() {
  const s = useApp(a => a.settings), [on, setOn] = useState(() => (gfxLevel() >= 1 && !s.lowFx) || (location.search.includes('e2e') && (window as { __pt3d?: boolean }).__pt3d === true)), [busy, setBusy] = useState(false), moving = useRef(false);
  const onBusy = useCallback((b: boolean) => { moving.current = b; setBusy(b); }, []), fail = useCallback(() => { onBusy(false); setOn(false); }, [onBusy]);
  return { on, still: !!s.reduceMotion, fail, busy, /** true from the moment something was laid out until it lies still (at once, before the next drawing) */ moving, onBusy };
}
export type CardTable = ReturnType<typeof useCardTable>;
/** `v` as it was before the cards began to move, until they lie still. */
export function useAfter<T>(v: T, t: CardTable): T {
  const [shown, set] = useState(v), key = JSON.stringify(v);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!t.moving.current) set(v); }, [key, t.busy]);
  return shown;
}
