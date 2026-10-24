import { useState } from 'react';
import { go } from '../store';
import { REGIONS, REGION_IDS } from '../../game/regions';
import { ASCENSIONS } from '../../game/meta';
import { DEFAULT_OPTIONS } from '../../game/run';
import type { RunOptions, Gimmick } from '../../game/types';
import { setPendingOptions } from './Starter';

const GIMMICK_KO: Record<Gimmick, string> = { mega: '메가진화', z: 'Z기술', dmax: '다이맥스', tera: '테라스탈' };

export function Setup() {
  const [o, setO] = useState<RunOptions>(structuredClone(DEFAULT_OPTIONS));
  const set = (p: Partial<RunOptions>) => setO({ ...o, ...p });
  return (
    <div className="col" style={{ gap: 14, maxWidth: 640, width: '100%', alignSelf: 'center', paddingBlock: 12 }}>
      <div className="spread"><h1>시작 전 설정</h1><button className="btn" onClick={() => go('lobby')}>돌아가기</button></div>
      <div className="box col" style={{ gap: 14 }}>
        <label className="field">난이도 (승천)
          <select id="opt-asc" value={o.ascension} onChange={e => set({ ascension: +e.target.value })}>
            {ASCENSIONS.map(a => <option key={a.level} value={a.level}>승천 {a.level} · {a.desc}</option>)}
          </select>
        </label>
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
        <button className="btn primary" onClick={() => { setPendingOptions(o); go('starter'); }}>스타팅 포켓몬 고르기</button>
      </div>
    </div>
  );
}
