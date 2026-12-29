// 관리 모드 「품종」: seeds out of 프리즘별 crops, and the varieties made so far with their small effects.
import { useState } from 'react';
import { CROPS, type CropId } from '../../game/home';
import { lvOf } from '../../game/farm/build';
import { PRISM_SEEDS, TRAITS, TRAIT_IDS, VARS_MAX, dropVar, startPrism, startSeeds } from '../../game/farm/breed';
import { BREED_MS, SEED_MS } from '../../game/farm/engine';
import { countKey, lotGood, lotGrade, lotKey } from '../../game/farm/goods';
import type { Variety } from '../../game/farm/types';
import { askLine, askYes } from '../ask';
import { eul, iga } from '../../game/battle/josa';
import { Bar, Head, SeedPic, GoodPic, act, isCrop, useFarmNow } from './kit';

export function BreedPage() {
  const { f } = useFarmNow(), ready = lvOf(f, 'compost') >= 2, b = f.breed, [crop, setCrop] = useState<CropId | 'all'>('all');
  const prism = Object.keys(f.farm.lots).filter(k => lotGrade(k) === 3 && isCrop(lotGood(k))).map(k => lotGood(k) as CropId), kinds = [...new Set(f.vars.map(v => v.c))];
  const list = f.vars.filter(v => crop === 'all' || v.c === crop).sort((x, y) => y.gen - x.gen || y.at - x.at);
  return (
    <div className="fm-two">
      <div className="col" style={{ gap: 12 }}>
        <div className="fm-card">
          <Head t="프리즘별 작물" sub="아주 드물게 나오는 최고 등급이에요. 씨앗으로 만들면 작은 효과를 하나 가진 새 품종이 돼요." />
          {!ready && <p className="fm-warn">퇴비장을 2단계로 올리면 품종 씨앗을 받을 수 있어요.</p>}
          {b && <div className="fm-cask"><GoodPic g={b.c} /><span className="grow"><b>{b.k === 'prism' ? '새 품종을 만드는 중' : '품종 씨앗을 받는 중'}</b><Bar v={1 - b.left / (b.k === 'prism' ? BREED_MS : SEED_MS)} tone="good" /><small>조합을 잘하는 일꾼이 퇴비장에서 일하면 빨라져요.</small></span></div>}
          {prism.map(c => { const from = f.vars.filter(v => v.c === c && (f.done[`pv:${v.id}`] ?? 0) > 0); return <div key={c} className="fm-cask"><GoodPic g={c} /><span className="grow"><b>프리즘별 {CROPS[c].name}</b><small>{countKey(f.farm, lotKey(c, 3))}개 있어요</small></span><span className="col" style={{ gap: 4 }}><button className="btn small" disabled={!ready || !!b} onClick={() => act(m => startPrism(m.farm!, c), '새 품종을 만들기 시작했어요.', 'confirm')}>1세대 품종 만들기</button>{from.map(v => <button key={v.id} className="btn small primary" disabled={!ready || !!b} onClick={() => act(m => startPrism(m.farm!, c, v.id), `「${v.name}」을 이어받은 품종을 만들기 시작했어요.`, 'confirm')}>「{v.name}」 이어받기</button>)}</span></div>; })}
          {!prism.length && <p className="muted">창고에 프리즘별 작물이 없어요. 좋은 흙, 고급 비료, 손재주가 좋은 일꾼이 있으면 잘 나와요.</p>}
        </div>
        <div className="fm-card"><Head t="효과의 종류" sub={`씨앗은 한 번에 ${PRISM_SEEDS}개. 세대를 거듭하면 효과가 조금씩 쌓여요.`} /><div className="fm-traits">{TRAIT_IDS.map(t => <span key={t}><b>{TRAITS[t].ko}</b><small>한 세대 +{TRAITS[t].lo}~{TRAITS[t].hi}%, 최대 {TRAITS[t].max}%</small><i>{TRAITS[t].what}</i></span>)}</div></div>
      </div>
      <div className="fm-card">
        <Head t={`내 품종 ${f.vars.length} / ${VARS_MAX}`} />
        {kinds.length > 1 && <span className="fm-grades"><button type="button" className={crop === 'all' ? 'on' : ''} onClick={() => setCrop('all')}>전체</button>{kinds.map(c => <button key={c} type="button" className={crop === c ? 'on' : ''} onClick={() => setCrop(c)}>{CROPS[c].name}</button>)}</span>}
        {list.map(v => <One key={v.id} v={v} ready={ready && !b} />)}
        {!list.length && <p className="muted">아직 만든 품종이 없어요.</p>}
      </div>
    </div>
  );
}
function One({ v, ready }: { v: Variety; ready: boolean }) {
  const { f } = useFarmNow(), have = countKey(f.farm, v.c);
  return (
    <div className="fm-var">
      <SeedPic f={f} s={`v:${v.id}`} size={32} />
      <span className="grow"><b>{v.name} <small>{v.gen}세대 · 씨앗 {f.seeds[`v:${v.id}`] ?? 0}개</small></b>{TRAIT_IDS.filter(t => v.fx[t]).map(t => <span key={t} className="fm-tr" title={TRAITS[t].what}>{TRAITS[t].ko}<Bar v={v.fx[t]! / TRAITS[t].max} tone="prism" /><em className="num">+{v.fx[t]!.toFixed(1)}%</em></span>)}</span>
      <span className="col" style={{ gap: 4 }}>
        <button className="btn small" disabled={!ready || have < 3} title={`${CROPS[v.c].name} 3개로 씨앗 2개를 받아요`} onClick={() => act(m => startSeeds(m.farm!, v.id), '씨앗을 받기 시작했어요.', 'confirm')}>씨앗 받기</button>
        <button className="btn small" onClick={async () => { const n = await askLine('품종의 이름을 지어 주세요.', v.name, 14); if (n?.trim()) act(m => { const x = m.farm!.vars.find(y => y.id === v.id); if (x) { x.name = n.trim().slice(0, 14); m.farm!.act = Math.max(m.farm!.act ?? 0, m.farm!.t); } }); }}>이름</button>
        <button className="btn small" onClick={async () => { if (await askYes(`「${v.name}」 품종을 지울까요? 남은 씨앗도 사라져요.`)) act(m => dropVar(m.farm!, v.id), `「${v.name}」 ${eul('품종')} 지웠어요.`); }}>지우기</button>
      </span>
    </div>
  );
}
export { iga };
