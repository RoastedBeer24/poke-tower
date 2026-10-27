import { useSyncExternalStore } from 'react';

// Install prompt (Chrome / Edge / Android) and service-worker update handling.
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let installEvent: InstallEvent | null = null;
let updateReady: (() => void) | null = null;
/** The server already has a newer build (version.json), even if it is still downloading. */
let newBuild = false;
declare const __BUILD__: string;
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
    () => (installEvent ? 1 : 0) + (updateReady ? 2 : 0) + (newBuild ? 4 : 0),
  );
}
export const canInstall = () => !!installEvent;
export const hasUpdate = () => !!updateReady;
/** A new version is out but not downloaded yet. */
export const updateComing = () => newBuild && !updateReady;
export const applyUpdate = () => updateReady?.();
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
export const isDesktopApp = () => navigator.userAgent.includes('PokeTowerDesktop');

export async function registerPwa() {
  if (isDesktopApp() || !('serviceWorker' in navigator)) return;
  try {
    const { registerSW } = await import('virtual:pwa-register');
    const update = registerSW({
      onNeedRefresh() {
        updateReady = () => void update(true);
        notify();
      },
    });
    // Ask the server for its build right away, whenever the app comes back to the front, and every 30 minutes;
    // a different build starts the download at once and shows the update notice.
    const check = async () => {
      try {
        const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        const { build } = (await r.json()) as { build?: string };
        if (build && typeof __BUILD__ === 'string' && build !== __BUILD__ && !newBuild) { newBuild = true; notify(); }
        if (newBuild) void navigator.serviceWorker.getRegistration().then(reg => reg?.update());
      } catch { /* offline */ }
    };
    void check();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void check(); });
    setInterval(check, 30 * 60 * 1000);
  } catch {
    /* PWA plugin disabled (desktop build) */
  }
}
