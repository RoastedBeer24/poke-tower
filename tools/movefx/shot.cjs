// Screenshots of a move effect in tools/movefx/preview.html: node shot.cjs <url> <move name> <0|1 foe uses it> <out prefix> <count> <ms between>
const { chromium } = require('playwright');
(async () => {
  const [url, move, rev, out, n, step] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 980, height: 560 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(url); await p.waitForFunction(() => window.ready); await p.waitForTimeout(2500);
  const done = p.evaluate(([m, r]) => window.run(m, r === '1'), [move, rev]);
  const el = await p.$('#arena');
  for (let i = 0; i < +n; i++) { await el.screenshot({ path: `${out}-${String(i).padStart(2,'0')}.png` }); await p.waitForTimeout(+step); }
  console.log('played', await done); await b.close();
})();
