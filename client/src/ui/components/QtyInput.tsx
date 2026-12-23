import { useEffect, useRef, useState } from 'react';

/** A quantity (owner's call, every amount picker): type the number, or scroll the mouse wheel over it (Shift = x10,
 *  ↑ / ↓ keys too), and 「최대」 puts in the most allowed. The value is always clamped to min..max. */
export function QtyInput({ value, set, min = 1, max, step = 1, unit, maxButton = true, width = 72 }: {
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
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = (e.deltaY < 0 ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
      const n = Math.max(min, Math.min(hi, valueRef.current + d));
      set(n); setText(String(n));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [min, hi, step, set]);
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
