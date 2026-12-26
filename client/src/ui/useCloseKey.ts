// The key that opened a window closes it too (스마트로토무 K, 트레이너 카드 J): not while typing, nor with another window over it.
import { useEffect, useRef } from 'react';
import { actionOf, keyOf, type KeyAction } from './keymap';

export function useCloseKey(act: KeyAction, on: boolean, close: () => void) {
  const fn = useRef(close);
  fn.current = close;
  useEffect(() => {
    if (!on) return;
    const over = act === 'phone' ? 1 : 0;   // the phone itself is a window, the card is a screen
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (t && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (actionOf(keyOf(e)) !== act || document.querySelectorAll('.overlay').length > over) return;
      e.preventDefault();
      fn.current();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [act, on]);
}
