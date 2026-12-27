// 확인 창 / 입력 창 inside the game (2026-12, owner's report: input now and then stopped until the window was switched away and
// back). The browser's own confirm() / prompt() are never used: in the PC app a closed native dialog can leave the page without the
// keyboard until the window loses and gets focus again, prompt() does not exist there at all, and neither can be worked with a
// gamepad. `await askYes(text)` = true / false, `await askLine(text, init)` = the text or null. While one is open nothing else gets a
// key (as with the native ones), real-time games hold still (`bits.tsx` `howtoOpen`) and Esc / right click = 취소.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { holdInput } from './inputGuard';
import { Kbd } from './components/Kbd';
import { keyFor, keyOf } from './keymap';

type Q = { id: number; text: string; field?: { init: string; max: number }; yes: string; no: string; done: (v: boolean | string | null) => void };
let queue: Q[] = [], n = 0, hosted = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
const push = (q: Omit<Q, 'id'>) => { queue = [...queue, { ...q, id: ++n }]; emit(); };
/** `?e2e` pages answer yes at once (as the tests' dialog handler did) unless `window.__ptAsk = 'show'`. */
const auto = () => typeof window !== 'undefined' && new URLSearchParams(location.search).has('e2e') && (window as unknown as { __ptAsk?: string }).__ptAsk !== 'show';

/** A 확인 창 is open (real-time games hold still, as under an explanation). */
export const askOpen = () => queue.length > 0;

/** 「확인 / 취소」: true = 확인. */
export function askYes(text: string, o: { yes?: string; no?: string } = {}): Promise<boolean> {
  if (auto()) return Promise.resolve(true);
  if (!hosted) return Promise.resolve(typeof window === 'undefined' || window.confirm(text));   // never without its window (tests of a lone component)
  return new Promise(res => push({ text, yes: o.yes ?? '확인', no: o.no ?? '취소', done: v => res(v === true) }));
}
/** A line of text: what was written, or null = 취소. */
export function askLine(text: string, init = '', max = 40): Promise<string | null> {
  if (auto() || !hosted) return Promise.resolve(init);   // no window to write in: the suggested text
  return new Promise(res => push({ text, field: { init, max }, yes: '확인', no: '취소', done: v => res(typeof v === 'string' ? v : null) }));
}

/** Mounted once (App.tsx): shows the first open question over everything. */
export function AskHost() {
  const q = useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => queue[0] ?? null, () => null);
  const box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null), back = useRef<HTMLElement | null>(null);
  useEffect(() => { hosted++; return () => { hosted--; }; }, []);
  const id = q?.id;
  const close = useRef<(v: boolean | string | null) => void>(() => undefined);
  close.current = v => {
    if (!q || !queue.includes(q)) return;
    queue = queue.filter(x => x !== q); holdInput(200); emit(); q.done(v);
    const b = back.current; if (b && b.isConnected) setTimeout(() => b.focus?.(), 0);
  };
  useEffect(() => {
    if (!q) return;
    back.current = document.activeElement as HTMLElement | null;
    holdInput(250);   // the press that opened it never answers it
    (field.current ?? box.current?.querySelector<HTMLButtonElement>('button'))?.focus(); field.current?.select();
    const btns = () => [...(box.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const no = () => close.current(q.field ? null : false), yes = () => close.current(q.field ? field.current!.value : true);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Alt' || e.key === 'Shift' || e.key === 'Control' || e.key === 'Meta') return;
      if (e.type === 'keyup') return;   // key-ups pass: whatever was held when it opened lets go
      e.stopImmediatePropagation();     // nothing under it gets the key
      const inField = e.target === field.current;
      if (e.ctrlKey || e.metaKey) return;   // copy / paste in the field
      if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) no(); return; }
      if (e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; const at = document.activeElement as HTMLButtonElement | null; if (at && btns().includes(at)) at.click(); else yes(); return; }
      if (inField) return;              // typing
      e.preventDefault(); if (e.repeat) return;
      const k = keyOf(e), B = btns(), at = B.indexOf(document.activeElement as HTMLButtonElement);
      if (k === ' ' || k === keyFor('A')) (B[at] ?? B[0])?.click();   // the player's own A / B keys
      else if (k === keyFor('B') || k === 'Backspace') no();
      else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Tab' || k === 'a' || k === 'd') B[(Math.max(0, at) + (k === 'ArrowLeft' || k === 'a' ? B.length - 1 : 1)) % B.length]?.focus();
    };
    window.addEventListener('keydown', key, true); window.addEventListener('keyup', key, true);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('keyup', key, true); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!q) return null;
  return createPortal(
    <div className="overlay ask-overlay" role="alertdialog" aria-modal="true" aria-label="확인">
      <div className="modal box ask" ref={box} key={q.id}>
        <p className="ask-text">{q.text.split('\n').map((l, i) => <span key={i}>{l}<br /></span>)}</p>
        {q.field && <input ref={field} className="ask-field" type="text" defaultValue={q.field.init} maxLength={q.field.max} autoComplete="off" />}
        <div className="row ask-btns">
          <button type="button" className="btn primary" onClick={() => close.current(q.field ? field.current!.value : true)}><Kbd k="Enter" />{q.yes}</button>
          <button type="button" className="btn" data-esc onClick={() => close.current(q.field ? null : false)}><Kbd k="Esc" />{q.no}</button>
        </div>
      </div>
    </div>, document.body);
}
