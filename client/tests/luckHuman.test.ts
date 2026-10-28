import { it, expect } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { Rng } from '../src/game/rng';
import { luckTeam } from '../src/game/facility/sets';
import { augSides, augOffer } from '../src/game/facility/luck';
import { botTeam } from '../src/game/facility/luckBot';

const G = { mega: true, z: true, dmax: true, tera: true };
// 완전 운빨 대전 with a player who picks anything (moves, switches, every gimmick) against the AI: random sets,
// rewards and augments must never stall the battle or need the simulator-error fallback (judged by HP).
it('random player choices always finish', () => {
  const errs = new Map<string, number>(); const ex: string[] = [];
  const orig = console.error;
  let cur = '';
  const rec = (k: string) => { errs.set(k, (errs.get(k) ?? 0) + 1); if (ex.length < 15) ex.push(cur + ' => ' + k); };
  console.error = (...a: unknown[]) => { const e = a[1] as Error; rec(String(a[0]) + ' :: ' + (e?.message ?? '') + ' @ ' + (e?.stack?.split('\n').slice(1, 5).join(' | ') ?? '')); };
  let judged = 0, ends = 0, stuck = 0, revives = 0;
  const N = +(process.env.N ?? 150);
  for (let i = 0; i < N; i++) {
    const rng = new Rng(5000 + i);
    const d = i % 3 === 0, lv = i % 2 ? 50 : 100;
    // Singles: grown bot teams (luckBot.ts); doubles: four plain rentals.
    const a = d ? luckTeam(rng, 4, lv) : botTeam(rng, i % 5, lv as never), b = d ? luckTeam(rng, 4, lv) : botTeam(rng, i % 5, lv as never);
    const augsFor = (n: number) => { const out: string[] = []; for (let r = 0; r < n; r++) out.push(rng.pick(augOffer(rng, out))); return out; };
    const A = augsFor(1 + (i % 6)), B = augsFor(1 + (i % 6));
    cur = `#${i} ${d ? 'D' : 'S'} augs ${A.join(',')} vs ${B.join(',')}`;
    const ctl = new BattleController({ p1: a, p2: b, kind: 'trainer', doubles: d, gimmicks: G, enemyGimmicks: true, ai: { p2: 2 }, augments: augSides(a, A, b, B) } as never);
    let req: SideRequest | null = null;
    ctl.on((s, evs: FeedEvent[]) => { if (s !== 'p1') return; for (const e of evs) if (e.t === 'request') req = (e as { req: SideRequest }).req; });
    try {
      ctl.start();
      let steps = 0;
      while (!ctl.done && steps++ < 800) {
        const r = req as SideRequest | null; req = null;
        if (!r) { stuck++; break; }
        if (r.revive) revives++;
        const used = new Set<number>();
        for (const slot of r.slots) {
          const bench = r.team.map((t, pos) => ({ t, pos })).filter(x => (r.revive ? x.t.fainted : !x.t.fainted) && !x.t.active && !used.has(x.pos)).map(x => x.pos);
          let act;
          if (r.forceSwitch) { if (!bench.length) continue; const to = rng.pick(bench); used.add(to); act = { kind: 'switch', to }; }
          else {
            const ac = r.active![slot];
            const ok = ac.moves.map((m, j) => ({ m, j })).filter(x => !x.m.disabled && x.m.pp > 0);
            if (bench.length && !ac.trapped && rng.next() < 0.2) { const to = rng.pick(bench); used.add(to); act = { kind: 'switch', to }; }
            else {
              const g = rng.next();
              const gimmick = ac.canMegaEvo && g < 0.5 ? 'mega' : ac.canTerastallize && g < 0.4 ? 'terastallize' : ac.canDynamax && g < 0.3 ? 'dynamax' : ac.canZMove && g < 0.5 ? 'zmove' : undefined;
              let slotI = ok.length ? rng.pick(ok).j : 0;
              if (gimmick === 'zmove') { const z = ac.canZMove!.findIndex(x => x); if (z >= 0) slotI = z; }
              act = { kind: 'move', slot: slotI, target: d ? rng.pick([1, 2, -1]) : undefined, gimmick: gimmick === 'zmove' && ac.canZMove!.findIndex(x => x) < 0 ? undefined : gimmick };
            }
          }
          const err = ctl.choose('p1', slot, act as never);
          if (err) { rec('CHOOSE-ERR ' + err + ' ' + JSON.stringify(act)); const e2 = ctl.choose('p1', slot, { kind: 'move', slot: 0 } as never); if (e2) rec('CHOOSE-ERR2 ' + e2); }
        }
      }
      if (ctl.done) ends++;
      if ((ctl as unknown as { judged?: unknown }).judged !== undefined) { judged++; rec('JUDGED'); }
    } catch (e) { rec('THROWN :: ' + (e as Error).message + ' @ ' + (e as Error).stack?.split('\n').slice(1, 5).join(' | ')); }
  }
  console.error = orig;
  const fatal = [...errs.keys()].filter(k => !k.startsWith('CHOOSE-ERR ') || !k.includes('trapped'));
  if (fatal.length) console.log(ex.join('\n'));
  expect({ judged, stuck, ends, fatal }).toEqual({ judged: 0, stuck: 0, ends: N, fatal: [] });
  void revives;
}, 600000);
