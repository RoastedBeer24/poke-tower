// Touch: hold a finger on something for half a second (e.g. a Pokemon to see its details).
// The click that follows a long press is swallowed so it does not also select the thing.
import { useRef } from 'react';

export function useLongPress(onLong: () => void, ms = 450) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fired = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const clear = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      clear();
      timer.current = setTimeout(() => { fired.current = true; navigator.vibrate?.(15); onLong(); }, ms);
    },
    onPointerMove: (e: React.PointerEvent) => {
      // Scrolling the list is not a long press.
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    /** Use in onClick: true when this click ends a long press (and should do nothing). */
    swallow: () => { const f = fired.current; fired.current = false; return f; },
  };
}

/** The same for items of a list (no hook per item): one shared state for the whole list. */
const shared = { timer: null as ReturnType<typeof setTimeout> | null, fired: false, x: 0, y: 0 };
export function holdHandlers(onLong: () => void, ms = 450) {
  const clear = () => { if (shared.timer) clearTimeout(shared.timer); shared.timer = null; };
  return {
    onPointerDown: (e: React.PointerEvent) => { shared.fired = false; shared.x = e.clientX; shared.y = e.clientY; clear(); shared.timer = setTimeout(() => { shared.fired = true; navigator.vibrate?.(15); onLong(); }, ms); },
    onPointerMove: (e: React.PointerEvent) => { if (Math.hypot(e.clientX - shared.x, e.clientY - shared.y) > 10) clear(); },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}
/** In onClick of a holdHandlers item: true when the click ends a long press. */
export function heldClick(): boolean { const f = shared.fired; shared.fired = false; return f; }
