// Keeps the last errors and warnings so a bug report can include them.
const MAX = 60;
const lines: string[] = [];
const push = (kind: string, args: unknown[]) => {
  const text = args.map(a => (a instanceof Error ? `${a.message}\n${a.stack ?? ''}` : typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })())).join(' ');
  lines.push(`[${new Date().toISOString()}] ${kind}: ${text.slice(0, 2000)}`);
  if (lines.length > MAX) lines.shift();
};
const origError = console.error.bind(console);
const origWarn = console.warn.bind(console);
console.error = (...a: unknown[]) => { push('error', a); origError(...a); };
console.warn = (...a: unknown[]) => { push('warn', a); origWarn(...a); };
const crashSubs = new Set<(msg: string) => void>();
/** Called for uncaught errors (used to send an automatic report from battles). */
export const onCrash = (cb: (msg: string) => void) => void crashSubs.add(cb);
export const crash = (kind: string, err: unknown) => {
  push(kind, [err]);
  const msg = err instanceof Error ? err.message : String(err);
  crashSubs.forEach(cb => { try { cb(msg); } catch { /* never throw from the error handler */ } });
};
window.addEventListener('error', e => crash('uncaught', e.error ?? e.message));
window.addEventListener('unhandledrejection', e => crash('promise', e.reason));
export const recentErrors = () => [...lines];
