// PC: Esc closes whatever is on top. Screens with their own key handling (town, battle) go first;
// if none of them used the key, this closes the topmost window, or presses the screen's back button.
const BACK = ['닫기', '취소', '뒤로', '돌아가기'];

const label = (b: HTMLElement) => (b.textContent ?? '').replace(/^Esc/, '').trim();
const visible = (el: HTMLElement) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed';

function closeTop(): boolean {
  const overlays = [...document.querySelectorAll<HTMLElement>('.overlay, [role=dialog]')].filter(visible);
  const top = overlays[overlays.length - 1];
  const scope: ParentNode = top ?? document;
  const marked = [...scope.querySelectorAll<HTMLButtonElement>('button[data-esc]:not([disabled])')].filter(visible);
  if (marked.length) { marked[marked.length - 1].click(); return true; }
  const btns = [...scope.querySelectorAll<HTMLButtonElement>('button:not([disabled])')].filter(b => visible(b) && BACK.includes(label(b)));
  if (btns.length) { btns.sort((a, b) => BACK.indexOf(label(a)) - BACK.indexOf(label(b))); btns[0].click(); return true; }
  return false;
}

export function installGlobalKeys() {
  installGlobalMouse();
  window.addEventListener('keydown', e => {
    if (/^[1-9]$/.test(e.key) && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const t = e.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.tagName === 'SELECT') return;
      // Numbered lists ([data-numkeys]) outside battle: the topmost visible one.
      setTimeout(() => {
        if (e.defaultPrevented) return;
        let lists = [...document.querySelectorAll<HTMLElement>('[data-numkeys]')].filter(l => visible(l) && !l.closest('.rotom-dock'));   // the phone beside the town never takes the town's keys
        // A window on top (an info sheet, a confirm) shields the lists behind it.
        const top = [...document.querySelectorAll<HTMLElement>('.overlay')].filter(visible).pop();
        if (top) lists = lists.filter((l) => top.contains(l));
        // The topmost list's buttons by number; a lone [data-numkeys] button (start, deal, ...) is 1 when no list has a 1.
        const list = lists.filter(l => !l.matches('button')).pop();
        // a list of cards: the button marked [data-num] in each card (when the list has no buttons of its own)
        const direct = list?.querySelectorAll<HTMLButtonElement>(':scope > button');
        const btn = (direct?.length ? direct : list?.querySelectorAll<HTMLButtonElement>('button[data-num]'))?.[+e.key - 1]
          ?? (e.key === '1' ? lists.filter(l => l.matches('button') && !(l as HTMLButtonElement).disabled).pop() as HTMLButtonElement | undefined : undefined);
        if (btn && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true') btn.click();
      }, 0);
      return;
    }
    if (e.key !== 'Escape' || e.repeat) return;
    const t = e.target as HTMLElement;
    if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.tagName === 'SELECT') { t.blur(); if (!/^(checkbox|radio|range)$/.test((t as HTMLInputElement).type)) return; }   // (leaving a text field first; a ticked box has nothing to leave)
    // Let the screen's own handlers (registered later) run first.
    setTimeout(() => { if (!e.defaultPrevented) closeTop(); }, 0);
  });
}

// ---- Mouse (PC) ----
// Right click = Esc (back), everywhere except where the browser's own menu is wanted (text fields, selected
// text) and canvases that take clicks themselves (mining, map drawing, or anything marked data-no-back); in town
// it is B, like Esc.
// The wheel scrolls sideways rows that only scroll horizontally.
const editable = (el: Element | null) => !!el?.closest('input, textarea, select, [contenteditable=""], [contenteditable=true]');
let mouseDown = { button: -1, at: 0 };

/** The same as pressing Esc: the screen's own handlers first (town = B, battle = back), then closeTop. */
export function pressBack() {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
}

function onContextMenu(e: MouseEvent) {
  const t = e.target as Element | null;
  if (editable(t)) return;
  if (String(window.getSelection?.() ?? '').trim()) return; // copying text (a room code, ...)
  // Only a real right click with the mouse: a long press on a touch screen also fires contextmenu.
  const pt = (e as PointerEvent).pointerType;
  if ((pt && pt !== 'mouse') || mouseDown.button !== 2 || Date.now() - mouseDown.at > 2000) return;
  e.preventDefault();
  if (t?.closest('.map-draw, [data-testid=dig-canvas], [data-no-back]')) return; // drawing on the map, the mining minigame
  pressBack();
}

const scrolls = (v: string) => v === 'auto' || v === 'scroll' || v === 'overlay';
function onWheel(e: WheelEvent) {
  if (e.defaultPrevented || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
  const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
  for (let el = e.target as Element | null; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const cs = getComputedStyle(el);
    // A list that scrolls up and down (and still can this way): the browser does it.
    if (scrolls(cs.overflowY) && el.scrollHeight > el.clientHeight + 1 && (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return;
    if (scrolls(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && (dy > 0 ? el.scrollLeft + el.clientWidth < el.scrollWidth - 1 : el.scrollLeft > 0)) {
      el.scrollLeft += dy;
      e.preventDefault();
      return;
    }
  }
}

export function installGlobalMouse() {
  window.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') mouseDown = { button: e.button, at: Date.now() }; }, true);
  window.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('wheel', onWheel, { passive: false });
}
