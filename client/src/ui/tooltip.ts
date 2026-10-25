// One floating tooltip for every element with a data-tip attribute.
// Shows on mouse hover, and on touch when the element is tapped or held; it is never clipped by panels.
let box: HTMLDivElement | null = null;
let owner: Element | null = null;

function show(el: Element) {
  const text = el.getAttribute('data-tip');
  if (!text) return hide();
  box ??= Object.assign(document.createElement('div'), { className: 'float-tip', role: 'tooltip' });
  if (!box.isConnected) document.body.appendChild(box);
  owner = el;
  box.textContent = text;
  box.style.visibility = 'hidden';
  box.style.display = 'block';
  const r = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const x = Math.max(8, Math.min(window.innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2));
  const y = r.top - b.height - 8 >= 8 ? r.top - b.height - 8 : r.bottom + 8;
  box.style.left = `${x}px`;
  box.style.top = `${y}px`;
  box.style.visibility = 'visible';
}
function hide() {
  owner = null;
  if (box) box.style.display = 'none';
}

document.addEventListener('pointerover', e => {
  const el = (e.target as Element | null)?.closest?.('[data-tip]');
  if (el && el !== owner) show(el);
  else if (!el) hide();
});
document.addEventListener('pointerdown', e => {
  const el = (e.target as Element | null)?.closest?.('[data-tip]');
  if (el) show(el);
  else hide();
}, true);
document.addEventListener('scroll', hide, true);
// Hide when the element under the tooltip goes away (screen changes).
setInterval(() => { if (owner && !owner.isConnected) hide(); }, 500);
