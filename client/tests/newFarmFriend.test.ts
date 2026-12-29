// 새 농장: 서리꾼 무리, 친구에게 보이는 농장, 계획 복사, 일손 보내기. Run with NEWFARM=1 as the other newFarm tests; RAIDBAL=1 prints how often bots win the battle.
import { describe, expect, it } from 'vitest';
import { OUT_ZONES } from '../src/game/farm/build';
import { envOf, farmOf, newFarm, ownCrew, run, setCrew } from '../src/game/farm/farm';
import { advance, clockOf, newLine } from '../src/game/farm/engine';
import { LOOT, RAID_AT, raidOn, raidOver } from '../src/game/farm/raid';
import { raidCfg, raidTeam } from '../src/game/farm/raidBattle';
import { cleanFarmView, copyPlan, cropsOfView, farmView, handOf, lend, takeHands, visitMeta, HAND_MS } from '../src/game/farm/friend';
import { countAll } from '../src/game/farm/goods';
import { dayOf, homeOf } from '../src/game/home';
import { newBattle, result, step } from '../src/game/games/front';
import { battleBot } from '../src/game/games/defense/bot';
import { checkHand, checkHomeView } from '../../server/src/home';
import type { Meta, Mon } from '../src/game/types';

const HOUR = 3600_000, T0 = new Date(2027, 4, 10, 12).getTime();
const mon = (uid: string, species: string, ability = 'overgrow'): Mon => ({ uid, species, ability, moves: ['tackle'], level: 50, shiny: false, nickname: '' }) as unknown as Mon;
const meta = (t = T0): Meta => {
  const m = { tp: 50_000, storage: { mons: [mon('a', 'venusaur'), mon('b', 'machamp', 'guts'), mon('c', 'blastoise', 'torrent'), mon('d', 'umbreon', 'synchronize'), mon('e', 'pidgeot', 'tangledfeet'), mon('g', 'gengar', 'cursedbody')], capacity: 30 }, home: undefined, caught: [], fishDex: {} } as unknown as Meta;
  homeOf(m); m.farm = newFarm(t, 5); const f = farmOf(m, t); f.zones = 3; f.xp = 60_000; for (const z of OUT_ZONES.slice(0, 3)) f.cfg.lines[z] = [0, 1, 2, 3].map(() => ({ ...newLine(), c: ['potato'] })); f.seeds.potato = 900; f.bowl = 12; setCrew(m, ['a', 'b', 'c', 'd']); return m;
};
describe('서리꾼 무리', () => {
  it('comes about one night in seven, never two running', () => { let n = 0; for (let d = 20000; d < 21000; d++) { if (raidOn(d)) { n++; expect(raidOn(d + 1)).toBe(false); } } expect(n).toBeGreaterThan(90); expect(n).toBeLessThan(200); });
  it('is dealt with once a night, by the patrol or by hand', () => {
    let d = dayOf(T0); while (!raidOn(d)) d++; const noon = T0 + (d - dayOf(T0)) * 24 * HOUR;
    const a = meta(noon), f = a.farm!; advance(f, noon + 20 * HOUR, envOf(a, f)); expect(f.raid?.d).toBe(d); expect(f.log.filter(l => l.a === 'raid' || l.a === 'raidlost').length).toBe(1);
    const b = meta(noon), g = b.farm!, wood = g.wood; raidOver(g, d, true, noon, 'hand'); expect(g.wood).toBe(wood + Math.round(LOOT(2).wood * 1.5)); advance(g, noon + 20 * HOUR, envOf(b, g)); expect(g.log.filter(l => l.a === 'raid' || l.a === 'raidlost').length).toBe(1);
    expect(clockOf(noon + 15 * HOUR)).toBe(RAID_AT);
  });
  it('makes a team that holds, own Pokemon first', () => { const m = meta(), t = raidTeam(m, 20000); expect(t.team.length).toBe(9); expect(new Set(t.team.map(x => x.mon)).size).toBe(9); expect(t.own).toBeGreaterThan(0); });
  it('can be won', () => {
    const N = process.env.RAIDBAL ? 12 : 2;
    for (const zones of [1, 3, 6]) for (const careful of [true, false]) { let won = 0; for (let i = 0; i < N; i++) { const m = meta(); m.farm!.zones = zones; const b = newBattle(raidCfg(m, 20000 + i * 7)); while (!b.over && b.t < 400) { battleBot(b, careful); step(b); } if (b.over && result(b).win) won++; } if (process.env.RAIDBAL) console.log(zones, careful ? 'careful' : 'casual', `${won}/${N}`); else if (careful && zones === 1) expect(won).toBeGreaterThan(0); }
  }, 120_000);
});
describe('친구 농장', () => {
  it('the view passes the server and comes back alive', () => {
    const m = meta(); run(m, T0 + 6 * HOUR); const sent = JSON.parse(JSON.stringify(farmView(m))) as unknown, r = checkHomeView(sent); expect('view' in r).toBe(true); const v = cleanFarmView(JSON.parse((r as { view: string }).view))!; expect(v).toEqual(sent);
    const x = visitMeta(v, T0 + 6 * HOUR), f = x.farm!; expect(f.crew.length).toBe(4); expect(f.zones).toBe(3); advance(f, T0 + 10 * HOUR, envOf(x, f)); expect(f.crew.some(w => w.k.j !== 'idle')).toBe(true);
    expect('error' in checkHomeView({ ...v, crew: [{ sp: '<b>', shiny: false, name: '', ab: '' }] })).toBe(true); expect(cleanFarmView({ v: 1 })).toBeNull(); expect(cleanFarmView({ ...v, cells: { z0: ['4:nothing:2'] } })!.cells.z0).toEqual(['']);
  });
  it('a plan becomes a preset and changes nothing by itself', () => { const m = meta(), v = farmView(meta()); v.lines.z0![0]!.c = ['leek']; const before = JSON.stringify(m.farm!.cfg); expect(copyPlan(m, '친구', cleanFarmView(v)!)).toBe(''); expect(JSON.stringify(m.farm!.cfg)).toBe(before); expect(m.farm!.presets[0]!.cfg.lines.z0![0]!.c).toEqual(['leek']); });
  it('a hand works there for a day and comes home with crops', () => {
    const m = meta(), v = farmView(m), a = m.storage!.mons[0]!; lend(m, a, '친구', cropsOfView(v), T0); expect(m.farm!.crew.some(w => w.u === 'a')).toBe(false); expect(setCrew(m, ['a', 'b']).ok).toBe(false);
    const n = countAll(m.farm!.farm); run(m, T0 + HAND_MS + HOUR); expect(m.farm!.lent).toBeNull(); expect(countAll(m.farm!.farm)).toBeGreaterThan(n);
    const o = meta(), sent = checkHand(JSON.parse(JSON.stringify(handOf(a)))); expect(sent).not.toBeNull(); expect(takeHands(o, [{ id: 7, from: '나', at: T0, hand: JSON.parse(sent!) }], T0)).toEqual(['나']); expect(takeHands(o, [{ id: 7, from: '나', at: T0, hand: JSON.parse(sent!) }], T0)).toEqual([]);
    expect(o.farm!.crew.length).toBe(5); expect(ownCrew(o.farm!).length).toBe(4); setCrew(o, ['b']); expect(o.farm!.crew.map(w => w.u)).toEqual(['b', 'g7']); run(o, T0 + 5 * HOUR); expect(o.farm!.crew.find(w => w.u === 'g7')!.k.j).toBeTruthy(); run(o, T0 + 26 * HOUR); expect(o.farm!.crew.some(w => w.u === 'g7')).toBe(false); expect(o.farm!.guests).toEqual([]);
  });
});
