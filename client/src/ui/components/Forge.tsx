// 타워 대장간 (talk to 투발 장인): forge goods in the minigame (ForgeGame.tsx: fire, anvil, trough, grindstone), buy ores, sell, and fill
// the townsfolk's daily orders. Pictures are cut from the fan-made smithy sheet (public/region/forge_tiles.png).
import { ballCount } from '../../game/catch';
import { QtyInput } from './QtyInput';
import { useEffect, useState } from 'react';
import { useTab } from '../remember';
import { useApp, toast, getState } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { eul } from '../../game/battle/josa';
import { tpText, tpOf } from '../../game/tp';
import {
  RECIPES, ORES, GRADES, LEVEL_NAME, levelOf, nextLevelAt, canMake, finishCraft, startCraft, settleForge, repairRecipe, sell, buyOre, recipe, salePrice,
  heldCount, oreCost, smithSkills, TOOLS, TOOL_IDS, toolTier, toolRecipe, toolBlock, startTool,
  FACILITIES, FAC_IDS, facBlock, costText, buyFac, placeBlock, SMITHIES, homeSmithy, TOWN_MAX_LEVEL, findRecipe, type ToolId, type Place,
  type Ore, type Recipe, type ForgeState,
  TOOL_BASE_ICON, toolFee, METALS, BAR_OF, SMELT_MAX, smeltSlots, smeltMs, smeltCost, smeltBlock, startSmelt, collectSmelt, INGOT_LEVEL, BALL_MADE, type Metal, madeGoods, madeCount, LIQUIDS, LIQUID_IDS, liquidCount, liquidOn, chooseLiquid, buyLiquid, brewHerbal, type LiquidId, ENGRAVES, ENGRAVE_IDS, engraveBlock, engrave,
} from '../../game/forge';
import { finishJob, settleJob, type BoardOrder } from '../../game/forgeBoard';
import { ForgeBoard } from './ForgeBoard';
import { api } from '../../net/api';
import { SPHERES, melt, type Sphere } from '../../game/dig';
import { Pic, ORE_PIC } from './orePic';
import { redoSmelts, rerunSmelts } from '../../game/rerun';
import { ForgeGame, productSrc } from './ForgeGame';
import { SmithyUpgrade } from './SmithyUpgrade';
import { MasterTab } from './Masterpiece';
import { AppraiseTab, AppraiseGame, crackOne } from './Appraise';
import { masterCur, beginForging, forged } from '../../game/masterpiece';
import { settleCrack, outcomeText, geodes } from '../../game/appraise';
import { levelUpText, pointsIn } from '../../game/skills';
import { homeOf, haveGood, ART_PENDING } from '../../game/home';
import { UNITS, unitN } from '../../game/autoFarm';
import type { Meta } from '../../game/types';

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
const stars = (g: number) => '★'.repeat(g) + '☆'.repeat(3 - g);
const needsText = (r: Recipe) => Object.entries(r.needs).map(([o, n]) => `${ORES[o as Ore].name} ${n}`).join(' · ');

type Tab = 'make' | 'tool' | 'fac' | 'ore' | 'sell' | 'order' | 'melt' | 'smelt' | 'master' | 'appraise';
/** The plaza's 타워 대장간 (`town`: basic pieces, orders, the counter, ore) or the private smithy at 마이 하우스 (`home`:
 *  everything the smithy level allows, tool upgrades, the smithy's upgrades). */
export function Forge({ onClose, place = 'town' }: { onClose: () => void; place?: Place }) {
  const meta = useMeta();
  const [tab, setTab] = useTab<Tab>('forge:' + place, 'make', v => ['make', 'tool', 'fac', 'ore', 'sell', 'order', 'melt', 'smelt', 'master', 'appraise'].includes(v) && (place === 'home' || v !== 'master'));
  const [kind, setKind] = useState<'goods' | 'held' | 'decor' | 'bar'>('goods');
  const [crafting, setCrafting] = useState<Recipe | null>(null);
  const [repair, setRepair] = useState<BoardOrder | null>(null); // a board repair being worked
  const [masterRun, setMasterRun] = useState<Recipe | null>(null); // 걸작's forging (game/masterpiece.ts)
  const [crackSeed, setCrackSeed] = useState<number | null>(null); // the 원석 being cracked (game/appraise.ts)
  const f: ForgeState = meta.works?.forge ?? { ore: {}, xp: 0, goods: [] };
  const lv = levelOf(f.xp), next = nextLevelAt(f.xp), sk = smithSkills(meta);
  // A piece a reload left on the anvil is finished at the lowest quality (no re-rolling a grade by reloading).
  useEffect(() => {
    let msg: string | null = null;
    let stone: ReturnType<typeof settleCrack> = null;
    updateSlot(s => { msg = settleForge(s.meta) ?? settleJob(s.meta); stone = settleCrack(s.meta); });
    if (msg) toast(msg);
    if (stone) toast(`감정하다 만 원석을 마저 깼다: ${outcomeText(stone)}`);
  }, []);
  // A board repair (already claimed on the server when online): note it as the piece on the grindstone, then the minigame.
  const startRepair = (o: BoardOrder) => {
    updateSlot(s => { startCraft(s.meta, findRecipe(o.lines[0]!.recipe!)!, undefined, 'town'); s.meta.works!.forge!.pending!.job = o.id; });
    setRepair(o);
  };
  const startPiece = (r: Recipe) => { updateSlot(s => startCraft(s.meta, r, undefined, place)); setCrafting(r); };
  const upgradeTool = (t: ToolId) => {
    const tier = toolTier(meta, t) + 1, d = TOOLS[t].tiers[tier - 1]!;
    if (!confirm(`${tpText(toolFee(meta, t, tier))}와 재료(${needsText(toolRecipe(t, tier)!)})로 ${eul(d.name)} 만들까요?\n수수료는 지금 내고, 대장일을 마치면 완성돼요.`)) return;
    let r: Recipe | null = null;
    updateSlot(s => { r = startTool(s.meta, t); });
    if (r) { sfx('confirm'); setCrafting(r); }
  };
  // 제련로: finished batches come out by themselves while the window is open (and when it opens)
  useEffect(() => {
    const take = () => {
      const m = getState().slots[getState().slot!]?.meta;
      if (!m?.works?.forge?.smelt?.some(b => b.end <= Date.now())) return;
      let got: [Ore, number][] = [];
      updateSlot(s => { got = collectSmelt(s.meta); });
      if (got.length) { sfx('buy'); toast(`제련로에서 ${got.map(([o, n]) => `${ORES[o].name} ${n}개`).join(', ')}가 나왔다.`); }
    };
    take();
    const t = setInterval(take, 1000);
    return () => clearInterval(t);
  }, []);
  if (crackSeed !== null) return <AppraiseGame key={crackSeed} seed={crackSeed} onExit={() => setCrackSeed(null)} onNext={() => setCrackSeed(crackOne())} />;
  if (masterRun) return <ForgeGame r={masterRun} place="home" onExit={() => setMasterRun(null)} onDone={q => {
    let total = 0;
    updateSlot(s => { total = forged(s.meta, q); });
    sfx('level');
    toast(`${masterRun.name}의 단조를 마쳤다! 품질 ${total}점. 이제 불씨 속에서 숙성시킨다.`);
  }} />;
  if (repair !== null) {
    const o = repair;
    return <ForgeGame r={repairRecipe(findRecipe(o.lines[0]!.recipe!)!)} repair onExit={() => setRepair(null)} onDone={q => {
      let res = { pay: 0, ok: false };
      updateSlot(s => { res = finishJob(s.meta, o.id, q); });
      void api.forgeTake(o.id).catch(() => undefined);   // done for everyone (only if this account claimed it)
      sfx(res.ok ? 'buy' : 'weak');
      toast(res.ok ? `${o.client}: "새것 같네요!" 사례로 ${tpText(res.pay)}를 받았다.` : `${o.client}: "음… 이 정도면 쓰긴 하겠네요." ${tpText(res.pay)}를 받았다.`);
    }} />;
  }
  if (crafting) return <ForgeGame r={crafting} place={place} onExit={() => setCrafting(null)} onDone={q => {
    let res: ReturnType<typeof finishCraft> = { g: 0, levelUp: false, savedCoal: false, n: 1 };
    updateSlot(s => { res = finishCraft(s.meta, crafting, q, Math.random, place); });
    sfx(res.g === 3 ? 'level' : 'confirm');
    toast(crafting.tool ? `${eul(crafting.name)} 완성했다! 이제부터 쓸 수 있다. (${GRADES[res.g]})`
      : crafting.decor ? `${crafting.name} 완성! 마이 하우스 가구로 들어갔다. (${GRADES[res.g]})`
      : crafting.key ? `${eul(crafting.name)} 완성했다! (${GRADES[res.g]})`
      : crafting.bar ? `${ORES[crafting.bar].name} ${res.n}개를 만들었다! ${GRADES[res.g]} ${stars(res.g)}${res.n > 1 ? ' (명품이라 하나 더!)' : ''}`
      : crafting.held ? `${crafting.name} ${res.n}개 완성! ${GRADES[res.g]} ${stars(res.g)} (가방의 지닌 물건으로 들어갔다)`
      : `${crafting.name} 완성! ${GRADES[res.g]} ${stars(res.g)}`);
    if (res.savedCoal) toast('알뜰한 불 덕분에 석탄을 아꼈다.');
    if (res.twice) toast('담금질의 달인! 명품이 하나 더 나왔다.');
    if (res.liquid) toast(`${LIQUIDS[res.liquid].name}에 담금질했다. (남은 것 ${liquidCount(getState().slots[getState().slot!]!.meta, res.liquid)}개)`);
    if (res.levelUp) { const s = getState(); toast(levelUpText('smith', levelOf(s.slots[s.slot!]!.meta.works?.forge?.xp ?? 0) + 1)); }
  }} />;
  const has = (flag: string) => (meta.works?.flags ?? []).includes(flag);
  return (
    <Modal title={place === 'home' ? SMITHIES[Math.max(0, homeSmithy(meta) - 1)]!.name : '타워 대장간'} onClose={onClose} help="forge" className="wide">
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <b>{LEVEL_NAME[lv].endsWith('대장장이') ? LEVEL_NAME[lv] : `${LEVEL_NAME[lv]} 대장장이`}</b>
          <span className="muted" style={{ fontSize: 12 }}>Lv.{lv + 1} · 경험 {f.xp}{next !== undefined ? ` / 다음 레벨 ${next}` : ''} · 보유 {tpText(tpOf(meta))}</span>
          {pointsIn(meta, 'smith') > 0 && <span className="chip" title="X 메뉴 「직업 기술」에서 배울 수 있어요">기술 포인트 {pointsIn(meta, 'smith')}</span>}
        </div>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          {(Object.keys(ORES) as Ore[]).map(o => <span key={o} className="row" style={{ gap: 4 }}><Pic k={ORE_PIC[o]} scale={1} />{ORES[o].name} <b>{f.ore[o] ?? 0}</b></span>)}
        </div>
        <div className="tabs">
          {(place === 'home'
            ? [['make', '대장일'], ['master', masterCur(meta) ? '걸작 ●' : '걸작'], ['smelt', '제련로'], ['order', '의뢰 게시판'], ['tool', '도구 강화'], ['melt', '구슬 녹이기'], ['appraise', `원석 감정 (${geodes(meta)})`], ['fac', '대장간 시설']] as [Tab, string][]
            : [['make', '대장일'], ['order', '의뢰 게시판'], ['sell', `물건 팔기 (${madeCount(meta)})`], ['ore', '재료 사기'], ['melt', '구슬 녹이기'], ['appraise', `원석 감정 (${geodes(meta)})`]] as [Tab, string][]).map(([k, l]) => (
            <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        {tab === 'make' && kind !== 'bar' && <LiquidBar meta={meta} />}
        {tab === 'smelt' && <Smelter meta={meta} />}
        {tab === 'master' && place === 'home' && <MasterTab meta={meta} onForge={() => { let r: Recipe | null = null; updateSlot(s => { r = beginForging(s.meta); }); if (r) { sfx('confirm'); setMasterRun(r); } }} />}
        {tab === 'appraise' && <AppraiseTab meta={meta} onCrack={() => setCrackSeed(crackOne())} />}
        {tab === 'make' && <div className="row" style={{ gap: 6 }}>
          {([['goods', '물건'], ['held', '지닌 물건'], ['decor', '가구'], ['bar', '주괴']] as const).map(([k, l]) => <button key={k} className={'chip' + (kind === k ? ' on' : '')} style={{ cursor: 'pointer', fontWeight: kind === k ? 700 : 400 }} onClick={() => setKind(k)}>{l}</button>)}
        </div>}
        {tab === 'make' && kind === 'bar' && <span className="muted" style={{ fontSize: 12 }}>대장장이 레벨 {INGOT_LEVEL + 1} 이상의 고급품은 광석 대신 주괴가 들어가요. 모루에서 바로 두드리면 빠르고(가열 · 단조만, 명품이면 2개), {place === 'home' ? '「제련로」 탭에 넣어 두면 시간이 지나 저절로 나와요.' : '사설 대장간의 제련로에 넣어 두면 시간이 지나 저절로 나와요.'}</span>}
        {tab === 'make' && <div className="pc-grid2">{RECIPES.filter(r => !(r.decor && ART_PENDING.has(r.decor))).filter(r => (kind === 'bar' ? !!r.bar : kind === 'held' ? !!r.held : kind === 'decor' ? !!r.decor : !r.held && !r.decor && !r.bar)).map(r => {
          const where = placeBlock(meta, r, place), locked = r.level > lv, made = (r.key && has(r.id)) || (!!r.gear && (meta.tackle?.gear ?? []).includes(r.gear)), ok = canMake(f, r);
          return (
            <div key={r.id} className="row" style={{ gap: 8, opacity: locked || where ? 0.5 : 1, alignItems: 'center' }}>
              <img src={productSrc(r)} alt="" width={36} height={36} style={{ imageRendering: 'pixelated', objectFit: 'contain', flex: 'none' }} />
              <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                <span><b>{r.name}</b> <span className="muted" style={{ fontSize: 12 }}>{r.bar ? `가진 것 ${f.ore[r.bar] ?? 0}개` : r.key ? '도구' : r.spr ? `마이 하우스 스프링클러` : r.ball ? `야외용 볼 ${BALL_MADE[r.ball][0]}~${BALL_MADE[r.ball][3]}개 · 가진 것 ${ballCount(meta, r.ball)}개` : r.unit ? `농장 자동 설비 · 단 것 ${unitN(homeOf(structuredClone({ home: meta.home }) as typeof meta), r.unit)}/${UNITS[r.unit].max}` : r.gear ? '낚시 도구 (한 번만)' : r.held ? `지닌 물건 ${heldCount(sk, 0)}~${heldCount(sk, 3)}개` : r.decor ? `마이 하우스 가구 · 가진 것 ${meta.home?.decor[r.decor] ?? 0}개` : `${tpText(salePrice(r, 0, sk, f.fac))}~`}</span></span>
                <span className="muted" style={{ fontSize: 11 }}>{r.desc}</span>
                <span style={{ fontSize: 11 }}>재료: {needsText(r)}</span>
              </div>
              <button className="btn small primary" disabled={!!where || locked || made || !ok} onClick={() => { sfx('confirm'); startPiece(r); }}>
                {locked ? `Lv.${r.level + 1}부터` : where ?? (made ? '이미 만듦' : ok ? '만들기' : '재료 부족')}
              </button>
            </div>
          );
        })}</div>}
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
        {tab === 'sell' && <span className="muted" style={{ fontSize: 12 }}>만든 물건은 가방(Tab)에 들어가고, 가방이 차면 마이 하우스 창고로 가요. 가게는 몇 개든 사 줘요. 의뢰에 건네도 돼요.</span>}
        {tab === 'sell' && (madeGoods(meta).length ? madeGoods(meta).map(g => (
          <div key={`${g.id}:${g.g}`} className="row" style={{ gap: 8 }}>
            <img src={productSrc(recipe(g.id))} alt="" width={28} height={28} style={{ imageRendering: 'pixelated', objectFit: 'contain', flex: 'none' }} />
            <span className="grow">{recipe(g.id).name} <span style={{ color: 'var(--gold, #c8901c)' }}>{stars(g.g)}</span> <span className="muted" style={{ fontSize: 12 }}>{GRADES[g.g]}</span>{g.n > 1 && <b> ×{g.n}</b>}</span>
            <button className="btn small" onClick={() => {
              let p = 0;
              updateSlot(s => { p = sell(s.meta, g.id, g.g); });
              if (p) { sfx('buy'); toast(`${eul(recipe(g.id).name)} ${tpText(p)}에 팔았다.`); }
            }}>{tpText(salePrice(recipe(g.id), g.g, sk, f.fac))}에 팔기</button>
          </div>
        )) : <span className="muted">팔 물건이 없다. 대장일로 만들어 보자.</span>)}
        {tab === 'order' && <ForgeBoard meta={meta} onRepair={startRepair} />}
        {tab === 'tool' && TOOL_IDS.map(t => {
          const tier = toolTier(meta, t), d = TOOLS[t], nx = d.tiers[tier], block = toolBlock(meta, t), r = toolRecipe(t, tier + 1);
          return (
            <div key={t} className="row" style={{ gap: 8, alignItems: 'center' }}>
              <img src={`${import.meta.env.BASE_URL}forge/goods/${tier ? d.tiers[tier - 1]!.icon : TOOL_BASE_ICON[t]}.png`} alt="" width={36} height={36} style={{ imageRendering: 'pixelated', objectFit: 'contain', flex: 'none' }} />
              <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                <span><b>{tier ? d.tiers[tier - 1]!.name : d.base}</b> <span className="muted" style={{ fontSize: 12 }}>{tier + 1}/{d.tiers.length + 1}단계</span></span>
                {nx ? <>
                  <span className="muted" style={{ fontSize: 11 }}>→ {nx.name}: {nx.what}</span>
                  <span style={{ fontSize: 11 }}>재료: {needsText(r!)} · 수수료 {tpText(toolFee(meta, t, tier + 1))}</span>
                </> : <span className="muted" style={{ fontSize: 11 }}>가장 좋은 것이에요.</span>}
              </div>
              {nx && <button className="btn small primary" disabled={!!block} title={block ?? ''} onClick={() => upgradeTool(t)}>{block && block.length < 14 ? block : block ? '아직' : '강화하기'}</button>}
            </div>
          );
        })}
        {tab === 'tool' && <span className="muted" style={{ fontSize: 11 }}>도구를 강화하면 대장일 한 판으로 만들어 줘요. 품질과 상관없이 완성돼요.</span>}
        {tab === 'tool' && <Engraver meta={meta} />}
        {tab === 'make' && place === 'town' && <span className="muted" style={{ fontSize: 11 }}>광장 대장간에서는 기본 물건(Lv.{TOWN_MAX_LEVEL + 1}까지)만 만들 수 있어요. 더 좋은 물건과 도구 강화는 마이 하우스의 사설 대장간에서 해요.</span>}
        {tab === 'fac' && <SmithyUpgrade meta={meta} />}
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
                  if (!confirm(`${costText(price, d.ores[at])}를 써서 ${d.name} ${at + 1}단계로 고칠까요?`)) return;
                  let ok = false;
                  updateSlot(s => { ok = buyFac(s.meta, id); });
                  if (ok) { sfx('buy'); toast(`${d.name}${at ? ` ${at + 1}단계` : ''}! 대장간이 좋아졌다.`); }
                }}>{block && block !== 'TP가 모자라요.' && block !== '광석이 모자라요.' ? block : costText(price, d.ores[at])}</button>
                : <span className="muted">완료</span>}
            </div>
          );
        })}
        {tab === 'melt' && (
          <>
            <div className="row" style={{ gap: 8, alignItems: 'center' }}>
              <span className="muted grow" style={{ fontSize: 12 }}>지하 발굴장에서 캔 구슬을 용광로에 녹이면 광석이 된다. 빨강 → 구리, 파랑 → 철, 초록 → 석탄 2, 펄 → 은, 프리즘 → 금.</span>
              <button className="btn small primary" disabled={!(Object.keys(SPHERES) as Sphere[]).some(c => (meta.works?.dig?.spheres?.[c] ?? 0) > 0)} onClick={() => {
                const got: string[] = [];
                updateSlot(s => { for (const c of Object.keys(SPHERES) as Sphere[]) { const n = s.meta.works?.dig?.spheres?.[c] ?? 0; const k = n ? melt(s.meta, c, n) : 0; if (k) got.push(`${ORES[SPHERES[c].ore].name} ${k}`); } });
                if (got.length) { sfx('hit'); toast(`구슬을 모두 녹였다: ${got.join(', ')}`); }
              }}>전부 녹이기</button>
            </div>
            {(Object.keys(SPHERES) as Sphere[]).map(c => {
              const have = meta.works?.dig?.spheres?.[c] ?? 0;
              return (
                <div key={c} className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <Pic k={`dig:small_${c}_sphere`} scale={1} />
                  <span className="grow">{SPHERES[c].name} <b>{have}</b> <span className="muted" style={{ fontSize: 12 }}>→ {ORES[SPHERES[c].ore].name} {SPHERES[c].per}개씩</span></span>
                  {([1, 5, 0] as const).map(n => (
                    <button key={n} className="btn small" disabled={have < 1} onClick={() => {
                      let got = 0;
                      updateSlot(s => { got = melt(s.meta, c, n || (s.meta.works?.dig?.spheres?.[c] ?? 0)); });
                      if (got) { sfx('hit'); toast(`${eul(SPHERES[c].name)} 녹여 ${ORES[SPHERES[c].ore].name} ${got}개를 얻었다.`); }
                    }}>{n ? `×${n}` : `모두 (${have})`}</button>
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

/** 담금질액: the one used for the next pieces (one each), buying salt water / olive oil, brewing the herbal one from basil. */
function LiquidBar({ meta }: { meta: Meta }) {
  const on = liquidOn(meta), basil = meta.home ? haveGood(homeOf(structuredClone({ home: meta.home }) as Meta), 'basil') : 0;
  const buy = (l: LiquidId, n: number) => {
    const price = LIQUIDS[l].price! * n;
    if (!confirm(`${tpText(price)}를 내고 ${LIQUIDS[l].name} ${n}개를 살까요?`)) return;
    let ok = false;
    updateSlot(s => { ok = buyLiquid(s.meta, l, n); });
    if (ok) { sfx('buy'); toast(`${LIQUIDS[l].name} ${n}개를 샀다.`); } else { sfx('error'); toast('TP가 모자라요.'); }
  };
  const brew = () => {
    let ok = false;
    updateSlot(s => { ok = brewHerbal(s.meta); });
    if (ok) { sfx('confirm'); toast('바질 3개로 허브 담금질액을 만들었다.'); } else { sfx('error'); toast('바질이 3개 필요해요. 마이 하우스에서 길러 보세요.'); }
  };
  return (
    <div className="col" style={{ gap: 4, padding: '6px 8px', border: '1px solid var(--line, #c9b38a)', borderRadius: 8 }}>
      <span style={{ fontSize: 13 }}><b>담금질액</b> <span className="muted" style={{ fontSize: 11 }}>고른 액을 담금질할 때마다 1개씩 써요 (수리 · 도구 강화에는 안 써요).</span></span>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <button className={'chip' + (!on ? ' on' : '')} style={{ cursor: 'pointer' }} onClick={() => updateSlot(s => chooseLiquid(s.meta, null))}>맹물</button>
        {LIQUID_IDS.map(l => {
          const n = liquidCount(meta, l);
          return <button key={l} className={'chip' + (on === l ? ' on' : '')} style={{ cursor: n ? 'pointer' : 'default', opacity: n ? 1 : 0.55 }} disabled={!n}
            title={LIQUIDS[l].desc} onClick={() => { updateSlot(s => chooseLiquid(s.meta, l)); sfx('select'); }}>{LIQUIDS[l].name} ×{n} <span className="muted" style={{ fontSize: 11 }}>{LIQUIDS[l].desc.split(' · ')[0]}</span></button>;
        })}
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {LIQUID_IDS.filter(l => LIQUIDS[l].price).map(l => [1, 5].map(n => (
          <button key={l + n} className="btn small" disabled={tpOf(meta) < LIQUIDS[l].price! * n} onClick={() => buy(l, n)}>{LIQUIDS[l].name} ×{n} {tpText(LIQUIDS[l].price! * n)}</button>
        )))}
        <button className="btn small" disabled={basil < 3} onClick={brew}>허브 담금질액 만들기 (바질 {basil}/3)</button>
      </div>
    </div>
  );
}

/** 제련로 (개선안 15): put ore and coal in, bars come out in real time; one batch a furnace step. */
/** 각인: one engraving per tool (forge.ts ENGRAVES), paid with TP and bars; a new one replaces the old. */
function Engraver({ meta }: { meta: Meta }) {
  const f = meta.works?.forge;
  return (
    <div className="col" style={{ gap: 6, marginTop: 8 }}>
      <b>도구 각인</b>
      <span className="muted" style={{ fontSize: 11 }}>도구마다 각인을 하나 새길 수 있어요. 새로 새기면 원래 각인은 지워져요. 주괴는 「제련로」나 「주괴」 대장일로 만들어요.</span>
      <div className="pc-grid2">{ENGRAVE_IDS.map(id => {
        const e = ENGRAVES[id], on = f?.engrave?.[e.tool] === id, block = engraveBlock(meta, id);
        const cost = Object.entries(e.needs).map(([o, n]) => `${ORES[o as Ore].name} ${n}`).join(' · ');
        return (
          <div key={id} className="row" style={{ gap: 8, alignItems: 'center' }}>
            <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
              <span><b>{TOOLS[e.tool].name} · {e.name}</b>{on && <span className="chip on" style={{ marginLeft: 6 }}>새김</span>}</span>
              <span className="muted" style={{ fontSize: 11 }}>{e.what}</span>
              <span style={{ fontSize: 11 }}>{cost} · {tpText(e.tp)}</span>
            </div>
            {!on && <button className="btn small primary" disabled={!!block} title={block ?? ''} onClick={() => {
              const old = f?.engrave?.[e.tool];
              if (!confirm(`${TOOLS[e.tool].name}에 「${e.name}」 각인을 새길까요?\n${cost} · ${tpText(e.tp)}${old ? `\n(원래 「${ENGRAVES[old].name}」 각인은 지워져요)` : ''}`)) return;
              let ok = false;
              updateSlot(s => { ok = engrave(s.meta, id); });
              if (ok) { sfx('buy'); toast(`${TOOLS[e.tool].name}에 「${e.name}」 각인을 새겼다!`); }
            }}>{block && block.length < 14 ? block : block ? '아직' : '새기기'}</button>}
          </div>
        );
      })}</div>
    </div>
  );
}

function Smelter({ meta }: { meta: Meta }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);
  const [n, setN] = useState<Partial<Record<Metal, number>>>({});
  const slots = smeltSlots(meta), now = Date.now(), batches = meta.works?.forge?.smelt ?? [];
  const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 3600 ? `${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const redo = redoSmelts(structuredClone({ works: meta.works }) as Meta, now);
  if (!slots) return <span className="muted" style={{ fontSize: 13 }}>제련로가 아직 없어요. 「대장간 시설」 탭에서 들일 수 있어요. 그 전에도 「대장일」 탭의 「주괴」에서 모루로 직접 두드려 만들 수 있어요.</span>;
  return (
    <div className="col" style={{ gap: 10 }}>
      <span className="muted" style={{ fontSize: 12 }}>광석 2개와 석탄 1개가 주괴 1개가 돼요. 칸 {batches.length} / {slots} · 한 번에 {SMELT_MAX}개까지. 다 되면 알아서 꺼내 광석 창고에 넣어요(창을 닫아 두었다면 다음에 열 때).</span>
      {batches.map(b => {
        const p = Math.min(1, (now - b.at) / Math.max(1, b.end - b.at));
        return (
          <div key={b.id} className="row" style={{ gap: 8, alignItems: 'center' }}>
            <Pic k={ORE_PIC[BAR_OF[b.metal]]} scale={1} />
            <span style={{ minWidth: 110 }}>{ORES[BAR_OF[b.metal]].name} × {b.n}</span>
            <div className="grow" style={{ height: 10, borderRadius: 5, background: 'rgba(0,0,0,.15)', overflow: 'hidden' }}><div style={{ width: `${p * 100}%`, height: '100%', background: 'linear-gradient(90deg,#e0703a,#f0c05a)' }} /></div>
            <span className="num muted" style={{ width: 80, textAlign: 'right', fontSize: 12 }}>{b.end <= now ? '다 됐어요' : mmss(b.end - now)}</span>
          </div>
        );
      })}
      {redo.length > 0 && <div className="row"><button className="btn small primary" onClick={() => {
        let r = { got: [] as string[], started: [] as string[], failed: [] as string[] };
        updateSlot(s => { r = rerunSmelts(s.meta); });
        sfx(r.started.length ? 'confirm' : 'error');
        if (r.started.length) toast(`다시 넣었다: ${r.started.join(', ')}`);
        if (r.failed.length) toast(r.failed.join(' / '));
      }}>지난번처럼 다시 돌리기: {redo.map(x => `${ORES[BAR_OF[x.metal]].name} ${x.n}개`).join(', ')}</button></div>}
      <div className="pc-grid2">{METALS.map(m => {
        const k = n[m] ?? 5, why = smeltBlock(meta, m, k);
        return (
          <div key={m} className="row" style={{ gap: 8, alignItems: 'center' }}>
            <Pic k={ORE_PIC[BAR_OF[m]]} scale={1.4} />
            <div className="col grow" style={{ gap: 0 }}>
              <b>{ORES[BAR_OF[m]].name}</b>
              <span style={{ fontSize: 11 }}>{costText(0, smeltCost(m, k))} · {mmss(smeltMs(meta, m, k))}</span>
              <span className="muted" style={{ fontSize: 11 }}>가진 것 {meta.works?.forge?.ore[BAR_OF[m]] ?? 0}개</span>
            </div>
            <QtyInput value={k} set={v => setN(x => ({ ...x, [m]: v }))} max={(() => { let most = SMELT_MAX; while (most > 1 && smeltBlock(meta, m, most) && !smeltBlock(meta, m, 1)) most--; return most; })()} width={44} />
            <button className="btn small primary" disabled={!!why} title={why ?? undefined} onClick={() => {
              let ok = false;
              updateSlot(s => { ok = startSmelt(s.meta, m, k); });
              if (ok) { sfx('confirm'); toast(`제련로에 ${costText(0, smeltCost(m, k))}를 넣었다.`); }
            }}>{why && why.startsWith('빈 칸') ? '칸 없음' : why ? '재료 부족' : '넣기'}</button>
          </div>
        );
      })}</div>
    </div>
  );
}
