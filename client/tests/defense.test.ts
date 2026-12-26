// 포켓몬 타워 디펜스: roads on open ground, rules, and how hard the stages are for an ordinary player (a simple bot).
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { ABILITY, canPlace, cooldown, dps, FPS, isLastWave, lentTeam, LEVELS, LIVES, makeFoe, movesOf, newTd, noteTd, place, placeCost, posAt, powerOf, rangeOf, recall, refund, roadOf, STAGES, stageOf, stageOpen, starsOf, startWave, tdMove, tdPay, tick, typeMult, upCost, upgrade, waveOf, weatherOf, TD_H, TD_W, type Level, type Stage, type TdGame } from '../src/game/games/defense';
import { createMon } from '../src/game/mon';
import { Dex, species, toID } from '../src/game/dex';
import { Rng } from '../src/game/rng';
import type { Meta, Mon } from '../src/game/types';

const map = (s: Stage) => JSON.parse(readFileSync(`public/region/asdal/${s.map}.json`, 'utf8')) as { walk: string[] };
const openOf = (s: Stage) => { const w = map(s).walk; return (x: number, y: number) => w[y]?.[x] === '1'; };
const mk = (sp: string, seed = 1, moves?: string[], ability?: string): Mon => createMon(sp, { level: 50, rng: new Rng(seed), moves, ability });
/** Plays like an ordinary player: places its best answer to the coming waves where it covers most road, then upgrades. */
export function bot(g: TdGame, team: Mon[], casual?: Rng) {
  const open = openOf(g.stage), [ox, oy] = g.stage.at;
  const cells: [number, number][] = [];
  for (let x = ox; x < ox + TD_W; x++) for (let y = oy; y < oy + TD_H; y++) if (open(x, y)) cells.push([x, y]);
  const value = (m: Mon) => { let v = 0; const probe = newTd(g.stage, g.level, 1); probe.energy = 9999; const t = place(probe, m, 0, 0)!; for (let k = 1; k <= 4; k++) for (const [sp, n, kind] of waveOf(g.stage, g.level, Math.min(LEVELS[g.level].waves, g.wave + k), g.seed)) v += Math.max(...t.moves.map(x => dps(probe, t, x) * Math.min(2, typeMult(x.type, species(sp).types)))) * n * [1, 2, 3, 12][kind]!; return v; };
  const act = () => {
    if (casual) { // someone new: any order, any spot near the road, whichever move, a third of the energy left lying
      for (let k = 0; k < 4 && g.energy > 40 + g.wave * 25; k++) {
        const rest = team.filter(m => !g.towers.some(t => t.mon.uid === m.uid));
        if (rest.length && (g.towers.length < 3 || casual.next() < 0.4)) { const near = cells.filter(([x, y]) => canPlace(g, open, x, y) && g.road.some(([a, b]) => Math.hypot(a - x, b - y) < 2)); const m = rest[0]!; place(g, m, ...near[Math.floor(casual.next() * near.length)]!, casual.next() < 0.5 ? undefined : movesOf(m)[Math.floor(casual.next() * movesOf(m).length)]!.id); }
        else if (g.towers.length) upgrade(g, g.towers[Math.floor(casual.next() * g.towers.length)]!);
      }
      return;
    }
    for (let guard = 0; guard < 12; guard++) {
      const rest = team.filter(m => !g.towers.some(t => t.mon.uid === m.uid)).sort((a, b) => value(b) / Math.sqrt(placeCost(b.species)) - value(a) / Math.sqrt(placeCost(a.species)));
      const up = [...g.towers].filter(t => t.lv < 5).sort((a, b) => dps(g, b) / upCost(b) - dps(g, a) / upCost(a))[0];
      const next = rest[0];
      if (next && (g.towers.length < 3 || !up || placeCost(next.species) <= upCost(up) * 1.3)) {
        if (g.energy < placeCost(next.species)) return;
        const mv = movesOf(next)[0]!; const R = Math.max(2.3, mv.range);
        const best = cells.filter(([x, y]) => canPlace(g, open, x, y)).map(c => ({ c, n: g.road.filter(([a, b]) => Math.hypot(a - c[0], b - c[1]) <= R).length })).sort((a, b) => b.n - a.n)[0]!;
        const t = place(g, next, ...best.c)!;
        t.move = [...t.moves].sort((a, b) => dps(g, t, b) * b.range - dps(g, t, a) * a.range)[0]!;
      } else if (up) { if (!upgrade(g, up)) return; } else return;
    }
  };
  while (!g.over && g.t < FPS * 3600 && g.wave < 60) { act(); if (!g.running) startWave(g); for (let i = 0; i < 45 && !g.over; i++) tick(g); if (g.wave >= 60) break; }
  return g;
}
describe('포켓몬 타워 디펜스', () => {
  it('every road lies on open ground inside the view, never crosses itself, and leaves room to stand', () => {
    for (const s of STAGES) {
      const open = openOf(s), road = roadOf(s), [ox, oy] = s.at;
      for (const [x, y] of road) { expect(open(x, y), `${s.id} ${x},${y}`).toBe(true); expect(x >= ox && y >= oy && x < ox + TD_W && y < oy + TD_H, `${s.id} ${x},${y} in view`).toBe(true); }
      expect(new Set(road.map(String)).size).toBe(road.length);
      expect(road.length).toBeGreaterThan(40);
      const g = newTd(s, 'normal', 1); let n = 0;
      for (let x = ox; x < ox + TD_W; x++) for (let y = oy; y < oy + TD_H; y++) if (canPlace(g, open, x, y)) n++;
      expect(n).toBeGreaterThan(100);
    }
  });
  it('every wild Pokemon exists and has a walking picture; every ability is real', () => {
    for (const s of STAGES) for (const sp of [...s.small, ...s.mid, ...s.big, ...s.bosses]) { expect(Dex.species.get(sp).exists, sp).toBe(true); expect(existsSync(`public/town/follow/${sp}.png`), sp).toBe(true); }
    for (const a of Object.keys(ABILITY)) expect(Dex.abilities.get(a).exists, a).toBe(true);
  });
  it('moves: contact near, special far, spread, effects; every damaging move works', () => {
    expect(tdMove('closecombat')!.range).toBeLessThan(tdMove('rockslide')!.range);
    expect(tdMove('rockslide')!.range).toBeLessThan(tdMove('flamethrower')!.range);
    expect(tdMove('surf')!.area).toBeGreaterThan(0); expect(tdMove('nuzzle')!.slow).toBe(1); expect(tdMove('growl')).toBeNull();
    for (const m of Dex.moves.all()) { const t = tdMove(m.id); if (!t) continue; expect(Number.isFinite(t.bp) && t.bp > 0 && t.bp <= 260 && t.cd > 0.3 && t.cd < 6, `${m.id} ${t.bp} ${t.cd}`).toBe(true); }
  });
  it('types, abilities and weather change the damage', () => {
    const g = newTd(stageOf('swamp'), 'normal', 1); g.energy = 9999;
    const a = place(g, mk('machamp', 1, ['brickbreak'], 'noguard'), 5, 5)!, b = place(g, mk('azumarill', 1, ['aquajet'], 'hugepower'), 6, 5)!, c = place(g, mk('azumarill', 1, ['aquajet'], 'thickfat'), 7, 5)!;
    expect(powerOf(g, b) / powerOf(g, c)).toBeCloseTo(1.5); expect(rangeOf(a)).toBeGreaterThan(rangeOf(b)); expect(weatherOf(g)).toBe('rain');
    const p = powerOf(g, b); place(g, mk('torkoal', 1, undefined, 'drought'), 8, 5); expect(weatherOf(g)).toBe('sun'); expect(powerOf(g, b)).toBeLessThan(p);
    expect(typeMult('Normal', ['Ghost'])).toBe(0);
    const s1 = cooldown(g, a); expect(s1).toBeGreaterThan(0);
    const e = g.energy, back = refund(a); recall(g, a); expect(g.energy).toBe(e + back); expect(g.towers).not.toContain(a);
  });
  it('one Pokemon stands once, on open ground off the road, for its price', () => {
    const s = stageOf('forest'), g = newTd(s, 'normal', 3), open = openOf(s), m = mk('ivysaur');
    expect(canPlace(g, open, 3, 15)).toBe(false); expect(canPlace(g, open, 0, 8)).toBe(false); expect(canPlace(g, open, 5, 14)).toBe(true);
    const t = place(g, m, 5, 14)!; expect(g.energy).toBe(260 - placeCost('ivysaur')); expect(place(g, m, 6, 14)).toBeNull(); expect(canPlace(g, open, 5, 14)).toBe(false);
    g.energy = 0; expect(upgrade(g, t)).toBe(false);
  });
  it('the same seed and moves give the same game; leaks cost and end it', () => {
    const run = () => { const g = newTd(stageOf('beach'), 'normal', 9); bot(g, lentTeam()); return [g.wave, g.lives, g.energy, g.ko, g.t]; };
    expect(run()).toEqual(run());
    const g = newTd(stageOf('forest'), 'normal', 1); let n = 0;
    while (!g.over && n++ < 100000) { startWave(g); tick(g); }
    expect(g.over).toBe('lose'); expect(g.lives).toBe(0); expect(tdPay(g)).toBeLessThan(100);
    expect(posAt(g, 0)).toMatchObject({ x: 0, y: 15, dir: 3 }); expect(makeFoe(g, 'garchomp', 3, 12).max).toBeGreaterThan(makeFoe(g, 'caterpie', 0, 12).max * 8);
  });
  it('the lent team clears the first stage; records open the next', () => {
    const wins = [1, 2, 3].filter(k => bot(newTd(stageOf('forest'), 'normal', k), lentTeam()).over === 'win').length;
    expect(wins).toBeGreaterThanOrEqual(2);
    const meta = {} as Meta; expect(stageOpen(meta, 1)).toBe(false);
    const g = newTd(stageOf('forest'), 'normal', 1); g.wave = 12; g.over = 'win'; g.lives = LIVES; noteTd(meta, g); expect(meta.td!.normal!.forest).toBe(3); expect(stageOpen(meta, 1)).toBe(true); expect(starsOf(5)).toBe(1); expect(tdPay(g)).toBe(980); expect(isLastWave(g)).toBe(true);
  });
  it.runIf(process.env.TDBAL)('balance', () => {
    const TEAMS: Record<string, Mon[]> = {
      lent: lentTeam(),
      box: ['charizard', 'blastoise', 'jolteon', 'machamp', 'gengar', 'togekiss'].map((s, i) => mk(s, i + 1)),
      strong: ['garchomp', 'greninja', 'magnezone', 'volcarona', 'metagross', 'gardevoir'].map((s, i) => mk(s, i + 5)),
      best: [mk('urshifu', 1, ['wickedblow', 'closecombat'], 'unseenfist'), mk('kyogre', 2, ['originpulse', 'icebeam'], 'drizzle'), mk('chienpao', 3, ['icespinner', 'crunch'], toID('Sword of Ruin')), mk('regieleki', 4, ['thunderbolt', 'extremespeed'], 'transistor'), mk('fluttermane', 5, ['moonblast', 'shadowball']), mk('landorus', 6, ['earthpower', 'sludgebomb'], 'sheerforce')],
    };
    for (const l of (process.env.TDBAL!.split(',') as Level[])) for (const [n, team] of Object.entries(TEAMS)) console.log(l.padEnd(8), n.padEnd(7), STAGES.map(s => { const r = [1, 2, 3].map(k => bot(newTd(s, l, k), team, process.env.CASUAL ? new Rng(k) : undefined)); return `${s.id.slice(0, 5)} ${r.map(g => (g.over === 'win' ? `W${g.lives}` : `x${g.wave}`)).join('/')} ${Math.round(r[0]!.t / FPS)}s`; }).join(' | '));
  }, 170000);
});
