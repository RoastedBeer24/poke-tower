import { Kbd } from '../components/Kbd';
import { useState } from 'react';
import { go, useApp } from '../store';
import { REGIONS, REGION_IDS } from '../../game/regions';
import { shinyCharm } from '../../game/charm';
import { ASCENSIONS, MAX_ASCENSION, ascensionBp, SHINY_AFTER_A20 } from '../../game/meta';
import { DEFAULT_OPTIONS } from '../../game/run';
import type { RunOptions, Gimmick } from '../../game/types';
import { setPendingOptions } from './Starter';

import { setup } from '../handoff';
export { setSetupAug } from '../handoff';

const GIMMICK_KO: Record<Gimmick, string> = { mega: '메가진화', z: 'Z기술', dmax: '다이맥스', tera: '테라스탈' };

export function Setup() {
  const [o, setO] = useState<RunOptions>(structuredClone(DEFAULT_OPTIONS));
  const set = (p: Partial<RunOptions>) => setO({ ...o, ...p });
  const meta = useApp(s => (s.slot !== null ? s.slots[s.slot]?.meta : null));
  // Clearing level n unlocks n + 1.
  const unlocked = Math.min(MAX_ASCENSION, (meta?.ascensionCleared ?? -1) + 1);
  const a20 = (meta?.ascensionCleared ?? -1) >= MAX_ASCENSION;
  return (
    <div className="col" style={{ gap: 14, maxWidth: 640, width: '100%', alignSelf: 'center', paddingBlock: 12 }}>
      <div className="spread"><h1>{setup.aug ? '증강 등반 설정' : '시작 전 설정'}</h1><button className="btn" onClick={() => go('lobby')}><Kbd k="Esc" />돌아가기</button></div>
      <div className="box col" style={{ gap: 14 }}>
        <label className="field">난이도 (승천)
          <select id="opt-asc" value={o.ascension} onChange={e => set({ ascension: +e.target.value })}>
            {ASCENSIONS.filter(a => a.level <= unlocked).map(a => <option key={a.level} value={a.level}>{a.level ? `승천 ${a.level}` : '기본'} · {a.desc}</option>)}
          </select>
          <span className="muted" style={{ fontSize: 11 }}>
            {unlocked < MAX_ASCENSION ? `승천 ${unlocked}까지 열려 있어요. 가장 높은 단계를 정복하면 다음 단계가 열려요.` : '모든 승천 단계가 열려 있어요.'} TP ×{ascensionBp(o.ascension).toFixed(1)}
          </span>
        </label>
        {o.ascension > 0 && (
          <div className="col" style={{ gap: 2, fontSize: 12 }}>
            <b>적용되는 규칙</b>
            {ASCENSIONS.slice(1, o.ascension + 1).map(a => <span key={a.level}>{a.level}. {a.desc}</span>)}
          </div>
        )}
        <label className="field">지방
          <select id="opt-region" value={o.region} onChange={e => set({ region: e.target.value as RunOptions['region'] })}>
            <option value="random">무작위</option>
            {REGION_IDS.map(r => <option key={r} value={r}>{REGIONS[r].name}</option>)}
          </select>
        </label>
        <div className="col" style={{ gap: 6 }}>
          <span style={{ fontSize: 13 }}>세대별 기믹</span>
          <div className="row">
            {(Object.keys(GIMMICK_KO) as Gimmick[]).map(g => (
              <label key={g} className="chip" style={{ cursor: 'pointer', background: o.gimmicks[g] ? '#3a2a12' : undefined, color: o.gimmicks[g] ? 'var(--gold)' : undefined }}>
                <input id={`opt-g-${g}`} type="checkbox" checked={o.gimmicks[g]} onChange={e => set({ gimmicks: { ...o.gimmicks, [g]: e.target.checked } })} />
                {GIMMICK_KO[g]}
              </label>
            ))}
          </div>
        </div>
        <label className="field">기절 규칙
          <select id="opt-faint" value={o.faint} onChange={e => set({ faint: e.target.value as RunOptions['faint'] })}>
            <option value="revive">회복 가능 (기력의조각, 포켓몬센터)</option>
            <option value="permadeath">영구 사망 (기절하면 사라짐)</option>
          </select>
        </label>
        <label className="field">경험치
          <select id="opt-exp" value={o.exp} onChange={e => set({ exp: e.target.value as RunOptions['exp'] })}>
            <option value="all">파티 전체 분배</option>
            <option value="participants">전투에 참여한 포켓몬만</option>
          </select>
        </label>
        <button className="btn primary" onClick={() => { setPendingOptions({ ...o, shinyRate: (a20 ? SHINY_AFTER_A20 : 0.01) * shinyCharm({ caught: meta?.caught ?? [] }), augments: setup.aug || undefined }); go('starter'); }}>스타팅 포켓몬 고르기</button>
      </div>
    </div>
  );
}
