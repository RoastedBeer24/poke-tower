// Saved teams from the external box: load one into a team picker, or save the current pick.
import { useApp, toast } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Sprite } from './Sprite';

export function TeamPresets({ picked, size, onLoad }: { picked: string[]; size: number; onLoad: (uids: string[]) => void }) {
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  if (!meta) return null;
  const box = meta.storage?.mons ?? [];
  const presets = meta.teamPresets ?? [];
  const save = () => {
    const name = prompt('팀 이름', `팀 ${presets.length + 1}`)?.trim();
    if (!name) return;
    updateSlot(s => { (s.meta.teamPresets ??= []).push({ name: name.slice(0, 16), uids: [...picked] }); });
    toast(`「${name}」 팀을 저장했다!`);
  };
  return (
    <div className="col" style={{ gap: 4 }}>
      <div className="row" style={{ gap: 6 }}>
        <b style={{ fontSize: 13 }}>팀 프리셋</b>
        <button className="btn small" disabled={!picked.length} onClick={save}>지금 고른 팀 저장</button>
      </div>
      {!presets.length && <span className="muted" style={{ fontSize: 11 }}>자주 쓰는 팀을 저장해 두면 한 번에 불러올 수 있어요.</span>}
      <div className="row" style={{ gap: 6 }}>
        {presets.map((p, i) => {
          const mons = p.uids.map(u => box.find(m => m.uid === u)).filter(Boolean);
          return (
            <div key={i} className="chip row" style={{ gap: 2, padding: '2px 6px' }}>
              <button className="btn small" style={{ padding: '2px 6px', display: 'flex', alignItems: 'center', gap: 2 }} disabled={!mons.length} onClick={() => { sfx('select'); onLoad(mons.slice(0, size).map(m => m!.uid)); }} title={`${p.name} 불러오기`}>
                <span style={{ fontSize: 12 }}>{p.name}</span>
                {mons.slice(0, 6).map(m => <Sprite key={m!.uid} species={m!.species} size={22} shiny={m!.shiny} />)}
              </button>
              <button className="btn small dark" style={{ padding: '0 5px' }} title="삭제" onClick={() => { if (confirm(`「${p.name}」 팀을 지울까요?`)) updateSlot(s => { s.meta.teamPresets = (s.meta.teamPresets ?? []).filter((_, j) => j !== i); }); }}>×</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
