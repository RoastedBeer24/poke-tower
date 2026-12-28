import { cloneElement, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PEvent, type FocusEvent as FEvt, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { richPlain, richTokens, type RichGame } from '../richText';
import { Rich } from './RichText';

type Own = { onPointerEnter?: (e: PEvent<HTMLElement>) => void; onPointerLeave?: (e: PEvent<HTMLElement>) => void; onPointerDown?: (e: PEvent<HTMLElement>) => void; onFocus?: (e: FEvt<HTMLElement>) => void; onBlur?: (e: FEvt<HTMLElement>) => void };
/** An explanation in a bubble beside its child (an element of the page, not a component) while the pointer rests on it, a finger is held on it or the keyboard is there: in place of the browser's `title`, which shows plain
 *  text late and never on touch. `tip` = what it says (nothing = no bubble); `wait` = ms before it comes; `press` = whether it stays when the child is pressed. The bubble takes no pointer, lies over every window and keeps inside the screen. */
export function Bubble({ tip, children, wait = 130, press = true, width = 320 }: { tip: ReactNode | (() => ReactNode); children: ReactElement<Own>; wait?: number; press?: boolean; width?: number }) {
  const [at, setAt] = useState<HTMLElement | null>(null), timer = useRef(0), box = useRef<HTMLDivElement>(null), own = children.props;
  const show = (el: HTMLElement, ms = wait) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setAt(el), ms); }, hide = () => { clearTimeout(timer.current); setAt(null); };
  useEffect(() => () => clearTimeout(timer.current), []);
  // it follows its child (which may move: the buttons beside a Pokemon) and goes with it
  useLayoutEffect(() => {
    const b = box.current; if (!at || !b) return; if (!at.isConnected) { setAt(null); return; } const r = at.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, up = r.top - h - 8 >= 6 || r.top > innerHeight - r.bottom;
    b.style.left = `${Math.round(Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)))}px`; b.style.top = `${Math.round(Math.max(6, Math.min(innerHeight - h - 6, up ? r.top - h - 8 : r.bottom + 8)))}px`; b.style.visibility = 'visible';
  });
  const child = cloneElement(children, tip ? {
    onPointerEnter: (e: PEvent<HTMLElement>) => { own.onPointerEnter?.(e); show(e.currentTarget, e.pointerType === 'mouse' ? wait : 350); },
    onPointerLeave: (e: PEvent<HTMLElement>) => { own.onPointerLeave?.(e); hide(); },
    onPointerDown: (e: PEvent<HTMLElement>) => { own.onPointerDown?.(e); if (!press) hide(); },
    onFocus: (e: FEvt<HTMLElement>) => { own.onFocus?.(e); if (e.currentTarget.matches(':focus-visible')) show(e.currentTarget); },
    onBlur: (e: FEvt<HTMLElement>) => { own.onBlur?.(e); hide(); },
  } : {});
  return <>{child}{at && tip && createPortal(<div ref={box} className="bubble rt-dark" role="tooltip" style={{ maxWidth: `min(${width}px, calc(100vw - 12px))`, visibility: 'hidden' }}>{typeof tip === 'function' ? tip() : tip}</div>, document.body)}</>;
}

/** An effect text for a bubble: a sentence a line, and under it what its game words mean (nobody can point at a word inside a bubble). */
export function RichTip({ t, g, title }: { t: string; g: RichGame; title?: ReactNode }) {
  const words = [...new Set(t.split('\n').flatMap(l => richTokens(l, g)).map(x => x.tip).filter((x): x is string => !!x))];
  return <>{title && <b className="bubble-t">{title}</b>}{t.split('\n').map((l, i) => <Rich key={i} t={l} g={g} lines />)}{words.length > 0 && <span className="bubble-words">{words.map(w => <span key={w}>{richPlain(w)}</span>)}</span>}</>;
}
