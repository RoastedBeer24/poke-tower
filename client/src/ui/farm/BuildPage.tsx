// 관리 모드 「건물 · 기술」: building and enlarging, putting the buildings where one likes, opening zones; the farm's skill tree.
import { useState } from 'react';
import { BUILDS, BUILD_IDS, ZONES, lvOf } from '../../game/farm/build';
import { build, buildBlock, buildCost, farmRanks, levelOf, openZone } from '../../game/farm/farm';
import type { BuildId } from '../../game/farm/types';
import { SMITHIES, costText } from '../../game/forge';
import { tpText } from '../../game/tp';
import { eul } from '../../game/battle/josa';
import { SkillTree } from '../components/SkillWindow';
import { JOBS } from '../../game/farm/work';
import { Head, act, buy, useFarmNow } from './kit';
import { FarmPlacer, type Placing } from './FarmPlacer';

export function BuildPage() {
  const { meta, f } = useFarmNow(), sk = farmRanks(meta), lv = levelOf(f), [put, setPut] = useState<Placing | null>(null), [tab, setTab] = useState<'build' | 'skill'>('build'), z = ZONES[f.zones];
  const go = async (b: BuildId) => {
    const now = lvOf(f, b), d = BUILDS[b];
    if (!now) { setPut({ b, fresh: true }); return; }
    if (b === 'smithy') { const s = SMITHIES[now]!; await buy(`대장간을 「${s.name}」으로 늘릴까요? (${costText(0, s.ores)}도 들어요)`, s.price, m => build(m, b), `${eul(d.name)} 늘렸어요!`); return; }
    const c = buildCost(b, now, sk)!; await buy(`${eul(d.name)} ${now + 1}단계로 늘릴까요? (나무 ${c.wood}, 돌 ${c.stone}도 들어요)`, c.tp, m => build(m, b), `${eul(d.name)} 늘렸어요!`);
  };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="fm-tools"><span className="fm-pick"><button type="button" className={tab === 'build' ? 'on' : ''} onClick={() => setTab('build')}>건물과 구역</button><button type="button" className={tab === 'skill' ? 'on' : ''} onClick={() => setTab('skill')}>농사 기술</button></span><span className="fm-res num">🪵 나무 {f.wood} · 🪨 돌 {f.stone}</span></div>
      {tab === 'skill' ? <div className="fm-card"><SkillTree prof="farm" /></div> : <>
        <div className="fm-card fm-zopen"><Head t={`농사 구역 ${f.zones} / ${ZONES.length}`} sub={z ? `${f.zones + 1}구역은 농사 레벨 ${z.level}부터 ${tpText(z.price)}에 열 수 있어요.` : '모든 구역을 열었어요.'}>{z && <button className="btn small primary" disabled={lv < z.level} onClick={() => void buy(`${f.zones + 1}구역을 열까요?`, z.price, openZone, `${f.zones + 1}구역을 열었어요!`)}>{lv < z.level ? `레벨 ${z.level} 필요` : '열기'}</button>}</Head></div>
        <div className="fm-builds">
          {BUILD_IDS.map(b => { const d = BUILDS[b], n = lvOf(f, b), smith = b === 'smithy', s = smith ? undefined : buildCost(b, n, sk), sm = smith ? SMITHIES[n] : undefined, why = buildBlock(meta, b), max = smith ? SMITHIES.length : d.steps.length, more = smith ? !!sm : !!s; return (
            <div key={b} className={'fm-card fm-build' + (n ? '' : ' none')}>
              <Head t={<>{d.name} <small>{n ? `${n}단계` : '아직 없음'}{max > 1 ? ` / ${max}` : ''}</small></>} sub={d.desc} />
              {!!d.jobs.length && <small className="muted">여기서 하는 일: {d.jobs.map(j => JOBS[j].ko).join(', ')}</small>}
              {!smith && n > 0 && <small>지금: {d.steps[n - 1]!.what}</small>}
              {more ? <div className="fm-next-step"><span><b>{smith ? sm!.name : s!.what}</b><small className="num">{smith ? `${sm!.price ? `${tpText(sm!.price)} · ` : ''}${costText(0, sm!.ores)}` : `농사 레벨 ${s!.level} · ${tpText(s!.tp)} · 나무 ${s!.wood} · 돌 ${s!.stone}`}</small>{why && <small className="fm-why">{why}</small>}</span><button className="btn small primary" disabled={!!why} onClick={() => void go(b)}>{n ? '늘리기' : '짓기'}</button></div> : <small className="muted">다 지었어요.</small>}
              {n > 0 && <button className="btn small" onClick={() => setPut({ b, fresh: false })}>옮기기</button>}
            </div>); })}
        </div></>}
      {put && <FarmPlacer p={put} onClose={() => setPut(null)} onDone={at => { const x = put; setPut(null); act(m => (x.fresh ? build(m, x.b, at) : void Object.assign(m.farm!.build[x.b]!, { x: at[0], y: at[1] })), x.fresh ? `${eul(BUILDS[x.b].name)} 지었어요!` : `${eul(BUILDS[x.b].name)} 옮겼어요.`, x.fresh ? 'buy' : 'confirm'); }} />}
    </div>
  );
}
