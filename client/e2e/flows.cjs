// Flow audit of the built game: node e2e/flows.cjs http://localhost:4173 [section ...]
// Walks every screen / menu / desk reachable offline and checks that play never gets stuck: no page errors,
// no ErrorBoundary screen, Esc and the 닫기/돌아가기 buttons always lead out, reloads restore a sane screen.
// Sections (default all): screens rooms corners xmenu ymenu facilities climb raid asdal interrupts offline network mobile
// Slow (several minutes): not part of the deploy workflow; smoke.cjs is the fast one.
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://localhost:4173').replace(/\/$/, '') + '/?e2e';
const only = process.argv.slice(3);
// Screenshots of failures go here (not into the repo).
const OUT = process.env.E2E_OUT || require('os').tmpdir();
const want = s => !only.length || only.includes(s);

const results = [];
const problems = [];
const note = (name, ok, extra) => { const line = `${ok ? 'ok  ' : 'BAD '} ${name}${extra ? ' — ' + extra : ''}`; results.push(line); console.log(line); if (!ok) problems.push(line); };

const CORNERS = ['slots', 'stocks', 'quiz', 'shop', 'bag', 'party', 'museum', 'race', 'radio', 'ranch', 'sandwich', 'trade', 'stars', 'log', 'todo', 'dex', 'map', 'forge', 'daycare', 'blender', 'contest', 'trader', 'base', 'dig', 'safari'];
/** Open a town corner the way its NPC does (TownLobby's ?e2e hook). */
const openCorner = (page, c) => page.evaluate(c => { const h = window.__ptCorner; if (c === 'dig') h.dig({ spot: 'e2e', first: true, helpers: [] }); else if (c === 'safari') h.safari({ key: 'e2e', id: 'e2e', species: 'kangaskhan', level: 25, shiny: false }); else h.corner(c); }, c);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  let errors = [];
  // Native confirm() ("도전을 그만둘까요?"): yes.
  page.on('dialog', d => void d.accept().catch(() => undefined));
  page.on('pageerror', e => errors.push('pageerror: ' + e.message + ' @ ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const t = m.text();
    // Offline play has no server: failed requests are expected, not game bugs.
    if (/Failed to load resource|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION|net::|WebSocket|Failed to fetch|NetworkError|status of 40\d|status of 50\d/.test(t)) return;
    errors.push('console: ' + t.slice(0, 300));
  });
  const S = () => page.evaluate(() => window.__pt.getState().screen);
  const go = s => page.evaluate(x => window.__pt.go(x), s);
  const text = async () => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const boundary = async () => (await page.getByText('화면을 그리다 문제가 생겼어요').count()) > 0;
  const wait = ms => page.waitForTimeout(ms);
  const ready = () => page.waitForFunction(() => !!window.__pt, null, { timeout: 30000 });
  const login = async () => {
    await page.getByText('시작하기').click();
    await page.getByText('오프라인으로 플레이').click();
    await page.waitForSelector('text=모험 기록');
  };
  const continueSlot = async () => {
    await login();
    await page.getByRole('button', { name: '이어하기' }).first().click();
    await wait(800);
  };
  /** Errors since the last check, then clear. */
  const takeErrors = () => { const e = errors; errors = []; return e; };
  const check = async (name, fn) => {
    takeErrors();
    let err = null;
    try { await fn(); } catch (e) { err = e.message.split('\n')[0]; }
    if (await boundary()) {
      err = (err ? err + '; ' : '') + 'ErrorBoundary shown: ' + (await page.locator('pre').first().innerText().catch(() => '')).slice(0, 300);
      await page.getByText('계속하기').click().catch(() => undefined);
    }
    const e = takeErrors();
    note(name, !err && !e.length, [err, ...e].filter(Boolean).join(' | ').slice(0, 900));
    if (err || e.length) await page.screenshot({ path: `${OUT}/e2e-flow-${name.replace(/[^\w가-힣]+/g, '_').slice(0, 40)}.png` }).catch(() => undefined);
  };
  /** Back to the lobby town, by Esc first, then by force. */
  const home = async () => {
    for (let i = 0; i < 6 && (await S()) !== 'lobby'; i++) { await page.keyboard.press('Escape'); await wait(300); }
    if ((await S()) !== 'lobby') { await go('lobby'); await wait(500); }
    for (let i = 0; i < 4 && await page.locator('.town-menu, .town-talk-box, .modal-back').count(); i++) { await page.keyboard.press('Escape'); await wait(250); }
  };
  const escOut = async (target = 'lobby', tries = 4) => {
    for (let i = 0; i < tries && (await S()) !== target; i++) { await page.keyboard.press('Escape'); await wait(400); }
    const s = await S();
    if (s !== target) throw new Error(`Esc did not leave ${s} (still there after ${tries} presses)`);
  };
  const overlays = () => page.evaluate(() => [...document.querySelectorAll('.modal-back, .town-menu, .town-talk-box, .overlay, [role=dialog]')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.className || e.getAttribute('role')));
  const reloadKeep = async () => {
    await page.reload();
    await ready();
    await wait(800);
    // A reload goes back to the title; log in and pick the slot again.
    if (await page.getByText('시작하기').count()) await continueSlot();
    await wait(1000);
  };

  try {
    await page.goto(BASE);
    // Fast battles (E2E_ANIM=1: the player's default settings, animations and transitions included).
    if (!process.env.E2E_ANIM) await page.evaluate(() => localStorage.setItem('pt:settings', JSON.stringify({ battleSpeed: 4, battleAnim: false, hpSpeed: 'instant', textSpeed: 'fast' })));
    await page.reload();
    await ready();
    await login();
    await page.getByText('새로 시작').first().click();
    await page.locator('input').first().fill('테스트');
    await page.getByText('모험 시작').click();
    await page.waitForSelector('canvas.town-canvas', { timeout: 30000 });
    await wait(1500);
    for (let i = 0; i < 30 && await page.locator('.town-talk-box').count(); i++) { await page.keyboard.press('u'); await wait(350); }
    takeErrors();

    if (want('screens')) {
      for (const s of ['dex', 'achievements', 'history', 'storage', 'bpshop', 'pvp', 'raid', 'friends', 'trade', 'passives', 'card', 'collection', 'settings', 'multi', 'augdex', 'records', 'practice', 'pyramid', 'setup']) {
        await check(`screen ${s}: opens, Esc leaves, reload is sane`, async () => {
          await go(s);
          await wait(1200);
          if ((await text()).length < 10) throw new Error('blank screen');
          await escOut();
          await go(s);
          await wait(800);
          await reloadKeep();
          const after = await S();
          if ((await text()).length < 10) throw new Error(`blank after reload (${after})`);
          await home();
        });
      }
    }

    // Give the save the 아스달 things so the X menu shows all its rows and the corners have something to show.
    await page.evaluate(() => window.__pt.edit(s => {
      const a = s.meta.asdal ?? (s.meta.asdal = {});
      a.starter = a.starter ?? 'rowlet';
      a.flags = [...new Set([...(a.flags ?? []), 'bike', 'kit', 'pickaxe', 'rod', 'pail'])];
      a.badges = [...new Set([...(a.badges ?? []), 'rock', 'water'])];
      a.bag = { ...(a.bag ?? {}), bread: 2, ham: 2, oran: 3, pokeball: 10, potion: 5 };
      a.money = 50000;
      // Own Pokemon in the box (Tower / House / raids / the adventure party).
      const st = s.meta.storage ?? (s.meta.storage = { capacity: 60, mons: [] });
      if (st.mons.length < 6) for (const sp of ['gyarados', 'scizor', 'rotomwash', 'clefable', 'azumarill', 'ferrothorn']) st.mons.push(window.__pt.createMon(sp, { level: 50 }));
    }));
    await home();

    if (want('corners')) {
      const corners = CORNERS;
      const open = c => openCorner(page, c);
      for (const c of corners) {
        await check(`corner ${c}: opens, a few clicks, Esc leads out, reload`, async () => {
          await home();
          await open(c);
          await wait(1000);
          const n = (await overlays()).length;
          if (!n) throw new Error('nothing opened');
          // Press the first few harmless buttons inside (tabs, picks), then leave.
          const btns = page.locator('.overlay button:not([disabled])');
          const cnt = Math.min(await btns.count(), 4);
          for (let i = 1; i < cnt; i++) { const b = btns.nth(i); const lab = (await b.innerText().catch(() => '')).trim(); if (/닫기|취소|팔기|삭제|놓아|버리|그만/.test(lab)) continue; await b.click({ timeout: 1500 }).catch(() => undefined); await wait(300); }
          for (let i = 0; i < 6 && (await overlays()).length; i++) { await page.keyboard.press('Escape'); await wait(400); }
          const left = await overlays();
          if (left.length) throw new Error('stuck: ' + left.join(','));
          if ((await S()) !== 'lobby') throw new Error('left the town: ' + (await S()));
          await open(c);
          await wait(600);
          await reloadKeep();
          if ((await S()) !== 'lobby' || !(await page.locator('canvas.town-canvas').count())) throw new Error('town not back after reload: ' + (await S()));
        });
      }
    }

    // ---- Driving screens without knowing them: battles by keyboard, everything else by the obvious button ----
    const PRI = ['가게를 나간다', '떠난다', '바로 오르기', '알겠어요', '전투 시작', '승리 처리', '도전 시작', '혼자 도전 (32강부터)', '보스에게 도전', '도전', '계속', '다음', '교환하지 않는다', '아무것도 가져가지 않는다', '그냥 지나간다', '이 포켓몬은 건너뛴다', '바꾸지 않는다', '배우지 않는다', '배우지 않기', '받기', '확인'];
    const inBattle = async () => (await page.locator('.arena').count()) > 0;
    const battleTurn = async () => {
      // A damaging move when the move list is up (a starter's first move is often Growl); else the number keys.
      await page.keyboard.press('1');
      await wait(120);
      const mv = page.locator('.movebtn:visible:enabled:not(:has(.mv-cat))');
      if (await mv.count()) await mv.first().click({ timeout: 1000 }).catch(() => undefined);
      else for (const k of ['1', '2', '3']) await page.keyboard.press(k);
      await page.keyboard.press('Space');
      await wait(250);
    };
    /** One step outside battle: the first button of PRI that is on screen, else a card to pick. */
    const stepOut = async () => {
      const btns = await page.locator('button:visible').evaluateAll(els => els.map((e, i) => ({ i, t: (e.textContent ?? '').replace(/^Esc/, '').trim(), off: e.disabled, card: e.classList.contains('card'), door: e.classList.contains('door'), sel: e.classList.contains('sel') })));
      for (const want of PRI) {
        const b = btns.find(x => x.t === want && !x.off);
        if (b) { await page.locator('button:visible').nth(b.i).click(); return want; }
      }
      // A picker whose start button waits for picks ("이 3마리로 시작", "도전 시작").
      const start = btns.find(x => /^이 \d마리로 시작$|^도전 시작$/.test(x.t) && x.off);
      const pickStart = btns.find(x => /^이 \d마리로 시작$/.test(x.t) && !x.off);
      if (pickStart) { await page.locator('button:visible').nth(pickStart.i).click(); return 'pick'; }
      const aug = page.locator('.aug-card:visible');
      if (await aug.count()) { await aug.first().click(); return 'augment'; }
      const door = btns.find(x => x.door && !x.off);
      if (door) { await page.locator('button:visible').nth(door.i).click(); return 'door'; }
      const card = btns.find(x => x.card && !x.sel && !x.off);
      if (card && (start || btns.some(x => /^이 \d마리로 시작$/.test(x.t)))) { await page.locator('button:visible').nth(card.i).click(); return 'card'; }
      if (card) { await page.locator('button:visible').nth(card.i).click(); return 'card'; }
      return null;
    };
    /** Drive until a battle is on screen (or give up after `ms`). */
    const untilBattle = async (ms = 60000) => {
      const t0 = Date.now();
      let idle = 0;
      while (Date.now() - t0 < ms) {
        if (await inBattle()) return true;
        const did = await stepOut();
        if (!did && ++idle > 20) throw new Error('nothing to press: ' + (await text()).slice(0, 200));
        await wait(did ? 400 : 300);
      }
      return false;
    };
    const turns = async n => { for (let i = 0; i < n && await inBattle(); i++) await battleTurn(); };
    const forfeit = async () => {
      // Back to the command menu, then 항복 → 항복한다 (or 도망친다 in the wild).
      const t0 = Date.now();
      while (Date.now() - t0 < 60000 && await inBattle()) {
        const f = page.locator('.cmds button', { hasText: /^항복$|^도망친다$/ });
        if (await f.count() && await f.first().isEnabled()) {
          await f.first().click();
          await wait(200);
          const yes = page.getByRole('button', { name: '항복한다' });
          if (await yes.count()) await yes.click();
          for (let i = 0; i < 40 && await inBattle(); i++) { await page.keyboard.press('Space'); await wait(250); }
          return;
        }
        await battleTurn();
      }
    };
    const toLobby = async () => {
      for (let i = 0; i < 12 && (await S()) !== 'lobby'; i++) {
        const out = page.locator('button:visible', { hasText: /^(Esc)?(로비로|돌아가기|그만두기|그만둔다|나가기)$/ });
        if (await out.count()) await out.first().click(); else await page.keyboard.press('Escape');
        await wait(500);
        const sure = page.locator('.overlay button:visible', { hasText: /^(그만두기|그만둔다|네|확인)$/ });
        if (await sure.count()) { await sure.first().click(); await wait(400); }
      }
      if ((await S()) !== 'lobby') throw new Error('could not get back to the town from ' + (await S()) + ': ' + (await text()).slice(0, 200));
    };

    if (want('facilities')) {
      for (const id of (process.env.E2E_FAC ? process.env.E2E_FAC.split(',') : ['factory', 'tower', 'house', 'roulette', 'adversity', 'pwt', 'luck'])) {
        await check(`facility ${id}: start, battle, reload mid-battle, resume, forfeit, leave`, async () => {
          await home();
          await page.evaluate(x => window.__pt.openFacility(x), id);
          await wait(1200);
          if (!(await untilBattle())) throw new Error('no battle within a minute');
          await turns(3);
          if (!(await inBattle())) await untilBattle();
          await reloadKeep();
          await page.evaluate(x => window.__pt.openFacility(x), id);
          await wait(1500);
          const back = await text();
          if (!/도전|계속|이어|연승|라운드|강/.test(back) && !(await inBattle())) throw new Error('facility progress lost after reload: ' + back.slice(0, 200));
          if (!(await untilBattle())) throw new Error('no battle after resuming');
          await turns(2);
          await forfeit();
          await wait(800);
          for (let i = 0; i < 8 && (await S()) === 'facility' && !(await page.locator('button:visible', { hasText: /로비로|그만두기|돌아가기/ }).count()); i++) { await stepOut(); await wait(400); }
          await toLobby();
        });
      }
    }

    if (want('climb')) {
      /** On the climb map: take the next reachable node (two clicks: select, then go). */
      const nextNode = async () => {
        const n = page.locator('.map-node.can').first();
        if (!(await n.count())) return false;
        await n.click(); await wait(200);
        if (await page.locator('.map-node.can').count()) await page.locator('.map-node.can').first().click().catch(() => undefined);
        await wait(600);
        return true;
      };
      const climbStep = async () => {
        if (await inBattle()) { await battleTurn(); return 'battle'; }
        if ((await S()) === 'map' && await page.locator('.map-node.can').count()) { await nextNode(); return 'node'; }
        const did = await stepOut();
        if (did) return did;
        // An event's choices: the first button that is not the top bar.
        const NAV = /^(포켓몬|가방|설정|로비|♪|\?|정보|기술 떠올리기 · 파티 정리|팔기|사기|✏️ 지도에 그리기)$/;
        const b = (await page.locator('button:visible:enabled').evaluateAll(els => els.map((e, i) => ({ i, t: (e.textContent ?? '').replace(/^Esc/, '').trim() })))).find(x => x.t && !NAV.test(x.t));
        if (b) { await page.locator('button:visible:enabled').nth(b.i).click(); return 'choice'; }
        return null;
      };
      await check('climb: start, nodes, a battle, reload mid-battle and continue, shop/event screens', async () => {
        await home();
        await go('setup');
        await page.getByText('스타팅 포켓몬 고르기').click();
        await page.locator('button.card').first().click();
        await page.getByText('파티에 넣기').click();
        await page.getByText('이 파티로 시작').click();
        await page.waitForFunction(() => window.__pt.getState().screen === 'map', null, { timeout: 30000 });
        await wait(1200);
        // A stronger starter that is due to evolve: the climb goes on longer and shows the evolution / new move prompts.
        await page.evaluate(() => window.__pt.edit(s => { for (const m of s.run.party) { m.level = 40; m.hp = 999; m.moves = [['gigadrain', 16], ['sludgebomb', 16], ['bodyslam', 24], ['earthquake', 16]].map(([id, pp]) => ({ id, pp })); } }));
        // Walk until the first battle.
        for (let i = 0; i < 60 && !(await inBattle()); i++) { if (!(await climbStep())) await wait(300); }
        if (!(await inBattle())) throw new Error('no battle on the climb: ' + (await text()).slice(0, 200));
        await turns(2);
        const floorBefore = await page.evaluate(() => { const st = window.__pt.getState(); return st.slots[st.slot].run?.visited.length; });
        await reloadKeep();
        // The town desk offers 이어서 오르기 = go('map').
        await go('map');
        await wait(1500);
        const run = await page.evaluate(() => { const st = window.__pt.getState(); const r = st.slots[st.slot].run; return r && { floor: r.visited.length, status: r.status, pending: r.pending?.kind }; });
        if (!run || run.status !== 'active') throw new Error('climb lost after reload: ' + JSON.stringify(run));
        if (run.floor !== floorBefore) throw new Error(`floor changed over a reload: ${floorBefore} -> ${run.floor}`);
        if (!(await inBattle())) throw new Error('the interrupted battle did not come back: ' + (await text()).slice(0, 200));
        if (process.env.E2E_DEBUG) { await wait(1500); await page.screenshot({ path: `${OUT}/climb-resumed.png` }); console.log('     resumed:', (await text()).slice(0, 400)); }
        // Play on for a while: battles, shops, events, rewards; nothing may get stuck.
        const seen = new Set();
        const msgs = [];
        let idle = 0;
        const t0 = Date.now();
        while (Date.now() - t0 < 150000) {
          const scr = await S();
          if (scr === 'end' || scr === 'lobby') break;
          // The steps after a won battle (reward pick, level-up, new move): a reload must come back to them, not to
          // the battle again (paid twice).
          if (!seen.has('after-reload') && !(await inBattle()) && (await page.locator('button:visible', { hasText: /^받지 않는다$|^배우지 않는다$/ }).count())) {
            seen.add('after-reload');
            const before = await page.evaluate(() => { const st = window.__pt.getState(); const r = st.slots[st.slot].run; return { money: r.money, battles: r.stats.battles }; });
            await reloadKeep();
            await go('map');
            await wait(1500);
            const after = await page.evaluate(() => { const st = window.__pt.getState(); const r = st.slots[st.slot].run; return { money: r.money, battles: r.stats.battles }; });
            if (await inBattle()) throw new Error('a reload after a won battle started the battle again');
            if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error(`a reload after a battle changed the run: ${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
            if (!(await page.locator('button:visible', { hasText: /^받지 않는다$|^배우지 않는다$|^확인$|^계속$/ }).count())) throw new Error('the steps after the battle did not come back: ' + (await text()).slice(0, 200));
            continue;
          }
          if (process.env.E2E_DEBUG && await inBattle()) { const m = await page.locator('.box.msg').innerText().catch(() => ''); if (m && msgs[msgs.length - 1] !== m) msgs.push(m); }
          const did = await climbStep();
          if (did) { seen.add(did); idle = 0; } else if (++idle > 30) throw new Error('stuck on the climb: ' + (await text()).slice(0, 300));
          await wait(did === 'battle' ? 0 : 300);
        }
        if (process.env.E2E_DEBUG) console.log(msgs.slice(-40).join('\n'));
        console.log('     climb did:', [...seen].join(', '), await S(), await page.evaluate(() => { const st = window.__pt.getState(); const r = st.slots[st.slot].run; return r && `nodes ${r.visited.length} stage ${r.stage} ${r.status}`; }));
        // Giving up (the desk's 이번 등반 포기) shows the end screen; Esc leaves it.
        await go('end');
        await wait(1500);
        await escOut('lobby', 4);
      });
    }

    if (want('raid')) {
      /** Raid / pyramid: moves when it is our turn, else the obvious button; returns what it did. */
      const raidStep = async (order) => {
        const mv = page.locator('.movebtn:visible:enabled');
        if (await mv.count()) { await mv.first().click(); return 'move'; }
        for (const re of order) {
          const b = page.locator('button:visible:enabled', { hasText: re });
          if (await b.count()) { await b.first().click(); return String(re); }
        }
        const card = page.locator('button.card:visible:enabled:not(.sel)');
        if (await card.count()) { await card.first().click(); return 'card'; }
        return null;
      };
      for (const [name, screen, order, ms] of [
        ['raid', 'raid', [/^도전 준비$/, /^레이드 시작/], 120000],
        ['pyramid', 'pyramid', [/^탐사 시작$/, /^맞선다$/, /계속 간다$/, /^탐사를 마친다$/, /^아무도 데려가지 않는다$|^돌아간다$/], 240000],
      ]) {
        await check(`${name} solo: start, fight, finish or leave, reload`, async () => {
          await home();
          await go(screen);
          await wait(1000);
          const t0 = Date.now();
          const did = new Set();
          let idle = 0;
          while (Date.now() - t0 < ms) {
            const d = await raidStep(order);
            if (d) { did.add(d); idle = 0; } else if (++idle > 120) break; // the bots / the boss acting
            if (name === 'raid' && /성공|못했다/.test(await text())) break;
            if (name === 'pyramid' && await page.locator('button:visible', { hasText: /^돌아가기$/ }).count() && did.has('move') && !(await page.locator('.movebtn').count()) && /BP|데려갈|탐사를 마쳤다|쓰러졌다/.test(await text())) break;
            await wait(d === 'move' ? 300 : 500);
          }
          console.log(`     ${name} did:`, [...did].join(', '));
          if (!did.has('move')) throw new Error('never got to fight: ' + (await text()).slice(0, 200));
          // A reload mid-way must land somewhere sane (the town), never a blank or stuck screen.
          await reloadKeep();
          if ((await S()) !== 'lobby') throw new Error('after reload: ' + (await S()));
          await go(screen);
          await wait(800);
          const out = page.locator('button:visible', { hasText: /^(Esc)?(돌아가기|나가기|탐사 포기)$/ });
          await out.first().click();
          await wait(500);
          if ((await S()) !== 'lobby') throw new Error('could not leave ' + screen);
        });
      }
    }

    if (want('asdal')) {
      const wildAt = (extra) => page.evaluate(e => window.__pt.encounter({ kind: 'wild', species: 'caterpie', level: 3, map: 'asdal/route1', id: 'e2e-wild-' + Date.now(), ...e }), extra ?? {});
      await check('asdal: quick battle prompt (U) for a weak wild one', async () => {
        await home();
        await page.evaluate(() => window.__pt.place('asdal/route1', 10, 10));
        await wait(1500);
        await wildAt({ id: 'wild-e2e' });
        await page.waitForFunction(() => window.__pt.getState().screen === 'wild', null, { timeout: 10000 });
        await wait(500);
        await page.keyboard.press('u');
        await page.waitForFunction(() => window.__pt.getState().screen === 'lobby', null, { timeout: 10000 });
      });
      await check('asdal: wild battle, throw a ball until caught or gone, back in town', async () => {
        await home();
        await wildAt({ species: 'pidgey', level: 4, id: 'e2e-ball' });
        await page.waitForSelector('.arena', { timeout: 15000 });
        const t0 = Date.now();
        while (Date.now() - t0 < 90000 && (await S()) === 'wild') {
          const bag = page.locator('.cmds button', { hasText: /^가방$/ });
          if (await bag.count() && await bag.first().isEnabled()) {
            await bag.first().click();
            await wait(200);
            const ball = page.locator('button', { hasText: /볼/ }).first();
            if (await ball.count()) await ball.click(); else await page.keyboard.press('Escape');
          }
          await page.keyboard.press('Space');
          await wait(300);
        }
        if ((await S()) !== 'lobby') throw new Error('wild battle did not end: ' + (await text()).slice(0, 200));
      });
      await check('asdal: trainer battle, reload mid-battle lands in the town', async () => {
        await home();
        await page.evaluate(() => window.__pt.encounter({ kind: 'trainer', id: 'e2e-tr', name: '민수', title: '반바지 꼬마', sprite: 'youngster', team: [['rattata', 5], ['pidgey', 6]] }));
        await page.waitForSelector('.arena', { timeout: 15000 });
        await turns(2);
        await reloadKeep();
        if ((await S()) !== 'lobby') throw new Error('after reload: ' + (await S()));
        if (!(await page.locator('canvas.town-canvas').count())) throw new Error('no town');
      });
      await check('asdal: reload during the battle transition', async () => {
        await home();
        await wildAt({ id: 'e2e-trans' });
        await wait(150);
        await reloadKeep();
        if ((await S()) !== 'lobby') throw new Error('after reload: ' + (await S()));
        // and the town still takes input: the X menu opens and closes.
        await page.keyboard.press('o');
        await page.waitForSelector('.town-menu', { timeout: 5000 });
        await page.keyboard.press('Escape');
      });
      await check('asdal: a battle transition right after another (double start) never strands the player', async () => {
        await home();
        await wildAt({ id: 'e2e-d1' });
        await wildAt({ id: 'e2e-d2' });
        await page.waitForFunction(() => window.__pt.getState().screen === 'wild', null, { timeout: 10000 });
        await wait(500);
        for (let i = 0; i < 3 && (await S()) === 'wild'; i++) { await page.keyboard.press('u'); await wait(600); }
        const t0 = Date.now();
        while ((await S()) === 'wild' && Date.now() - t0 < 60000) { await battleTurn(); }
        await wait(1500);
        if ((await S()) !== 'lobby') throw new Error('stuck on ' + (await S()));
        if (await page.locator('.battle-transition, .bt-overlay').count()) throw new Error('transition overlay left on screen');
      });
    }

    if (want('interrupts')) {
      await check('interrupt: reload in the middle of a dialogue', async () => {
        await home();
        // The board in 첨탑시티 (the lobby town) talks; stand below it and press A.
        await page.evaluate(() => window.__pt.place('mauville', 11 + 18, 7 + 18));
        await wait(2000);
        await page.keyboard.press('w'); await wait(300);
        await page.keyboard.press('u'); await wait(600);
        if (!(await page.locator('.town-talk-box').count())) throw new Error('the board did not talk (test setup)');
        await reloadKeep();
        if ((await S()) !== 'lobby') throw new Error('after reload: ' + (await S()));
        if (await page.locator('.town-talk-box').count()) { for (let i = 0; i < 10 && await page.locator('.town-talk-box').count(); i++) { await page.keyboard.press('u'); await wait(300); } }
        if (await page.locator('.town-talk-box').count()) throw new Error('a dialogue that never closes');
        await page.keyboard.press('o');
        await page.waitForSelector('.town-menu', { timeout: 5000 });
        await page.keyboard.press('Escape');
      });
      await check('interrupt: a save standing on a map that no longer exists', async () => {
        await home();
        await page.evaluate(() => window.__pt.place('asdal/no_such_map', 3, 3));
        await wait(3000);
        await page.screenshot({ path: `${OUT}/e2e-flow-nomap.png` });
        const pos = await page.evaluate(() => { const st = window.__pt.getState(); return st.slots[st.slot].meta.townPos; });
        // The player must be able to do something: the X menu and fast travel work.
        await page.keyboard.press('o');
        await page.waitForSelector('.town-menu', { timeout: 5000 });
        await page.locator('.town-menu button', { hasText: '빠른 이동' }).click();
        await page.keyboard.press('1');
        await wait(2500);
        const pos2 = await page.evaluate(() => { const st = window.__pt.getState(); return st.slots[st.slot].meta.townPos; });
        if (pos2?.map === 'asdal/no_such_map') throw new Error('still on the missing map: ' + JSON.stringify(pos) + ' -> ' + JSON.stringify(pos2));
      });
      await check('interrupt: a screen that breaks every time still lets the player out', async () => {
        await home();
        // A damaged facility state: the screen throws while drawing, again on 계속하기.
        await page.evaluate(() => window.__pt.edit(s => { s.facility = { id: 'factory', broken: true }; }));
        await page.evaluate(() => window.__pt.openFacility('factory'));
        await wait(1500);
        const shown = await boundary();
        takeErrors(); // expected: the render error itself
        if (shown) {
          await page.getByRole('button', { name: '마을로 돌아가기' }).click();
          await wait(1200);
          if ((await S()) !== 'lobby') throw new Error('the way out of a broken screen led to ' + (await S()));
          takeErrors();
        }
        await page.evaluate(() => window.__pt.edit(s => { delete s.facility; }));
        console.log('     broken facility state ' + (shown ? 'showed the error screen' : 'was handled by the screen'));
      });
      await check('interrupt: reload during the opening scene of a new save', async () => {
        // Slot 2: a fresh save; reload while the opening talks.
        await go('slots');
        await wait(600);
        await page.getByRole('button', { name: '새로 시작' }).first().click();
        await page.locator('input').first().fill('둘째');
        await page.getByText('모험 시작').click();
        await page.waitForSelector('canvas.town-canvas', { timeout: 30000 });
        await wait(1200);
        await page.keyboard.press('u');
        await wait(300);
        await page.reload();
        await ready();
        await login();
        await page.getByRole('button', { name: '이어하기' }).nth(1).click();
        await page.waitForSelector('canvas.town-canvas', { timeout: 30000 });
        await wait(1500);
        for (let i = 0; i < 40 && await page.locator('.town-talk-box').count(); i++) { await page.keyboard.press('u'); await wait(350); }
        if (await page.locator('.town-talk-box').count()) throw new Error('opening dialogue never closes');
        await page.keyboard.press('o');
        await page.waitForSelector('.town-menu', { timeout: 5000 });
        await page.keyboard.press('Escape');
        // Back to slot 1 for the rest.
        await go('slots');
        await wait(500);
        await page.getByRole('button', { name: '이어하기' }).first().click();
        await wait(1500);
      });
    }

    if (want('interrupts')) {
      await check('interrupt: the same save opened in a second tab, then taken back', async () => {
        await home();
        const p2 = await context.newPage();
        const e2 = [];
        p2.on('pageerror', e => e2.push(e.message));
        await p2.goto(BASE);
        await p2.waitForFunction(() => !!window.__pt, null, { timeout: 30000 });
        await p2.getByText('시작하기').click();
        await p2.getByText('오프라인으로 플레이').click();
        await p2.getByRole('button', { name: '이어하기' }).first().click();
        await p2.waitForSelector('canvas.town-canvas', { timeout: 30000 });
        await wait(1500);
        // This tab stops saving and says so, with a way to take the save back.
        const take = page.getByRole('button', { name: '이 창에서 계속하기' });
        await take.waitFor({ timeout: 8000 });
        await take.click();
        await wait(1500);
        if ((await S()) !== 'lobby') throw new Error('not in the town after taking the save back: ' + (await S()));
        await p2.close();
        if (e2.length) throw new Error('second tab errors: ' + e2.join(' | '));
      });
    }

    if (want('offline')) {
      await check('offline: the connection drops mid-play (town, a battle, menus)', async () => {
        await home();
        await context.setOffline(true);
        await wait(800);
        await page.keyboard.press('o');
        await page.waitForSelector('.town-menu', { timeout: 5000 });
        await page.keyboard.press('Escape');
        await page.evaluate(() => window.__pt.openFacility('factory'));
        await wait(1000);
        if (!(await untilBattle())) throw new Error('no battle while offline');
        await turns(3);
        await forfeit();
        await toLobby();
        for (const s of ['raid', 'friends', 'pvp', 'trade', 'multi', 'storage']) {
          await go(s); await wait(700);
          if ((await text()).length < 10) throw new Error('blank ' + s);
          await escOut();
        }
        await context.setOffline(false);
        await wait(800);
      });
    }

    if (want('rooms')) {
      // Room screens offline (no server): they must say so and let you leave, never spin forever.
      for (const s of ['luckroom', 'houseroom', 'pwtroom', 'coop', 'together', 'wild', 'end', 'map', 'starter']) {
        await check(`room/state screen ${s} with nothing to show: leaves by Esc`, async () => {
          await home();
          // (A climb in progress would be ended by its end screen: none here.)
          if (s === 'end' || s === 'map') await page.evaluate(() => window.__pt.edit(x => { delete x.run; }));
          await go(s);
          await wait(2500);
          if ((await text()).length < 10 && (await S()) === s) throw new Error('blank screen');
          await escOut('lobby', 5);
        });
      }
    }

    if (want('xmenu') || want('ymenu')) {
      for (const which of ['o', 'p']) {
        if (!want(which === 'o' ? 'xmenu' : 'ymenu')) continue;
        await page.keyboard.press(which);
        await page.waitForSelector('.town-menu');
        const labels = await page.locator('.town-menu button .lab').evaluateAll(els => els.map(e => e.firstChild?.textContent ?? e.textContent));
        await page.keyboard.press('Escape');
        await wait(300);
        for (const lab of labels) {
          if (/관리자|조작 버튼|주인공:|자전거|도구 등록|탐사 키트/.test(lab)) continue;
          await check(`${which === 'o' ? 'X' : 'Y'} menu "${lab}": opens and Esc/닫기 leads out`, async () => {
            await home();
            await page.keyboard.press(which);
            await page.waitForSelector('.town-menu');
            await page.locator('.town-menu button', { hasText: lab }).first().click();
            await wait(1200);
            if ((await text()).length < 10) throw new Error('blank');
            const scr = await S();
            for (let i = 0; i < 5; i++) {
              if ((await S()) === 'lobby' && !(await overlays()).length) break;
              await page.keyboard.press('Escape');
              await wait(400);
            }
            const left = await overlays();
            if ((await S()) !== 'lobby' || left.length) throw new Error(`stuck after Esc on ${scr}: screen ${await S()}, overlays ${left.join(',')}`);
          });
        }
      }
    }

    if (want('network')) {
      // A slow server at start: the saved login answers late, after the player went in offline. It must not pull
      // them out of the game or switch the account under them. And no network at start keeps the login.
      await check('network: a late session answer never pulls the player out of the game', async () => {
        const nctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const np = await nctx.newPage();
        const nerr = [];
        np.on('pageerror', e => nerr.push(e.message));
        await np.route('**/api/me', async r => { await new Promise(res => setTimeout(res, 5000)); await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ username: 'online_user' }) }); }).catch(() => undefined);
        await np.route('**/api/slots**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ slots: [null, null, null], info: [null, null, null] }) }));
        await np.goto(BASE);
        await np.evaluate(() => { localStorage.setItem('pt:token', 'tok'); localStorage.setItem('pt:settings', JSON.stringify({ battleSpeed: 4, battleAnim: false, textSpeed: 'fast' })); });
        await np.reload();
        await np.waitForFunction(() => !!window.__pt, null, { timeout: 30000 });
        await np.getByText('시작하기').click();
        await np.getByText('오프라인으로 플레이').click();
        await np.getByText('새로 시작').first().click();
        await np.locator('input').first().fill('느림');
        await np.getByText('모험 시작').click();
        await np.waitForSelector('canvas.town-canvas', { timeout: 30000 });
        await np.waitForTimeout(6000);
        const st = await np.evaluate(() => { const s = window.__pt.getState(); return { screen: s.screen, offline: s.account?.offline }; });
        if (st.screen !== 'lobby' || !st.offline) throw new Error('pulled out of the game: ' + JSON.stringify(st));
        // No network at start: the login stays for the next start.
        await np.unroute('**/api/me');
        await np.route('**/api/me', r => r.abort('internetdisconnected'));
        await np.reload();
        await np.waitForFunction(() => !!window.__pt, null, { timeout: 30000 });
        await np.waitForTimeout(1500);
        if (!(await np.evaluate(() => localStorage.getItem('pt:token')))) throw new Error('the login was dropped by a network failure');
        await nctx.close();
        if (nerr.length) throw new Error(nerr.join(' | '));
      });
    }

    if (want('mobile')) {
      // A phone has no Esc key: every window and screen needs its own way out on screen.
      const mctx = await browser.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      const mp = await mctx.newPage();
      const merr = [];
      mp.on('pageerror', e => merr.push(e.message));
      mp.on('dialog', d => void d.accept().catch(() => undefined));
      await mp.goto(BASE);
      await mp.evaluate(() => localStorage.setItem('pt:settings', JSON.stringify({ battleSpeed: 4, battleAnim: false, hpSpeed: 'instant', textSpeed: 'fast' })));
      await mp.reload();
      await mp.waitForFunction(() => !!window.__pt, null, { timeout: 30000 });
      await mp.getByText('시작하기').click();
      await mp.getByText('오프라인으로 플레이').click();
      await mp.getByText('새로 시작').first().click();
      await mp.locator('input').first().fill('폰');
      await mp.getByText('모험 시작').click();
      await mp.waitForSelector('canvas.town-canvas', { timeout: 30000 });
      await mp.waitForTimeout(1500);
      for (let i = 0; i < 30 && await mp.locator('.town-talk-box').count(); i++) { await mp.locator('.town-talk-box').click(); await mp.waitForTimeout(300); }
      await mp.evaluate(() => window.__pt.edit(s => {
        const a = s.meta.asdal ?? (s.meta.asdal = {});
        a.starter = 'rowlet'; a.bag = { bread: 2, ham: 2, oran: 3, pokeball: 10 }; a.money = 50000;
        const st = s.meta.storage ?? (s.meta.storage = { capacity: 60, mons: [] });
        for (const sp of ['gyarados', 'scizor', 'clefable']) st.mons.push(window.__pt.createMon(sp, { level: 50 }));
      }));
      const vis = () => mp.evaluate(() => [...document.querySelectorAll('.overlay, [role=dialog]')].filter(e => e.getBoundingClientRect().width > 0).length);
      const CLOSE = /^(Esc)?(닫기|돌아가기|취소|뒤로|그만두기|나가기|✕|×|그만둔다|떠난다|도망간다)$/;
      for (const c of CORNERS) {
        await check(`mobile: corner ${c} has a close button on screen`, async () => {
          merr.length = 0;
          await openCorner(mp, c);
          await mp.waitForTimeout(900);
          if (!(await vis())) throw new Error('nothing opened');
          for (let i = 0; i < 8 && await vis(); i++) {
            // A town dialogue that follows (the safari's "out of balls" call): tap through it.
            if (await mp.locator('.town-talk-box:visible').count()) { await mp.locator('.town-talk-box').tap(); await mp.waitForTimeout(400); continue; }
            const b = mp.locator('.overlay button:visible, [role=dialog] button:visible', { hasText: CLOSE });
            const x = mp.locator('.overlay button[aria-label="닫기"]:visible');
            const btn = (await b.count()) ? b.last() : (await x.count()) ? x.last() : null;
            if (!btn) throw new Error('no close button: ' + (await mp.locator('.overlay').last().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160));
            await btn.scrollIntoViewIfNeeded();
            await btn.tap();
            await mp.waitForTimeout(500);
          }
          if (await vis()) throw new Error('still open after its close buttons');
          if (merr.length) throw new Error(merr.join(' | '));
        });
      }
      for (const s of ['dex', 'storage', 'bpshop', 'passives', 'augdex', 'card', 'collection', 'history', 'records', 'settings', 'friends', 'multi', 'pvp', 'trade', 'raid', 'pyramid', 'setup', 'practice']) {
        await check(`mobile: screen ${s} has a way back on screen`, async () => {
          merr.length = 0;
          await mp.evaluate(x => window.__pt.go(x), s);
          await mp.waitForTimeout(900);
          if ((await mp.evaluate(() => window.__pt.getState().screen)) === 'lobby') return; // nothing to show there: sent back at once
          const b = mp.locator('button:visible', { hasText: /^(Esc)?(돌아가기|닫기|나가기|로비로|뒤로)$/ });
          if (!(await b.count())) throw new Error('no back button');
          await b.first().scrollIntoViewIfNeeded();
          await b.first().tap();
          await mp.waitForTimeout(600);
          for (let i = 0; i < 3 && (await mp.evaluate(() => window.__pt.getState().screen)) !== 'lobby'; i++) {
            const again = mp.locator('button:visible', { hasText: /^(Esc)?(돌아가기|닫기|나가기|로비로|뒤로)$/ });
            if (!(await again.count())) break;
            await again.first().tap();
            await mp.waitForTimeout(500);
          }
          const now = await mp.evaluate(() => window.__pt.getState().screen);
          if (now !== 'lobby') throw new Error('back led to ' + now);
          if (merr.length) throw new Error(merr.join(' | '));
        });
      }
      await mctx.close();
    }

    if (problems.length) console.log('\nproblems:\n' + problems.join('\n'));
    console.log(`\n${results.length} checks, ${problems.length} problems`);
    await browser.close();
    process.exit(problems.length ? 1 : 0);
  } catch (e) {
    await page.screenshot({ path: `${OUT}/e2e-flow-failure.png` }).catch(() => undefined);
    console.error('\nFAILED:', e.message, errors.join('\n'));
    if (problems.length) console.log('\nproblems:\n' + problems.join('\n'));
    await browser.close();
    process.exit(1);
  }
})();
