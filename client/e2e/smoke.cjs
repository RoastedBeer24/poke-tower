// Browser smoke test of the built game: node e2e/smoke.cjs http://localhost:4173
// Covers login (offline) -> new save -> town keys / fast travel -> settings Esc -> a climb up to the
// map -> a full Battle Factory battle by keyboard -> recovery of a damaged save. Fails on page errors.
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://localhost:4173').replace(/\/$/, '') + '/?e2e';

const steps = [];
const step = async (name, fn) => { const t = Date.now(); await fn(); steps.push(`ok  ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`); console.log(steps[steps.length - 1]); };
const fail = msg => { throw new Error(msg); };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const text = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  const pt = (code, arg) => page.evaluate(([c, a]) => { const h = window.__pt; return c === 'go' ? h.go(a) : h.openFacility(a); }, [code, arg]);
  const login = async () => {
    await page.getByText('시작하기').click();
    await page.getByText('오프라인으로 플레이').click();
    // One save per account: no save yet = the character screen, otherwise straight into the town.
    await page.getByText('캐릭터 만들기').or(page.locator('canvas.town-canvas')).first().waitFor({ timeout: 30000 });
  };
  try {
    await step('title and offline login', async () => {
      await page.goto(BASE);
      // Fast battles for the test: 4x speed, no move animations, instant HP bars.
      await page.evaluate(() => localStorage.setItem('pt:settings', JSON.stringify({ battleSpeed: 4, battleAnim: false, hpSpeed: 'instant', textSpeed: 'fast' })));
      await page.reload();
      await page.waitForFunction(() => !!window.__pt, null, { timeout: 30000 });
      await login();
    });
    await step('new save opens the town', async () => {
      await page.locator('input').first().fill('테스트');
      await page.getByText('모험 시작').click();
      await page.waitForSelector('canvas.town-canvas', { timeout: 30000 });
      // Advance any dialogue until the box is gone (slow machines need more presses).
      await page.waitForTimeout(1500);
      for (let i = 0; i < 20 && await page.locator('.town-talk-box').count(); i++) { await page.keyboard.press('u'); await page.waitForTimeout(400); }
    });
    await step('town: O opens the menu, Esc closes it, no fast travel', async () => {
      await page.waitForTimeout(1500);
      await page.keyboard.press('o');
      await page.waitForSelector('.town-menu');
      await page.keyboard.press('Escape');
      await page.waitForSelector('.town-menu', { state: 'detached' });
      await page.keyboard.press('o');
      await page.waitForSelector('.town-menu');
      if (await page.locator('.town-menu button', { hasText: '빠른 이동' }).count()) throw new Error('fast travel is shown');
      await page.keyboard.press('Escape');
      await page.waitForSelector('.town-menu', { state: 'detached' });
    });
    await step('settings: Esc goes back', async () => {
      await pt('go', 'settings');
      await page.waitForSelector('text=에셋 미리 받기');
      await page.keyboard.press('Escape');
      await page.waitForSelector('canvas.town-canvas');
    });
    await step('a climb starts and shows the map', async () => {
      await pt('go', 'setup');
      await page.getByText('스타팅 포켓몬 고르기').click();
      await page.locator('button.card').first().click();
      await page.getByText('파티에 넣기').click();
      await page.getByText('이 파티로 시작').click();
      await page.waitForFunction(() => window.__pt.getState().screen === 'map', null, { timeout: 30000 });
      await page.waitForTimeout(1500);
      await pt('go', 'lobby');
    });
    await step('battle factory: pick rentals and fight one battle by keyboard', async () => {
      await pt('facility', 'factory');
      // First visit: the facility guide opens; close it.
      // (it can open a moment after the screen, so wait for it rather than checking once)
      const ok = page.getByText('알겠어요');
      if (await ok.waitFor({ timeout: 3000 }).then(() => true, () => false)) await ok.click();
      await page.getByText('도전 시작').click();
      for (let k = 0; k < 3; k++) await page.locator('button.card').nth(k).click();
      await page.getByText('이 3마리로 시작').click();
      await page.getByRole('button', { name: '도전' }).first().click();
      await page.waitForSelector('.arena', { timeout: 30000 });
      const t0 = Date.now();
      while (Date.now() - t0 < 240000) {
        if (!(await page.locator('.arena').count())) break; // back on the facility screen
        // 1 picks the first command / move; a forced switch may need 2 or 3 (fainted ones are disabled).
        for (const k of ['1', '1', '2', '3']) await page.keyboard.press(k);
        await page.keyboard.press('Space');
        await page.waitForTimeout(250);
      }
      if (await page.locator('.arena').count()) fail('battle did not finish in 4 minutes');
      const t = await text();
      if (!/연승|이겼다|졌다|교환|도전 종료|기록/.test(t)) fail('no result screen after the battle: ' + t.slice(0, 200));
    });
    await step('a damaged save is restored from its local backup', async () => {
      await page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('pt5:save:')); const a = JSON.parse(localStorage.getItem(k)); a[0] = { broken: true }; localStorage.setItem(k, JSON.stringify(a)); });
      await page.reload();
      await page.waitForFunction(() => !!window.__pt, null, { timeout: 30000 });
      await login();
      const st = await page.evaluate(() => { const s = window.__pt.getState(); return { screen: s.screen, name: s.slots[0]?.character?.name }; });
      if (st.name !== '테스트' || st.screen === 'create') fail('the save was not restored: ' + JSON.stringify(st));
    });
    if (errors.length) fail('page errors:\n' + errors.join('\n'));
    console.log(`\nall ${steps.length} steps passed`);
    await browser.close();
  } catch (e) {
    await page.screenshot({ path: 'e2e-failure.png' }).catch(() => undefined);
    console.error('\nFAILED:', e.message, errors.length ? '\npage errors:\n' + errors.join('\n') : '');
    // In GitHub Actions also as an annotation, so the reason shows in the run summary.
    if (process.env.GITHUB_ACTIONS) console.log(`::error title=Smoke test::${[`after: ${steps[steps.length - 1] ?? '(none)'}`, e.message, ...errors].join(' | ').replace(/\r?\n/g, ' ').slice(0, 900)}`);
    await browser.close();
    process.exit(1);
  }
})();
