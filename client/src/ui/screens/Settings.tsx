import { resetHints } from '../components/Hint';
import { useApp, setState, getState, go } from '../store';
import type { Settings as S } from '../../game/types';
import { sfx } from '../audio';

export function SettingsPanel() {
  const s = useApp(st => st.settings);
  const set = (p: Partial<S>) => setState({ settings: { ...getState().settings, ...p } });
  const pct = (v: number) => Math.round(v * 100) + '%';
  const fullscreen = () => {
    const el = document.documentElement;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void el.requestFullscreen?.().catch(() => undefined);
  };
  return (
    <div className="col" style={{ gap: 14 }}>
      <h3>소리</h3>
      <label className="field">전체 음량 {pct(s.master)}<input id="set-master" type="range" min={0} max={1} step={0.05} value={s.master} onChange={e => set({ master: +e.target.value })} onPointerUp={() => sfx('select')} /></label>
      <label className="field">배경음 {pct(s.bgm)}<input id="set-bgm" type="range" min={0} max={1} step={0.05} value={s.bgm} onChange={e => set({ bgm: +e.target.value })} /></label>
      <label className="field">효과음 {pct(s.sfx)}<input id="set-sfx" type="range" min={0} max={1} step={0.05} value={s.sfx} onChange={e => set({ sfx: +e.target.value })} onPointerUp={() => sfx('select')} /></label>
      <h3>화면</h3>
      <label className="field">화면 크기 {pct(s.scale)}<input id="set-scale" type="range" min={0.75} max={1.5} step={0.05} value={s.scale} onChange={e => set({ scale: +e.target.value })} /></label>
      <div className="row"><button className="btn small" onClick={fullscreen}>전체화면 전환</button></div>
      <h3>게임</h3>
      <label className="field">텍스트 속도
        <select id="set-text" value={s.textSpeed} onChange={e => set({ textSpeed: e.target.value as S['textSpeed'] })}>
          <option value="slow">느림</option>
          <option value="normal">보통</option>
          <option value="fast">빠름</option>
        </select>
      </label>
      <label className="field">전투 배속
        <select id="set-speed" value={s.battleSpeed ?? 1} onChange={e => set({ battleSpeed: +e.target.value as 1 | 2 | 4 })}>
          <option value={1}>1배</option>
          <option value={2}>2배</option>
          <option value={4}>4배</option>
        </select>
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-anim" type="checkbox" checked={s.battleAnim} onChange={e => set({ battleAnim: e.target.checked })} /> 배틀 애니메이션 (끄면 기술·볼 연출 생략)
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-tut" type="checkbox" checked={s.tutorial === true} onChange={e => set({ tutorial: e.target.checked })} /> 튜토리얼 힌트
        <button className="btn small" onClick={() => { resetHints(); set({ tutorial: true }); }}>처음부터 다시 보기</button>
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-syn" type="checkbox" checked={s.showSynergy !== false} onChange={e => set({ showSynergy: e.target.checked })} /> 파티 상성 요약 표시
      </label>
      <label className="row" style={{ fontSize: 13 }}>
        <input id="set-eff" type="checkbox" checked={s.showEffectiveness !== false} onChange={e => set({ showEffectiveness: e.target.checked })} /> 기술 상성 배율 표시 (×2, ×½ 등)
      </label>
    </div>
  );
}

export function Settings() {
  const back = useApp(s => (s.slot !== null && s.slots[s.slot] ? 'lobby' : 'title'));
  return (
    <div className="col" style={{ gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center', paddingBlock: 20 }}>
      <div className="spread"><h1>설정</h1><button className="btn" onClick={() => go(back)}>돌아가기</button></div>
      <div className="box"><SettingsPanel /></div>
    </div>
  );
}
