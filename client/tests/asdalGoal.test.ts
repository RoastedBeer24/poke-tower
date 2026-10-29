import { describe, expect, it } from 'vitest';
import { nextGoal } from '../src/game/asdalGoal';
import type { Meta } from '../src/game/types';

const meta = (flags: string[], badges: string[] = [], starter = true, caught: string[] = []): Meta =>
  ({ seen: [], caught, starters: [], eggMoves: [], bp: 0, achievements: [], clears: 0, bestStage: 0, dexRewards: 0, asdal: { flags, badges, starter: starter ? 'rowlet' : undefined } }) as Meta;

// The main story as the game sets its flags (ui/asdal.ts afterStory, the maps' when/unless), one step at a time.
const SEQUENCE: { flags?: string[]; badge?: string; goal: RegExp }[] = [
  { goal: /리라와 겨루기/ },
  { flags: ['rival1', 't:hanui1'], goal: /세미라/ },
  { badge: 'rock', flags: ['theft', 't:dodam'], goal: /기원단 쫓기/ },
  { flags: ['t:anu', 'anu', 'mirror1'], goal: /3번 도로/ },
  { flags: ['t:hanui2', 'rival2'], goal: /우트나에게 도전/ },
  { badge: 'water', goal: /부두의 시더 박사/ },
  { flags: ['ch1'], goal: /우트나에게 말 걸기/ },
  { flags: ['surf'], goal: /해송시티로/ },
  { flags: ['t:hanui3', 'rival3'], goal: /에타나/ },
  { badge: 'wind', goal: /아지트/ },
  { flags: ['t:mago1', 'hideout'], goal: /엔키두/ },
  { badge: 'fist', goal: /석상/ },
  { flags: ['ruins_open'], goal: /이슈타르/ },
  { flags: ['t:mago2', 'mago2'], goal: /쇠의 왕/ },
  { flags: ['registeel', 'mirror2', 'ch2'], goal: /사르곤/ },
  { badge: 'fire', goal: /리라/ },
  { flags: ['t:hanui4', 'rival4'], goal: /아다파/ },
  { badge: 'ice', goal: /등대항/ },
  { flags: ['t:anu2', 'ch3'], goal: /니사바/ },
  { badge: 'psy', goal: /토트/ },
  { flags: ['t:thoth'], goal: /하늘기둥에 오르기/ },
  { flags: ['t:nergal'], goal: /마르두크/ },
  { flags: ['t:marduk1', 'sky'], goal: /아루루/ },
  { badge: 'garden', goal: /세크메트/ },
  { flags: ['t:sekhmet'], goal: /아누비스/ },
  { flags: ['t:anubis'], goal: /라 만나기/ },
  { flags: ['t:ra', 'ujet'], goal: /타워 꼭대기/ },
  { flags: ['t:marduk2', 'ch4'], goal: /아스달 리그에 도전/ },
  { flags: ['t:gilgamesh'], goal: /아르테미시아에게 도전하기 \(1\/4\)/ },
  { flags: ['t:artemisia'], goal: /다리우스/ },
  { flags: ['t:darius'], goal: /쿠푸/ },
  { flags: ['t:khufu'], goal: /니므롯/ },
  { flags: ['t:nimrod', 'champion'], goal: /전당/ },
  { flags: ['fame'], goal: /서기관/ },
  { flags: ['nabu'], goal: /아지트로 다시/ },
  { flags: ['t:nergal2', 't:ereshkigal', 'giwon'], goal: /타워 꼭대기의 문/ },
  { flags: ['t:eresh5', 'ch5_gate'], goal: /서쪽 바다의 불빛/ },
  { flags: ['t:marduk3', 'ch5_marduk'], goal: /섬 동굴 가장 깊은 곳/ },
  { flags: ['tiamat', 'ch5'], goal: /세 왕 찾기 \(0\/3\)/ },
  { flags: ['regi:regirock'], goal: /\(1\/3\)/ },
  { flags: ['regi:regice', 'regi:registeel'], goal: /거인/ },
];

describe('다음 목표', () => {
  it('starts at the lab before the starter', () => {
    expect(nextGoal(meta([], [], false))?.text).toMatch(/시더 박사/);
    expect(nextGoal(meta([], [], false))?.map).toBe('asdal/lab');
  });

  it('follows the main story flags to the end', () => {
    const flags: string[] = [], badges: string[] = [];
    for (const step of SEQUENCE) {
      flags.push(...(step.flags ?? []));
      if (step.badge) badges.push(step.badge);
      const g = nextGoal(meta(flags, badges));
      expect(g?.text, `after ${[...(step.flags ?? []), step.badge ?? ''].join(' ')}`).toMatch(step.goal);
      expect(g?.chapter).toBeTruthy();
    }
    expect(nextGoal(meta([...flags, 'regi:regigigas'], badges))).toBeNull();
  });

  it('points at real region maps', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const index = JSON.parse(readFileSync(join(__dirname, '../public/region/asdal/index.json'), 'utf8')) as Record<string, unknown>;
    const flags: string[] = [], badges: string[] = [];
    const maps = new Set<string>();
    for (const step of SEQUENCE) {
      flags.push(...(step.flags ?? []));
      if (step.badge) badges.push(step.badge);
      const m = nextGoal(meta(flags, badges))?.map;
      if (m) maps.add(m);
    }
    expect([...maps].filter(m => !index[m])).toEqual([]);
  });

  it('a 쇠의 왕 beaten before tracking counts once caught', () => {
    const all = SEQUENCE.flatMap(s => s.flags ?? []).filter(f => !f.startsWith('regi:'));
    const badges = SEQUENCE.flatMap(s => (s.badge ? [s.badge] : []));
    const g = nextGoal(meta([...all, 'regi:regirock', 'regi:regice'], badges, true, ['registeel']));
    expect(g?.text).toMatch(/거인/);
  });
});
