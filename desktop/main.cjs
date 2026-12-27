// Desktop shell: loads the live game site, so every web deploy reaches the app right away.
// Without a connection (and nothing cached by the site's service worker) it falls back to the copy
// built into the app, served over a private app:// scheme. The shell itself updates from GitHub Releases.
const { app, BrowserWindow, protocol, net, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { autoUpdater } = require('electron-updater');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

const ROOT = path.join(__dirname, 'app');
const GAME_URL = process.env.POKE_TOWER_URL || 'https://poke-tower.rp-chat.workers.dev/';

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 400,
    minHeight: 600,
    backgroundColor: '#121826',
    title: '포켓몬 타워',
    autoHideMenuBar: false,
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  // No menu bar, and Alt can't bring one up (with auto-hide it took the keyboard away from the game until the window was
  // switched away and back); its shortcuts (F11, reload) still work.
  win.setMenuBarVisibility(false);
  win.webContents.setUserAgent(win.webContents.getUserAgent() + ' PokeTowerDesktop');
  // Links to other sites open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  let offline = false;
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    // Only fall back when the game page itself can't load (no network), not for a missing image.
    if (!isMainFrame || offline || !url.startsWith(GAME_URL) || code === -3) return;
    offline = true;
    win.loadURL('app://game/index.html');
  });
  win.loadURL(GAME_URL);
}

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname)));
    if (!file.startsWith(ROOT)) return new Response('not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  if (app.isPackaged) {
    autoUpdater.checkForUpdatesAndNotify().catch(() => undefined);
    setInterval(() => autoUpdater.checkForUpdatesAndNotify().catch(() => undefined), 60 * 60 * 1000);
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
