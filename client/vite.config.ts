import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

// The build's id (git commit): players on the same build share the town presence room (net/room.ts getPresence).
const BUILD = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'dev'; } })();

// The HD drawings' marks (public/scenes/hd, ui/scene/hd.ts): a hash of each file, asked for with it, so a cached one never goes stale.
const HD_MARKS = (() => { const dir = fileURLToPath(new URL('./public/scenes/hd/', import.meta.url)); return Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.bin')).map(f => [f.slice(0, -4), createHash('sha1').update(readFileSync(dir + f)).digest('hex').slice(0, 8)])); })();

// The desktop app loads the build from disk, so it skips the service worker.
const desktop = process.env.BUILD_TARGET === 'desktop';

// @pkmn/sim data the game never uses (learnsets of every generation, legality, gens 1-8, English texts, Pokemon GO): replaced
// with empty stubs so the download is several MB smaller. See src/stubs and tools/build-learnsets.mjs.
const stub = (f: string) => fileURLToPath(new URL(`./src/stubs/${f}`, import.meta.url));
const simStubs = {
  name: 'sim-stubs',
  enforce: 'pre' as const,
  resolveId(source: string, importer?: string) {
    if (!importer || !/@pkmn[\\/]sim[\\/]/.test(importer)) return null;
    if (/(^|\/)learnsets\.mjs$/.test(source)) return stub('sim-learnsets.mjs');
    if (/(^|\/)legality\.mjs$/.test(source)) return stub('sim-legality.mjs');
    if (/mods\/gen[1-8][a-z]*\/index\.mjs$/.test(source)) return stub('sim-oldgen.mjs');
    if (/data\/text\/(abilities|items|moves|default)\.mjs$/.test(source)) return stub('sim-text.mjs');
    if (/(^|\/)pokemongo\.mjs$/.test(source)) return stub('sim-pokemongo.mjs');
    return null;
  },
};

// version.json: the build id, read fresh (never cached) at start-up so an installed app learns of an update at once.
const versionFile = { name: 'version-file', generateBundle(this: { emitFile: (f: { type: 'asset'; fileName: string; source: string }) => void }) { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) }); } };

export default defineConfig({
  define: { __BUILD__: JSON.stringify(BUILD), __HD_MARKS__: JSON.stringify(HD_MARKS) },
  // @pkmn/sim saves battles with references built from class names ("[Pokemon:p1a]"); minified names break resume.
  esbuild: { keepNames: true },
  base: desktop ? './' : '/',
  server: process.env.NOHMR ? { hmr: false } : undefined, // several checks at once: a page is not thrown away because another file was saved
  plugins: [
    versionFile,
    simStubs,
    react(),
    !desktop &&
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['favicon.png', 'apple-touch-icon.png'],
        manifest: {
          name: '포켓몬 타워',
          short_name: '포켓몬 타워',
          description: '200층의 탑을 오르는 포켓몬 로그라이크 팬게임',
          lang: 'ko',
          start_url: '/',
          display: 'standalone',
          orientation: 'any',
          background_color: '#121826',
          theme_color: '#121826',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,woff2,png}'],
          // ~1250 follower sprites, the move effect sheets and the minigames' effects / sounds: fetched when needed, not installed up front.
          globIgnores: ['**/town/follow/**', '**/movefx/**', '**/forge/**', '**/minifx/**', '**/sealfx/**', '**/pikavolley/**', '**/legend/**', '**/raid/**', '**/front/**', '**/party/**', '**/mon3d/**', '**/scenes/hd/party_*'],
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /\/town\/follow\//,
              handler: 'CacheFirst',
              options: { cacheName: 'town-follow', expiration: { maxEntries: 1500 }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              // the tilted worlds (tools/pixtown): each asked for with its own mark (?v=), so a cached one never goes stale
              urlPattern: /\/scenes\//,
              handler: 'CacheFirst',
              options: { cacheName: 'scenes', expiration: { maxEntries: 160 }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              // this game's move effects (tools/movefx): same names when rebuilt, so the cached copy is refreshed in the background
              urlPattern: /\/(movefx|forge|minifx|sealfx|legend|raid|front|party)\//,
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'movefx', expiration: { maxEntries: 560 }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              // the Pokemon's bodies of boxes (tools/pokemodels/ingame.mjs), 20 KB each
              urlPattern: /\/mon3d\//,
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'mon3d', expiration: { maxEntries: 1500 }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              // Pokemon / item sprites and cries
              urlPattern: /^https:\/\/raw\.githubusercontent\.com\/(PokeAPI\/sprites\/|pagefaultgames\/pokerogue-assets\/beta\/images\/)/,
              handler: 'CacheFirst',
              options: { cacheName: 'pokeapi-assets', expiration: { maxEntries: 20000, maxAgeSeconds: 60 * 60 * 24 * 90 }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              // Move animation data
              urlPattern: /^https:\/\/raw\.githubusercontent\.com\/pagefaultgames\/pokerogue-assets\/beta\/battle-anims\//,
              handler: 'CacheFirst',
              options: { cacheName: 'battle-anims', expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 90 }, cacheableResponse: { statuses: [0, 200] } },
            },
            {
              // Music, cries and sound effects (range requests for <audio>); filled by "에셋 미리 받기" too
              urlPattern: /^https:\/\/raw\.githubusercontent\.com\/pagefaultgames\/pokerogue-assets\/beta\/audio\//,
              handler: 'CacheFirst',
              options: { cacheName: 'game-audio-v2', rangeRequests: true, expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 90 }, cacheableResponse: { statuses: [200] } },
            },
            {
              urlPattern: /^https:\/\/play\.pokemonshowdown\.com\/sprites\//,
              handler: 'CacheFirst',
              options: { cacheName: 'trainer-sprites', expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 90 }, cacheableResponse: { statuses: [0, 200] } },
            },
          ],
        },
      }),
  ].filter(Boolean),
  resolve: desktop ? { alias: { 'virtual:pwa-register': fileURLToPath(new URL('./src/ui/pwa-stub.ts', import.meta.url)) } } : undefined,
  build: {
    chunkSizeWarningLimit: 9000,
    // The simulator, React and the generated name / learnset tables change far less often than the game: kept in their own
    // files so a deploy only makes returning players download the game's code again (the browser keeps the rest cached).
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (/node_modules[\\/]@pkmn[\\/]/.test(id)) return 'sim';
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react';
          if (/[\\/]src[\\/]data[\\/]gen[\\/]/.test(id)) return 'gamedata';
          return undefined;
        },
      },
    },
  },
});
