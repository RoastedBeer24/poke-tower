import { useSyncExternalStore } from 'react';
import { BUILD, onStale, setRecheck } from '../net/build';

// Install prompt (Chrome / Edge / Android) and service-worker update handling.
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let installEvent: InstallEvent | null = null;
let updateReady: (() => void) | null = null;
/** The server already has a newer build (version.json), even if it is still downloading. */
let newBuild = false;
const subs = new Set<() => void>();
const notify = () => subs.forEach(s => s());

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installEvent = e as InstallEvent;
  notify();
});
window.addEventListener('appinstalled', () => {
  installEvent = null;
  notify();
});

export async function promptInstall() {
  if (!installEvent) return false;
  await installEvent.prompt();
  const { outcome } = await installEvent.userChoice;
  installEvent = null;
  notify();
  return outcome === 'accepted';
}

export function usePwa() {
  return useSyncExternalStore(
    cb => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => (installEvent ? 1 : 0) + (updateReady ? 2 : 0) + (newBuild ? 4 : 0) + (updating ? 8 : 0) + (townBusy ? 16 : 0) + (updating && updatingFor() > 8000 ? 32 : 0),
  );
}
export const canInstall = () => !!installEvent;
export const hasUpdate = () => !!updateReady;
/** A new version is out but not downloaded yet. */
export const updateComing = () => newBuild && !updateReady;
export const applyUpdate = () => updateReady?.();
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
export const isDesktopApp = () => navigator.userAgent.includes('PokeTowerDesktop');

/** The page is updating now (the gate covers the screen). */
let updating = false;
let updatingSince = 0;
export const isUpdating = () => updating;
export const updatingFor = () => (updating ? Date.now() - updatingSince : 0);
/** A town corner (minigame, shop...) is open: a mid-play update waits until it is closed. Set by TownLobby. */
let townBusy = false;
export function setTownBusy(b: boolean) { if (townBusy !== b) { townBusy = b; notify(); } }
export const isTownBusy = () => townBusy;
/** A newer build is known (version.json, or the server refused this one). */
export const isOutdated = () => newBuild;

/** The server's build, or null when it can't be read (offline, the dev server, a slow answer). */
export async function serverBuild(ms = 4000): Promise<string | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store', signal: abort.signal });
    if (!r.ok) return null;
    const { build } = (await r.json()) as { build?: string };
    return typeof build === 'string' && build ? build : null;
  } catch { return null; } finally { clearTimeout(timer); }
}
function markNew() {
  if (newBuild) return;
  newBuild = true;
  notify();
  void navigator.serviceWorker?.getRegistration().then(reg => reg?.update()).catch(() => {});
}
/** 'new' = this page is out of date; 'same'; 'unknown' = couldn't tell (offline: play goes on). */
export async function checkBuild(): Promise<'same' | 'new' | 'unknown'> {
  if (newBuild) return 'new';
  const b = await serverBuild();
  if (!b || BUILD === 'dev') return 'unknown';
  if (b !== BUILD) { markNew(); return 'new'; }
  return 'same';
}
let lastRecheck = 0;
setRecheck(() => { if (Date.now() - lastRecheck > 30_000) { lastRecheck = Date.now(); void checkBuild(); } });
onStale(markNew);

/** Drop the service worker and its caches and load the page from the network. */
export async function hardReload() {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(regs.map(r => r.unregister()));
    const keys = (await globalThis.caches?.keys()) ?? [];
    await Promise.all(keys.map(k => caches.delete(k)));
  } catch { /* nothing to clear */ }
  const u = new URL(location.href);
  u.searchParams.set('v', String(Date.now()));
  location.replace(u.toString());
}
/** Get the new version: the downloaded service worker if it comes within a few seconds, else a clean reload. */
export async function updateNow() {
  if (updating) return;
  updating = true;
  updatingSince = Date.now();
  notify();
  if (isDesktopApp() || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return void hardReload();
  void navigator.serviceWorker.getRegistration().then(reg => reg?.update()).catch(() => {});
  for (let i = 0; i < 40 && !updateReady; i++) await new Promise(r => setTimeout(r, 250));
  if (updateReady) {
    updateReady();
    setTimeout(() => void hardReload(), 6000); // the new worker never took over
  } else void hardReload();
}

export async function registerPwa() {
  if (new URLSearchParams(location.search).has('v')) { // left by hardReload
    const u = new URL(location.href); u.searchParams.delete('v'); history.replaceState(history.state, '', u.toString());
  }
  // Ask the server for its build right away, whenever the app comes back to the front, and every 5 minutes (the PC app
  // too: it loads the live site, but a long-open window keeps the old page).
  void checkBuild();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void checkBuild(); });
  setInterval(() => void checkBuild(), 5 * 60 * 1000);
  setInterval(notify, 1000 * 2); // the gate's "taking long" button
  if (isDesktopApp() || !('serviceWorker' in navigator)) return;
  try {
    const { registerSW } = await import('virtual:pwa-register');
    const update = registerSW({
      onNeedRefresh() {
        updateReady = () => void update(true);
        notify();
      },
    });
  } catch {
    /* PWA plugin disabled (desktop build) */
  }
}
