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
  if (top?.classList.contains('overlay')) { top.click(); return true; } // backdrop click closes a modal
  return false;
}

export function installGlobalKeys() {
  window.addEventListener('keydown', e => {
    if (/^[1-9]$/.test(e.key) && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const t = e.target as HTMLElement;
      if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.tagName === 'SELECT') return;
      // Numbered lists ([data-numkeys]) outside battle: the topmost visible one.
      setTimeout(() => {
        if (e.defaultPrevented) return;
        const lists = [...document.querySelectorAll<HTMLElement>('[data-numkeys]')].filter(visible);
        const btn = lists[lists.length - 1]?.querySelectorAll<HTMLButtonElement>(':scope > button')[+e.key - 1];
        if (btn && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true') btn.click();
      }, 0);
      return;
    }
    if (e.key !== 'Escape' || e.repeat) return;
    const t = e.target as HTMLElement;
    if (t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.tagName === 'SELECT') { t.blur(); return; }
    // Let the screen's own handlers (registered later) run first.
    setTimeout(() => { if (!e.defaultPrevented) closeTop(); }, 0);
  });
}
