// 타워 대장간 (talk to 투발 장인): forge goods in a three-step minigame (heat, hammer, quench), buy ores, sell, and fill
// the townsfolk's daily orders. Pictures are cut from the fan-made smithy sheet (public/region/forge_tiles.png).
import { useEffect, useRef, useState } from 'react';
import { useApp, toast, getState } from '../store';
import { updateSlot } from '../save';
import { sfx } from '../audio';
import { Modal } from './bits';
import { Kbd } from './Kbd';
import { eul } from '../../game/battle/josa';
import { tpText, tpOf } from '../../game/tp';
import {
  RECIPES, ORES, GRADES, LEVEL_NAME, levelOf, nextLevelAt, canMake, finishCraft, finishRepair, startCraft, settleForge, repairRecipe, gradeOf, sell, ordersToday, deliver, buyOre, recipe, salePrice,
  SKILL_BRANCHES, SKILL_RESET_TP, rank, skillPoints, spentPoints, canLearn, learn, resetSkills, tuning, sellsLeft, heldCount, oreCost, orderPay, SELL_PER_DAY, SELL_PER_REGULARS,
  type Ore, type Recipe, type ForgeState, type Order,
} from '../../game/forge';
import type { Meta } from '../../game/types';
import { SPHERES, melt, type Sphere } from '../../game/dig';
import { keyFor, keyOf } from '../keymap';
import { preloadForgeFx, fxIndex, drawFx, forgeSound, forgeLoop, buzz, type Playing, type FxName } from '../forgeFx';

const useMeta = () => useApp(s => (s.slot !== null ? s.slots[s.slot]!.meta : null))!;
const SHEET = import.meta.env.BASE_URL + 'region/forge_tiles.png';
const BOX: Record<string, [number, number, number, number]> = {
  furnace: [128, 0, 192, 89], anvil: [32, 34, 64, 62], trough: [192, 96, 256, 125], iron: [102, 68, 120, 97],
  coal: [3, 72, 29, 97], gold: [35, 72, 61, 97], copper: [67, 72, 93, 97], tongs: [7, 128, 25, 157], grindstone: [32, 118, 64, 155],
};
function Pic({ k, scale = 2 }: { k: string; scale?: number }) {
  // Silver and gems: the Platinum Underground treasures they are dug from (public/dig, tools/dig.py).
  if (k.startsWith('dig:')) return <img src={`${import.meta.env.BASE_URL}dig/objects/${k.slice(4)}.png`} alt="" aria-hidden="true" style={{ width: 24 * scale, height: 24 * scale, objectFit: 'contain', imageRendering: 'pixelated', flexShrink: 0 }} />;
  const [l, t, r, b] = BOX[k];
  return <span aria-hidden="true" style={{ display: 'inline-block', width: (r - l) * scale, height: (b - t) * scale, background: `url(${SHEET}) -${l * scale}px -${t * scale}px / ${256 * scale}px ${392 * scale}px`, imageRendering: 'pixelated', flexShrink: 0 }} />;
}
/** The minigame's props, redrawn with PixelLab from the smithy sheet's own (public/forge/props; [width, height]). */
const PROPS: Record<string, [number, number]> = { furnace: [74, 88], anvil: [34, 33], trough: [63, 30], tongs: [21, 47], grindstone: [33, 35] };
function Prop({ k, scale }: { k: string; scale: number }) {
  const [w, h] = PROPS[k];
  return <img src={`${import.meta.env.BASE_URL}forge/props/${k}.png`} alt="" aria-hidden="true" draggable={false}
    style={{ width: w * scale, height: h * scale, imageRendering: 'pixelated', flexShrink: 0 }} />;
}
/** The live experience after an update (the meta object read at render may be an older one). */
const forgeXp = () => { const s = getState(); return s.slot !== null ? s.slots[s.slot]!.meta.works?.forge?.xp ?? 0 : 0; };
const stars = (g: number) => '★'.repeat(g) + '☆'.repeat(3 - g);
const ORE_PIC: Record<Ore, string> = { iron: 'iron', copper: 'copper', coal: 'coal', gold: 'gold', silver: 'dig:small_pale_sphere', gem: 'dig:red_shard' };
const needsText = (r: Recipe) => Object.entries(r.needs).map(([o, n]) => `${ORES[o as Ore].name} ${n}`).join(' · ');

export function Forge({ onClose }: { onClose: () => void }) {
  const meta = useMeta();
  const [tab, setTab] = useState<'make' | 'ore' | 'sell' | 'order' | 'melt' | 'skill'>('make');
  const [crafting, setCrafting] = useState<Recipe | null>(null);
  const [repair, setRepair] = useState<number | null>(null);
  const f: ForgeState = meta.works?.forge ?? { ore: {}, xp: 0, goods: [] };
  const lv = levelOf(f.xp), next = nextLevelAt(f.xp);
  // A piece a reload left on the anvil is finished at the lowest quality (no re-rolling a grade by reloading).
  useEffect(() => {
    let msg: string | null = null;
    updateSlot(s => { msg = settleForge(s.meta); });
    if (msg) toast(msg);
  }, []);
  const startRepair = (i: number) => { updateSlot(s => startCraft(s.meta, recipe(ordersToday(s.meta).list[i].recipe), i)); setRepair(i); };
  const startPiece = (r: Recipe) => { updateSlot(s => startCraft(s.meta, r)); setCrafting(r); };
  if (repair !== null) {
    const o = ordersToday(structuredClone(meta)).list[repair];
    return <Minigame r={repairRecipe(recipe(o.recipe))} f={f} repair onExit={() => setRepair(null)} onDone={q => {
      let res = { pay: 0, ok: false };
      updateSlot(s => { res = finishRepair(s.meta, repair, q); });
      sfx(res.ok ? 'buy' : 'weak');
      toast(res.ok ? `${o.client}: "새것 같네요!" 사례로 ${tpText(res.pay)}를 받았다.` : `${o.client}: "음… 이 정도면 쓰긴 하겠네요." ${tpText(res.pay)}를 받았다.`);
    }} />;
  }
  if (crafting) return <Minigame r={crafting} f={f} onExit={() => setCrafting(null)} onDone={q => {
    let res = { g: 0, levelUp: false, savedCoal: false, n: 1 };
    updateSlot(s => { res = finishCraft(s.meta, crafting, q); });
    sfx(res.g === 3 ? 'level' : 'confirm');
    toast(crafting.key ? `${eul(crafting.name)} 완성했다! (${GRADES[res.g]})`
      : crafting.held ? `${crafting.name} ${res.n}개 완성! ${GRADES[res.g]} ${stars(res.g)} (가방의 지닌 물건으로 들어갔다)`
      : `${crafting.name} 완성! ${GRADES[res.g]} ${stars(res.g)}`);
    if (res.savedCoal) toast('알뜰한 불 덕분에 석탄을 아꼈다.');
    if (res.levelUp) toast(`대장장이 등급이 올랐다: ${LEVEL_NAME[levelOf(forgeXp())]}! 기술 포인트 1을 얻었다.`);
  }} />;
  const has = (flag: string) => (meta.works?.flags ?? []).includes(flag);
  return (
    <Modal title="타워 대장간" onClose={onClose}>
      <div className="col" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <b>{LEVEL_NAME[lv].endsWith('대장장이') ? LEVEL_NAME[lv] : `${LEVEL_NAME[lv]} 대장장이`}</b>
          <span className="muted" style={{ fontSize: 12 }}>경험 {f.xp}{next !== undefined ? ` / 다음 등급 ${next}` : ''} · 보유 {tpText(tpOf(meta))}</span>
          {skillPoints(f) > 0 && <button className="chip" style={{ cursor: 'pointer' }} onClick={() => setTab('skill')}>기술 포인트 {skillPoints(f)}</button>}
        </div>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          {(Object.keys(ORES) as Ore[]).map(o => <span key={o} className="row" style={{ gap: 4 }}><Pic k={ORE_PIC[o]} scale={1} />{ORES[o].name} <b>{f.ore[o] ?? 0}</b></span>)}
        </div>
        <div className="tabs">
          {([['make', '대장일'], ['ore', '재료 사기'], ['sell', `물건 팔기 (${f.goods.length})`], ['order', '오늘의 주문'], ['melt', '구슬 녹이기'], ['skill', '기술']] as const).map(([k, l]) => (
            <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        {tab === 'make' && RECIPES.map(r => {
          const locked = r.level > lv, made = r.key && has(r.id), ok = canMake(f, r);
          return (
            <div key={r.id} className="row" style={{ gap: 8, opacity: locked ? 0.5 : 1 }}>
              <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                <span><b>{r.name}</b> <span className="muted" style={{ fontSize: 12 }}>{r.key ? '도구' : r.held ? `지닌 물건 ${heldCount(f, 0)}~${heldCount(f, 3)}개` : `${tpText(salePrice(r, 0, f))}~`}</span></span>
                <span className="muted" style={{ fontSize: 11 }}>{r.desc}</span>
                <span style={{ fontSize: 11 }}>재료: {needsText(r)}</span>
              </div>
              <button className="btn small primary" disabled={locked || made || !ok} onClick={() => { sfx('confirm'); startPiece(r); }}>
                {locked ? `${LEVEL_NAME[r.level]} 등급부터` : made ? '이미 만듦' : ok ? '만들기' : '재료 부족'}
              </button>
            </div>
          );
        })}
        {tab === 'ore' && (Object.keys(ORES) as Ore[]).filter(o => ORES[o].price).map(o => (
          <div key={o} className="row" style={{ gap: 8 }}>
            <Pic k={ORE_PIC[o]} scale={1} />
            <span className="grow">{ORES[o].name} <span className="muted" style={{ fontSize: 12 }}>{tpText(oreCost(f, o))}</span></span>
            {[1, 5].map(n => (
              <button key={n} className="btn small" disabled={tpOf(meta) < oreCost(f, o) * n} onClick={() => {
                let ok = false;
                updateSlot(s => { ok = buyOre(s.meta, o, n); });
                if (ok) { sfx('buy'); toast(`${ORES[o].name} ${n}개를 샀다.`); }
              }}>×{n} {tpText(oreCost(f, o) * n)}</button>
            ))}
          </div>
        ))}
        {tab === 'ore' && <span className="muted" style={{ fontSize: 11 }}>금광석은 팔지 않아요. 곡괭이로 광맥을 캐다 보면 드물게 나와요. 광맥은 하루에 한 번 캘 수 있어요.</span>}
        {tab === 'sell' && <span className="muted" style={{ fontSize: 12 }}>가게가 오늘 더 사 줄 수 있는 물건: <b>{Math.max(0, sellsLeft(f))}</b>개 (하루 {SELL_PER_DAY + SELL_PER_REGULARS * rank(f, 'regulars')}개). 남은 물건은 주문에 건네도 돼요.</span>}
        {tab === 'sell' && (f.goods.length ? f.goods.map((g, i) => (
          <div key={i} className="row" style={{ gap: 8 }}>
            <span className="grow">{recipe(g.id).name} <span style={{ color: 'var(--gold, #c8901c)' }}>{stars(g.g)}</span> <span className="muted" style={{ fontSize: 12 }}>{GRADES[g.g]}</span></span>
            <button className="btn small" disabled={sellsLeft(f) <= 0} onClick={() => {
              let p = 0;
              updateSlot(s => { p = sell(s.meta, i); });
              if (p) { sfx('buy'); toast(`${eul(recipe(g.id).name)} ${tpText(p)}에 팔았다.`); }
            }}>{tpText(salePrice(recipe(g.id), g.g, f))}에 팔기</button>
          </div>
        )) : <span className="muted">팔 물건이 없다. 대장일로 만들어 보자.</span>)}
        {tab === 'order' && <Orders meta={meta} onRepair={startRepair} />}
        {tab === 'skill' && <SkillTree meta={meta} f={f} />}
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
const payRange = (f: ForgeState, o: Order) => `${orderPay(f, o).toLocaleString()}~${tpText(orderPay(f, o, 3))}`;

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
              <span className="muted" style={{ fontSize: 11 }}>사례 {payRange(f, o)} · 숫돌에 날을 갈고 다시 두드린다</span>
            </div>
            <button className="btn small primary" disabled={fin} onClick={() => { sfx('confirm'); onRepair(i); }}>{fin ? '완료' : '수리하기'}</button>
          </div>
        );
        return (
          <div key={i} className="row" style={{ gap: 8, opacity: fin ? 0.5 : 1 }}>
            <div className="col grow" style={{ gap: 0 }}>
              <span><b>{o.client}</b>: {r.name} <span className="muted" style={{ fontSize: 12 }}>{GRADES[o.min]} 이상</span></span>
              <span className="muted" style={{ fontSize: 11 }}>사례 {payRange(f, o)}</span>
            </div>
            {fin || !grades.length
              ? <button className="btn small primary" disabled>{fin ? '완료' : '물건 없음'}</button>
              : <div className="col" style={{ gap: 4 }}>{grades.map(g => (
                <button key={g} className="btn small primary" onClick={() => {
                  let p = 0;
                  updateSlot(s => { p = deliver(s.meta, i, g); });
                  if (p) { sfx('buy'); toast(`${o.client}에게 ${GRADES[g]} ${eul(r.name)} 건넸다. 사례로 ${tpText(p)}를 받았다.`); }
                }}>{GRADES[g]} 건네기 {tpText(orderPay(f, o, g))}</button>
              ))}</div>}
          </div>
        );
      })}
      <span className="muted" style={{ fontSize: 11 }}>주문은 날마다 바뀌어요. 사례는 건네는 물건의 품질에 따라 달라져요(명품일수록 많이). 수리도 솜씨만큼 사례가 오르고, 조건에 못 미치면 줄어요.</span>
    </div>
  );
}

function SkillTree({ meta, f }: { meta: Meta; f: ForgeState }) {
  const pts = skillPoints(f);
  return (
    <div className="col" style={{ gap: 10 }}>
      <span style={{ fontSize: 13 }}>남은 기술 포인트 <b>{pts}</b> <span className="muted" style={{ fontSize: 12 }}>· 대장장이 등급이 오를 때마다 1포인트 (지금까지 {spentPoints(f) + pts}포인트)</span></span>
      {SKILL_BRANCHES.map(b => (
        <div key={b.name} className="col" style={{ gap: 6 }}>
          <b style={{ fontSize: 13 }}>{b.name}</b>
          {b.skills.map(s => {
            const r = rank(f, s.id), ok = canLearn(f, s), locked = (s.req ?? []).some(q => rank(f, q) === 0);
            return (
              <div key={s.id} className="row" style={{ gap: 8, opacity: locked ? 0.55 : 1, paddingLeft: s.req ? 14 : 0 }}>
                <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
                  <span><b>{s.name}</b> <span style={{ color: 'var(--gold, #c8901c)' }}>{'●'.repeat(r)}{'○'.repeat(s.max - r)}</span></span>
                  <span className="muted" style={{ fontSize: 11 }}>{s.desc}{locked ? ` (먼저: ${s.req!.map(q => b.skills.find(k => k.id === q)!.name).join(', ')})` : ''}</span>
                </div>
                <button className="btn small primary" disabled={!ok} onClick={() => {
                  let done = false;
                  updateSlot(sl => { done = learn(sl.meta, s.id); });
                  if (done) { sfx('level'); toast(`${eul(s.name)} 익혔다!`); }
                }}>{r >= s.max ? '완료' : '배우기'}</button>
              </div>
            );
          })}
        </div>
      ))}
      <button className="btn small" style={{ alignSelf: 'flex-start' }} disabled={!spentPoints(f) || tpOf(meta) < SKILL_RESET_TP} onClick={() => {
        if (!(confirm(`${tpText(SKILL_RESET_TP)}를 내고 배운 기술을 모두 되돌릴까요? 포인트는 그대로 돌려받아요.`))) return;
        let done = false;
        updateSlot(sl => { done = resetSkills(sl.meta); });
        if (done) { sfx('confirm'); toast('기술을 모두 되돌렸다.'); }
      }}>기술 초기화 ({tpText(SKILL_RESET_TP)})</button>
    </div>
  );
}

/** Heat (hold to pump the bellows, keep the fire in the band), hammer (strike on the mark), quench (dip at the right
 * moment). Space / U / the big button. Quality = 30% heat + 50% hammer + 20% quench. */
/** onDone: the piece is finished (settled the moment the grade shows, so a reload cannot re-roll it); onExit: 받기. */
function Minigame({ r: base, f, repair, onDone, onExit }: { r: Recipe; f: ForgeState; repair?: boolean; onDone: (q: number) => void; onExit: () => void }) {
  const [tune] = useState(() => tuning(f));
  const [r] = useState<Recipe>(() => ({ ...base, heat: [Math.max(0, base.heat[0] - tune.heatPad), Math.min(100, base.heat[1] + tune.heatPad)] }));
  const [phase, setPhase] = useState<'heat' | 'hammer' | 'quench' | 'done'>('heat');
  const [, force] = useState(0);
  const st = useRef({ temp: 20, held: false, inBand: 0, firstIn: 0, t: 0, heat: 0, pos: 0, dir: 1, hits: [] as number[], qv: 100, quench: 0, last: '' });
  const press = useRef<(down: boolean) => void>(() => undefined);
  const finish = useRef<() => void>(() => undefined);
  // Effects (pixelfx sheets) over the picture, and the forge's own sounds (forgeFx.ts).
  const stage = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), lcv = useRef<HTMLCanvasElement>(null);
  const fx = useRef<{ list: Playing[]; fire: Playing | null; ix: Record<string, { layers: Playing['layers'] }> | null }>({ list: [], fire: null, ix: null });
  const play = (name: FxName, x: number, y: number, k = 1) => {
    const e = fx.current.ix?.[name];
    if (e) fx.current.list.push({ layers: e.layers, start: performance.now(), x, y, k });
  };
  const shake = () => { const el = stage.current; if (!el) return; el.classList.remove('forge-shake'); void el.offsetWidth; el.classList.add('forge-shake'); };
  const loops = useRef<{ fire?: ReturnType<typeof forgeLoop>; grind?: ReturnType<typeof forgeLoop> }>({});
  const lastBellows = useRef(0);
  useEffect(() => {
    void preloadForgeFx();
    void fxIndex().then(ix => { fx.current.ix = ix; });
    loops.current = repair ? { grind: forgeLoop('grind') } : { fire: forgeLoop('fire') };
    let raf = 0;
    const draw = (now: number) => {
      const c = cv.current, lc = lcv.current, g = c?.getContext('2d'), lg = lc?.getContext('2d');
      if (c && lc && g && lg) {
        g.clearRect(0, 0, c.width, c.height); lg.clearRect(0, 0, lc.width, lc.height);
        const f = fx.current;
        const list = f.fire ? [f.fire, ...f.list] : f.list;
        const left = drawFx(g, lg, list, now);
        f.list = left.filter(p => p !== f.fire);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); loops.current.fire?.stop(); loops.current.grind?.stop(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const s = st.current;
      if (phase === 'heat') {
        s.t += dt;
        s.temp = Math.max(0, Math.min(100, s.temp + (s.held ? 42 : -22) * dt));
        const inside = s.temp >= r.heat[0] && s.temp <= r.heat[1];
        const heatK = s.temp / 100;
        if (!repair) {
          const e = fx.current.ix?.fire;
          if (e && !fx.current.fire) fx.current.fire = { layers: e.layers, start: performance.now(), x: 213, y: 152, k: 1 };
          if (fx.current.fire) { fx.current.fire.k = 0.3 + heatK * 0.45; fx.current.fire.alpha = inside ? 1 : 0.35 + heatK * 0.55; }
          loops.current.fire?.set(0.25 + heatK * 0.75);
        } else loops.current.grind?.set(s.held ? 1 : 0);
        if (inside) { s.inBand += dt; if (!s.firstIn) s.firstIn = s.t; }
        if (s.inBand >= 2) { s.heat = Math.min(1, 2 / Math.max(2, s.t - s.firstIn)); setPhase('hammer'); sfx('confirm'); }
        else if (s.t > 10) { s.heat = (s.inBand / 2) * 0.6; setPhase('hammer'); }
      } else if (phase === 'hammer') {
        if (fx.current.fire) { fx.current.fire = null; loops.current.fire?.set(0.15); loops.current.grind?.set(0); }
        const speed = (0.9 + s.hits.length * 0.12) * tune.hammerSpeed;
        s.pos += s.dir * speed * dt;
        if (s.pos > 1) { s.pos = 1; s.dir = -1; } else if (s.pos < 0) { s.pos = 0; s.dir = 1; }
      } else if (phase === 'quench') {
        s.qv = Math.max(0, s.qv - tune.quenchRate * dt);
        if (s.qv <= 0 && !s.quench) { s.quench = 0.1; s.last = '너무 늦었다…'; play('quench', 220, 108, 0.5); forgeSound('quench', 0.4); setPhase('done'); }
      }
      force(n => n + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    press.current = down => {
      const s = st.current;
      if (phase === 'done') { if (down) finish.current(); return; }
      if (phase === 'heat') {
        if (down && !s.held && !repair && performance.now() - lastBellows.current > 450) { lastBellows.current = performance.now(); forgeSound('bellows'); }
        s.held = down;
      }
      else if (!down) return;
      else if (phase === 'hammer') {
        const d = Math.abs(s.pos - 0.5);
        const v = d < tune.perfect ? 1 : d < 0.15 ? 0.6 : 0.15;
        s.hits.push(v); s.last = v === 1 ? '쾅! 완벽한 타격!' : v > 0.5 ? '깡! 좋은 타격' : '틱… 빗나갔다';
        if (v === 1) { play('perfect', 224, 70, 0.9); forgeSound('clang'); shake(); buzz(35); }
        else if (v > 0.5) { play('good', 224, 70); forgeSound('clank'); buzz(15); }
        else { play('miss', 224, 74); forgeSound('tick'); }
        if (s.hits.length >= r.strikes) { if (repair) { s.quench = 1; setPhase('done'); } else setPhase('quench'); }
      } else if (phase === 'quench') {
        const d = Math.abs(s.qv - 40);
        s.quench = d < 6 + tune.quenchPad ? 1 : d < 15 + tune.quenchPad ? 0.6 : 0.2; s.last = s.quench === 1 ? '치익— 완벽한 담금질!' : s.quench > 0.5 ? '치익— 괜찮은 담금질' : '쉬익… 아쉬운 담금질';
        play('quench', 220, 108, 0.8); forgeSound('quench', 0.6 + s.quench * 0.4); buzz(20);
        setPhase('done');
      }
    };
    return () => cancelAnimationFrame(raf);
  }, [phase, r, tune]);
  useEffect(() => {
    const isKey = (e: KeyboardEvent) => e.key === ' ' || keyOf(e) === keyFor('A') || e.key === 'Enter';
    const kd = (e: KeyboardEvent) => { if (isKey(e) && !e.repeat) { e.preventDefault(); press.current(true); } };
    const ku = (e: KeyboardEvent) => { if (isKey(e)) { e.preventDefault(); press.current(false); } };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);
  const s = st.current;
  const hammer = s.hits.length ? s.hits.reduce((a, b) => a + b, 0) / s.hits.length : 0;
  // A repair is half grinding, half hammering (no quench).
  const q = Math.round(100 * (repair ? 0.5 * s.heat + 0.5 * hammer : 0.3 * s.heat + 0.5 * hammer + 0.2 * s.quench));
  finish.current = onExit;
  const armed = useRef(false);
  const [tongs, setTongs] = useState(false);
  const settled = useRef(false);
  useEffect(() => {
    if (phase !== 'done' || settled.current) return;
    settled.current = true;
    onDone(q);
    const g = gradeOf(q, tune.masterAt);
    setTimeout(() => setTongs(true), 800); // the steam rises from the trough first
    setTimeout(() => { play(`grade${Math.max(0, Math.min(3, g))}` as FxName, 220, 90, g >= 3 ? 1 : 0.9); if (g >= 2) forgeSound('jingle'); else if (g >= 1) forgeSound('clank', 0.5); }, 350);
    if (g >= 3) buzz([30, 40, 60]);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const bar = (v: number, mark?: [number, number], color = 'var(--accent, #d8453b)') => (
    <div style={{ position: 'relative', height: 18, background: 'rgba(0,0,0,.25)', borderRadius: 6, overflow: 'hidden' }}>
      {mark && <div style={{ position: 'absolute', left: mark[0] + '%', width: mark[1] - mark[0] + '%', top: 0, bottom: 0, background: 'rgba(90,200,110,.55)' }} />}
      <div style={{ position: 'absolute', left: `calc(${v}% - 3px)`, width: 6, top: 0, bottom: 0, background: color }} />
    </div>
  );
  const label = { heat: repair ? '1. 날 갈기 — 버튼을 누르고 있으면 날을 숫돌에 댑니다. 초록 구간을 2초 동안 유지하세요.' : '1. 가열 — 버튼을 누르고 있으면 풀무질. 초록 구간에 불을 2초 동안 유지하세요.', hammer: `2. 단조 — 표시가 가운데에 올 때 두드리세요. (${s.hits.length}/${r.strikes})`, quench: '3. 담금질 — 쇠가 식어 초록 구간에 들어올 때 물에 담그세요.', done: '완성!' }[phase];
  return (
    // No way out while it runs (owner's call): the window ends only with 받기 once the piece is done. Every step has the
    // same size, so nothing moves under the player's finger.
    <Modal title={repair ? `수리: ${r.name}` : `대장일: ${r.name}`}>
      <div className="col" style={{ gap: 12, userSelect: 'none', width: 'min(440px, 84vw)' }}>
        <span style={{ fontSize: 13, minHeight: 54 }}>{label}</span>
        <div ref={stage} className="row" style={{ gap: 12, alignItems: 'flex-end', justifyContent: 'center', height: 180, position: 'relative' }}>
          {/* effects: 440x180 canvas pixels over the picture; the light one is added on top (plus-lighter) */}
          <canvas ref={cv} width={440} height={180} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', imageRendering: 'pixelated', zIndex: 1 }} />
          <canvas ref={lcv} width={440} height={180} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', imageRendering: 'pixelated', zIndex: 2, mixBlendMode: 'plus-lighter' }} />
          {phase === 'heat' && <Prop k={repair ? 'grindstone' : 'furnace'} scale={repair ? 4 : 2} />}
          {phase === 'hammer' && <Prop k="anvil" scale={4} />}
          {(phase === 'quench' || (phase === 'done' && !repair && !tongs)) && <Prop k="trough" scale={3} />}
          {phase === 'done' && (repair || tongs) && <Prop k="tongs" scale={3} />}
        </div>
        {/* Every step keeps the same rows (bar, two lines, the button), so the button never moves. */}
        {phase === 'heat' ? bar(s.temp, r.heat) : phase === 'hammer' ? bar(s.pos * 100, [50 - tune.perfect * 100, 50 + tune.perfect * 100], '#f0c05a')
          : phase === 'quench' ? bar(s.qv, [34 - tune.quenchPad, 46 + tune.quenchPad], '#5ad7ff') : <div style={{ height: 18 }} />}
        <div className="col" style={{ gap: 2, minHeight: 44, alignItems: 'center', textAlign: 'center' }}>
          {phase === 'heat' && <span className="muted" style={{ fontSize: 12 }}>{repair ? '날 세우기' : '불 세기'} {Math.round(s.temp)} · 유지 {Math.min(2, s.inBand).toFixed(1)}/2.0초</span>}
          {s.last && <b>{s.last}</b>}
          {phase === 'done' && <span>품질 {q}점 · <b>{GRADES[gradeOf(q, tune.masterAt)]}</b> {stars(gradeOf(q, tune.masterAt))}</span>}
        </div>
        {phase === 'done'
          // 받기 sits where the last step's button was: the click that ends the tap which finished the piece (pointerdown
          // changed the phase) lands on it on touch screens. Only a press that STARTS on 받기 takes the piece.
          ? <button className="btn primary" style={{ padding: '18px 0', fontSize: 18 }}
            onPointerDown={() => { armed.current = true; }} onClick={() => { if (armed.current) onExit(); }}><Kbd k="U" />받기</button>
          : <button className="btn primary" style={{ padding: '18px 0', fontSize: 18 }}
            onPointerDown={e => { e.preventDefault(); press.current(true); }} onPointerUp={() => press.current(false)} onPointerLeave={() => press.current(false)}>
            <Kbd k="Space" />{phase === 'heat' ? (repair ? '날 갈기 (누르고 있기)' : '풀무질 (누르고 있기)') : phase === 'hammer' ? '두드리기' : '담그기'}
          </button>}
      </div>
    </Modal>
  );
}
