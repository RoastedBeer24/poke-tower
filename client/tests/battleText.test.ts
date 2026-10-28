import { it, expect } from 'vitest';
import { BattleController, type FeedEvent, type SideRequest } from '../src/game/battle/controller';
import { Rng } from '../src/game/rng';
import { luckTeam } from '../src/game/facility/sets';
import { augOffer, augSides } from '../src/game/facility/luck';
import { parseLog } from '../src/game/battle/text';

// Random 운빨 battles with augments: no raw simulator text (English names, "[Gen 9] Custom Game", "[from]") reaches the
// player, and the effects players should hear about all have a line.
it('battle messages are all Korean, and notable effects are not silent', () => {
  const bad = new Set<string>();
  const silent = new Set<string>();
  const QUIET = new Set(['', 't:', 'gametype', 'player', 'teamsize', 'gen', 'tier', 'rule', 'start', 'turn', 'upkeep', 'request', 'switch', 'drag', 'poke', 'teampreview', 'j', 'c', 'l', 'win', 'debug', 'inactive', 'inactiveoff', 'move', '-hint', 'done', 'replace', 'clearpoke', '-anim', '-mustrecharge', '-damage', '-heal', '-weather', '-message']);
  for (let g = 0; g < 60; g++) {
    const rng = new Rng(4200 + g);
    const p1 = luckTeam(rng, 3, 50), p2 = luckTeam(rng, 3, 50);
    const a1: string[] = [], a2: string[] = [];
    for (let r = 0; r < 3; r++) { a1.push(rng.pick(augOffer(rng, a1))); a2.push(rng.pick(augOffer(rng, a2))); }
    const ctl = new BattleController({ p1, p2, kind: 'trainer', gimmicks: { mega: true, z: true, dmax: true, tera: true }, enemyGimmicks: true, ai: { p2: 3 }, augments: augSides(p1, a1, p2, a2) } as never);
    let req: SideRequest | null = null;
    ctl.on((s, e: FeedEvent[]) => {
      if (s !== 'p1') return;
      for (const x of e) {
        if (x.t === 'request' && x.req) req = x.req as SideRequest;
        if (x.t === 'msg' && /\[Gen|Custom Game|\[from\]|\[of\]|undefined|NaN|[A-Z][a-z]+\/[A-Z]/.test((x as { text: string }).text)) bad.add((x as { text: string }).text);
      }
    });
    ctl.start();
    for (let t = 0; t < 100 && !ctl.done; t++) {
      const r = req as SideRequest | null; if (!r) break; req = null;
      for (const slot of r.slots) {
        const act = (r as unknown as { active?: { moves: { disabled?: boolean; pp: number }[] }[] }).active?.[slot];
        if (r.forceSwitch || !act) { const to = r.team.findIndex(m => !m.fainted && !m.active); ctl.choose('p1', slot, (to >= 0 ? { kind: 'switch', to } : { kind: 'pass' }) as never); continue; }
        const ok = act.moves.map((m, i) => [m, i] as const).filter(([m]) => !m.disabled && m.pp > 0).map(([, i]) => i);
        ctl.choose('p1', slot, { kind: 'move', slot: ok.length ? rng.pick(ok) : 0, target: 1 } as never);
      }
    }
    for (const l of (ctl as unknown as { s: { battle: { log: string[] } } }).s.battle.log) {
      if (!l.startsWith('|') || l.startsWith('|split|') || l.includes('[silent]') || l.includes('[upkeep]')) continue;
      const cmd = l.split('|')[1]!;
      if (QUIET.has(cmd) || (cmd === '-singleturn' && l.includes('Roost')) || l.includes('Power Trick') || l.includes('-fieldactivate')) continue;
      if (!parseLog([l], (sd, i) => `${sd}${i}`, 'p1').some(e => e.t === 'msg')) silent.add(l.replace(/p\d[ab]: m\d/g, 'X'));
    }
  }
  expect([...bad]).toEqual([]);
  expect([...silent]).toEqual([]);
}, 120_000);
