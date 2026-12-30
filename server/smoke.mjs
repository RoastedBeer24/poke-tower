#!/usr/bin/env node
// Post-deploy smoke test of the live API (run by .github/workflows/deploy.yml right after `wrangler deploy`).
//
//   node smoke.mjs [baseUrl] [--build <build>]
//
// baseUrl: the deployed site (default: SMOKE_URL, else the live workers.dev address the desktop app loads).
// build:   the deployed game's build (client/dist/version.json), sent as `x-build` like the game does; default: read
//          from ../client/dist/version.json. Older pages are answered 426, which this test also checks.
// Account: SMOKE_USER + SMOKE_PASSWORD (repository secrets) log in to a fixed test account (signed up on first use);
//          without them a fresh random test account is made (`test: true` marks it for the server: left out of the
//          admin stats, removed two days later when another test account signs up).
// Its save is tiny and says `smoke: true`. Any unexpected status fails the run (exit code 1).
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
let build = flag('--build');
const base = (args[0] || process.env.SMOKE_URL || 'https://poke-tower.rp-chat.workers.dev').replace(/\/+$/, '');
if (!build) {
  try { build = JSON.parse(readFileSync(new URL('../client/dist/version.json', import.meta.url), 'utf8')).build; } catch { /* below */ }
}
if (!build) { console.error('smoke: no build (pass --build or build the client first)'); process.exit(2); }

let token = null;
let failed = 0;
const log = (ok, what, extra = '') => console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${extra ? ` - ${extra}` : ''}`);

/** One API call. `expect` = the status(es) that count as a pass. Returns { status, body }. */
async function call(method, path, { body, expect = [200], headers = {}, quiet = false } = {}) {
  const want = Array.isArray(expect) ? expect : [expect];
  let res, data = null;
  // For a while after a deploy, edge locations answer with the old and the new version by turns: an answer only the
  // old version gives (426 to this build, 404 for a new route) was refused there, changed nothing, and is asked again.
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(base + '/api' + path, {
        method,
        headers: { 'content-type': 'application/json', 'x-build': build, ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
      data = await res.json().catch(() => null);
    } catch (e) {
      if (!quiet) { failed++; log(false, `${method} ${path}`, String(e?.message ?? e)); }
      return { status: 0, body: null };
    }
    const stale = (res.status === 426 || res.status === 404) && !want.includes(res.status);
    if (!stale || attempt >= 10) break;
    await new Promise(r => setTimeout(r, 4000));
  }
  const ok = want.includes(res.status);
  if (!quiet || !ok) {
    if (!ok) failed++;
    log(ok, `${method} ${path}`, ok ? `${res.status}` : `${res.status} (expected ${want.join('/')}): ${JSON.stringify(data).slice(0, 300)}`);
  }
  return { status: res.status, body: data };
}

/** Right after a deploy the edge may still run the previous version for a moment: wait until the API knows this build. */
async function waitForBuild() {
  const until = Date.now() + 120_000;
  let streak = 0;
  for (;;) {
    // A login with no credentials: 400/401 once this build is live, 426 while an older one answers.
    const r = await call('POST', '/login', { body: { username: '', password: '' }, expect: [400, 401, 426, 429], quiet: true });
    // Several answers in a row from this build: one alone may come from a location that already has it.
    if (r.status && r.status !== 426) { if (++streak >= 6) return true; await new Promise(r => setTimeout(r, 1500)); continue; }
    streak = 0;
    if (Date.now() > until) { failed++; log(false, 'deployed build', `the API still answers 426 to build ${build}`); return false; }
    await new Promise(r => setTimeout(r, 5000));
  }
}

async function main() {
  console.log(`smoke test: ${base} (build ${build})`);
  await call('GET', '/health');
  if (!(await waitForBuild())) return;
  // The version gate: an older page is turned away.
  await call('POST', '/login', { body: { username: 'x', password: 'x' }, headers: { 'x-build': 'smoke-old-build' }, expect: 426 });

  // Account.
  const user = process.env.SMOKE_USER, pass = process.env.SMOKE_PASSWORD;
  if (user && pass) {
    let r = await call('POST', '/login', { body: { username: user, password: pass }, expect: [200, 401] });
    if (r.status === 401) r = await call('POST', '/signup', { body: { username: user, password: pass, test: true } });
    token = r.body?.token ?? null;
  } else {
    const name = 'smk_' + randomBytes(6).toString('hex').slice(0, 10);
    const r = await call('POST', '/signup', { body: { username: name, password: randomBytes(18).toString('base64url'), test: true } });
    token = r.body?.token ?? null;
  }
  if (!token) { failed++; log(false, 'account', 'no session token'); return; }
  await call('GET', '/me');
  await call('POST', '/ping');

  // Save: write on top of the server's revision, read it back, and a stale write must be refused (409).
  const list = await call('GET', '/slots');
  const rev = list.body?.info?.[0]?.rev ?? 0;
  const save = { slot: 0, version: 5, smoke: true, updatedAt: Date.now(), character: { name: 'smoke', avatar: 'hero_m' }, meta: { seen: [], caught: [], starters: [], eggMoves: [], tp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0 } };
  const data = JSON.stringify(save);
  const put = await call('PUT', '/slots/0', { body: { data, updatedAt: save.updatedAt, baseRev: rev, device: 'smoke', deviceName: 'smoke test' } });
  const newRev = put.body?.rev;
  if (put.status === 200 && newRev !== rev + 1) { failed++; log(false, 'slot revision', `expected ${rev + 1}, got ${newRev}`); }
  const back = await call('GET', '/slots');
  if (back.status === 200 && back.body?.slots?.[0] !== data) { failed++; log(false, 'slot read back', 'the save read back differs from the one written'); }
  await call('GET', '/slots/info');
  await call('PUT', '/slots/0', { body: { data, updatedAt: Date.now(), baseRev: rev, device: 'smoke', deviceName: 'smoke test' }, expect: 409 });
  await call('GET', '/slots/0/backups');

  // 마이 하우스, 고스트 배틀, daily stats.
  await call('GET', '/home-inbox');
  await call('PUT', '/home', { body: { view: { v: 2, level: 0, xp: 0, zones: 1, placed: [], pond: [], build: { farm: [1, 5, 5] }, cells: { z0: ['', '3:leek:0'] }, lines: { z0: [] }, crew: [], barn: [] } } });
  await call('PUT', '/home', { body: { view: { smoke: true, visit: 'look' } }, expect: 400 }); // the shape check refuses a bad view
  await call('GET', '/ghost');
  await call('GET', '/ghost/opponent');
  await call('GET', '/ghost/list');
  await call('GET', '/feed');
  await call('GET', '/friends');
  await call('GET', '/invites');
  await call('GET', '/mine');
  // 레이드 존: a made-up place, so nobody's den goes away.
  const den = `asdal/smoke:${Math.floor(Date.now() / 1_800_000)}`;
  await call('POST', '/raid/clear', { body: { id: den } });
  await call('POST', '/raid/clear', { body: { id: 'asdal/smoke:1' }, expect: 400 });
  const raids = await call('GET', '/raid');
  if (raids.status === 200 && !raids.body?.gone?.includes(den)) { failed++; log(false, 'raid clears', 'a den told as won is not in the list'); }
  // 대장간 의뢰 게시판: a made-up order id (no real kind, so nobody's board shows it) taken once, then refused.
  await call('GET', '/forge');
  const fid = `smoke:0:${Math.floor(Date.now() / 1000) % 1e9}`;
  await call('POST', '/forge/take', { body: { id: fid } });
  await call('POST', '/forge/take', { body: { id: fid }, expect: 409 });
  await call('POST', '/forge/claim', { body: { id: 'bad id' }, expect: 400 });
  await call('GET', '/events');
  await call('POST', '/stats/day', { body: { day: Math.floor(Date.now() / 864e5), tp: { climb: 1 }, use: { smoke: 1 } } });
  await call('POST', '/stats/day', { body: { day: 1, tp: {}, use: {} }, expect: 400 });
  await call('GET', '/admin/stats', { expect: [200, 403] }); // 403 unless this account happens to be the admin (a fresh local database)
  await call('POST', '/logout');
}

await main().catch(e => { failed++; log(false, 'smoke test', String(e?.stack ?? e)); });
console.log(failed ? `smoke test: ${failed} failure(s)` : 'smoke test: all passed');
process.exit(failed ? 1 : 0);
