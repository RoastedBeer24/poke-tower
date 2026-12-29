// 관리 모드 「상담」: what holds the farm back, and plans for an aim worked out by running the farm ahead (game/farm/advise.ts). The talk with the API is FarmTalk.
import { Suspense, lazy, useRef, useState } from 'react';
import { AIMS, advise, diagnose, type Advice, type Aim, type Outcome } from '../../game/farm/advise';
import { orderText, applyCfg, cleanOrder, doOrder, remember, type Order } from '../../game/farm/orders';
import { changed, farmOf } from '../../game/farm/farm';
import { log } from '../../game/farm/engine';
import { sfx } from '../audio';
import { Bar, Head, act, useFarmNow, type Page } from './kit';

const FarmTalk = lazy(() => import('./FarmTalk').then(m => ({ default: m.FarmTalk })));
const GO: Record<string, Page> = { crew: 'crew', build: 'build', seeds: 'field', lines: 'field', ship: 'store', barn: 'barn' };
/** Do a list of settings as one step of 되돌리기. */
export const doOrders = (list: Order[], what: string) => act(m => { const f = farmOf(m); let n = 0; remember(f); for (const o of list) { const r = cleanOrder(m, o); if ('ok' in r) { f.cfg = applyCfg(f.cfg, r.ok); n++; } } if (!n) return '지금은 할 수 있는 지시가 없어요.'; log(f, f.t, 'order', what, undefined, n); changed(f); }, '지시대로 바꿨어요. 되돌리기로 돌아올 수 있어요.', 'confirm');
export function AdvicePage({ go }: { go: (p: Page) => void }) {
  const { meta, f } = useFarmNow(), [talk, setTalk] = useState(false), [r, setR] = useState<Advice | null>(null), [busy, setBusy] = useState<number | null>(null), run = useRef(0);
  const tips = diagnoseOnce(meta, f.act ?? 0, f.hour);
  const ask = async (aim: Aim) => { const me = ++run.current; sfx('select'); setBusy(0); setR(null); const a = await advise(meta, aim, async (n, all) => { setBusy((n + 0.3) / all); await new Promise(ok => setTimeout(ok, 30)); }); if (me === run.current) { setR(a); setBusy(null); } };
  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="fm-tools"><span className="fm-pick"><button type="button" className={talk ? '' : 'on'} onClick={() => setTalk(false)}>기본 상담</button><button type="button" className={talk ? 'on' : ''} onClick={() => setTalk(true)}>AI 상담</button></span></div>
      {talk ? <Suspense fallback={<p className="muted">불러오는 중...</p>}><FarmTalk /></Suspense> : (
        <div className="fm-two">
          <div className="fm-card">
            <Head t="지금 농장은" sub="걸리는 것부터 차례로 보여요." />
            {tips.map(t => <div key={t.id} className={`fm-tip b${t.bad}`}><span className="grow">{t.text}</span>{t.orders?.length ? <button className="btn small primary" title={t.orders.map(o => orderText(meta, o)).join('\n')} onClick={() => { if (t.orders!.every(o => cleanOrder(meta, o) && !['buy', 'build', 'zone', 'assign', 'cellar', 'pelipper', 'now'].includes(o.k))) doOrders(t.orders!, '기본 상담'); else act(m => { for (const o of t.orders!) { const d = doOrder(m, o); if (!d.ok) return d.why; } }, '지시대로 했어요.', 'confirm'); }}>고치기</button> : t.go ? <button className="btn small" onClick={() => go(GO[t.go!]!)}>보러 가기</button> : null}</div>)}
            {!tips.length && <p>막힌 곳이 없어요. 잘 돌아가고 있어요!</p>}
          </div>
          <div className="fm-card">
            <Head t="목표에 맞춰 다시 짜기" sub="여러 방법으로 며칠 앞까지 미리 돌려 보고 가장 나은 것을 골라요." />
            <div className="fm-aims">{(Object.keys(AIMS) as Aim[]).map(a => <button key={a} type="button" className={r?.aim === a ? 'on' : ''} disabled={busy !== null} onClick={() => void ask(a)}><b>{AIMS[a].ko}</b><small>{AIMS[a].what}</small></button>)}</div>
            {busy !== null && <p>미리 돌려 보는 중... <Bar v={busy} tone="good" /></p>}
            {r && <Plan r={r} orders={r.orders} onDone={() => setR(null)} />}
          </div>
        </div>)}
    </div>
  );
}
let last: { k: string; r: ReturnType<typeof diagnose> } | null = null;
/** Running two days ahead is not free: once per change of the settings and hour. */
function diagnoseOnce(meta: Parameters<typeof diagnose>[0], a: number, h: number) { const k = `${a}:${h}`; if (last?.k !== k) last = { k, r: diagnose(meta) }; return last.r; }
const Diff = ({ l, a, b, unit, less }: { l: string; a: number; b: number; unit: string; less?: boolean }) => <span><small>{l}</small><b className="num">{b.toLocaleString()}{unit}</b><em className={b === a ? '' : b > a !== !!less ? 'up' : 'down'}>{b === a ? '그대로' : `${b > a ? '+' : ''}${(b - a).toLocaleString()}`}</em></span>;
export const Numbers = ({ now, then }: { now: Outcome; then: Outcome }) => <div className="fm-nums"><Diff l="하루 순수입" a={now.net} b={then.net} unit=" TP" /><Diff l="하루 경험치" a={now.xp} b={then.xp} unit="" /><Diff l="하루에 거두는 수" a={now.picked} b={then.picked} unit="개" /><Diff l="하루에 시드는 수" a={now.wilt} b={then.wilt} unit="개" less /></div>;
function Plan({ r, orders, onDone }: { r: Advice; orders: Order[]; onDone: () => void }) {
  const { meta } = useFarmNow(), [off, setOff] = useState<ReadonlySet<number>>(new Set()), on = orders.filter((_, i) => !off.has(i));
  if (!orders.length) return <p>지금 설정이 이미 「{r.title}」에 잘 맞아요. 바꿀 것이 없어요.</p>;
  return <div className="col" style={{ gap: 8 }}>
    <Numbers now={r.now} then={r.then} />
    <ul className="fm-why-list">{r.why.map(w => <li key={w}>{w}</li>)}</ul>
    <div className="fm-orders">{orders.map((o, i) => <label key={i} className="fm-check"><input type="checkbox" checked={!off.has(i)} onChange={() => { const n = new Set(off); if (n.has(i)) n.delete(i); else n.add(i); setOff(n); }} />{orderText(meta, o)}</label>)}</div>
    <small className="muted">숫자는 미리 돌려 본 어림값이에요. 날씨와 시세에 따라 달라질 수 있어요.</small>
    <div className="fm-foot"><button className="btn primary" disabled={!on.length} onClick={() => { if (doOrders(on, r.title)) onDone(); }}>{on.length === orders.length ? '이대로 하기' : `고른 ${on.length}가지만 하기`}</button></div>
  </div>;
}
