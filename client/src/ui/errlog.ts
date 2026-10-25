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
window.addEventListener('error', e => push('uncaught', [e.error ?? e.message]));
window.addEventListener('unhandledrejection', e => push('promise', [e.reason]));
export const recentErrors = () => [...lines];
