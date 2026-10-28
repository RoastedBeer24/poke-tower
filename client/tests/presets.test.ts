import { it, expect, describe, vi } from 'vitest';
import { trimPreset, savePreset, normalizePresets, presetsOf, PRESET_MAX } from '../src/game/presets';
import type { Meta, Mon, SaveSlot } from '../src/game/types';

// ui/save.ts talks to the server and the app store; the migration itself needs neither.
vi.mock('../src/net/api', () => ({ api: {}, getToken: () => null, setToken: () => undefined }));
vi.mock('../src/ui/store', () => ({ getState: () => ({}), setState: () => undefined }));

const mon = (uid: string, species = 'pikachu') => ({ uid, species } as unknown as Mon);
const box = [mon('a'), mon('b', 'mewtwo'), mon('c'), mon('d'), mon('e'), mon('f'), mon('g')];
const noLegends = (m: Mon) => m.species !== 'mewtwo';

describe('trimPreset', () => {
  it('keeps the order, drops Pokemon gone from the box and repeats', () => {
    const t = trimPreset({ name: 'x', uids: ['c', 'gone', 'a', 'c'] }, box, { size: 6 });
    expect(t).toEqual({ uids: ['c', 'a'], missing: 1, barred: 0, extra: 0 });
  });
  it('cuts to the picker size (3 for facilities, 6 for the adventure party)', () => {
    const six = ['a', 'c', 'd', 'e', 'f', 'g'];
    expect(trimPreset(six, box, { size: 3 })).toEqual({ uids: ['a', 'c', 'd'], missing: 0, barred: 0, extra: 3 });
    expect(trimPreset(six, box, { size: 6 }).uids).toEqual(six);
  });
  it('leaves out what the picker bans, then fills up from the rest of the team', () => {
    const t = trimPreset(['b', 'a', 'c', 'd'], box, { size: 3, allow: noLegends });
    expect(t).toEqual({ uids: ['a', 'c', 'd'], missing: 0, barred: 1, extra: 0 });
  });
});

describe('savePreset', () => {
  it('writes to the one shared list, replacing a team with the same name', () => {
    const meta = {} as Meta;
    expect(savePreset(meta, '  비 파티 ', ['a', 'b', 'a'])).toBe('new');
    expect(savePreset(meta, '타워', ['c'])).toBe('new');
    expect(savePreset(meta, '비 파티', ['d', 'e'])).toBe('replaced');
    expect(presetsOf(meta)).toEqual([{ name: '비 파티', uids: ['d', 'e'] }, { name: '타워', uids: ['c'] }]);
  });
  it('stops at the limit', () => {
    const meta = {} as Meta;
    for (let i = 0; i < PRESET_MAX; i++) savePreset(meta, `팀 ${i}`, ['a']);
    expect(savePreset(meta, '하나 더', ['a'])).toBe('full');
    expect(presetsOf(meta)).toHaveLength(PRESET_MAX);
  });
});

describe('migration', () => {
  it('normalizes without losing a team', () => {
    const out = normalizePresets([
      { name: '타워', uids: ['a', 'b', 'a'] },
      { name: '타워', uids: ['a', 'b'] }, // the very same team twice
      { name: '타워', uids: ['c'] }, // another team with the same name
      { name: '', uids: ['d'] },
      { name: '빈 팀', uids: [] },
      { name: '숫자', uids: [3, 'e'] },
      null,
      'junk',
    ]);
    expect(out).toEqual([
      { name: '타워', uids: ['a', 'b'] },
      { name: '타워 (2)', uids: ['c'] },
      { name: '팀 3', uids: ['d'] },
      { name: '숫자', uids: ['e'] },
    ]);
  });
  it('runs once as the v3 save step, for facility teams and adventure parties alike', async () => {
    const { migrate, SAVE_VERSION } = await import('../src/ui/save');
    const meta = { caught: [], bp: 0, teamPresets: [
      { name: '배틀타워', uids: ['a', 'b', 'c'] },
      { name: '모험 파티', uids: ['a', 'c', 'd', 'e', 'f', 'g'] },
      { name: '모험 파티', uids: ['a', 'c', 'd', 'e', 'f', 'g'] },
    ] } as unknown as Meta;
    const slot = { slot: 0, character: { name: '나' }, meta, updatedAt: 0, version: 2 } as unknown as SaveSlot;
    const s = migrate(slot);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.meta.teamPresets).toEqual([
      { name: '배틀타워', uids: ['a', 'b', 'c'] },
      { name: '모험 파티', uids: ['a', 'c', 'd', 'e', 'f', 'g'] },
    ]);
    // Already current: left alone.
    s.meta.teamPresets!.push({ name: '모험 파티', uids: ['a', 'c', 'd', 'e', 'f', 'g'] });
    expect(migrate(s).meta.teamPresets).toHaveLength(3);
    // A save with no presets gets none.
    const bare = migrate({ slot: 1, character: {}, meta: { caught: [], bp: 0 }, updatedAt: 0, version: 2 } as unknown as SaveSlot);
    expect(bare.meta.teamPresets).toBeUndefined();
  });
});
