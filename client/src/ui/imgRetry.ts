// Small pictures (Pokemon and item icons) come from another server, which now and then turns a request down when many come at once (429): such a picture is asked for again a little later, twice at most.
// Pictures with an `onError` of their own go on to their stand-in as before, so they are left alone once their address has changed.
const tries = new WeakMap<HTMLImageElement, { url: string; n: number }>();
const WAIT = [1500, 6000];
window.addEventListener('error', e => {
  const el = e.target; if (!(el instanceof HTMLImageElement) || !/^https:\/\/raw\.githubusercontent\.com\//.test(el.currentSrc || el.src)) return;
  const url = el.src, was = tries.get(el), n = was?.url === url ? was.n : 0; if (n >= WAIT.length) return; tries.set(el, { url, n: n + 1 });
  setTimeout(() => { if (el.isConnected && el.src === url && !el.naturalWidth) { el.removeAttribute('src'); el.src = url; } }, WAIT[n]! * (0.8 + Math.random() * 0.6));
}, true);
