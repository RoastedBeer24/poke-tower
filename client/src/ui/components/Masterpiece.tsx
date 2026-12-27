// 걸작 제작 (rules game/masterpiece.ts): the private smithy's 「걸작」 tab. The piece in progress with its four stages (재료 ·
// 단조 · 숙성 · 마무리), the materials handed in / held / still needed, the time left, and every masterpiece to start.
// The forging itself is the smithy minigame (ForgeGame), opened by Forge.tsx through `onForge`.
import { useEffect, useState } from 'react';
import { updateSlot } from '../save';
import { toast } from '../store';
import { sfx } from '../audio';
import { Pic, ORE_PIC } from './orePic';
import { eul, ro } from '../../game/battle/josa';
import { ORES, type Ore } from '../../game/forge';
import {
  MASTERS, MASTER_IDS, FINISHES, FINISH_IDS, masterCur, masterBlock, startMaster, stillNeeded, handIn, abandonMaster, restLeft, settleRest,
  finishBlock, finishCost, finalGrade, finishMaster, madeOf, bestOf, gradeName, needText, hoursText, decorOfMaster, type MasterId, type FinishId,
} from '../../game/masterpiece';
import type { Meta } from '../../game/types';
import { askYes } from '../ask';

const BASE = import.meta.env.BASE_URL;
const STAGES = ['재료 바치기', '단조', '숙성', '마무리'];
const stars = (g: number) => '★'.repeat(g) + '☆'.repeat(3 - g);
const icon = (id: MasterId) => `${BASE}forge/goods/${MASTERS[id].icon}.png`;

export function MasterTab({ meta, onForge }: { meta: Meta; onForge: () => void }) {
  const [, tick] = useState(0);
  const cur = masterCur(meta);
  // the rest ends by itself while the tab is open (and when it opens)
  useEffect(() => {
    const t = setInterval(() => {
      tick(x => x + 1);
      const c = masterCur(meta);
      if (c?.stage === 2 && restLeft(c) <= 0) {
        let ok = false;
        updateSlot(s => { ok = settleRest(s.meta); });
        if (ok) { sfx('level'); toast(`${MASTERS[c.id].name}의 숙성이 끝났다! 이제 마무리만 남았다.`); }
      }
    }, 1000);
    return () => clearInterval(t);
  }, [meta]);
  const ore = meta.works?.forge?.ore ?? {};
  const give = async (o?: Ore) => {
    if (!cur) return;
    const left = stillNeeded(cur), list = (Object.entries(left) as [Ore, number][]).filter(([k]) => !o || k === o)
      .map(([k, n]) => [k, Math.min(n, ore[k] ?? 0)] as [Ore, number]).filter(([, n]) => n > 0);
    if (!list.length) return;
    if (!(await askYes(`${MASTERS[cur.id].name}에 ${list.map(([k, n]) => `${ORES[k].name} ${n}개`).join(', ')}를 바칠까요?\n바친 재료는 단조를 시작하기 전에 그만두면 돌려받아요.`))) return;
    let n = 0, ready = false;
    updateSlot(s => { n = handIn(s.meta, o); ready = masterCur(s.meta)?.stage === 1; });
    if (n) { sfx('buy'); toast(ready ? '재료가 다 모였다! 이제 단조를 시작할 수 있다.' : `재료 ${n}개를 바쳤다.`); }
  };
  const quit = async () => {
    if (!cur) return;
    const name = MASTERS[cur.id].name;
    if (!(await askYes(cur.stage === 0 ? `${eul(name)} 그만둘까요? 바친 재료는 돌려받아요.` : `${eul(name)} 그만둘까요?\n바친 재료와 지금까지의 작업은 돌아오지 않아요.`))) return;
    updateSlot(s => { abandonMaster(s.meta); });
    sfx('select');
  };
  const forge = async () => {
    if (!cur) return;
    if (!(await askYes(`${MASTERS[cur.id].name}의 단조를 시작할까요?\n단조는 한 번뿐이고, 끝난 점수가 걸작의 품질이 돼요. 도중에 창을 닫거나 새로고침하면 가장 낮은 품질로 정해져요.`))) return;
    onForge();
  };
  const finish = async (fin: FinishId) => {
    if (!cur) return;
    const d = FINISHES[fin], fg = finalGrade(meta, cur.q ?? 0, fin);
    if (!(await askYes(`「${d.name}」${ro(d.name).slice(d.name.length)} 마무리할까요?${finishCost(fin) ? `\n${finishCost(fin)}` : ''}\n완성 품질 ${fg.q}점 · ${gradeName(fg.g)}`))) return;
    let g = -1;
    updateSlot(s => { g = finishMaster(s.meta, fin); });
    if (g >= 0) { sfx('level'); toast(`걸작 ${MASTERS[cur.id].name} 완성! ${gradeName(g)} ${stars(g)} — 마이 하우스 가구로 들어갔다.`); }
  };

  return (
    <div className="col" style={{ gap: 12 }}>
      <span className="muted" style={{ fontSize: 12 }}>걸작은 며칠에 걸쳐 만드는 대작이에요. 귀한 재료를 모아 바치고, 한 번뿐인 단조를 마친 뒤, 불씨 속에서 숙성시켜 마무리하면 마이 하우스에 둘 수 있는 걸작 가구가 돼요. 한 번에 하나씩 만들어요.</span>
      {cur && (() => {
        const d = MASTERS[cur.id], left = stillNeeded(cur);
        return (
          <div className="col" style={{ gap: 8, padding: '8px 10px', border: '1px solid var(--line, #c9b38a)', borderRadius: 8 }}>
            <div className="row" style={{ gap: 10, alignItems: 'center' }}>
              <img src={icon(cur.id)} alt="" width={44} height={44} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />
              <div className="col grow" style={{ gap: 2 }}>
                <b>{d.name} 만드는 중</b>
                <div className="row" style={{ gap: 4, flexWrap: 'wrap', fontSize: 12 }}>
                  {STAGES.map((s, i) => <span key={s} className="chip" style={{ opacity: i === cur.stage ? 1 : i < cur.stage ? 0.55 : 0.35, fontWeight: i === cur.stage ? 700 : 400 }}>{i + 1}. {s}</span>)}
                </div>
              </div>
              <button className="btn small" onClick={quit}>그만두기</button>
            </div>
            {cur.stage === 0 && <>
              <div className="pc-grid2">{(Object.entries(d.needs) as [Ore, number][]).map(([o, n]) => {
                const given = cur.given[o] ?? 0, have = ore[o] ?? 0, need = left[o] ?? 0;
                return (
                  <div key={o} className="row" style={{ gap: 8, alignItems: 'center' }}>
                    <Pic k={ORE_PIC[o]} scale={1} />
                    <span className="grow">{ORES[o].name} <b>{given}</b> / {n} <span className="muted" style={{ fontSize: 11 }}>· 가진 것 {have}개</span></span>
                    {need > 0 ? <button className="btn small" disabled={have < 1} onClick={() => give(o)}>{have < 1 ? '없음' : `바치기 ${Math.min(need, have)}`}</button> : <span className="muted" style={{ fontSize: 12 }}>다 모음</span>}
                  </div>
                );
              })}</div>
              <button className="btn small primary" disabled={!(Object.entries(left) as [Ore, number][]).some(([o]) => (ore[o] ?? 0) > 0)} onClick={() => give()}>가진 만큼 모두 바치기</button>
            </>}
            {cur.stage === 1 && <div className="row" style={{ gap: 8, alignItems: 'center' }}>
              <span className="grow" style={{ fontSize: 13 }}>재료가 다 모였어요. 이제 모루에서 걸작을 두드릴 차례예요. 보통 물건보다 꺼낼 빛깔이 좁고 두드릴 곳이 많아요.</span>
              <button className="btn primary" onClick={forge}>단조 시작</button>
            </div>}
            {cur.stage === 2 && (() => {
              const ms = restLeft(cur), total = d.hours * 3600_000, p = Math.min(1, 1 - ms / total);
              return <div className="col" style={{ gap: 4 }}>
                <span style={{ fontSize: 13 }}>불씨 속에서 숙성하는 중이에요. 단조 품질 <b>{cur.q ?? 0}</b>점</span>
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <div className="grow" style={{ height: 10, borderRadius: 5, background: 'rgba(0,0,0,.15)', overflow: 'hidden' }}><div style={{ width: `${p * 100}%`, height: '100%', background: 'linear-gradient(90deg,#e0703a,#f0c05a)' }} /></div>
                  <span className="num muted" style={{ fontSize: 12 }}>{ms > 0 ? `${hoursText(ms)} 남음` : '다 됐어요'}</span>
                </div>
              </div>;
            })()}
            {cur.stage === 3 && <div className="col" style={{ gap: 6 }}>
              <span style={{ fontSize: 13 }}>숙성이 끝났어요. 마무리 방법을 골라요. 단조 품질 <b>{cur.q ?? 0}</b>점</span>
              <div className="pc-grid2">{FINISH_IDS.map(fin => {
                const f = FINISHES[fin], why = finishBlock(meta, fin), fg = finalGrade(meta, cur.q ?? 0, fin);
                return (
                  <div key={fin} className="row" style={{ gap: 8, alignItems: 'center' }}>
                    <div className="col grow" style={{ gap: 0 }}>
                      <b>{f.name}</b>
                      <span className="muted" style={{ fontSize: 11 }}>{f.desc}</span>
                      <span style={{ fontSize: 11 }}>{finishCost(fin) || '재료 없음'} → {fg.q}점 · {gradeName(fg.g)} {stars(fg.g)}</span>
                    </div>
                    <button className="btn small primary" disabled={!!why} title={why ?? ''} onClick={() => finish(fin)}>{why === 'TP가 모자라요.' ? 'TP 부족' : why ? '재료 부족' : '마무리'}</button>
                  </div>
                );
              })}</div>
            </div>}
          </div>
        );
      })()}
      <div className="pc-grid2">{MASTER_IDS.map(id => {
        const d = MASTERS[id], why = masterBlock(meta, id), made = madeOf(meta, id), best = bestOf(meta, id);
        return (
          <div key={id} className="row" style={{ gap: 8, alignItems: 'center', opacity: why && !cur ? 0.6 : 1 }}>
            <img src={made ? `${BASE}town/chars/${decorOfMaster(id)}.png` : icon(id)} alt="" width={40} height={40} style={{ imageRendering: 'pixelated', objectFit: 'contain', flex: 'none' }} />
            <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
              <span><b>{d.name}</b> <span className="muted" style={{ fontSize: 11 }}>{made ? `만든 것 ${made}개 · 최고 ${gradeName(best)}` : '아직 만들지 않음'}</span></span>
              <span className="muted" style={{ fontSize: 11 }}>{d.desc}</span>
              <span style={{ fontSize: 11 }}>재료: {needText(d.needs)} · 숙성 {d.hours}시간</span>
            </div>
            <button className="btn small primary" disabled={!!why} title={why ?? ''} onClick={async () => {
              if (!(await askYes(`${eul(d.name)} 만들기 시작할까요?\n재료는 모이는 대로 바치면 돼요. (시작하는 데는 아무것도 들지 않아요)`))) return;
              let ok = false;
              updateSlot(s => { ok = startMaster(s.meta, id); });
              if (ok) { sfx('confirm'); toast(`${eul(d.name)} 만들기 시작했다. 재료를 모아 바치자.`); }
            }}>{cur ? (cur.id === id ? '만드는 중' : '하나씩 만들어요') : why ? (why.length < 14 ? why : '아직') : '시작하기'}</button>
          </div>
        );
      })}</div>
      <span className="muted" style={{ fontSize: 11 }}>재료의 주괴는 「제련로」나 「주괴」 대장일로, 화산석 · 월장석은 지하 발굴장 깊은 방의 광맥에서, 보석 원석은 발굴 벽과 깊은 균열에서 얻어요. 완성한 걸작은 마이 하우스 「꾸미기」의 가구로 들어가요.</span>
    </div>
  );
}
