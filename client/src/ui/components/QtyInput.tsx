import { useEffect, useRef, useState, type ReactNode } from 'react';

// A list that is being scrolled goes on scrolling when a picker slides under the mouse.
let scrolledAt = 0;
if (typeof window !== 'undefined') window.addEventListener('scroll', () => { scrolledAt = performance.now(); }, { capture: true, passive: true });

/** A quantity (owner's call, every amount picker): type the number, or scroll the mouse wheel over it (Shift = x10,
 *  ↑ / ↓ keys too), and 「최대」 puts in the most allowed. The value is always clamped to min..max. The wheel works over the
 *  whole nearest `[data-qty]` box (the picker and its button), and over `zone` (a selector: the thing being counted). */
export function QtyInput({ value, set, min = 1, max, step = 1, unit, maxButton = true, width = 72, zone }: {
  zone?: string;
  value: number; set: (n: number) => void; min?: number; max: number; step?: number; unit?: string; maxButton?: boolean; width?: number;
}) {
  const hi = Math.max(min, max);
  const clamp = (n: number) => Math.max(min, Math.min(hi, Math.round(n)));
  const [text, setText] = useState(String(value));
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { if (document.activeElement !== box.current) setText(String(value)); }, [value]);
  // Keep the value inside a max that dropped (less TP, fewer held).
  useEffect(() => { if (value > hi || value < min) set(clamp(value)); });
  const valueRef = useRef(value); valueRef.current = value;
  // React's onWheel is passive, so the page would scroll too: a real listener that can stop it.
  useEffect(() => {
    const me = box.current;
    if (!me) return;
    const els = [me.closest('[data-qty]') ?? me.parentElement!, ...(zone ? document.querySelectorAll(zone) : [])];
    const wheel = (e: WheelEvent) => {
      if (performance.now() - scrolledAt < 180) return;
      e.preventDefault();
      const dy = e.deltaY || e.deltaX;   // (Shift turns the wheel sideways in some browsers)
      if (!dy) return;
      const d = (dy < 0 ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
      const n = Math.max(min, Math.min(hi, valueRef.current + d));
      set(n); setText(String(n));
    };
    for (const el of els) (el as HTMLElement).addEventListener('wheel', wheel as EventListener, { passive: false });
    return () => { for (const el of els) (el as HTMLElement).removeEventListener('wheel', wheel as EventListener); };
  }, [min, hi, step, set, zone]);
  const commit = () => { const n = clamp(Number(text.replace(/[^0-9]/g, '')) || min); set(n); setText(String(n)); };
  return (
    <span className="qty-input">
      <input ref={box} type="text" inputMode="numeric" value={text} style={{ width }} aria-label="수량" title="마우스 휠로 조절 (Shift = 10배)"
        onChange={e => { const t = e.target.value.replace(/[^0-9]/g, ''); setText(t); if (t) set(clamp(Number(t))); }}
        onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter') { commit(); (e.target as HTMLInputElement).blur(); }
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const n = clamp(value + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1)); set(n); setText(String(n));
          }
        }} />
      {unit && <span className="muted">{unit}</span>}
      {maxButton && <button type="button" className="btn small" disabled={value >= hi} onClick={() => { set(hi); setText(String(hi)); }}>최대</button>}
    </span>
  );
}

/** How many can be bought: what the money covers, at most `cap`. */
export const canBuy = (money: number, price: number, cap = 999) => Math.max(1, Math.min(cap, price > 0 ? Math.floor(money / price) : cap));
/** A quantity with the button that uses it (buying, selling, melting...): type or scroll, then press. */
export function QtyGo({ max, label, onGo, disabled, title, primary, width = 48, unit, maxButton }: {
  maxButton?: boolean;
  max: number; label: (n: number) => ReactNode; onGo: (n: number) => void; disabled?: boolean | ((n: number) => boolean); title?: string; primary?: boolean; width?: number; unit?: string;
}) {
  const [n0, setN] = useState(1), n = Math.min(n0, Math.max(1, max));
  const off = typeof disabled === 'function' ? disabled(n) : !!disabled;
  return (
    <span className="qty-go" data-qty>
      {max > 1 && <QtyInput value={n} set={setN} max={max} width={width} unit={unit} maxButton={maxButton} />}
      <button type="button" className={'btn small' + (primary ? ' primary' : '')} disabled={off} title={title} onClick={() => onGo(n)}>{label(n)}</button>
    </span>
  );
}
