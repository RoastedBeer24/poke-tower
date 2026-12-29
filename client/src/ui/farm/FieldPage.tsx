// 관리 모드 「농사」: the zones and their lines as they stand now, and the settings of the lines chosen (one, several, a zone, all of them).
import { useState } from 'react';
import { CROPS, CROP_IDS, FERTS, SEASON_KO, inSeason, seasonAt, seasonOfDay, dayOf, type CropId } from '../../game/home';
import { LINE_CELLS, ZONES, ZONE_LINES, linesOf, lvOf, openZones, zoneName } from '../../game/farm/build';
import { MUSHY, cellsOf, cropOf, lineAt, newLine, seedCost, stageMs, under, varOf } from '../../game/farm/engine';
import { buyFert, buySeed, farmRanks, levelOf, linesFor, openZone } from '../../game/farm/farm';
import { traitText } from '../../game/farm/breed';
import { cropWorth } from '../../game/farm/advise';
import { linesText, seedName } from '../../game/farm/orders';
import { tpText } from '../../game/tp';
import type { Cell, FarmSave, Line, SeedId, ZoneId } from '../../game/farm/types';
import { QtyGo, QtyInput, canBuy } from '../components/QtyInput';
import { Head, MonPic, Pick, Row, SeedPic, act, buy, durText, monName, setCfg, useFarmNow } from './kit';

const STATE = ['빈 땅', '갈아 둔 땅', '자라는 중', '물이 필요함', '다 자람'];
type Sel = { z: ZoneId; l: number }[];
/** How far a line's cells are, as six small marks. */
function Cells({ f, z, l, now }: { f: FarmSave; z: ZoneId; l: number; now: number }) {
  const list = cellsOf(f, z).slice(l * LINE_CELLS, (l + 1) * LINE_CELLS);
  return <span className="fm-cells">{list.map((c, i) => <i key={i} className={`c${c.s}`} title={`${c.c ? `${CROPS[c.c].name} · ` : ''}${STATE[c.s]}${c.s === 2 && c.u ? ` (${durText(c.u - now)} 뒤 물 주기)` : ''}`} style={c.s === 2 ? { ['--g' as string]: `${25 + 25 * (c.st ?? 0)}%` } : undefined} />)}</span>;
}
/** When the first cell of a line will be ripe. */
function ripeIn(f: FarmSave, z: ZoneId, l: number, now: number, sk: Record<string, number>): number | null {
  let best: number | null = null;
  for (const c of cellsOf(f, z).slice(l * LINE_CELLS, (l + 1) * LINE_CELLS) as Cell[]) { if (c.s !== 2 && c.s !== 3) continue; const one = stageMs(f, z, c, now, sk), left = c.r ? 0 : 2 - (c.st ?? 0), t = (c.s === 2 ? Math.max(0, (c.u ?? now) - now) : one) + left * one; if (best === null || t < best) best = t; }
  return best;
}

export function FieldPage({ start }: { start?: ZoneId }) {
  const { meta, f } = useFarmNow(), sk = farmRanks(meta), now = Date.now(), zones = openZones(f);
  const [sel, setSel] = useState<Sel>(() => [{ z: start && zones.includes(start) ? start : zones[0]!, l: 0 }]);
  const list = sel.filter(s => s.l < linesOf(f, s.z)), has = (z: ZoneId, l: number) => list.some(s => s.z === z && s.l === l);
  const tap = (z: ZoneId, l: number, more: boolean) => setSel(more ? (has(z, l) && list.length > 1 ? list.filter(s => !(s.z === z && s.l === l)) : [...list, { z, l }]) : [{ z, l }]);
  const whole = (z: ZoneId, more: boolean) => { const all = Array.from({ length: linesOf(f, z) }, (_, l) => ({ z, l })); setSel(more ? [...list.filter(s => s.z !== z), ...all] : all); };
  const next = ZONES[f.zones];
  return (
    <div className="fm-field">
      <div className="fm-zones">
        <div className="fm-tools"><span className="muted">줄을 눌러 고르고, Shift를 누른 채 누르면 여러 줄을 함께 바꿔요.</span><button className="btn small" onClick={() => setSel(zones.flatMap(z => Array.from({ length: linesOf(f, z) }, (_, l) => ({ z, l }))))}>모두 고르기</button></div>
        {zones.map(z => (
          <section key={z} className="fm-zone">
            <button type="button" className="fm-zname" onClick={e => whole(z, e.shiftKey)}>{z === 'green' ? '🏠' : z === 'mush' ? '🍄' : '🌾'} {zoneName(z)}</button>
            {Array.from({ length: linesOf(f, z) }, (_, l) => {
              const L = lineAt(f.cfg, z, l), cur = cellsOf(f, z).slice(l * LINE_CELLS, (l + 1) * LINE_CELLS).find(c => c.c), r = ripeIn(f, z, l, now, sk);
              const ripe = cellsOf(f, z).slice(l * LINE_CELLS, (l + 1) * LINE_CELLS).some(c => c.s === 4);
              return (
                <button key={l} type="button" className={'fm-line' + (has(z, l) ? ' on' : '')} aria-pressed={has(z, l)} onClick={e => tap(z, l, e.shiftKey || e.ctrlKey || e.metaKey)}>
                  <b>{l + 1}</b>
                  <span className="fm-crops">{L.c.length ? L.c.slice(0, 4).map(s => <SeedPic key={s} f={f} s={s} size={22} />) : <i className="muted">쉬는 중</i>}{L.c.length > 4 && <small>+{L.c.length - 4}</small>}</span>
                  <Cells f={f} z={z} l={l} now={now} />
                  <small className="fm-when">{ripe ? <em>수확 중</em> : cur && r !== null ? `${durText(r)} 뒤` : L.c.length ? '준비 중' : ''}</small>
                </button>
              );
            })}
          </section>
        ))}
        {next && <button className="fm-next" disabled={levelOf(f) < next.level} onClick={() => void buy(`${f.zones + 1}구역을 열까요?`, next.price, openZone, `${f.zones + 1}구역을 열었어요!`)}>🚧 {f.zones + 1}구역 {levelOf(f) < next.level ? `농사 레벨 ${next.level}에 열 수 있어요` : `열기 · ${tpText(next.price)}`}</button>}
      </div>
      <div className="fm-side">{list.length ? <LineCard key={list.map(s => s.z + s.l).join()} sel={list} /> : null}<Seeds /></div>
    </div>
  );
}

const nameOf = (sel: Sel) => [...new Set(sel.map(s => s.z))].map(z => linesText(z, sel.filter(s => s.z === z).map(s => s.l).sort())).join(' · ');
/** The settings of the chosen lines (what differs among them is shown as the first one's; a change goes to all). */
function LineCard({ sel }: { sel: Sel }) {
  const { meta, f } = useFarmNow(), L = lineAt(f.cfg, sel[0]!.z, sel[0]!.l), sea = seasonAt(), mush = sel.every(s => s.z === 'mush'), anyMush = sel.some(s => s.z === 'mush');
  const [open, setOpen] = useState(false), [sort, setSort] = useState<'worth' | 'fast' | 'name'>('worth'), [all, setAll] = useState(false);
  const set = (p: Partial<Line>, done?: string) => setCfg((_, x) => { for (const s of sel) { const ls = linesFor(x, s.z); ls[s.l] = { ...newLine(), ...ls[s.l], ...p }; } }, done);
  const toggle = (s: SeedId) => set({ c: L.c.includes(s) ? L.c.filter(x => x !== s) : L.m === 'fixed' && L.c.length ? [s] : [...L.c, s].slice(0, 8) });
  const sk = farmRanks(meta), day = dayOf(Date.now()), worth = (c: CropId) => cropWorth(c, sel[0]!.z, day, seedCost(c, sk)).land;
  const seeds: SeedId[] = [...f.vars.map(v => `v:${v.id}` as const), ...CROP_IDS.filter(c => !CROPS[c].mutant || (f.seeds[c] ?? 0) > 0)].filter(s => { const c = cropOf(f, s)!; return (!anyMush || MUSHY.has(c)) && (all || under(sel[0]!.z) || inSeason(c, sea) || L.c.includes(s) || s.startsWith('v:')); });
  seeds.sort((a, b) => { const x = cropOf(f, a)!, y = cropOf(f, b)!; return Number(b.startsWith('v:')) - Number(a.startsWith('v:')) || (sort === 'name' ? CROPS[x].name.localeCompare(CROPS[y].name) : sort === 'fast' ? CROPS[x].hours - CROPS[y].hours : worth(y) - worth(x)); });
  const crew = f.crew.map(w => meta.storage?.mons.find(m => m.uid === w.u)).filter(m => !!m);
  const now = (k: 'pick' | 'clear') => act(m => { const x = m.farm!; for (const s of sel) if (!x.now.some(n => n.z === s.z && n.l === s.l && n.k === k)) x.now.push({ ...s, k }); }, k === 'pick' ? '일꾼들에게 바로 거두라고 했어요.' : '일꾼들에게 갈아엎으라고 했어요.');
  return (
    <div className="fm-card">
      <Head t={nameOf(sel)} sub={L.c.length ? L.c.map(s => seedName(f, s)).join(' → ') : '심을 작물을 고르면 일꾼이 농사를 시작해요.'} />
      <div className="fm-tools">
        <Pick small v={sort} set={setSort} list={[['worth', '값 순', '이 땅에서 한 시간에 버는 값'], ['fast', '빠른 순'], ['name', '이름 순']]} />
        {!mush && <label className="fm-check"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} />제철 아닌 것도</label>}
        <button className="btn small" disabled={!L.c.length} onClick={() => set({ c: [] })}>쉬게 하기</button>
      </div>
      <div className="fm-seeds">
        {seeds.map(s => { const c = cropOf(f, s)!, v = varOf(f, s), on = L.c.indexOf(s); return (
          <button key={s} type="button" className={on >= 0 ? 'on' : ''} aria-pressed={on >= 0} onClick={() => toggle(s)} title={v ? traitText(v) : `${CROPS[c].seasons.map(x => SEASON_KO[x]).join(' · ')} 제철 · ${CROPS[c].hours}시간`}>
            <SeedPic f={f} s={s} /><span>{seedName(f, s)}</span><small className="num">{f.seeds[s] ?? 0}개{!v && inSeason(c, sea) ? ' · 제철' : ''}</small>{on >= 0 && L.c.length > 1 && <em>{on + 1}</em>}
          </button>); })}
      </div>
      <Row l="심는 방법"><Pick v={L.m} set={m => set({ m, ...(m === 'fixed' ? { c: L.c.slice(0, 1) } : {}) })} list={[['fixed', '한 작물만'], ['turn', '차례로', '거둘 때마다 다음 작물로 바꿔 심어요'], ['season', '제철에 맞춰', '고른 작물 가운데 지금 제철인 것을 심어요']]} /></Row>
      <Row l="목표 수량" tip="창고에 그만큼 있으면 멈추거나, 모두 그만큼 거두면 멈춰요."><Pick v={L.goal.k} set={k => set({ goal: k === 'none' ? { k } : { k, n: L.goal.k === 'none' ? 50 : L.goal.n } })} list={[['none', '없음'], ['stock', '재고 유지'], ['total', '모두 거두면']]} />{L.goal.k !== 'none' && <QtyInput value={L.goal.n} max={9999} step={10} maxButton={false} unit="개" set={n => set({ goal: { ...(L.goal as { k: 'stock' }), n } })} />}</Row>
      <Row l="거둔 뒤"><Pick v={L.to} set={to => set({ to })} list={[['farm', '농사 창고로'], ['ship', '바로 출하 창고로']]} /></Row>
      <Row l="비료"><Pick v={L.f} set={x => set({ f: x })} list={[['none', '안 씀'], ['basic', '기본'], ['deluxe', '고급'], ['dear', '비싼 작물만', '비싼 작물에만 고급 비료를 써요']]} /></Row>
      <button type="button" className="fm-more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '▾' : '▸'} 자세한 설정</button>
      {open && <>
        <Row l="우선순위" tip="일꾼이 모자랄 때 어느 줄부터 돌볼지 정해요."><Pick v={L.pri} set={pri => set({ pri })} list={[[0, '낮음'], [1, '보통'], [2, '높음']]} /></Row>
        <Row l="목표를 채우면"><Pick v={L.at} set={at => set({ at })} list={[['next', '다음 작물'], ['keep', '계속 심기'], ['rest', '쉬기']]} /></Row>
        <Row l="씨앗이 없으면" tip="자동 구매는 하루 예산 안에서만 해요."><Pick v={L.no} set={no => set({ no, ...(no === 'alt' && !L.alt ? { alt: 'potato' as const } : {}) })} list={[['buy', '자동으로 사기'], ['alt', '다른 작물'], ['rest', '쉬기']]} />{L.no === 'alt' && <select value={L.alt ?? ''} onChange={e => set({ alt: e.target.value as SeedId })}>{seeds.map(s => <option key={s} value={s}>{seedName(f, s)}</option>)}</select>}</Row>
        {!mush && <Row l="제철이 지나면"><Pick v={L.off} set={off => set({ off })} list={[['swap', '거둔 뒤 바꾸기'], ['keep', '계속'], ['now', '바로 갈아엎기']]} /></Row>}
        <Row l="거두는 때"><Pick v={L.pick} set={pick => set({ pick })} list={[['ripe', '익는 대로'], ['batch', '한꺼번에', '줄이 다 익으면 거둬요'], ['hand', '시킬 때만']]} /></Row>
        <Row l="맡는 일꾼" tip="아무도 고르지 않으면 모두가 돌봐요."><span className="fm-mons">{crew.map(m => { const on = !!L.only?.includes(m.uid); return <button key={m.uid} type="button" className={on ? 'on' : ''} aria-pressed={on} title={monName(m)} onClick={() => { const only = on ? (L.only ?? []).filter(u => u !== m.uid) : [...(L.only ?? []), m.uid]; set({ only: only.length ? only : undefined }); }}><MonPic sp={m.species} size={30} /></button>; })}{!crew.length && <i className="muted">일꾼이 없어요</i>}</span></Row>
      </>}
      <div className="fm-foot"><button className="btn small" onClick={() => now('pick')}>지금 거두기</button><button className="btn small" onClick={() => now('clear')}>갈아엎기</button><i className="muted">{sel.length > 1 ? `${sel.length}줄을 함께 바꿔요` : ''}</i></div>
    </div>
  );
}

/** Seeds and fertilizer: what there is, buying, buying by itself. */
function Seeds() {
  const { meta, f } = useFarmNow(), sk = farmRanks(meta), sea = seasonOfDay(dayOf(Date.now())), [q, setQ] = useState(''), used = new Set(Object.values(f.cfg.lines).flatMap(l => (l ?? []).flatMap(x => x.c)));
  const crops = CROP_IDS.filter(c => !CROPS[c].mutant && (!q ? used.has(c) || (f.seeds[c] ?? 0) > 0 || inSeason(c, sea) : CROPS[c].name.includes(q))).sort((a, b) => Number(used.has(b)) - Number(used.has(a)) || seedCost(a, sk) - seedCost(b, sk));
  return (
    <div className="fm-card">
      <Head t="씨앗과 비료" sub="레벨에 상관없이 모두 살 수 있어요. 산 씨앗은 농사 창고에 들어가요."><input className="fm-find" value={q} onChange={e => setQ(e.target.value)} placeholder="작물 찾기" /></Head>
      <Row l="하루 자동 구매" tip="씨앗이 떨어진 줄이 스스로 씨앗을 사는 데 쓰는 하루 한도예요. 0이면 사지 않아요."><QtyInput value={f.cfg.budget} min={0} max={100_000} step={500} width={84} unit="TP" maxButton={false} set={n => setCfg(c => { c.budget = n; })} /><span className="muted num">오늘 {f.auto.d === dayOf(f.t) ? f.auto.tp.toLocaleString() : 0} TP 씀</span></Row>
      <div className="fm-shop">
        {crops.map(c => { const cost = seedCost(c, sk); return <div key={c}><SeedPic f={f} s={c} /><span className="grow"><b>{CROPS[c].name}</b><small>{CROPS[c].seasons.length > 3 ? '언제나' : CROPS[c].seasons.map(s => SEASON_KO[s]).join('·')} · {CROPS[c].hours}시간 · 가진 것 {f.seeds[c] ?? 0}</small></span><QtyGo max={canBuy(meta.tp ?? 0, cost)} width={44} label={n => tpText(cost * n)} disabled={n => (meta.tp ?? 0) < cost * n} onGo={n => act(m => buySeed(m, c, n), undefined, 'buy')} /></div>; })}
        {(['basic', 'deluxe'] as const).map(k => { const cost = Math.round(FERTS[k].price * (1 - 0.08 * (sk.seeds ?? 0))); return <div key={k}><img src={`${import.meta.env.BASE_URL}home/items/fert_${k}.png`} alt="" width={26} height={26} className="px" /><span className="grow"><b>{FERTS[k].name}</b><small>별 등급이 잘 나와요 · 가진 것 {f.fert[k] ?? 0}</small></span><QtyGo max={canBuy(meta.tp ?? 0, cost)} width={44} label={n => tpText(cost * n)} disabled={n => (meta.tp ?? 0) < cost * n} onGo={n => act(m => buyFert(m, k, n), undefined, 'buy')} /></div>; })}
      </div>
      {!lvOf(f, 'compost') && <span className="muted">퇴비장을 지으면 시든 작물로 비료를 직접 만들 수 있어요.</span>}
    </div>
  );
}
export { ZONE_LINES };
