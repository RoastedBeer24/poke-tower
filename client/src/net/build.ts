// This page's build (git hash at build time, 'dev' in the dev server), sent with every API request and room socket so
// the server can turn away an old version (426 + `update`). A refusal tells `ui/pwa.ts`, which then updates the page.
declare const __BUILD__: string;
export const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';

const staleSubs = new Set<() => void>();
/** The server said this build is out of date. */
export function onStale(fn: () => void) { staleSubs.add(fn); return () => staleSubs.delete(fn); }
export function reportStale() { staleSubs.forEach(f => f()); }

let recheckFn: (() => void) | null = null;
/** A room socket could not connect: maybe the server turned this build away. Ask `ui/pwa.ts` to look (throttled there). */
export function requestRecheck() { recheckFn?.(); }
export function setRecheck(fn: () => void) { recheckFn = fn; }
