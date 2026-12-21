// 타워 대장간 (talk to 투발 장인): forge goods in the minigame (ForgeGame.tsx: fire, anvil, trough, grindstone), buy ores, sell, and fill
// the townsfolk's daily orders. Pictures are cut from the fan-made smithy sheet (public/region/forge_tiles.png).
import { useEffect, useState } from 'react';
import { useApp, toast, getState } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { eul } from '../../game/battle/josa';
import { tpText, tpOf } from '../../game/tp';
import {
  RECIPES, ORES, GRADES, LEVEL_NAME, levelOf, nextLevelAt, canMake, finishCraft, finishRepair, startCraft, settleForge, repairRecipe, sell, ordersToday, deliver, buyOre, recipe, salePrice,
  sellsLeft, sellsPerDay, heldCount, oreCost, orderPay, smithSkills, TOOLS, TOOL_IDS, toolTier, toolRecipe, toolBlock, startTool,
  FACILITIES, FAC_IDS, facBlock, buyFac, bigNow, bigDeliver, type ToolId,
  type Ore, type Recipe, type ForgeState, type Order,
} from '../../game/forge';
import type { Meta } from '../../game/types';
import { SPHERES, melt, type Sphere } from '../../game/dig';
import { Pic, ORE_PIC } from './orePic';
import { ForgeGame, productSrc } from './ForgeGame';
import { SkillTree } from './SkillWindow';
import { levelUpText, pointsIn, type Ranks } from '../../game/skills';

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
const stars = (g: number) => '★'.repeat(g) + '☆'.repeat(3 - g);
const needsText = (r: Recipe) => Object.entries(r.needs).map(([o, n]) => `${ORES[o as Ore].name} ${n}`).join(' · ');

export function Forge({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [tab, setTab] = useState<'make' | 'tool' | 'fac' | 'ore' | 'sell' | 'order' | 'melt' | 'skill'>('make');
  const [kind, setKind] = useState<'goods' | 'held' | 'decor'>('goods');
  const [crafting, setCrafting] = useState<Recipe | null>(null);
  const [repair, setRepair] = useState<{ i: number; o: ReturnType<typeof ordersToday>['list'][number] } | null>(null); // the job as taken (a repair over midnight keeps it)
  const f: ForgeState = meta.works?.forge ?? { ore: {}, xp: 0, goods: [] };
  const lv = levelOf(f.xp), next = nextLevelAt(f.xp), sk = smithSkills(meta);
  // A piece a reload left on the anvil is finished at the lowest quality (no re-rolling a grade by reloading).
  useEffect(() => {
    let msg: string | null = null;
    updateSlot(s => { msg = settleForge(s.meta); });
    if (msg) toast(msg);
  }, []);
  const startRepair = (i: number) => { let o = null as ReturnType<typeof ordersToday>['list'][number] | null; updateSlot(s => { o = ordersToday(s.meta).list[i]; startCraft(s.meta, recipe(o.recipe), i); }); if (o) setRepair({ i, o }); };
  const startPiece = (r: Recipe) => { updateSlot(s => startCraft(s.meta, r)); setCrafting(r); };
  const upgradeTool = (t: ToolId) => {
    const tier = toolTier(meta, t) + 1, d = TOOLS[t].tiers[tier - 1]!;
    if (!confirm(`${tpText(d.tp)}와 재료(${needsText(toolRecipe(t, tier)!)})로 ${eul(d.name)} 만들까요?\n수수료는 지금 내고, 대장일을 마치면 완성돼요.`)) return;
    let r: Recipe | null = null;
    updateSlot(s => { r = startTool(s.meta, t); });
    if (r) { sfx('confirm'); setCrafting(r); }
  };
  if (repair !== null) {
    const { o } = repair;
    return <ForgeGame r={repairRecipe(recipe(o.recipe))} repair onExit={() => setRepair(null)} onDone={q => {
      let res = { pay: 0, ok: false };
      updateSlot(s => { res = finishRepair(s.meta, repair.i, q); });
      sfx(res.ok ? 'buy' : 'weak');
      toast(res.ok ? `${o.client}: "새것 같네요!" 사례로 ${tpText(res.pay)}를 받았다.` : `${o.client}: "음… 이 정도면 쓰긴 하겠네요." ${tpText(res.pay)}를 받았다.`);
    }} />;
  }
  if (crafting) return <ForgeGame r={crafting} onExit={() => setCrafting(null)} onDone={q => {
    let res = { g: 0, levelUp: false, savedCoal: false, n: 1 };
    updateSlot(s => { res = finishCraft(s.meta, crafting, q); });
    sfx(res.g === 3 ? 'level' : 'confirm');
    toast(crafting.tool ? `${eul(crafting.name)} 완성했다! 이제부터 쓸 수 있다. (${GRADES[res.g]})`
      : crafting.decor ? `${crafting.name} 완성! 마이 하우스 가구로 들어갔다. (${GRADES[res.g]})`
      : crafting.key ? `${eul(crafting.name)} 완성했다! (${GRADES[res.g]})`
      : crafting.held ? `${crafting.name} ${res.n}개 완성! ${GRADES[res.g]} ${stars(res.g)} (가방의 지닌 물건으로 들어갔다)`
      : `${crafting.name} 완성! ${GRADES[res.g]} ${stars(res.g)}`);
    if (res.savedCoal) toast('알뜰한 불 덕분에 석탄을 아꼈다.');
    if (res.levelUp) { const s = getState(); toast(levelUpText('smith', levelOf(s.slots[s.slot!]!.meta.works?.forge?.xp ?? 0) + 1)); }
  }} />;
  const has = (flag: string) => (meta.works?.flags ?? []).includes(flag);
  return (
    <Modal title="타워 대장간" onClose={onClose} help="forge">
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <b>{LEVEL_NAME[lv].endsWith('대장장이') ? LEVEL_NAME[lv] : `${LEVEL_NAME[lv]} 대장장이`}</b>
          <span className="muted" style={{ fontSize: 12 }}>Lv.{lv + 1} · 경험 {f.xp}{next !== undefined ? ` / 다음 레벨 ${next}` : ''} · 보유 {tpText(tpOf(meta))}</span>
          {pointsIn(meta, 'smith') > 0 && <button className="chip" style={{ cursor: 'pointer' }} onClick={() => setTab('skill')}>기술 포인트 {pointsIn(meta, 'smith')}</button>}
        </div>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          {(Object.keys(ORES) as Ore[]).map(o => <span key={o} className="row" style={{ gap: 4 }}><Pic k={ORE_PIC[o]} scale={1} />{ORES[o].name} <b>{f.ore[o] ?? 0}</b></span>)}
        </div>
        <div className="tabs">
          {([['make', '대장일'], ['tool', '도구 강화'], ['order', '의뢰 게시판'], ['sell', `물건 팔기 (${f.goods.length})`], ['ore', '재료 사기'], ['melt', '구슬 녹이기'], ['fac', '대장간 시설'], ['skill', '기술']] as const).map(([k, l]) => (
            <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        {tab === 'make' && <div className="row" style={{ gap: 6 }}>
          {([['goods', '물건'], ['held', '지닌 물건'], ['decor', '가구']] as const).map(([k, l]) => <button key={k} className={'chip' + (kind === k ? ' on' : '')} style={{ cursor: 'pointer', fontWeight: kind === k ? 700 : 400 }} onClick={() => setKind(k)}>{l}</button>)}
        </div>}
        {tab === 'make' && RECIPES.filter(r => (kind === 'held' ? !!r.held : kind === 'decor' ? !!r.decor : !r.held && !r.decor)).map(r => {
          const locked = r.level > lv, made = r.key && has(r.id), ok = canMake(f, r);
          return (
            <div key={r.id} className="row" style={{ gap: 8, opacity: locked ? 0.5 : 1, alignItems: 'center' }}>
              <img src={productSrc(r)} alt="" width={36} height={36} style={{ imageRendering: 'pixelated', objectFit: 'contain', flex: 'none' }} />
              <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                <span><b>{r.name}</b> <span className="muted" style={{ fontSize: 12 }}>{r.key ? '도구' : r.held ? `지닌 물건 ${heldCount(sk, 0)}~${heldCount(sk, 3)}개` : r.decor ? `마이 하우스 가구 · 가진 것 ${meta.home?.decor[r.decor] ?? 0}개` : `${tpText(salePrice(r, 0, sk))}~`}</span></span>
                <span className="muted" style={{ fontSize: 11 }}>{r.desc}</span>
                <span style={{ fontSize: 11 }}>재료: {needsText(r)}</span>
              </div>
              <button className="btn small primary" disabled={locked || made || !ok} onClick={() => { sfx('confirm'); startPiece(r); }}>
                {locked ? `Lv.${r.level + 1}부터` : made ? '이미 만듦' : ok ? '만들기' : '재료 부족'}
              </button>
            </div>
          );
        })}
        {tab === 'ore' && (Object.keys(ORES) as Ore[]).filter(o => ORES[o].price).map(o => (
          <div key={o} className="row" style={{ gap: 8 }}>
            <Pic k={ORE_PIC[o]} scale={1} />
            <span className="grow">{ORES[o].name} <span className="muted" style={{ fontSize: 12 }}>{tpText(oreCost(sk, o))}</span></span>
            {[1, 5].map(n => (
              <button key={n} className="btn small" disabled={tpOf(meta) < oreCost(sk, o) * n} onClick={() => {
                if (oreCost(sk, o) * n >= 1000 && !confirm(`${tpText(oreCost(sk, o) * n)}를 내고 ${ORES[o].name} ${n}개를 살까요?`)) return;
                let ok = false;
                updateSlot(s => { ok = buyOre(s.meta, o, n); });
                if (ok) { sfx('buy'); toast(`${ORES[o].name} ${n}개를 샀다.`); }
              }}>×{n} {tpText(oreCost(sk, o) * n)}</button>
            ))}
          </div>
        ))}
        {tab === 'ore' && <span className="muted" style={{ fontSize: 11 }}>금광석은 팔지 않아요. 곡괭이로 광맥을 캐다 보면 드물게 나와요. 캔 광맥은 10분 뒤(깊은 방은 1시간 뒤) 다시 생겨요.</span>}
        {tab === 'sell' && <span className="muted" style={{ fontSize: 12 }}>가게가 오늘 더 사 줄 수 있는 물건: <b>{Math.max(0, sellsLeft(f, sk))}</b>개 (하루 {sellsPerDay(sk, f.fac)}개). 남은 물건은 주문에 건네도 돼요.</span>}
        {tab === 'sell' && (f.goods.length ? f.goods.map((g, i) => (
          <div key={i} className="row" style={{ gap: 8 }}>
            <span className="grow">{recipe(g.id).name} <span style={{ color: 'var(--gold, #c8901c)' }}>{stars(g.g)}</span> <span className="muted" style={{ fontSize: 12 }}>{GRADES[g.g]}</span></span>
            <button className="btn small" disabled={sellsLeft(f, sk) <= 0} onClick={() => {
              let p = 0;
              updateSlot(s => { p = sell(s.meta, i); });
              if (p) { sfx('buy'); toast(`${eul(recipe(g.id).name)} ${tpText(p)}에 팔았다.`); }
            }}>{tpText(salePrice(recipe(g.id), g.g, sk))}에 팔기</button>
          </div>
        )) : <span className="muted">팔 물건이 없다. 대장일로 만들어 보자.</span>)}
        {tab === 'order' && <Commission meta={meta} />}
        {tab === 'order' && <Orders meta={meta} onRepair={startRepair} />}
        {tab === 'tool' && TOOL_IDS.map(t => {
          const tier = toolTier(meta, t), d = TOOLS[t], nx = d.tiers[tier], block = toolBlock(meta, t), r = toolRecipe(t, tier + 1);
          return (
            <div key={t} className="row" style={{ gap: 8, alignItems: 'center' }}>
              <img src={productSrc(r ?? toolRecipe(t, d.tiers.length)!)} alt="" width={36} height={36} style={{ imageRendering: 'pixelated', objectFit: 'contain', flex: 'none' }} />
              <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                <span><b>{tier ? d.tiers[tier - 1]!.name : d.base}</b> <span className="muted" style={{ fontSize: 12 }}>{tier + 1}/{d.tiers.length + 1}단계</span></span>
                {nx ? <>
                  <span className="muted" style={{ fontSize: 11 }}>→ {nx.name}: {nx.what}</span>
                  <span style={{ fontSize: 11 }}>재료: {needsText(r!)} · 수수료 {tpText(nx.tp)}</span>
                </> : <span className="muted" style={{ fontSize: 11 }}>가장 좋은 것이에요.</span>}
              </div>
              {nx && <button className="btn small primary" disabled={!!block} title={block ?? ''} onClick={() => upgradeTool(t)}>{block && block.length < 14 ? block : block ? '아직' : '강화하기'}</button>}
            </div>
          );
        })}
        {tab === 'tool' && <span className="muted" style={{ fontSize: 11 }}>도구를 강화하면 대장일 한 판으로 만들어 줘요. 품질과 상관없이 완성돼요. (괭이·낚싯대 부품은 곧 추가돼요)</span>}
        {tab === 'fac' && FAC_IDS.map(id => {
          const d = FACILITIES[id], at = meta.works?.forge?.fac?.[id] ?? 0, block = facBlock(meta, id), price = d.prices[at];
          return (
            <div key={id} className="row" style={{ gap: 8, alignItems: 'center' }}>
              <div className="col grow" style={{ gap: 0 }}>
                <span><b>{d.name}</b> <span className="muted" style={{ fontSize: 12 }}>{at}/{d.prices.length}단계</span></span>
                <span className="muted" style={{ fontSize: 11 }}>{d.desc}</span>
              </div>
              {price !== undefined
                ? <button className="btn small primary" disabled={!!block} onClick={() => {
                  if (!confirm(`${tpText(price)}를 내고 ${d.name} ${at + 1}단계로 고칠까요?`)) return;
                  let ok = false;
                  updateSlot(s => { ok = buyFac(s.meta, id); });
                  if (ok) { sfx('buy'); toast(`${d.name}${at ? ` ${at + 1}단계` : ''}! 대장간이 좋아졌다.`); }
                }}>{block && block !== 'TP가 모자라요.' ? block : tpText(price)}</button>
                : <span className="muted">완료</span>}
            </div>
          );
        })}
        {tab === 'skill' && <><SkillTree prof="smith" /><span className="muted" style={{ fontSize: 11 }}>채광·낚시·농사 기술은 X 메뉴 「직업 기술」에서 볼 수 있어요.</span></>}
        {tab === 'melt' && (
          <>
            <span className="muted" style={{ fontSize: 12 }}>지하대동굴에서 캔 구슬을 용광로에 녹이면 광석이 된다. 빨강 → 구리, 파랑 → 철, 초록 → 석탄 2, 펄 → 은, 프리즘 → 금.</span>
            {(Object.keys(SPHERES) as Sphere[]).map(c => {
              const have = meta.works?.dig?.spheres?.[c] ?? 0;
              return (
                <div key={c} className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <Pic k={`dig:small_${c}_sphere`} scale={1} />
                  <span className="grow">{SPHERES[c].name} <b>{have}</b> <span className="muted" style={{ fontSize: 12 }}>→ {ORES[SPHERES[c].ore].name} {SPHERES[c].per}개씩</span></span>
                  {[1, 5].map(n => (
                    <button key={n} className="btn small" disabled={have < 1} onClick={() => {
                      let got = 0;
                      updateSlot(s => { got = melt(s.meta, c, n); });
                      if (got) { sfx('hit'); toast(`${SPHERES[c].name}을 녹여 ${ORES[SPHERES[c].ore].name} ${got}개를 얻었다.`); }
                    }}>×{n}</button>
                  ))}
                </div>
              );
            })}
          </>
        )}
      </div>
    </Modal>
  );
}

/** An order's pay from the grade it asks for up to 명품. */
const payRange = (sk: Ranks, o: Order) => `${orderPay(sk, o).toLocaleString()}~${tpText(orderPay(sk, o, 3))}`;

function Orders({ meta, onRepair }: { meta: Meta; onRepair: (i: number) => void }) {
  const { list, done } = ordersToday(structuredClone(meta));
  const f: ForgeState = meta.works?.forge ?? { ore: {}, xp: 0, goods: [] };
  const goods = f.goods;
  return (
    <div className="col" style={{ gap: 8 }}>
      {list.map((o, i) => {
        const r = recipe(o.recipe), fin = done.includes(i);
        const grades = [...new Set(goods.filter(g => g.id === o.recipe && g.g >= o.min).map(g => g.g))].sort((a, b) => a - b);
        if (o.repair) return (
          <div key={i} className="row" style={{ gap: 8, opacity: fin ? 0.5 : 1 }}>
            <div className="col grow" style={{ gap: 0 }}>
              <span><b>{o.client}</b>: 무뎌진 {r.name} 수리 <span className="muted" style={{ fontSize: 12 }}>{GRADES[o.min]} 이상</span></span>
              <span className="muted" style={{ fontSize: 11 }}>사례 {payRange(smithSkills(meta), o)} · 숫돌에 갈고 다시 두드린다</span>
            </div>
            <button className="btn small primary" disabled={fin} onClick={() => { sfx('confirm'); onRepair(i); }}>{fin ? '완료' : '수리하기'}</button>
          </div>
        );
        return (
          <div key={i} className="row" style={{ gap: 8, opacity: fin ? 0.5 : 1 }}>
            <div className="col grow" style={{ gap: 0 }}>
              <span><b>{o.client}</b>: {r.name} <span className="muted" style={{ fontSize: 12 }}>{GRADES[o.min]} 이상</span></span>
              <span className="muted" style={{ fontSize: 11 }}>사례 {payRange(smithSkills(meta), o)}</span>
            </div>
            {fin || !grades.length
              ? <button className="btn small primary" disabled>{fin ? '완료' : '물건 없음'}</button>
              : <div className="col" style={{ gap: 4 }}>{grades.map(g => (
                <button key={g} className="btn small primary" onClick={() => {
                  let p = 0;
                  updateSlot(s => { p = deliver(s.meta, i, g); });
                  if (p) { sfx('buy'); toast(`${o.client}에게 ${GRADES[g]} ${eul(r.name)} 건넸다. 사례로 ${tpText(p)}를 받았다.`); }
                }}>{GRADES[g]} 건네기 {tpText(orderPay(smithSkills(meta), o, g))}</button>
              ))}</div>}
          </div>
        );
      })}
      <span className="muted" style={{ fontSize: 11 }}>주문은 날마다 바뀌어요. 사례는 건네는 물건의 품질에 따라 달라져요(명품일수록 많이). 수리도 솜씨만큼 사례가 오르고, 조건에 못 미치면 줄어요.</span>
    </div>
  );
}

/** 의뢰 게시판: the big commission (several pieces, no deadline). */
function Commission({ meta }: { meta: Meta }) {
  const b = bigNow(structuredClone(meta));
  const goods = meta.works?.forge?.goods ?? [];
  return (
    <div className="col card" style={{ gap: 6, padding: 10 }}>
      <span><b>📜 큰 의뢰 · {b.client}</b> <span className="muted" style={{ fontSize: 12 }}>기한 없음 · 다 건네면 {tpText(b.pay)}~</span></span>
      {b.lines.map((l, i) => {
        const r = recipe(l.recipe), got = b.got[i]!, have = goods.filter(g => g.id === l.recipe && g.g >= l.min).length;
        return (
          <div key={i} className="row" style={{ gap: 8, alignItems: 'center' }}>
            <img src={productSrc(r)} alt="" width={28} height={28} style={{ imageRendering: 'pixelated', objectFit: 'contain' }} />
            <span className="grow">{r.name} <span className="muted" style={{ fontSize: 12 }}>{GRADES[l.min]} 이상</span> <b>{got}/{l.n}</b></span>
            <button className="btn small primary" disabled={got >= l.n || !have} onClick={() => {
              let res = { ok: false, done: 0 };
              updateSlot(s => { res = bigDeliver(s.meta, i); });
              if (!res.ok) return;
              sfx(res.done ? 'level' : 'buy');
              toast(res.done ? `${b.client}의 큰 의뢰를 마쳤다! 사례로 ${tpText(res.done)}를 받았다.` : `${eul(r.name)} 건넸다. (${got + 1}/${l.n})`);
            }}>{got >= l.n ? '완료' : have ? '건네기' : '물건 없음'}</button>
          </div>
        );
      })}
    </div>
  );
}
