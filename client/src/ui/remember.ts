// Windows remember their last tab and, for wide windows, their size (owner's pick, 개선안 34): kept per device in
// localStorage (pt:tab:<key>, pt:win:<key>), never in the save.
import { useEffect, useRef, useState } from 'react';

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

/** useState for a tab that comes back next time; `ok` rejects a stored value the window no longer has. */
export function useTab<T extends string>(key: string, init: T, ok: (v: string) => boolean = () => true): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => { const s = read('pt:tab:' + key); return s && ok(s) ? (s as T) : init; });
  return [v, (n: T) => { setV(n); write('pt:tab:' + key, n); }];
}

/** A resizable window's size: restored on open, saved when the player drags its corner (ResizeObserver). */
export function useWinSize(key: string | undefined) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!key || !el || typeof ResizeObserver === 'undefined') return;
    const s = read('pt:win:' + key);
    if (s) { const [w, h] = s.split('x').map(Number); if (w > 300) el.style.width = `${Math.min(w, innerWidth - 16)}px`; if (h > 200) el.style.height = `${Math.min(h, innerHeight - 40)}px`; }
    let first = true;
    const ro = new ResizeObserver(() => {
      if (first) { first = false; return; }   // the opening size is not a choice
      if (el.style.width || el.style.height) write('pt:win:' + key, `${Math.round(el.offsetWidth)}x${Math.round(el.offsetHeight)}`);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [key]);
  return ref;
}
