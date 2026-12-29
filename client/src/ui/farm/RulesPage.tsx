// 관리 모드 「규칙 · 일정」: 조건 규칙 (while this is so, do that), 일정 (from that day on), 씨앗 자동 구매 and 프리셋.
import { useState } from 'react';
import { CROPS, CROP_IDS, GOOD_IDS, GOOD_NAME, SEASON_KO, dayOf, type CropId, type GoodId } from '../../game/home';
import { linesOf, openZones, zoneName } from '../../game/farm/build';
import { newLine } from '../../game/farm/engine';
import { PRESETS_MAX, lineText, linesText, newId, savePreset, seedName, thenText, usePreset, whenText } from '../../game/farm/orders';
import { JOBS, JOB_IDS } from '../../game/farm/work';
import type { Rule, SeedId, Then, When, ZoneId } from '../../game/farm/types';
import { tpText } from '../../game/tp';
import { QtyInput } from '../components/QtyInput';
import { askLine, askYes } from '../ask';
import { Head, Pick, Row, SeedPic, act, dayText, setBy, setCfg, useFarmNow } from './kit';

const Sel = <T extends string>({ v, set, list }: { v: T; set: (v: T) => void; list: readonly (readonly [T, string])[] }) => <select className="fm-sel" value={v} onChange={e => set(e.target.value as T)}>{list.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
const goods = GOOD_IDS.map(g => [g, GOOD_NAME[g]] as const);
const OP = [['<', '적으면'], ['>', '많으면']] as const, OPP = [['<', '낮으면'], ['>', '높으면']] as const;
const WHENS: Record<When['k'], [string, () => When]> = {
  stock: ['재고', () => ({ k: 'stock', g: 'leek', op: '<', n: 20 })], price: ['시세', () => ({ k: 'price', g: 'leek', op: '>', n: 110 })], weather: ['날씨', () => ({ k: 'weather', w: 'rain' })],
  full: ['창고가 찬 정도', () => ({ k: 'full', s: 'farm', n: 80 })], energy: ['일꾼 기운', () => ({ k: 'energy', n: 25 })], season: ['계절', () => ({ k: 'season', s: 'winter' })], hour: ['시간', () => ({ k: 'hour', a: 9, b: 18 })],
};
const THENS: Record<Then['k'], [string, () => Then]> = {
  line: ['라인에 심기', () => ({ k: 'line', z: 'z0', l: [0], c: 'leek' })], rest: ['라인 쉬게 하기', () => ({ k: 'rest', z: 'z0', l: [0] })], boost: ['일을 가장 먼저', () => ({ k: 'boost', j: 'carry' })], job: ['일을 멈추기', () => ({ k: 'job', j: 'water', on: false })],
  ship: ['더 많이 팔기', () => ({ k: 'ship', g: 'cheap', keep: 0 })], craft: ['가공 라인 켜고 끄기', () => ({ k: 'craft', n: 0, on: true })],
};
export function RulesPage() {
  const { f } = useFarmNow(), [edit, setEdit] = useState<Rule | null>(null), [plan, setPlan] = useState(false), rs = f.cfg.rules;
  const move = (i: number, d: number) => setCfg(c => { const [r] = c.rules.splice(i, 1); c.rules.splice(i + d, 0, r!); });
  return (
    <div className="fm-two">
      <div className="col" style={{ gap: 12 }}>
        <div className="fm-card">
          <Head t={`조건 규칙 ${rs.length} / 20`} sub="조건이 맞는 동안만 다른 설정보다 먼저 지켜져요. 겹치면 위에 있는 규칙이 이겨요."><button className="btn small primary" disabled={rs.length >= 20} onClick={() => setEdit({ id: newId(), on: true, if: WHENS.stock[1](), do: THENS.boost[1]() })}>규칙 만들기</button></Head>
          {rs.map((r, i) => <div key={r.id} className={'fm-rule' + (r.on ? '' : ' off') + (f.on.includes(r.id) ? ' now' : '')}>
            <button type="button" className="grow" onClick={() => setEdit(structuredClone(r))}><b>{whenText(r.if)}</b><span>{thenText(f, r.do)}</span></button>
            {f.on.includes(r.id) && <em>지금 적용 중</em>}
            <span className="row" style={{ gap: 4 }}><button className="btn small" disabled={!i} onClick={() => move(i, -1)} aria-label="위로">↑</button><button className="btn small" disabled={i === rs.length - 1} onClick={() => move(i, 1)} aria-label="아래로">↓</button><button className="btn small" onClick={() => setCfg(c => { c.rules[i]!.on = !c.rules[i]!.on; })}>{r.on ? '끄기' : '켜기'}</button><button className="btn small" onClick={() => setBy({ k: 'norule', id: r.id })}>지우기</button></span>
          </div>)}
          {!rs.length && !edit && <p className="muted">예를 들면 「비가 오는 날이면 물 주기 멈추기」, 「대파 재고가 20개보다 적으면 1구역에 대파 심기」처럼 쓸 수 있어요.</p>}
        </div>
        {edit && <RuleForm r={edit} set={setEdit} onDone={() => { if (setBy({ k: 'rule', rule: edit }, '규칙을 저장했어요.')) setEdit(null); }} onClose={() => setEdit(null)} />}
        <div className="fm-card">
          <Head t="일정" sub="그날이 되면 라인의 설정을 바꿔요. 계절이 바뀌는 날에 맞춰 두면 편해요."><button className="btn small primary" onClick={() => setPlan(!plan)}>{plan ? '닫기' : '일정 넣기'}</button></Head>
          {plan && <PlanForm onDone={() => setPlan(false)} />}
          {f.cfg.plans.map(p => <div key={p.id} className="fm-rule"><span className="grow"><b>{dayText(p.d)} · {linesText(p.z, p.l)}</b><span>{lineText(f, p.set)}</span></span><button className="btn small" onClick={() => setBy({ k: 'noplan', id: p.id })}>지우기</button></div>)}
          {!f.cfg.plans.length && !plan && <p className="muted">넣어 둔 일정이 없어요.</p>}
        </div>
      </div>
      <div className="col" style={{ gap: 12 }}><AutoBuy /><Presets /></div>
    </div>
  );
}
function Lines({ z, l, set }: { z: ZoneId; l: number[]; set: (z: ZoneId, l: number[]) => void }) {
  const { f } = useFarmNow(), zs = openZones(f), at = zs.includes(z) ? z : zs[0]!;
  return <span className="fm-lines"><Sel v={at} set={x => set(x, l)} list={zs.map(x => [x, zoneName(x)] as const)} /><span className="fm-grades">{Array.from({ length: linesOf(f, at) }, (_, i) => <button key={i} type="button" className={l.includes(i) ? 'on' : ''} aria-pressed={l.includes(i)} onClick={() => set(at, l.includes(i) ? l.filter(x => x !== i) : [...l, i].sort())}>{i + 1}번</button>)}</span></span>;
}
function Seeds({ v, set }: { v: SeedId; set: (s: SeedId) => void }) { const { f } = useFarmNow(); return <span className="row" style={{ gap: 6 }}><SeedPic f={f} s={v} size={22} /><Sel v={v} set={set} list={[...CROP_IDS.filter(c => !CROPS[c].mutant).map(c => [c as SeedId, CROPS[c].name] as const), ...f.vars.map(x => [`v:${x.id}` as SeedId, `✦ ${x.name}`] as const)]} /></span>; }
function RuleForm({ r, set, onDone, onClose }: { r: Rule; set: (r: Rule) => void; onDone: () => void; onClose: () => void }) {
  const { f } = useFarmNow(), w = r.if, d = r.do, W = (p: object) => set({ ...r, if: { ...w, ...p } as When }), D = (p: object) => set({ ...r, do: { ...d, ...p } as Then });
  return (
    <div className="fm-card fm-form">
      <Head t="규칙 만들기" sub={<b>{whenText(w)} {thenText(f, d)}</b>} />
      <Row l="조건"><Sel v={w.k} set={k => set({ ...r, if: WHENS[k][1]() })} list={(Object.keys(WHENS) as When['k'][]).map(k => [k, WHENS[k][0]] as const)} />
        {(w.k === 'stock' || w.k === 'price') && <><Sel v={w.g} set={g => W({ g })} list={goods} /><QtyInput value={w.n} min={w.k === 'price' ? 40 : 0} max={w.k === 'price' ? 200 : 9999} step={5} unit={w.k === 'price' ? '%보다' : '개보다'} maxButton={false} set={n => W({ n })} /><Sel v={w.op} set={op => W({ op })} list={w.k === 'price' ? OPP : OP} /></>}
        {w.k === 'weather' && <Pick v={w.w} set={x => W({ w: x })} list={[['rain', '비'], ['snow', '눈'], ['clear', '맑음']]} />}
        {w.k === 'full' && <><Pick v={w.s} set={s => W({ s })} list={[['farm', '농사 창고'], ['ship', '출하 창고']]} /><QtyInput value={w.n} min={10} max={100} step={5} unit="% 넘으면" maxButton={false} set={n => W({ n })} /></>}
        {w.k === 'energy' && <QtyInput value={w.n} min={5} max={95} step={5} unit="보다 낮은 일꾼이 있으면" maxButton={false} set={n => W({ n })} />}
        {w.k === 'season' && <Pick v={w.s} set={s => W({ s })} list={(['spring', 'summer', 'autumn', 'winter'] as const).map(s => [s, SEASON_KO[s]] as const)} />}
        {w.k === 'hour' && <><QtyInput value={w.a} min={0} max={23} unit="시부터" maxButton={false} set={a => W({ a })} /><QtyInput value={w.b} min={0} max={24} unit="시까지" maxButton={false} set={b => W({ b })} /></>}
      </Row>
      <Row l="할 일"><Sel v={d.k} set={k => set({ ...r, do: THENS[k][1]() })} list={(Object.keys(THENS) as Then['k'][]).map(k => [k, THENS[k][0]] as const)} />
        {(d.k === 'line' || d.k === 'rest') && <Lines z={d.z} l={d.l} set={(z, l) => D({ z, l })} />}{d.k === 'line' && <Seeds v={d.c} set={c => D({ c })} />}
        {(d.k === 'job' || d.k === 'boost') && <Sel v={d.j} set={j => D({ j })} list={JOB_IDS.map(j => [j, JOBS[j].ko] as const)} />}
        {d.k === 'ship' && <><Sel v={d.g} set={g => D({ g })} list={[['cheap' as GoodId | 'cheap', '값싼 물건 모두'], ...goods]} /><QtyInput value={d.keep} max={9999} step={5} unit="개만 남기기" maxButton={false} set={keep => D({ keep })} /></>}
        {d.k === 'craft' && <><QtyInput value={d.n + 1} min={1} max={6} unit="번 라인" maxButton={false} set={n => D({ n: n - 1 })} /><Pick v={d.on ? 1 : 0} set={v => D({ on: !!v })} list={[[1, '켜기'], [0, '끄기']]} /></>}
      </Row>
      <div className="fm-foot"><button className="btn" onClick={onClose}>취소</button><button className="btn primary" disabled={(d.k === 'line' || d.k === 'rest') && !d.l.length} onClick={onDone}>저장</button></div>
    </div>
  );
}
function PlanForm({ onDone }: { onDone: () => void }) {
  const { f } = useFarmNow(), now = dayOf(f.t), [d, setD] = useState(7), [z, setZ] = useState<ZoneId>('z0'), [l, setL] = useState<number[]>([0]), [c, setC] = useState<SeedId>('leek');
  return <div className="fm-form">
    <Row l="언제"><QtyInput value={d} min={1} max={60} unit={`일 뒤 (${dayText(now + d)})`} maxButton={false} set={setD} /></Row>
    <Row l="어디에"><Lines z={z} l={l} set={(a, b) => { setZ(a); setL(b); }} /></Row>
    <Row l="심을 작물"><Seeds v={c} set={setC} /></Row>
    <div className="fm-foot"><button className="btn primary" disabled={!l.length} onClick={() => { if (setBy({ k: 'plan', d: now + d, z, l, set: { ...newLine(), c: [c] } }, '일정을 넣었어요.')) onDone(); }}>이 일정 넣기</button></div>
  </div>;
}
function AutoBuy() {
  const { f } = useFarmNow(), [c, setC] = useState<CropId>('leek'), list = Object.entries(f.cfg.buy) as [CropId, { at: number; to: number }][];
  return (
    <div className="fm-card">
      <Head t="씨앗 자동 구매" sub={`오늘 ${tpText(f.auto.d === dayOf(f.t) ? f.auto.tp : 0)} 썼어요. 예산을 넘는 구매는 하지 않아요.`} />
      <Row l="하루 예산"><QtyInput value={f.cfg.budget} min={0} max={200_000} step={500} width={84} unit="TP" maxButton={false} set={tp => setCfg(x => { x.budget = tp; })} /></Row>
      {list.map(([k, r]) => <Row key={k} l={CROPS[k].name}><QtyInput value={r.at} max={999} step={5} unit="개보다 적으면" maxButton={false} set={at => setCfg(x => { x.buy[k] = { ...r, at }; })} /><QtyInput value={r.to} min={1} max={999} step={5} unit="개까지" maxButton={false} set={to => setCfg(x => { x.buy[k] = { ...r, to }; })} /><button className="btn small" onClick={() => setCfg(x => { delete x.buy[k]; })}>지우기</button></Row>)}
      <div className="fm-foot"><Sel v={c} set={setC} list={CROP_IDS.filter(x => !CROPS[x].mutant && !f.cfg.buy[x]).map(x => [x, CROPS[x].name] as const)} /><button className="btn small" disabled={!!f.cfg.buy[c]} onClick={() => setBy({ k: 'stockup', c, at: 12, to: 48 })}>채워 둘 씨앗 더하기</button></div>
    </div>
  );
}
function Presets() {
  const { f } = useFarmNow();
  return (
    <div className="fm-card">
      <Head t={`프리셋 ${f.presets.length} / ${PRESETS_MAX}`} sub="라인, 가공, 출하 규칙, 일꾼 설정까지 통째로 담아 두어요."><button className="btn small primary" disabled={f.presets.length >= PRESETS_MAX} onClick={async () => { const n = await askLine('프리셋 이름을 지어 주세요.', `설정 ${f.presets.length + 1}`, 16); if (n?.trim()) act(m => savePreset(m.farm!, n, Date.now()), '지금 설정을 담았어요.', 'confirm'); }}>지금 설정 담기</button></Head>
      {f.presets.map(p => <div key={p.id} className="fm-rule"><span className="grow"><b>{p.name}</b><span>{new Date(p.at).getMonth() + 1}월 {new Date(p.at).getDate()}일에 담음</span></span><button className="btn small primary" onClick={async () => { if (await askYes(`「${p.name}」 설정으로 바꿀까요? 되돌리기로 돌아올 수 있어요.`)) act(m => usePreset(m, p.id), `「${p.name}」 설정으로 바꿨어요.`, 'confirm'); }}>쓰기</button><button className="btn small" onClick={async () => { if (await askYes(`「${p.name}」 프리셋을 지울까요?`)) act(m => { m.farm!.presets = m.farm!.presets.filter(x => x.id !== p.id); m.farm!.act = Math.max(m.farm!.act ?? 0, m.farm!.t); }); }}>지우기</button></div>)}
    </div>
  );
}
export { seedName };
