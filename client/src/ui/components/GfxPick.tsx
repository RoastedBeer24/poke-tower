import { useState } from 'react';
import { mon3dOn, setMon3d } from '../scene/mon3d';
import { fightLevel, GFX_KO, gfxAuto, gfxSet, setGfx, type GfxSet } from '../gfx';

/** 그래픽: how finely this device draws the maps and the fights (ui/gfx.ts; kept on the device, not in the save). `fight` = in a fight's pause window: what 자동 has come to there, no long words. */
export function GfxPick({ fight }: { fight?: boolean }) {
  const [v, setV] = useState<GfxSet>(gfxSet()), [mon, setMon] = useState(mon3dOn()), a = fight ? fightLevel() : gfxAuto();
  return (<>
    <label className="field">그래픽{fight ? '' : ' (이 기기에만 적용)'}
      <select id="set-gfx" value={String(v)} onChange={e => { const n = e.target.value === 'auto' ? 'auto' : (+e.target.value as GfxSet); setGfx(n); setV(n); }}>
        <option value="auto">자동 (기기에 맞춤{v === 'auto' ? `, 지금: ${GFX_KO[a] ?? '평면'}` : ''})</option>
        <option value="3">최고 (좋은 그래픽 카드)</option>
        <option value="2">높음 (물에 비친 풍경, 햇살)</option>
        <option value="1">보통 (요즘 휴대폰, 오래된 PC)</option>
        <option value="0">낮음 (불꽃과 빛을 줄임)</option>
        <option value="-1">평면 (맵의 빛과 입체 없음)</option>
      </select>
      {!fight && <span className="muted" style={{ fontSize: 12 }}>맵, 레이드, 전설 보스전, 시공의 미궁, 타워 디펜스, 오토배틀에 함께 적용돼요. 자동은 화면이 느리면 스스로 한 단계씩 낮추고, 맵과 전투를 따로 맞춰요. 배터리와 발열이 걱정되면 낮음을 골라 주세요.</span>}
    </label>
    <label className="row" style={{ gap: 6, alignItems: 'center' }}><input id="set-mon3d" type="checkbox" checked={mon} onChange={e => { setMon3d(e.target.checked); setMon(e.target.checked); }} /> 포켓몬을 입체로 표시{fight ? '' : ' (맵, 레이드, 전설 보스전 · 이 기기에만 적용)'}</label>
  </>);
}
