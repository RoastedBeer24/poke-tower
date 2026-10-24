// Used instead of the PWA plugin's module in the desktop build (no service worker there).
export function registerSW() {
  return () => Promise.resolve();
}
