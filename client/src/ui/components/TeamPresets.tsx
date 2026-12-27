// 팀 프리셋: the saved teams from the external box (one list for every picker, game/presets.ts).
// Loading trims a team to this picker's size and rules; saving from any picker writes to the same list.
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Sprite } from './Sprite';
import { presetsOf, trimPreset, savePreset, deletePreset, PRESET_MAX, type TeamPreset } from '../../game/presets';
import type { Mon } from '../../game/types';
import { askYes, askLine } from '../ask';

/** What was left out of a loaded team, as one sentence (empty when nothing was). */
function leftOut(t: { missing: number; barred: number; extra: number }): string {
  const parts = [
    t.missing ? `박스에 없는 포켓몬 ${t.missing}마리` : '',
    t.barred ? `여기서 쓸 수 없는 포켓몬 ${t.barred}마리` : '',
    t.extra ? `자리가 모자란 ${t.extra}마리` : '',
  ].filter(Boolean);
  return parts.length ? ` (${parts.join(', ')}는 뺐다)` : '';
}

export function TeamPresets({ picked, size, onLoad, allow }: {
  picked: string[];
  /** How many this picker takes: a longer team keeps its first ones. */
  size: number;
  onLoad: (uids: string[]) => void;
  /** This picker's rules (e.g. no restricted legendaries): others are left out when loading. */
  allow?: (m: Mon) => boolean;
}) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  if (!meta) return null;
  const box = meta.storage?.mons ?? [];
  const presets = presetsOf(meta);
  const save = async () => {
    const name = (await askLine('팀 이름 (같은 이름이면 덮어써요)', `팀 ${presets.length + 1}`))?.trim();
    if (!name) return;
    const same = presets.find(p => p.name === name.slice(0, 16));
    if (same && !(await askYes(`「${same.name}」 팀을 지금 고른 팀으로 바꿀까요?`))) return;
    let r = 'new' as ReturnType<typeof savePreset>;
    updateSlot(s => { r = savePreset(s.meta, name, picked); });
    if (r === 'full') toast(`팀은 ${PRESET_MAX}개까지 저장할 수 있어요. 안 쓰는 팀을 지워 주세요.`);
    else toast(`「${name.slice(0, 16)}」 팀을 ${r === 'replaced' ? '바꿨다' : '저장했다'}!`);
  };
  const load = (p: TeamPreset) => {
    const t = trimPreset(p, box, { size, allow });
    if (!t.uids.length) { toast(`「${p.name}」 팀에는 여기서 쓸 수 있는 포켓몬이 없어요.`); return; }
    sfx('select');
    onLoad(t.uids);
    const note = leftOut(t);
    if (note) toast(`「${p.name}」에서 ${t.uids.length}마리를 불러왔다${note}`);
  };
  return (
    <div className="col" style={{ gap: 4 }}>
      <div className="row" style={{ gap: 6 }}>
        <b style={{ fontSize: 13 }}>팀 프리셋</b>
        <button className="btn small" disabled={!picked.length} onClick={save}>지금 고른 팀 저장</button>
      </div>
      {!presets.length && <span className="muted" style={{ fontSize: 11 }}>자주 쓰는 팀을 저장해 두면 한 번에 불러올 수 있어요. 시설, 대전, 모험 파티가 같은 목록을 함께 써요.</span>}
      <div className="row" style={{ gap: 6 }}>
        {presets.map((p, i) => {
          const mons = p.uids.map(u => box.find(m => m.uid === u)).filter((m): m is Mon => !!m);
          const usable = trimPreset(p, box, { size, allow }).uids.length;
          return (
            <div key={i} className="chip row" style={{ gap: 2, padding: '2px 6px' }}>
              <button className="btn small" style={{ padding: '2px 6px', display: 'flex', alignItems: 'center', gap: 2 }} disabled={!usable} onClick={() => load(p)} title={`${p.name} 불러오기`}>
                <span style={{ fontSize: 12 }}>{p.name}</span>
                {mons.slice(0, 6).map(m => <Sprite key={m.uid} species={m.species} size={22} shiny={m.shiny} />)}
              </button>
              <button className="btn small dark" style={{ padding: '0 5px' }} title="삭제" onClick={async () => { if ((await askYes(`「${p.name}」 팀을 지울까요?`))) updateSlot(s => deletePreset(s.meta, i)); }}>×</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
