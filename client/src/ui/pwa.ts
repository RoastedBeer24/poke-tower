import { useSyncExternalStore } from 'react';

// Install prompt (Chrome / Edge / Android) and service-worker update handling.
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let installEvent: InstallEvent | null = null;
let updateReady: (() => void) | null = null;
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
    () => (installEvent ? 1 : 0) + (updateReady ? 2 : 0),
  );
}
export const canInstall = () => !!installEvent;
export const hasUpdate = () => !!updateReady;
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
    // Check for a new version every 30 minutes while the game is open.
    setInterval(() => navigator.serviceWorker.getRegistration().then(r => r?.update()), 30 * 60 * 1000);
  } catch {
    /* PWA plugin disabled (desktop build) */
  }
}
